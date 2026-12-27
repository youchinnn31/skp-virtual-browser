import express from "express";
import { resolve } from "node:path";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import { KnownDevices } from "puppeteer-core";
import type { Browser, BrowserContext, Page } from "puppeteer-core";
import { WebSocket, WebSocketServer } from "ws";
import { captureSkp, validateWebpQuality } from "./capture-skp.js";
import { compress, selectCompression, type Compression } from "./compression.js";
import { launchBraveWithShields } from "./launch-brave.js";
import { openLcpRepository } from "./lcp-repository.js";
import { canCaptureResponse, installLcpNotifications, navigateForCapture } from "./navigate-for-capture.js";

const app = express();
const { values } = parseArgs({
  options: { "webp-quality": { type: "string" } },
});
const qualityArg = values["webp-quality"];
const webpQuality = qualityArg === undefined ? undefined : parseQuality(qualityArg);

function parseQuality(value: string): number {
  const quality = value.trim() ? Number(value) : NaN;
  validateWebpQuality(quality);
  return quality;
}

const port = Number(process.env.PORT ?? 3000);
const publicDirectory = resolve(import.meta.dirname, "../../public");
app.use(express.static(publicDirectory));
const clientDirectory = resolve(import.meta.dirname, "../client");
app.use("/client", express.static(clientDirectory));
app.use("/brotli", express.static(resolve(import.meta.dirname, "../../node_modules/brotli-dec-wasm")));
const canvasKitDirectory = resolve(
  import.meta.dirname,
  "../../node_modules/canvaskit-wasm/bin",
);
app.use("/canvasKit", express.static(canvasKitDirectory));
let browserPromise: Promise<Browser> | undefined;
await getBrave();
const outputRoot = resolve(import.meta.dirname, "../../output");
await mkdir(outputRoot, { recursive: true });
const lcpRepository = openLcpRepository(resolve(outputRoot, "lcp.sqlite"));

const server = app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});

//WSサーバの初期化
const wss = new WebSocketServer({
  server,
  path: "/ws/skp",
  perMessageDeflate: false,
});

function httpsPageUrl(value: string): URL | undefined {
  const url = URL.parse(value);
  if (url?.protocol === "https:" && !url.username && !url.password) return url;
}

//Braveの起動
async function launchBrave(): Promise<Browser> {
  if (!process.env.BRAVE_PATH) {
    process.loadEnvFile(".env");
  }
  const executablePath = process.env.BRAVE_PATH;
  if (!executablePath) {
    throw new Error("BRAVE_PATH が設定されていません");
  }

  return launchBraveWithShields(executablePath);
}

//Braveの起動関数を呼ぶ
function getBrave(): Promise<Browser> {
  //browserPromiseがundefinedの場合起動する
  //起動済みならなにもしない
  browserPromise ??= launchBrave()
    .then((browser) => {
      browser.once("disconnected", () => {
        browserPromise = undefined;
      });
      return browser;
    })
    .catch((error: unknown) => {
      browserPromise = undefined;
      throw error;
    });
  return browserPromise;
}

server.once("close", () => {
  lcpRepository.close();
  void browserPromise?.then((browser) => browser.close()).catch(console.error);
});

wss.on("connection", (ws) => {
  const connection = new AbortController();
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let capturing = false;
  let pendingTiming: {
    requestId: string;
    url: string;
    archiveBytes: number;
    compression: Compression;
    measuredCompression: boolean;
    server: Record<string, number>;
    captureReason: "lcp" | "networkidle2";
  } | undefined;

  function logMissingClientTiming(): void {
    if (!pendingTiming) return;
    console.info(JSON.stringify({
      type: "skp-timing",
      ...pendingTiming,
      failure: "クライアントの計測結果を受信できませんでした",
    }));
    pendingTiming = undefined;
  }

  //ページを開放する
  async function releasePage(): Promise<void> {
    const currentContext = context;
    context = undefined;
    page = undefined;
    if (currentContext?.browser().connected) {
      await currentContext.close().catch((error: unknown) => {
        if (currentContext.browser().connected) console.error(error);
      });
    }
  }

  ws.on("error", console.error);
  ws.once("close", () => {
    connection.abort();
    logMissingClientTiming();
    void releasePage();
  });
  async function preparePage(notifyReady = true): Promise<void> {
    try {
      const browser = await getBrave();
      if (ws.readyState !== WebSocket.OPEN) return;

      context = await browser.createBrowserContext();
      if (ws.readyState !== WebSocket.OPEN) {
        await releasePage();
        return;
      }

      const newPage = await context.newPage();
      await newPage.emulate(KnownDevices["Pixel 5"]);
      await installLcpNotifications(newPage);

      if (ws.readyState !== WebSocket.OPEN) {
        await releasePage();
        return;
      }
      page = newPage;
      if (notifyReady) ws.send(JSON.stringify({ type: "ready" }));
    } catch (error) {
      await releasePage();
      if (!notifyReady) throw error;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: "error",
          message: error instanceof Error ? error.message : "ブラウザの準備に失敗しました",
        }));
        ws.close(1011);
      }
    }
  }

  void preparePage();

  ws.on("message", async (data, isBinary) => {
    const receivedAt = performance.now();
    let requestId: string | undefined;
    let url: string | undefined;
    const timings: Record<string, number> = {};
    let captureReason: "lcp" | "networkidle2" | undefined;
    let startedCapture = false;
    try {
      if (isBinary) {
        throw new Error("要求はJSONテキストで送ってください");
      }
      const request: unknown = JSON.parse(data.toString());
      if (typeof request !== "object" || request === null || !("action" in request)) {
        throw new Error("未対応の要求です");
      }

      // selectCompression が候補ごとの応答を受け取る。
      if (request.action === "report-compression") return;
      if (request.action === "report-timing") {
        const pending = pendingTiming;
        if (!pending || !("requestId" in request) || request.requestId !== pending.requestId) {
          return;
        }
        const client: Record<string, number> = {};
        for (const key of [
          "requestToReceiveMs", "requestToDrawEndMs",
          "decompressMs", "archivePreparationMs", "deserializeMs", "drawAndCompositeMs",
        ] as const) {
          if (key in request) {
            const value: unknown = (request as Record<string, unknown>)[key];
            if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
              client[key] = value;
            }
          }
        }
        const requestToReceiveMs = client.requestToReceiveMs;
        const serverElapsedMs = pending.server.requestToArchiveReadyMs;
        // 端末の時計を同期せず、両端で得られた経過時間の差を取る。
        const roundTripTransferResidualMs =
          !pending.measuredCompression && requestToReceiveMs !== undefined && serverElapsedMs !== undefined
            ? requestToReceiveMs - serverElapsedMs
            : undefined;
        console.info(JSON.stringify({
          type: "skp-timing",
          ...pending,
          client,
          roundTripTransferResidualMs,
          failure: "failure" in request && typeof request.failure === "string"
            ? request.failure
            : client.requestToDrawEndMs === undefined ? "描画完了の計測値がありません" : undefined,
        }));
        pendingTiming = undefined;
        return;
      }

      if ((request.action !== "navigate" && request.action !== "preload") ||
          !("url" in request) || typeof request.url !== "string") {
        throw new Error("未対応の要求です");
      }
      url = request.url;
      const clientId = "clientId" in request && typeof request.clientId === "string"
        ? request.clientId : "default";
      const quality = String(webpQuality ?? "auto");
      if ("requestId" in request && typeof request.requestId === "string") {
        requestId = request.requestId;
      }
      const destination = httpsPageUrl(request.url);
      if (!destination) {
        throw new Error("HTTPS URLを指定してください");
      }
      if (capturing) {
        throw new Error("SKPの抽出が進行中です");
      }
      logMissingClientTiming();
      capturing = true;
      startedCapture = true;

      if (!page || page.isClosed()) {
        await releasePage();
        await preparePage(false);
      }
      if (!page) throw new Error("ブラウザのページを利用できません");

      const profile = lcpRepository.find(destination.href);
      const imageQualities = webpQuality === undefined
        ? lcpRepository.findImageQualities(destination.href)
        : undefined;
      const measure = webpQuality === undefined && imageQualities === undefined;
      const saved = lcpRepository.findCompression(destination.href, clientId, quality);
      if (request.action === "preload" && profile && !measure && saved) {
        ws.send(JSON.stringify({ type: "cached" }));
        return;
      }
      const savedXPath = measure ? undefined : profile?.xpath;
      const navigationStartedAt = performance.now();
      timings.serverRequestMs = navigationStartedAt - receivedAt;
      const navigation = await navigateForCapture(page, destination.href, savedXPath).catch(async (error: unknown) => {
        if (!(error instanceof Error) || !/detached frame|frame was detached/i.test(error.message)) {
          throw error;
        }

        // 遷移中にフレームを失ったタブを破棄し、新しいタブで1回だけ再試行する。
        await releasePage();
        await preparePage(false);
        if (!page) throw error;
        return navigateForCapture(page, destination.href, savedXPath);
      });
      if (!page) throw new Error("ブラウザのページを利用できません");
      timings.pageLoadMs = performance.now() - navigationStartedAt;
      const { response, candidate, reason } = navigation;
      captureReason = reason;
      if (candidate && Number.isFinite(candidate.startTime)) timings.lcpMs = candidate.startTime;
      if (response && !canCaptureResponse(response)) {
        throw new Error(`ページの読み込みに失敗しました (HTTP ${response.status()})`);
      }
      const finalUrl = page.url();
      if (!httpsPageUrl(finalUrl)) {
        throw new Error("遷移先がHTTPSページではありません");
      }
      if (!profile && candidate !== undefined) {
        lcpRepository.save(destination.href, finalUrl, candidate);
      }
      //末尾にランダムな文字をつけてディレクトリを作成する
      const directoryStartedAt = performance.now();
      const outputDirectory = await mkdtemp(resolve(tmpdir(), "skp-ws-"));
      timings.outputDirectoryMs = performance.now() - directoryStartedAt;
      //skpを取り出しｍディレクトリに保存する
      const captureStartedAt = performance.now();
      timings.navigationToCaptureStartMs = captureStartedAt - navigation.startedAt;
      timings.requestToCaptureStartMs = captureStartedAt - receivedAt;
      const archivePath = await captureSkp(
        page,
        outputDirectory,
        timings,
        webpQuality,
        imageQualities,
        measure && reason === "networkidle2"
          ? (profiles) => lcpRepository.saveMeasurements(destination.href, profiles)
          : undefined,
      );
      // WebPの品質を反映した同じtarを全候補で使う。
      const archiveReadStartedAt = performance.now();
      const tar = await readFile(archivePath);
      timings.archiveReadMs = performance.now() - archiveReadStartedAt;
      if (ws.readyState !== WebSocket.OPEN) return;

      let compression: Compression;
      let archiveBytes: number;
      if (saved) {
        const startedAt = performance.now();
        const archive = await compress(tar, saved);
        timings.compressMs = performance.now() - startedAt;
        timings.requestToArchiveReadyMs = performance.now() - receivedAt;
        compression = saved;
        archiveBytes = archive.length;
        ws.send(JSON.stringify({ type: "archive", ...saved }));
        ws.send(archive);
      } else {
        const startedAt = performance.now();
        const result = await selectCompression(ws, tar, connection.signal);
        timings.compressionSelectionMs = performance.now() - startedAt;
        compression = result.selected;
        archiveBytes = result.archiveBytes;
        lcpRepository.saveCompression(destination.href, clientId, quality, compression);
        ws.send(JSON.stringify({ type: "selected", ...compression }));
      }
      if (requestId) {
        pendingTiming = {
          requestId, url, archiveBytes, compression, measuredCompression: !saved,
          server: timings, captureReason: reason,
        };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "SKPファイルの取得に失敗しました";
      if (requestId) {
        console.info(JSON.stringify({
          type: "skp-timing", requestId, url, server: timings, captureReason, failure: message,
        }));
      }
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "error", message }));
      }
    } finally {
      if (startedCapture) capturing = false;
    }
  });
});

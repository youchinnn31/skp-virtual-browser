import express from "express";
import { resolve } from "node:path";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import { KnownDevices } from "puppeteer-core";
import type { Browser, BrowserContext, Page } from "puppeteer-core";
import { WebSocket, WebSocketServer } from "ws";
import { captureSkp, validateWebpQuality } from "./capture-skp.js";
import { startEvaluation, type TrialResult } from "./evaluation.js";
import { compress, selectCompression, type Compression } from "./compression.js";
import type { Layer } from "./compress.js";
import { launchBraveWithShields } from "./launch-brave.js";
import { openLcpRepository } from "./lcp-repository.js";
import { canCaptureResponse, installLcpNotifications, navigateForCapture } from "./navigate-for-capture.js";

const app = express();
const { values } = parseArgs({
  options: { "webp-quality": { type: "string" }, "evaluation-dir": { type: "string" } },
});
const evaluationDir = values["evaluation-dir"];
const qualityArg = values["webp-quality"];
const fixedWebpQuality = qualityArg === undefined ? undefined : parseQuality(qualityArg);

function parseQuality(value: string): number {
  const quality = value.trim() ? Number(value) : NaN;
  validateWebpQuality(quality);
  return quality;
}

const port = evaluationDir ? 0 : Number(process.env.PORT ?? 3000);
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
const outputRoot = evaluationDir ?? resolve(import.meta.dirname, "../../output");
await mkdir(outputRoot, { recursive: true });
const defaultRepository = openLcpRepository(resolve(outputRoot, "lcp.sqlite"));

app.get("/evaluation/:id/results.xlsx", (req, res) => {
  const id = req.params.id;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
    res.sendStatus(404);
    return;
  }
  res.download(resolve(outputRoot, `evaluation-${id}`, "results.xlsx"));
});

const server = app.listen({ port, host: evaluationDir ? "127.0.0.1" : undefined }, () => {
  const address = server.address();
  if (evaluationDir && address && typeof address !== "string") {
    process.send?.({ port: address.port });
  } else {
    console.log(`http://localhost:${port} で起動中`);
  }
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
  defaultRepository.close();
  void browserPromise?.then((browser) => browser.close()).catch(console.error);
});

if (evaluationDir) {
  process.once("disconnect", () => {
    for (const socket of wss.clients) socket.terminate();
    server.close();
  });
}

wss.on("connection", (ws) => {
  const connection = new AbortController();
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let capturing = false;
  let evaluation: Awaited<ReturnType<typeof startEvaluation>> | undefined;
  let trialTimer: NodeJS.Timeout | undefined;
  let trialRequestId: string | undefined;
  let timedOut = false;
  let pendingTiming: {
    requestId: string;
    url: string;
    archiveBytes: number;
    compression: Compression;
    compressionSelected: boolean;
    server: Record<string, number>;
    captureReason: "lcp" | "networkidle2";
    observation?: Awaited<ReturnType<typeof navigateForCapture>>["observation"];
    details?: object;
  } | undefined;

  async function closeEvaluation() {
    clearTimeout(trialTimer);
    const current = evaluation;
    evaluation = undefined;
    trialRequestId = undefined;
    await current?.close();
  }

  async function advanceEvaluation(result?: TrialResult) {
    const current = evaluation;
    if (!current) return;
    clearTimeout(trialTimer);
    trialRequestId = undefined;
    try {
      if (result) await current.record(result);
      if (connection.signal.aborted) return;
      await releasePage();
      if (connection.signal.aborted) return;
      await preparePage(false);
      if (connection.signal.aborted) return;
      const trial = current.trial;
      if (!trial) {
        await closeEvaluation();
        ws.send(JSON.stringify({
          type: "evaluation-complete", completed: current.completed, failures: current.failures,
          download: `/evaluation/${current.id}/results.xlsx`,
        }));
        return;
      }
      trialTimer = setTimeout(() => {
        timedOut = true;
        ws.send(JSON.stringify({ type: "evaluation-error", message: "評価がタイムアウトしました" }));
        ws.close(1011);
      }, current.config.timeoutMs);
      ws.send(JSON.stringify({ type: "evaluation-trial", ...trial }));
    } catch (error) {
      console.error(error);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "evaluation-error", message: "評価の保存または準備に失敗しました" }));
        ws.close(1011);
      }
    }
  }

  function reportTiming(record: TrialResult & Record<string, unknown>): void {
    const result = { type: "skp-timing", ...record };
    if (evaluation) {
      void advanceEvaluation(result);
    } else if (evaluationDir) {
      if (process.connected) process.send?.(result);
    } else {
      console.info(JSON.stringify(result));
    }
  }

  function logMissingClientTiming(): void {
    if (!pendingTiming) return;
    reportTiming({
      ...pendingTiming,
      failure: "クライアントの計測結果を受信できませんでした",
    });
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
    if (evaluation) {
      const trial = evaluation.trial;
      if (trial && trialRequestId) {
        void evaluation.record({
          url: trial.url, requestId: trialRequestId,
          failure: timedOut ? "評価がタイムアウトしました" : "評価中に端末との接続が切れました",
        }).finally(closeEvaluation).catch(console.error);
      } else {
        void closeEvaluation().catch(console.error);
      }
    } else {
      logMissingClientTiming();
    }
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
      if (evaluation || evaluationDir) newPage.setDefaultNavigationTimeout(evaluation?.config.timeoutMs ?? 120000);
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
    let evaluating = false;
    let startingEvaluation = false;
    let outputDirectory: string | undefined;
    try {
      if (isBinary) {
        throw new Error("要求はJSONテキストで送ってください");
      }
      const request: unknown = JSON.parse(data.toString());
      if (typeof request !== "object" || request === null || !("action" in request)) {
        throw new Error("未対応の要求です");
      }

      if (request.action === "start-evaluation") {
        startingEvaluation = true;
        if (evaluationDir || evaluation || capturing || pendingTiming || !page) {
          throw new Error("評価を開始できません");
        }
        capturing = true;
        startedCapture = true;
        const current = await startEvaluation(outputRoot);
        if (connection.signal.aborted) {
          await current.close();
          return;
        }
        evaluation = current;
        console.info(`端末評価を開始しました ${current.directory}`);
        await advanceEvaluation();
        return;
      }
      if (request.action === "report-timing") {
        const pending = pendingTiming;
        if (!pending || !("requestId" in request) || request.requestId !== pending.requestId) {
          return;
        }
        const client: Record<string, number> = {};
        for (const key of [
          "requestToReceiveMs", "requestToDrawEndMs",
          "archivePreparationMs", "deserializeMs", "drawAndCompositeMs",
        ] as const) {
          if (key in request) {
            const value: unknown = (request as Record<string, unknown>)[key];
            if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
              client[key] = value;
            }
          }
        }
        const serverElapsedMs = pending.server.requestToArchiveReadyMs;
        const { requestToDrawEndMs, requestToReceiveMs } = client;
        // 描画完了までの時間から、受信後の端末処理全体とサーバー処理全体を引く。
        // 受信後の処理は解凍を含むため、個別の解凍時間は不要。
        const roundTripTransferResidualMs =
          !("failure" in request) && requestToDrawEndMs !== undefined &&
          requestToReceiveMs !== undefined && requestToReceiveMs <= requestToDrawEndMs &&
          serverElapsedMs !== undefined
            ? requestToReceiveMs - serverElapsedMs
            : undefined;
        pendingTiming = undefined;
        const observation = await pending.observation;
        if (connection.signal.aborted) return;
        reportTiming({
          ...pending,
          observation,
          client,
          roundTripTransferResidualMs,
          failure: "failure" in request && typeof request.failure === "string"
            ? request.failure
            : client.requestToDrawEndMs === undefined ? "描画完了の計測値がありません" : undefined,
        });
        return;
      }

      if ((request.action !== "navigate" && request.action !== "preload") ||
          !("url" in request) || typeof request.url !== "string") {
        throw new Error("未対応の要求です");
      }
      url = request.url;
      const clientId = "clientId" in request && typeof request.clientId === "string"
        ? request.clientId : "default";
      const lcpRepository = evaluation?.repository ?? defaultRepository;
      evaluating = !!evaluation || !!evaluationDir;
      const webpQuality = evaluation ? undefined : fixedWebpQuality;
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
      if (evaluation) {
        if (request.action !== "navigate" || !requestId || trialRequestId ||
            destination.href !== evaluation.trial?.url) {
          requestId = undefined;
          throw new Error("評価対象の要求と一致しません");
        }
        trialRequestId = requestId;
      }
      logMissingClientTiming();
      capturing = true;
      startedCapture = true;

      if (!page || page.isClosed()) {
        await releasePage();
        await preparePage(false);
      }
      if (!page) throw new Error("ブラウザのページを利用できません");
      connection.signal.throwIfAborted();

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
      const navigation = await navigateForCapture(page, destination.href, savedXPath, evaluating).catch(async (error: unknown) => {
        if (!(error instanceof Error) || !/detached frame|frame was detached/i.test(error.message)) {
          throw error;
        }

        // 遷移中にフレームを失ったタブを破棄し、新しいタブで1回だけ再試行する。
        await releasePage();
        await preparePage(false);
        if (!page) throw error;
        return navigateForCapture(page, destination.href, savedXPath, evaluating);
      });
      if (!page) throw new Error("ブラウザのページを利用できません");
      connection.signal.throwIfAborted();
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
      outputDirectory = await mkdtemp(resolve(tmpdir(), "skp-ws-"));
      timings.outputDirectoryMs = performance.now() - directoryStartedAt;
      //skpを取り出しｍディレクトリに保存する
      const captureStartedAt = performance.now();
      timings.navigationToCaptureStartMs = captureStartedAt - navigation.startedAt;
      timings.requestToCaptureStartMs = captureStartedAt - receivedAt;
      let layers: Layer[] | undefined;
      const archivePath = await captureSkp(
        page,
        outputDirectory,
        timings,
        webpQuality,
        imageQualities,
        measure && reason === "networkidle2"
          ? (profiles) => {
              connection.signal.throwIfAborted();
              lcpRepository.saveMeasurements(destination.href, profiles);
            }
          : undefined,
        evaluating ? (value) => { layers = value; } : undefined,
      );
      // WebPの品質を反映した同じtarを全候補で使う。
      const archiveReadStartedAt = performance.now();
      const tar = await readFile(archivePath);
      timings.archiveReadMs = performance.now() - archiveReadStartedAt;
      if (ws.readyState !== WebSocket.OPEN) return;
      if (evaluating && !lcpRepository.findImageQualities(destination.href)) {
        throw new Error("WebP品質を決定できませんでした");
      }

      const result = saved
        ? { selected: saved, archive: await compress(tar, saved), candidates: undefined }
        : await selectCompression(tar, connection.signal);
      if (ws.readyState !== WebSocket.OPEN) return;
      const { selected: compression, archive, candidates } = result;
      if (!saved) {
        lcpRepository.saveCompression(destination.href, clientId, quality, compression);
      }
      const sendStartedAt = performance.now();
      timings.requestToArchiveReadyMs = sendStartedAt - receivedAt;
      timings.navigationToSendMs = sendStartedAt - navigation.startedAt;
      ws.send(JSON.stringify({ type: "archive", format: compression.format }));
      ws.send(archive);
      if (requestId) {
        pendingTiming = {
          requestId, url, archiveBytes: archive.length, compression, compressionSelected: !saved,
          server: timings, captureReason: reason,
          ...(evaluating && {
            observation: navigation.observation,
            details: {
              finalUrl, savedXPath: profile?.xpath ?? candidate?.xpath,
              candidate, readyMs: navigation.readyMs, tarBytes: tar.length, candidates, layers,
            },
          }),
        };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "SKPファイルの取得に失敗しました";
      if (requestId && url && !connection.signal.aborted && (!evaluation || requestId === trialRequestId)) {
        reportTiming({ requestId, url, server: timings, captureReason, failure: message });
      }
      if (ws.readyState === WebSocket.OPEN) {
        const type = startingEvaluation ? "evaluation-error" : "error";
        ws.send(JSON.stringify({ type, message }));
      }
    } finally {
      if (startedCapture) capturing = false;
      if (evaluating && outputDirectory) {
        await rm(outputDirectory, { recursive: true, force: true }).catch(console.error);
      }
    }
  });
});

import express from "express";
import { resolve } from "node:path";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import puppeteer, { KnownDevices } from "puppeteer-core";
import type { Browser, BrowserContext, Page } from "puppeteer-core";
import { WebSocket, WebSocketServer } from "ws";
import { captureSkp } from "./capture-skp.js";

const app = express();
const port = 3000;
const publicDirectory = resolve(import.meta.dirname, "../../public");
app.use(express.static(publicDirectory));
const clientDirectory = resolve(import.meta.dirname, "../client");
app.use("/client", express.static(clientDirectory));
const canvasKitDirectory = resolve(
  import.meta.dirname,
  "../../node_modules/canvaskit-wasm/bin",
);
app.use("/canvasKit", express.static(canvasKitDirectory));
let browserPromise: Promise<Browser> | undefined;
await getBrave();

const server = app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});

//WSサーバの初期化
const wss = new WebSocketServer({
  server,
  path: "/ws/skp",
  perMessageDeflate: false,
});

const allowedPageHosts = new Set([
  "www.google.com",
  "m.yahoo.co.jp",
  "m.youtube.com",
  "news.yahoo.co.jp",
  "www.amazon.co.jp",
  "www.docomo.ne.jp",
  "x.com",
  "www.rakuten.co.jp",
  "www.google.co.jp",
  "www.pixiv.net",
  "weather.yahoo.co.jp",
  "ameblo.jp",
  "www.wikipedia.org",
  "livedoor.com",
  "tenki.jp",
  "www.instagram.com",
  "m.facebook.com",
  "portal.auone.jp",
  "note.com",
  "sports.yahoo.co.jp",
  "www.nhk.or.jp",
  "fc2.com",
  "shopping.yahoo.co.jp",
  "sp.nicovideo.jp",
  "blog.jp",
  "www.cmoa.jp",
  "weathernews.jp",
  "trilltrill.jp",
  "syosetu.com",
  "www.mercari.com",
  "www.yahoo.co.jp",
]);

function allowedPageUrl(value: string): URL | undefined {
  const url = URL.parse(value);
  if (
    url?.protocol === "https:" &&
    allowedPageHosts.has(url.hostname) &&
    !url.port &&
    !url.username &&
    !url.password
  ) {
    return url;
  }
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

  return puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--enable-gpu-benchmarking", "--no-sandbox"],
  });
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
  void browserPromise?.then((browser) => browser.close()).catch(console.error);
});

wss.on("connection", (ws) => {
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let capturing = false;
  let pendingTiming: {
    requestId: string;
    url: string;
    archiveBytes: number;
    server: Record<string, number>;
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
      newPage.on("request", (navigation) => {
        // 最上位ページのリダイレクトにも同じ許可リストを適用する。
        if (
          navigation.isNavigationRequest() &&
          navigation.frame() === newPage.mainFrame() &&
          !allowedPageUrl(navigation.url())
        ) {
          return navigation.abort();
        }
        return navigation.continue();
      });
      await newPage.setRequestInterception(true);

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
    let startedCapture = false;
    try {
      if (isBinary) {
        throw new Error("要求はJSONテキストで送ってください");
      }
      const request: unknown = JSON.parse(data.toString());
      if (typeof request !== "object" || request === null || !("action" in request)) {
        throw new Error("未対応の要求です");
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
        const requestToReceiveMs = client.requestToReceiveMs;
        const serverElapsedMs = pending.server.requestToArchiveReadyMs;
        // 端末の時計を同期せず、両端で得られた経過時間の差を取る。
        const roundTripTransferResidualMs =
          requestToReceiveMs !== undefined && serverElapsedMs !== undefined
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

      if (request.action !== "navigate" || !("url" in request) || typeof request.url !== "string") {
        throw new Error("未対応の要求です");
      }
      url = request.url;
      if ("requestId" in request && typeof request.requestId === "string") {
        requestId = request.requestId;
      }
      const destination = allowedPageUrl(request.url);
      if (!destination) {
        throw new Error("許可リストにあるサイトのHTTPS URLを指定してください");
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

      const navigationStartedAt = performance.now();
      timings.serverRequestMs = navigationStartedAt - receivedAt;
      const navigationOptions = { waitUntil: "domcontentloaded", timeout: 10_000 } as const;
      const response = await page.goto(destination.href, navigationOptions).catch(async (error: unknown) => {
        if (!(error instanceof Error) || !/detached frame|frame was detached/i.test(error.message)) {
          throw error;
        }

        // 遷移中にフレームを失ったタブを破棄し、新しいタブで1回だけ再試行する。
        await releasePage();
        await preparePage(false);
        if (!page) throw error;
        return page.goto(destination.href, navigationOptions);
      });
      if (!page) throw new Error("ブラウザのページを利用できません");
      timings.pageLoadMs = performance.now() - navigationStartedAt;
      if (response && !response.ok()) {
        throw new Error(`ページの読み込みに失敗しました (HTTP ${response.status()})`);
      }
      if (!allowedPageUrl(page.url())) {
        throw new Error("許可されていないページには移動できません");
      }
      //末尾にランダムな文字をつけてディレクトリを作成する
      const directoryStartedAt = performance.now();
      const outputDirectory = await mkdtemp(resolve(tmpdir(), "skp-ws-"));
      timings.outputDirectoryMs = performance.now() - directoryStartedAt;
      //skpを取り出しｍディレクトリに保存する
      const archivePath = await captureSkp(page, outputDirectory, timings);
      //zstdファイルをバイナリで送信する
      const archiveReadStartedAt = performance.now();
      const archive = await readFile(archivePath);
      const archiveReadyAt = performance.now();
      timings.archiveReadMs = archiveReadyAt - archiveReadStartedAt;
      timings.requestToArchiveReadyMs = archiveReadyAt - receivedAt;
      if (ws.readyState === WebSocket.OPEN) {
        if (requestId) {
          pendingTiming = { requestId, url, archiveBytes: archive.byteLength, server: timings };
        }
        ws.send(archive, { binary: true });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "SKPファイルの取得に失敗しました";
      if (requestId) {
        console.info(JSON.stringify({
          type: "skp-timing", requestId, url, server: timings, failure: message,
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

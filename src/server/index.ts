import express from "express";
import { resolve } from "node:path";
import { mkdtemp, readFile, rm } from "node:fs/promises";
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
const server = app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});

//WSサーバの初期化
const wss = new WebSocketServer({
  server,
  path: "/ws/skp",
  perMessageDeflate: false,
});

let browserPromise: Promise<Browser> | undefined;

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
    void releasePage();
  });
  ws.on("message", async (data, isBinary) => {
    let startedCapture = false;
    let outputDirectory: string | undefined;
    try {
      if (isBinary) {
        throw new Error("要求はJSONテキストで送ってください");
      }
      const request: unknown = JSON.parse(data.toString());
      if (
        typeof request !== "object" ||
        request === null ||
        !("action" in request) ||
        request.action !== "navigate" ||
        !("url" in request) ||
        typeof request.url !== "string"
      ) {
        throw new Error("未対応の要求です");
      }
      const destination = allowedPageUrl(request.url);
      if (!destination) {
        throw new Error("許可リストにあるサイトのHTTPS URLを指定してください");
      }
      if (capturing) {
        throw new Error("SKPの抽出が進行中です");
      }
      capturing = true;
      startedCapture = true;

      if (page?.isClosed() || (context && !page)) {
        await releasePage();
      }
      if (!page) {
        try {
          //ページがない場合、ブラウザの起動を試す
          //起動済みならなにもしない
          const browser = await getBrave();
          if (ws.readyState !== WebSocket.OPEN) return;
          //セッションを作る
          context = await browser.createBrowserContext();
          if (ws.readyState !== WebSocket.OPEN) {
            await releasePage();
            return;
          }
          //ページの作成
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
        } catch (error) {
          await releasePage();
          throw error;
        }
      }
      const response = await page.goto(destination.href, {
        waitUntil: "domcontentloaded",
        timeout: 10_000,
      });
      if (response && !response.ok()) {
        throw new Error(`ページの読み込みに失敗しました (HTTP ${response.status()})`);
      }
      if (!allowedPageUrl(page.url())) {
        throw new Error("許可されていないページには移動できません");
      }
      //末尾にランダムな文字をつけてディレクトリを作成する
      outputDirectory = await mkdtemp(resolve(tmpdir(), "skp-ws-"));
      //skpを取り出しｍディレクトリに保存する
      const archivePath = await captureSkp(page, outputDirectory);
      //zstdファイルをバイナリで送信する
      const archive = await readFile(archivePath);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(archive, { binary: true });
      }
    } catch (error) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "error",
            //errorはunknown型
            message:
              error instanceof Error
                ? error.message
                : "SKPファイルの取得に失敗しました",
          }),
        );
      }
    } finally {
      if (outputDirectory) {
        await rm(outputDirectory, { recursive: true, force: true }).catch(console.error);
      }
      if (startedCapture) capturing = false;
    }
  });
});

import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import puppeteer from "puppeteer-core";
import { loadEvaluationConfig, openTrials } from "../dist/server/evaluation.js";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    repeat: { type: "string" },
    file: { type: "string" },
    "timeout-ms": { type: "string" },
  },
});
const lines = values.file ? (await readFile(values.file, "utf8")).split(/\r?\n/) : [];
const { urls, repeat, timeoutMs: timeout } = await loadEvaluationConfig({
  urls: values.file || positionals.length ? [...positionals, ...lines] : undefined,
  repeat: values.repeat === undefined ? undefined : Number(values.repeat),
  timeoutMs: values["timeout-ms"] === undefined ? undefined : Number(values["timeout-ms"]),
});
if (!process.env.BRAVE_PATH) process.loadEnvFile(".env");
const executablePath = process.env.CHROME_PATH || process.env.BRAVE_PATH;
if (!process.env.BRAVE_PATH) throw new Error("BRAVE_PATH が設定されていません");

const root = resolve("output");
await mkdir(root, { recursive: true });
const directory = await mkdtemp(join(root, "evaluation-"));
console.info(directory);
const server = fork(resolve("dist/server/index.js"), ["--evaluation-dir", directory]);
const stopped = once(server, "exit");
const disconnected = new AbortController();
server.once("exit", () => disconnected.abort(new Error("評価サーバーが終了しました")));

async function receive(signal) {
  const [message] = await once(server, "message", {
    signal: AbortSignal.any([signal, disconnected.signal]),
  });
  return message;
}

async function measure(browser, endpoint, url) {
  // ページを開き直すと接続ごとに新しいBraveコンテキストが作られる。
  // 同じクライアントのlocalStorageで圧縮条件を引き継ぐ。
  const page = await browser.newPage();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    page.setDefaultTimeout(timeout);
    await page.goto(endpoint);
    await page.waitForFunction(() => !document.querySelector("#navigate-button").disabled ||
      document.querySelector("#status").textContent.includes("失敗"), { signal: controller.signal });
    const [result] = await Promise.all([
      receive(controller.signal),
      page.evaluate((target) => {
        const button = document.querySelector("#navigate-button");
        if (button.disabled) throw new Error(document.querySelector("#status").textContent);
        document.querySelector("#navigate-url").value = target;
        button.click();
      }, url),
    ]);
    if (result.url !== url || !result.requestId) throw new Error("評価結果のURLまたは要求IDが不正です");
    return result;
  } catch (error) {
    if (disconnected.signal.aborted) throw disconnected.signal.reason;
    return { url, failure: controller.signal.aborted ? "評価タイムアウト" : error.message };
  } finally {
    clearTimeout(timer);
    controller.abort();
    await page.close();
  }
}

let browser;
let db;
try {
  const { port } = await receive(AbortSignal.timeout(timeout));
  const endpoint = `http://127.0.0.1:${port}/`;
  db = openTrials(directory);
  browser = await puppeteer.launch({
    executablePath, headless: true, args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  for (const url of urls) {
    for (let run = 0; run <= repeat; run++) {
      const result = await measure(browser, endpoint, url);
      if (!result.failure && result.compressionSelected !== (run === 0)) {
        result.failure = "圧縮条件の選定状態が不正です";
      }
      db.save(url, run, result);
      console.info(url, run === 0 ? "初回" : `${run}/${repeat}`, result.failure ?? "成功");
      if (result.failure) {
        process.exitCode = 1;
        if (run === 0) break;
      }
    }
    await db.exportWorkbook();
  }
} finally {
  db?.close();
  if (server.connected) server.disconnect();
  await browser?.close();
  await stopped;
}

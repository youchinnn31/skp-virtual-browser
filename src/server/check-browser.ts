import puppeteer, { KnownDevices } from "puppeteer-core";
import { captureSkp } from "./capture-skp.js";
process.loadEnvFile(".env");
const BRAVE_PATH = process.env.BRAVE_PATH;
const SKP_OUTPUT_PATH = process.env.SKP_OUTPUT_PATH;
if (BRAVE_PATH !== undefined && SKP_OUTPUT_PATH !== undefined) {
  const browser = await puppeteer.launch({
    //Braveの実行ファイルへのパスを指定
    executablePath: BRAVE_PATH,
    headless: true,
    args: [
      "--enable-gpu-benchmarking", //Chromium独自(JS非標準API)のAPIであるwindows.chrome.gpubenchmarking を呼び出し可能にする
      "--no-sandbox", //Brave側のJSエンジンからファイルシステムを参照できるようにする
    ],
  });
  try {
    const page = await browser.newPage();
    await page.emulate(KnownDevices["Pixel 5"]);
    await page.goto("https://m.yahoo.co.jp/", {
      waitUntil: "load",
    });
    const archivePath = await captureSkp(page, SKP_OUTPUT_PATH);
    console.log(`tar作成完了 ${archivePath}`);
    await page.screenshot({
      path: `${SKP_OUTPUT_PATH}/screenshot.png`,
      fullPage: false,
    });
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
} else {
  console.log("ブラウザへの環境変数の取得に失敗しました");
}

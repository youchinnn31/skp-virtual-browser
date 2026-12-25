import puppeteer from "puppeteer-core";
import type { Browser } from "puppeteer-core";

export async function launchBraveWithShields(executablePath: string): Promise<Browser> {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--enable-gpu-benchmarking", "--no-sandbox"],
  });

  try {
    // 計測用のブラウザーコンテキストを作る前に、既定プロファイルを設定する。
    const settings = await browser.newPage();
    await settings.goto("brave://settings/shields");
    const aggressive = await settings.evaluate(async () => {
      const webUiModule = "chrome://resources/js/cr.js";
      const { sendWithPromise } = await import(webUiModule);
      const { chrome } = globalThis as typeof globalThis & {
        chrome: { send(message: string, args: string[]): void };
      };
      chrome.send("setCosmeticFilteringControlType", ["block"]);
      return sendWithPromise("isFirstPartyCosmeticFilteringEnabled");
    });
    if (aggressive !== true) {
      throw new Error("Brave Shields を Aggressive に設定できませんでした");
    }
    await settings.close();
    return browser;
  } catch (error) {
    await browser.close().catch(console.error);
    throw error;
  }
}

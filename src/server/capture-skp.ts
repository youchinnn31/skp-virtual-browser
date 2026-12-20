import type { Page } from "puppeteer-core";
import { compressSkp } from "./compress.js";

export async function captureSkp(
  page: Page,
  outputDirectory: string,
): Promise<string> {
  // 改造版BraveのAPIをページ内で呼び、ビューポートのSKPを書き出す。
  await page.evaluate((path) => {
    const browserWindow = window as typeof window & {
      chrome: {
        gpuBenchmarking: {
          printToSkPicture: (path: string, viewportOnly: boolean) => void;
        };
      };
    };
    browserWindow.chrome.gpuBenchmarking.printToSkPicture(path, true);
  }, outputDirectory);

  return compressSkp(outputDirectory);
}

import type { Page } from "puppeteer-core";
import { compressSkp } from "./compress.js";

export async function captureSkp(
  page: Page,
  outputDirectory: string,
  timings?: { skpAcquisitionMs?: number; tarZstdMs?: number },
): Promise<string> {
  // 改造版BraveのAPIをページ内で呼び、ビューポートのSKPを書き出す。
  const acquisitionStartedAt = performance.now();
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

  const compressionStartedAt = performance.now();
  if (timings) timings.skpAcquisitionMs = compressionStartedAt - acquisitionStartedAt;

  const archivePath = await compressSkp(outputDirectory);
  if (timings) timings.tarZstdMs = performance.now() - compressionStartedAt;
  return archivePath;
}

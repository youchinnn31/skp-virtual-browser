import type { Page } from "puppeteer-core";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { compressSkp, type Layer } from "./compress.js";
import { measureImages, selectQuality, type ImageProfile } from "./webp-quality.js";

export type ImageQualities = Readonly<Record<string, number | null>>;
type CaptureTimings = {
  skpAcquisitionMs?: number;
  tarMs?: number;
  webpMeasurementMs?: number;
  matchedImages?: number;
  missingImages?: number;
  losslessImages?: number;
};

interface GpuBenchmarking {
  getPaintImageId(image: HTMLImageElement): string | null;
  getBackgroundPaintImageIds(element: Element): string[];
  printToSkPicture(
    path: string,
    viewportOnly: boolean,
    webpQuality: number,
    qualitiesById?: ImageQualities,
    phase?: "measure" | "finish",
  ): void;
}

type BrowserWindow = Window & { chrome: { gpuBenchmarking: GpuBenchmarking } };

export function validateWebpQuality(quality: number): void {
  if (!Number.isFinite(quality) || quality < 0 || quality > 100) {
    throw new RangeError("WebP品質は0から100の範囲で指定してください");
  }
}

export async function captureSkp(
  page: Page,
  outputDirectory: string,
  timings?: CaptureTimings,
  webpQuality = 80,
  imageQualities?: ImageQualities,
  onMeasured?: (profiles: ImageProfile[]) => void,
  onLayers?: (layers: Layer[]) => void,
): Promise<string> {
  validateWebpQuality(webpQuality);
  if (imageQualities) {
    for (const quality of Object.values(imageQualities)) {
      if (quality !== null) validateWebpQuality(quality);
    }
  }

  // 改造版BraveのAPIをページ内で呼び、ビューポートのSKPを書き出す。
  const acquisitionStartedAt = performance.now();
  const images = await page.evaluate(
    (path, quality, qualitiesByXPath, measure) => {
      const gpu = (window as unknown as BrowserWindow).chrome.gpuBenchmarking;
      function paintIds(element: Element): string[] {
        const ids = gpu.getBackgroundPaintImageIds(element);
        if (element instanceof HTMLImageElement) {
          const id = gpu.getPaintImageId(element);
          if (id !== null) ids.push(id);
        }
        return ids;
      }
      if (measure) {
        const targets: { xpath: string; ids: string[] }[] = [];
        const ids: Record<string, null> = {};
        for (const element of document.querySelectorAll("*")) {
          const imageIds = paintIds(element);
          if (!imageIds.length) continue;
          const parts: string[] = [];
          for (let node: Element | null = element; node; node = node.parentElement) {
            let index = 1;
            for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
              if (sibling.localName === node.localName) index++;
            }
            parts.unshift(`${node.localName}[${index}]`);
          }
          targets.push({ xpath: "/" + parts.join("/"), ids: imageIds });
          for (const id of imageIds) ids[id] = null;
        }
        gpu.printToSkPicture(path, true, quality, ids, "measure");
        return targets;
      }
      if (!qualitiesByXPath) {
        gpu.printToSkPicture(path, true, quality);
        return;
      }

      // XPathは訪問間で保持し、描画用IDは書き出す直前に取得する。
      const byId: Record<string, number | null> = {};
      let matchedImages = 0;
      let missingImages = 0;
      let losslessImages = 0;
      for (const [xpath, imageQuality] of Object.entries(qualitiesByXPath)) {
        const node = document.evaluate(
          xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null,
        ).singleNodeValue;
        const ids = node instanceof Element ? paintIds(node) : [];
        if (!ids.length) {
          missingImages++;
          continue;
        }
        matchedImages++;
        if (imageQuality === null) losslessImages++;
        for (const id of ids) {
          const previous = byId[id];
          byId[id] = previous === null || imageQuality === null
            ? null
            : Math.max(previous ?? 0, imageQuality);
        }
      }
      gpu.printToSkPicture(path, true, quality, byId);
      return { matchedImages, missingImages, losslessImages };
    },
    outputDirectory,
    webpQuality,
    imageQualities,
    !!onMeasured,
  );

  let profiles: ImageProfile[] | undefined;
  if (images && !Array.isArray(images)) {
    if (timings) Object.assign(timings, images);
  } else if (images) {
    const startedAt = performance.now();
    const directory = join(outputDirectory, "samples");
    const byId: Record<string, number | null> = {};
    try {
      const results = await measureImages(directory);
      profiles = images.map(({ xpath, ids }) => {
        const samples = results.filter((sample) => sample.paintImageIds.some((id) => ids.includes(id)));
        const quality = selectQuality(samples);
        for (const id of ids) {
          const previous = byId[id];
          byId[id] = previous === null || quality === null ? null : Math.max(previous ?? 0, quality);
        }
        return { xpath, quality, images: samples };
      });
    } catch (error) {
      // 計測に失敗した場合は可逆で配信し、次回に再計測する。
      console.error("SSIMULACRA2の計測に失敗しました", error);
    }
    if (timings) timings.webpMeasurementMs = performance.now() - startedAt;
    try {
      await page.evaluate((path, quality, settings) => {
        const gpu = (window as unknown as BrowserWindow).chrome.gpuBenchmarking;
        gpu.printToSkPicture(path, true, quality, settings, "finish");
      }, outputDirectory, webpQuality, profiles ? byId : {});
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  const tarStartedAt = performance.now();
  if (timings) timings.skpAcquisitionMs = tarStartedAt - acquisitionStartedAt;

  const archivePath = await compressSkp(outputDirectory, onLayers);
  if (timings) timings.tarMs = performance.now() - tarStartedAt;
  if (profiles) onMeasured?.(profiles);
  return archivePath;
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createPool, type RgbImage } from "bytecut-ssimulacra2";
import sharp from "sharp";

export interface ImageSample {
  skImageId: string;
  paintImageIds: string[];
  width: number;
  height: number;
}

export interface WebpMeasurement {
  quality: number;
  score: number;
  bytes: number;
}

export interface ImageMeasurement extends ImageSample {
  candidates: WebpMeasurement[];
}

export interface ImageProfile {
  xpath: string;
  quality: number | null;
  images: ImageMeasurement[];
}

const qualities = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const threshold = 70;

async function decodeRgb(data: Buffer, background: string): Promise<RgbImage> {
  const { data: pixels, info } = await sharp(data)
    .flatten({ background })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: pixels, width: info.width, height: info.height };
}

export async function measureImages(directory: string): Promise<ImageMeasurement[]> {
  const samples: ImageSample[] = JSON.parse(await readFile(join(directory, "images.json"), "utf8"));
  if (!samples.length) return [];
  const pool = createPool({ size: 1 });
  const results: ImageMeasurement[] = [];
  try {
    for (const sample of samples) {
      if (!/^\d+$/.test(sample.skImageId)) throw new Error("画像IDが不正です");
      const reference = await readFile(join(directory, sample.skImageId + ".png"));
      const { hasAlpha } = await sharp(reference).metadata();
      const backgrounds = hasAlpha ? ["white", "black"] : ["white"];
      const originals = await Promise.all(backgrounds.map((color) => decodeRgb(reference, color)));
      const candidates: WebpMeasurement[] = [];
      for (const quality of qualities) {
        const webp = await readFile(join(directory, `${sample.skImageId}-${quality}.webp`));
        let score = Infinity;
        for (const [index, color] of backgrounds.entries()) {
          const decoded = await decodeRgb(webp, color);
          //SSIMULACRA2を使った評価
          score = Math.min(score, await pool.score(originals[index]!, decoded));
        }
        if (!Number.isFinite(score)) throw new Error("SSIMULACRA2の計測値が不正です");
        candidates.push({ quality, score, bytes: webp.length });
      }
      results.push({ ...sample, candidates });
    }
    return results;
  } finally {
    await pool.close();
  }
}

// 同じimgから複数の切り出しができる場合は、全画像が基準を満たす水準を採用する。
export function selectQuality(images: ImageMeasurement[]): number | null {
  if (!images.length) return null;
  return qualities.find((quality) =>
    images.every((image) => image.candidates.some((candidate) =>
      candidate.quality === quality && candidate.score >= threshold,
    )),
  ) ?? null;
}

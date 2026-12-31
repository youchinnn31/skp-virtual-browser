import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
// import { createZstdCompress, constants } from "node:zlib";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
//一つのレイヤー情報の型定義
export type Layer = {
  bounds: number[];
  file: string;
  layerId: string;
  screenSpaceTransform: number[];
  sizeBytes: number;
  images?: {
    skImageId: string;
    paintImageIds: string[];
    format: string;
    quality: number | null;
    sizeBytes: number;
  }[];
};
//オブジェクトがLayer型かどうか
//layerを受け取り、関数内がtrueならLayer型として扱う
function isLayer(layer: unknown): layer is Layer {
  return (
    typeof layer === "object" &&
    layer !== null &&
    "bounds" in layer &&
    Array.isArray(layer.bounds) &&
    layer.bounds.every((bound) => typeof bound === "number") &&
    "file" in layer &&
    typeof layer.file === "string" &&
    "layerId" in layer &&
    typeof layer.layerId === "string" &&
    "screenSpaceTransform" in layer &&
    Array.isArray(layer.screenSpaceTransform) &&
    layer.screenSpaceTransform.every((value) => typeof value === "number") &&
    "sizeBytes" in layer &&
    typeof layer.sizeBytes === "number"
  );
}
//受け取ったjsonにlayers[]があるかどうか
//jsonの型がわからないのでunknown型
function hasLayers(data: unknown): data is { layers: unknown[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    "layers" in data &&
    Array.isArray(data.layers) &&
    data.layers.length !== 0
  );
}

export async function compressSkp(outputDirectory: string, onLayers?: (layers: Layer[]) => void): Promise<string> {
  const manifestName = "skp-layer-map.json";
  const file = await readFile(join(outputDirectory, manifestName), "utf8");
  const layerMap: unknown = JSON.parse(file);
  if (!hasLayers(layerMap) || !layerMap.layers.every(isLayer)) {
    throw new Error("レイヤー情報が正しくありません");
  }
  onLayers?.(layerMap.layers);

  // const archivePath = join(outputDirectory, "layers.tar.zst");
  const archivePath = join(outputDirectory, "layers.tar");
  const temporaryPath = `${archivePath}.${randomUUID()}.tmp`;
  /*
  const zstd = createZstdCompress({
    params: {
      [constants.ZSTD_c_compressionLevel]: 3,
    },
  });
  */
  const tar = spawn(
    "tar",
    [
      "-cf",
      "-",
      "-C",
      outputDirectory,
      "--",
      manifestName,
      ...layerMap.layers.map((layer) => layer.file),
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const tarFinished = new Promise<void>((resolve, reject) => {
    tar.once("error", reject);
    tar.once("close", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`tarが失敗しました (${signal ?? code})`));
    });
  });

  try {
    const [tarResult, writeResult] = await Promise.allSettled([
      tarFinished,
      // pipeline(tar.stdout, zstd, createWriteStream(temporaryPath)),
      pipeline(tar.stdout, createWriteStream(temporaryPath)),
    ]);
    if (tarResult.status === "rejected") throw tarResult.reason;
    if (writeResult.status === "rejected") throw writeResult.reason;
    await rename(temporaryPath, archivePath);
    return archivePath;
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

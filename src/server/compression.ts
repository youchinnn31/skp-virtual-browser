import { promisify } from "node:util";
import { brotliCompress, constants, deflate, deflateRaw, gzip } from "node:zlib";

const codecs = {
  gzip: promisify(gzip),
  deflate: promisify(deflate),
  "deflate-raw": promisify(deflateRaw),
};
const brotli = promisify(brotliCompress);

export type Compression = {
  format: keyof typeof codecs | "brotli";
  level: number;
};

export function compress(tar: Buffer, { format, level }: Compression) {
  if (format === "brotli") {
    return brotli(tar, { params: { [constants.BROTLI_PARAM_QUALITY]: level } });
  }
  return codecs[format](tar, { level });
}

export async function selectCompression(tar: Buffer, signal: AbortSignal) {
  const formats = ["gzip", "deflate", "deflate-raw", "brotli"] as const;
  let best: { selected: Compression; archive: Buffer } | undefined;
  const candidates: (Compression & { bytes: number })[] = [];

  for (const format of formats) {
    const maxLevel = format === "brotli" ? 11 : 9;
    for (let level = 0; level <= maxLevel; level++) {
      signal.throwIfAborted();
      const selected = { format, level };
      const archive = await compress(tar, selected);
      candidates.push({ ...selected, bytes: archive.length });
      // 同じサイズなら先に試した条件を採用し、最小のデータだけを保持する。
      if (!best || archive.length < best.archive.length) {
        best = { selected, archive };
      }
    }
  }
  signal.throwIfAborted();
  if (!best) throw new Error("圧縮形式を選定できませんでした");
  return { ...best, candidates };
}

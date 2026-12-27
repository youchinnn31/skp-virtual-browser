import { once } from "node:events";
import { promisify } from "node:util";
import { brotliCompress, constants, deflate, deflateRaw, gzip } from "node:zlib";
import type { WebSocket } from "ws";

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

export async function selectCompression(ws: WebSocket, tar: Buffer, signal: AbortSignal) {
  const formats = ["gzip", "deflate", "deflate-raw", "brotli"] as const;
  let bestTotalMs = Infinity;
  let selected: Compression | undefined;
  let archiveBytes = 0;

  for (const format of formats) {
    const maxLevel = format === "brotli" ? 11 : 9;
    for (let level = 0; level <= maxLevel; level++) {
      signal.throwIfAborted();
      const startedAt = performance.now();
      const data = await compress(tar, { format, level });
      const compressMs = performance.now() - startedAt;

      // Chrome がこの候補を解凍してから次の候補を送る。
      const reply = once(ws, "message", { signal });
      ws.send(JSON.stringify({ type: "candidate", format, level }));
      ws.send(data);
      const [message] = await reply;
      const { action, decompressMs } = JSON.parse(message.toString());
      if (action !== "report-compression" || !Number.isFinite(decompressMs) || decompressMs < 0) {
        throw new Error("解凍時間を取得できませんでした");
      }

      // 128 kbps = 16 バイト/ms
      const transferMs = data.length / 16;
      const totalMs = compressMs + transferMs + decompressMs;
      const best = totalMs < bestTotalMs;
      if (best) {
        bestTotalMs = totalMs;
        selected = { format, level };
        archiveBytes = data.length;
      }
      ws.send(JSON.stringify({
        type: "result", format, level, bytes: data.length,
        compressMs, transferMs, decompressMs, totalMs, best,
      }));
    }
  }
  if (!selected) throw new Error("圧縮形式を選定できませんでした");
  return { selected, archiveBytes };
}

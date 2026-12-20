import { init, decompress } from "/vendor/zstd.mjs";

let initialized = false;

export async function decompressZstd(
  compressed: ArrayBuffer,
  recordInitialization?: (durationMs: number) => void,
): Promise<Uint8Array> {
  //初回のみ初期化
  if (!initialized) {
    const startedAt = performance.now();
    await init("/vendor/zstd.wasm");
    recordInitialization?.(performance.now() - startedAt);
    initialized = true;
  }
  //Zstdファイルを解凍
  return decompress(new Uint8Array(compressed));
}

//解凍したTarバイナリからファイルを取り出す
export function readTarFiles(tar: Uint8Array): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  const decorder = new TextDecoder();
  let offset = 0;

  while (offset + 512 <= tar.length) {
    //先頭512バイトにあるヘッダーの取得
    const header = tar.subarray(offset, offset + 512);
    //ヘッダー内の先頭100バイトはファイル名
    const name = decorder.decode(header.subarray(0, 100)).split("\0")[0];
    if (!name) break;
    //tarでは8進数で記録されている
    const size = parseInt(decorder.decode(header.subarray(124, 136)), 8);
    //データの始まり位置
    const start = offset + 512;
    //データの始まり位置からデータの末尾までを追加
    files.set(name, tar.subarray(start, start + size));
    //次のヘッダーへ移動
    //データは512の倍数分の領域を確保する
    offset = start + Math.ceil(size / 512) * 512;
  }
  return files;
}

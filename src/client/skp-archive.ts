import { init, decompress } from "/vendor/zstd.mjs";

let initialization: Promise<void> | undefined;

export function initializeZstd(): Promise<void> {
  initialization ??= init("/vendor/zstd.wasm").catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

export function decompressZstd(compressed: ArrayBuffer): Uint8Array {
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

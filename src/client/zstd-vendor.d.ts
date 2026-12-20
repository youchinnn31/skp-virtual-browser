declare module "*/vendor/zstd.mjs" {
  export function init(path?: string): Promise<void>;
  export function decompress(buffer: Uint8Array): Uint8Array;
}

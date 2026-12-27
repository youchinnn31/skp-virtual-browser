declare module "*/brotli/index.js" {
  const brotli: Promise<{ decompress(data: Uint8Array): Uint8Array }>;
  export default brotli;
}

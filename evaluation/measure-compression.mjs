import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { cpus } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { constants, createGzip, createZstdCompress } from "node:zlib";
import puppeteer from "puppeteer-core";

const directories = process.argv.slice(2);
if (!directories.length || !process.env.CHROME_PATH) {
  throw new Error(
    "CHROME_PATH=/path/to/chrome node evaluation/measure-compression.mjs <SKPディレクトリ> ...",
  );
}

const runs = 7;
const codecs = {
  "zstd-3": () =>
    createZstdCompress({ params: { [constants.ZSTD_c_compressionLevel]: 3 } }),
  "gzip-1": () => createGzip({ level: 1 }),
  "gzip-6": () => createGzip({ level: 6 }),
};
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function makeTar(directory) {
  const manifest = "skp-layer-map.json";
  const { layers } = JSON.parse(
    readFileSync(join(directory, manifest), "utf8"),
  );
  return execFileSync(
    "tar",
    [
      "-cf",
      "-",
      "-C",
      directory,
      "--",
      manifest,
      ...layers.map((layer) => layer.file),
    ],
    {
      maxBuffer: 512 * 1024 * 1024,
    },
  );
}

async function compress(tar, createCodec) {
  const start = performance.now();
  const chunks = await Readable.from(tar).pipe(createCodec()).toArray();
  const data = Buffer.concat(chunks);
  return { data, ms: performance.now() - start };
}

// ブラウザには計測対象のバイナリと zstd の実装だけを配信する。
const files = new Map([
  ["/", Buffer.from("<!doctype html>")],
  ["/zstd.mjs", readFileSync("public/vendor/zstd.mjs")],
  ["/zstd.wasm", readFileSync("public/vendor/zstd.wasm")],
]);
const server = createServer((request, response) => {
  const data = files.get(request.url);
  if (!data) {
    response.writeHead(404).end();
    return;
  }
  const types = {
    "/": "text/html",
    "/zstd.mjs": "text/javascript",
    "/zstd.wasm": "application/wasm",
  };
  response.setHeader(
    "Content-Type",
    types[request.url] ?? "application/octet-stream",
  );
  response.setHeader("Cache-Control", "no-store");
  response.end(data);
});

async function measureBrowser(page, codec, tarBytes) {
  return page.evaluate(
    async (codec, tarBytes, runs) => {
      const input = new Uint8Array(
        await (await fetch("/" + codec)).arrayBuffer(),
      );
      const { decompress } = await import("/zstd.mjs");
      const zstd = codec === "zstd-3";
      let currentError = null;
      if (zstd) {
        try {
          decompress(input);
        } catch (error) {
          currentError = error.message;
        }
      }
      const times = [];
      for (let i = 0; i <= runs; i++) {
        const start = performance.now();
        // サイズ不明のフレームでは、比較用に元の tar サイズを指定する。
        const output = zstd
          ? decompress(input, { defaultHeapSize: tarBytes })
          : new Uint8Array(
              await new Response(
                new Blob([input])
                  .stream()
                  .pipeThrough(new DecompressionStream("gzip")),
              ).arrayBuffer(),
            );
        if (i) times.push(performance.now() - start);
        if (output.length !== tarBytes)
          throw new Error("解凍後のサイズが一致しません");
        if (i === 0) {
          const original = new Uint8Array(
            await (await fetch("/tar")).arrayBuffer(),
          );
          if (!output.every((value, index) => value === original[index])) {
            throw new Error("解凍後のデータが一致しません");
          }
        }
      }
      return { times, currentError };
    },
    codec,
    tarBytes,
    runs,
  );
}

let browser;
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
  });
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.evaluate(async () => {
    const { init } = await import("/zstd.mjs");
    await init("/zstd.wasm");
  });
  const results = [];
  for (const directory of directories) {
    const tar = makeTar(directory);
    files.set("/tar", tar);
    const rows = [
      { codec: "raw", bytes: tar.length, compressMs: 0, decompressMs: 0 },
    ];
    for (const [codec, createCodec] of Object.entries(codecs)) {
      const times = [];
      for (let i = 0; i <= runs; i++) {
        const { data, ms } = await compress(tar, createCodec);
        if (i) times.push(ms);
        files.set("/" + codec, data);
      }
      const decoded = await measureBrowser(page, codec, tar.length);
      rows.push({
        codec,
        bytes: files.get("/" + codec).length,
        compressMs: median(times),
        decompressMs: median(decoded.times),
        currentError: decoded.currentError,
      });
    }
    results.push({ directory, rows });
  }
  console.log(
    JSON.stringify(
      {
        node: process.version,
        browser: await browser.version(),
        cpu: cpus()[0].model,
        runs,
        wasmBytes: files.get("/zstd.wasm").length,
        moduleBytes: files.get("/zstd.mjs").length,
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser?.close();
  server.close();
}

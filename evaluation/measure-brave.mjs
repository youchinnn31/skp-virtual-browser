import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { KnownDevices } from "puppeteer-core";
import { launchBraveWithShields } from "../src/server/launch-brave.ts";

// 外部通信と networkidle2 の待機時間を除いて、描画処理の差を測る。
const html = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<style>
  body { margin: 0 }
  header { position: fixed; inset: 0 0 auto; height: 60px; background: red; will-change: transform }
  article { padding: 8px; border: 1px solid blue }
  aside { position: absolute; top: 300px; left: 50px; width: 120px; height: 100px;
          background: green; transform: translate3d(50px, 20px, 0); will-change: transform }
</style>
<header>Title</header><aside>Fixed</aside>
${"<article>Text and layout</article>".repeat(800)}`;

async function measurePage() {
  const start = performance.now();
  let sum = 0;
  for (let i = 0; i < 3_000_000; i++) sum += Math.sin(i);
  const afterJs = performance.now();
  for (let i = 0; i < 5; i++) {
    document.body.style.width = `${390 + i}px`;
    sum += document.body.offsetHeight;
  }
  const afterLayout = performance.now();
  await new Promise((done) =>
    requestAnimationFrame(() => requestAnimationFrame(done)),
  );
  return {
    load: performance.getEntriesByType("navigation")[0].domComplete,
    js: afterJs - start,
    layout: afterLayout - afterJs,
    frames: performance.now() - afterLayout,
    sum,
  };
}

async function captureLayers(page, viewportOnly) {
  const directory = await mkdtemp(join(tmpdir(), "skp-brave-"));
  try {
    await page.evaluate(
      (path, visible) =>
        window.chrome.gpuBenchmarking.printToSkPicture(path, visible),
      directory,
      viewportOnly,
    );
    const manifest = await readFile(
      join(directory, "skp-layer-map.json"),
      "utf8",
    ).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (!manifest) return null;
    const { layers } = JSON.parse(manifest);
    if (
      layers.length < 2 ||
      !layers.some(({ screenSpaceTransform: matrix }) => matrix[12] !== 0)
    ) {
      throw new Error("複数レイヤーの移動座標を確認できません");
    }
    for (const layer of layers) {
      const file = await stat(join(directory, layer.file));
      if (
        file.size !== layer.sizeBytes ||
        !file.size ||
        layer.bounds.length !== 4 ||
        layer.screenSpaceTransform.length !== 16 ||
        typeof layer.layerId !== "string"
      ) {
        throw new Error(`SKP のレイヤー情報が不正です (${layer.file})`);
      }
    }
    return layers;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function checkCapture(page) {
  // 計測後に画面外のレイヤーを追加し、全体とビューポートの出力を比較する。
  await page.evaluate(async () => {
    const outside = document.createElement("aside");
    outside.style.top = "2000px";
    outside.textContent = "Outside viewport";
    document.body.append(outside);
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
  });
  const visible = await captureLayers(page, true);
  if (!visible) return "座標ファイルなし";
  const full = await captureLayers(page, false);
  const offscreen = full?.find(
    (layer) => layer.screenSpaceTransform[13] > 1800,
  );
  if (
    !offscreen ||
    visible.some((layer) => layer.layerId === offscreen.layerId)
  ) {
    throw new Error("画面外のレイヤーの除外を確認できません");
  }
  return `全体 ${full.length} / 画面内 ${visible.length}`;
}

async function benchmark(executablePath, url) {
  const start = performance.now();
  const browser = await launchBraveWithShields(executablePath);
  const startup = performance.now() - start;
  try {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.emulate(KnownDevices["Pixel 5"]);
    const samples = [];
    for (let i = 0; i <= 7; i++) {
      await page.goto(`${url}/${i}`);
      const sample = await page.evaluate(measurePage);
      if (i > 0) samples.push(sample);
    }
    const median = (key) =>
      samples.map((sample) => sample[key]).sort((a, b) => a - b)[3];
    return {
      Chromium: await browser.version(),
      起動: Math.round(startup),
      読込: Math.round(median("load")),
      JS: Math.round(median("js")),
      レイアウト: Math.round(median("layout")),
      描画待ち: Math.round(median("frames")),
      SKP: await checkCapture(page),
    };
  } finally {
    await browser.close();
  }
}

const browsers = process.argv.slice(2);
if (!browsers.length) {
  if (!process.env.BRAVE_PATH) process.loadEnvFile(".env");
  if (!process.env.BRAVE_PATH) throw new Error("BRAVE_PATH を指定してください");
  browsers.push("/opt/brave.com/brave/brave", process.env.BRAVE_PATH);
}
const server = createServer((_request, response) => {
  response.writeHead(200, {
    "Content-Type": "text/html",
    "Cache-Control": "no-store",
  });
  response.end(html);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
try {
  const results = {};
  for (const path of browsers) {
    results[path] = await benchmark(
      resolve(path),
      `http://127.0.0.1:${server.address().port}`,
    );
  }
  console.log(
    "単位 ms。起動は Shields 設定を含む1回、ページ処理は初回を除く7回の中央値。",
  );
  console.table(results);
} finally {
  server.close();
}

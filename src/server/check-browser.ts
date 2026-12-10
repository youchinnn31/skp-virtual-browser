import puppeteer from "puppeteer-core";
import { execFile } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
//一つのレイヤー情報の型定義
type Layer = {
  bounds: number[];
  file: string;
  layerId: string;
  screenSpaceTransform: number[];
  sizeBytes: number;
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
process.loadEnvFile(".env");
const BRAVE_PATH = process.env.BRAVE_PATH;
const SKP_OUTPUT_PATH = process.env.SKP_OUTPUT_PATH;
const SKP_STRIP_FONT_BIN = process.env.SKP_STRIP_FONT_BIN;
const nofontLayers: Layer[] = [];
if (
  BRAVE_PATH !== undefined &&
  SKP_OUTPUT_PATH !== undefined &&
  SKP_STRIP_FONT_BIN !== undefined
) {
  const browser = await puppeteer.launch({
    //Braveの実行ファイルへのパスを指定
    executablePath: BRAVE_PATH,
    headless: true,
    args: [
      "--enable-gpu-benchmarking", //Chromium独自(JS非標準API)のAPIであるwindows.chrome.gpubenchmarking を呼び出し可能にする
      "--no-sandbox", //Brave側のJSエンジンからファイルシステムを参照できるようにする
    ],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({
      deviceScaleFactor: 1,
      width: 390,
      height: 844,
      isMobile: true,
    });
    await page.goto("https://yahoo.co.jp/", {
      waitUntil: "domcontentloaded",
    });
    //Brave内で第一引数の関数が第二引数を受け取り実行する
    await page.evaluate((path) => {
      //Brave内でwindowオブジェクトを取得。as typeofはTS側での型付け(サーバ側でのTS実行に必要,Brave側の実行には関係ない)
      const browserWindow = window as typeof window & {
        chrome: {
          //gpuBenchmarking以降は非標準のため、windowオブジェクトの型に結びつける
          gpuBenchmarking: {
            printToSkPicture: (path: string) => void;
          };
        };
      };
      //SKPファイルの抽出
      browserWindow.chrome.gpuBenchmarking.printToSkPicture(path);
    }, SKP_OUTPUT_PATH);
    await page.screenshot({
      path: `${SKP_OUTPUT_PATH}/screenshot.png`,
      fullPage: true,
    });
    const manifestPath = join(SKP_OUTPUT_PATH, "skp-layer-map.json");
    //保存したレイヤー情報ファイルの取得
    const manifest: unknown = JSON.parse(await readFile(manifestPath, "utf-8"));
    //構造チェック
    if (
      typeof manifest !== "object" ||
      manifest === null ||
      "layers" in manifest === false ||
      Array.isArray(manifest.layers) === false ||
      manifest.layers.length === 0
    ) {
      throw new Error("マニフェストにレイヤー情報がありません");
    }
    //レイヤー情報ファイルからレイヤーのみ取得
    const layers: unknown[] = manifest.layers;
    //execFile()をawait使えるように変換
    const runFile = promisify(execFile);
    let count = 0;
    for (const layer of layers) {
      //レイヤーの型チェック
      if (!isLayer(layer))
        throw new Error(`skp_${count}.skp:レイヤーの形式が正しくありません`);
      const inputPath = join(SKP_OUTPUT_PATH, layer.file);
      const outputFileName = layer.file.replace(/\.skp$/, "_nofont.skp");
      const outputPath = join(SKP_OUTPUT_PATH, outputFileName);
      //各レイヤーのSKPからフォントの削除を実行
      const { stdout } = await runFile(SKP_STRIP_FONT_BIN, [
        "--input",
        inputPath,
        "--output",
        outputPath,
      ]);
      console.log(stdout);
      //フォント削除後のサイズを取得
      const { size } = await stat(outputPath);
      //フォント削除後のレイヤー情報の作成
      const nofontLayer = {
        ...layer,
        file: outputFileName,
        sizeBytes: size,
      };
      nofontLayers.push(nofontLayer);
      count++;
    }
    //フォント削除後のレイヤー情報ファイルの作成
    await writeFile(
      join(SKP_OUTPUT_PATH, "skp-layer-map-nofont.json"),
      JSON.stringify({ ...manifest, layers: nofontLayers }, null, 2),
      "utf8",
    );
  } catch (error) {
    console.error(error);
  } finally {
    await browser.close();
  }
} else {
  console.log("ブラウザへの環境変数の取得に失敗しました");
}

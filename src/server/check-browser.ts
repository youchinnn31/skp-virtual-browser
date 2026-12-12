import puppeteer from "puppeteer-core";
process.loadEnvFile(".env");
const BRAVE_PATH = process.env.BRAVE_PATH;
const SKP_OUTPUT_PATH = process.env.SKP_OUTPUT_PATH;
if (
  BRAVE_PATH !== undefined &&
  SKP_OUTPUT_PATH !== undefined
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
      waitUntil: "load",
    });
    //Brave内で第一引数の関数が第二引数を受け取り実行する
    await page.evaluate((path,viewport_only) => {
      //Brave内でwindowオブジェクトを取得。as typeofはTS側での型付け(サーバ側でのTS実行に必要,Brave側の実行には関係ない)
      const browserWindow = window as typeof window & {
        chrome: {
          //gpuBenchmarking以降の関数定義は非標準のため、windowオブジェクトの型に関数定義を結びつけることで、windowオブジェクトのメソッドとして使えるようにする
          gpuBenchmarking: {
            printToSkPicture: (path: string,viewport_only: boolean) => void;
          };
        };
      };
      //SKPファイルの抽出
      browserWindow.chrome.gpuBenchmarking.printToSkPicture(path,viewport_only);
    }, SKP_OUTPUT_PATH,true);
    await page.screenshot({
      path: `${SKP_OUTPUT_PATH}/screenshot.png`,
      fullPage: true,
    });
  } catch (error) {
    console.error(error);
  } finally {
    await browser.close();
  }
} else {
  console.log("ブラウザへの環境変数の取得に失敗しました");
}

import puppeteer from "puppeteer-core";
process.loadEnvFile(".env");
const BRAVE_PATH = process.env.BRAVE_PATH;
const SKP_OUTPUT_PATH = process.env.SKP_OUTPUT_PATH;
if (BRAVE_PATH !== undefined && SKP_OUTPUT_PATH !== undefined) {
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
    await page.goto("https://example.com/", {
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
    });
    const message = await page.content();
    console.log(message);
  } catch (error) {
    console.error(error);
  } finally {
    await browser.close();
  }
} else {
  console.log("ブラウザへの環境変数の取得に失敗しました");
}

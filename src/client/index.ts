import type { CanvasKit, Surface } from "canvaskit-wasm";
type Preview = {
  canvasKit: CanvasKit;
  surface: Surface;
};
const receiveButton = document.getElementById("receive-button");
const drawButton = document.getElementById("draw-button");
const status = document.getElementById("status");
if (
  !(receiveButton instanceof HTMLButtonElement) ||
  !(drawButton instanceof HTMLButtonElement) ||
  !status
) {
  throw new Error("SKPプレビューに必要なHTML要素が見つかりません");
}

let preview: Preview | null = null;
let savedBuffer: ArrayBuffer | null = null;
let savedFonts: Uint8Array[]|null=null;

function updateDrawButton(button: HTMLButtonElement): void {
  button.disabled = preview === null || savedBuffer === null;
}

async function initializePreview(): Promise<Preview> {
  const canvasKit = await CanvasKitInit({
    locateFile: (file) => `/canvaskit-patched/${file}`,
  });

  const surface = canvasKit.MakeCanvasSurface("preview-canvas");
  if (!surface) {
    throw new Error("CanvasKitのサーフェースを作成できませんでした");
  }
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.BLUE);
  surface.flush();
  return { canvasKit, surface };
}

const fontUrls=[
  "/fixtures/yahoo/NotoSansCJK-Regular.ttc",
  "/fixtures/yahoo/NotoSansCJK-Bold.ttc",
];

receiveButton.addEventListener("click", async () => {
  savedBuffer = null;
  receiveButton.disabled = true;
  updateDrawButton(drawButton);
  status.textContent = "受信中";

  try {
    //const response = await fetch("/fixtures/red_line.skp");
    const response = await fetch("/fixtures/yahoo/layer_0.skp");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const buffer: ArrayBuffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error("skpファイルが空です");
    }
    savedBuffer = buffer;
    status.textContent = `受信完了(${buffer.byteLength}バイト)`;

    //フォントの取得
    if(savedFonts===null){
      savedFonts=await Promise.all(
        fontUrls.map(async (url)=>{
          const response=await fetch(url);
          if(!response.ok){
            throw new Error(`フォントを取得できませんでした(HTTP &{response.status})`);
          }
          const fontBuffer:ArrayBuffer|null=await response.arrayBuffer();
          if(fontBuffer===null){
            throw new Error("フォントが空です");
          }
          return new Uint8Array(fontBuffer);
        })
      )
    }   

    drawButton.disabled = false;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `受信失敗(${message})`;
  } finally {
    receiveButton.disabled = false;
    updateDrawButton(drawButton);
  }
});

function drawFromBuffer(preview: Preview, buffer: ArrayBuffer): string {
  const canvasKit = preview.canvasKit;
  const surface = preview.surface;
  const deserializedBuffer = canvasKit.MakePicture(buffer);
  if (deserializedBuffer === null) {
    return "SKPのデシリアライズに失敗しました";
  }
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.WHITE);
  canvas.drawPicture(deserializedBuffer);
  surface.flush();
  deserializedBuffer.delete();
  return "SKP復元成功";
}

drawButton.addEventListener("click", () => {
  if (savedBuffer === null || preview === null) return;
  status.textContent = drawFromBuffer(preview, savedBuffer);
});

void initializePreview()
  .then((initializePreview) => {
    preview = initializePreview;
    updateDrawButton(drawButton);
  })
  .catch((error) => {
    console.error("CanvasKitの初期化に失敗しました", error);
  });
export {};

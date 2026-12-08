import type { Surface } from "canvaskit-wasm";
type Preview = {
  canvasKit: PatchedCanvasKit;
  surface: Surface;
  fontsRegistered: boolean;
};
const receiveButton = document.getElementById("receive-button");
const drawButton = document.getElementById("draw-button");
const deleteButton = document.getElementById("delete-button");
const status = document.getElementById("status");
if (
  !(receiveButton instanceof HTMLButtonElement) ||
  !(drawButton instanceof HTMLButtonElement) ||
  !(deleteButton instanceof HTMLButtonElement) ||
  !status
) {
  throw new Error("SKPプレビューに必要なHTML要素が見つかりません");
}

let preview: Preview | null = null;
let savedBuffer: ArrayBuffer | null = null;
let savedFonts: Uint8Array[] | null = null;

function updateDrawButton(button: HTMLButtonElement): void {
  button.disabled =
    preview === null || savedBuffer === null || savedFonts === null;
}

//CanvasKitの初期化
async function initializePreview(): Promise<Preview> {
  const canvasKit = await CanvasKitInit({
    //WASMの取得
    locateFile: (file) => `/canvaskit-self-webgl/${file}`,
  });

  const surface = canvasKit.MakeCanvasSurface("preview-canvas");
  if (!surface) {
    throw new Error("CanvasKitのサーフェースを作成できませんでした");
  }
  console.info("CanvasKit GPU:", surface.reportBackendTypeIsGPU());
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.BLUE);
  surface.flush();
  return { canvasKit, surface, fontsRegistered: false };
}

const fontUrls = [
  "/fixtures/yahoo/NotoSansCJK-Regular.ttc",
  "/fixtures/yahoo/NotoSansCJK-Bold.ttc",
];

receiveButton.addEventListener("click", async () => {
  savedBuffer = null;
  receiveButton.disabled = true;
  updateDrawButton(drawButton);
  status.textContent = "受信中";

  try {
    //フォントの取得
    if (savedFonts === null) {
      savedFonts = await Promise.all(
        fontUrls.map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) {
            throw new Error(
              `フォントを取得できませんでした(HTTP &{response.status})`,
            );
          }
          const fontBuffer: ArrayBuffer = await response.arrayBuffer();
          if (fontBuffer.byteLength === 0) {
            throw new Error("フォントが空です");
          }
          return new Uint8Array(fontBuffer);
        }),
      );
    }
    //const response = await fetch("/fixtures/red_line.skp");
    //const response = await fetch("/fixtures/yahoo/layer_0.skp");
    const response = await fetch("/fixtures/yahoo/layer_0_nofont.skp");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const buffer: ArrayBuffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error("skpファイルが空です");
    }
    status.textContent = `受信完了(${buffer.byteLength}バイト)`;
    savedBuffer = buffer;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `受信失敗(${message})`;
  } finally {
    receiveButton.disabled = false;
    updateDrawButton(drawButton);
  }
});

function drawFromBuffer(
  preview: Preview,
  buffer: ArrayBuffer,
  fonts: Uint8Array[],
): string {
  const canvasKit = preview.canvasKit;
  const surface = preview.surface;
  if (!preview.fontsRegistered) {
    canvasKit.SetPictureFonts(fonts);
    preview.fontsRegistered = true;
  }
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
  if (savedBuffer === null || preview === null || savedFonts === null) return;
  status.textContent = drawFromBuffer(preview, savedBuffer, savedFonts);
});

function deleteSurface(preview: Preview): string {
  const canvasKit = preview.canvasKit;
  const surface = preview.surface;
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.WHITE);
  surface.flush();
  return "画面リフレッシュ";
}

deleteButton.addEventListener("click", () => {
  if (preview === null) return;
  status.textContent = deleteSurface(preview);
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

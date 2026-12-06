console.info("Client entry loaded. Document state:", document.readyState);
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

async function initializePreview(): Promise<void> {
  const canvasKit=  await CanvasKitInit({
    locateFile: (file) => `/canvasKit/${file}`,
  });

  const surface=canvasKit.MakeCanvasSurface("preview-canvas");
  if(!surface){
    throw new Error("CanvasKitのサーフェースを作成できませんでした")
  }
  const canvas=surface.getCanvas();
  canvas.clear(canvasKit.BLUE);
  surface.flush();
}

void initializePreview().catch((error:Error) =>{
  console.log("Canvasの初期化に失敗しました",error);
})

let savedBuffer: ArrayBuffer | null = null;
receiveButton.addEventListener("click", async () => {
  drawButton.disabled = true;
  receiveButton.disabled = true;
  status.textContent = "受信中";

  try {
    const response = await fetch("/fixtures/red_line.skp");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const buffer: ArrayBuffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      throw new Error("skpファイルが空です");
    }
    savedBuffer = buffer;
    status.textContent = `受信完了(${buffer.byteLength}バイト)`;
    drawButton.disabled = false;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `受信失敗(${message})`;
  } finally {
    receiveButton.disabled = false;
  }
});

function drawFromBuffer(buffer: ArrayBuffer): string {
  return `描画完了(${buffer.byteLength}バイト)`;
}

drawButton.addEventListener("click", () => {
  if (savedBuffer === null) return;
  status.textContent = drawFromBuffer(savedBuffer);
});

export {};

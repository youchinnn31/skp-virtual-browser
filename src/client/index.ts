import type { Surface } from "canvaskit-wasm";
import {decompressZstd,readTarFiles} from "./skp-archive.js";
type Preview = {
  canvasKit: PatchedCanvasKit;
  surface: Surface;
  fontsRegistered: boolean;
};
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
//受け取ったjsonにlayers[]があるかどうか
//jsonの型がわからないのでunknown型
function hasLayers(data: unknown): data is { layers: unknown[] } {
  return (
    typeof data === "object" &&
    data !== null &&
    "layers" in data &&
    Array.isArray(data.layers) &&
    data.layers.length !== 0
  );
}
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
let savedFonts: Uint8Array[] | null = null;
let savedBuffers: ArrayBuffer[] | null = null;
let savedLayers: Layer[] | null = null;
function updateDrawButton(button: HTMLButtonElement): void {
  button.disabled =
    preview === null || savedBuffers === null || savedFonts === null;
}

//CanvasKitの初期化
async function initializePreview(): Promise<Preview> {
  const canvasKit = await CanvasKitInit({
    //WASMの取得
    locateFile: (file) => `/canvaskit-self-webgl/${file}`,
  });
  //GPU描画
  const surface = canvasKit.MakeCanvasSurface("preview-canvas");
  //CPU描画
  //const surface = canvasKit.MakeSWCanvasSurface("preview-canvas");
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

async function receiveSkpArchive(): Promise<ArrayBuffer> {
  //URLオブジェクトの作成
  //現在のURLと連結
  const url = new URL("/ws/skp", window.location.href);
  url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  //urlへの接続を確立
  const ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  let timeout: number | undefined;

  try {
    return await new Promise<ArrayBuffer>((resolve, reject) => {
      timeout = window.setTimeout(() => {
        reject(new Error("SKPの受信がタイムアウトしました"));
      }, 15_000);

      //コネクション
      ws.addEventListener("open", () => {
        //SKP要求メッセージを送信
        ws.send(JSON.stringify({ action: "get-skp" }));
      }, { once: true });

      //データの受け取り時
      ws.addEventListener("message", (event) => {
        //SKPの受信
        if (event.data instanceof ArrayBuffer) {
          resolve(event.data);
          return;
        }

        //エラーメッセージの受け取り
        try {
          const response: unknown = JSON.parse(String(event.data));
          if (
            typeof response === "object" &&
            response !== null &&
            "message" in response &&
            typeof response.message === "string"
          ) {
            reject(new Error(response.message));
            return;
          }
        } catch {
          reject(new Error("サーバーの応答をJSONとして読み取れませんでした"));
          return;
        }

        reject(new Error("サーバーから不正な応答を受信しました"));
      }, { once: true });

      //接続がエラーによって閉じられた場合
      ws.addEventListener("error", () => {
        reject(new Error("WebSocket接続に失敗しました"));
      }, { once: true });

      //接続が閉じられた場合
      ws.addEventListener("close", () => {
        reject(new Error("SKPの受信前にWebSocketが切断されました"));
      }, { once: true });
    });
  } finally {
    window.clearTimeout(timeout);
    //接続を閉じる
    ws.close();
  }
}

receiveButton.addEventListener("click", async () => {
  savedBuffers = null;
  savedLayers = null;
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
    const zstdFile = await receiveSkpArchive();
    console.log(`WebSocket受信 ${zstdFile.byteLength} B`);
    const tar = await decompressZstd(zstdFile);

    const files=readTarFiles(tar);

    const manifest=files.get("skp-layer-map.json");
    if(!manifest){
      throw new Error("マニフェストが見つかりません");
    }
    const layerMap: unknown = JSON.parse(new TextDecoder().decode(manifest));

    if (!hasLayers(layerMap) || !layerMap.layers.every(isLayer)) {
      throw new Error("レイヤー情報が正しくありません");
    }
    const layers = layerMap.layers;
    //複数SKPファイルの取得
    const buffers = layers.map(({file,sizeBytes}) => {
      //各SKPバッファの取得
      const bytes=files.get(file);
      if (!bytes||bytes.byteLength === 0||bytes.byteLength!==sizeBytes) {
        throw new Error(`${file}が空です`);
      }
      //bytesはtarの一部分のポインタを指しているため、新しくオブジェクトを作成する
      return new Uint8Array(bytes).buffer;
    });
    
    savedLayers = layers;
    savedBuffers = buffers;
    status.textContent = `${savedLayers.length}レイヤー受信完了`;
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
  buffers: ArrayBuffer[],
  fonts: Uint8Array[],
  layers: Layer[],
): string {
  const canvasKit = preview.canvasKit;
  const surface = preview.surface;
  if (!preview.fontsRegistered) {
    //フォントの登録
    //組み込み関数
    canvasKit.SetPictureFonts(fonts);
    preview.fontsRegistered = true;
  }
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.WHITE);
  let count = 0;
  buffers.forEach((buffer) => {
    const layer = layers[count];
    if (layer === undefined) return `layer_${count}のレイヤーが未定義です`;
    //レイヤーごとの座標の平行移動
    if (
      layer.screenSpaceTransform[12] === undefined ||
      layer.screenSpaceTransform[13] === undefined
    )
      return `${layer.file}の移動座標がありません`;
    const scaleX = layer.screenSpaceTransform[0];
    const scaleY = layer.screenSpaceTransform[5];
    if (scaleX === undefined || scaleY === undefined)
      return `${layer.file}の拡大縮小率がありません`;
    //SKPファイルのデシリアライズ
    const deserializedBuffer = canvasKit.MakePicture(buffer);
    if (deserializedBuffer === null) {
      return "SKPのデシリアライズに失敗しました";
    }
    //レイヤーごとに一時的に別の領域で描画する
    canvas.save();
    canvas.translate(
      layer.screenSpaceTransform[12],
      layer.screenSpaceTransform[13],
    );
    canvas.scale(scaleX, scaleY);
    canvas.clipRect(layer.bounds, canvasKit.ClipOp.Intersect, false);
    canvas.saveLayer();
    canvas.drawPicture(deserializedBuffer);
    //一つのキャンバスに合成
    canvas.restore();
    canvas.restore();
    //不要なSKPの削除
    deserializedBuffer.delete();
    count++;
  });
  //最終的なCanvasへの書き出し
  surface.flush();
  return "SKP復元成功";
}

drawButton.addEventListener("click", () => {
  if (
    savedBuffers === null ||
    preview === null ||
    savedFonts === null ||
    savedLayers === null
  )
    return;
  status.textContent = drawFromBuffer(
    preview,
    savedBuffers,
    savedFonts,
    savedLayers,
  );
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

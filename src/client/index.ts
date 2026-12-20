import type { Surface } from "canvaskit-wasm";
import { decompressZstd, readTarFiles } from "./skp-archive.js";
type Preview = {
  canvasKit: PatchedCanvasKit;
  surface: Surface;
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
const deleteButton = document.getElementById("delete-button");
const status = document.getElementById("status");
const navigateForm = document.getElementById("navigate-form");
const navigateUrl = document.getElementById("navigate-url");
const navigateButton = document.getElementById("navigate-button");
if (
  !(deleteButton instanceof HTMLButtonElement) ||
  !status ||
  !(navigateForm instanceof HTMLFormElement) ||
  !(navigateUrl instanceof HTMLInputElement) ||
  !(navigateButton instanceof HTMLButtonElement)
) {
  throw new Error("SKPプレビューに必要なHTML要素が見つかりません");
}

let preview: Preview | null = null;

// WebSocket接続後にCanvasKitを初期化し、描画に使うフォントを登録する。
async function initializePreview(): Promise<Preview> {
  const [canvasKit, fonts] = await Promise.all([
    CanvasKitInit({
      locateFile: (file) => `/canvaskit-self-webgl/${file}`,
    }),
    Promise.all(
      fontUrls.map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`フォントを取得できませんでした (HTTP ${response.status})`);
        }
        const fontBuffer = await response.arrayBuffer();
        if (fontBuffer.byteLength === 0) {
          throw new Error("フォントが空です");
        }
        return new Uint8Array(fontBuffer);
      }),
    ),
  ]);
  canvasKit.SetPictureFonts(fonts);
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
  return { canvasKit, surface };
}

const fontUrls = [
  "/fixtures/yahoo/NotoSansCJK-Regular.ttc",
  "/fixtures/yahoo/NotoSansCJK-Bold.ttc",
];

let skpSocket: WebSocket | null = null;

type SkpRequest = { action: "navigate"; url: string };
type SkpTiming = {
  requestId: string;
  sentAt?: number;
  receivedAt?: number;
  drawEndedAt?: number;
  zstdInitializationMs: number;
  archivePreparationMs?: number;
  deserializeMs?: number;
  drawAndCompositeMs?: number;
};
let receiving = false;
let serverReady = false;

//URL送信ボタンの状態を更新する
const updateNavigateButton = (): void => {
  navigateButton.disabled =
    receiving || !serverReady || preview === null ||
    skpSocket?.readyState !== WebSocket.OPEN;
};

const prepareConnectedPreview = async (): Promise<void> => {
  if (preview === null) {
    status.textContent = "CanvasKitとフォントを初期化中";
    try {
      preview = await initializePreview();
      if (skpSocket?.readyState === WebSocket.OPEN) {
        status.textContent = serverReady ? "URLを入力してください" : "サーバーの準備中";
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `初期化失敗(${message})`;
    }
  }
  updateNavigateButton();
};

//WS接続を試す
const connectSkpSocket = (): WebSocket => {
  //未接続の場合接続する
  if (
    skpSocket?.readyState !== WebSocket.OPEN &&
    skpSocket?.readyState !== WebSocket.CONNECTING
  ) {
    //新しくオブジェクトを作成する
    //現在のURLと連結する
    //現在のURLの右側に連結する
    const url = new URL("/ws/skp", window.location.href);
    url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    //urlへの接続を開始
    serverReady = false;
    const ws = new WebSocket(url);
    skpSocket = ws;
    ws.binaryType = "arraybuffer";
    ws.addEventListener("open", () => {
      if (preview === null) void prepareConnectedPreview();
      else status.textContent = "サーバーの準備中";
    }, { once: true });
    ws.addEventListener("message", (event) => {
      if (skpSocket !== ws || serverReady || typeof event.data !== "string") return;
      const message: unknown = JSON.parse(event.data);
      if (typeof message !== "object" || message === null || !("type" in message)) return;

      if (message.type === "ready") {
        serverReady = true;
        if (preview !== null) status.textContent = "URLを入力してください";
        updateNavigateButton();
      } else if (message.type === "error" && "message" in message &&
                 typeof message.message === "string") {
        status.textContent = `サーバーの準備失敗(${message.message})`;
      }
    });
    ws.addEventListener("close", () => {
      if (skpSocket !== ws) return;
      serverReady = false;
      updateNavigateButton();
    }, { once: true });
  }
  return skpSocket;
};

//skpの受け取り処理
async function receiveSkpArchive(
  request: SkpRequest,
  timing: SkpTiming,
): Promise<ArrayBuffer> {
  //WSの接続を試す
  const ws = connectSkpSocket();
  const listeners = new AbortController();
  const options = { once: true, signal: listeners.signal };

  let timeout: number | undefined;
  let responseReceived = false;

  try {
    return await new Promise<ArrayBuffer>((resolve, reject) => {
      timeout = window.setTimeout(() => {
        reject(new Error("SKPの受信がタイムアウトしました"));
      }, 15_000);

      //データの受け取り時
      ws.addEventListener(
        "message",
        (event) => {
          const receivedAt = performance.now();
          //SKPの受信
          if (event.data instanceof ArrayBuffer) {
            responseReceived = true;
            timing.receivedAt = receivedAt;
            resolve(event.data);
            return;
          }

          //エラーメッセージの受け取り
          try {
            const response: unknown = JSON.parse(String(event.data));
            if (typeof response === "object" && response !== null && "type" in response) {
              if (response.type === "error" && "message" in response &&
                  typeof response.message === "string") {
                responseReceived = true;
                reject(new Error(response.message));
                return;
              }
            }
          } catch {
            reject(new Error("サーバーの応答をJSONとして読み取れませんでした"));
            return;
          }

          reject(new Error("サーバーから不正な応答を受信しました"));
        },
        options,
      );

      //接続がエラーによって閉じられた場合
      ws.addEventListener(
        "error",
        () => {
          reject(new Error("WebSocket接続に失敗しました"));
        },
        options,
      );

      //接続が閉じられた場合
      ws.addEventListener(
        "close",
        () => {
          reject(new Error("SKPの受信前にWebSocketが切断されました"));
        },
        options,
      );

      //SKP要求の処理
      const sendRequest = () => {
        try {
          const message = JSON.stringify({ ...request, requestId: timing.requestId });
          timing.sentAt = performance.now();
          ws.send(message);
        } catch (error) {
          reject(error);
        }
      };

      //既に接続が確立している場合
      if (ws.readyState === WebSocket.OPEN) {
        //SKPの要求
        sendRequest();
      } else {
      //今接続を確立した場合
        //WSの接続
        //その後SKPの要求
        ws.addEventListener("open", sendRequest, options);
      }
    });
  } catch (error) {
    if (!responseReceived) {
      if (skpSocket === ws) {
        skpSocket = null;
      }
      ws.close();
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
    //受信ボタンを押すたびに(message,errorは受信が成功しても残る)登録したリスナーを解除する
    listeners.abort();
  }
}

const receiveSkp = async (request: SkpRequest): Promise<void> => {
  const currentPreview = preview;
  if (receiving || currentPreview === null) return;
  receiving = true;
  updateNavigateButton();
  status.textContent = "受信中";

  const timing: SkpTiming = {
    requestId: Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
      value.toString(16).padStart(8, "0"),
    ).join(""),
    zstdInitializationMs: 0,
  };
  let failure: string | undefined;

  try {
    const zstdFile = await receiveSkpArchive(request, timing);
    const preparationStartedAt = performance.now();
    const tar = await decompressZstd(zstdFile, (durationMs) => {
      timing.zstdInitializationMs = durationMs;
    });

    const files = readTarFiles(tar);

    const manifest = files.get("skp-layer-map.json");
    if (!manifest) {
      throw new Error("マニフェストが見つかりません");
    }
    const layerMap: unknown = JSON.parse(new TextDecoder().decode(manifest));

    if (!hasLayers(layerMap) || !layerMap.layers.every(isLayer)) {
      throw new Error("レイヤー情報が正しくありません");
    }
    const layers = layerMap.layers;
    //複数SKPファイルの取得
    const buffers = layers.map(({ file, sizeBytes }) => {
      //各SKPバッファの取得
      const bytes = files.get(file);
      if (!bytes || bytes.byteLength === 0 || bytes.byteLength !== sizeBytes) {
        throw new Error(`${file}が空です`);
      }
      //bytesはtarの一部分のポインタを指しているため、新しくオブジェクトを作成する
      return new Uint8Array(bytes).buffer;
    });

    timing.archivePreparationMs =
      performance.now() - preparationStartedAt - timing.zstdInitializationMs;

    drawFromBuffer(currentPreview, buffers, layers, timing);
    status.textContent = "SKP復元成功";
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
    status.textContent = `受信失敗(${failure})`;
  } finally {
    const requestToReceiveMs =
      timing.sentAt !== undefined && timing.receivedAt !== undefined
        ? timing.receivedAt - timing.sentAt
        : undefined;
    if (timing.receivedAt !== undefined && skpSocket?.readyState === WebSocket.OPEN) {
      try {
        skpSocket.send(JSON.stringify({
          action: "report-timing",
          requestId: timing.requestId,
          failure,
          requestToReceiveMs,
          zstdInitializationMs: timing.zstdInitializationMs,
          archivePreparationMs: timing.archivePreparationMs,
          deserializeMs: timing.deserializeMs,
          drawAndCompositeMs: timing.drawAndCompositeMs,
          requestToDrawEndMs:
            timing.sentAt !== undefined && timing.drawEndedAt !== undefined
              ? timing.drawEndedAt - timing.sentAt
              : undefined,
        }));
      } catch (error) {
        console.warn("計測結果を送信できませんでした", error);
      }
    }
    receiving = false;
    updateNavigateButton();
  }
};

navigateForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (navigateButton.disabled) return;
  void receiveSkp({ action: "navigate", url: navigateUrl.value });
});

connectSkpSocket();

function drawFromBuffer(
  preview: Preview,
  buffers: ArrayBuffer[],
  layers: Layer[],
  timing: SkpTiming,
): void {
  const drawStartedAt = performance.now();
  let deserializeMs = 0;
  const canvasKit = preview.canvasKit;
  const surface = preview.surface;
  const canvas = surface.getCanvas();
  canvas.clear(canvasKit.WHITE);
  for (const [index, buffer] of buffers.entries()) {
    const layer = layers[index];
    if (layer === undefined) throw new Error(`layer_${index}のレイヤーが未定義です`);
    //レイヤーごとの座標の平行移動
    if (
      layer.screenSpaceTransform[12] === undefined ||
      layer.screenSpaceTransform[13] === undefined
    )
      throw new Error(`${layer.file}の移動座標がありません`);
    const scaleX = layer.screenSpaceTransform[0];
    const scaleY = layer.screenSpaceTransform[5];
    if (scaleX === undefined || scaleY === undefined)
      throw new Error(`${layer.file}の拡大縮小率がありません`);
    //SKPファイルのデシリアライズ
    const deserializeStartedAt = performance.now();
    const deserializedBuffer = canvasKit.MakePicture(buffer);
    deserializeMs += performance.now() - deserializeStartedAt;
    if (deserializedBuffer === null) {
      throw new Error(`SKPのデシリアライズに失敗しました (${layer.file})`);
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
  }
  // 実験の終了点は描画APIの復帰直後。
  surface.flush();
  const drawEndedAt = performance.now();
  timing.drawEndedAt = drawEndedAt;
  timing.deserializeMs = deserializeMs;
  timing.drawAndCompositeMs = drawEndedAt - drawStartedAt - deserializeMs;
}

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

export {};

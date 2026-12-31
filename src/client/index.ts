import type { Surface } from "canvaskit-wasm";
// import { decompressZstd, initializeZstd } from "./skp-archive.js";
import brotli from "/brotli/index.js";
import { decompressArchive, readTarFiles } from "./skp-archive.js";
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
const evaluationButton = document.getElementById("evaluation-button");
const evaluationStatus = document.getElementById("evaluation-status");
const evaluationDownload = document.getElementById("evaluation-download");
if (
  !(deleteButton instanceof HTMLButtonElement) ||
  !status ||
  !(navigateForm instanceof HTMLFormElement) ||
  !(navigateUrl instanceof HTMLInputElement) ||
  !(navigateButton instanceof HTMLButtonElement) ||
  !(evaluationButton instanceof HTMLButtonElement) ||
  !evaluationStatus ||
  !(evaluationDownload instanceof HTMLAnchorElement)
) {
  throw new Error("SKPプレビューに必要なHTML要素が見つかりません");
}

let preview: Preview | null = null;

// 解凍時間の計測前にBrotliを初期化する。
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
    // initializeZstd(),
    brotli,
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
let preloadSocket: WebSocket | undefined;

function createId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
    value.toString(16).padStart(8, "0"),
  ).join("");
}

const clientId = localStorage.getItem("skpClientId") ?? createId();
localStorage.setItem("skpClientId", clientId);

type SkpRequest = { action: "navigate" | "preload"; url: string };
type SkpTiming = {
  requestId: string;
  sentAt?: number;
  receivedAt?: number;
  drawEndedAt?: number;
  archivePreparationMs?: number;
  deserializeMs?: number;
  drawAndCompositeMs?: number;
};
let receiving = false;
let serverReady = false;
let evaluating = false;

const updateControls = (): void => {
  const disabled =
    receiving || evaluating || !serverReady || preview === null ||
    skpSocket?.readyState !== WebSocket.OPEN;
  navigateButton.disabled = disabled;
  evaluationButton.disabled = disabled;
  deleteButton.disabled = receiving || evaluating;
};

function handleEvaluationMessage(message: Record<string, unknown>): void {
  if (message.type === "evaluation-trial" && typeof message.url === "string") {
    const trial = message.run === 0 ? "初回選定" : `再アクセス ${message.run}/${message.repeat}`;
    evaluationStatus!.textContent = `URL ${message.index}/${message.count} / ${trial} / ${message.url}`;
    void receiveSkp({ action: "navigate", url: message.url });
  } else if (message.type === "evaluation-complete" && typeof message.download === "string") {
    evaluating = false;
    evaluationStatus!.textContent = `評価完了（${message.completed}回実施、失敗${message.failures}回）`;
    evaluationDownload!.setAttribute("href", message.download);
    evaluationDownload!.hidden = false;
    updateControls();
  } else if (message.type === "evaluation-error") {
    evaluating = false;
    evaluationStatus!.textContent = `評価失敗（${message.message}）`;
    updateControls();
  }
}

const prepareConnectedPreview = async (): Promise<void> => {
  if (preview === null) {
    status.textContent = "CanvasKit、フォント、Brotliを初期化中";
    try {
      preview = await initializePreview();
      void preloadSites();
      if (skpSocket?.readyState === WebSocket.OPEN) {
        status.textContent = serverReady ? "URLを入力してください" : "サーバーの準備中";
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `初期化失敗(${message})`;
    }
  }
  updateControls();
};

function openSkpSocket(): WebSocket {
  const url = new URL("/ws/skp", window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  return ws;
}

const connectSkpSocket = (): WebSocket => {
  //未接続の場合接続する
  if (
    skpSocket?.readyState !== WebSocket.OPEN &&
    skpSocket?.readyState !== WebSocket.CONNECTING
  ) {
    serverReady = false;
    const ws = openSkpSocket();
    skpSocket = ws;
    ws.addEventListener("open", () => {
      if (preview === null) void prepareConnectedPreview();
      else status.textContent = "サーバーの準備中";
    }, { once: true });
    ws.addEventListener("message", (event) => {
      if (skpSocket !== ws || typeof event.data !== "string" || (serverReady && (!evaluating || receiving))) return;
      const message: unknown = JSON.parse(event.data);
      if (typeof message !== "object" || message === null || !("type" in message)) return;

      if (evaluating) {
        handleEvaluationMessage(message as Record<string, unknown>);
      } else if (message.type === "ready") {
        serverReady = true;
        if (preview !== null) status.textContent = "URLを入力してください";
        updateControls();
      } else if (message.type === "error" && "message" in message &&
                 typeof message.message === "string") {
        status.textContent = `サーバーの準備失敗(${message.message})`;
      }
    });
    ws.addEventListener("close", () => {
      if (skpSocket !== ws) return;
      serverReady = false;
      if (evaluating) {
        evaluating = false;
        evaluationStatus.textContent = "接続が切れたため評価を中断しました";
      }
      updateControls();
    }, { once: true });
  }
  return skpSocket;
};

//skpの受け取り処理
async function receiveSkpArchive(
  request: SkpRequest,
  timing: SkpTiming,
  ws: WebSocket,
): Promise<Uint8Array> {
  const listeners = new AbortController();
  const options = { once: true, signal: listeners.signal };

  let responseReceived = false;

  try {
    return await new Promise<Uint8Array>((resolve, reject) => {
      let format: string | undefined;

      ws.addEventListener(
        "message",
        async (event) => {
          try {
            if (event.data instanceof ArrayBuffer && format) {
              responseReceived = true;
              timing.receivedAt = performance.now();
              resolve(await decompressArchive(format, event.data));
              return;
            }

            const response = JSON.parse(event.data);
            if (response.type === "ready" && request.action === "preload") {
              sendRequest();
            } else if (response.type === "cached" && request.action === "preload") {
              responseReceived = true;
              resolve(new Uint8Array());
            } else if (response.type === "archive" && typeof response.format === "string") {
              format = response.format;
            } else if (response.type === "error") {
              responseReceived = true;
              reject(new Error(response.message));
            } else {
              reject(new Error("サーバーから不正な応答を受信しました"));
            }
          } catch (error) {
            reject(error);
          }
        },
        { signal: listeners.signal },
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
          const requestId = request.action === "navigate" ? timing.requestId : undefined;
          const message = JSON.stringify({ ...request, clientId, requestId });
          timing.sentAt = performance.now();
          ws.send(message);
        } catch (error) {
          reject(error);
        }
      };

      // 事前計測用の新しい接続では、サーバーのreadyを待つ。
      if (ws.readyState === WebSocket.OPEN) sendRequest();
    });
  } catch (error) {
    if (!responseReceived) {
      ws.close();
    }
    throw error;
  } finally {
    //受信ボタンを押すたびに(message,errorは受信が成功しても残る)登録したリスナーを解除する
    listeners.abort();
  }
}

// ?preload=https://example.com/&preload=https://example.org/
async function preloadSites(): Promise<void> {
  const urls = new URLSearchParams(location.search).getAll("preload");
  if (!urls.length) return;
  const ws = openSkpSocket();
  preloadSocket = ws;
  try {
    for (const url of urls) {
      await receiveSkpArchive({ action: "preload", url }, { requestId: createId() }, ws);
    }
  } catch (error) {
    if (preloadSocket === ws) console.warn("事前計測に失敗しました", error);
  } finally {
    ws.close();
    preloadSocket = undefined;
  }
}

const receiveSkp = async (request: SkpRequest): Promise<void> => {
  const currentPreview = preview;
  if (receiving || currentPreview === null) return;
  preloadSocket?.close();
  preloadSocket = undefined;
  receiving = true;
  updateControls();
  status.textContent = "受信中";

  const timing: SkpTiming = {
    requestId: createId(),
  };
  let failure: string | undefined;

  try {
    const tar = await receiveSkpArchive(request, timing, connectSkpSocket());
    const preparationStartedAt = performance.now();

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

    timing.archivePreparationMs = performance.now() - preparationStartedAt;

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
    updateControls();
  }
};

navigateForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (navigateButton.disabled) return;
  void receiveSkp({
    action: "navigate",
    url: navigateUrl.value,
  });
});

evaluationButton.addEventListener("click", () => {
  if (evaluationButton.disabled || !skpSocket) return;
  preloadSocket?.close();
  preloadSocket = undefined;
  evaluating = true;
  evaluationDownload.hidden = true;
  evaluationStatus.textContent = "評価を準備中";
  updateControls();
  skpSocket.send(JSON.stringify({ action: "start-evaluation" }));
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

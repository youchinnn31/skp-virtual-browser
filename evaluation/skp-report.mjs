import { makeWorkbook } from "./workbook.mjs";

// 時刻の起点を見出しに明示し、試行別の値と統計で同じ定義を使う。
const mainMetrics = [
  ["要求送信から描画完了まで (ms)", (t) => t.client?.requestToDrawEndMs],
  ["往復転送の推定時間 (ms)", (t) => t.roundTripTransferResidualMs],
  ["送信した圧縮データ量 (B)", (t) => t.measuredCompression ? null : t.archiveBytes],
  ["ページ開始から最大LCPまで (ms)", (t) => t.largest?.startTime],
  ["ページ開始から登録要素の描画まで (ms)", (t) => t.captureReason === "lcp" ? t.details?.candidate?.startTime : null],
  ["ページ開始からXPath一致検出まで (ms)", (t) => t.captureReason === "lcp" ? t.details?.readyMs : null],
  ["ページ開始からSKP取得開始まで (ms)", (t) => t.server?.navigationToCaptureStartMs],
  ["ページ開始からデータ送信開始まで (ms)", (t) => t.server?.navigationToSendMs],
  ["ページ開始からnetworkidle2まで (ms)", (t) => t.networkIdleMs],
];

const processingMetrics = [
  ["圧縮前のtarサイズ (B)", (t) => t.details?.tarBytes],
  ["圧縮後のサイズ比 (%)", (t) => t.archiveBytes * 100 / t.details?.tarBytes],
  ["サーバー処理全体 (ms)", (t) => t.server?.requestToArchiveReadyMs],
  ["SKP取得 (ms)", (t) => t.server?.skpAcquisitionMs],
  ["tar作成 (ms)", (t) => t.server?.tarMs],
  ["tar読み込み (ms)", (t) => t.server?.archiveReadMs],
  ["端末でのtar展開・準備 (ms)", (t) => t.client?.archivePreparationMs],
  ["端末でのSKP復元 (ms)", (t) => t.client?.deserializeMs],
  ["端末での描画・合成 (ms)", (t) => t.client?.drawAndCompositeMs],
];

function statistics(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return [0, null, null, null];
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return [sorted.length, median, sorted[0], sorted.at(-1)];
}

function imageQuality(image) {
  return image.quality ?? "可逆";
}

function readTrial({ run, result }) {
  const t = JSON.parse(result);
  const images = (t.details?.layers ?? []).flatMap((layer) => (layer.images ?? []).map((image) => ({
    ...image, file: layer.file,
  })));
  const qualities = [...new Set(images.filter((image) => image.format === "webp").map(imageQuality))];
  return {
    ...t, run, label: run ? `再アクセス ${run}` : "初回選定", images,
    webp: qualities.join("、") || (t.details ? "WebPなし" : null),
    largest: t.observation ? t.observation.largest : t.details?.candidate,
    networkIdleMs: t.observation ? t.observation.networkIdleMs : t.details?.readyMs,
  };
}

function captureReason(t) {
  if (t.captureReason === "lcp") return "登録XPathに一致";
  if (t.captureReason === "networkidle2") return t.run ? "networkidle2まで待機" : "初回のLCP観測終了";
  return null;
}

const guide = [
  ["項目", "説明"],
  ["URL別集計", "再アクセスの成功分だけを集計します。初回選定は試行別結果に記載します。"],
  ["試行別結果", "初回も再アクセスも、採用した条件の圧縮データを1件送信します。"],
  ["空欄", "対象外、未計測、または計算に必要な値が不足している項目です。"],
  ["ページ開始", "Braveで対象ページの読み込みを開始した時点です。LCPの時刻はページ内の時計、検出・取得・送信の時刻はサーバーの時計で測ります。"],
  ["登録要素の描画", "初回に登録したXPathと一致するLCP候補が描画された時刻です。"],
  ["XPath一致検出", "サーバーが一致の通知を受けた時刻です。ここからSKP取得の準備を始めます。"],
  ["最大LCP", "networkidle2までに観測した最大面積のLCP候補の描画時刻です。同じ面積なら遅い候補を採用します。"],
  ["networkidle2", "同時に進行中の通信が2件以下の状態が500 ms続いた時点です。"],
  ["XPath一致率", "再アクセス成功数のうち、登録XPathへの一致でSKP取得を開始した割合です。"],
  ["最大要素一致率", "初回と再アクセスの両方で最大要素のXPathを取得できた試行のうち、両者が一致した割合です。"],
  ["描画完了", "端末が要求を送信してからCanvasKitのsurface.flush()が戻るまでを計測します。"],
  ["往復転送の推定時間", "要求送信からデータ受信完了までの時間から、サーバー処理全体を引きます。要求送信とデータ受信の両方、計測外の待ち時間を含みます。"],
  ["サーバー処理全体", "要求受信から圧縮済みデータの送信開始までです。ページの読み込み時間を含みます。"],
  ["圧縮後のサイズ比", "採用した圧縮データのサイズ ÷ 圧縮前のtarサイズ × 100です。"],
  ["WebP品質", "画像要素ごとに、全サンプルのSSIMULACRA2が70以上になる最小品質を採用します。基準を満たせない場合は可逆です。"],
  ["SKP内画像", "実際にSKPに格納された画像です。試行別結果のWebP品質は、この画像に使われた品質の一覧です。"],
  ["圧縮比較", "サーバーで同じtarを42通りの条件で圧縮し、最小のデータを採用します。同じサイズなら先に試した条件を採用します。"],
];

export function createWorkbook(db) {
  const trials = db.prepare("SELECT run, result FROM trials ORDER BY rowid").all().map(readTrial);
  const summary = [[
    "URL", "再アクセス成功数", "再アクセス失敗数", "圧縮形式", "圧縮レベル",
    "描画完了の中央値 (ms)", "往復転送の中央値 (ms)", "転送量の中央値 (B)",
    "最大LCPの中央値 (ms)", "XPath一致率 (%)", "最大要素一致率 (%)", "最大要素の比較数",
  ]];
  const stats = [["URL", "再アクセスの評価項目", "有効件数", "中央値", "最小値", "最大値"]];
  const comparison = [[
    "URL", "採用結果", "圧縮形式", "圧縮レベル", "圧縮後のサイズ (B)", "圧縮後のサイズ比 (%)",
  ]];
  for (const initial of trials.filter((t) => t.run === 0)) {
    const runs = trials.filter((t) => t.url === initial.url && t.run > 0);
    const success = runs.filter((t) => !t.failure);
    const observed = success.filter((t) => t.largest?.xpath && t.details?.savedXPath);
    const matched = success.filter((t) => t.captureReason === "lcp").length;
    const same = observed.filter((t) => t.largest.xpath === t.details.savedXPath).length;
    const values = [...mainMetrics, ...processingMetrics].map(([name, read]) => {
      const result = statistics(success.map(read));
      stats.push([initial.url, name, ...result]);
      return result[1];
    });
    summary.push([
      initial.url, success.length, runs.length - success.length, initial.compression?.format,
      initial.compression?.level, ...values.slice(0, 4),
      success.length ? matched * 100 / success.length : null,
      observed.length ? same * 100 / observed.length : null, observed.length,
    ]);
    for (const c of initial.details?.candidates ?? []) {
      const selected = c.format === initial.compression.format && c.level === initial.compression.level;
      comparison.push([initial.url, selected ? "採用" : null, c.format, c.level, c.bytes,
        c.bytes * 100 / initial.details.tarBytes]);
    }
  }
  const webp = db.prepare(`
    SELECT p.url, p.xpath, p.quality AS chosen, m.sk_image_id, m.width, m.height, m.quality, m.score, m.bytes
    FROM image_webp_profiles p LEFT JOIN image_webp_measurements m ON p.url = m.url AND p.xpath = m.xpath
    ORDER BY p.url, p.xpath, m.sk_image_id, m.quality
  `).all();
  return makeWorkbook({
    URL別集計: summary,
    試行別結果: [[
      "URL", "試行", "結果", "SKP取得のきっかけ", "実際のWebP品質", "圧縮形式", "圧縮レベル",
      ...mainMetrics.map(([name]) => name), "エラー内容",
    ], ...trials.map((t) => [
      t.url, t.label, t.failure ? "失敗" : "成功", captureReason(t), t.webp, t.compression?.format,
      t.compression?.level, ...mainMetrics.map(([, read]) => read(t)), t.failure,
    ])],
    指標別統計: stats,
    処理時間とサイズ: [[
      "URL", "試行", ...processingMetrics.map(([name]) => name),
      "初回の画質評価 (ms)",
    ], ...trials.map((t) => [
      t.url, t.label, ...processingMetrics.map(([, read]) => read(t)),
      t.server?.webpMeasurementMs,
    ])],
    LCPと画像要素: [[
      "URL", "試行", "初回に登録したXPath", "今回の最大要素のXPath", "最大面積 (px²)", "LCP観測エラー",
      "画像要素の一致数", "うち可逆指定数", "画像要素の未一致数", "遷移先URL", "要求ID",
    ], ...trials.map((t) => [
      t.url, t.label, t.details?.savedXPath, t.largest?.xpath, t.largest?.size, t.observation?.error,
      t.server?.matchedImages, t.server?.losslessImages, t.server?.missingImages, t.details?.finalUrl, t.requestId,
    ])],
    WebP品質: [[
      "URL", "画像要素のXPath", "採用品質", "画像ID", "幅 (px)", "高さ (px)", "候補品質", "SSIMULACRA2スコア", "候補サイズ (B)",
    ], ...webp.map((m) => [m.url, m.xpath, m.chosen ?? "可逆", m.sk_image_id, m.width, m.height, m.quality, m.score, m.bytes])],
    圧縮比較: comparison,
    SKP内画像: [[
      "URL", "試行", "レイヤー", "画像ID", "格納形式", "実際の品質", "画像サイズ (B)",
    ], ...trials.flatMap((t) => t.images.map((image) => [
      t.url, t.label, image.file, image.skImageId, image.format, imageQuality(image), image.sizeBytes,
    ]))],
    項目の説明: guide,
  }, { formatted: true });
}

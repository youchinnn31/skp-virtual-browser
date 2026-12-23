import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import puppeteer, { KnownDevices } from "puppeteer-core";

const sites = [
  ["Google", "https://www.google.com/"],
  ["Yahoo! JAPAN", "https://m.yahoo.co.jp/"],
  ["YouTube", "https://m.youtube.com/"],
  ["Yahoo!ニュース", "https://news.yahoo.co.jp/"],
  ["Amazon", "https://www.amazon.co.jp/"],
  ["NTTドコモ", "https://www.docomo.ne.jp/"],
  ["X", "https://x.com/?mx=2"],
  ["楽天市場", "https://www.rakuten.co.jp/"],
  ["Google日本", "https://www.google.co.jp/"],
  ["pixiv", "https://www.pixiv.net/"],
  ["Yahoo!天気", "https://weather.yahoo.co.jp/weather/"],
  ["アメブロ", "https://ameblo.jp/"],
  ["Wikipedia", "https://www.wikipedia.org/"],
  ["livedoor", "https://livedoor.com/lite/"],
  ["tenki.jp", "https://tenki.jp/lite/"],
  ["Instagram", "https://www.instagram.com/"],
  ["Facebook", "https://m.facebook.com/"],
  ["auポータル", "https://portal.auone.jp/"],
  ["note", "https://note.com/"],
  ["スポーツナビ", "https://sports.yahoo.co.jp/"],
  ["NHK", "https://www.nhk.or.jp/"],
  ["FC2", "https://fc2.com/"],
  ["Yahoo!ショッピング", "https://shopping.yahoo.co.jp/"],
  ["ニコニコ", "https://sp.nicovideo.jp/"],
  ["BLOG.JP", "https://blog.jp/"],
  ["コミックシーモア", "https://www.cmoa.jp/"],
  ["ウェザーニュース", "https://weathernews.jp/"],
  ["トリル", "https://trilltrill.jp/"],
  ["小説家になろう", "https://syosetu.com/"],
  ["メルカリ", "https://www.mercari.com/"],
];

const repeatCount = 5;
const postIdleObservationMs = Number(process.env.POST_IDLE_OBSERVATION_MS ?? 2000);
const navigationTimeoutMs = Number(process.env.NAVIGATION_TIMEOUT_MS ?? 120000);
const outputPath = resolve(process.env.OUTPUT_XLSX ?? "lcp-networkidle2.xlsx");
if (!process.env.BRAVE_PATH) {
  try {
    process.loadEnvFile(".env");
  } catch {}
}
const bravePath = process.env.BRAVE_PATH;
if (!bravePath) throw new Error("BRAVE_PATH が設定されていません（.env または環境変数）");

function installLcpObserver() {
  const history = [];
  const options = { reportAllChanges: true };
  function onLCP(callback, observerOptions) {
    if (observerOptions.reportAllChanges) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          callback({
            lcpMs: entry.startTime,
            callbackEpochMs: performance.timeOrigin + performance.now(),
          }, entry);
        }
      });
      observer.observe({ type: "largest-contentful-paint", buffered: true });
      window.__lcpObserver = observer;
    }
  }
  onLCP((metric, entry) => {
    history.push({
      update: history.length + 1,
      lcpMs: metric.lcpMs,
      callbackEpochMs: metric.callbackEpochMs,
      element: entry.element?.tagName?.toLowerCase() ?? null,
      size: entry.size,
    });
  }, options);
  window.__lcpMeasurement = {
    navigationStartEpochMs: performance.timeOrigin,
    history,
  };
}

async function getMeasurement(page, url) {
  await page.evaluateOnNewDocument(installLcpObserver);
  try {
    const response = await page.goto(url, {
      waitUntil: "networkidle2",
      timeout: navigationTimeoutMs,
    });
    const networkIdleEpochMs = Date.now();
    await new Promise((resolvePromise) => setTimeout(resolvePromise, postIdleObservationMs));
    const pageData = await page.evaluate(() => {
      const measurement = window.__lcpMeasurement;
      return measurement ? {
        navigationStartEpochMs: measurement.navigationStartEpochMs,
        history: measurement.history,
      } : null;
    });
    if (!response || !response.ok()) {
      throw new Error(`HTTP ${response?.status() ?? "responseなし"}`);
    }
    if (!pageData) throw new Error("ページ内LCP計測データを取得できませんでした");
    const history = pageData.history.map((entry) => ({
      ...entry,
      lcpDetectedMs: entry.callbackEpochMs - pageData.navigationStartEpochMs,
    }));
    const first = history[0];
    const last = history.at(-1);
    return {
      status: "成功",
      lcpMs: first?.lcpMs ?? null,
      onLcpDetectedMs: first?.lcpDetectedMs ?? null,
      networkIdleMs: networkIdleEpochMs - pageData.navigationStartEpochMs,
      finalLcpMs: last?.lcpMs ?? null,
      finalLcpDetectedMs: last?.lcpDetectedMs ?? null,
      history,
    };
  } catch (error) {
    const pageData = await page.evaluate(() => {
      const measurement = window.__lcpMeasurement;
      return measurement ? {
        navigationStartEpochMs: measurement.navigationStartEpochMs,
        history: measurement.history,
      } : null;
    }).catch(() => null);
    const history = pageData?.history.map((entry) => ({
      ...entry,
      lcpDetectedMs: entry.callbackEpochMs - pageData.navigationStartEpochMs,
    })) ?? [];
    const first = history[0];
    const last = history.at(-1);
    return {
      status: "失敗",
      error: error instanceof Error ? error.message : String(error),
      lcpMs: first?.lcpMs ?? null,
      onLcpDetectedMs: first?.lcpDetectedMs ?? null,
      networkIdleMs: null,
      finalLcpMs: last?.lcpMs ?? null,
      finalLcpDetectedMs: last?.lcpDetectedMs ?? null,
      history,
    };
  }
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (character) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
  })[character]);
}

function worksheet(rows) {
  const body = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      if (value === null || value === undefined || value === "") return "<c/>";
      const ref = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
      if (typeof value === "number" && Number.isFinite(value)) {
        return `<c r="${ref}"><v>${value}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

function columnName(number) {
  let name = "";
  while (number) {
    number--;
    name = String.fromCharCode(65 + number % 26) + name;
    number = Math.floor(number / 26);
  }
  return name;
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [filename, content] of files) {
    const name = Buffer.from(filename);
    const data = Buffer.from(content);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localParts.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function makeWorkbook(resultRows, summaryRows, historyRows) {
  const sheets = [resultRows, summaryRows, historyRows].map(worksheet);
  const files = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="計測結果" sheetId="1" r:id="rId1"/><sheet name="サイト別集計" sheetId="2" r:id="rId2"/><sheet name="LCP更新履歴" sheetId="3" r:id="rId3"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`],
    ...sheets.map((sheet, index) => [`xl/worksheets/sheet${index + 1}.xml`, sheet]),
  ];
  return zip(files);
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}
function standardDeviation(values) {
  if (values.length < 2) return values.length ? 0 : null;
  const average = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

const browser = await puppeteer.launch({
  executablePath: bravePath,
  headless: true,
  args: ["--enable-gpu-benchmarking", "--no-sandbox"],
});
const trials = [];
try {
  for (const [siteName, url] of sites) {
    for (let run = 1; run <= repeatCount; run++) {
      let result;
      let context;
      try {
        context = await browser.createBrowserContext();
        const page = await context.newPage();
        await page.emulate(KnownDevices["Pixel 5"]);
        await page.setCacheEnabled(false);
        page.setDefaultNavigationTimeout(navigationTimeoutMs);
        result = await getMeasurement(page, url);
      } catch (error) {
        result = { status: "失敗", error: error instanceof Error ? error.message : String(error), history: [] };
      } finally {
        await context?.close().catch(() => {});
      }
      const differenceMs = result.networkIdleMs != null && result.onLcpDetectedMs != null
        ? result.networkIdleMs - result.onLcpDetectedMs : null;
      const reductionRate = differenceMs != null && result.networkIdleMs
        ? differenceMs / result.networkIdleMs * 100 : null;
      const trial = { siteName, url, run, ...result, differenceMs, reductionRate };
      trials.push(trial);
      console.log(`${trials.length}/${sites.length * repeatCount} ${siteName} ${run}回目: ${result.status}`);
      const resultRows = [["サイト名", "URL", "計測回数", "LCP発生時刻(ms)", "onLCP検出時刻(ms)", "networkidle2検出時刻(ms)", "時間差(ms)", "短縮率(%)", "計測状態"], ...trials.map((item) => [item.siteName, item.url, item.run, item.lcpMs, item.onLcpDetectedMs, item.networkIdleMs, item.differenceMs, item.reductionRate, item.error ? `${item.status}: ${item.error}` : item.status])];
      const summaryRows = [["サイト名", "平均LCP発生時刻(ms)", "平均onLCP検出時刻(ms)", "平均networkidle2検出時刻(ms)", "平均時間差(ms)", "時間差の標準偏差(ms)", "平均短縮率(%)", "onLCPが先に検出された回数"]];
      const summaries = sites.map(([name]) => {
        const rows = trials.filter((item) => item.siteName === name);
        const valid = rows.filter((item) => item.status === "成功");
        const diffs = valid.map((item) => item.differenceMs).filter(Number.isFinite);
        return [name, mean(valid.map((item) => item.lcpMs).filter(Number.isFinite)), mean(valid.map((item) => item.onLcpDetectedMs).filter(Number.isFinite)), mean(valid.map((item) => item.networkIdleMs).filter(Number.isFinite)), mean(diffs), standardDeviation(diffs), mean(valid.map((item) => item.reductionRate).filter(Number.isFinite)), valid.filter((item) => item.differenceMs > 0).length];
      });
      summaryRows.push(...summaries);
      summaryRows.push(["30サイト算術平均", ...[1, 2, 3, 4, 5, 6].map((column) => mean(summaries.map((row) => row[column]).filter(Number.isFinite))), summaries.reduce((sum, row) => sum + row[7], 0)]);
      const historyRows = [["サイト名", "URL", "計測回数", "更新番号", "LCP発生時刻(ms)", "onLCP検出時刻(ms)", "要素", "size", "networkidle2検出時刻(ms)", "計測終了時点LCP(ms)"]];
      for (const item of trials) {
        if (!item.history.length) {
          historyRows.push([item.siteName, item.url, item.run, null, null, null, null, null, item.networkIdleMs, item.finalLcpMs]);
        }
        for (const update of item.history) {
          historyRows.push([item.siteName, item.url, item.run, update.update, update.lcpMs, update.lcpDetectedMs, update.element, update.size, item.networkIdleMs, item.finalLcpMs]);
        }
      }
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, makeWorkbook(resultRows, summaryRows, historyRows));
    }
  }
} finally {
  await browser.close();
}

console.log(`計測結果を保存しました: ${outputPath}`);

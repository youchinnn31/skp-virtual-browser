import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import puppeteer, { KnownDevices } from "puppeteer-core";

const sites = [
  ["Google", "https://www.google.com/"], ["Yahoo! JAPAN", "https://m.yahoo.co.jp/"],
  ["YouTube", "https://m.youtube.com/"], ["Yahoo!ニュース", "https://news.yahoo.co.jp/"],
  ["Amazon", "https://www.amazon.co.jp/"], ["NTTドコモ", "https://www.docomo.ne.jp/"],
  ["X", "https://x.com/?mx=2"], ["楽天市場", "https://www.rakuten.co.jp/"],
  ["Google日本", "https://www.google.co.jp/"], ["pixiv", "https://www.pixiv.net/"],
  ["Yahoo!天気", "https://weather.yahoo.co.jp/weather/"], ["アメブロ", "https://ameblo.jp/"],
  ["Wikipedia", "https://www.wikipedia.org/"], ["livedoor", "https://livedoor.com/lite/"],
  ["tenki.jp", "https://tenki.jp/lite/"], ["Instagram", "https://www.instagram.com/"],
  ["Facebook", "https://m.facebook.com/"], ["auポータル", "https://portal.auone.jp/"],
  ["note", "https://note.com/"], ["スポーツナビ", "https://sports.yahoo.co.jp/"],
  ["NHK", "https://www.nhk.or.jp/"], ["FC2", "https://fc2.com/"],
  ["Yahoo!ショッピング", "https://shopping.yahoo.co.jp/"], ["ニコニコ", "https://sp.nicovideo.jp/"],
  ["BLOG.JP", "https://blog.jp/"], ["コミックシーモア", "https://www.cmoa.jp/"],
  ["ウェザーニュース", "https://weathernews.jp/"], ["トリル", "https://trilltrill.jp/"],
  ["小説家になろう", "https://syosetu.com/"], ["メルカリ", "https://www.mercari.com/"],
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

function installLcpObserver(navigationId) {
  const history = [];
  function xpath(element) {
    const parts = [];
    for (let current = element; current; current = current.parentElement) {
      let index = 1;
      for (let sibling = current.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (sibling.localName === current.localName) index++;
      }
      parts.unshift(`${current.localName}[${index}]`);
    }
    return `/${parts.join("/")}`;
  }
  function collect(entries) {
    if (!entries.length) return;
    const callbackEpochMs = performance.timeOrigin + performance.now();
    const updates = entries.map((entry) => ({
      lcpMs: entry.startTime,
      callbackEpochMs,
      xpath: entry.element ? xpath(entry.element) : null,
      element: entry.element?.tagName?.toLowerCase() ?? null,
      size: entry.size,
    }));
    history.push(...updates);
    void window.reportLcpCandidates(navigationId, updates);
  }
  const options = { reportAllChanges: true };
  function onLCP(callback, observerOptions) {
    if (observerOptions.reportAllChanges) {
      const observer = new PerformanceObserver((list) => callback(list.getEntries()));
      observer.observe({ type: "largest-contentful-paint", buffered: true });
      window.__lcpObserver = observer;
    }
  }
  onLCP(collect, options);
  window.__lcpMeasurement = {
    navigationStartEpochMs: performance.timeOrigin,
    history,
    drain() {
      collect(window.__lcpObserver?.takeRecords() ?? []);
      return history;
    },
  };
}

async function getMeasurement(page, url, profileXPath, activeTrial, observeAfterIdleMs = postIdleObservationMs) {
  const navigationId = crypto.randomUUID();
  const rememberResponse = (response) => {
    const request = response.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      activeTrial.responseReady = response.ok() || response.status() === 304;
    }
  };
  page.on("response", rememberResponse);
  activeTrial.id = navigationId;
  activeTrial.profileXPath = profileXPath;
  activeTrial.match = undefined;
  activeTrial.responseReady = false;
  let stage = "LCP観測スクリプトの登録";
  try {
    await page.evaluateOnNewDocument(installLcpObserver, navigationId);
    stage = "networkidle2の待機";
    const navigationPromise = page.goto(url, { waitUntil: "networkidle2", timeout: navigationTimeoutMs })
      .then((response) => ({ response, epochMs: Date.now() }));
    const matchPromise = new Promise((resolvePromise) => { activeTrial.resolveMatch = resolvePromise; });
    const firstEvent = await Promise.race([navigationPromise, matchPromise]);
    const idle = firstEvent.matched ? await navigationPromise : firstEvent;
    const networkIdleEpochMs = idle.epochMs;
    stage = "LCP計測データの取得";
    await new Promise((resolvePromise) => setTimeout(resolvePromise, observeAfterIdleMs));
    const pageData = await page.evaluate(() => {
      const measurement = window.__lcpMeasurement;
      if (!measurement) return null;
      return { navigationStartEpochMs: measurement.navigationStartEpochMs, history: measurement.drain() };
    });
    if (!pageData) throw new Error("ページ内LCP計測データを取得できませんでした");
    const history = pageData.history.map((entry, index) => ({
      ...entry,
      update: index + 1,
      lcpDetectedMs: entry.callbackEpochMs - pageData.navigationStartEpochMs,
    }));
    const first = history[0];
    const last = history.at(-1);
    const idleMs = networkIdleEpochMs - pageData.navigationStartEpochMs;
    const match = activeTrial.match;
    const matchDetectedMs = match ? match.callbackEpochMs - pageData.navigationStartEpochMs : null;
    const matchedEarly = Boolean(firstEvent.matched && match);
    const startMs = matchedEarly ? matchDetectedMs : idleMs;
    const selected = matchedEarly ? match.candidate : null;
    return {
      status: idle.response?.ok() ? "成功" : "失敗",
      error: idle.response?.ok() ? undefined : `HTTP ${idle.response?.status() ?? "responseなし"}`,
      lcpMs: first?.lcpMs ?? null,
      onLcpDetectedMs: first?.lcpDetectedMs ?? null,
      matchedLcpMs: selected?.lcpMs ?? null,
      matchDetectedMs,
      earlyMatched: matchedEarly,
      networkIdleMs: idleMs,
      startMs,
      startReason: matchedEarly ? "保存XPath一致" : match ? "networkidle2（先に開始判定）" : "networkidle2（XPath不一致）",
      differenceMs: idleMs - startMs,
      reductionRate: idleMs ? (idleMs - startMs) / idleMs * 100 : null,
      finalLcpMs: last?.lcpMs ?? null,
      history,
    };
  } catch (error) {
    const pageData = stage === "LCP観測スクリプトの登録" ? null : await page.evaluate(() => {
      const measurement = window.__lcpMeasurement;
      return measurement ? { navigationStartEpochMs: measurement.navigationStartEpochMs, history: measurement.drain() } : null;
    }).catch(() => null);
    const history = pageData?.history.map((entry, index) => ({
      ...entry,
      update: index + 1,
      lcpDetectedMs: entry.callbackEpochMs - pageData.navigationStartEpochMs,
    })) ?? [];
    return {
      status: "失敗",
      error: `${stage}: ${error instanceof Error ? error.message : String(error)}`,
      lcpMs: history[0]?.lcpMs ?? null,
      onLcpDetectedMs: history[0]?.lcpDetectedMs ?? null,
      finalLcpMs: history.at(-1)?.lcpMs ?? null,
      history,
      networkIdleMs: null,
      startMs: null,
      differenceMs: null,
      reductionRate: null,
    };
  } finally {
    page.off("response", rememberResponse);
    activeTrial.id = undefined;
    activeTrial.resolveMatch = undefined;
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
const registrations = [];
const profileDb = new DatabaseSync(":memory:");
profileDb.exec("CREATE TABLE profiles (url TEXT PRIMARY KEY, xpath TEXT)");
const saveProfile = profileDb.prepare("INSERT OR REPLACE INTO profiles (url, xpath) VALUES (?, ?)");
const findProfile = profileDb.prepare("SELECT xpath FROM profiles WHERE url = ?");
try {
  for (const [siteName, url] of sites) {
    const context = await browser.createBrowserContext();
    // サイト内でCookieを共有し、計測ごとに新しいタブを使う。
    async function measureTrial(profileXPath, observeAfterIdleMs) {
      const page = await context.newPage();
      try {
        const activeTrial = {};
        await page.exposeFunction("reportLcpCandidates", (id, candidates) => {
          if (activeTrial.id !== id) return;
          if (!Array.isArray(candidates)) return;
          if (!activeTrial.responseReady || !activeTrial.profileXPath) return;
          const candidate = candidates.find((entry) => entry?.xpath === activeTrial.profileXPath);
          if (!candidate || activeTrial.match) return;
          activeTrial.match = candidate;
          activeTrial.resolveMatch?.({ matched: true });
        });
        await page.emulate(KnownDevices["Pixel 5"]);
        await page.setCacheEnabled(false);
        page.setDefaultNavigationTimeout(navigationTimeoutMs);
        return await getMeasurement(page, url, profileXPath, activeTrial, observeAfterIdleMs);
      } finally {
        await page.close().catch(() => {});
      }
    }

    let registration;
    try {
      registration = await measureTrial(null, 0);
      const largest = registration.history.reduce((best, entry) =>
        !best || entry.size > best.size || (entry.size === best.size && entry.lcpMs >= best.lcpMs) ? entry : best, null);
      const xpath = largest?.xpath ?? null;
      saveProfile.run(url, xpath);
      registrations.push({ siteName, url, status: registration.status, error: registration.error, xpath, history: registration.history, finalLcpMs: registration.finalLcpMs });
    } catch (error) {
      registrations.push({ siteName, url, status: "失敗", error: error instanceof Error ? error.message : String(error), xpath: null, history: [] });
    }
    await saveResults();

    const profile = findProfile.get(url);
    for (let run = 1; run <= repeatCount; run++) {
      let result;
      try {
        result = await measureTrial(profile?.xpath ?? null);
      } catch (error) {
        result = { status: "失敗", error: error instanceof Error ? error.message : String(error), history: [], networkIdleMs: null, startMs: null, differenceMs: null, reductionRate: null };
      }
      const trial = { siteName, url, run, savedXPath: profile?.xpath ?? null, ...result };
      trials.push(trial);
      console.log(`${trials.length}/${sites.length * repeatCount} ${siteName} ${run}回目: ${result.status} (${result.startReason ?? "失敗"})`);
      await saveResults();
    }
    await context.close().catch(() => {});
  }
} finally {
  await browser.close();
  profileDb.close();
}

console.log(`計測結果を保存しました: ${outputPath}`);

async function saveResults() {
  const resultRows = [["サイト名", "URL", "計測回数", "最初のLCP発生時刻(ms)", "最初のonLCP検出時刻(ms)", "networkidle2検出時刻(ms)", "実際の短縮時間(ms)", "短縮率(%)", "計測状態", "開始理由", "処理開始採用時刻(ms)", "XPath一致LCP発生時刻(ms)", "XPath一致検出時刻(ms)", "計測終了時点LCP(ms)", "登録XPath"], ...trials.map((item) => [item.siteName, item.url, item.run, item.lcpMs, item.onLcpDetectedMs, item.networkIdleMs, item.differenceMs, item.reductionRate, item.error ? `${item.status}: ${item.error}` : item.status, item.startReason, item.startMs, item.matchedLcpMs, item.matchDetectedMs, item.finalLcpMs, item.savedXPath])];
  const summaryRows = [["サイト名", "平均LCP発生時刻(ms)", "平均onLCP検出時刻(ms)", "平均networkidle2検出時刻(ms)", "平均時間差(ms)", "時間差の標準偏差(ms)", "平均短縮率(%)", "保存XPath一致で先行開始した回数"]];
  const summaries = sites.map(([name]) => {
    const rows = trials.filter((item) => item.siteName === name && item.status === "成功");
    const diffs = rows.map((item) => item.differenceMs).filter(Number.isFinite);
    return [name, mean(rows.map((item) => item.lcpMs).filter(Number.isFinite)), mean(rows.map((item) => item.onLcpDetectedMs).filter(Number.isFinite)), mean(rows.map((item) => item.networkIdleMs).filter(Number.isFinite)), mean(diffs), standardDeviation(diffs), mean(rows.map((item) => item.reductionRate).filter(Number.isFinite)), rows.filter((item) => item.earlyMatched).length];
  });
  summaryRows.push(...summaries);
  summaryRows.push(["30サイト算術平均", ...[1, 2, 3, 4, 5, 6].map((column) => mean(summaries.map((row) => row[column]).filter(Number.isFinite))), summaries.reduce((sum, row) => sum + row[7], 0)]);
  const historyRows = [["区分", "サイト名", "URL", "計測回数", "更新番号", "LCP発生時刻(ms)", "onLCP検出時刻(ms)", "XPath", "要素", "size", "networkidle2検出時刻(ms)", "計測終了時点LCP(ms)", "登録XPath", "計測状態"]];
  for (const item of registrations) {
    if (!item.history?.length) historyRows.push(["初回登録", item.siteName, item.url, 0, null, null, null, null, null, null, null, item.finalLcpMs, item.xpath, item.error ? `${item.status}: ${item.error}` : item.status]);
    for (const update of item.history ?? []) historyRows.push(["初回登録", item.siteName, item.url, 0, update.update, update.lcpMs, update.lcpDetectedMs, update.xpath, update.element, update.size, null, item.finalLcpMs, item.xpath, item.error ? `${item.status}: ${item.error}` : item.status]);
  }
  for (const item of trials) {
    if (!item.history?.length) historyRows.push(["再アクセス", item.siteName, item.url, item.run, null, null, null, null, null, null, item.networkIdleMs, item.finalLcpMs, item.savedXPath, item.error ? `${item.status}: ${item.error}` : item.status]);
    for (const update of item.history ?? []) historyRows.push(["再アクセス", item.siteName, item.url, item.run, update.update, update.lcpMs, update.lcpDetectedMs, update.xpath, update.element, update.size, item.networkIdleMs, item.finalLcpMs, item.savedXPath, item.error ? `${item.status}: ${item.error}` : item.status]);
  }
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, makeWorkbook(resultRows, summaryRows, historyRows));
}

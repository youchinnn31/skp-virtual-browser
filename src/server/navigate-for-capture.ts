import { randomUUID } from "node:crypto";
import type { HTTPResponse, Page } from "puppeteer-core";
import { finishPageLcp, observePageLcp } from "./page-lcp.js";
import type { LcpCandidate } from "./page-lcp.js";

const lcpListeners = new WeakMap<Page, (id: string, candidates: LcpCandidate[]) => boolean>();

export function canCaptureResponse(response: HTTPResponse): boolean {
  // 304 の場合、ブラウザはキャッシュ済みのドキュメントを描画する。
  return response.ok() || response.status() === 304;
}

export async function installLcpNotifications(page: Page): Promise<void> {
  await page.exposeFunction("notifySkpLcp", (id: string, candidates: LcpCandidate[]) => {
    return lcpListeners.get(page)?.(id, candidates) ?? false;
  });
}

export async function navigateForCapture(
  page: Page,
  url: string,
  savedXPath?: string | null,
  evaluate = false,
) {
  const navigationId = randomUUID();
  const script = await page.evaluateOnNewDocument(observePageLcp, navigationId, Boolean(savedXPath), evaluate);
  const controller = new AbortController();
  const { promise: lcpMatch, resolve: resolveLcpMatch } = Promise.withResolvers<{
    response: HTTPResponse;
    candidate: LcpCandidate;
    reason: "lcp";
  }>();
  let mainResponse: HTTPResponse | undefined;

  function rememberMainResponse(response: HTTPResponse): void {
    const request = response.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      mainResponse = response;
    }
  }

  if (savedXPath) {
    page.on("response", rememberMainResponse);
    lcpListeners.set(page, (id, candidates) => {
      if (id !== navigationId || !mainResponse || !canCaptureResponse(mainResponse)) return false;
      if (!Array.isArray(candidates)) return false;
      const candidate = candidates.find((entry) => entry?.xpath === savedXPath);
      if (!candidate) return false;
      resolveLcpMatch({ response: mainResponse, candidate, reason: "lcp" });
      return true;
    });
  }

  let observing = false;
  async function cleanup() {
    controller.abort();
    lcpListeners.delete(page);
    page.off("response", rememberMainResponse);
    await page.removeScriptToEvaluateOnNewDocument(script.identifier).catch(() => {});
  }

  try {
    const startedAt = performance.now();
    const networkIdle = page.goto(url, {
      waitUntil: "networkidle2",
      timeout: evaluate ? page.getDefaultNavigationTimeout() : 0,
      signal: controller.signal,
    }).then((response) => ({ response, reason: "networkidle2" as const }));
    const ready = await Promise.race([networkIdle, lcpMatch]);
    const readyMs = performance.now() - startedAt;
    if (ready.reason === "lcp" && evaluate) {
      // SKP取得を先に進め、最大候補はnetworkidle2で回収する。
      observing = true;
      const observation = networkIdle.then(async () => ({
        networkIdleMs: performance.now() - startedAt,
        largest: await page.evaluate(finishPageLcp, navigationId),
      })).catch((error: unknown) => ({
        error: error instanceof Error ? error.message : String(error),
      })).finally(cleanup);
      return { ...ready, startedAt, readyMs, observation };
    }
    const candidate = ready.reason === "networkidle2"
      ? await page.evaluate(finishPageLcp, navigationId)
      : ready.candidate;
    return { ...ready, candidate, startedAt, readyMs, observation: undefined };
  } finally {
    if (!observing) await cleanup();
  }
}

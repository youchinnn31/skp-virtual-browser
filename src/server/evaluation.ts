import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createWorkbook } from "../../evaluation/skp-report.mjs";
import { openLcpRepository } from "./lcp-repository.js";

export type TrialResult = {
  url: string;
  requestId?: string;
  failure?: string | undefined;
};

export async function loadEvaluationConfig(overrides: {
  urls?: string[];
  repeat?: number;
  timeoutMs?: number;
} = {}) {
  const config = JSON.parse(await readFile(new URL("../../evaluation/skp-config.json", import.meta.url), "utf8"));
  const repeat = overrides.repeat ?? config.repeat;
  const timeoutMs = overrides.timeoutMs ?? config.timeoutMs;
  if (!Number.isSafeInteger(repeat) || repeat < 1 || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) {
    throw new Error("repeat と timeoutMs は正の整数で指定してください");
  }
  const inputs = overrides.urls ?? config.urls;
  if (!Array.isArray(inputs) || !inputs.every((input) => typeof input === "string")) {
    throw new Error("skp-config.json の urls にURLの配列を指定してください");
  }
  const urls = new Set<string>();
  for (const input of inputs) {
    const value = input.trim();
    if (!value || value.startsWith("#")) continue;
    const url = URL.parse(value);
    if (!url || url.protocol !== "https:" || url.username || url.password) {
      throw new Error(`HTTPS URLを指定してください (${value})`);
    }
    urls.add(url.href);
  }
  if (!urls.size) throw new Error("skp-config.json の urls にURLを指定してください");
  return { urls: [...urls], repeat, timeoutMs };
}

export function openTrials(directory: string) {
  const db = new DatabaseSync(join(directory, "lcp.sqlite"));
  db.exec(`
    CREATE TABLE trials (
      url TEXT NOT NULL, run INTEGER NOT NULL, request_id TEXT UNIQUE,
      failure TEXT, result TEXT NOT NULL, PRIMARY KEY(url, run)
    )
  `);
  const insert = db.prepare("INSERT INTO trials VALUES (?, ?, ?, ?, ?)");
  return {
    save(url: string, run: number, result: TrialResult) {
      insert.run(url, run, result.requestId ?? null, result.failure ?? null, JSON.stringify(result));
    },
    async exportWorkbook() {
      await writeFile(join(directory, "results.xlsx"), createWorkbook(db));
    },
    close() {
      db.close();
    },
  };
}

export async function startEvaluation(root: string) {
  const config = await loadEvaluationConfig();
  const id = randomUUID();
  const directory = join(root, `evaluation-${id}`);
  await mkdir(directory);
  const repository = openLcpRepository(join(directory, "lcp.sqlite"));
  let trials: ReturnType<typeof openTrials>;
  try {
    trials = openTrials(directory);
  } catch (error) {
    repository.close();
    throw error;
  }
  let index = 0;
  let run = 0;
  let failures = 0;
  let completed = 0;
  return {
    repository, directory, id, config,
    get trial() {
      const url = config.urls[index];
      return url ? { url, run, index: index + 1, count: config.urls.length, repeat: config.repeat } : undefined;
    },
    get completed() { return completed; },
    get failures() { return failures; },
    async record(result: TrialResult) {
      if (result.url !== config.urls[index]) throw new Error("評価対象のURLが一致しません");
      trials.save(config.urls[index]!, run, result);
      completed++;
      if (result.failure) failures++;
      if (run === config.repeat || (run === 0 && result.failure)) {
        index++;
        run = 0;
        await trials.exportWorkbook();
      } else {
        run++;
      }
    },
    async close() {
      try {
        if (completed && run !== 0) await trials.exportWorkbook();
      } finally {
        trials.close();
        repository.close();
      }
    },
  };
}

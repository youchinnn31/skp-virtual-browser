import { DatabaseSync } from "node:sqlite";
import type { LcpCandidate } from "./page-lcp.js";

interface LcpProfile {
  xpath: string | null;
}

export function openLcpRepository(filename: string) {
  const db = new DatabaseSync(filename);
  db.exec(`
    CREATE TABLE IF NOT EXISTS lcp_profiles (
      url TEXT PRIMARY KEY,
      final_url TEXT NOT NULL,
      xpath TEXT,
      size REAL,
      start_time REAL,
      saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const find = db.prepare("SELECT xpath FROM lcp_profiles WHERE url = ?");
  const insert = db.prepare(`
    INSERT INTO lcp_profiles (url, final_url, xpath, size, start_time)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(url) DO NOTHING
  `);

  return {
    find(url: string): LcpProfile | undefined {
      return find.get(url) as LcpProfile | undefined;
    },
    save(url: string, finalUrl: string, candidate: LcpCandidate | null): void {
      insert.run(url, finalUrl, candidate?.xpath ?? null, candidate?.size ?? null, candidate?.startTime ?? null);
    },
    close(): void {
      db.close();
    },
  };
}

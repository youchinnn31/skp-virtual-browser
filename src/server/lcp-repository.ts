import { DatabaseSync } from "node:sqlite";
import type { LcpCandidate } from "./page-lcp.js";
import { validateWebpQuality, type ImageQualities } from "./capture-skp.js";
import type { ImageProfile } from "./webp-quality.js";
import type { Compression } from "./compression.js";

export interface LcpProfile {
  xpath: string | null;
}

export function openLcpRepository(filename: string) {
  const db = new DatabaseSync(filename);
  db.exec(`
    CREATE TABLE IF NOT EXISTS compression_profiles (
      url TEXT NOT NULL,
      client_id TEXT NOT NULL,
      webp_quality TEXT NOT NULL,
      format TEXT NOT NULL,
      level INTEGER NOT NULL,
      selection TEXT,
      PRIMARY KEY (url, client_id, webp_quality)
    );
    CREATE TABLE IF NOT EXISTS lcp_profiles (
      url TEXT PRIMARY KEY,
      final_url TEXT NOT NULL,
      xpath TEXT,
      size REAL,
      start_time REAL,
      saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS image_webp_profiles (
      url TEXT NOT NULL,
      xpath TEXT NOT NULL,
      quality REAL CHECK (quality BETWEEN 0 AND 100),
      PRIMARY KEY (url, xpath)
    );
    CREATE TABLE IF NOT EXISTS image_webp_runs (
      url TEXT PRIMARY KEY,
      includes_backgrounds INTEGER NOT NULL DEFAULT 1,
      measured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS image_webp_measurements (
      url TEXT NOT NULL,
      xpath TEXT NOT NULL,
      sk_image_id TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      quality INTEGER NOT NULL,
      score REAL NOT NULL,
      bytes INTEGER NOT NULL,
      PRIMARY KEY (url, xpath, sk_image_id, quality)
    );
  `);
  // 旧DBの計測はimgだけが対象。再計測が成功するまで旧結果を保持する。
  if (!db.prepare("SELECT 1 FROM pragma_table_info('image_webp_runs') WHERE name = 'includes_backgrounds'").get()) {
    db.exec("ALTER TABLE image_webp_runs ADD COLUMN includes_backgrounds INTEGER NOT NULL DEFAULT 0");
  }
  // 旧DBにある時間基準の圧縮条件は、次のアクセスでサイズ基準に更新する。
  if (!db.prepare("SELECT 1 FROM pragma_table_info('compression_profiles') WHERE name = 'selection'").get()) {
    db.exec("ALTER TABLE compression_profiles ADD COLUMN selection TEXT");
  }
  const find = db.prepare("SELECT xpath FROM lcp_profiles WHERE url = ?");
  const findCompression = db.prepare(`
    SELECT format, level FROM compression_profiles
    WHERE url = ? AND client_id = ? AND webp_quality = ? AND selection = 'size'
  `);
  const saveCompression = db.prepare(`
    INSERT INTO compression_profiles (url, client_id, webp_quality, format, level, selection)
    VALUES (?, ?, ?, ?, ?, 'size')
    ON CONFLICT(url, client_id, webp_quality) DO UPDATE SET
      format = excluded.format, level = excluded.level, selection = excluded.selection
    WHERE compression_profiles.selection IS NOT 'size'
  `);
  const findImages = db.prepare("SELECT xpath, quality FROM image_webp_profiles WHERE url = ?");
  const findRun = db.prepare("SELECT includes_backgrounds FROM image_webp_runs WHERE url = ?");
  const startRun = db.prepare(`
    INSERT INTO image_webp_runs (url, includes_backgrounds) VALUES (?, 1)
    ON CONFLICT(url) DO UPDATE SET includes_backgrounds = 1, measured_at = CURRENT_TIMESTAMP
    WHERE image_webp_runs.includes_backgrounds = 0
  `);
  const clearProfiles = db.prepare("DELETE FROM image_webp_profiles WHERE url = ?");
  const clearMeasurements = db.prepare("DELETE FROM image_webp_measurements WHERE url = ?");
  const saveMeasurement = db.prepare(`
    INSERT OR IGNORE INTO image_webp_measurements
      (url, xpath, sk_image_id, width, height, quality, score, bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const saveImage = db.prepare(`
    INSERT INTO image_webp_profiles (url, xpath, quality) VALUES (?, ?, ?)
    ON CONFLICT(url, xpath) DO UPDATE SET quality = excluded.quality
  `);
  const insert = db.prepare(`
    INSERT INTO lcp_profiles (url, final_url, xpath, size, start_time)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(url) DO NOTHING
  `);

  return {
    findCompression(url: string, clientId: string, quality: string): Compression | undefined {
      return findCompression.get(url, clientId, quality) as Compression | undefined;
    },
    saveCompression(url: string, clientId: string, quality: string, selected: Compression): void {
      saveCompression.run(url, clientId, quality, selected.format, selected.level);
    },
    findImageQualities(url: string): ImageQualities | undefined {
      const run = findRun.get(url);
      if (run?.includes_backgrounds === 0) return undefined;
      const rows = findImages.all(url) as { xpath: string; quality: number | null }[];
      if (!rows.length && !run) return undefined;
      return Object.fromEntries(rows.map(({ xpath, quality }) => [xpath, quality]));
    },
    saveImageQuality(url: string, xpath: string, quality: number | null): void {
      if (quality !== null) validateWebpQuality(quality);
      saveImage.run(url, xpath, quality);
    },
    saveMeasurements(url: string, profiles: ImageProfile[]): void {
      db.exec("BEGIN IMMEDIATE");
      try {
        // 同じURLを同時に開いた場合は、先に完了した計測結果を使う。
        if (startRun.run(url).changes) {
          clearProfiles.run(url);
          clearMeasurements.run(url);
          for (const profile of profiles) {
            saveImage.run(url, profile.xpath, profile.quality);
            for (const image of profile.images) {
              for (const candidate of image.candidates) {
                saveMeasurement.run(
                  url, profile.xpath, image.skImageId, image.width, image.height,
                  candidate.quality, candidate.score, candidate.bytes,
                );
              }
            }
          }
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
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

import { appendFile, readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { GAME_CODES, type CheckinResult } from './types.ts';

export const historyPath = (directory = process.cwd()) => join(directory, '.hoyolab.history.jsonl');
const statuses = new Set(['checked_in','already_claimed','auth_expired','verification_required','not_played','rate_limited','failed']);
type Entry = { at: string; results: { game: string; status: string; attempts: number }[] };
// Intentionally omit account labels, cookies, raw API messages and identifiers.
export async function recordHistory(results: CheckinResult[], path = historyPath(), at = new Date()): Promise<void> {
  const rows = results.filter(r => statuses.has(r.status)).map(r => ({ game: r.game, status: r.status, attempts: r.attempts }));
  if (!rows.length) return;
  await appendFile(path, JSON.stringify({ at: at.toISOString(), results: rows }) + '\n', { encoding: 'utf8', mode: 0o600 });
}
export async function readHistory(path = historyPath(), limit = 30): Promise<Entry[]> {
  let raw: string;
  try { raw = await readFile(path, 'utf8'); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []; throw new Error('Cannot read local history.'); }
  const entries: Entry[] = [];
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      if (typeof e.at !== 'string' || !Number.isFinite(Date.parse(e.at)) || !Array.isArray(e.results)) continue;
      const results = e.results.filter((r: any) => r && GAME_CODES.includes(r.game) && statuses.has(r.status) && Number.isInteger(r.attempts) && r.attempts >= 0)
        .map((r: any) => ({ game: r.game, status: r.status, attempts: r.attempts }));
      if (results.length) entries.push({ at: new Date(e.at).toISOString(), results });
    } catch { /* skip incomplete/corrupt entries */ }
  }
  return entries.slice(-Math.max(1, Math.min(limit, 365))).reverse();
}
export async function clearHistory(path = historyPath()): Promise<void> {
  try { await unlink(path); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('Cannot clear local history.'); }
}

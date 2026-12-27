import { appendFile } from 'node:fs/promises';
import { GAMES } from './games.ts';
import { countStatuses, hasFailures } from './runner.ts';
import type { CheckinResult } from './types.ts';

const EMOJI: Record<string, string> = {
  checked_in: '✅', already_claimed: '☑️', dry_run: '🧪',
  auth_expired: '🔐', verification_required: '🛡️', not_played: '⚠️',
  rate_limited: '⏳', failed: '❌',
};

export function formatLine(result: CheckinResult): string {
  return `${EMOJI[result.status] ?? '❔'} ${result.account} — ${GAMES[result.game].title}: ${result.detail}`;
}

function escapeMarkdown(value: string): string {
  return value.replace(/[|\r\n]/g, ' ').replace(/[<>]/g, '').replace(/[`*_\\]/g, '\\$&');
}

export function markdownSummary(results: CheckinResult[]): string {
  const counts = countStatuses(results);
  const status = hasFailures(results) ? '⚠️ Some check-ins require attention' : '✅ No check-in failures';
  const rows = results.map(item =>
    `| ${escapeMarkdown(item.account)} | ${escapeMarkdown(GAMES[item.game].title)} | ${escapeMarkdown(item.status)} | ${escapeMarkdown(item.detail)} | ${item.attempts} |`,
  );
  return [
    '## HoYoLAB check-in', '', status, '',
    `Total: **${results.length}** · Claimed: **${counts.checked_in ?? 0}** · Already claimed: **${counts.already_claimed ?? 0}** · Errors: **${results.filter(r => !['checked_in', 'already_claimed', 'dry_run'].includes(r.status)).length}**`,
    '', '| Account | Game | Status | Detail | Attempts |', '| --- | --- | --- | --- | ---: |',
    ...rows, '',
  ].join('\n');
}

export async function writeGithubSummary(results: CheckinResult[], path?: string): Promise<void> {
  if (path) await appendFile(path, markdownSummary(results), 'utf8');
}

import { checkIn, type CheckinOptions } from './api.ts';
import { FAILURE_STATUSES, type Account, type CheckinResult } from './types.ts';

export async function runAccounts(
  accounts: Account[],
  options: CheckinOptions = {},
  onResult?: (result: CheckinResult) => void,
): Promise<CheckinResult[]> {
  const results: CheckinResult[] = [];
  // Sequential calls minimize API rate-limit risk and isolate failures per game.
  for (const account of accounts) {
    for (const game of account.games) {
      const result = await checkIn(account, game, options);
      results.push(result);
      onResult?.(result);
    }
  }
  return results;
}

export function hasFailures(results: CheckinResult[]): boolean {
  return results.some(item => FAILURE_STATUSES.has(item.status));
}

export function countStatuses(results: CheckinResult[]): Record<string, number> {
  return results.reduce<Record<string, number>>((counts, result) => {
    counts[result.status] = (counts[result.status] ?? 0) + 1;
    return counts;
  }, {});
}

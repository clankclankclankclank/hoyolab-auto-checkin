import test from 'node:test';
import assert from 'node:assert/strict';
import { runAccounts, hasFailures, countStatuses } from '../src/runner.ts';
import { markdownSummary } from '../src/report.ts';
import type { Account } from '../src/types.ts';

const accounts: Account[] = [
  { name: 'Main', cookie: 'ltuid_v2=1; ltoken_v2=SECRET1', games: ['gi', 'zzz'], language: 'en-us' },
  { name: 'Alt', cookie: 'ltuid_v2=2; ltoken_v2=SECRET2', games: ['hsr'], language: 'ja-jp' },
];

test('each account/game is isolated; one bad result does not prevent following games', async () => {
  const seenCookies: string[] = [];
  let call = 0;
  const results = await runAccounts(accounts, {
    fetcher: async (_url, init) => {
      if (init?.method !== 'POST') return new Response('{}');
      seenCookies.push((init?.headers as Record<string, string>).cookie);
      call++;
      return new Response(JSON.stringify({ retcode: call === 1 ? -100 : 0 }));
    },
  });
  assert.equal(results.length, 3);
  assert.deepEqual(results.map(r => r.status), ['auth_expired', 'checked_in', 'checked_in']);
  assert.equal(hasFailures(results), true);
  assert.deepEqual(seenCookies, [accounts[0]?.cookie, accounts[0]?.cookie, accounts[1]?.cookie]);
  assert.equal(countStatuses(results).checked_in, 2);
});

test('GitHub markdown summary never embeds session credentials', async () => {
  const results = await runAccounts(accounts, { dryRun: true });
  assert.equal(hasFailures(results), false);
  const text = markdownSummary(results);
  assert.match(text, /Genshin Impact/);
  assert.equal(text.includes('SECRET1'), false);
  assert.equal(text.includes('SECRET2'), false);
});

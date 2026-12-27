import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCookie } from '../src/cookie.ts';
import { loadConfiguration } from '../src/config.ts';

const LINE = 'ltuid_v2=123; ltoken_v2=v2_FAKE-test_token.a1==';

test('cookie line is built from every copy format, in any order', () => {
  const header = 'mi18nLang=en-us; ltoken_v2=v2_FAKE-test_token.a1==; ltmid_v2=x; ltuid_v2=123; account_id_v2=9';
  for (const copied of [
    `curl 'https://www.hoyolab.com/home' \\\n  -b '${header}' \\\n  -H 'user-agent: x'`,
    `curl ^"https://www.hoyolab.com/home^" ^\n  -b ^"${header.replaceAll('=', '^=')}^" ^\n  -H ^"user-agent: x^"`,
    `Cookie: ${header}`,
    LINE,
  ]) assert.equal(formatCookie(copied), LINE);
  assert.equal(loadConfiguration({ COOKIE: formatCookie(LINE), GAMES: 'gi' }).accounts[0]?.cookie, LINE);
});

test('missing values are named without disclosing the clipboard', () => {
  assert.throws(() => formatCookie('ltuid_v2=123; other=PRIVATE_SECRET'), (error: Error) =>
    /No ltoken_v2 in/.test(error.message) && !error.message.includes('PRIVATE_SECRET'));
  assert.throws(() => formatCookie('old_ltuid_v2=1'), /No ltuid_v2 and ltoken_v2/);
});

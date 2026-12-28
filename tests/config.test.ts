import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfiguration, safeLabel } from '../src/config.ts';
import { parseGames } from '../src/games.ts';

const COOKIE = 'ltuid_v2=123; ltoken_v2=v2_fake_test_token';

test('game aliases, separators and duplicates are normalized', () => {
  assert.deepEqual(parseGames('GI, starrail zzz gi'), ['gi', 'hsr', 'zzz']);
  assert.deepEqual(parseGames('petit petit-planet'), ['petit']);
  assert.throws(() => parseGames('badgame'), /Unknown game code.*tot, petit/);
  assert.throws(() => parseGames(''), /At least one game/);
});

test('legacy multiline setup retains game lists independently', () => {
  const parsed = loadConfiguration({ COOKIE: `${COOKIE}\n${COOKIE}`, GAMES: 'gi zzz\nhsr' });
  assert.deepEqual(parsed.accounts.map(a => a.games), [['gi', 'zzz'], ['hsr']]);
  assert.equal(parsed.accounts[1]?.name, 'Account 2');
});

test('legacy missing later game selection inherits the prior selection', () => {
  const parsed = loadConfiguration({ COOKIE: `${COOKIE}\n${COOKIE}`, GAMES: 'gi' });
  assert.deepEqual(parsed.accounts.map(a => a.games), [['gi'], ['gi']]);
});

test('JSON takes precedence and supports separate names and languages', () => {
  const parsed = loadConfiguration({
    COOKIE: 'invalid', GAMES: 'wrong', HOYOLAB_LANG: 'en-us',
    HOYO_ACCOUNTS_JSON: JSON.stringify([
      { name: 'Main', cookie: COOKIE, games: ['hsr', 'gi'], language: 'ja-jp' },
    ]),
  });
  assert.equal(parsed.accounts[0]?.name, 'Main');
  assert.equal(parsed.accounts[0]?.language, 'ja-jp');
  assert.deepEqual(parsed.accounts[0]?.games, ['hsr', 'gi']);
});

test('missing or malformed cookies are rejected without disclosing secrets', () => {
  assert.throws(() => loadConfiguration({ COOKIE: 'bad', GAMES: 'gi' }), /ltuid_v2 and ltoken_v2/);
  assert.throws(() => loadConfiguration({ HOYO_ACCOUNTS_JSON: '{PRIVATE_SECRET:' }), /not valid JSON/);
  assert.throws(() => loadConfiguration({ GAMES: 'gi' }), /Set the HOYO_ACCOUNTS_JSON/);
});

test('bad locales and partial Telegram credentials are rejected', () => {
  assert.throws(() => loadConfiguration({ COOKIE, GAMES: 'gi', HOYOLAB_LANG: 'invalid' }), /Invalid HOYOLAB_LANG/);
  assert.throws(() => loadConfiguration({ COOKIE, GAMES: 'gi', TELEGRAM_TOKEN: 'secret' }), /configured together/);
});

test('Discord webhook is restricted to known host and labels cannot ping users', () => {
  assert.throws(() => loadConfiguration({ COOKIE, GAMES: 'gi', DISCORD_WEBHOOK: 'https://evil.tld/api/webhooks/12/token' }), /Discord webhook URL/);
  assert.equal(safeLabel('Hello <@everyone>\n test'), 'Hello everyone test');
});

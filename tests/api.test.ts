import test from 'node:test';
import assert from 'node:assert/strict';
import { checkIn } from '../src/api.ts';
import type { Account, Fetcher } from '../src/types.ts';

const account: Account = { name: 'Main', cookie: 'ltuid_v2=1; ltoken_v2=FAKE', games: ['gi'], language: 'en-us' };
const json = (retcode: number) => new Response(JSON.stringify({ retcode }), { status: 200 });

test('sends correct HoYoLAB URL, headers and body; does not log a cookie', async () => {
  let seenUrl = '';
  let seenInit: RequestInit | undefined;
  const fetcher: Fetcher = async (url, init) => {
    if (init?.method !== 'POST') return json(0);
    seenUrl = String(url);
    seenInit = init;
    return json(0);
  };
  const result = await checkIn(account, 'gi', { fetcher });
  assert.equal(result.status, 'checked_in');
  assert.ok(seenUrl.includes('lang=en-us'));
  assert.equal((seenInit?.headers as Record<string, string>).cookie, account.cookie);
  assert.equal((seenInit?.headers as Record<string, string>)['x-rpc-signgame'], 'gi');
  assert.equal(JSON.parse(String(seenInit?.body)).act_id, 'e202102251931481');
  assert.equal(JSON.stringify(result).includes('FAKE'), false);
});

test('idempotent already-claimed response is successful', async () => {
  const result = await checkIn(account, 'zzz', { fetcher: async () => json(-5003) });
  assert.equal(result.status, 'already_claimed');
});

test('auth, not-played and verification codes are actionable', async () => {
  for (const [code, status] of [[-100, 'auth_expired'], [-10002, 'not_played'], [1034, 'verification_required']] as const) {
    assert.equal((await checkIn(account, 'hsr', { fetcher: async () => json(code) })).status, status);
  }
});

test('HTTP 429 honors a capped Retry-After and retries', async () => {
  const waits: number[] = [];
  let calls = 0;
  const fetcher: Fetcher = async () => {
    calls++;
    if (calls === 1) return new Response('rate limit', { status: 429, headers: { 'retry-after': '2' } });
    return json(0);
  };
  const result = await checkIn(account, 'gi', { fetcher, sleep: async ms => { waits.push(ms); } });
  assert.equal(result.status, 'checked_in');
  assert.equal(result.attempts, 2);
  assert.deepEqual(waits, [2000]);
});

test('retries thrown network errors but eventually fails without leaking exception', async () => {
  let calls = 0;
  const result = await checkIn(account, 'gi', {
    fetcher: async () => { calls++; throw new Error('ltoken_v2=NEVER_LOG_THIS'); },
    sleep: async () => {},
    maxAttempts: 3,
  });
  assert.equal(calls, 3);
  assert.equal(result.status, 'failed');
  assert.equal(JSON.stringify(result).includes('NEVER_LOG_THIS'), false);
});

test('non-JSON and malformed API responses do not crash the runner', async () => {
  const invalidJson = await checkIn(account, 'gi', { fetcher: async () => new Response('<html/>'), sleep: async () => {}, maxAttempts: 2 });
  assert.equal(invalidJson.status, 'failed');
  const malformed = await checkIn(account, 'gi', { fetcher: async () => new Response('{}') });
  assert.equal(malformed.status, 'failed');
});

test('dry run makes zero HTTP calls', async () => {
  const result = await checkIn(account, 'gi', {
    dryRun: true,
    fetcher: async () => { throw new Error('network should not be called'); },
  });
  assert.equal(result.status, 'dry_run');
  assert.equal(result.attempts, 0);
});

test('a captcha inside a "success" reply is not reported as claimed', async () => {
  const captcha = { risk_code: 5001, gt: 'x', challenge: 'y', success: 1, is_risk: true };
  for (const data of [captcha, { gt_result: captcha }]) {
    const result = await checkIn(account, 'gi', { fetcher: async () => Response.json({ retcode: 0, message: 'OK', data }) });
    assert.equal(result.status, 'verification_required');
  }
  const clean = { code: 'ok', risk_code: 0, gt: '', challenge: '', success: 0, is_risk: false };
  assert.equal((await checkIn(account, 'gi', { fetcher: async () => Response.json({ retcode: 0, data: clean }) })).status, 'checked_in');
});

test('an ended check-in event says so', async () => {
  const result = await checkIn(account, 'gi', { fetcher: async () => json(-500012) });
  assert.equal(result.status, 'failed');
  assert.match(result.detail, /event has ended/);
});

test('Petit Planet sends the game name its server expects', async () => {
  let signGame = '';
  await checkIn(account, 'petit', { fetcher: async (_url, init) => {
    signGame = (init?.headers as Record<string, string>)['x-rpc-signgame']!;
    return json(-5003);
  } });
  assert.equal(signGame, 'hyg');
});

test('a new claim names the reward for that day', async () => {
  const fetcher: Fetcher = async (url, init) => {
    if (init?.method === 'POST') return json(0);
    const { pathname, searchParams } = new URL(String(url));
    assert.equal(searchParams.get('act_id'), 'e202102251931481');
    return Response.json({ retcode: 0, data: pathname === '/event/sol/info'
      ? { total_sign_day: 2, is_sign: true }
      : { awards: [{ name: 'Mora', cnt: 5000 }, { name: 'Primogem', cnt: 20 }] } });
  };
  assert.equal((await checkIn(account, 'gi', { fetcher })).detail, 'Reward claimed: Primogem ×20 (day 2).');
});

test('a failed reward lookup never turns a claim into a failure', async () => {
  const result = await checkIn(account, 'gi', { fetcher: async (_url, init) => {
    if (init?.method === 'POST') return json(0);
    throw new Error('offline');
  } });
  assert.equal(result.status, 'checked_in');
  assert.equal(result.detail, 'Reward claimed successfully.');
});

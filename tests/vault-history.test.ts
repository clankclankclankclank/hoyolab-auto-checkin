import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seal, unseal, saveVault, readVault } from '../src/vault.ts';
import { recordHistory, readHistory, clearHistory } from '../src/history.ts';
import type { Account, CheckinResult } from '../src/types.ts';

const accounts: Account[] = [{ name: 'Main', cookie: 'ltuid_v2=123; ltoken_v2=TEST_SECRET', games: ['gi','zzz'], language: 'en-us' }];
const pass = 'a long test passphrase';
test('vault round trip, random encryption and wrong password rejection', () => {
  const raw = seal(accounts, pass);
  assert.ok(!raw.includes('TEST_SECRET'));
  assert.notEqual(raw, seal(accounts, pass));
  assert.deepEqual(unseal(raw, pass), accounts);
  assert.throws(() => unseal(raw, 'incorrect password'), /Cannot unlock/);
  const tampered = JSON.parse(raw);
  const tag = Buffer.from(tampered.tag, 'base64'); tag[0] ^= 1; tampered.tag = tag.toString('base64');
  assert.throws(() => unseal(JSON.stringify(tampered), pass), /Cannot unlock/);
  assert.throws(() => seal(accounts, 'short'), /12 characters/);
});
test('vault persistence and sanitized local history', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hoyo-vault-'));
  try {
    const path = join(dir, 'vault.json'), hist = join(dir, 'history.jsonl');
    assert.equal(await readVault(path), null);
    await saveVault(accounts, pass, path);
    assert.deepEqual(unseal((await readVault(path))!, pass), accounts);
    const result: CheckinResult = { account: 'PRIVATE_LABEL', game: 'zzz', status: 'checked_in', detail: 'TEST_SECRET', attempts: 1 };
    await recordHistory([result], hist);
    await recordHistory([{ ...result, status: 'dry_run' }], hist);
    const raw = await readFile(hist, 'utf8');
    assert.ok(!raw.includes('PRIVATE_LABEL') && !raw.includes('TEST_SECRET'));
    assert.equal((await readHistory(hist)).length, 1);
    assert.equal((await readHistory(hist))[0]?.results[0]?.status, 'checked_in');
    await clearHistory(hist);
    assert.deepEqual(await readHistory(hist), []);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

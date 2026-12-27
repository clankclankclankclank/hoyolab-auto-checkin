import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLocalAccounts, saveLocalAccounts } from '../src/local-config.ts';
import type { Account } from '../src/types.ts';

const accounts: Account[] = [{
  name: 'Main', cookie: 'ltuid_v2=123; ltoken_v2=TEST_SECRET',
  games: ['gi', 'hsr', 'zzz', 'hi3', 'tot'], language: 'en-us',
}];

test('desktop local storage round-trips all games without contacting HoYoLAB', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hoyolab-local-'));
  const path = join(directory, '.hoyolab.local.json');
  try {
    assert.equal(await readLocalAccounts(path), null);
    await saveLocalAccounts(accounts, path);
    assert.deepEqual(await readLocalAccounts(path), accounts);
    const text = await readFile(path, 'utf8');
    assert.equal(JSON.parse(text)[0].cookie, accounts[0]?.cookie);
    if (process.platform !== 'win32') assert.equal((await stat(path)).mode & 0o777, 0o600);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('invalid existing file is reported safely without printing its contents', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hoyolab-local-'));
  const path = join(directory, '.hoyolab.local.json');
  try {
    await writeFile(path, 'TOKEN_DO_NOT_LOG');
    await assert.rejects(readLocalAccounts(path), /Local account file is invalid/);
    assert.equal((await readFile(path, 'utf8')), 'TOKEN_DO_NOT_LOG');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('invalid new accounts cannot overwrite stored accounts', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hoyolab-local-'));
  const path = join(directory, '.hoyolab.local.json');
  try {
    await saveLocalAccounts(accounts, path);
    await assert.rejects(saveLocalAccounts([{ ...accounts[0]!, cookie: 'bad' }], path));
    assert.deepEqual(await readLocalAccounts(path), accounts);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

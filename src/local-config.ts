import { chmod, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfiguration } from './config.ts';
import type { Account } from './types.ts';

export const LOCAL_CONFIG_FILE = '.hoyolab.local.json';

export function localConfigPath(directory = process.cwd()): string {
  return join(directory, LOCAL_CONFIG_FILE);
}

/** Reads and validates local credentials without exposing values in errors. */
export async function readLocalAccounts(path = localConfigPath()): Promise<Account[] | null> {
  let raw: string;
  try {
    raw = await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error('Unable to read the local account file. Check file permissions.');
  }
  try {
    return loadConfiguration({ HOYO_ACCOUNTS_JSON: raw }).accounts;
  } catch {
    throw new Error('Local account file is invalid. Run with --setup to replace it.');
  }
}

/** Atomically replaces an ignored local JSON file. Session cookies remain on this PC. */
export async function saveLocalAccounts(accounts: Account[], path = localConfigPath()): Promise<void> {
  // Validate before touching existing configuration.
  const validated = loadConfiguration({ HOYO_ACCOUNTS_JSON: JSON.stringify(accounts) }).accounts;
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  try {
    await writeFile(tmp, JSON.stringify(validated, null, 2) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    await rename(tmp, path);
    if (process.platform !== 'win32') await chmod(path, 0o600);
  } catch {
    await unlink(tmp).catch(() => {});
    throw new Error('Could not save local accounts. Check folder write permissions.');
  }
}

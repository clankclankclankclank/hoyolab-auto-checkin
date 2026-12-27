import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFile, writeFile, rename, unlink, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfiguration } from './config.ts';
import type { Account } from './types.ts';

export const vaultPath = (directory = process.cwd()) => join(directory, '.hoyolab.vault.json');
const AAD = Buffer.from('auto-hoyolab:vault:v1');
function key(passphrase: string, salt: Buffer) {
  return scryptSync(passphrase, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}
export function seal(accounts: Account[], passphrase: string): string {
  if (passphrase.length < 12) throw new Error('Use a passphrase of at least 12 characters.');
  const validated = loadConfiguration({ HOYO_ACCOUNTS_JSON: JSON.stringify(accounts) }).accounts;
  const salt = randomBytes(16), iv = randomBytes(12), derived = key(passphrase, salt);
  try {
    const cipher = createCipheriv('aes-256-gcm', derived, iv);
    cipher.setAAD(AAD);
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(validated), 'utf8'), cipher.final()]);
    return JSON.stringify({ version: 1, salt: salt.toString('base64'), iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'), ciphertext: ciphertext.toString('base64') });
  } finally { derived.fill(0); }
}
export function unseal(raw: string, passphrase: string): Account[] {
  try {
    const box = JSON.parse(raw);
    if (box.version !== 1 || !['salt','iv','tag','ciphertext'].every(k => typeof box[k] === 'string')) throw new Error();
    const salt = Buffer.from(box.salt, 'base64'), iv = Buffer.from(box.iv, 'base64'), tag = Buffer.from(box.tag, 'base64');
    if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) throw new Error();
    const derived = key(passphrase, salt);
    try {
      const cipher = createDecipheriv('aes-256-gcm', derived, iv);
      cipher.setAAD(AAD); cipher.setAuthTag(tag);
      const rawAccounts = Buffer.concat([cipher.update(Buffer.from(box.ciphertext, 'base64')), cipher.final()]).toString('utf8');
      return loadConfiguration({ HOYO_ACCOUNTS_JSON: rawAccounts }).accounts;
    } finally { derived.fill(0); }
  } catch { throw new Error('Cannot unlock vault: incorrect passphrase or damaged file.'); }
}
export async function readVault(path = vaultPath()): Promise<string | null> {
  try { return await readFile(path, 'utf8'); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error('Cannot read the encrypted vault.');
  }
}
export async function saveVault(accounts: Account[], passphrase: string, path = vaultPath()): Promise<void> {
  const raw = seal(accounts, passphrase);
  const tmp = path + '.' + randomBytes(8).toString('hex') + '.tmp';
  try {
    await writeFile(tmp, raw + '\n', { mode: 0o600, flag: 'wx' });
    if (process.platform !== 'win32') await chmod(tmp, 0o600);
    await rename(tmp, path);
  } catch {
    await unlink(tmp).catch(() => {});
    throw new Error('Cannot save encrypted vault.');
  }
}

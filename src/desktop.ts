#!/usr/bin/env node
import { unlink } from 'node:fs/promises';
import { readVault, saveVault, unseal, vaultPath } from './vault.ts';
import { recordHistory, readHistory, clearHistory } from './history.ts';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { loadConfiguration } from './config.ts';
import { GAMES } from './games.ts';
import { localConfigPath, readLocalAccounts, saveLocalAccounts } from './local-config.ts';
import { sendNotifications } from './notify.ts';
import { formatLine } from './report.ts';
import { hasFailures, runAccounts } from './runner.ts';
import { GAME_CODES, type Account } from './types.ts';

const LOGIN_URL = 'https://www.hoyolab.com/home';
const ALL_GAMES = GAME_CODES.join(' ');

function openOfficialWebsite(): boolean {
  try {
    const platform = process.platform;
    const command = platform === 'win32' ? 'rundll32' : platform === 'darwin' ? 'open' : 'xdg-open';
    const args = platform === 'win32' ? ['url.dll,FileProtocolHandler', LOGIN_URL] : [LOGIN_URL];
    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {}); // Missing xdg-open, browser restrictions, etc.
    child.unref();
    return true;
  } catch {
    return false;
  }
}

async function ask(prompt: string): Promise<string> {
  const readline = createInterface({ input: stdin, output: stdout });
  try { return (await readline.question(prompt)).trim(); }
  finally { readline.close(); }
}

/** Mask token input on interactive terminals; never print its value. */
async function askSecret(prompt: string): Promise<string> {
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error('Interactive terminal required for secure token input.');
  stdout.write(prompt);
  return new Promise((resolve, reject) => {
    let text = '';
    const initialRaw = stdin.isRaw ?? false;
    const finish = (error?: Error) => {
      stdin.off('data', onData);
      stdin.setRawMode(initialRaw);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error); else resolve(text.trim());
    };
    const onData = (chunk: Buffer | string) => {
      const value = chunk.toString();
      for (const char of value) {
        if (char === '\r' || char === '\n') { finish(); return; }
        if (char === '\u0003') { finish(new Error('Setup cancelled.')); return; }
        if (char === '\u007f' || char === '\b') { text = text.slice(0, -1); continue; }
        if (char >= ' ' && char !== '\u007f' && text.length < 8192) text += char;
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function setup(): Promise<Account[]> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('Setup requires an interactive terminal. Open a desktop launcher or run npm run setup.');
  }
  console.log('\nFIRST-TIME SETUP');
  console.log('1. Your browser will open the OFFICIAL HoYoLAB site. Sign in there (never here).');
  console.log('2. On that site, open Developer Tools (F12) > Application/Storage > Cookies.');
  console.log('3. Find the values of ltuid_v2 and ltoken_v2. Do not share them.');
  console.log('   Session credentials stay on this computer; an encrypted vault is available.\n');
  openOfficialWebsite();
  console.log(`Official login: ${LOGIN_URL}`);
  await ask('After logging in and finding those values, press Enter to continue... ');

  const accounts: Account[] = [];
  while (accounts.length < 20) {
    const index = accounts.length + 1;
    const name = (await ask(`Account label [Account ${index}]: `)) || `Account ${index}`;
    const uid = await ask('ltuid_v2 value: ');
    const token = await askSecret('ltoken_v2 value (hidden): ');
    const games = (await ask(`Games (${ALL_GAMES}) [ALL]: `)) || ALL_GAMES;
    const locale = (await ask('Language [en-us]: ')) || 'en-us';
    try {
      const account = loadConfiguration({
        HOYO_ACCOUNTS_JSON: JSON.stringify([{
          name, cookie: `ltuid_v2=${uid}; ltoken_v2=${token}`, games, language: locale,
        }]),
      }).accounts[0];
      if (!account) throw new Error('Could not load account.');
      accounts.push(account);
      console.log(`Added ${account.name}: ${account.games.map(game => GAMES[game].title).join(', ')}.`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Account setup failed.');
      console.log('Try entering this account again.');
      continue;
    }
    if (accounts.length >= 20 || !/^y(es)?$/i.test(await ask('Add another HoYoLAB account? [y/N]: '))) break;
  }
  // The caller chooses the storage format after collecting accounts.
  console.log('\nAccount setup complete.');
  console.log('Tokens can expire and require updating.\n');
  return accounts;
}

async function newPassphrase(): Promise<string> {
  const pass = await askSecret('New vault passphrase (12+ characters): ');
  if (pass.length < 12) throw new Error('Use a passphrase of at least 12 characters.');
  if (pass !== await askSecret('Confirm passphrase: ')) throw new Error('Passphrases do not match.');
  return pass;
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  if (args.has('--help') || args.has('-h')) {
    console.log('Usage: npm run local [-- --setup | --dry-run | --manual | --encrypt | --history | --clear-history]\n' +
      'No options: set up on first run, then check in configured games.\n' +
      '--setup: replace local accounts; --dry-run: validate without requests;\n' +
      '--manual: open the official HoYoLAB login in your browser.\n' +
      '--encrypt: migrate plaintext credentials to an encrypted vault; --history: show recent runs; --clear-history: delete local history.');
    return;
  }
  if (args.has('--manual')) {
    openOfficialWebsite();
    console.log(`Official HoYoLAB website: ${LOGIN_URL}`);
    return;
  }
  if (args.has('--history')) {
    const entries = await readHistory();
    if (!entries.length) console.log('No local check-in history yet.');
    for (const entry of entries) console.log(entry.at + ' — ' + entry.results.map(r => r.game + ': ' + r.status).join(' | '));
    return;
  }
  if (args.has('--clear-history')) {
    await clearHistory(); console.log('Local history cleared.'); return;
  }
  const encrypted = await readVault();
  let accounts: Account[] | null = null;
  if (encrypted !== null) {
    const pass = await askSecret('Unlock local vault: ');
    accounts = unseal(encrypted, pass);
    if (args.has('--setup')) {
      accounts = await setup();
      await saveVault(accounts, pass);
    }
    if (args.has('--encrypt')) { console.log('Encrypted vault already enabled.'); return; }
  } else {
    accounts = args.has('--setup') ? null : await readLocalAccounts();
    if (!accounts) {
      accounts = await setup();
      const useVault = args.has('--encrypt') || !/^n(o)?$/i.test(await ask('Encrypt local credentials? [Y/n]: '));
      if (useVault) {
        await saveVault(accounts, await newPassphrase());
        await unlink(localConfigPath()).catch(e => { if (e.code !== 'ENOENT') console.warn('Remove the old plaintext file manually.'); });
        console.log('Encrypted vault saved: ' + vaultPath());
      } else await saveLocalAccounts(accounts);
    } else if (args.has('--encrypt')) {
      const pass = await newPassphrase();
      await saveVault(accounts, pass);
      // Verify persisted ciphertext before removing the old plaintext.
      unseal((await readVault())!, pass);
      await unlink(localConfigPath());
      console.log('Migrated local credentials to encrypted vault.');
      return;
    }
  }

  console.log(`\nChecking in ${accounts.length} account(s)...`);
  const dryRun = args.has('--dry-run');
  if (dryRun) console.log('DRY RUN — no HoYoLAB requests.');
  const results = await runAccounts(accounts, { dryRun }, result => console.log(formatLine(result)));
  const failed = hasFailures(results);
  if (!dryRun) {
    try { await recordHistory(results); } catch { console.warn('Check-in finished, but local history could not be saved.'); }
    const config = loadConfiguration({ ...process.env, HOYO_ACCOUNTS_JSON: JSON.stringify(accounts) });
    for (const warning of await sendNotifications(config, results)) console.error(warning);
  }
  if (dryRun) {
    console.log(`\nDry run complete: ${results.length} game(s) validated; no requests sent.`);
  } else {
    console.log(`\nCompleted: ${results.filter(r => r.status === 'checked_in' || r.status === 'already_claimed').length}/${results.length} claimed/already claimed.`);
  }
  if (failed) {
    console.error('Some games need attention. Expired sessions: rerun with --setup; CAPTCHA: check in manually on HoYoLAB.');
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Unexpected error.');
  process.exitCode = 1;
});

import { formatCookie } from './cookie.ts';
import { parseGames } from './games.ts';
import type { Account, Configuration, GameCode } from './types.ts';

export type Environment = Record<string, string | undefined>;

const LANGUAGES = new Set([
  'zh-cn', 'zh-tw', 'de-de', 'en-us', 'es-es', 'fr-fr', 'id-id', 'it-it',
  'ja-jp', 'ko-kr', 'pt-pt', 'ru-ru', 'th-th', 'tr-tr', 'vi-vn',
]);

function language(value: unknown): string {
  const lang = (typeof value === 'string' ? value.trim().toLowerCase() : '') || 'en-us';
  if (!LANGUAGES.has(lang)) throw new Error('Invalid HOYOLAB_LANG. See README for supported languages.');
  return lang;
}

export function safeLabel(value: string): string {
  return value.replace(/[\r\n\t<>@`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || 'Account';
}

function validatedCookie(raw: unknown, label: string): string {
  if (typeof raw !== 'string') throw new Error(`${label}: cookie must be a string.`);
  const cookie = raw.trim().replace(/^(["'])(.*)\1$/s, '$2').trim();
  if (/[\r\n]/.test(cookie) || !/(?:^|;\s*)ltuid_v2=[^;\s]+/.test(cookie) ||
      !/(?:^|;\s*)ltoken_v2=[^;\s]+/.test(cookie)) {
    throw new Error(`${label}: cookie needs valid ltuid_v2 and ltoken_v2 values.`);
  }
  return cookie;
}

function account(name: string, cookie: unknown, games: string | string[], lang: unknown): Account {
  const label = safeLabel(name);
  return { name: label, cookie: validatedCookie(cookie, label), games: parseGames(games), language: language(lang) };
}

function jsonAccounts(raw: string, defaultLanguage: string): Account[] {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error('HOYO_ACCOUNTS_JSON is not valid JSON.'); }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 20) {
    throw new Error('HOYO_ACCOUNTS_JSON must be an array containing 1–20 accounts.');
  }
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`Account ${index + 1}: expected an object.`);
    }
    const item = value as Record<string, unknown>;
    const name = typeof item.name === 'string' ? item.name : `Account ${index + 1}`;
    if (typeof item.games !== 'string' && !Array.isArray(item.games)) {
      throw new Error(`Account ${index + 1}: games must be a string or array.`);
    }
    const gameValues = item.games;
    if (Array.isArray(gameValues) && !gameValues.every(x => typeof x === 'string')) {
      throw new Error(`Account ${index + 1}: games must contain strings.`);
    }
    return account(name, item.cookie, gameValues as string | string[], item.language ?? defaultLanguage);
  });
}

function legacyAccounts(rawCookies: string, rawGames: string, defaultLanguage: string): Account[] {
  // Accepts a request pasted as cURL, which spans many lines, or one cookie per line.
  const cookies = /^\s*curl\s/i.test(rawCookies)
    ? rawCookies.trim().split(/^(?=[ \t]*curl\s)/im).map(formatCookie)
    : rawCookies.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (cookies.length === 0 || cookies.length > 20) throw new Error('COOKIE must contain 1–20 accounts.');
  const lines = rawGames.split(/\r?\n/).map(x => x.trim());
  let previous: GameCode[] | null = null;
  return cookies.map((cookie, index) => {
    const line = lines[index] || '';
    if (line) previous = parseGames(line);
    if (!previous) throw new Error(`Account ${index + 1}: missing GAMES selection.`);
    return account(`Account ${index + 1}`, cookie, [...previous], defaultLanguage);
  });
}

export function loadConfiguration(env: Environment = process.env): Configuration {
  const defaultLanguage = language(env.HOYOLAB_LANG);
  const json = env.HOYO_ACCOUNTS_JSON?.trim();
  let accounts: Account[];
  if (json) {
    accounts = jsonAccounts(json, defaultLanguage);
  } else if (env.COOKIE?.trim()) {
    if (!env.GAMES?.trim()) throw new Error('GAMES is required when COOKIE is used.');
    accounts = legacyAccounts(env.COOKIE, env.GAMES, defaultLanguage);
  } else {
    throw new Error('Set the HOYO_ACCOUNTS_JSON secret or COOKIE secret (with GAMES variable).');
  }

  const notifyWhen = env.NOTIFY_WHEN?.trim().toLowerCase() || 'failures';
  if (!['always', 'failures', 'never'].includes(notifyWhen)) {
    throw new Error('NOTIFY_WHEN must be always, failures or never.');
  }
  const discordWebhook = env.DISCORD_WEBHOOK?.trim();
  if (discordWebhook && !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/[0-9]+\/[\w-]+\/?$/.test(discordWebhook)) {
    throw new Error('DISCORD_WEBHOOK must be a Discord webhook URL.');
  }
  const telegramToken = env.TELEGRAM_TOKEN?.trim();
  const telegramChatId = env.TELEGRAM_CHAT_ID?.trim();
  if (Boolean(telegramToken) !== Boolean(telegramChatId)) {
    throw new Error('TELEGRAM_TOKEN and TELEGRAM_CHAT_ID must be configured together.');
  }
  return {
    accounts,
    notifyWhen: notifyWhen as Configuration['notifyWhen'],
    dryRun: ['true', '1', 'yes'].includes(env.DRY_RUN?.trim().toLowerCase() || ''),
    discordWebhook,
    telegramToken,
    telegramChatId,
  };
}

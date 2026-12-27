import { formatLine } from './report.ts';
import { hasFailures } from './runner.ts';
import type { CheckinResult, Configuration, Fetcher, Sleeper } from './types.ts';

type NotificationConfig = Pick<Configuration, 'notifyWhen' | 'discordWebhook' | 'telegramToken' | 'telegramChatId'>;
const defaultSleep: Sleeper = ms => new Promise(resolve => setTimeout(resolve, ms));

type SenderOptions = { fetcher?: Fetcher; sleep?: Sleeper };

export function shouldNotify(config: NotificationConfig, results: CheckinResult[]): boolean {
  return config.notifyWhen === 'always' || (config.notifyWhen === 'failures' && hasFailures(results));
}

export function notificationText(results: CheckinResult[]): string {
  return ['HoYoLAB Daily Check-in', `Games checked: ${results.length}`, '', ...results.map(formatLine)].join('\n');
}

// Break only at line boundaries when possible; provider message limits are strict.
export function chunkText(text: string, maxLength: number): string[] {
  const lines = text.split('\n');
  const chunks: string[] = [];
  let current = '';
  for (const line of lines) {
    const fragments = line.match(new RegExp(`[\\s\\S]{1,${maxLength}}`, 'g')) ?? [''];
    for (const fragment of fragments) {
      const separator = current ? '\n' : '';
      if (current.length + separator.length + fragment.length > maxLength) {
        if (current) chunks.push(current);
        current = fragment;
      } else current += separator + fragment;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function sendWithRetry(
  url: string,
  body: unknown,
  opts: Required<SenderOptions>,
): Promise<boolean> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await opts.fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) return true;
      if (attempt === 3 || (response.status !== 429 && response.status < 500)) return false;
      const seconds = Number(response.headers.get('retry-after'));
      await opts.sleep(Number.isFinite(seconds) && seconds > 0
        ? Math.min(seconds * 1000, 30000) : 800 * 2 ** (attempt - 1));
    } catch {
      if (attempt === 3) return false;
      await opts.sleep(800 * 2 ** (attempt - 1));
    }
  }
  return false;
}

export async function sendNotifications(
  config: NotificationConfig,
  results: CheckinResult[],
  options: SenderOptions = {},
): Promise<string[]> {
  if (!shouldNotify(config, results) || results.length === 0) return [];
  const fetcher = options.fetcher ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const errors: string[] = [];
  const text = notificationText(results);

  if (config.discordWebhook) {
    // Embed description max is 4096 chars; conservative chunks leave room for title.
    for (const description of chunkText(text, 3500)) {
      const ok = await sendWithRetry(config.discordWebhook, {
        username: 'HoYoLAB Check-in',
        allowed_mentions: { parse: [] },
        embeds: [{
          title: hasFailures(results) ? '⚠️ Check-in needs attention' : '✅ Daily check-in',
          description,
          color: hasFailures(results) ? 15105570 : 3066993,
        }],
      }, { fetcher, sleep });
      if (!ok) { errors.push('Discord delivery failed.'); break; }
    }
  }

  if (config.telegramToken && config.telegramChatId) {
    for (const message of chunkText(text, 3500)) {
      const ok = await sendWithRetry(`https://api.telegram.org/bot${config.telegramToken}/sendMessage`, {
        chat_id: config.telegramChatId,
        text: message,
        disable_web_page_preview: true,
      }, { fetcher, sleep });
      if (!ok) { errors.push('Telegram delivery failed.'); break; }
    }
  }

  return errors;
}

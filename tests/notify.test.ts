import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, sendNotifications, shouldNotify } from '../src/notify.ts';
import type { CheckinResult } from '../src/types.ts';

const results: CheckinResult[] = [{ account: 'Main', game: 'gi', status: 'checked_in', detail: 'Reward claimed successfully.', attempts: 1 }];
const failure: CheckinResult[] = [{ ...results[0]!, status: 'auth_expired' }];

test('notification policy respects failures-only and never', () => {
  assert.equal(shouldNotify({ notifyWhen: 'failures' }, results), false);
  assert.equal(shouldNotify({ notifyWhen: 'failures' }, failure), true);
  assert.equal(shouldNotify({ notifyWhen: 'never' }, failure), false);
});

test('Discord sends embeds, without pings or credentials', async () => {
  let url = '';
  let payload: any;
  const errors = await sendNotifications({ notifyWhen: 'always', discordWebhook: 'https://discord.com/api/webhooks/123/TEST' }, results, {
    fetcher: async (u, init) => {
      url = String(u);
      payload = JSON.parse(String(init?.body));
      return new Response(null, { status: 204 });
    },
  });
  assert.deepEqual(errors, []);
  assert.match(url, /discord.com/);
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.match(payload.embeds[0].description, /Genshin Impact/);
});

test('Telegram retry failure is reported without exposing tokens', async () => {
  const errors = await sendNotifications({ notifyWhen: 'always', telegramToken: 'BOT_SECRET', telegramChatId: '123' }, failure, {
    fetcher: async () => new Response('', { status: 503 }),
    sleep: async () => {},
  });
  assert.deepEqual(errors, ['Telegram delivery failed.']);
  assert.equal(JSON.stringify(errors).includes('BOT_SECRET'), false);
});

test('message chunking stays within provider limits', () => {
  const chunks = chunkText('first longline\n' + 'a'.repeat(9000), 3500);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every(x => x.length <= 3500));
});

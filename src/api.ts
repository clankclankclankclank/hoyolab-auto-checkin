import { GAMES } from './games.ts';
import type { Account, CheckinResult, CheckinStatus, Fetcher, GameCode, Sleeper } from './types.ts';

export type CheckinOptions = {
  fetcher?: Fetcher;
  sleep?: Sleeper;
  maxAttempts?: number;
  timeoutMs?: number;
  dryRun?: boolean;
};

const delay: Sleeper = ms => new Promise(resolve => setTimeout(resolve, ms));
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function statusForCode(code: number): { status: CheckinStatus; detail: string } {
  switch (code) {
    case 0: return { status: 'checked_in', detail: 'Reward claimed successfully.' };
    case -5003: return { status: 'already_claimed', detail: 'Already claimed today.' };
    case -100: return { status: 'auth_expired', detail: 'Session expired. Refresh your HoYoLAB cookie.' };
    case -10002: return { status: 'not_played', detail: 'No account/character found for this game.' };
    case -500012: return { status: 'failed', detail: 'This check-in event has ended. Look for an update to this project.' };
    case 1034: return { status: 'verification_required', detail: 'HoYoLAB verification required. Check in manually.' };
    default: return { status: 'failed', detail: `HoYoLAB returned code ${code}.` };
  }
}

/** HoYoLAB can answer "OK" yet claim nothing, because it wants a captcha first. */
function needsCaptcha(data: any): boolean {
  const risk = data?.gt_result ?? data;
  return risk?.is_risk === true || Number(risk?.risk_code ?? 0) !== 0;
}

/** Names the reward just claimed. Any problem here is ignored: the check-in itself already worked. */
async function claimedReward(signUrl: URL, get: (url: URL) => Promise<Response>): Promise<string | undefined> {
  const read = async (page: 'info' | 'home') => {
    const url = new URL(signUrl);
    url.pathname = url.pathname.replace(/sign$/, page);
    return (await (await get(url)).json()).data;
  };
  try {
    const day = (await read('info')).total_sign_day;
    const { name, cnt } = (await read('home')).awards[day - 1];
    return name && cnt ? `Reward claimed: ${name} ×${cnt} (day ${day}).` : undefined;
  } catch {
    return undefined;
  }
}

export async function checkIn(account: Account, game: GameCode, opts: CheckinOptions = {}): Promise<CheckinResult> {
  const fetcher = opts.fetcher ?? fetch;
  const sleep = opts.sleep ?? delay;
  const maxAttempts = clamp(Math.floor(opts.maxAttempts ?? 3), 1, 5);
  const timeoutMs = clamp(opts.timeoutMs ?? 12000, 1000, 120000);
  const result = (status: CheckinStatus, detail: string, attempts: number, extras: Partial<CheckinResult> = {}): CheckinResult =>
    ({ account: account.name, game, status, detail, attempts, ...extras });

  if (opts.dryRun) return result('dry_run', 'Dry run; no check-in request was sent.', 0);

  const url = new URL(GAMES[game].url);
  const actId = url.searchParams.get('act_id');
  url.searchParams.set('lang', account.language);

  const headers = {
    accept: 'application/json, text/plain, */*',
    'content-type': 'application/json;charset=UTF-8',
    origin: 'https://act.hoyolab.com',
    referer: 'https://act.hoyolab.com/',
    'x-rpc-signgame': GAMES[game].signGame ?? game,
    'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
    cookie: account.cookie,
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ lang: account.language, act_id: actId }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      if (attempt < maxAttempts) { await sleep(500 * 2 ** (attempt - 1)); continue; }
      return result('failed', 'Network error or request timed out.', attempt);
    }

    if (response.status === 429 || response.status >= 500) {
      if (attempt < maxAttempts) {
        const retryAfter = Number(response.headers.get('retry-after'));
        const ms = Number.isFinite(retryAfter) && retryAfter > 0
          ? clamp(Math.round(retryAfter * 1000), 500, 30000) : 500 * 2 ** (attempt - 1);
        await sleep(ms);
        continue;
      }
      return result(response.status === 429 ? 'rate_limited' : 'failed',
        response.status === 429 ? 'Rate limited by HoYoLAB.' : `HoYoLAB HTTP ${response.status}.`,
        attempt, { httpStatus: response.status });
    }
    if (!response.ok) return result('failed', `HoYoLAB HTTP ${response.status}.`, attempt, { httpStatus: response.status });

    let data: unknown;
    try { data = await response.json(); } catch {
      if (attempt < maxAttempts) { await sleep(500 * 2 ** (attempt - 1)); continue; }
      return result('failed', 'Unexpected non-JSON response from HoYoLAB.', attempt);
    }
    if (typeof data !== 'object' || data === null || !('retcode' in data)) {
      return result('failed', 'Unexpected HoYoLAB response format.', attempt);
    }
    const retcode = Number((data as { retcode: unknown }).retcode);
    if (!Number.isFinite(retcode)) return result('failed', 'Invalid HoYoLAB response code.', attempt);
    const mapped = statusForCode(retcode === 0 && needsCaptcha((data as { data?: unknown }).data) ? 1034 : retcode);
    const reward = mapped.status === 'checked_in'
      ? await claimedReward(url, page => fetcher(page, { headers, signal: AbortSignal.timeout(timeoutMs) })) : undefined;
    return result(mapped.status, reward ?? mapped.detail, attempt, { retcode, httpStatus: response.status });
  }
  return result('failed', 'Retry attempts exhausted.', maxAttempts);
}

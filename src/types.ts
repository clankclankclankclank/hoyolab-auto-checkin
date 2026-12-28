export const GAME_CODES = ['gi', 'hsr', 'zzz', 'hi3', 'tot', 'petit'] as const;
export type GameCode = (typeof GAME_CODES)[number];

export type CheckinStatus =
  | 'checked_in'
  | 'already_claimed'
  | 'auth_expired'
  | 'verification_required'
  | 'not_played'
  | 'rate_limited'
  | 'failed'
  | 'dry_run';

export type Account = {
  name: string;
  cookie: string;
  games: GameCode[];
  language: string;
};

export type Configuration = {
  accounts: Account[];
  notifyWhen: 'always' | 'failures' | 'never';
  dryRun: boolean;
  discordWebhook?: string;
  telegramToken?: string;
  telegramChatId?: string;
};

export type CheckinResult = {
  account: string;
  game: GameCode;
  status: CheckinStatus;
  detail: string;
  attempts: number;
  httpStatus?: number;
  retcode?: number;
};

export type Fetcher = typeof fetch;
export type Sleeper = (ms: number) => Promise<void>;

export const FAILURE_STATUSES: ReadonlySet<CheckinStatus> = new Set([
  'auth_expired', 'verification_required', 'not_played', 'rate_limited', 'failed',
]);

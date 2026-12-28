import { GAME_CODES, type GameCode } from './types.ts';

export const GAMES: Record<GameCode, { title: string; url: string; signGame?: string }> = {
  gi: {
    title: 'Genshin Impact',
    url: 'https://sg-hk4e-api.hoyolab.com/event/sol/sign?act_id=e202102251931481',
  },
  hsr: {
    title: 'Honkai: Star Rail',
    url: 'https://sg-public-api.hoyolab.com/event/luna/os/sign?act_id=e202303301540311',
  },
  zzz: {
    title: 'Zenless Zone Zero',
    url: 'https://sg-act-nap-api.hoyolab.com/event/luna/zzz/os/sign?act_id=e202406031448091',
  },
  hi3: {
    title: 'Honkai Impact 3rd',
    url: 'https://sg-public-api.hoyolab.com/event/mani/sign?act_id=e202110291205111',
  },
  tot: {
    title: 'Tears of Themis',
    url: 'https://sg-public-api.hoyolab.com/event/luna/os/sign?act_id=e202202281857121',
  },
  petit: {
    title: 'Petit Planet',
    url: 'https://sg-act-public-api.hoyolab.com/event/luna/hyg/os/sign?act_id=e202611201450041',
    signGame: 'hyg', // The server rejects any other name for this game.
  },
};

const ALIASES: Record<string, GameCode> = {
  gi: 'gi', genshin: 'gi', 'genshin-impact': 'gi',
  hsr: 'hsr', starrail: 'hsr', 'star-rail': 'hsr',
  zzz: 'zzz', zenless: 'zzz', 'zenless-zone-zero': 'zzz',
  hi3: 'hi3', hi3rd: 'hi3', honkai3rd: 'hi3',
  tot: 'tot', themis: 'tot', 'tears-of-themis': 'tot',
  petit: 'petit', 'petit-planet': 'petit',
};

export function parseGames(input: string | string[]): GameCode[] {
  const words = (Array.isArray(input) ? input : input.split(/[\s,]+/))
    .flatMap(value => value.toLowerCase().trim().split(/[\s,]+/))
    .filter(Boolean);
  if (words.length === 0) throw new Error('At least one game must be configured.');
  const games = new Set<GameCode>();
  for (const word of words) {
    const game = ALIASES[word];
    if (!game) throw new Error(`Unknown game code in configuration. Use ${GAME_CODES.join(', ')}.`);
    games.add(game);
  }
  return [...games];
}

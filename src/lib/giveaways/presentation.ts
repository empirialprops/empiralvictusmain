import type { Giveaway, GiveawayWinner } from './types';

export function visibleWinners(giveaway: Giveaway, winners: GiveawayWinner[], isAdmin: boolean, now = Date.now()): GiveawayWinner[] {
  const publicAfter = Math.max(new Date(giveaway.endAt).getTime(), new Date(giveaway.startAt).getTime());
  if (!isAdmin && (giveaway.status !== 'ended' || !Number.isFinite(publicAfter) || now < publicAfter)) return [];
  return winners;
}
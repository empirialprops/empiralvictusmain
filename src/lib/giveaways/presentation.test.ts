import { describe, expect, it } from 'vitest';
import { visibleWinners } from './presentation';
import type { Giveaway } from './types';

const makeGiveaway = (overrides: Partial<Giveaway> = {}): Giveaway => ({
  id: 'summer-draw', title: 'Summer draw', description: '', prize: 'Gift card', type: 'SPIN_WHEEL', status: 'ended',
  startAt: '2026-01-01T00:00:00.000Z', endAt: '2026-01-02T00:00:00.000Z', socialLinks: [], entriesCount: 2,
  winners: [{ spinId: 'spin-a', discordUsername: 'winner', winnerNumber: 1, selectedAt: '2026-01-01T00:00:00.000Z' }],
  ...overrides,
});

describe('giveaway winner visibility', () => {
  const winners = makeGiveaway().winners || [];
  const beforeEnd = Date.parse('2026-01-01T23:59:59.000Z');
  const atEnd = Date.parse('2026-01-02T00:00:00.000Z');
  it('keeps names private during a live draw', () => {
    expect(visibleWinners(makeGiveaway({ status: 'live' }), winners, false, atEnd)).toEqual([]);
  });
  it('keeps names private before the closing time even when marked ended', () => {
    expect(visibleWinners(makeGiveaway(), winners, false, beforeEnd)).toEqual([]);
  });
  it('shows names when the closing time is reached', () => {
    expect(visibleWinners(makeGiveaway(), winners, false, atEnd)).toHaveLength(1);
  });
  it('lets admins see names before closing', () => {
    expect(visibleWinners(makeGiveaway(), winners, true, beforeEnd)).toHaveLength(1);
  });
});
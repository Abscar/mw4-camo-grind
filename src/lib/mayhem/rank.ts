/**
 * Abscars Madness: what is locked behind your level (2026-12-03, the user: "Kolla på hur vi ska balansera XP och $ i
 * spelet, ska inte vara för lätt o inte för svårt att grinda pengar och XP", then "lås en massor med grejer bakom XP så
 * att det inte är för enkelt i början").
 *
 * The level itself is xp.ts (XP, levels 1 … 50, prestige). This file says what opens at which level: shop things by
 * their price, some HQ rooms, the Armory's attachment tiers, Super Snapa Smash, and the skill points (one per level
 * above 1, replacing "one per 5 kills"). Locks go by the PEAK level (xp.ts `peak`), so a prestige never locks anything
 * again, and nothing you already own is ever taken away: a lock only stops the next buy.
 * Pure: no DOM. Tests: scripts/madness-rank.test.js.
 */
import { MAX_LEVEL } from './xp.ts';

/** skill points: one per level above 1 (the dearest build, 23 points, = level 24: around the end of the campaign) */
export const pointsFromLevel = (lv: number) => Math.max(0, Math.min(MAX_LEVEL, Math.floor(lv)) - 1);

/** shop things open at a level by their price: the dearer, the later. The cheap stuff is there from the start. */
const PRICE_STEPS: readonly [number, number][] = [
	[1_000, 1],
	[2_500, 2],
	[5_000, 4],
	[9_000, 6],
	[15_000, 9],
	[25_000, 12],
	[40_000, 16],
	[70_000, 21],
	[120_000, 27],
	[200_000, 33],
	[350_000, 40],
	[600_000, 45]
];
export function levelForPrice(price: number): number {
	for (const [p, lv] of PRICE_STEPS) if (price <= p) return lv;
	return 48;
}

/** Armory attachments: gun rank 1 / 2 / 3 parts also need this level */
export const PART_LEVEL = [1, 4, 10] as const;
export const partLevel = (gunRank: number) => PART_LEVEL[Math.min(2, Math.max(0, Math.floor(gunRank) - 1))];

/** HQ stations that open at a level (the rest are open from the start; the Kaka Klicker always is) */
export const STATION_LEVEL: Partial<Record<string, number>> = {
	gym: 2,
	sim: 3,
	brawl: 4,
	dealer: 5,
	garage: 5,
	drive: 6,
	cave: 8
};
export const stationLevel = (s: string) => STATION_LEVEL[s] ?? 1;
/** Super Snapa Smash in the Braddah Club */
export const KNOCK_LEVEL = 8;

export const isLocked = (need: number, lv: number) => need > lv;

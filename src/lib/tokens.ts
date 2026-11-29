/**
 * Tokens: things you find in Abscars Madness and use elsewhere on the site (2026-11-29, the user: "droppables in
 * Abscars Madness that I can use in e.g. the Arcade or the Casino … start with a double luck coin for the Casino").
 *
 * The first one is the **Lucky Coin** (🍀): clearing a Madness level can drop one (harder levels drop more often,
 * the very first clear always gives one so you find out it exists). In BurgiCasino you use a coin and your next
 * LUCK_ROUNDS rounds pay double whenever you come out ahead (the extra = that round's net win, capped). Every round
 * uses up one of the ten, win or lose. Coins live on this device only (`mw4-camo-grind:tokens`), like the
 * Madness save. Pure logic here; tokens.svelte.ts keeps it in storage.
 */
import type { Difficulty } from './mayhem/rewards.ts';

export interface Tokens {
	/** Lucky Coins in the backpack, not used yet. */
	luck: number;
	/** Rounds left on the coin(s) in use. */
	luckLeft: number;
	/** Lucky Coins ever found (0 = the next clear gives one for sure). */
	got: number;
	/** Fields a newer page wrote: kept, never dropped. */
	more?: Record<string, unknown>;
}

export const LUCK_ROUNDS = 10;
/** Sanity limits: clamped, never a reason to drop the save. */
export const LUCK_MAX = 99;
export const LUCK_LEFT_MAX = LUCK_ROUNDS * LUCK_MAX;
/** The most one lucky round adds on top of its win. */
export const LUCK_EXTRA_CAP = 250_000;
/** Drop chance per level clear, by difficulty (1 Easy … 5 Brutal). */
export const LUCK_DROP: Record<Difficulty, number> = { 1: 0.05, 2: 0.1, 3: 0.15, 4: 0.22, 5: 0.3 };
/** Extra chance when you killed every enemy on the level. */
export const LUCK_DROP_ALL = 0.05;

export const EMPTY_TOKENS: Tokens = { luck: 0, luckLeft: 0, got: 0 };

const KNOWN = new Set(['luck', 'luckLeft', 'got']);

function count(v: unknown, max: number): number {
	if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
	return Math.min(max, Math.max(0, Math.floor(v)));
}

/** Read a saved copy: numbers clamped, unknown fields kept. */
export function cleanTokens(raw: unknown): Tokens {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_TOKENS };
	const r = raw as Record<string, unknown>;
	const out: Tokens = { luck: count(r.luck, LUCK_MAX), luckLeft: count(r.luckLeft, LUCK_LEFT_MAX), got: count(r.got, 1_000_000) };
	const more: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(r)) if (!KNOWN.has(k) && k !== 'more') more[k] = v;
	if (r.more && typeof r.more === 'object' && !Array.isArray(r.more)) Object.assign(more, r.more);
	if (Object.keys(more).length) out.more = more;
	return out;
}

/** What gets saved: the known fields plus whatever a newer page added. */
export function saveTokens(t: Tokens): Record<string, unknown> {
	return { ...(t.more ?? {}), luck: t.luck, luckLeft: t.luckLeft, got: t.got };
}

/** The chance a level clear drops a Lucky Coin. */
export function luckChance(t: Tokens, difficulty: Difficulty, all: boolean): number {
	if (t.got === 0) return 1;
	return Math.min(1, (LUCK_DROP[difficulty] ?? LUCK_DROP[1]) + (all ? LUCK_DROP_ALL : 0));
}

/** A level was cleared: maybe a coin drops. `roll` is a number 0–1 (Math.random()). */
export function rollLuck(t: Tokens, difficulty: Difficulty, all: boolean, roll: number): { tokens: Tokens; dropped: boolean } {
	if (roll >= luckChance(t, difficulty, all) || t.luck >= LUCK_MAX) return { tokens: t, dropped: false };
	return { tokens: { ...t, luck: t.luck + 1, got: t.got + 1 }, dropped: true };
}

/** Use one coin: ten more lucky rounds (on top of any left). null when the backpack has none. */
export function useLuck(t: Tokens): Tokens | null {
	if (t.luck <= 0) return null;
	return { ...t, luck: t.luck - 1, luckLeft: Math.min(LUCK_LEFT_MAX, t.luckLeft + LUCK_ROUNDS) };
}

/** A casino round was booked with this net result: one lucky round used, and the extra it pays (0 if none). */
export function luckRound(t: Tokens, net: number): { tokens: Tokens; extra: number } {
	if (t.luckLeft <= 0) return { tokens: t, extra: 0 };
	const extra = Number.isFinite(net) && net > 0 ? Math.min(Math.floor(net), LUCK_EXTRA_CAP) : 0;
	return { tokens: { ...t, luckLeft: t.luckLeft - 1 }, extra };
}

/**
 * Burgers for clearing Abscars Madness levels (2026-11-28, the user: "you get burgers as a reward when you clear
 * the levels, based on how hard the levels are").
 *
 * Paid ONCE per level and medal, worked out from the level records, never booked per play: replaying level 1
 * a hundred times prints nothing. First clear = the level's difficulty pay, every enemy killed (☠) +25 %, no
 * deaths (♥) +25 %. Clears made before this existed count too. In the squad the records travel as a small bit
 * map per level (`MadnessBurgers`), merged with OR, so two devices never pay twice for the same level.
 */
import { ALL_LEVELS, type LevelRecord } from './levels.ts';

/** 1 Easy … 5 Brutal. Picked by hand from enemies (juggernauts, campers), climbing, sludge and spikes. */
export type Difficulty = 1 | 2 | 3 | 4 | 5;

/** Every level's difficulty. A new level needs one here (scripts/madness-rewards.test.js checks). Ids never change. */
export const DIFFICULTY: Record<string, Difficulty> = {
	o1: 1,
	o2: 1,
	o3: 2,
	o4: 3,
	d1: 2,
	d2: 2,
	d3: 3,
	d4: 4,
	w1: 3,
	w2: 3,
	w3: 4,
	w4: 5,
	v1: 2,
	v2: 3,
	v3: 4,
	v4: 4,
	v5: 4,
	v6: 5,
	v7: 5,
	v8: 5,
	f1: 2,
	f2: 3,
	f3: 3,
	f4: 3,
	f5: 4,
	f6: 5,
	p1: 3,
	p2: 4,
	p3: 4,
	p4: 5,
	p5: 4,
	p6: 5,
	b1: 2,
	b2: 3,
	// speedrun levels (2026-12-01): short courses, paid like the easy campaign levels
	sr1: 1,
	sr2: 1,
	sr3: 1,
	sr4: 1,
	sr5: 2,
	sr6: 2,
	sr7: 1,
	sr8: 2,
	sr9: 2,
	sr10: 2,
	sr11: 2,
	sr12: 1,
	sr13: 2,
	sr14: 2,
	sr15: 2,
};

/** Burgers for the first clear, by difficulty. */
export const CLEAR_PAY: Record<Difficulty, number> = { 1: 10_000, 2: 25_000, 3: 50_000, 4: 100_000, 5: 250_000 };
/** Extra share for killing everyone (☠) and for no deaths (♥). */
export const MEDAL_SHARE = 0.25;

export const BIT_CLEAR = 1;
export const BIT_ALL = 2;
export const BIT_CLEAN = 4;

/** level id → bits (clear 1, all 2, clean 4): what the squad gets. */
export type MadnessBurgers = Record<string, number>;

export const difficultyOf = (id: string): Difficulty => DIFFICULTY[id] ?? 1;

/** What one level's medals pay (0 when it isn't cleared). */
export function levelPay(id: string, bits: number): number {
	if (!(bits & BIT_CLEAR)) return 0;
	const base = CLEAR_PAY[difficultyOf(id)];
	const medal = Math.round(base * MEDAL_SHARE);
	return base + (bits & BIT_ALL ? medal : 0) + (bits & BIT_CLEAN ? medal : 0);
}

/** The most a level can pay (cleared, everyone killed, no deaths). */
export const levelMax = (id: string) => levelPay(id, BIT_CLEAR | BIT_ALL | BIT_CLEAN);

export const bitsOf = (r: LevelRecord | undefined): number =>
	r?.clear ? BIT_CLEAR | (r.all ? BIT_ALL : 0) | (r.clean ? BIT_CLEAN : 0) : 0;

/** This device's records → the squad's bit map (only known levels, only cleared ones). */
export function burgersFrom(done: Record<string, LevelRecord> | undefined): MadnessBurgers | undefined {
	const out: MadnessBurgers = {};
	for (const l of ALL_LEVELS) {
		const b = bitsOf(done?.[l.id]);
		if (b) out[l.id] = b;
	}
	return Object.keys(out).length ? out : undefined;
}

/** Burgers all of it pays. Unknown ids (a newer page's level) pay its tier 1 rate until this page knows it. */
export function madnessTotal(m: MadnessBurgers | undefined): number {
	let n = 0;
	for (const [id, bits] of Object.entries(m ?? {})) n += levelPay(id, bits);
	return n;
}

/** Read from the squad doc: ids that look like level ids, bits 1–7 with the clear bit set. */
export function cleanMadness(raw: unknown): MadnessBurgers | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const out: MadnessBurgers = {};
	let n = 0;
	for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
		if (n >= 200 || !/^[a-z0-9]{1,8}$/.test(id)) continue;
		if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 7 || !(v & BIT_CLEAR)) continue;
		out[id] = v;
		n++;
	}
	return n ? out : undefined;
}

/** Two copies (two devices): every medal either has. */
export function mergeMadness(a: MadnessBurgers | undefined, b: MadnessBurgers | undefined): MadnessBurgers | undefined {
	if (!a) return b;
	if (!b) return a;
	const out: MadnessBurgers = { ...a };
	for (const [id, v] of Object.entries(b)) out[id] = (out[id] ?? 0) | v;
	return out;
}

/*
 * Gambling a clear's burgers (2026-11-29, the user: "when the level is done you can choose to gamble your burgers,
 * black / red or the suits, the same as on Book Of Skedd"). The card game itself is Book Of Skedd's (book.ts:
 * drawCard, gamble, guessPays): the right colour doubles, the right suit gives 4 times, a wrong card loses it all.
 * Only the burgers THIS clear just added can be gambled (a replay pays nothing, so it has nothing to gamble), and
 * only in a squad (that's where the burgers live). Each guess is booked at once as a casino game
 * (squad.recordGame), so a loss goes to the house like every other casino loss; the level's medals still pay.
 */
export const GAMBLE_BURGER_STEPS = 5;
/** Whether another guess may be played: something at stake and guesses left. */
export const canGambleBurgers = (amount: number, done: number) => amount > 0 && done < GAMBLE_BURGER_STEPS;

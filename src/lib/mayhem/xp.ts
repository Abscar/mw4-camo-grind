/**
 * Abscars Madness: XP, levels and prestige (2026-12-03, the user: "Lägg in ett XP och Level system" — in the game,
 * a new level gives unlocks + cash, and prestige at the top).
 *
 * Everything you do earns XP: kills, clearing a level (the first clear pays most, medals add), Braddah chapters,
 * Super Snapa Smash wins, drives, the Simulation, the Cave, the run home, gym reps. XP raises your level
 * (1 … MAX_LEVEL); every new level pays a little cash, and some levels unlock a perk for good (more HP, more cash
 * from loot, harder melee, faster XP). At MAX_LEVEL you may prestige: back to level 1 with a star, a big payout
 * and +PRESTIGE_XP faster XP for every star. Unlocked perks are KEPT through a prestige (`peak` = the highest
 * level ever reached), so a prestige never takes anything away.
 *
 * A save made before this existed starts with the XP its history is worth (`seedXp`: kills + cleared levels).
 * Pure: no DOM. MayhemPage keeps it in the Madness save as `camp.xp`.
 */

export const MAX_LEVEL = 50;
export const MAX_PRESTIGE = 10;
/** XP to go from level `lv` to `lv + 1`: 400, 500, 600 … 5 200 (137 200 from 1 to 50) */
export const xpToNext = (lv: number) => 400 + 100 * (lv - 1);
/** XP it takes to reach level `lv` from nothing */
export function xpAt(lv: number): number {
	const n = Math.max(0, Math.min(MAX_LEVEL, Math.floor(lv)) - 1);
	return 400 * n + 50 * n * (n - 1);
}
export const XP_CAP = xpAt(MAX_LEVEL);

/** cash for reaching level `lv` */
export const levelCash = (lv: number) => 200 + 50 * lv;
/** cash for a prestige */
export const PRESTIGE_CASH = 10_000;
/** faster XP per prestige star */
export const PRESTIGE_XP = 0.05;

/** what you get for things (XP before boosts) */
export const XP = {
	kill: 10,
	/** a level cleared: × its difficulty (1 … 5); the first clear pays `first`, a replay `again` */
	first: 150,
	again: 40,
	/** a medal (☠ everyone killed, ♥ no deaths) the first time you get it, × difficulty */
	medal: 75,
	/** Braddah story chapter won: first time / again */
	chapter: 150,
	chapterAgain: 40,
	/** Super Snapa Smash: a win / any other finish */
	knockWin: 120,
	knockPlay: 30,
	/** a drive that reaches its place */
	trip: 100,
	/** the Simulation: per wave survived */
	wave: 15,
	/** the Cave: a run that reaches the end */
	cave: 200,
	/** the run home: made it */
	home: 80,
	/** one gym rep that counted (the daily cap stops these too) */
	rep: 2
} as const;

export type PerkKind = 'hp' | 'cash' | 'melee' | 'xp';
export interface Unlock {
	/** stored nowhere, but never reuse one for something else */
	id: string;
	lv: number;
	kind: PerkKind;
	/** HP for hp, a share (0.05 = 5 %) for the others */
	amount: number;
	name: string;
}

/** the perks a level unlocks for good (in level order) */
export const UNLOCKS: readonly Unlock[] = [
	{ id: 'u-skin1', lv: 3, kind: 'hp', amount: 10, name: 'Thick Skin' },
	{ id: 'u-loot1', lv: 5, kind: 'cash', amount: 0.05, name: 'Sticky Fingers' },
	{ id: 'u-fist1', lv: 8, kind: 'melee', amount: 0.05, name: 'Heavy Hands' },
	{ id: 'u-skin2', lv: 10, kind: 'hp', amount: 10, name: 'Iron Gut' },
	{ id: 'u-loot2', lv: 13, kind: 'cash', amount: 0.05, name: 'Deep Pockets' },
	{ id: 'u-learn1', lv: 16, kind: 'xp', amount: 0.1, name: 'Fast Learner' },
	{ id: 'u-skin3', lv: 20, kind: 'hp', amount: 15, name: 'Hard Case' },
	{ id: 'u-fist2', lv: 25, kind: 'melee', amount: 0.1, name: 'Knuckle Dusters' },
	{ id: 'u-loot3', lv: 30, kind: 'cash', amount: 0.1, name: 'Bounty Hunter' },
	{ id: 'u-skin4', lv: 35, kind: 'hp', amount: 15, name: 'Unbreakable' },
	{ id: 'u-learn2', lv: 40, kind: 'xp', amount: 0.1, name: 'Veteran Mind' },
	{ id: 'u-fist3', lv: 45, kind: 'melee', amount: 0.1, name: 'Sledgehammer' },
	{ id: 'u-loot4', lv: 50, kind: 'cash', amount: 0.1, name: 'Legend’s Cut' }
];

/** rank names by level (every 5 levels, the last one only at the top) */
const RANKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'General'];
export const rankName = (lv: number) => (lv >= MAX_LEVEL ? 'Legend' : RANKS[Math.min(RANKS.length - 1, Math.floor((Math.max(1, lv) - 1) / 5))]);

export interface XpSave {
	/** XP in this prestige (0 … XP_CAP) */
	xp: number;
	/** prestige stars (0 … MAX_PRESTIGE) */
	prestige: number;
	/** the highest level ever reached in any prestige (what keeps the perks) */
	peak: number;
	/** every XP ever earned (for the panel) */
	total: number;
	/** fields a newer page added: kept as they are */
	[more: string]: unknown;
}

export const NO_XP: XpSave = { xp: 0, prestige: 0, peak: 1, total: 0 };

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);

/** read the save (clamped, never dropped); null when there is none yet (then `seedXp` makes one) */
export function cleanXp(raw: unknown): XpSave | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const r = raw as Record<string, unknown>;
	const xp = num(r.xp, XP_CAP);
	const lv = levelOf(xp).lv;
	return { ...r, xp, prestige: num(r.prestige, MAX_PRESTIGE), peak: Math.max(lv, Math.min(MAX_LEVEL, num(r.peak, MAX_LEVEL) || 1)), total: Math.max(num(r.total, 1e12), xp) };
}

/** level, XP into it and XP it needs, from XP in this prestige */
export function levelOf(xp: number): { lv: number; into: number; need: number } {
	let lv = 1;
	while (lv < MAX_LEVEL && xp >= xpAt(lv + 1)) lv++;
	if (lv >= MAX_LEVEL) return { lv: MAX_LEVEL, into: 0, need: 0 };
	return { lv, into: xp - xpAt(lv), need: xpToNext(lv) };
}

export interface XpPerks {
	hp: number;
	cash: number;
	melee: number;
	xp: number;
}
/** the perks unlocked by the highest level ever reached */
export function perksAt(peak: number): XpPerks {
	const p: XpPerks = { hp: 0, cash: 0, melee: 0, xp: 0 };
	for (const u of UNLOCKS) if (u.lv <= peak) p[u.kind] += u.amount;
	return p;
}

/** how much faster XP comes: unlocked perks + prestige stars */
export const xpBoost = (s: XpSave) => 1 + perksAt(s.peak).xp + s.prestige * PRESTIGE_XP;

export interface XpGain {
	state: XpSave;
	/** XP actually added (after boosts; 0 at the top) */
	gained: number;
	/** levels reached by this gain (usually none) */
	ups: number[];
	/** perks unlocked for the first time */
	unlocked: Unlock[];
	/** cash the new levels pay */
	cash: number;
}

/** add XP (before boosts). At MAX_LEVEL nothing more is stored (still counted in `total`): prestige to go on. */
export function addXp(s: XpSave, base: number): XpGain {
	const want = Math.round(Math.max(0, Number.isFinite(base) ? base : 0) * xpBoost(s));
	if (!want) return { state: s, gained: 0, ups: [], unlocked: [], cash: 0 };
	const before = levelOf(s.xp).lv;
	const xp = Math.min(XP_CAP, s.xp + want);
	const after = levelOf(xp).lv;
	const ups: number[] = [];
	for (let l = before + 1; l <= after; l++) ups.push(l);
	const peak = Math.max(s.peak, after);
	const unlocked = UNLOCKS.filter((u) => u.lv > s.peak && u.lv <= peak);
	return {
		state: { ...s, xp, peak, total: Math.min(1e12, s.total + want) },
		gained: xp - s.xp,
		ups,
		unlocked,
		cash: ups.reduce((n, l) => n + levelCash(l), 0)
	};
}

export const canPrestige = (s: XpSave) => s.prestige < MAX_PRESTIGE && levelOf(s.xp).lv >= MAX_LEVEL;

/** back to level 1 with one more star (perks stay); null when not allowed */
export function prestige(s: XpSave): { state: XpSave; cash: number } | null {
	if (!canPrestige(s)) return null;
	return { state: { ...s, xp: 0, prestige: s.prestige + 1 }, cash: PRESTIGE_CASH };
}

/** XP for clearing a level: the first clear / a replay, plus medals got for the first time (× difficulty 1 … 5) */
export function clearXp(difficulty: number, first: boolean, newAll: boolean, newClean: boolean): number {
	const d = Math.max(1, Math.min(5, Math.floor(difficulty) || 1));
	return d * ((first ? XP.first : XP.again) + (newAll ? XP.medal : 0) + (newClean ? XP.medal : 0));
}

/** a save from before XP: what its history is worth (kills + every cleared level and medal), no cash paid for it */
export function seedXp(kills: number, cleared: { difficulty: number; all: boolean; clean: boolean }[]): XpSave {
	let base = Math.max(0, Math.floor(kills) || 0) * XP.kill;
	for (const c of cleared) base += clearXp(c.difficulty, true, c.all, c.clean);
	const xp = Math.min(XP_CAP, base);
	return { xp, prestige: 0, peak: levelOf(xp).lv, total: xp };
}

export const XP_TEXT = {
	lv: (lv: number) => `LV ${lv}`,
	title: 'Level & unlocks',
	open: 'Level & unlocks',
	progress: (into: number, need: number) => `${into.toLocaleString('en-US')} / ${need.toLocaleString('en-US')} XP`,
	top: 'Max level · prestige to keep climbing',
	up: 'LEVEL UP',
	gained: (n: number) => `+${n.toLocaleString('en-US')} XP`,
	levelUp: (lv: number, cash: number) => `LEVEL ${lv}! +$${cash.toLocaleString('en-US')}`,
	unlocked: (name: string) => `Unlocked: ${name}`,
	boost: (pct: number) => `XP boost +${pct} %`,
	stars: (n: number) => `Prestige ${n}`,
	total: (n: number) => `${n.toLocaleString('en-US')} XP earned in all`,
	perks: 'Your perks',
	perk: { hp: (n: number) => `+${n} max HP`, cash: (n: number) => `+${Math.round(n * 100)} % cash from loot`, melee: (n: number) => `+${Math.round(n * 100)} % melee damage`, xp: (n: number) => `+${Math.round(n * 100)} % XP` },
	nextUnlocks: 'Unlocks',
	at: (lv: number) => `LV ${lv}`,
	how: 'XP comes from kills, levels (first clears and medals pay most), Braddah, Super Snapa Smash, drives, the Simulation, the Cave, the run home and the gym. Every level pays cash.',
	prestigeBtn: 'Prestige',
	prestigeWhat: (cash: number, pct: number) => `Back to level 1 with a star, $${cash.toLocaleString('en-US')} and +${pct} % XP for good. Your perks stay.`,
	prestigeSure: 'Sure? Click again to prestige',
	prestigeLocked: (lv: number) => `Prestige opens at level ${lv}`,
	prestigeMax: 'Max prestige reached',
	prestiged: (n: number) => `PRESTIGE ${n}! +$${PRESTIGE_CASH.toLocaleString('en-US')}`,
	close: 'Close'
} as const;

/**
 * The latest weapon balance patch: which guns got a buff or a nerf, shown as a small badge on
 * each weapon and explained in its weapon card. A dated SNAPSHOT (like loadouts.ts): refresh it
 * when a new balance patch lands. Research notes: mw4-kunskap/meta.md ("Patch 2 dec 2026") and
 * mw4-kunskap/uppdateringar-och-leaks.md ("Season 1 Reloaded").
 *
 * Season 1 Reloaded, 2 Dec 2026 (a new dated section in Activision's Season 1 patch notes on
 * callofduty.com, read 2026-12-03): 14 guns. More range or harder hits for five assault rifles, two
 * SMGs and two shotguns, buffs for four Apex attachments (MAR-9 Auto, FiNN Adverse, Type 73 Assault,
 * Rezi 12 Enforcer), a nerf for the Hyeon Auto Apex, and shorter one-hit-kill range for the
 * Mosin-Nagant and Oris 8.6 (Infinity Ward: too many bolt-action kills up close). codmunity's copy
 * (codmunity.gg/patch-notes/mw4/2026-12-02) has the same numbers. The Hyeon Burst counts as a buff:
 * the base gun gains a lot of range, only its Hyeon Auto Apex gets weaker. It replaces the 19 Nov
 * list, which is in git history. Keyed by weapon id (see weapons.ts).
 */

export type BalanceChange = 'buff' | 'nerf';

export interface BalanceEntry {
	change: BalanceChange;
	/** What changed, short and plain. */
	text: string;
}

export const BALANCE_PATCH = {
	name: 'Season 1 Reloaded',
	/** The day the patch went live (YYYY-MM-DD). */
	date: '2026-12-02',
	sources: 'callofduty.com and codmunity'
} as const;

export const BALANCE: Record<string, BalanceEntry> = {
	// Assault rifles
	axion: { change: 'buff', text: 'Max damage range 24.9 → 29.2 m (+17 %) and lower-torso hits 1 → 1.1.' },
	'hyeon-burst': {
		change: 'buff',
		text: 'Max damage range 22.9 → 29.2 m (+28 %) and min damage 22 → 25. Hyeon Auto Apex weaker: max damage 34 → 31, range 33.5 → 30 m, min 30 → 29.'
	},
	'cronen-squall': { change: 'buff', text: 'Max damage 28 → 29, headshot multiplier 1.35 → 1.45 and lower-torso hits 1 → 1.1.' },
	oden: { change: 'buff', text: 'Headshot multiplier 1.4 → 1.48. Nothing else changed.' },
	'patriot-xmr': { change: 'buff', text: 'Headshot multiplier 1.3 → 1.35. Nothing else changed.' },
	// SMGs
	'csg-35': { change: 'buff', text: 'Max damage range 11.2 → 12.7 m, mid range 22.6 → 25.4 m, and leg and foot hits no longer do less (0.95 → 1).' },
	'x-58-nyx': { change: 'buff', text: 'Max damage range 12.5 → 14 m (+12 %).' },
	// Shotguns
	warlord: { change: 'buff', text: 'Its mid damage reaches a little further: 4.1 → 4.3 m and 6.9 → 7.4 m.' },
	'rezi-12': {
		change: 'buff',
		text: 'Mid damage ranges 4.6 → 5.6, 7.1 → 7.6 and 9.1 → 10.4 m, min damage 14 → 15. Rezi 12 Enforcer Apex: mid ranges 5.3 → 6.1 and 7.9 → 8.6 m.'
	},
	// LMGs
	'finn-lmg': { change: 'buff', text: 'FiNN Adverse Apex: max damage 20 → 25, mid 19 → 20, min 16 → 17, and leg and foot hits no longer do less (0.9 → 1).' },
	'type-73': { change: 'buff', text: 'Type 73 Assault Apex: max damage 25 → 33 (+32 %).' },
	// Marksman rifles
	'mar-9': { change: 'buff', text: 'MAR-9 Auto Apex: mid damage 24 → 25.' },
	'mosin-nagant': { change: 'nerf', text: 'Max damage range 43.2 → 40.6 m: fewer one-shot kills at mid range (Infinity Ward said bolt-actions got too many close kills).' },
	'oris-8-6': { change: 'nerf', text: 'Max damage range 22.6 → 21.6 m: a little less one-shot range.' }
};

/**
 * The Simulation room's lab (2026-11-29, the user: "ta alla de här side-grejerna … lägga in där så man kan simulera dem
 * och kanske köra infinite, ändra grejer hur man vill … spara typ speciella inställningar på till exempel Run Home-spelet
 * … trycka på en knapp så blir det ihop det spelet"). Three simulations with knobs: Zombie Waves, the Madness Lab (the
 * holo-deck zombies with the Madness specials on repeat, pick which one) and Run Home (clock, dogs, traps). Settings can
 * be saved as named presets per device and started with one tap. Nothing in the lab pays or keeps records.
 * Fight practice (the user: "ett practice mode när man bara kan stå och slå på en gubbe som inte slår tillbaka"): the
 * Madness Brawl against a dummy that reacts like a real fighter but never attacks or blocks (fight.ts `practice`).
 * Pure; the engine reads `Mayhem.lab`; scripts/madness-simlab.test.js.
 */
import type { SpecialKind } from './engine.ts';
import { HOME_LEVEL } from './homeRun.ts';
import type { Level } from './levels.ts';
import { DUMMY_MODES, type DummyMode } from './fight.ts';

export type LabGame = 'zombies' | 'madness' | 'home' | 'fight';
export const LAB_GAMES: readonly LabGame[] = ['zombies', 'madness', 'home', 'fight'];
/** the practice dummy's body + look (fight.ts SKILL kinds) */
export const DUMMY_FOES = ['random', 'shotty', 'camper', 'sweat', 'jugg'] as const;
export type DummyFoe = (typeof DUMMY_FOES)[number];
export type LabFill = 'normal' | 'fast' | 'instant';
export type LabDogs = 'off' | 'normal' | 'big';

export interface LabSettings {
	/** you can't be hurt */
	god: boolean;
	/** the gun never runs dry */
	ammo: boolean;
	/** game speed on top of the player's own speed setting */
	pace: number;
	/** zombies: the first wave */
	wave: number;
	/** zombies: how many per wave (× the normal count) */
	horde: number;
	/** zombies: how fast they walk (×) */
	zspeed: number;
	/** the Madness special a full bar sets off ('random' = any) */
	special: SpecialKind | 'random';
	/** how fast the Madness bar fills: normal, 3×, or full again the moment it's allowed */
	fill: LabFill;
	/** the rest after a special (s) */
	cool: number;
	/** Run Home: the clock (s), 0 = no clock */
	clock: number;
	dogs: LabDogs;
	traps: boolean;
	/** fight practice: what the dummy does, who it is, health back after each combo, Holk Rage always ready */
	dummy: DummyMode;
	foe: DummyFoe;
	refill: boolean;
	rage: boolean;
}

/** the choices the panel offers (the values a saved preset is clamped to) */
export const LAB_CHOICES = {
	pace: [0.6, 1, 1.3],
	wave: [1, 5, 10, 20, 30],
	horde: [0.5, 1, 2, 3],
	zspeed: [0.6, 1, 1.5, 2],
	cool: [45, 10, 0],
	clock: [45, 75, 120, 0],
	fill: ['normal', 'fast', 'instant'] as LabFill[],
	dogs: ['off', 'normal', 'big'] as LabDogs[],
	dummy: DUMMY_MODES,
	foe: DUMMY_FOES
} as const;

const BASE: LabSettings = { god: false, ammo: false, pace: 1, wave: 1, horde: 1, zspeed: 1, special: 'random', fill: 'normal', cool: 45, clock: 75, dogs: 'normal', traps: true, dummy: 'stand', foe: 'random', refill: true, rage: true };

export function labDefaults(game: LabGame): LabSettings {
	if (game === 'madness') return { ...BASE, god: true, fill: 'instant', cool: 0 };
	return { ...BASE };
}

/** is this the plain game (the Zombie Waves' record only counts then) */
export function isPlain(game: LabGame, s: LabSettings) {
	return JSON.stringify(cleanSettings(game, s, [])) === JSON.stringify(labDefaults(game));
}

const near = (list: readonly number[], v: unknown, d: number) => {
	if (typeof v !== 'number' || !Number.isFinite(v)) return d;
	return list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), list[0]);
};
const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

/** a stored or edited settings object made safe: every field one of the panel's choices, missing ones from the game's defaults */
export function cleanSettings(game: LabGame, raw: unknown, specials: readonly SpecialKind[]): LabSettings {
	const d = labDefaults(game);
	const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const C = LAB_CHOICES;
	return {
		god: typeof r.god === 'boolean' ? r.god : d.god,
		ammo: typeof r.ammo === 'boolean' ? r.ammo : d.ammo,
		pace: near(C.pace, r.pace, d.pace),
		wave: near(C.wave, r.wave, d.wave),
		horde: near(C.horde, r.horde, d.horde),
		zspeed: near(C.zspeed, r.zspeed, d.zspeed),
		// an empty list = keep whatever it says (the engine's list is passed by the page; tests pass their own)
		special: r.special === 'random' || (typeof r.special === 'string' && (!specials.length || specials.includes(r.special as SpecialKind))) ? (r.special as SpecialKind | 'random') : d.special,
		fill: oneOf(C.fill, r.fill, d.fill),
		cool: near(C.cool, r.cool, d.cool),
		clock: near(C.clock, r.clock, d.clock),
		dogs: oneOf(C.dogs, r.dogs, d.dogs),
		traps: typeof r.traps === 'boolean' ? r.traps : d.traps,
		dummy: oneOf(C.dummy, r.dummy, d.dummy),
		foe: oneOf(C.foe, r.foe, d.foe),
		refill: typeof r.refill === 'boolean' ? r.refill : d.refill,
		rage: typeof r.rage === 'boolean' ? r.rage : d.rage
	};
}

/** the clock when there is none: an hour (the HUD says NO CLOCK) */
export const NO_CLOCK = 3600;

/** Run Home built with the lab's settings */
export function labHomeLevel(s: LabSettings): Level {
	const def = HOME_LEVEL.home!;
	return {
		...HOME_LEVEL,
		home: {
			...def,
			limit: s.clock > 0 ? s.clock : NO_CLOCK,
			dogs: s.dogs === 'off' ? [] : def.dogs.map((d) => ({ ...d, big: s.dogs === 'big' ? true : d.big })),
			traps: s.traps ? def.traps : []
		}
	};
}

// ---------- saved presets (per device) ----------
export interface LabPreset {
	id: string;
	game: LabGame;
	name: string;
	s: LabSettings;
}
export const PRESET_KEY = 'mw4-camo-grind:madness-sim-presets';
export const MAX_PRESETS = 30;
export const NAME_MAX = 24;

export function cleanName(v: unknown) {
	return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';
}

/** the stored list made safe (bad entries are skipped one by one, never the whole list) */
export function cleanPresets(raw: unknown, specials: readonly SpecialKind[]): LabPreset[] {
	const list = raw && typeof raw === 'object' && Array.isArray((raw as { list?: unknown }).list) ? (raw as { list: unknown[] }).list : [];
	const out: LabPreset[] = [];
	for (const p of list) {
		if (!p || typeof p !== 'object') continue;
		const o = p as Record<string, unknown>;
		const game = oneOf(LAB_GAMES, o.game, 'zombies');
		const name = cleanName(o.name);
		if (!name || typeof o.id !== 'string' || !o.id) continue;
		if (out.some((x) => x.id === o.id)) continue;
		out.push({ id: o.id.slice(0, 40), game, name, s: cleanSettings(game, o.s, specials) });
		if (out.length >= MAX_PRESETS) break;
	}
	return out;
}

/** add a preset (a name already used for that game is replaced, so "save" twice updates it) */
export function addPreset(list: LabPreset[], game: LabGame, name: string, s: LabSettings, id: string): LabPreset[] {
	const n = cleanName(name);
	if (!n) return list;
	const same = list.find((p) => p.game === game && p.name.toLowerCase() === n.toLowerCase());
	if (same) return list.map((p) => (p === same ? { ...p, name: n, s: { ...s } } : p));
	return [...list, { id, game, name: n, s: { ...s } }].slice(-MAX_PRESETS);
}

export function readPresets(specials: readonly SpecialKind[]): LabPreset[] {
	let raw: string | null = null;
	try {
		raw = localStorage.getItem(PRESET_KEY);
		return raw ? cleanPresets(JSON.parse(raw), specials) : [];
	} catch {
		// unreadable: keep a copy before anything writes over it
		try {
			if (raw) localStorage.setItem(`${PRESET_KEY}:backup`, raw);
		} catch {
			/* blocked */
		}
		return [];
	}
}

export function writePresets(list: LabPreset[]) {
	try {
		localStorage.setItem(PRESET_KEY, JSON.stringify({ v: 1, list }));
	} catch {
		/* full or blocked: the presets just aren't kept */
	}
}

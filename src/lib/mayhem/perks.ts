/**
 * Abscars Madness: secret gun effects (2026-11-29, the user: "ta några av vapnen och ge dem en liten rolig easter
 * egg, typ var 5:e skott skjuter den 5 skott på samma gång", then "Bygg alla 10"). Ten guns each do one funny thing
 * in the player's hands (never in an enemy's). The engine does the work (engine.ts, `#shoot` / the bullet loop);
 * this file holds which gun does what and the numbers, so tests and the page can read them. Pure, no DOM.
 *
 * Weapon ids are the ones in weapons.ts: never change them here without changing them there.
 */

export type PerkId = 'five' | 'bounce' | 'bolt' | 'fire' | 'gold' | 'spin' | 'burger' | 'cannon' | 'fireworks' | 'dice';

/** which gun has which effect */
export const PERK_OF: Readonly<Record<string, PerkId>> = {
	'hyeon-burst': 'five',
	'mojave-357': 'bounce',
	'kg-7-vulcan': 'bolt',
	'50-gs': 'fire',
	'mosin-nagant': 'gold',
	'ppsh-41': 'spin',
	'rezi-12': 'burger',
	'signal-50': 'cannon',
	jokr: 'fireworks',
	oden: 'dice'
};

export const PERK_IDS = Object.values(PERK_OF);

export const perkOf = (weaponId: string | null | undefined): PerkId | null => (weaponId && PERK_OF[weaponId]) || null;

/** Hyeon Burst: every 5th shot is 5 bullets in a fan this wide (radians, edge to edge) */
export const FIVE_EVERY = 5;
export const FIVE_FAN = 0.34;

/** Mojave .357: how many times a bullet bounces off walls, the floor and the ceiling; a kill after a bounce is a trick shot */
export const BOUNCES = 1;

/** KG-7 Vulcan: a headshot calls down lightning that jumps to this many enemies within this distance */
export const BOLT_JUMPS = 2;
export const BOLT_R = 300;
export const BOLT_DMG = 130;

/** .50 GS: seconds an enemy burns, damage per second while burning, how close it sets another one alight */
export const BURN_T = 3.2;
export const BURN_DPS = 16;
export const BURN_SPREAD = 34;

/** PPSh-41: seconds of holding the trigger to full speed, seconds to cool back down; full = this × the fire rate */
export const SPIN_UP = 1.6;
export const SPIN_DOWN = 0.9;
export const SPIN_MAX = 1;
/** how much faster it shoots at a given heat (0 … 1) */
export const spinRate = (rate: number, heat: number) => rate / (1 + SPIN_MAX * Math.max(0, Math.min(1, heat)));

/** Rezi 12: every 7th shot fires burgers instead of buckshot; a burger that lands can be eaten for a little health */
export const BURGER_EVERY = 7;
export const BURGERS = 5;
export const BURGER_DMG = 40;
export const BURGER_HEAL = 8;
/** the chance a burger is left on the floor (after hitting someone / after landing) */
export const BURGER_KEEP = { hit: 0.4, floor: 0.6 } as const;

/** Signal 50: a hit throws the target this hard (a killed one flies and bowls others over) */
export const CANNON_KICK = 1500;

/** JOKR: the rocket bursts after this many seconds into this many small rockets, fanned this wide */
export const FIREWORK_T = 0.32;
export const FIREWORK_N = 6;
export const FIREWORK_FAN = 1.3;
export const FIREWORK_COLOURS = ['#ff4fd8', '#ffe14a', '#4ff0ff', '#7dff5a', '#ff7a3a', '#b38bff'] as const;

/** Oden: a roll of the dice picks one of these for the next shots; a new roll after this many shots */
export const DICE_EVERY = 10;
export const DICE_FACES: readonly PerkId[] = ['five', 'bounce', 'bolt', 'fire', 'burger', 'cannon'];

/** what the game says in its popups (the page has its own words in i18n/mayhem.ts) */
export const PERK_CALL: Readonly<Record<PerkId, string>> = {
	five: 'FIVE AT ONCE',
	bounce: 'TRICK SHOT',
	bolt: 'LIGHTNING',
	fire: 'FIRE ROUNDS',
	gold: 'GOLDEN BULLET',
	spin: 'SPIN UP',
	burger: 'BURGER BLAST',
	cannon: 'CANNON',
	fireworks: 'FIREWORKS',
	dice: 'DICE'
};

/** a jagged lightning line from a to b (flat x, y list), `jag` = how far the kinks wander sideways */
export function zigzag(x0: number, y0: number, x1: number, y1: number, r: () => number, jag = 10): number[] {
	const len = Math.hypot(x1 - x0, y1 - y0);
	const n = Math.max(2, Math.round(len / 18));
	const nx = -(y1 - y0) / (len || 1),
		ny = (x1 - x0) / (len || 1);
	const out = [x0, y0];
	for (let i = 1; i < n; i++) {
		const k = i / n;
		const off = (r() - 0.5) * 2 * jag * Math.sin(k * Math.PI);
		out.push(x0 + (x1 - x0) * k + nx * off, y0 + (y1 - y0) * k + ny * off);
	}
	out.push(x1, y1);
	return out;
}

/** the angles of a fan of `n` bullets around `aim`, `fan` radians from edge to edge */
export function fanAngles(aim: number, n: number, fan: number): number[] {
	if (n <= 1) return [aim];
	return Array.from({ length: n }, (_, i) => aim - fan / 2 + (fan * i) / (n - 1));
}

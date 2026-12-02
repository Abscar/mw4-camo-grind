/**
 * Madness Brawl's fighting styles (2026-12-02, the user: "olika movesets … special attacks om man trycker t.ex. 2 st
 * heavy attacks samtidigt, längre combos, final punch finisher"). Our own four styles in the genre, nothing taken from
 * a real fighting game.
 *
 * A style decides: which move each of the four buttons starts, what follows what (`next`, the strings), the three
 * specials on two buttons at once (LP+HP, LK+HK, HP+HK) and the finisher (a short key combination pressed right after
 * the knockout blow, fight.ts `finStep`). The moves every style shares (jab, kick, uppercut, the lows, the throw …)
 * live in fight.ts `MOVES`; the ones below are added to it.
 *
 * Style ids are STORED (the brawl settings): never rename or reuse one.
 */
import type { FBtn, Move } from './fight.ts';

export type StyleId = 'street' | 'boxer' | 'kicker' | 'bruiser';
export const STYLE_IDS: readonly StyleId[] = ['street', 'boxer', 'kicker', 'bruiser'];
/** the brawl setting: your operator's own style, or one you picked */
export type StylePick = 'auto' | StyleId;
export const STYLE_PICKS: readonly StylePick[] = ['auto', ...STYLE_IDS];

/** two buttons at once: ph = both punches, kx = both kicks, hx = both heavies */
export type Chord = 'ph' | 'kx' | 'hx';
export const CHORDS: readonly Chord[] = ['ph', 'kx', 'hx'];
export const CHORD_KEYS: Record<Chord, string> = { ph: 'P+H', kx: 'K+X', hx: 'H+X' };
/** F towards them · B away · U up · D down · P H K X the four buttons */
export type Tok = 'F' | 'B' | 'U' | 'D' | 'P' | 'H' | 'K' | 'X';
export const TOKS: readonly Tok[] = ['F', 'B', 'U', 'D', 'P', 'H', 'K', 'X'];

export interface GuideRow {
	/** keys as tokens: '+' = together, a space = one after the other */
	k: string;
	t: string;
	n: string;
}

export interface Style {
	id: StyleId;
	name: string;
	blurb: string;
	/** how fast they walk and how hard they hit, next to the others */
	speed: number;
	dmg: number;
	neutral: Record<FBtn, string>;
	low: Record<FBtn, string>;
	/** this style's own strings (a move not listed here keeps its `next` from MOVES) */
	next: Record<string, Partial<Record<FBtn, string>>>;
	chords: Record<Chord, string>;
	finisher: { keys: Tok[]; move: string };
	/** the combos tab of the guide; the enemy fights with them too. Every one must land in full on a standing dummy (tested) */
	combos: GuideRow[];
}

const LOW: Record<FBtn, string> = { p: 'lowjab', h: 'upper', k: 'lowkick', x: 'sweep' };

export const STYLE_MOVES: Record<string, Move> = {
	// ---- street
	st_rush1: { name: 'Holk Rush', level: 'mid', start: 10, active: 3, recover: 16, dmg: 6, reach: 54, hitstun: 20, blockstun: 12, push: 1, step: 3, then: 'st_rush2', special: true, pose: 'jab' },
	st_rush2: { name: 'Holk Rush', level: 'mid', start: 5, active: 3, recover: 14, dmg: 6, reach: 52, hitstun: 20, blockstun: 12, push: 1, step: 1.6, then: 'st_rush3', pose: 'cross' },
	st_rush3: { name: 'Holk Rush', level: 'mid', start: 8, active: 4, recover: 24, dmg: 12, reach: 58, hitstun: 26, blockstun: 16, push: 6, down: true, step: 1.2, pose: 'heavy' },
	st_flip: { name: 'Flip Kick', level: 'mid', start: 13, active: 4, recover: 14, dmg: 15, reach: 54, hitstun: 30, blockstun: 12, push: 1, launch: 9, special: true, pose: 'flipkick' },
	st_double: { name: 'Double Barrel', level: 'mid', start: 19, active: 4, recover: 30, dmg: 26, reach: 60, hitstun: 34, blockstun: 22, push: 8, down: true, step: 1.8, special: true, pose: 'double' },
	// ---- boxer
	bx_jab3: { name: 'Jab', level: 'high', start: 6, active: 3, recover: 11, dmg: 6, reach: 46, hitstun: 17, blockstun: 11, push: 1.2, step: 1, pose: 'jab' },
	bx_hook: { name: 'Hook', level: 'mid', start: 11, active: 3, recover: 17, dmg: 14, reach: 50, hitstun: 23, blockstun: 14, push: 2.5, step: 1.4, pose: 'hook' },
	bx_body: { name: 'Body shot', level: 'mid', start: 9, active: 3, recover: 14, dmg: 10, reach: 48, hitstun: 21, blockstun: 12, push: 1.6, step: 1.2, pose: 'body' },
	bx_over: { name: 'Overhand', level: 'mid', start: 16, active: 4, recover: 24, dmg: 20, reach: 56, hitstun: 30, blockstun: 18, push: 5, down: true, step: 1.6, pose: 'heavy' },
	bx_mg1: { name: 'Machine Gun', level: 'mid', start: 8, active: 2, recover: 12, dmg: 4, reach: 52, hitstun: 16, blockstun: 10, push: 0.6, step: 2.6, then: 'bx_mg2', special: true, pose: 'jab' },
	bx_mg2: { name: 'Machine Gun', level: 'mid', start: 4, active: 2, recover: 12, dmg: 4, reach: 50, hitstun: 16, blockstun: 10, push: 0.6, step: 1.4, then: 'bx_mg3', pose: 'cross' },
	bx_mg3: { name: 'Machine Gun', level: 'mid', start: 4, active: 2, recover: 12, dmg: 4, reach: 50, hitstun: 16, blockstun: 10, push: 0.6, step: 1.4, then: 'bx_mg4', pose: 'jab' },
	bx_mg4: { name: 'Machine Gun', level: 'mid', start: 4, active: 2, recover: 12, dmg: 4, reach: 50, hitstun: 16, blockstun: 10, push: 0.6, step: 1.4, then: 'bx_mg5', pose: 'cross' },
	bx_mg5: { name: 'Machine Gun', level: 'mid', start: 6, active: 3, recover: 22, dmg: 9, reach: 54, hitstun: 24, blockstun: 14, push: 5, step: 1.4, pose: 'hook' },
	bx_liver: { name: 'Liver Shot', level: 'mid', start: 14, active: 3, recover: 16, dmg: 13, reach: 48, hitstun: 40, blockstun: 14, push: 0.6, step: 1.6, special: true, pose: 'body' },
	bx_train: { name: 'Night Train', level: 'mid', start: 17, active: 5, recover: 30, dmg: 25, reach: 60, hitstun: 34, blockstun: 22, push: 7, down: true, armor: true, step: 3, special: true, pose: 'heavy' },
	// ---- kicker
	kb_elbow: { name: 'Elbow', level: 'mid', start: 10, active: 3, recover: 15, dmg: 12, reach: 42, hitstun: 21, blockstun: 13, push: 2, step: 1.4, pose: 'elbow' },
	kb_kick2: { name: 'Body kick', level: 'mid', start: 9, active: 3, recover: 15, dmg: 9, reach: 60, hitstun: 20, blockstun: 12, push: 2, step: 1, pose: 'knee' },
	kb_spin2: { name: 'Second heel', level: 'high', start: 14, active: 4, recover: 24, dmg: 14, reach: 70, hitstun: 26, blockstun: 16, push: 4.5, down: true, step: 1, pose: 'spin' },
	kb_heli1: { name: 'Helicopter', level: 'mid', start: 12, active: 3, recover: 14, dmg: 7, reach: 64, hitstun: 20, blockstun: 12, push: 0.8, step: 1.5, then: 'kb_heli2', special: true, pose: 'round' },
	kb_heli2: { name: 'Helicopter', level: 'mid', start: 7, active: 3, recover: 14, dmg: 7, reach: 64, hitstun: 20, blockstun: 12, push: 0.8, step: 1.2, then: 'kb_heli3', pose: 'spin' },
	kb_heli3: { name: 'Helicopter', level: 'mid', start: 8, active: 4, recover: 26, dmg: 11, reach: 66, hitstun: 26, blockstun: 16, push: 5, down: true, step: 1.2, pose: 'round' },
	kb_knee: { name: 'Flying Knee', level: 'mid', start: 12, active: 5, recover: 12, dmg: 15, reach: 50, hitstun: 30, blockstun: 14, push: 1, launch: 8.2, step: 3.4, special: true, pose: 'knee' },
	kb_guill: { name: 'Guillotine', level: 'mid', start: 20, active: 4, recover: 30, dmg: 27, reach: 64, hitstun: 34, blockstun: 22, push: 4, down: true, step: 1.2, special: true, pose: 'axe' },
	// ---- bruiser
	wr_chop: { name: 'Chop', level: 'high', start: 8, active: 3, recover: 12, dmg: 8, reach: 46, hitstun: 18, blockstun: 11, push: 1.4, step: 0.8, pose: 'chop' },
	wr_chop2: { name: 'Chop', level: 'high', start: 8, active: 3, recover: 12, dmg: 9, reach: 46, hitstun: 19, blockstun: 11, push: 1.4, step: 1, pose: 'chop' },
	wr_club: { name: 'Club', level: 'mid', start: 12, active: 3, recover: 18, dmg: 15, reach: 50, hitstun: 24, blockstun: 15, push: 3, step: 1.4, pose: 'heavy' },
	wr_boot: { name: 'Big boot', level: 'mid', start: 16, active: 4, recover: 24, dmg: 19, reach: 66, hitstun: 30, blockstun: 18, push: 7, down: true, step: 1, pose: 'boot' },
	wr_charge: { name: 'Shoulder Charge', level: 'mid', start: 13, active: 6, recover: 24, dmg: 17, reach: 46, hitstun: 30, blockstun: 18, push: 7, down: true, armor: true, step: 4, special: true, pose: 'charge' },
	wr_drop: { name: 'Dropkick', level: 'mid', start: 15, active: 5, recover: 34, dmg: 21, reach: 78, hitstun: 30, blockstun: 16, push: 7, down: true, step: 2.4, special: true, pose: 'dropkick' },
	wr_slam: { name: 'Powerslam', level: 'throw', start: 11, active: 3, recover: 30, dmg: 30, reach: 34, hitstun: 0, blockstun: 0, push: 0, down: true, step: 1.5, special: true, pose: 'throw' },
	// ---- the finishers: only ever started by fight.ts after the knockout blow (`fin`)
	fin_street: { name: 'Last Call', level: 'mid', start: 22, active: 4, recover: 40, dmg: 0, reach: 70, hitstun: 0, blockstun: 0, push: 0, fin: true, pose: 'double' },
	fin_boxer: { name: 'Lights Out', level: 'mid', start: 22, active: 4, recover: 40, dmg: 0, reach: 70, hitstun: 0, blockstun: 0, push: 0, fin: true, pose: 'upper' },
	fin_kicker: { name: 'Curtain Call', level: 'mid', start: 22, active: 4, recover: 40, dmg: 0, reach: 70, hitstun: 0, blockstun: 0, push: 0, fin: true, pose: 'round' },
	fin_bruiser: { name: 'Bell Ringer', level: 'mid', start: 22, active: 4, recover: 40, dmg: 0, reach: 70, hitstun: 0, blockstun: 0, push: 0, fin: true, pose: 'rage' }
};

export const STYLES: Record<StyleId, Style> = {
	street: {
		id: 'street',
		name: 'Street',
		blurb: 'A bit of everything: fists and feet, easy to pick up',
		speed: 1,
		dmg: 1,
		neutral: { p: 'jab', h: 'heavy', k: 'kick', x: 'spin' },
		low: LOW,
		next: {},
		chords: { ph: 'st_rush1', kx: 'st_flip', hx: 'st_double' },
		finisher: { keys: ['D', 'F', 'H'], move: 'fin_street' },
		combos: [
			{ k: 'P P H', t: 'Jab, jab, cross', n: 'The bread and butter: 3 hits' },
			{ k: 'P P H X', t: 'One-two-three, heel kick', n: '4 hits, ends with a knockdown' },
			{ k: 'P P K K', t: 'Jabs, snap kick, roundhouse', n: '4 hits, knocks them down' },
			{ k: 'K K X', t: 'Kick, roundhouse, axe kick', n: 'The axe catches them as they fall' },
			{ k: 'H X X', t: 'Haymaker, heel kick, axe kick', n: 'Three heavies: huge if they all land' },
			{ k: 'P P H H P P K', t: 'The long one', n: 'The fourth hit is an uppercut: keep hitting them in the air. 7 hits' },
			{ k: 'K+X P P K', t: 'Flip Kick juggle', n: 'The special launches them: jab them on the way down' }
		]
	},
	boxer: {
		id: 'boxer',
		name: 'Boxer',
		blurb: 'Fast hands and long punch combos, hardly any kicks',
		speed: 1.08,
		dmg: 0.95,
		neutral: { p: 'jab', h: 'bx_hook', k: 'bx_body', x: 'bx_over' },
		low: LOW,
		next: {
			jab: { p: 'jab2', h: 'bx_hook', k: 'bx_body' },
			jab2: { p: 'bx_jab3', h: 'bx_hook', k: 'bx_body' },
			bx_jab3: { p: 'bx_body', h: 'bx_hook', k: 'bx_body' },
			bx_body: { h: 'bx_hook', x: 'bx_over' },
			bx_hook: { h: 'upper', x: 'bx_over' }
		},
		chords: { ph: 'bx_mg1', kx: 'bx_liver', hx: 'bx_train' },
		finisher: { keys: ['B', 'F', 'H'], move: 'fin_boxer' },
		combos: [
			{ k: 'P P P H', t: 'Three jabs and a hook', n: 'Quick and safe: 4 hits' },
			{ k: 'P P P K H X', t: 'The full round', n: 'Jabs, body shot, hook, overhand: 6 hits and a knockdown' },
			{ k: 'P P P K H H', t: 'Jabs, body, hook, uppercut', n: '6 hits and they’re in the air: keep punching' },
			{ k: 'K H X', t: 'Body, hook, overhand', n: 'Short and heavy' },
			{ k: 'H H P P H', t: 'Hook, uppercut, juggle', n: 'Launch them and box them out of the air' },
			{ k: 'K+X P P P K H X', t: 'Liver Shot opener', n: 'The special stuns them long enough for the full round. 7 hits' }
		]
	},
	kicker: {
		id: 'kicker',
		name: 'Kicker',
		blurb: 'Long legs: keeps them at a distance and spins a lot',
		speed: 1.04,
		dmg: 1,
		neutral: { p: 'jab', h: 'kb_elbow', k: 'kick', x: 'spin' },
		low: LOW,
		next: {
			jab: { p: 'jab2', h: 'kb_elbow', k: 'jabKick' },
			jab2: { p: 'kb_elbow', h: 'kb_elbow', k: 'jabKick' },
			kb_elbow: { k: 'jabKick', x: 'spin' },
			kick: { k: 'kb_kick2', x: 'axe' },
			kb_kick2: { k: 'round', x: 'spin' },
			spin: { x: 'kb_spin2' }
		},
		chords: { ph: 'kb_knee', kx: 'kb_heli1', hx: 'kb_guill' },
		finisher: { keys: ['D', 'D', 'X'], move: 'fin_kicker' },
		combos: [
			{ k: 'K K K X', t: 'Kick, body kick, roundhouse, axe', n: 'All legs: 4 hits' },
			{ k: 'K K X X', t: 'Two kicks, two heels', n: 'Both spins knock them about' },
			{ k: 'P P H K K X', t: 'Hands into feet', n: 'Jabs, elbow, snap kick, roundhouse, axe: 6 hits' },
			{ k: 'H X X', t: 'Elbow, heel, second heel', n: 'Up close into two spins' },
			{ k: 'P K X X', t: 'Jab, snap kick, double heel', n: '4 hits from a jab' },
			{ k: 'P+H P P K K', t: 'Flying Knee juggle', n: 'The special launches them: 5 hits' }
		]
	},
	bruiser: {
		id: 'bruiser',
		name: 'Bruiser',
		blurb: 'Slow and heavy: chops, clubs, a big boot and a slam',
		speed: 0.92,
		dmg: 1.1,
		neutral: { p: 'wr_chop', h: 'heavy', k: 'kick', x: 'wr_boot' },
		low: LOW,
		next: {
			wr_chop: { p: 'wr_chop2', h: 'wr_club', k: 'jabKick' },
			wr_chop2: { p: 'wr_club', h: 'wr_club', k: 'jabKick' },
			wr_club: { h: 'upper', x: 'wr_boot' },
			heavy: { h: 'wr_club', x: 'wr_boot' },
			kick: { k: 'round', x: 'axe' },
			jabKick: { x: 'wr_boot' }
		},
		chords: { ph: 'wr_charge', kx: 'wr_drop', hx: 'wr_slam' },
		finisher: { keys: ['D', 'U', 'H'], move: 'fin_bruiser' },
		combos: [
			{ k: 'P P H X', t: 'Chop, chop, club, big boot', n: '4 hits and they fly' },
			{ k: 'H H X', t: 'Haymaker, club, big boot', n: 'Three heavies in a row' },
			{ k: 'P K X', t: 'Chop, snap kick, big boot', n: 'Quick way to the boot' },
			{ k: 'H H H P P H', t: 'Haymaker, club, uppercut, juggle', n: 'Launch them, then chop them out of the air. 6 hits' },
			{ k: 'P P H H P P H', t: 'The long one', n: 'Chops into the uppercut and more chops: 7 hits' }
		]
	}
};

/** each squad member's own style (the brawl setting "Auto"); anyone not listed fights Street */
const OP_STYLE: Record<string, StyleId> = {
	abscar: 'street',
	phillestar: 'boxer',
	lars: 'bruiser',
	jeeven: 'kicker',
	ingman: 'bruiser',
	aw: 'boxer',
	joker: 'street',
	meili: 'kicker'
};
export function opStyle(op: string): StyleId {
	return OP_STYLE[op] ?? 'street';
}
export function pickStyle(pick: StylePick | undefined, op: string): StyleId {
	return pick && pick !== 'auto' && STYLES[pick] ? pick : opStyle(op);
}

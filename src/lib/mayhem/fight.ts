/**
 * Madness Brawl (2026-11-29, the user: "om man får slut på skott och slänger vapnet och går fram till någon så inleds en
 * 'tekken' fighting game style fight … best of 1 med olika kombos, blocks, hela köret"). Our own little 3D-fighter-style
 * duel in side view, nothing taken from any real fighting game: one round, a 60 second clock, two health bars.
 *
 * Pure and frame based (60 steps a second, `fightStep`), so the tests can play whole fights. The page
 * (MadnessFight.svelte) draws it and feeds the keys; the enemy is played by `FightAi`.
 *
 * Rules, like the genre:
 *  - four attack buttons like the genre (2026-11-29, the user: "heavy spark, light spark, light slag, heavy slag … kolla
 *    hur street fighter/tekken är uppbyggt"): P light punch, H heavy punch, K light kick, X heavy kick. Lights start
 *    fast, hurt little and chain on; heavies start slow, hurt a lot, push back or knock down (Street Fighter's
 *    light / heavy normals); four limbs on U I / J K like Tekken's 1 2 / 3 4
 *  - strings: a button pressed during a move follows up if that move lists it (`next`): LP LP HP, LP LP LK, LK LK,
 *    LK HK, HP HK …
 *  - ▼ + LP low jab, ▼ + LK low kick, ▼ + HP uppercut (launches: juggle them), ▼ + HK sweep (low, knocks down)
 *  - LP + LK together = throw (beats blocking, ducked by crouching; press a punch as it grabs you to break it, like
 *    Tekken); HP + HK = Holk Rage once you're under 30 % (once)
 *  - hold back = block high + mid; back + down = block low (mids hit a crouching guard); highs whiff over a crouch
 *  - tap ▶▶ to dash in, ◀◀ to back-dash; ▲ jumps (with a direction: a jump in), P / K in the air = jump kick
 *  - hitting someone in their own start-up = COUNTER (more damage); combos scale down hit by hit
 */

import { CHORDS, STYLES, STYLE_MOVES, type Chord, type StyleId, type Tok } from './fightStyles.ts';

export const FPS = 60;
/** the arena in fight units (the page scales it to the screen); walls at both ends */
export const STAGE_W = 640;
export const STAGE_H = 360;
export const WALL = 46;
export const FLOOR_Y = 312;
export const ROUND_SECS = 60;
export const INTRO_F = 110;
export const KO_F = 170;
/** bodies can't overlap closer than this */
const BODY = 30;
const WALK_F = 2.3;
const WALK_B = 1.8;
const DASH_V = 7.5;
const JUMP_V = 10.4;
const GRAV = 0.56;
const DOWN_F = 46;
const GETUP_F = 16;
/** a press waits this many frames for a second button (P + K, P + H) */
const CHORD_F = 3;
const TAP_F = 12;
export const RAGE_AT = 0.3;
/** the finisher (2026-12-02, the user: "final punch finisher"): frames after the knockout blow in which the winner can
 *  enter their style's key combination; done in time = they run in for one last big blow */
export const FIN_WINDOW = 110;
/**
 * The taunt (2026-11-30, the user: "håller inne T så tar min gubbe snabbt fram en holk och tar ett bloss … en halv
 * sekund / en sekund"): TAUNT_F frames for a tap, held T stretches the drag up to TAUNT_MAX. You can't block or act
 * meanwhile and a hit on you counts as a counter. Finished without being hit: the next hit within SWAG_F does +20 %.
 */
export const TAUNT_F = 36;
export const TAUNT_MAX = 66;
/** the part of the taunt at the end where the hand comes down and the smoke goes out */
export const TAUNT_OUT = 12;
export const SWAG_F = 180;
export const SWAG_DMG = 1.2;

/** p light punch · h heavy punch · k light kick · x heavy kick */
export type FBtn = 'p' | 'h' | 'k' | 'x';
export const BTNS: FBtn[] = ['p', 'h', 'k', 'x'];
export interface FIn {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	p: boolean;
	k: boolean;
	h: boolean;
	x: boolean;
	/** the taunt key (T): pull out a holk and take a drag; held = a longer drag */
	t?: boolean;
}
export const NO_FIN: FIn = { left: false, right: false, up: false, down: false, p: false, k: false, h: false, x: false };

export type Level = 'high' | 'mid' | 'low' | 'throw';
export type PoseKey = 'jab' | 'jab2' | 'cross' | 'kick' | 'round' | 'axe' | 'heavy' | 'upper' | 'sweep' | 'lowjab' | 'lowkick' | 'spin' | 'throw' | 'jumpkick' | 'jumpheavy' | 'rage' | 'knee' | 'hook' | 'body' | 'elbow' | 'chop' | 'boot' | 'charge' | 'dropkick' | 'flipkick' | 'double';

export interface Move {
	name: string;
	level: Level;
	start: number;
	active: number;
	recover: number;
	dmg: number;
	/** how far in front of the body it reaches */
	reach: number;
	hitstun: number;
	blockstun: number;
	/** push on hit / block, px a frame */
	push: number;
	/** launches into the air (up speed) */
	launch?: number;
	/** knocks down */
	down?: boolean;
	/** takes hits during start-up without flinching */
	armor?: boolean;
	/** steps forward during start-up, px a frame */
	step?: number;
	next?: Partial<Record<FBtn, string>>;
	/** a multi-hit move: this one goes straight on into the next when it touched them (hit or blocked) */
	then?: string;
	/** a special (two buttons at once): its name is called out */
	special?: boolean;
	/** a finisher: only started after the knockout blow */
	fin?: boolean;
	pose: PoseKey;
}

export const MOVES: Record<string, Move> = {
	// light punch: the fastest thing you have, chains on
	jab: { name: 'Jab', level: 'high', start: 6, active: 3, recover: 10, dmg: 6, reach: 44, hitstun: 16, blockstun: 10, push: 1.4, next: { p: 'jab2', h: 'cross', k: 'jabKick' }, pose: 'jab' },
	jab2: { name: 'Jab', level: 'high', start: 7, active: 3, recover: 11, dmg: 7, reach: 44, hitstun: 17, blockstun: 11, push: 1.6, next: { p: 'cross', h: 'cross', k: 'jabKick' }, pose: 'jab2' },
	cross: { name: 'Cross', level: 'mid', start: 10, active: 3, recover: 18, dmg: 12, reach: 52, hitstun: 22, blockstun: 14, push: 4.5, step: 1.2, next: { x: 'spin', h: 'upper' }, pose: 'cross' },
	jabKick: { name: 'Snap kick', level: 'mid', start: 10, active: 4, recover: 16, dmg: 12, reach: 58, hitstun: 22, blockstun: 13, push: 3.6, step: 1, next: { k: 'round', x: 'spin' }, pose: 'knee' },
	// light kick: a quick mid with reach
	kick: { name: 'Front kick', level: 'mid', start: 8, active: 3, recover: 14, dmg: 9, reach: 60, hitstun: 19, blockstun: 12, push: 2.6, next: { k: 'round', x: 'axe' }, pose: 'kick' },
	round: { name: 'Roundhouse', level: 'high', start: 13, active: 4, recover: 20, dmg: 15, reach: 64, hitstun: 26, blockstun: 16, push: 4, down: true, next: { x: 'axe' }, pose: 'round' },
	axe: { name: 'Axe kick', level: 'mid', start: 15, active: 4, recover: 22, dmg: 18, reach: 60, hitstun: 28, blockstun: 16, push: 3, down: true, step: 1, pose: 'axe' },
	// heavy punch: slow, hurts, pushes them away
	heavy: { name: 'Haymaker', level: 'mid', start: 16, active: 4, recover: 23, dmg: 19, reach: 56, hitstun: 30, blockstun: 18, push: 6, step: 1.6, next: { x: 'spin', h: 'upper' }, pose: 'heavy' },
	// heavy kick: a high spinning heel kick that knocks down (duck it and punish)
	spin: { name: 'Spinning heel kick', level: 'high', start: 15, active: 4, recover: 22, dmg: 17, reach: 68, hitstun: 28, blockstun: 16, push: 4.5, down: true, next: { x: 'axe' }, pose: 'spin' },
	upper: { name: 'Uppercut', level: 'mid', start: 13, active: 3, recover: 10, dmg: 14, reach: 46, hitstun: 30, blockstun: 16, push: 1, launch: 8.4, pose: 'upper' },
	sweep: { name: 'Sweep', level: 'low', start: 13, active: 4, recover: 22, dmg: 11, reach: 64, hitstun: 24, blockstun: 12, push: 2, down: true, pose: 'sweep' },
	lowjab: { name: 'Low jab', level: 'low', start: 7, active: 2, recover: 12, dmg: 5, reach: 46, hitstun: 14, blockstun: 9, push: 1.2, pose: 'lowjab' },
	lowkick: { name: 'Low kick', level: 'low', start: 9, active: 3, recover: 14, dmg: 7, reach: 60, hitstun: 16, blockstun: 10, push: 1.6, pose: 'lowkick' },
	throw: { name: 'Throw', level: 'throw', start: 8, active: 3, recover: 26, dmg: 22, reach: 30, hitstun: 0, blockstun: 0, push: 0, down: true, pose: 'throw' },
	jumpkick: { name: 'Jump kick', level: 'mid', start: 5, active: 10, recover: 6, dmg: 11, reach: 56, hitstun: 22, blockstun: 12, push: 3, pose: 'jumpkick' },
	jumpheavy: { name: 'Flying kick', level: 'mid', start: 8, active: 8, recover: 8, dmg: 16, reach: 60, hitstun: 26, blockstun: 14, push: 4.5, pose: 'jumpheavy' },
	rage: { name: 'Holk Rage', level: 'mid', start: 14, active: 5, recover: 30, dmg: 32, reach: 66, hitstun: 40, blockstun: 24, push: 7, launch: 9, armor: true, step: 2.6, pose: 'rage' },
	...STYLE_MOVES
};

export type FState = 'idle' | 'walk' | 'crouch' | 'jump' | 'attack' | 'block' | 'hit' | 'air' | 'down' | 'getup' | 'ko' | 'dash' | 'taunt';

export interface FFighter {
	x: number;
	/** height above the floor */
	y: number;
	vx: number;
	vy: number;
	facing: 1 | -1;
	hp: number;
	maxHp: number;
	/** the red trail behind the health bar */
	trail: number;
	state: FState;
	t: number;
	move: string | null;
	queued: string | null;
	hitDone: boolean;
	/** frames left of hit / block stun */
	stun: number;
	low: boolean;
	/** holding back (blocks while free to act; walking back counts) */
	guard: boolean;
	/** hits in the combo they're taking + its damage */
	combo: number;
	comboDmg: number;
	rage: boolean;
	rageUsed: boolean;
	/** a press waiting for a chord, with the stick as it was when pressed */
	pend: { b: FBtn; t: number; i: FIn } | null;
	prev: FIn;
	tapF: number;
	tapB: number;
	dmgMult: number;
	speed: number;
	/** how big (sizeMods: 1 = normal; drawn this much bigger, reaches a little further) */
	size: number;
	/** heavy moves take hits without flinching (the juggernaut) */
	heavyArmor: boolean;
	walk: number;
	flash: number;
	/** counts moves started (the AI decides once per move) */
	serial: number;
	/** frames left in which a throw on you gets broken (a punch was just pressed) */
	brk: number;
	/** already taken this knockdown's one ground hit (cleared when they get up) */
	otg?: boolean;
	/** taunting: the frame the taunt ends on (grows while T is held) */
	tauntEnd?: number;
	/** frames left of the taunt's bonus (+20 % on the next hit) */
	swag?: number;
	/** the fighting style (fightStyles.ts): buttons, strings, specials, finisher */
	style: StyleId;
	/** frames since back was pressed (-1 = not held): a block within PERFECT_BLOCK_F of the press is perfect */
	backT?: number;
	/** this move touched them (hit or blocked): a multi-hit move goes on */
	connected?: boolean;
}

export interface Spark {
	x: number;
	y: number;
	t: number;
	kind: 'hit' | 'heavy' | 'block' | 'counter';
}

export type FEvent =
	| { t: 'hit'; by: 0 | 1; heavy: boolean; counter: boolean; combo: number }
	| { t: 'block'; by: 0 | 1 }
	/** a perfect block (back pressed just before the blow) or a perfect link (the follow-up pressed as the hit lands) */
	| { t: 'perfect'; by: 0 | 1; kind: 'block' | 'link' }
	| { t: 'whiff'; by: 0 | 1 }
	| { t: 'throw'; by: 0 | 1 }
	| { t: 'rage'; by: 0 | 1 }
	| { t: 'taunt'; by: 0 | 1 }
	| { t: 'special'; by: 0 | 1 }
	| { t: 'finisher'; by: 0 | 1 }
	| { t: 'finhit'; by: 0 | 1 }
	| { t: 'land'; heavy: boolean }
	| { t: 'bell' }
	| { t: 'fight' }
	| { t: 'ko' }
	| { t: 'time' };

export interface Callout {
	text: string;
	side: 0 | 1 | -1;
	t: number;
	tone: 'combo' | 'counter' | 'rage' | 'info' | 'perfect';
	/** a second, smaller line (a combo's damage) */
	sub?: string;
}

export type Phase = 'intro' | 'fight' | 'ko' | 'over';

export interface FightState {
	frame: number;
	f: [FFighter, FFighter];
	phase: Phase;
	phaseT: number;
	/** frames left on the clock */
	timer: number;
	/** 0 = you won, 1 = they won */
	winner: 0 | 1 | null;
	timeUp: boolean;
	perfect: boolean;
	/** frames of slow motion left (KO) and how much the camera shakes */
	slow: number;
	shake: number;
	/** a short freeze on a hit (hit-stop) */
	stop: number;
	sparks: Spark[];
	callouts: Callout[];
	events: FEvent[];
	stats: { hits: number; best: number; blocked: number };
	/** practice mode (the Simulation room): a dummy that never fights back, endless clock */
	practice?: Practice | null;
	/** the finisher after a knockout: the window, how far into the key combination the winner is, and once it's on */
	fin?: Finish | null;
	/** who landed a finisher (null = nobody) */
	finisher?: 0 | 1 | null;
}

export interface Finish {
	/** frames since the knockout blow */
	t: number;
	/** keys of the combination entered so far */
	prog: number;
	prev: Partial<Record<Tok, boolean>> | null;
	/** the finisher is on: who does it, and whether they're still running in */
	by: 0 | 1 | null;
	run: boolean;
}

/**
 * what the practice opponent does: stands, crouches or hops (a dummy: never attacks or blocks), or fights back for real
 * at a difficulty (2026-12-02, the user: "practice ska kunna ha en riktig motståndare med olika difficulties"): the same
 * FightAi as the level fights, with withDiff(foe, diff)
 */
export type DummyMode = 'stand' | 'crouch' | 'jump' | BrawlDiff;
export const DUMMY_MODES: readonly DummyMode[] = ['stand', 'crouch', 'jump', 'easy', 'normal', 'hard', 'brutal'];
/** the practice difficulty when the opponent fights back, else null (a dummy) */
export function practiceDiff(m: DummyMode | undefined): BrawlDiff | null {
	return m === 'easy' || m === 'normal' || m === 'hard' || m === 'brutal' ? m : null;
}
/** a real practice opponent is on (it hits back) */
function sparring(st: FightState): boolean {
	return !!st.practice && practiceDiff(st.practice.dummy) !== null;
}
/** practice with refill: nobody on the receiving end can be knocked out (the dummy; you too against a real opponent) */
function noKo(st: FightState, attacker: number): boolean {
	return !!st.practice?.refill && (attacker === 0 || sparring(st));
}
export interface Practice {
	dummy: DummyMode;
	/** the dummy's health comes back after each combo (and it can't be knocked out) */
	refill: boolean;
	/** your Holk Rage is always ready */
	rage: boolean;
	lastHits: number;
	lastDmg: number;
	bestHits: number;
	bestDmg: number;
	/** frames the dummy has been back on its feet with no combo going */
	calm: number;
}
export function newPractice(o: { dummy?: DummyMode; refill?: boolean; rage?: boolean } = {}): Practice {
	return { dummy: o.dummy ?? 'stand', refill: o.refill ?? true, rage: o.rage ?? true, lastHits: 0, lastDmg: 0, bestHits: 0, bestDmg: 0, calm: 0 };
}
/** the dummy's keys: nothing, holding down, or a hop now and then. Never back (that would block), never a button */
export function dummyInput(st: FightState): FIn {
	const out: FIn = { ...NO_FIN };
	const m = st.practice?.dummy ?? 'stand';
	if (st.phase !== 'fight') return out;
	if (practiceDiff(m)) return out;
	if (m === 'crouch') out.down = true;
	else if (m === 'jump') out.up = st.frame % 70 < 2;
	return out;
}
/** practice bookkeeping each step: last / best combo, the dummy's refill, your health and rage */
function practiceStep(st: FightState) {
	const p = st.practice;
	if (!p) return;
	const [me, d] = st.f;
	const spar = practiceDiff(p.dummy) !== null;
	if (!spar) {
		me.hp = me.maxHp;
		me.trail = me.maxHp;
	} else if (p.refill && me.combo === 0 && neutral(me) && d.combo === 0 && neutral(d) && p.calm >= 45 && me.hp < me.maxHp) {
		// against a real opponent your health comes back too once the exchange is over
		me.hp = me.maxHp;
		me.trail = me.maxHp;
	}
	if (p.rage) {
		me.rage = true;
		if (me.rageUsed && neutral(me)) me.rageUsed = false;
	}
	if (d.combo > 0) {
		p.lastHits = d.combo;
		p.lastDmg = d.comboDmg;
		p.bestHits = Math.max(p.bestHits, d.combo);
		p.bestDmg = Math.max(p.bestDmg, d.comboDmg);
		p.calm = 0;
	} else if (neutral(d)) {
		p.calm++;
		if (p.refill && p.calm >= 45 && d.hp < d.maxHp) {
			d.hp = d.maxHp;
			d.trail = d.maxHp;
			d.rage = false;
		}
	} else p.calm = 0;
}

export interface FighterSpec {
	hp?: number;
	dmg?: number;
	speed?: number;
	heavyArmor?: boolean;
	style?: StyleId;
	/** how big the fighter is (1 = everyone's normal size): bigger = slower but hits harder (sizeMods) */
	size?: number;
}

/**
 * Bigger fighters are slower but stronger (2026-12-09, Idébank: "Braddah: ju större gubbe, desto långsammare men
 * starkare"). A fighter's size (SIZE_MIN … SIZE_MAX, 1 = normal) scales walking / dashing down, damage up and the
 * reach a little (longer arms); the move frames stay the same, so every combo still links at every size.
 * You grow with the gym's strength (sizeOfGrow); the enemy kinds have their own (SKILL size, the juggernaut is big).
 */
/**
 * Perfect timing (2026-12-09, the user: a "pling" + a popup when you block at exactly the right moment or hit a combo
 * input frame-perfect). PERFECT BLOCK: back pressed at most PERFECT_BLOCK_F frames (0.1 s) before the blow lands =
 * half the block stun and they bounce off you further (a holding-back turtle never gets it: it needs a fresh press).
 * PERFECT LINK: a string's next button pressed after the hit connected, before the move's active frames end (the
 * hit-stop counts, ~0.1–0.2 s) and with nothing buffered earlier: feedback only, the string works the same either way.
 */
export const PERFECT_BLOCK_F = 6;
export const PERFECT_STUN = 0.5;

export const SIZE_MIN = 0.85;
export const SIZE_MAX = 1.25;
export const clampSize = (s: number | undefined) => (typeof s === 'number' && Number.isFinite(s) ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, s)) : 1);
export function sizeMods(size: number | undefined): { speed: number; dmg: number; reach: number } {
	const d = clampSize(size) - 1;
	// (a small fighter keeps the normal reach: shorter arms broke the long strings once the pushes add up)
	return { speed: 1 - d * 0.9, dmg: 1 + d * 1.2, reach: 1 + Math.max(0, d) * 0.5 };
}
/** the gym's grow share (gym.ts gymPerks, 0 … 1) as your size in the ring: up to +16 % at the top strength level */
export const sizeOfGrow = (grow: number) => clampSize(1 + 0.16 * Math.min(1, Math.max(0, grow || 0)));

function fighter(x: number, facing: 1 | -1, s: FighterSpec): FFighter {
	const hp = s.hp ?? 100;
	const sty = STYLES[s.style ?? 'street'] ?? STYLES.street;
	const size = clampSize(s.size);
	const sm = sizeMods(size);
	return {
		style: sty.id,
		size,
		x, y: 0, vx: 0, vy: 0, facing, hp, maxHp: hp, trail: hp, state: 'idle', t: 0, move: null, queued: null, hitDone: false,
		stun: 0, low: false, guard: false, combo: 0, comboDmg: 0, rage: false, rageUsed: false, pend: null, prev: { ...NO_FIN }, tapF: 0, tapB: 0,
		dmgMult: (s.dmg ?? 1) * sty.dmg * sm.dmg, speed: (s.speed ?? 1) * sty.speed * sm.speed, heavyArmor: !!s.heavyArmor, walk: 0, flash: 0, serial: 0, brk: 0
	};
}

/** `secs` = the round's clock (0 = no clock) */
export function newFight(you: FighterSpec = {}, them: FighterSpec = {}, secs: number = ROUND_SECS): FightState {
	return {
		frame: 0,
		f: [fighter(STAGE_W / 2 - 90, 1, you), fighter(STAGE_W / 2 + 90, -1, them)],
		phase: 'intro',
		phaseT: 0,
		timer: secs > 0 ? secs * FPS : Infinity,
		winner: null,
		timeUp: false,
		perfect: false,
		slow: 0,
		shake: 0,
		stop: 0,
		sparks: [],
		callouts: [],
		events: [],
		stats: { hits: 0, best: 0, blocked: 0 },
		fin: null,
		finisher: null
	};
}

/** what a button does after a move, in this fighter's style */
export function nextOf(f: FFighter, id: string): Partial<Record<FBtn, string>> {
	return STYLES[f.style].next[id] ?? MOVES[id].next ?? {};
}

/** free to act (walk, block, start a move) */
function neutral(f: FFighter) {
	return f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || (f.state === 'block' && f.stun <= 0) || f.state === 'dash';
}

const grounded = (f: FFighter) => f.y <= 0;

export function holdsBack(f: FFighter, i: FIn) {
	return f.facing === 1 ? i.left && !i.right : i.right && !i.left;
}
export function holdsFwd(f: FFighter, i: FIn) {
	return f.facing === 1 ? i.right && !i.left : i.left && !i.right;
}

function setState(f: FFighter, s: FState) {
	f.state = s;
	f.t = 0;
}

function startMove(st: FightState, i: 0 | 1, id: string) {
	const f = st.f[i];
	if (id === 'rage') {
		if (!f.rage || f.rageUsed) return;
		f.rageUsed = true;
		f.rage = false;
		st.events.push({ t: 'rage', by: i });
		st.callouts.push({ text: 'HOLK RAGE!', side: i, t: 0, tone: 'rage' });
		st.shake = Math.max(st.shake, 6);
	}
	if (MOVES[id].special) {
		st.events.push({ t: 'special', by: i });
		st.callouts.push({ text: MOVES[id].name.toUpperCase() + '!', side: i, t: 0, tone: 'info' });
	}
	f.move = id;
	f.queued = null;
	f.hitDone = false;
	f.connected = false;
	f.serial++;
	f.low = false;
	f.guard = false;
	// in the air the jump state stays (the kick rides along); `move` says it's attacking
	if (f.state === 'jump') f.t = 0;
	else {
		f.vx = 0;
		setState(f, 'attack');
	}
}

/** which move a fresh press starts in neutral */
function pickMove(f: FFighter, i: FIn, b: FBtn, chord: FBtn | null): string | null {
	const has = (x: FBtn) => b === x || chord === x;
	const sty = STYLES[f.style];
	if (has('p') && has('k')) return 'throw';
	if (has('h') && has('x') && f.rage && !f.rageUsed) return 'rage';
	// the style's specials: both punches, both kicks, both heavies
	if (f.state !== 'jump') {
		if (has('h') && has('x')) return sty.chords.hx;
		if (has('p') && has('h')) return sty.chords.ph;
		if (has('k') && has('x')) return sty.chords.kx;
	}
	// a chord that isn't a move: the first button counts
	if (f.state === 'jump') return b === 'h' || b === 'x' ? 'jumpheavy' : 'jumpkick';
	if (i.down) return sty.low[b];
	if (b === 'h' && holdsFwd(f, i)) return 'upper';
	return sty.neutral[b];
}

function readInput(st: FightState, idx: 0 | 1, inp: FIn) {
	const f = st.f[idx];
	const o = st.f[1 - idx];
	const press = (k: keyof FIn) => inp[k] && !f.prev[k];
	const fresh: FBtn[] = BTNS.filter((b) => press(b));
	// a punch pressed just now breaks a throw that grabs you in the next few frames
	if (f.brk > 0) f.brk--;
	if (press('p') || press('h')) f.brk = 10;

	// dash taps: ▶▶ / ◀◀
	if (f.tapF > 0) f.tapF--;
	if (f.tapB > 0) f.tapB--;
	const fwdPress = f.facing === 1 ? press('right') : press('left');
	const backPress = f.facing === 1 ? press('left') : press('right');
	// how long back has been held since it was pressed (the perfect block's clock)
	if (!holdsBack(f, inp)) f.backT = -1;
	else if (backPress || (f.backT ?? -1) < 0) f.backT = 0;
	else f.backT = (f.backT ?? 0) + 1;

	if (f.state === 'attack' && f.move) {
		// follow-ups: buffered from the start-up on, they fire when the active frames are done
		const nx = nextOf(f, f.move);
		for (const b of fresh) if (nx[b]) {
			if (!f.queued) perfectLink(st, idx);
			f.queued = nx[b]!;
		}
	} else if (f.state === 'jump' && !f.move && fresh.length) {
		startMove(st, idx, fresh.some((b) => b === 'h' || b === 'x') ? 'jumpheavy' : 'jumpkick');
	} else if (neutral(f) && grounded(f) && inp.t && !f.prev.t && !fresh.length && !f.pend) {
		f.guard = false;
		f.low = false;
		f.vx = 0;
		f.tauntEnd = TAUNT_F;
		setState(f, 'taunt');
	} else if (neutral(f) && grounded(f)) {
		// chords: wait a couple of frames for the second button
		if (f.pend) {
			const second = fresh.find((b) => b !== f.pend!.b) ?? null;
			if (second) {
				const id = pickMove(f, f.pend.i, f.pend.b, second);
				f.pend = null;
				if (id) startMove(st, idx, id);
			} else if (--f.pend.t <= 0) {
				const id = pickMove(f, f.pend.i, f.pend.b, null);
				f.pend = null;
				if (id) startMove(st, idx, id);
			}
		} else if (fresh.length >= 2) {
			const id = pickMove(f, inp, fresh[0], fresh[1]);
			if (id) startMove(st, idx, id);
		} else if (fresh.length === 1) f.pend = { b: fresh[0], t: CHORD_F, i: { ...inp } };

		if (neutral(f)) {
			if (fwdPress) {
				if (f.tapF > 0) {
					setState(f, 'dash');
					f.vx = DASH_V * f.facing * f.speed;
					f.tapF = 0;
				} else f.tapF = TAP_F;
			}
			if (backPress) {
				if (f.tapB > 0) {
					setState(f, 'dash');
					f.vx = -DASH_V * 0.85 * f.facing * f.speed;
					f.tapB = 0;
				} else f.tapB = TAP_F;
			}
		}
		if (neutral(f) && f.state !== 'dash') {
			if (inp.up && !f.prev.up) {
				f.vy = JUMP_V;
				f.vx = (holdsFwd(f, inp) ? 3 : holdsBack(f, inp) ? -2.6 : 0) * f.facing * f.speed;
				f.y = 0.01;
				setState(f, 'jump');
			} else {
				const back = holdsBack(f, inp);
				const fwd = holdsFwd(f, inp);
				// holding back guards; while an attack is coming it plants the feet (block), otherwise you walk back guarding
				const threat = o.move !== null && Math.abs(o.x - f.x) < MOVES[o.move].reach + 60;
				let next: FState;
				f.guard = back;
				if (inp.down) next = back ? 'block' : 'crouch';
				else if (back && threat) next = 'block';
				else if (fwd || back) next = 'walk';
				else next = 'idle';
				f.low = inp.down;
				if (next !== f.state) setState(f, next);
				if (next === 'walk') f.vx = (fwd ? WALK_F : -WALK_B) * f.facing * f.speed;
				else f.vx = 0;
			}
		}
	}
	f.prev = { ...inp };
}

/** a follow-up pressed right as the hit connected (PERFECT_BLOCK_F's note): the pling + PERFECT! */
function perfectLink(st: FightState, idx: 0 | 1) {
	const f = st.f[idx];
	const m = f.move ? MOVES[f.move] : null;
	if (!m || !f.connected || f.t < m.start || f.t >= m.start + m.active) return;
	st.events.push({ t: 'perfect', by: idx, kind: 'link' });
	st.callouts.push({ text: 'PERFECT!', side: idx, t: 0, tone: 'perfect' });
}

/** during hit-stop: follow-up presses are still taken (strings feel right), nothing else moves */
function bufferOnly(st: FightState, idx: 0 | 1, inp: FIn) {
	const f = st.f[idx];
	if (f.state === 'attack' && f.move) {
		const nx = nextOf(f, f.move);
		for (const b of BTNS) if (inp[b] && !f.prev[b] && nx[b]) {
			if (!f.queued) perfectLink(st, idx);
			f.queued = nx[b]!;
		}
	}
	if ((inp.p && !f.prev.p) || (inp.h && !f.prev.h)) f.brk = 10;
	f.prev = { ...f.prev, p: inp.p, k: inp.k, h: inp.h, x: inp.x, t: inp.t };
}

/** the target's body sits low (crouch, crouch-block, a low move) */
function isLow(f: FFighter) {
	if ((f.state === 'crouch' || f.state === 'block') && f.low) return true;
	if (f.state === 'attack' && f.move && (MOVES[f.move].pose === 'sweep' || MOVES[f.move].pose === 'lowjab' || MOVES[f.move].pose === 'lowkick')) return true;
	return false;
}

/** the taunt's bonus: used up by the hit it's applied to */
function swagged(a: FFighter) {
	if (!a.swag) return 1;
	a.swag = 0;
	return SWAG_DMG;
}

function landHit(st: FightState, ai: 0 | 1) {
	const a = st.f[ai];
	const d = st.f[1 - ai];
	const m = MOVES[a.move!];
	const dx = (d.x - a.x) * a.facing;
	// someone lying down is stretched out along the floor: a low reaches them a bit further away
	// someone knocked into the air is easier to reach (so the long strings and juggles hold together)
	if (dx < -6 || dx > m.reach * sizeMods(a.size).reach + BODY * 0.6 + (d.state === 'down' && m.level === 'low' ? 18 : 0) + (d.state === 'air' ? 16 : 0)) return;
	// a ground hit (2026-11-30, the user: "om man tajmar det att man sparkar dem inom en sekund efter att de har ramlat
	// omkull, så blir det liksom en träff"): a low move on someone lying on the floor still connects, once per knockdown,
	// pops them a little off the floor and keeps the combo going
	if (d.state === 'down' && m.level === 'low' && !d.otg && d.hp > 0) {
		a.hitDone = true;
		d.otg = true;
		const scale = Math.max(0.4, 1 - Math.max(0, d.combo - 1) * 0.12) * 0.7;
		const dmg = Math.max(1, Math.round(m.dmg * a.dmgMult * scale * swagged(a)));
		d.hp = Math.max(0, d.hp - dmg);
		if (noKo(st, ai)) d.hp = Math.max(1, d.hp);
		d.combo++;
		d.comboDmg += dmg;
		d.flash = 6;
		if (ai === 0) {
			st.stats.hits++;
			st.stats.best = Math.max(st.stats.best, d.combo);
		}
		const gx = (a.x + d.x) / 2;
		st.sparks.push({ x: gx, y: FLOOR_Y - 10, t: 0, kind: 'hit' });
		st.events.push({ t: 'hit', by: ai, heavy: false, counter: false, combo: d.combo } as FEvent);
		st.stop = 5;
		st.shake = Math.max(st.shake, 3);
		const old = st.callouts.findIndex((c) => c.tone === 'combo' && c.side === ai);
		const c: Callout = d.combo >= 3 ? { text: `${d.combo} HITS`, side: ai, t: 0, tone: 'combo', sub: `GROUND HIT · ${d.comboDmg} DMG` } : { text: 'GROUND HIT!', side: ai, t: 0, tone: 'combo' };
		if (old >= 0) st.callouts[old] = c;
		else st.callouts.push(c);
		if (!d.rageUsed && d.hp > 0 && d.hp <= d.maxHp * RAGE_AT && !d.rage) {
			d.rage = true;
			st.callouts.push({ text: 'RAGE READY', side: (1 - ai) as 0 | 1, t: 0, tone: 'rage' });
		}
		// a little bounce off the floor; they land and lie down again (a knock-out flies a bit further)
		setState(d, 'air');
		d.vy = d.hp <= 0 ? 6 : 3.6;
		d.vx = (d.hp <= 0 ? 3 : 0.8) * a.facing;
		d.y = 0.01;
		if (d.hp <= 0) {
			st.slow = 70;
			st.stop = 14;
		}
		return;
	}
	// on the floor / getting up / already beaten: nothing connects
	if (d.state === 'down' || d.state === 'getup' || d.state === 'ko') return;
	const airborne = d.y > 0;
	// heights
	if (m.pose === 'jumpkick' || m.pose === 'jumpheavy') {
		if (Math.abs(d.y - a.y) > 70) return;
	} else if (airborne) {
		if (d.state === 'jump' && d.y > 46 && m.pose !== 'upper') return; // jumped over it
		if (m.level === 'throw' || m.level === 'low') return;
	}
	if (m.level === 'high' && isLow(d) && !airborne) {
		a.hitDone = true;
		return; // ducked
	}
	if (m.level === 'throw' && (isLow(d) || d.state === 'hit' || (d.state === 'block' && d.stun > 0))) {
		a.hitDone = true;
		return;
	}
	a.hitDone = true;
	const hx = (a.x + d.x) / 2;
	// a throw broken: they pressed a punch as it grabbed them
	if (m.level === 'throw' && d.brk > 0 && neutral(d)) {
		a.vx = -3.2 * a.facing;
		d.vx = 3.2 * a.facing;
		d.brk = 0;
		st.sparks.push({ x: hx, y: FLOOR_Y - 62, t: 0, kind: 'block' });
		st.events.push({ t: 'block', by: ai });
		st.callouts.push({ text: 'THROW BREAK!', side: (1 - ai) as 0 | 1, t: 0, tone: 'info' });
		st.stop = 6;
		return;
	}
	const hy = FLOOR_Y - Math.max(a.y, d.y) - (m.level === 'low' ? 18 : m.pose === 'upper' ? 78 : 62);

	// blocking: back held, standing for high / mid, low for low (mid breaks a crouching guard); jump kicks are mids
	const guarding = d.state === 'block' || (d.guard && neutral(d));
	const blocking = guarding && grounded(d) && m.level !== 'throw' && (m.level === 'low' ? d.low : !d.low || m.level === 'high');
	if (blocking && !airborne) {
		a.connected = true;
		// a perfect block: back pressed just now (PERFECT_BLOCK_F), once per press
		const perfect = (d.backT ?? -1) >= 0 && (d.backT ?? 99) <= PERFECT_BLOCK_F;
		setState(d, 'block');
		d.stun = perfect ? Math.ceil(m.blockstun * PERFECT_STUN) : m.blockstun;
		d.vx = -m.push * a.facing * (perfect ? 0.45 : 0.9);
		a.vx = -m.push * (perfect ? 0.8 : 0.35) * a.facing;
		st.sparks.push({ x: hx, y: hy, t: 0, kind: 'block' });
		st.events.push({ t: 'block', by: ai });
		st.stop = 4;
		if (perfect) {
			d.backT = PERFECT_BLOCK_F + 1;
			st.events.push({ t: 'perfect', by: (1 - ai) as 0 | 1, kind: 'block' });
			st.callouts.push({ text: 'PERFECT BLOCK!', side: (1 - ai) as 0 | 1, t: 0, tone: 'perfect' });
			st.stop = 7;
		}
		if (ai === 0) st.stats.blocked++;
		return;
	}

	a.connected = true;
	// armour: big moves in start-up shrug a hit off (take the damage, keep going)
	const armored = d.state === 'attack' && d.move && d.t < MOVES[d.move].start && (MOVES[d.move].armor || (d.heavyArmor && (d.move === 'heavy' || d.move === 'axe')));
	const counter = (d.state === 'attack' && !!d.move && d.t < MOVES[d.move].start) || d.state === 'taunt';
	const juggle = airborne || d.state === 'air';
	const scale = Math.max(0.4, 1 - Math.max(0, d.combo - 1) * 0.12) * (juggle ? 0.75 : 1);
	const dmg = Math.max(1, Math.round(m.dmg * a.dmgMult * scale * (counter && !armored ? 1.25 : 1) * swagged(a)));
	d.hp = Math.max(0, d.hp - dmg);
	// practice with refill: the dummy can't be knocked out (the combo keeps counting)
	if (noKo(st, ai)) d.hp = Math.max(1, d.hp);
	d.combo++;
	d.comboDmg += dmg;
	d.flash = 6;
	if (ai === 0) {
		st.stats.hits++;
		st.stats.best = Math.max(st.stats.best, d.combo);
	}
	const heavy = m.dmg >= 14;
	st.sparks.push({ x: hx, y: hy, t: 0, kind: counter ? 'counter' : heavy ? 'heavy' : 'hit' });
	st.events.push({ t: m.level === 'throw' ? 'throw' : 'hit', by: ai, heavy, counter, combo: d.combo } as FEvent);
	st.stop = m.launch ? 4 : heavy ? 8 : 5;
	st.shake = Math.max(st.shake, heavy ? 7 : 3);
	if (counter && !armored) st.callouts.push({ text: 'COUNTER!', side: ai, t: 0, tone: 'counter' });
	if (d.combo >= 3) {
		const old = st.callouts.findIndex((c) => c.tone === 'combo' && c.side === ai);
		const c: Callout = { text: `${d.combo} HITS`, side: ai, t: 0, tone: 'combo', sub: `${d.comboDmg} DMG` };
		if (old >= 0) st.callouts[old] = c;
		else st.callouts.push(c);
	}
	// the rage meter: once you drop under 30 %
	if (!d.rageUsed && d.hp > 0 && d.hp <= d.maxHp * RAGE_AT && !d.rage) {
		d.rage = true;
		st.callouts.push({ text: 'RAGE READY', side: (1 - ai) as 0 | 1, t: 0, tone: 'rage' });
	}

	if (d.hp <= 0) {
		d.move = null;
		d.queued = null;
		setState(d, 'air');
		d.vy = 9;
		d.vx = 4.2 * a.facing;
		d.y = Math.max(d.y, 0.01);
		st.slow = 70;
		st.stop = 14;
		return;
	}
	if (armored) return;
	d.move = null;
	d.queued = null;
	d.pend = null;
	if (m.level === 'throw') {
		// over the shoulder: they fly over you and land behind
		setState(d, 'air');
		d.vy = 8.4;
		d.vx = -3.6 * a.facing;
		d.y = 0.01;
		return;
	}
	if (m.launch || juggle || m.down) {
		setState(d, 'air');
		d.vy = m.launch ?? (juggle ? 5.2 : 6.2);
		// a launcher lifts them right in front of you (wherever the string had pushed them), so the juggle is there
		d.vx = (m.launch ? Math.max(-1.8, Math.min(0.5, (42 - dx) / 24)) : juggle ? 1.2 : 1.7) * a.facing;
		d.y = Math.max(d.y, 0.01);
		return;
	}
	setState(d, 'hit');
	d.stun = m.hitstun;
	d.vx = m.push * a.facing;
	// a hit near the wall pushes you back instead
	if ((a.facing === 1 && d.x > STAGE_W - WALL - 4) || (a.facing === -1 && d.x < WALL + 4)) a.vx = -m.push * 0.6 * a.facing;
}

function physics(st: FightState, i: 0 | 1) {
	const f = st.f[i];
	f.t++;
	if (f.flash > 0) f.flash--;
	if (f.swag) f.swag--;
	if (f.state !== 'taunt') f.tauntEnd = undefined;
	switch (f.state) {
		case 'attack': {
			const m = MOVES[f.move!];
			if (m.step && f.t < m.start) f.vx = m.step * f.facing;
			else if (f.t === m.start) f.vx = 0;
			if (m.fin) {
				if (f.t === m.start) finHit(st, i);
			} else if (f.t >= m.start && f.t < m.start + m.active && !f.hitDone) landHit(st, i);
			if (f.t === m.start + m.active && !f.hitDone && !m.fin) st.events.push({ t: 'whiff', by: i });
			// a multi-hit move that touched them goes straight on
			if (m.then && f.connected && f.t >= m.start + m.active && st.phase === 'fight') {
				startMove(st, i, m.then);
				break;
			}
			if (f.queued && f.t >= m.start + m.active) {
				const q = f.queued;
				f.queued = null;
				startMove(st, i, q);
				break;
			}
			if (f.t >= m.start + m.active + m.recover) {
				f.move = null;
				setState(f, 'idle');
			}
			f.vx *= 0.8;
			break;
		}
		case 'hit':
		case 'block':
			if (f.state === 'block' && f.stun <= 0) {
				f.vx *= 0.7;
				break;
			}
			f.stun--;
			f.vx *= 0.82;
			if (f.stun <= 0) {
				f.stun = 0;
				if (f.state === 'hit') setState(f, 'idle');
			}
			break;
		case 'dash':
			f.vx *= 0.86;
			if (f.t > 14) setState(f, 'idle');
			break;
		case 'jump':
		case 'air':
			f.vy -= GRAV;
			f.y += f.vy;
			if (f.move) {
				const m = MOVES[f.move];
				if (f.t >= m.start && f.t < m.start + m.active && !f.hitDone) landHit(st, i);
			}
			if (f.y <= 0) {
				f.y = 0;
				f.vy = 0;
				f.move = null;
				if (f.state === 'air') {
					if (f.hp <= 0) setState(f, 'ko');
					else setState(f, 'down');
					st.events.push({ t: 'land', heavy: true });
					st.shake = Math.max(st.shake, 4);
				} else {
					setState(f, 'idle');
					st.events.push({ t: 'land', heavy: false });
				}
				f.vx = 0;
			}
			break;
		case 'taunt': {
			f.vx *= 0.7;
			const end = f.tauntEnd ?? TAUNT_F;
			// holding T keeps the drag going (the hand stays at the mouth), up to TAUNT_MAX
			if (f.prev.t && f.t >= end - TAUNT_OUT && end < TAUNT_MAX) f.tauntEnd = end + 1;
			if (f.t >= (f.tauntEnd ?? end)) {
				setState(f, 'idle');
				f.tauntEnd = undefined;
				f.swag = SWAG_F;
				st.events.push({ t: 'taunt', by: i });
				if (st.phase === 'fight') st.callouts.push({ text: 'UNBOTHERED', side: i, t: 0, tone: 'rage', sub: 'NEXT HIT +20%' });
			}
			break;
		}
		case 'down':
			f.vx *= 0.8;
			if (f.t >= DOWN_F) setState(f, 'getup');
			break;
		case 'getup':
			f.otg = false;
			if (f.t >= GETUP_F) {
				setState(f, 'idle');
			}
			break;
		case 'ko':
			f.vx *= 0.85;
			break;
		default:
			break;
	}
	// combos end once they can act again
	if (neutral(f) || f.state === 'getup') {
		f.combo = 0;
		f.comboDmg = 0;
	}
	if (f.state === 'walk') f.walk += Math.abs(f.vx) * 0.09;
	f.x += f.vx;
	f.x = Math.max(WALL, Math.min(STAGE_W - WALL, f.x));
	if (f.trail > f.hp) f.trail = Math.max(f.hp, f.trail - (f.flash > 0 ? 0 : 0.45));
}

function separate(st: FightState) {
	const [a, b] = st.f;
	if (st.fin && st.fin.by !== null) return;
	if (a.state === 'down' || b.state === 'down' || a.state === 'ko' || b.state === 'ko') return;
	// a jump over the other one: let it pass in the air
	if (Math.abs(a.y - b.y) > 60) return;
	const dx = b.x - a.x;
	if (Math.abs(dx) >= BODY) return;
	const push = (BODY - Math.abs(dx)) / 2;
	const s = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
	a.x -= push * s;
	b.x += push * s;
	for (const f of st.f) f.x = Math.max(WALL, Math.min(STAGE_W - WALL, f.x));
	// pinned at a wall: the other one moves
	if (Math.abs(b.x - a.x) < BODY - 1) {
		if (a.x <= WALL || a.x >= STAGE_W - WALL) b.x = a.x + s * BODY;
		else a.x = b.x - s * BODY;
	}
}

function face(st: FightState) {
	const [a, b] = st.f;
	for (const [f, o] of [[a, b], [b, a]] as const) {
		if ((f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block' || f.state === 'getup' || f.state === 'taunt') && grounded(f)) {
			const want = o.x >= f.x ? 1 : -1;
			if (want !== f.facing && Math.abs(o.x - f.x) > 4) f.facing = want;
		}
	}
}

function endRound(st: FightState, winner: 0 | 1, timeUp: boolean) {
	st.phase = 'ko';
	st.phaseT = 0;
	st.winner = winner;
	st.timeUp = timeUp;
	const w = st.f[winner];
	st.perfect = !timeUp && w.hp >= w.maxHp;
	st.events.push({ t: timeUp ? 'time' : 'ko' });
	st.callouts.length = 0;
	// a knockout opens the finisher window for the winner
	st.fin = timeUp ? null : { t: 0, prog: 0, prev: null, by: null, run: false };
}

/** which of the finisher's keys are down right now (F / B by where the winner faces) */
function tokState(f: FFighter, i: FIn): Record<Tok, boolean> {
	return { F: holdsFwd(f, i), B: holdsBack(f, i), U: i.up, D: i.down, P: i.p, H: i.h, K: i.k, X: i.x };
}

/**
 * The finisher: right after the knockout blow the winner has FIN_WINDOW frames to enter their style's key combination
 * (one key after the other). Done in time = they run over to the loser and land one last big blow.
 */
function finStep(st: FightState, ins: [FIn, FIn]) {
	const fin = st.fin;
	if (!fin || st.winner === null) return;
	const w = st.winner;
	const a = st.f[w];
	const v = st.f[1 - w];
	if (fin.by !== null) {
		// running in: stop in front of them, then swing
		if (fin.run) {
			const dir = v.x >= a.x ? 1 : -1;
			a.facing = dir;
			const gap = Math.abs(v.x - a.x) - 46;
			if (gap > 2) {
				a.x += dir * Math.min(9, gap);
				a.walk += 0.6;
			} else {
				fin.run = false;
				a.vx = 0;
				a.move = STYLES[a.style].finisher.move;
				a.queued = null;
				a.hitDone = false;
				a.serial++;
				setState(a, 'attack');
			}
		}
		return;
	}
	fin.t++;
	if (fin.t > FIN_WINDOW) return;
	const now = tokState(a, ins[w]);
	// keys already held when the blow landed don't count as presses
	if (!fin.prev) {
		fin.prev = now;
		return;
	}
	const keys = STYLES[a.style].finisher.keys;
	const fresh = (Object.keys(now) as Tok[]).filter((k) => now[k] && !fin.prev![k]);
	fin.prev = now;
	if (!fresh.length) return;
	if (fresh.includes(keys[fin.prog])) fin.prog++;
	else fin.prog = fresh.includes(keys[0]) ? 1 : 0;
	if (fin.prog < keys.length) return;
	// on: everything else waits for it
	fin.by = w;
	fin.run = true;
	st.finisher = w;
	st.phaseT = 0;
	st.slow = 0;
	st.stop = 0;
	a.y = 0;
	a.vy = 0;
	a.vx = 0;
	a.move = null;
	a.queued = null;
	setState(a, 'dash');
	st.events.push({ t: 'finisher', by: w });
	st.callouts.push({ text: 'FINISHER!', side: w, t: 0, tone: 'rage', sub: MOVES[STYLES[a.style].finisher.move].name.toUpperCase() });
}

/** the finisher's blow: the loser (already out) is sent flying one more time */
function finHit(st: FightState, ai: 0 | 1) {
	const a = st.f[ai];
	const v = st.f[1 - ai];
	a.hitDone = true;
	setState(v, 'air');
	v.vy = 11.5;
	v.vx = 5.5 * a.facing;
	v.y = Math.max(v.y, 0.01);
	v.flash = 8;
	st.sparks.push({ x: (a.x + v.x) / 2, y: FLOOR_Y - 66, t: 0, kind: 'counter' });
	st.events.push({ t: 'finhit', by: ai });
	st.shake = Math.max(st.shake, 14);
	st.stop = 16;
	st.slow = 80;
}

/** one 60th of a second. `you` = your keys, `them` = the AI's. */
export function fightStep(st: FightState, you: FIn, them: FIn) {
	st.events = [];
	st.frame++;
	st.phaseT++;
	if (st.shake > 0) st.shake = Math.max(0, st.shake - 0.5);
	for (const s of st.sparks) s.t++;
	st.sparks = st.sparks.filter((s) => s.t < 18);
	for (const c of st.callouts) c.t++;
	st.callouts = st.callouts.filter((c) => c.t < 70);

	if (st.phase === 'intro') {
		if (st.phaseT === 1) st.events.push({ t: 'bell' });
		if (st.phaseT === 60) st.events.push({ t: 'fight' });
		if (st.phaseT >= INTRO_F) {
			st.phase = 'fight';
			st.phaseT = 0;
		}
		for (const f of st.f) f.prev = { ...NO_FIN };
		return;
	}
	if (st.phase === 'over') return;
	if (st.phase === 'ko') finStep(st, [you, them]);
	// hit-stop: everything holds for a few frames on a hit (the input is still read so presses aren't lost)
	if (st.stop > 0) {
		st.stop--;
		if (st.phase === 'fight') {
			bufferOnly(st, 0, you);
			bufferOnly(st, 1, them);
		}
		return;
	}
	// KO slow motion: only every third frame moves
	if (st.slow > 0) {
		st.slow--;
		if (st.slow % 3) return;
	}
	if (st.phase === 'fight') {
		readInput(st, 0, you);
		readInput(st, 1, them);
		if (st.timer > 0 && Number.isFinite(st.timer)) st.timer--;
	}
	physics(st, 0);
	physics(st, 1);
	separate(st);
	face(st);
	if (st.phase === 'fight') practiceStep(st);

	if (st.phase === 'fight') {
		const [a, b] = st.f;
		if (a.hp <= 0 || b.hp <= 0) endRound(st, a.hp <= 0 && b.hp > 0 ? 1 : 0, false);
		else if (st.timer <= 0) {
			// the clock ran out: more health (as a share) wins; a tie goes to you
			endRound(st, b.hp / b.maxHp > a.hp / a.maxHp ? 1 : 0, true);
		}
	} else if (st.phase === 'ko' && st.phaseT >= KO_F && st.slow <= 0 && !(st.fin && st.fin.by !== null && (st.fin.run || st.f[st.fin.by].state === 'attack'))) {
		st.phase = 'over';
		st.phaseT = 0;
	}
}

// ---------------------------------------------------------------- the enemy

export interface AiSkill {
	/** frames before it can react to a move */
	react: number;
	/** chance to block a move it sees coming */
	block: number;
	/** how often it attacks */
	aggro: number;
	/** chance to follow a launch / hit with a combo */
	combo: number;
}

// size (sizeMods, 2026-12-09): the shotgunner is a bit big, the camper a bit small and quick; the juggernaut is big, and his
// old hand-set 1.3 damage / 0.72 speed now comes mostly from his size (dmg 1.03 × 1.26, speed 0.9 × 0.8 = the same fight)
export const SKILL: Record<string, AiSkill & FighterSpec> = {
	random: { react: 11, block: 0.38, aggro: 0.6, combo: 0.5, hp: 100, dmg: 1, style: 'street' },
	shotty: { react: 10, block: 0.48, aggro: 0.72, combo: 0.62, hp: 100, dmg: 0.98, size: 1.06, style: 'bruiser' },
	camper: { react: 10, block: 0.58, aggro: 0.6, combo: 0.55, hp: 100, dmg: 1, size: 0.95, style: 'kicker' },
	sweat: { react: 7, block: 0.68, aggro: 0.75, combo: 0.85, hp: 100, dmg: 1.05, style: 'boxer' },
	jugg: { react: 13, block: 0.35, aggro: 0.5, combo: 0.3, hp: 170, dmg: 1.03, speed: 0.9, size: 1.22, heavyArmor: true, style: 'bruiser' }
};

/** the brawl's difficulty setting: easy … brutal changes how fast the enemy reacts, blocks, attacks and hits */
export type BrawlDiff = 'easy' | 'normal' | 'hard' | 'brutal';
export const BRAWL_DIFFS: readonly BrawlDiff[] = ['easy', 'normal', 'hard', 'brutal'];
export const ROUND_TIMES = [30, 45, 60, 90, 0] as const;
export type RoundTime = (typeof ROUND_TIMES)[number];
const DIFF: Record<BrawlDiff, { react: number; block: number; aggro: number; combo: number; dmg: number; hp: number }> = {
	easy: { react: 7, block: 0.45, aggro: 0.65, combo: 0.45, dmg: 0.7, hp: 0.85 },
	normal: { react: 0, block: 1, aggro: 1, combo: 1, dmg: 1, hp: 1 },
	hard: { react: -3, block: 1.3, aggro: 1.2, combo: 1.25, dmg: 1.15, hp: 1.1 },
	brutal: { react: -6, block: 1.6, aggro: 1.35, combo: 1.5, dmg: 1.35, hp: 1.25 }
};
/** an enemy kind's skill + body at a difficulty */
export function withDiff(kind: string, diff: BrawlDiff = 'normal'): AiSkill & FighterSpec {
	const s = SKILL[kind] ?? SKILL.random;
	const d = DIFF[diff] ?? DIFF.normal;
	return {
		...s,
		react: Math.max(4, s.react + d.react),
		block: Math.min(0.92, s.block * d.block),
		aggro: Math.min(0.95, s.aggro * d.aggro),
		combo: Math.min(1, s.combo * d.combo),
		dmg: (s.dmg ?? 1) * d.dmg,
		hp: Math.round((s.hp ?? 100) * d.hp)
	};
}

type Step = Partial<FIn> & { n: number };

const STRINGS: Record<string, Step[]> = {
	triple: [{ p: true, n: 1 }, { n: 5 }, { p: true, n: 1 }, { n: 6 }, { h: true, n: 1 }, { n: 10 }],
	onetwo: [{ p: true, n: 1 }, { n: 6 }, { h: true, n: 1 }, { n: 8 }, { x: true, n: 1 }, { n: 16 }],
	jjk: [{ p: true, n: 1 }, { n: 5 }, { p: true, n: 1 }, { n: 6 }, { k: true, n: 1 }, { n: 10 }],
	kk: [{ k: true, n: 1 }, { n: 8 }, { k: true, n: 1 }, { n: 14 }],
	kx: [{ k: true, n: 1 }, { n: 8 }, { x: true, n: 1 }, { n: 16 }],
	heavy: [{ h: true, n: 1 }, { n: 20 }],
	spin: [{ x: true, n: 1 }, { n: 22 }],
	lowkick: [{ down: true, n: 1 }, { down: true, k: true, n: 1 }, { down: true, n: 10 }],
	lowjab: [{ down: true, n: 1 }, { down: true, p: true, n: 1 }, { down: true, n: 8 }],
	sweep: [{ down: true, n: 1 }, { down: true, x: true, n: 1 }, { down: true, n: 14 }],
	upper: [{ down: true, n: 1 }, { down: true, h: true, n: 1 }, { n: 22 }],
	throw: [{ p: true, k: true, n: 1 }, { n: 20 }],
	rage: [{ h: true, x: true, n: 1 }, { n: 30 }],
	taunt: [{ t: true, n: 1 }, { n: 40 }],
	juggle: [{ p: true, n: 1 }, { n: 5 }, { p: true, n: 1 }, { n: 6 }, { k: true, n: 1 }, { n: 12 }],
	// the style's specials: both punches, both kicks, both heavies
	sp_ph: [{ p: true, h: true, n: 1 }, { n: 26 }],
	sp_kx: [{ k: true, x: true, n: 1 }, { n: 26 }],
	sp_hx: [{ h: true, x: true, n: 1 }, { n: 30 }]
};

/** the keys for one group of a combo ('D+H', 'P', 'K+X') as this fighter would press them */
export function groupKeys(f: FFighter, group: string[]): FIn {
	const out: FIn = { ...NO_FIN };
	for (const t of group) {
		if (t === 'D') out.down = true;
		else if (t === 'U') out.up = true;
		else if (t === 'F') out[f.facing === 1 ? 'right' : 'left'] = true;
		else if (t === 'B') out[f.facing === 1 ? 'left' : 'right'] = true;
		else out[t.toLowerCase() as FBtn] = true;
	}
	return out;
}

/**
 * Plays a combo from the guide ('P P H X', 'D+H P P K') by watching the fighter instead of counting frames: the next
 * key goes in as soon as the move before it has started (if that move leads on) or once they're free again (a juggle).
 * The enemy fights with it, and the tests use it to prove every listed combo is real.
 */
export class ComboRunner {
	#groups: string[][];
	#i = 0;
	#serial = -1;
	#wait = 0;
	done = false;
	constructor(k: string) {
		this.#groups = k.split(' ').map((g) => g.split('+'));
	}
	input(me: FFighter): FIn {
		if (this.done) return { ...NO_FIN };
		const g = this.#groups[this.#i];
		const btns = g.filter((t) => 'PHKX'.includes(t)).map((t) => t.toLowerCase() as FBtn);
		let go = false;
		if (neutral(me) && grounded(me) && !me.pend) go = this.#i === 0 || me.serial !== this.#serial;
		else if (me.state === 'attack' && me.move && me.serial !== this.#serial && this.#i > 0) go = btns.length === 1 && !!nextOf(me, me.move)[btns[0]] && !me.queued;
		if (!go) {
			if (++this.#wait > 100) this.done = true;
			return { ...NO_FIN };
		}
		this.#wait = 0;
		this.#serial = me.serial;
		if (++this.#i >= this.#groups.length) this.done = true;
		return groupKeys(me, g);
	}
}

/** plays the enemy: reacts to what you do with its own reaction time, attacks in strings, punishes, juggles */
export class FightAi {
	#plan: Step[] = [];
	#hold: Partial<FIn> | null = null;
	#holdN = 0;
	#seen = -1;
	#punished = -1;
	#think = 30;
	#youBlocks = 0;
	#runner: ComboRunner | null = null;
	/** the finisher after it knocked you out: decided once, then its keys one by one */
	#fin: boolean | null = null;
	#r: () => number;
	skill: AiSkill;
	constructor(skill: AiSkill, r: () => number) {
		this.skill = skill;
		this.#r = r;
	}

	#dir(me: FFighter, fwd: boolean): Partial<FIn> {
		const right = (me.facing === 1) === fwd;
		return right ? { right: true } : { left: true };
	}

	#go(name: string) {
		this.#plan = STRINGS[name].map((s) => ({ ...s }));
	}

	input(st: FightState): FIn {
		const me = st.f[1];
		const you = st.f[0];
		const out: FIn = { ...NO_FIN };
		const r = this.#r;
		const S = this.skill;
		if (st.phase === 'ko' && st.winner === 1 && st.fin && st.fin.by === null) {
			// knocked you out: the better ones finish it off now and then
			this.#fin ??= r() < S.combo * 0.6;
			const keys = STYLES[me.style].finisher.keys;
			const at = st.fin.t - 24;
			const k = Math.floor(at / 9);
			if (this.#fin && at >= 0 && k < keys.length && at % 9 < 3) return groupKeys(me, [keys[k]]);
			return out;
		}
		if (st.phase !== 'fight') return out;
		const d = Math.abs(you.x - me.x);
		if (you.state === 'block') this.#youBlocks = Math.min(6, this.#youBlocks + 0.02);
		// knocked about: whatever it planned is off
		if (me.state === 'hit' || me.state === 'air' || me.state === 'down' || me.state === 'ko' || (me.state === 'block' && me.stun > 0)) {
			this.#plan = [];
			this.#runner = null;
			if (me.state !== 'block') this.#hold = null;
		}
		// in the middle of one of its style's combos
		if (this.#runner) {
			const keys = this.#runner.input(me);
			if (this.#runner.done) this.#runner = null;
			return keys;
		}
		// you whiffed or are still recovering right in front of it: punish (once per move)
		if (you.move && you.state === 'attack' && you.serial !== this.#punished && neutral(me) && !this.#plan.length) {
			const m = MOVES[you.move];
			if (you.t >= m.start + m.active + S.react * 0.5 && d < 64) {
				this.#punished = you.serial;
				if (r() < S.combo) {
					this.#hold = null;
					this.#go(r() < 0.6 ? 'triple' : 'kk');
				}
			}
		}

		// a move of yours coming: decide once whether to block / duck it
		if (you.move && you.serial !== this.#seen && you.t >= S.react && neutral(me) && d < MOVES[you.move].reach + 70) {
			this.#seen = you.serial;
			const m = MOVES[you.move];
			if (r() < S.block) {
				const back = this.#dir(me, false);
				this.#plan = [];
				if (m.level === 'low') this.#hold = { ...back, down: true };
				else if (m.level === 'throw') this.#hold = r() < 0.5 ? { down: true } : { p: true };
				else if (m.level === 'high' && r() < 0.4) this.#hold = { down: true };
				else this.#hold = back;
				this.#holdN = Math.max(8, m.start + m.active - you.t + 6);
			}
		}
		if (this.#hold && this.#holdN > 0) {
			this.#holdN--;
			Object.assign(out, this.#hold);
			// after a blocked move, punish while you recover
			if (this.#holdN === 0) {
				this.#hold = null;
				if (you.state === 'attack' && d < 70 && r() < S.combo) this.#go(r() < 0.5 ? 'triple' : 'heavy');
			}
			return out;
		}
		// juggle you in the air
		if (you.state === 'air' && you.hp > 0 && d < 90 && !this.#plan.length && neutral(me) && r() < S.combo) this.#go('juggle');

		if (this.#plan.length) {
			const s = this.#plan[0];
			const { n, ...keys } = s;
			Object.assign(out, keys);
			if (--s.n <= 0) this.#plan.shift();
			return out;
		}
		if (!neutral(me)) return out;

		if (--this.#think > 0) {
			// between decisions: close the distance or keep it
			if (d > 74) Object.assign(out, this.#dir(me, true));
			else if (d < 36) Object.assign(out, this.#dir(me, false));
			return out;
		}
		this.#think = Math.round((d < 80 ? 4 : 10) + (1 - S.aggro) * 26 + r() * 14);
		if (me.rage && !me.rageUsed && d < 72 && r() < 0.45) {
			this.#go('rage');
			return out;
		}
		if (you.state === 'down' || you.state === 'getup') {
			// a ground hit on you while you lie there (only fresh off the floor, once)
			if (you.state === 'down' && !you.otg && you.t < 30 && d < 62 && r() < S.combo * 0.7) {
				this.#go('lowkick');
				return out;
			}
			// knocked you over and too far for a ground hit: a quick drag to show off now and then
			if (you.state === 'down' && you.t < 12 && d >= 80 && r() < 0.3) {
				this.#go('taunt');
				return out;
			}
			Object.assign(out, this.#dir(me, d < 80 ? false : true));
			return out;
		}
		if (d > 120) {
			const roll = r();
			if (roll < 0.15) this.#plan = [{ ...this.#dir(me, true), up: true, n: 2 }, { n: 12 }, { k: true, n: 1 }, { n: 20 }];
			else if (roll < 0.4) this.#plan = [{ ...this.#dir(me, true), n: 1 }, { n: 2 }, { ...this.#dir(me, true), n: 1 }, { n: 12 }];
			else Object.assign(out, this.#dir(me, true));
			return out;
		}
		if (d > 74) {
			Object.assign(out, this.#dir(me, true));
			return out;
		}
		if (r() > S.aggro) {
			// wait it out behind a guard
			this.#hold = r() < 0.3 ? { ...this.#dir(me, false), down: true } : this.#dir(me, false);
			this.#holdN = 14 + Math.floor(r() * 20);
			return out;
		}
		const picks: [string, number][] = [
			['triple', 2.6],
			['onetwo', 1.2],
			['jjk', 2],
			['kk', 2],
			['kx', 1.5],
			['heavy', 1],
			['spin', 0.8],
			['lowjab', 1],
			['lowkick', 1],
			['sweep', 1.5],
			['upper', 1.2],
			['throw', 0.6 + this.#youBlocks],
			['sp_ph', 0.5],
			['sp_kx', 0.5],
			['sp_hx', me.rage && !me.rageUsed ? 0 : 0.35]
		];
		// its style's own combos (the better the fighter, the more often)
		const combos = STYLES[me.style].combos;
		combos.forEach((_, ci) => picks.push(['c:' + ci, 0.5 + S.combo]));
		let total = 0;
		for (const [, w] of picks) total += w;
		let x = r() * total;
		for (const [name, w] of picks) {
			x -= w;
			if (x <= 0) {
				if (name.startsWith('c:')) this.#runner = new ComboRunner(combos[+name.slice(2)].k);
				else this.#go(name);
				break;
			}
		}
		return out;
	}
}

/** a fresh duel against an enemy kind (engine EnemyKind) at a difficulty, with a round clock (0 = none) */
export function fightAgainst(kind: string, diff: BrawlDiff = 'normal', secs: number = ROUND_SECS): { state: FightState; skill: AiSkill } {
	const s = withDiff(kind, diff);
	return { state: newFight({}, s, secs), skill: s };
}

/** the three chords, for the guide */
export function chordMoves(style: StyleId): { chord: Chord; move: Move }[] {
	return CHORDS.map((c) => ({ chord: c, move: MOVES[STYLES[style].chords[c]] }));
}

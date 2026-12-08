/**
 * Abscars Madness' melee weapons (2026-11-29, the user: "olika slags melee-vapen, till exempel Ninja Katana som kan blocka
 * kulor … kom på typ 10 andra specialvapen som man kan ha i spelet"). Eleven made-up close-combat weapons, our own
 * drawings (meleeArt.ts). One lies in every level, randoms now and then carry one, and finishing a level holding one
 * puts it in your Armory (so you can start with it).
 *
 * To the engine they are ordinary 'melee' weapons (gunOf gives their stats). What's special happens here, in the
 * player's hands only (an enemy swinging one does a plain slash with its reach):
 *  - katana     click = slash; HOLD = guard: bullets from the front fly back at whoever shot them (a slash parries too)
 *  - banhammer  slow and huge; on the ground the swing sends a shockwave that knocks everyone near over, breaks cracked walls
 *  - chainsaw   hold to saw: rips through everything in front of you, but you walk slower
 *  - bat        sends them flying (a kill = a body that bowls others over) and bats rockets / thrown guns back
 *  - pan        blocks bullets from the front while you hold it (head + chest); a BONK leaves them dizzy
 *  - whip       long reach: yanks the gun out of their hands and pulls them to you
 *  - pitchfork  a long thrust that skewers everyone in a line; thrown (Q) it flies like a spear
 *  - scythe     spins all the way round you; every hit heals you
 *  - gloves     lightning-fast jabs, every third one an uppercut that launches them
 *  - holkclub   a giant cone joint: every hit puffs smoke, everyone in it gets baked and forgets you
 *  - plunger    sticks to their face: blind, they stumble round firing wildly and hit their own
 *
 * Swinging (2026-12-01): with a mouse the weapon follows it round your shoulder and a fast sweep IS the swing (harder
 * the faster), no click needed; the chainsaw runs by itself when someone's in front of it. A click still swings the old
 * way (and touch screens only have that). Holding click is still the katana's guard.
 *
 * Pure game logic like gadgets.ts (no DOM, only type imports from engine.ts, so no import loop at runtime).
 * The engine calls: `step` (the player's melee input), `block` (each enemy bullet, before it hits anyone), `daze`
 * (each enemy's AI), `world` (once a frame), `picked` (a weapon picked up), `spear` (a throw), `flairOf` (a bullet's
 * kill name), `speed` (your run speed), `enemyBlade` (what a random carries), `place` (the level's weapon), `reset`.
 */
import type { Bullet, Fighter, Input, Mayhem, Pickup } from './engine.ts';
import { FLOOR } from './levels.ts';

export type MeleeKey = 'katana' | 'banhammer' | 'chainsaw' | 'bat' | 'pan' | 'whip' | 'pitchfork' | 'scythe' | 'gloves' | 'holkclub' | 'plunger' | 'knife';

export interface MeleeInfo {
	/** the weapon id (stored in the Armory and saves: never change one) */
	id: string;
	key: MeleeKey;
	name: string;
	/** what it does, in a few words (pickup hint, Armory) */
	blurb: string;
	dmg: number;
	/** seconds between swings */
	rate: number;
	/** run speed multiplier */
	weight: number;
	/** how far in front it hits (px from your middle) and how far up / down from the shoulder */
	reach: number;
	arc: number;
	knock: number;
	/** how long the swing animation lasts (seconds) */
	swing: number;
	/** an enemy's swing with it, against you */
	enemy: number;
	/** the swing trail's colour */
	col: string;
	/** held fire keeps it going */
	auto?: boolean;
}

/** Never rename or reuse an id: the Armory keeps them. */
export const MELEE: readonly MeleeInfo[] = [
	{ id: 'm-katana', key: 'katana', name: 'Laser Blade', blurb: 'hold click to block bullets back', dmg: 110, rate: 0.28, weight: 1.1, reach: 68, arc: 60, knock: 300, swing: 0.2, enemy: 26, col: '#5ad0ff' },
	{ id: 'm-banhammer', key: 'banhammer', name: 'Ban Hammer', blurb: 'slow, huge, the floor shakes', dmg: 190, rate: 0.95, weight: 0.84, reach: 64, arc: 70, knock: 520, swing: 0.42, enemy: 34, col: '#ff4a3a' },
	{ id: 'm-chainsaw', key: 'chainsaw', name: 'Chainsaw', blurb: 'hold click to saw through them', dmg: 22, rate: 0.06, weight: 0.86, reach: 54, arc: 50, knock: 40, swing: 0.08, enemy: 22, col: '#ffb020', auto: true },
	{ id: 'm-bat', key: 'bat', name: 'Home Run Bat', blurb: 'sends them flying, bats rockets back', dmg: 80, rate: 0.55, weight: 1, reach: 66, arc: 64, knock: 900, swing: 0.28, enemy: 26, col: '#ffe08a' },
	{ id: 'm-pan', key: 'pan', name: 'Frying Pan', blurb: 'blocks bullets in front, BONK = dizzy', dmg: 45, rate: 0.42, weight: 1.02, reach: 52, arc: 56, knock: 220, swing: 0.22, enemy: 18, col: '#d9dde3' },
	{ id: 'm-whip', key: 'whip', name: 'Bullwhip', blurb: 'long reach, yanks their gun away', dmg: 35, rate: 0.55, weight: 1.06, reach: 150, arc: 46, knock: 0, swing: 0.24, enemy: 16, col: '#c08a50' },
	{ id: 'm-pitchfork', key: 'pitchfork', name: 'Pitchfork', blurb: 'skewers a whole line, throw it (Q)', dmg: 120, rate: 0.5, weight: 0.95, reach: 100, arc: 30, knock: 340, swing: 0.24, enemy: 28, col: '#e8d27a' },
	{ id: 'm-scythe', key: 'scythe', name: 'Grim Scythe', blurb: 'spins all round you, hits heal you', dmg: 95, rate: 0.62, weight: 0.95, reach: 78, arc: 72, knock: 320, swing: 0.34, enemy: 28, col: '#b98cff' },
	{ id: 'm-gloves', key: 'gloves', name: 'Power Gloves', blurb: 'fast jabs, every 3rd an uppercut', dmg: 24, rate: 0.15, weight: 1.12, reach: 44, arc: 48, knock: 50, swing: 0.12, enemy: 14, col: '#ff3a3a' },
	{ id: 'm-holkclub', key: 'holkclub', name: 'Big Holk Club', blurb: 'every hit gets them baked', dmg: 50, rate: 0.5, weight: 1, reach: 64, arc: 60, knock: 300, swing: 0.26, enemy: 18, col: '#6dff8a' },
	{ id: 'm-plunger', key: 'plunger', name: 'Plunger', blurb: 'blinds them, they shoot their friends', dmg: 15, rate: 0.48, weight: 1.06, reach: 62, arc: 52, knock: 120, swing: 0.22, enemy: 8, col: '#ff5a5a' }
];
/**
 * The combat knife (2026-12-08, the user: "tre platser … primary på 1, secondary på 2 och kniv på 3. Med vapnet på ryggen
 * springer man lite snabbare och slåss med kniven"): what slot 3 puts in your hand while your guns are on your back. Not
 * one of the floor weapons above (never lies in a level, never goes to the Armory, randoms don't carry it).
 */
export const KNIFE: MeleeInfo = { id: 'm-knife', key: 'knife', name: 'Combat Knife', blurb: 'quick stabs, you run faster', dmg: 70, rate: 0.26, weight: 1.12, reach: 50, arc: 50, knock: 160, swing: 0.15, enemy: 18, col: '#e8eef4' };
export const MELEE_IDS = MELEE.map((m) => m.id);
export const MELEE_BY_ID = new Map([...MELEE, KNIFE].map((m) => [m.id, m] as const));
export const MELEE_BY_KEY = new Map([...MELEE, KNIFE].map((m) => [m.key, m] as const));
export const meleeOf = (id: string | null | undefined) => (id ? MELEE_BY_ID.get(id) : undefined);
export const isMelee = (id: string | null | undefined) => !!meleeOf(id);

/** tuning (exported for the tests) */
export const MT = {
	/** hold click this long with the katana and the guard goes up */
	guardAfter: 0.16,
	guardSpeed: 0.55,
	sawSpeed: 0.62,
	/** a bullet sent back: at least this much damage */
	reflectDmg: 70,
	shockR: 220,
	shockDmg: 30,
	scytheHeal: 6,
	scytheKillHeal: 14,
	jabWindow: 0.7,
	upperDmg: 60,
	upperLift: 980,
	bakedT: 6,
	puffR: 95,
	dizzyT: 2.4,
	plungerT: 5,
	/** a blinded enemy's wild shot hurts you this much less */
	ffToYou: 0.25,
	spearSpeed: 1350,
	spearDmg: 150,
	whipPull: 520,
	/** the share of randoms with a knife who carry one of these instead */
	enemyChance: 0.6,
	/**
	 * swinging with the mouse (2026-12-01, the user: "jag vill inte klicka … man håller det i handen och så svingar man
	 * det bara åt det hållet som man vill"): the weapon follows the mouse round your shoulder (heavy ones lag behind),
	 * and moving it fast enough is a swing. Rad/s of the weapon to count as a swing, how far it must have swept, how
	 * fast it follows the mouse (× weight²), and the cursor must be this far from the shoulder (close in, tiny moves
	 * would be huge angles)
	 */
	flickSpeed: 7.5,
	flickMin: 0.55,
	follow: 26,
	flickNear: 34,
	/** a swing's power: 1 at flickSpeed, up to this much harder for a faster swing */
	flickMaxPow: 1.4
} as const;

/** an angle difference wrapped into -π … π */
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type MeleeSound = 'swing' | 'heavy' | 'slam' | 'saw' | 'sawhit' | 'deflect' | 'clang' | 'bonk' | 'whip' | 'yoink' | 'homerun' | 'stab' | 'reap' | 'jab' | 'upper' | 'puff' | 'plunge' | 'pop';

/** a swing's trail on screen: an arc round the shoulder (world angles), a thrust line, or a punch star */
export interface Trail {
	x: number;
	y: number;
	a0: number;
	a1: number;
	r: number;
	t: number;
	max: number;
	col: string;
	kind: 'arc' | 'thrust' | 'pow' | 'shock';
}
/** a whip lash: from the hand out to where it cracked */
export interface Lash {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	t: number;
	max: number;
}
export interface MeleeFx {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	max: number;
	r: number;
	col: string;
	kind: 'puff' | 'spark' | 'star' | 'chip';
	spin: number;
}

function hash(s: string) {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
function rand(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** the melee weapon lying in a level (the same one every time you play it) */
export function levelBlade(levelId: string): string {
	return MELEE_IDS[hash(levelId + ':blade') % MELEE_IDS.length];
}

/** how a fighter's melee swing looks this frame: an angle added to the aim (local: + = down / forward) and a reach push */
export function meleePose(f: Fighter, kit: MeleeKit | null, t: number): { a: number; recoil?: number } | null {
	if (!f.held) return null;
	const info = meleeOf(f.held.id);
	if (f.player && kit && info) {
		if (kit.guard) return { a: -1.25 };
		// swinging with the mouse: the weapon is where the mouse put it (a jab / thrust still pushes the hand out)
		const fol = kit.follow && Number.isFinite(kit.ang) ? f.facing * wrapA(kit.ang - f.aim) : null;
		if (info.key === 'chainsaw' && kit.sawing) return { a: (fol ?? 0.12) + Math.sin(t * 70) * 0.05, recoil: Math.sin(t * 90) * 0.4 };
		if (fol !== null && (kit.flickT > 0 || f.punch <= 0)) {
			const k = kit.flickT > 0 ? 1 - kit.flickT / info.swing : 1;
			const push = info.key === 'pitchfork' ? -9 : info.key === 'gloves' ? -5 : 0;
			return { a: fol, recoil: push * Math.sin(Math.min(1, k) * Math.PI) };
		}
	}
	if (f.punch <= 0) return null;
	const dur = f.player && info ? info.swing : 0.2;
	const k = 1 - Math.max(0, Math.min(1, f.punch / dur));
	const ease = 1 - (1 - k) * (1 - k);
	switch (f.player ? info?.key : undefined) {
		case 'gloves':
			return kit && kit.upper > 0 ? { a: 1.2 - ease * 2.6, recoil: -3 * Math.sin(k * Math.PI) } : { a: 0, recoil: -5 * Math.sin(k * Math.PI) };
		case 'pitchfork':
			return { a: 0, recoil: -9 * Math.sin(k * Math.PI) };
		case 'scythe':
			return { a: -Math.PI + ease * Math.PI * 2 };
		case 'chainsaw':
			return { a: 0.1 };
		case 'banhammer':
			return { a: -2.3 + ease * 3.1 };
		default:
			return { a: -1.8 + ease * 2.6 };
	}
}

export class MeleeKit {
	m: Mayhem;
	r: () => number;
	trails: Trail[] = [];
	lashes: Lash[] = [];
	fx: MeleeFx[] = [];
	/** the katana's guard is up (click held) */
	guard = false;
	/** the chainsaw is running (click held) */
	sawing = false;
	/** seconds the click has been held */
	#holdT = 0;
	/** the gloves' combo: jabs in a row, seconds since the last one, an uppercut showing */
	#jabs = 0;
	#jabT = 9;
	upper = 0;
	#sawSnd = 0;
	#sawNoise = 0;
	/** weapons whose hint was already shown this run */
	#told = new Set<string>();
	/** swinging with the mouse: on (a mouse, hands free), the weapon's world angle, its speed (rad/s), the swing showing */
	follow = false;
	ang = NaN;
	angV = 0;
	flickT = 0;
	/** where the current sweep started and which way it goes; a mouse swing's arc for the trail */
	#from = 0;
	#dir = 0;
	#sweep: { a0: number; a1: number } | null = null;

	constructor(m: Mayhem, seed: number) {
		this.m = m;
		this.r = rand(seed ^ 0x6b1ade);
	}

	#ev(k: MeleeSound) {
		this.m.events.push({ t: 'melee', k });
	}

	#pop(x: number, y: number, text: string, tone: 'gun' | 'combo' | 'stealth' | 'heal' | 'info' = 'combo') {
		this.m.popups.push({ x, y, text, t: 0, tone });
	}

	#fx(x: number, y: number, vx: number, vy: number, life: number, r: number, col: string, kind: MeleeFx['kind']) {
		if (this.fx.length > 360) this.fx.shift();
		this.fx.push({ x, y, vx, vy, life, max: life, r, col, kind, spin: (this.r() - 0.5) * 10 });
	}

	/** the special melee weapon in your hands, if any */
	get info(): MeleeInfo | undefined {
		const p = this.m.player;
		return p.hp > 0 ? meleeOf(p.held?.id) : undefined;
	}

	/** the shoulder the swings turn round (the engine's shoulder point, near enough) */
	#shoulder(f: Fighter) {
		return { x: f.x + f.facing * 6 * f.scale, y: f.y - 68 * f.scale };
	}

	/** your run speed: slower while guarding or sawing */
	speed(): number {
		return this.guard ? MT.guardSpeed : this.sawing ? MT.sawSpeed : 1;
	}

	/** what a random with a knife carries instead (or null = the knife) */
	enemyBlade(): string | null {
		return this.r() < MT.enemyChance ? MELEE_IDS[Math.floor(this.r() * MELEE_IDS.length)] : null;
	}

	/** the level's weapon: on a spot the level already uses for a gun or a burger (reachable), a third of the way in */
	place() {
		const L = this.m.level;
		const id = levelBlade(L.id);
		const spots = [...L.guns, ...L.burgers].map((s) => ({ x: s.x, y: s.y ?? FLOOR }));
		const want = L.start + (this.m.w - L.start) * 0.3;
		spots.sort((p, q) => Math.abs(p.x - want) - Math.abs(q.x - want));
		const s = spots.find((q) => Math.abs(q.x - L.start) > 120 && Math.abs(q.x - this.m.w / 2) > 60) ?? spots[0] ?? { x: L.start + 60, y: L.startY ?? FLOOR };
		const k: Pickup = { uid: this.m.uid++, x: s.x - 30, y: s.y - 40, vx: 0, vy: 1, gun: { id, ammo: 0 }, heal: 0, life: 1e9, spin: 0, onGround: false };
		this.m.pickups.push(k);
	}

	/** a weapon picked up (or started with): its name was already shown; say what it does, once a run */
	picked(id: string | undefined) {
		const info = meleeOf(id);
		if (!info || this.#told.has(info.id)) return;
		this.#told.add(info.id);
		const p = this.m.player;
		this.#pop(p.x, p.y - 96, info.blurb.toUpperCase(), 'info');
		if (!this.#told.has('swing')) {
			this.#told.add('swing');
			this.#pop(p.x, p.y - 112, 'SWING THE MOUSE TO HIT', 'info');
		}
	}

	reset() {
		this.guard = false;
		this.sawing = false;
		this.#holdT = 0;
		this.#jabs = 0;
		this.upper = 0;
		this.ang = NaN;
		this.angV = 0;
		this.flickT = 0;
		this.#dir = 0;
	}

	/** the player's melee input; false = not one of ours (the engine does its plain slash) */
	step(dt: number, inp: Input, press: (k: keyof Input) => boolean): boolean {
		const p = this.m.player;
		const info = this.info;
		this.#holdT = inp.fire ? this.#holdT + dt : 0;
		this.#jabT += dt;
		if (!info) {
			this.guard = false;
			this.sawing = false;
			return false;
		}
		const free = p.stance !== 'dive' && p.stance !== 'prone' && !p.sprint && !this.m.carry;
		this.guard = info.key === 'katana' && free && inp.fire && this.#holdT >= MT.guardAfter && p.punch <= 0.02;
		const flick = this.#track(dt, p, info, inp, free);
		// the chainsaw runs by itself when someone's in front of the blade (the mouse aims it), or while click is held
		this.sawing = info.key === 'chainsaw' && free && (inp.fire || (this.follow && this.#inFront(p, info)));
		if (info.key === 'chainsaw') {
			if (this.sawing && p.cool <= 0) this.#saw(p, info);
			return true;
		}
		if (p.cool <= 0 && !this.guard) {
			if (flick) {
				// a mouse swing: the trail follows the sweep, a faster one hits harder
				const pow = Math.min(MT.flickMaxPow, Math.max(0.85, Math.abs(this.angV) / MT.flickSpeed));
				this.#sweep = { a0: this.#from, a1: this.ang + this.#dir * 0.35 };
				this.flickT = info.swing;
				this.swing(p, { ...info, dmg: info.dmg * pow, knock: info.knock * Math.min(1.25, pow) });
				this.#sweep = null;
				this.#from = this.ang;
			} else if (press('fire')) this.swing(p, info);
		}
		return true;
	}

	/** the weapon follows the mouse round the shoulder; true = it's moving fast enough (and far enough) to be a swing */
	#track(dt: number, p: Fighter, info: MeleeInfo, inp: Input, free: boolean): boolean {
		this.flickT = Math.max(0, this.flickT - dt);
		this.follow = free && !inp.autoSwing;
		if (!this.follow || dt <= 0) {
			this.ang = NaN;
			this.#dir = 0;
			return false;
		}
		if (!Number.isFinite(this.ang)) this.ang = p.aim;
		const prev = this.ang;
		const k = Math.min(1, dt * MT.follow * info.weight * info.weight);
		this.ang = wrapA(this.ang + wrapA(p.aim - this.ang) * k);
		const v = wrapA(this.ang - prev) / dt;
		this.angV = v;
		const dir = Math.sign(v);
		if (Math.abs(v) < 2) this.#dir = 0;
		else if (dir !== this.#dir) {
			this.#dir = dir;
			this.#from = prev;
		}
		const s = this.#shoulder(p);
		const far = Math.hypot(inp.aimX - s.x, inp.aimY - s.y) > MT.flickNear;
		return far && this.#dir !== 0 && Math.abs(v) >= MT.flickSpeed && Math.abs(wrapA(this.ang - this.#from)) >= MT.flickMin;
	}

	/** someone alive within the weapon's reach in front of you */
	#inFront(p: Fighter, info: MeleeInfo) {
		const s = this.#shoulder(p);
		return this.m.enemies.some((e) => e.hp > 0 && Math.sign(e.x - p.x) === p.facing && Math.abs(e.x - p.x) < info.reach + 10 && Math.abs(e.y - 62 * e.scale - s.y) < info.arc);
	}

	/** one swing of a special weapon */
	swing(p: Fighter, info: MeleeInfo) {
		const m = this.m;
		p.cool = info.rate;
		p.punch = info.swing;
		const s = this.#shoulder(p);
		const local = (a: number) => p.aim + p.facing * a;
		const sw = this.#sweep;
		const arc = (a0: number, a1: number, r: number, max = 0.2) => this.trails.push({ x: s.x, y: s.y, a0: sw ? sw.a0 : local(a0), a1: sw ? sw.a0 + wrapA(sw.a1 - sw.a0) : local(a1), r, t: 0, max, col: info.col, kind: 'arc' });
		switch (info.key) {
			case 'knife': {
				// the combat knife (slot 3): a short quick stab, a little stun
				arc(-0.7, 0.5, info.reach * 0.9, 0.12);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -140, { stun: 0.25, flair: 'STABBED' });
				this.#ev(hits.length ? 'stab' : 'swing');
				break;
			}
			case 'katana': {
				arc(-1.6, 0.9, info.reach * 0.9, 0.16);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -260, { stun: 0.4, flair: 'SLICED' });
				this.#ev(hits.length ? 'stab' : 'swing');
				break;
			}
			case 'banhammer': {
				arc(-2.2, 0.8, info.reach * 0.95, 0.24);
				m.flair = 'BANNED';
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -420, { stun: 0.9, flair: 'BANNED' });
				this.#ev('heavy');
				if (p.onGround) this.#shock(p, info, hits);
				break;
			}
			case 'bat': {
				arc(-1.7, 1.0, info.reach * 0.95, 0.2);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -480, { stun: 1.4, fly: 1.6, flair: 'HOME RUN!' });
				for (const e of hits)
					if (e.hp > 0) {
						e.vx = p.facing * info.knock;
						e.vy = -460;
					}
				this.#ev(hits.length ? 'homerun' : 'swing');
				break;
			}
			case 'pan': {
				arc(-1.6, 0.9, info.reach * 0.9, 0.18);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -220, { stun: 0.4, flair: 'BONKED' });
				for (const e of hits)
					if (e.hp > 0) {
						e.dizzy = MT.dizzyT;
						this.#pop(e.x, e.y - 112 * e.scale, 'BONK!', 'combo');
					}
				this.#ev(hits.length ? 'bonk' : 'swing');
				break;
			}
			case 'whip':
				this.#lash(p, info);
				break;
			case 'pitchfork': {
				this.trails.push({ x: s.x, y: s.y, a0: p.aim, a1: p.aim, r: info.reach + 10, t: 0, max: 0.16, col: info.col, kind: 'thrust' });
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -200, { stun: 0.5, flair: 'SKEWERED' });
				if (hits.length >= 2) {
					m.score += 100 * hits.length;
					this.#pop(p.x + p.facing * 50, p.y - 118, `KEBAB ×${hits.length}`, 'combo');
				}
				this.#ev(hits.length ? 'stab' : 'swing');
				break;
			}
			case 'scythe': {
				this.trails.push({ x: s.x, y: s.y, a0: 0, a1: Math.PI * 2, r: info.reach * 0.95, t: 0, max: 0.3, col: info.col, kind: 'arc' });
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -300, { round: true, stun: 0.5, flair: 'REAPED' });
				const kills = hits.filter((e) => e.hp <= 0).length;
				const heal = hits.length * MT.scytheHeal + kills * MT.scytheKillHeal;
				if (heal && p.hp < p.maxHp) {
					const got = Math.min(p.maxHp - p.hp, heal);
					p.hp += got;
					this.#pop(p.x, p.y - 112, `+${Math.round(got)} HP`, 'heal');
					for (let i = 0; i < 8; i++) this.#fx(p.x + (this.r() - 0.5) * 30, p.y - 40 - this.r() * 40, (this.r() - 0.5) * 40, -60 - this.r() * 60, 0.8, 2.2, '#b98cff', 'spark');
				}
				this.#ev(hits.length ? 'reap' : 'swing');
				break;
			}
			case 'gloves':
				this.#jab(p, info);
				break;
			case 'holkclub': {
				arc(-1.7, 0.9, info.reach * 0.9, 0.2);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -240, { stun: 0.5, flair: 'BAKED' });
				if (hits.length) {
					const hx = p.x + p.facing * info.reach * 0.75, hy = p.y - 60;
					this.#puff(hx, hy);
				}
				this.#ev(hits.length ? 'puff' : 'swing');
				break;
			}
			case 'plunger': {
				arc(-1.4, 0.7, info.reach * 0.9, 0.16);
				const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -160, { stun: 0.3, flair: 'PLUNGED' });
				for (const e of hits)
					if (e.hp > 0) {
						e.plunger = MT.plungerT;
						this.#pop(e.x, e.y - 112 * e.scale, 'BLIND!', 'combo');
					}
				this.#ev(hits.length ? 'plunge' : 'swing');
				break;
			}
			case 'chainsaw':
				this.#saw(p, info);
				break;
		}
	}

	/** the Ban Hammer hits the floor: a shockwave along the ground knocks everyone near over; cracked walls break */
	#shock(p: Fighter, info: MeleeInfo, hit: Fighter[]) {
		const m = this.m;
		const hx = p.x + p.facing * info.reach * 0.8;
		m.shake = Math.max(m.shake, 11);
		this.#ev('slam');
		this.trails.push({ x: hx, y: p.y, a0: 0, a1: 0, r: MT.shockR, t: 0, max: 0.45, col: info.col, kind: 'shock' });
		for (let i = 0; i < 16; i++) this.#fx(hx + (this.r() - 0.5) * 30, p.y - 2, (this.r() - 0.5) * 420, -120 - this.r() * 320, 0.9, 1.8 + this.r() * 2.4, i % 2 ? '#8a7a66' : '#c9b89a', 'chip');
		for (const e of [...m.enemies]) {
			if (e.hp <= 0 || hit.includes(e) || !e.onGround || Math.abs(e.y - p.y) > 40) continue;
			const d = Math.abs(e.x - hx);
			if (d > MT.shockR) continue;
			const k = 1 - d / MT.shockR;
			const dir = e.x < hx ? -1 : 1;
			e.vx += dir * 300 * k;
			e.vy = -420 * k - 200;
			e.stun = Math.max(e.stun, 1.1);
			e.asleep = false;
			m.flair = 'BANNED';
			m.hurtBy(e, MT.shockDmg * k + 10, false, dir * 300 * k, -420 * k);
		}
		m.crack(hx, p.y - 40, 70);
		m.noise(p.x, p.y, 520);
	}

	/** one tick of the chainsaw (held click) */
	#saw(p: Fighter, info: MeleeInfo) {
		const m = this.m;
		p.cool = info.rate;
		p.punch = info.swing;
		const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -40, { stun: 0.25, flair: 'SAWED' });
		const tip = { x: p.x + Math.cos(p.aim) * 50, y: p.y - 68 + Math.sin(p.aim) * 50 };
		for (const e of hits) {
			e.vx *= 0.2;
			for (let i = 0; i < 5; i++) m.parts.push({ x: e.x - p.facing * 4, y: e.y - 55 * e.scale + (this.r() - 0.5) * 20, vx: -p.facing * (80 + this.r() * 260), vy: -this.r() * 320, life: 1.2, max: 1.2, kind: 'ketchup', r: 2 + this.r() * 2.5 });
		}
		if (this.r() < 0.6) this.#fx(tip.x, tip.y, (this.r() - 0.5) * 260, -this.r() * 200, 0.25, 1.4, '#ffd27a', 'spark');
		this.#sawSnd -= info.rate;
		if (this.#sawSnd <= 0) {
			this.#sawSnd = 0.13;
			this.#ev(hits.length ? 'sawhit' : 'saw');
		}
		this.#sawNoise -= info.rate;
		if (this.#sawNoise <= 0) {
			this.#sawNoise = 0.4;
			m.noise(p.x, p.y, 380);
		}
	}

	/** the whip: the nearest one within reach in front gets their gun yanked away and is pulled to you */
	#lash(p: Fighter, info: MeleeInfo) {
		const m = this.m;
		const s = this.#shoulder(p);
		let best: Fighter | null = null;
		let bd = info.reach + 12;
		for (const e of m.enemies) {
			if (e.hp <= 0) continue;
			const dx = e.x - p.x;
			if (Math.sign(dx) !== p.facing && Math.abs(dx) > 10) continue;
			const dy = e.y - 68 * e.scale - s.y;
			if (Math.abs(dy) > info.arc + 20) continue;
			const d = Math.abs(dx);
			if (d < bd && m.clearLine(s.x, s.y, e.x, e.y - 60 * e.scale)) {
				bd = d;
				best = e;
			}
		}
		const to = best ? { x: best.x, y: best.y - 62 * best.scale } : { x: s.x + Math.cos(p.aim) * info.reach, y: s.y + Math.sin(p.aim) * info.reach };
		this.lashes.push({ x0: s.x, y0: s.y, x1: to.x, y1: to.y, t: 0, max: 0.24 });
		this.#ev('whip');
		for (let i = 0; i < 6; i++) this.#fx(to.x, to.y, (this.r() - 0.5) * 220, (this.r() - 0.5) * 220, 0.25, 1.4, '#fff4d0', 'spark');
		if (!best) return;
		const e = best;
		const dir = p.x < e.x ? -1 : 1;
		// yoink: their gun flies over to you
		if (e.held) {
			const gun = e.held;
			e.held = null;
			const fly = 0.5;
			m.pickups.push({ uid: m.uid++, x: e.x, y: e.y - 50 * e.scale, vx: ((p.x - e.x) / fly) * 0.85, vy: -380, gun, heal: 0, life: 30, spin: 14, onGround: false });
			this.#pop(e.x, e.y - 116 * e.scale, 'YOINK!', 'combo');
			this.#ev('yoink');
		}
		e.vx = dir * MT.whipPull;
		e.vy = -240;
		e.stun = Math.max(e.stun, 0.9);
		e.asleep = false;
		m.flair = 'WHIPPED';
		m.hurtBy(e, info.dmg, false, dir * 200, -200);
	}

	/** the gloves: jab, jab, UPPERCUT */
	#jab(p: Fighter, info: MeleeInfo) {
		const m = this.m;
		this.#jabs = this.#jabT < MT.jabWindow ? this.#jabs + 1 : 1;
		this.#jabT = 0;
		const s = this.#shoulder(p);
		const fist = { x: s.x + Math.cos(p.aim) * 30, y: s.y + Math.sin(p.aim) * 30 };
		if (this.#jabs % 3 === 0) {
			this.upper = 0.3;
			p.cool = 0.32;
			p.punch = 0.3;
			const hits = m.strike(p, info.reach + 4, info.arc + 10, MT.upperDmg, 60, -MT.upperLift, { stun: 1.3, flair: 'K.O.!' });
			for (const e of hits) if (e.hp > 0) this.#pop(e.x, e.y - 118 * e.scale, 'UPPERCUT!', 'combo');
			this.trails.push({ x: fist.x, y: fist.y, a0: 0, a1: 0, r: 16, t: 0, max: 0.22, col: info.col, kind: 'pow' });
			this.#ev('upper');
			return;
		}
		const hits = m.strike(p, info.reach, info.arc, info.dmg, info.knock, -160, { stun: 0.25, flair: 'K.O.!' });
		if (hits.length) this.trails.push({ x: fist.x, y: fist.y, a0: 0, a1: 0, r: 10, t: 0, max: 0.14, col: info.col, kind: 'pow' });
		this.#ev(hits.length ? 'jab' : 'swing');
	}

	/** the Big Holk Club's smoke: everyone in it gets baked (forgets you, wanders, coughs) */
	#puff(x: number, y: number) {
		const m = this.m;
		for (const e of m.enemies) {
			if (e.hp <= 0 || Math.hypot(e.x - x, e.y - 50 * e.scale - y) > MT.puffR) continue;
			if (!e.baked) this.#pop(e.x, e.y - 104 * e.scale, 'BAKED', 'heal');
			e.baked = MT.bakedT;
		}
		for (let i = 0; i < 14; i++) {
			const a = this.r() * Math.PI * 2;
			this.#fx(x + Math.cos(a) * 14, y + Math.sin(a) * 10, Math.cos(a) * (30 + this.r() * 50), Math.sin(a) * 30 - 30, 1.6 + this.r() * 0.8, 10 + this.r() * 12, i % 3 ? '#a8ffbc' : '#6dff8a', 'puff');
		}
	}

	/**
	 * An enemy bullet (or a blinded enemy's wild shot) about to reach you: the katana's guard (or a slash) sends it back
	 * at the shooter, the pan stops it, the bat bats rockets and thrown guns back during a swing. True = it's dealt with.
	 */
	block(b: Bullet, x0: number, y0: number): boolean {
		const m = this.m;
		const p = m.player;
		const info = this.info;
		if (!info || p.hp <= 0 || (b.mine && !b.ff)) return false;
		if (p.stance === 'dive' || p.stance === 'prone' || p.sprint) return false;
		const k = info.key;
		if (k !== 'katana' && k !== 'pan' && k !== 'bat') return false;
		// it must come at your front
		if (Math.sign(b.vx) !== -p.facing) return false;
		const reach = k === 'bat' ? 44 : 14;
		const sx = p.x + p.facing * reach * p.scale;
		const before = (x0 - sx) * p.facing, after = (b.x - sx) * p.facing;
		if (!(before >= -2 && after <= 2)) return false;
		const yc = b.x === x0 ? b.y : y0 + ((b.y - y0) * (sx - x0)) / (b.x - x0);
		const top = p.y - 100 * p.scale;
		if (k === 'katana') {
			if (!this.guard && p.punch <= 0) return false;
			if (yc < top || yc > p.y - (this.guard ? 2 : 26)) return false;
			if (b.kind !== 'bullet' && b.kind !== 'rocket') return false;
			this.#reflect(b, sx, yc, true);
			this.#ev('deflect');
			if (this.r() < 0.35) this.#pop(p.x + p.facing * 20, p.y - 112, 'DEFLECTED!', 'combo');
			return true;
		}
		if (k === 'pan') {
			if (b.kind !== 'bullet' || yc < top || yc > p.y - 38 * p.scale) return false;
			b.life = 0;
			for (let i = 0; i < 6; i++) this.#fx(sx, yc, p.facing * (60 + this.r() * 200), (this.r() - 0.5) * 240, 0.3, 1.4, '#ffe9b0', 'spark');
			this.#ev('clang');
			return true;
		}
		// the bat: early in a swing it hits rockets, thrown guns and bullets back where you aim
		if (p.punch < info.swing * 0.35 || yc < top || yc > p.y - 10) return false;
		if (b.kind !== 'rocket' && b.kind !== 'thrown' && b.kind !== 'bullet') return false;
		this.#reflect(b, sx, yc, false);
		if (b.kind === 'rocket') this.#pop(p.x + p.facing * 30, p.y - 120, 'HOME RUN!', 'combo');
		this.#ev('homerun');
		return true;
	}

	/** send a bullet back: at its shooter (katana) or where you aim (bat); it's yours now and hits hard */
	#reflect(b: Bullet, x: number, y: number, atShooter: boolean) {
		const m = this.m;
		const p = m.player;
		const sp = Math.max(600, Math.hypot(b.vx, b.vy) * 1.2);
		const shooter = atShooter ? m.enemies.find((e) => e.uid === b.from && e.hp > 0) : undefined;
		const ang = shooter ? Math.atan2(shooter.y - 66 * shooter.scale - y, shooter.x - x) : p.aim;
		b.x = x + Math.cos(ang) * 4;
		b.y = y + Math.sin(ang) * 4;
		b.vx = Math.cos(ang) * sp;
		b.vy = Math.sin(ang) * sp - (b.kind === 'thrown' ? 120 : 0);
		b.mine = true;
		b.ff = false;
		b.from = p.uid;
		b.hit = [];
		b.dmg = Math.max(MT.reflectDmg, b.dmg * 6);
		b.deflected = true;
		b.life = Math.max(b.life, 1.4);
		for (let i = 0; i < 7; i++) this.#fx(x, y, (this.r() - 0.5) * 300, (this.r() - 0.5) * 300, 0.25, 1.5, '#dff6ff', 'spark');
	}

	/** an enemy's AI asks: blinded by a plunger / dizzy from a pan? (true = skip the normal turn) */
	daze(e: Fighter, dt: number): boolean {
		const m = this.m;
		if ((e.plunger ?? 0) > 0) {
			e.plunger! -= dt;
			e.asleep = false;
			e.charge = 0;
			// stumbles about, turning now and then, waving the gun round and firing at nothing in particular
			if (this.r() < dt * 1.1) e.facing = (e.facing === 1 ? -1 : 1) as 1 | -1;
			if (e.stun <= 0) e.vx += (e.facing * 80 - e.vx) * Math.min(1, dt * 4);
			e.walk += dt * 5;
			e.aim = (e.facing > 0 ? 0 : Math.PI) + Math.sin(m.t * 4.2 + e.uid) * 0.8;
			if (e.cool <= 0 && e.stun <= 0 && this.r() < dt * 4) {
				m.shootWild(e);
				e.cool = Math.max(e.cool, 0.25 + this.r() * 0.5);
			}
			if (e.plunger! <= 0) {
				e.plunger = 0;
				this.#pop(e.x, e.y - 110 * e.scale, 'POP!', 'combo');
				this.#ev('pop');
			}
			return true;
		}
		if ((e.dizzy ?? 0) > 0) {
			e.dizzy! -= dt;
			e.asleep = false;
			e.charge = 0;
			if (e.stun <= 0) e.vx += (Math.sin(m.t * 3 + e.uid) * 40 - e.vx) * Math.min(1, dt * 5);
			e.aim = (e.facing > 0 ? 0.7 : Math.PI - 0.7) + Math.sin(m.t * 6 + e.uid) * 0.3;
			if (e.dizzy! < 0) e.dizzy = 0;
			return true;
		}
		return false;
	}

	/** a thrown Pitchfork flies like a spear */
	spear(f: Fighter): boolean {
		return f.player && meleeOf(f.held?.id)?.key === 'pitchfork';
	}

	/** what a kill by this bullet is called in the popup */
	flairOf(b: Bullet): string {
		return b.deflected ? 'RETURN TO SENDER' : b.spear ? 'SKEWERED' : b.ff ? 'FRIENDLY FIRE' : '';
	}

	/** once a frame: trails, lashes, smoke and sparks age */
	world(dt: number) {
		if (!this.info) {
			this.guard = false;
			this.sawing = false;
		}
		if (this.upper > 0) this.upper -= dt;
		for (const t of this.trails) t.t += dt;
		this.trails = this.trails.filter((t) => t.t < t.max);
		for (const l of this.lashes) l.t += dt;
		this.lashes = this.lashes.filter((l) => l.t < l.max);
		for (const f of this.fx) {
			f.life -= dt;
			f.x += f.vx * dt;
			f.y += f.vy * dt;
			if (f.kind === 'puff') {
				f.vx *= 1 - Math.min(1, dt * 1.5);
				f.vy -= 10 * dt;
				f.r += 8 * dt;
			} else f.vy += (f.kind === 'chip' ? 1100 : 500) * dt;
		}
		this.fx = this.fx.filter((f) => f.life > 0);
	}
}

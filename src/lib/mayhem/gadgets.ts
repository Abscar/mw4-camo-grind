/**
 * Abscars Madness' gadgets (2026-11-29, the user: "lägg till lite fler vapen … som vi inte har från COD … typ bundle
 * of throwing knives … rocket boots och grejer … bara låt fantasin flöda … gå crazy"). Our own made-up toys, found
 * as glowing crates in every level (two per level) and dropped by enemies now and then (a juggernaut always).
 *
 * One gadget slot (key T / touch GADGET): walking over a crate fills an empty slot (or tops up the same gadget);
 * a different one needs E (pick) to swap, and the old one drops. Rocket Boots don't take the slot: they are fuel,
 * and holding jump in the air burns it to fly.
 *
 * Pure game logic like engine.ts (no DOM); gadgetArt.ts draws it, sound.ts plays the 'gadget' events.
 * The engine calls: `step` (player input, in #playerStep), `world` (after its own world step), `daze` + `lure`
 * (in each enemy's AI), `onKill` (drops) and `place` (the crates at the start).
 */
import type { Fighter, Mayhem, Pickup } from './engine.ts';
import { FLOOR } from './levels.ts';

export type GadgetId = 'knives' | 'boots' | 'boomerang' | 'tesla' | 'disco' | 'hole' | 'cloud' | 'burger' | 'chicken';

export interface GadgetInfo {
	id: GadgetId;
	name: string;
	/** what the crate's label / the HUD says it does */
	blurb: string;
	/** uses in a crate (boots: seconds of fuel) */
	uses: number;
	/** the most you can carry */
	max: number;
	/** its glow */
	col: string;
}

/** Never rename an id: nothing stores them yet, but check scripts and the art key on them. */
export const GADGETS: readonly GadgetInfo[] = [
	{ id: 'knives', name: 'Knife Bundle', blurb: '5 knives in a fan', uses: 3, max: 6, col: '#dfe8f2' },
	{ id: 'boots', name: 'Rocket Boots', blurb: 'hold jump in the air to fly', uses: 6, max: 10, col: '#ff7a2a' },
	{ id: 'boomerang', name: 'Boomerang Machete', blurb: 'cuts through all, comes back', uses: 1, max: 1, col: '#ffd23a' },
	{ id: 'tesla', name: 'Tesla Glove', blurb: 'lightning that chains', uses: 8, max: 16, col: '#7ad8ff' },
	{ id: 'disco', name: 'Disco Bomb', blurb: 'everyone near it dances', uses: 2, max: 4, col: '#ff5cd0' },
	{ id: 'hole', name: 'Black Hole', blurb: 'sucks them in, then pops', uses: 2, max: 4, col: '#a070ff' },
	{ id: 'cloud', name: 'Holk Cloud', blurb: 'they get baked and forget you', uses: 2, max: 4, col: '#6dff8a' },
	{ id: 'burger', name: 'Burger Bazooka', blurb: 'bouncing exploding burgers', uses: 5, max: 10, col: '#ffb040' },
	{ id: 'chicken', name: 'Rubber Chicken', blurb: 'a decoy they all shoot at, then boom', uses: 2, max: 4, col: '#ffe14a' }
];
export const GADGET_IDS = GADGETS.map((g) => g.id);
export const GADGET_BY_ID = new Map(GADGETS.map((g) => [g.id, g] as const));

/** tuning (exported for the tests) */
export const G = {
	grav: 1700,
	bootsThrust: 3400,
	bootsTop: -360,
	knifeFan: 5,
	knifeSpread: 0.16,
	teslaReach: 330,
	teslaJump: 210,
	teslaChain: 5,
	teslaDmg: 80,
	discoR: 300,
	discoT: 6,
	holeR: 300,
	holeT: 2.4,
	cloudR: 160,
	cloudT: 8,
	chickenT: 8,
	chickenHp: 160,
	chickenLure: 480,
	boomOut: 0.42,
	boomDmg: 90,
	dropChance: 0.08
} as const;

export type GadgetSound = 'use' | 'zap' | 'beat' | 'squawk' | 'boing' | 'whoosh' | 'suck' | 'puff' | 'thrust' | 'get' | 'catch' | 'bawk';

export interface Slot {
	id: GadgetId;
	uses: number;
}

export type ShotKind = 'boomerang' | 'disco' | 'hole' | 'cloud' | 'burger' | 'chicken';
export interface Shot {
	kind: ShotKind;
	x: number;
	y: number;
	vx: number;
	vy: number;
	t: number;
	onGround: boolean;
	bounces: number;
	/** who this pass already hit (boomerang) */
	hit: number[];
	/** boomerang on its way back */
	back: boolean;
	/** chicken: hit points, the next squawk, which way it walks */
	hp: number;
	next: number;
	dir: 1 | -1;
	gone: boolean;
}

export interface Field {
	kind: 'disco' | 'hole' | 'cloud';
	x: number;
	y: number;
	t: number;
	life: number;
	r: number;
	next: number;
}

export interface Zap {
	pts: { x: number; y: number }[];
	t: number;
}

/** colourful bits only gadgets make: confetti, feathers, sesame, flames, green smoke, sparks */
export interface Fx {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	max: number;
	r: number;
	col: string;
	kind: 'dot' | 'feather' | 'flame' | 'puff' | 'spark';
	spin: number;
}

/** a small seeded random (its own stream, so gadgets never change the engine's random rolls) */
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

const hash = (s: string) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};

/** which two gadgets a level's crates hold (fixed per level, so every gadget turns up somewhere) */
export function levelGadgets(levelId: string): [GadgetId, GadgetId] {
	const n = GADGET_IDS.length;
	const h = hash(levelId);
	const a = h % n;
	const b = (a + 1 + ((h >>> 8) % (n - 1))) % n;
	return [GADGET_IDS[a], GADGET_IDS[b]];
}

const CONFETTI = ['#ff5cd0', '#ffd23a', '#5ce1ff', '#6dff8a', '#ff6a3a', '#b98cff'];

export class Gadgets {
	m: Mayhem;
	r: () => number;
	slot: Slot | null = null;
	/** Rocket Boots fuel, in seconds */
	fuel = 0;
	/** burning fuel this frame (the flames) */
	thrust = false;
	shots: Shot[] = [];
	fields: Field[] = [];
	zaps: Zap[] = [];
	fx: Fx[] = [];
	/** the crate you're standing on that needs a swap (for the hint) */
	near: Pickup | null = null;
	cool = 0;
	#thrustSnd = 0;

	constructor(m: Mayhem, seed: number) {
		this.m = m;
		this.r = rand(seed ^ 0x51ed27);
	}

	get info() {
		return this.slot ? GADGET_BY_ID.get(this.slot.id)! : null;
	}

	#ev(k: GadgetSound) {
		this.m.events.push({ t: 'gadget', k });
	}

	#pop(x: number, y: number, text: string, tone: 'gun' | 'combo' | 'stealth' | 'heal' = 'gun') {
		this.m.popups.push({ x, y, text, t: 0, tone });
	}

	/** a crate lying in the level */
	crate(id: GadgetId, x: number, y: number, vy = 0): Pickup {
		const k: Pickup = { uid: this.m.uid++, x, y, vx: 0, vy, gun: null, heal: 0, life: 1e9, spin: 0, onGround: vy === 0, gadget: id };
		this.m.pickups.push(k);
		return k;
	}

	/** two crates per level: a little way in from the start, and around the middle */
	place() {
		const L = this.m.level;
		// speedrun levels: no gadgets, everyone runs the same course with the same moves (levels.ts SPEEDRUN)
		if (L.speedrun) return;
		const [a, b] = levelGadgets(L.id);
		const sy = L.startY ?? FLOOR;
		this.crate(a, Math.min(this.m.w - 30, L.start + 90), sy - 40, 1);
		// the middle crate sits on a spot the level already uses for a gun or a burger (those are reachable), else drops in mid-level
		const spots = [...L.guns, ...L.burgers].map((s) => ({ x: s.x, y: s.y ?? FLOOR }));
		const mid = this.m.w / 2;
		spots.sort((p, q) => Math.abs(p.x - mid) - Math.abs(q.x - mid));
		const s = spots.find((q) => Math.abs(q.x - L.start) > 200) ?? { x: mid, y: FLOOR };
		this.crate(b, s.x + 34, s.y - 40, 1);
	}

	/** a kill can drop a crate (a juggernaut always does) */
	onKill(f: Fighter) {
		if (this.m.level.speedrun) return;
		if (f.kind === 'jugg' || this.r() < G.dropChance) this.crate(GADGET_IDS[Math.floor(this.r() * GADGET_IDS.length)], f.x, f.y - 50, -320);
	}

	#give(id: GadgetId, uses: number) {
		const info = GADGET_BY_ID.get(id)!;
		const p = this.m.player;
		if (id === 'boots') {
			this.fuel = Math.min(info.max, this.fuel + uses);
			this.#pop(p.x, p.y - 112, `ROCKET BOOTS · HOLD JUMP IN THE AIR`, 'combo');
		} else if (this.slot?.id === id) {
			this.slot.uses = Math.min(info.max, this.slot.uses + uses);
			this.#pop(p.x, p.y - 112, `${info.name.toUpperCase()} ×${this.slot.uses}`, 'combo');
		} else {
			this.slot = { id, uses };
			this.#pop(p.x, p.y - 112, `${info.name.toUpperCase()}!`, 'combo');
		}
		this.#ev('get');
		for (let i = 0; i < 14; i++) this.#fx(p.x, p.y - 40, (this.r() - 0.5) * 300, -this.r() * 320, 0.8, 2, info.col, 'spark');
	}

	#fx(x: number, y: number, vx: number, vy: number, life: number, r: number, col: string, kind: Fx['kind']) {
		if (this.fx.length > 420) this.fx.shift();
		this.fx.push({ x, y, vx, vy, life, max: life, r, col, kind, spin: (this.r() - 0.5) * 12 });
	}

	/**
	 * The player's part of a frame: boots, picking up crates, using the slot.
	 * Returns true when the pick key was used here (a swap), so the engine doesn't also pick up a gun with it.
	 */
	step(dt: number, inp: { jump: boolean }, press: (k: 'pick' | 'gadget') => boolean, armed: boolean): boolean {
		const m = this.m;
		const p = m.player;
		this.cool -= dt;
		this.thrust = false;
		this.near = null;
		if (p.hp <= 0 || m.complete) return false;

		// Rocket Boots: hold jump in the air once the jump has slowed down (so normal jumps feel the same)
		if (this.fuel > 0 && !p.onGround && inp.jump && p.vy > -140 && p.stance !== 'dive' && p.stance !== 'prone' && p.dashT <= 0) {
			p.vy = Math.max(G.bootsTop, p.vy - G.bootsThrust * dt);
			p.boost = Math.max(p.boost, 0.05);
			this.fuel = Math.max(0, this.fuel - dt);
			this.thrust = true;
			this.#thrustSnd -= dt;
			if (this.#thrustSnd <= 0) {
				this.#thrustSnd = 0.11;
				this.#ev('thrust');
			}
			for (const side of [-5, 5])
				for (let i = 0; i < 2; i++) this.#fx(p.x + side + (this.r() - 0.5) * 3, p.y, (this.r() - 0.5) * 50, 200 + this.r() * 220, 0.28, 2.5 + this.r() * 2, this.r() < 0.4 ? '#fff2a0' : '#ff7a2a', 'flame');
			if (this.fuel <= 0) this.#pop(p.x, p.y - 112, 'OUT OF ROCKET FUEL');
		}

		// crates: walk over one to take it; a different gadget than yours needs the pick key (a swap)
		let ate = false;
		for (const k of m.pickups) {
			if (!k.gadget || k.life <= 0) continue;
			if (Math.abs(k.x - p.x) > 26 || k.y < p.y - 100 || k.y > p.y + 14) continue;
			const info = GADGET_BY_ID.get(k.gadget)!;
			const fits = k.gadget === 'boots' || !this.slot || this.slot.id === k.gadget;
			if (fits) {
				this.#give(k.gadget, info.uses);
				k.life = 0;
			} else if (press('pick') && !ate) {
				const old = this.slot!;
				const left = this.crate(old.id, p.x - p.facing * 10, p.y - 50, -260);
				left.vx = -p.facing * 80;
				left.uses = old.uses;
				this.slot = null;
				this.#give(k.gadget, k.uses ?? info.uses);
				k.life = 0;
				ate = true;
			} else this.near = k;
		}

		if (press('gadget') && this.slot && armed && this.cool <= 0) this.#use();
		return ate;
	}

	#use() {
		const m = this.m;
		const p = m.player;
		const slot = this.slot!;
		const mz = m.muzzle(p);
		const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
		const shot = (kind: ShotKind, sp: number, up: number): Shot => {
			const s: Shot = { kind, x: mz.x, y: mz.y, vx: ca * sp + p.vx * 0.3, vy: sa * sp - up, t: 0, onGround: false, bounces: 0, hit: [], back: false, hp: G.chickenHp, next: 0.5, dir: p.facing, gone: false };
			this.shots.push(s);
			return s;
		};
		this.cool = 0.3;
		p.punch = 0.16;
		switch (slot.id) {
			case 'knives':
				for (let i = 0; i < G.knifeFan; i++) m.knifeAt(p.aim + (i - (G.knifeFan - 1) / 2) * G.knifeSpread);
				this.#pop(p.x, p.y - 112, 'KNIFE STORM', 'stealth');
				this.#ev('whoosh');
				this.cool = 0.45;
				break;
			case 'tesla':
				this.#tesla(mz);
				this.cool = 0.32;
				break;
			case 'boomerang':
				shot('boomerang', 900, 0);
				this.#ev('whoosh');
				break;
			case 'burger':
				shot('burger', 640, 140);
				this.#ev('boing');
				m.shake = Math.max(m.shake, 4);
				p.vx -= ca * 90;
				this.cool = 0.5;
				break;
			default:
				shot(slot.id as ShotKind, 560, 220);
				this.#ev('use');
		}
		m.stats.shots++;
		// the boomerang comes back to fill the slot again; everything else is used up
		if (slot.id === 'boomerang' || --slot.uses <= 0) this.slot = null;
	}

	#tesla(from: { x: number; y: number }) {
		const m = this.m;
		const p = m.player;
		const ax = from.x + Math.cos(p.aim) * 400, ay = from.y + Math.sin(p.aim) * 400;
		// the first one: the enemy closest to where you aim, within reach and in sight
		let best: Fighter | null = null, bd = Infinity;
		for (const e of m.enemies) {
			if (e.hp <= 0) continue;
			const ex = e.x, ey = e.y - 50 * e.scale;
			const d = Math.hypot(ex - from.x, ey - from.y);
			if (d > G.teslaReach || !m.clearLine(from.x, from.y, ex, ey)) continue;
			// in front of the aim counts more than behind it
			const along = (ex - from.x) * Math.cos(p.aim) + (ey - from.y) * Math.sin(p.aim);
			const score = Math.hypot(ex - ax, ey - ay) - Math.max(0, along) * 0.3;
			if (score < bd) {
				bd = score;
				best = e;
			}
		}
		const pts = [{ x: from.x, y: from.y }];
		this.#ev('zap');
		if (!best) {
			pts.push({ x: from.x + Math.cos(p.aim) * 160, y: from.y + Math.sin(p.aim) * 160 });
			this.zaps.push({ pts, t: 0.25 });
			return;
		}
		const hit: Fighter[] = [];
		let cur: Fighter | null = best;
		let dmg: number = G.teslaDmg;
		while (cur && hit.length < G.teslaChain) {
			hit.push(cur);
			const c: Fighter = cur;
			const cx = c.x, cy = c.y - 50 * c.scale;
			pts.push({ x: cx, y: cy });
			c.stun = Math.max(c.stun, 0.8);
			c.vx += (c.x < p.x ? -1 : 1) * 120;
			for (let i = 0; i < 8; i++) this.#fx(cx, cy, (this.r() - 0.5) * 360, (this.r() - 0.5) * 360, 0.35, 1.6, this.r() < 0.5 ? '#ffffff' : '#7ad8ff', 'spark');
			if (hit.length > 1) m.label = 'CHAIN LIGHTNING';
			m.hurtBy(c, dmg, false, (c.x < p.x ? -1 : 1) * 160, -140);
			dmg *= 0.85;
			let next: Fighter | null = null, nd: number = G.teslaJump;
			for (const e of m.enemies) {
				if (e.hp <= 0 || hit.includes(e)) continue;
				const d = Math.hypot(e.x - cx, e.y - 50 * e.scale - cy);
				if (d < nd) {
					nd = d;
					next = e;
				}
			}
			cur = next;
		}
		this.zaps.push({ pts, t: 0.3 });
		if (hit.length >= 3) this.#pop(p.x, p.y - 124, `×${hit.length} CHAIN`, 'combo');
	}

	/** a projectile under gravity that bounces off walls / the floor / platforms; true = it touched something this step */
	#move(s: Shot, dt: number, grav: number, bounce: number): boolean {
		const m = this.m;
		const px = s.x, py = s.y;
		s.vy += G.grav * grav * dt;
		s.x += s.vx * dt;
		s.y += s.vy * dt;
		let touched = false;
		for (const b of m.solids()) {
			if (s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h) {
				if (py <= b.y) {
					s.y = b.y - 0.5;
					s.vy = -Math.abs(s.vy) * bounce;
				} else {
					s.x = px;
					s.vx = -s.vx * bounce;
				}
				touched = true;
			}
		}
		if (s.vy > 0) {
			let land = Infinity;
			if (m.groundAt(s.x) && py <= FLOOR && s.y >= FLOOR) land = FLOOR;
			for (const pl of m.plats) if (py <= pl.y && s.y >= pl.y && s.x > pl.x && s.x < pl.x + pl.w) land = Math.min(land, pl.y);
			if (land < Infinity) {
				s.y = land - 0.5;
				s.vy = -Math.abs(s.vy) * bounce;
				s.vx *= 0.7;
				touched = true;
				if (Math.abs(s.vy) < 60) {
					s.vy = 0;
					s.onGround = true;
				}
			}
		}
		if (s.x < 4 || s.x > m.w - 4) {
			s.x = Math.max(4, Math.min(m.w - 4, s.x));
			s.vx = -s.vx * bounce;
			touched = true;
		}
		if (s.y > 700) s.gone = true;
		return touched;
	}

	/** the first living enemy whose body this point is in */
	#body(x: number, y: number, pad = 0): Fighter | null {
		for (const e of this.m.enemies) {
			if (e.hp <= 0) continue;
			if (Math.abs(x - e.x) < (13 + pad) * e.scale && y > e.y - (92 + pad) * e.scale && y < e.y + 4) return e;
		}
		return null;
	}

	/** the world's part of a frame: projectiles, fields, the chicken, lightning, the bits */
	world(dt: number) {
		const m = this.m;
		const p = m.player;
		for (const s of this.shots) {
			if (s.gone) continue;
			s.t += dt;
			switch (s.kind) {
				case 'boomerang': {
					if (!s.back) {
						s.x += s.vx * dt;
						s.y += s.vy * dt;
						const k = Math.max(0, 1 - 2.4 * dt);
						s.vx *= k;
						s.vy *= k;
						let wall = s.x < 4 || s.x > m.w - 4;
						for (const b of m.solids()) if (s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h) wall = true;
						if (s.t > G.boomOut || wall) {
							s.back = true;
							s.hit = [];
						}
					} else {
						// it flies home to your hand, through anything
						const tx = p.x, ty = p.y - 60;
						const d = Math.hypot(tx - s.x, ty - s.y) || 1;
						const sp = 760 + Math.min(500, s.t * 300);
						s.vx = ((tx - s.x) / d) * sp;
						s.vy = ((ty - s.y) / d) * sp;
						s.x += s.vx * dt;
						s.y += s.vy * dt;
						if (p.hp > 0 && d < 30) {
							s.gone = true;
							this.#ev('catch');
							if (!this.slot) this.slot = { id: 'boomerang', uses: 1 };
							else if (this.slot.id !== 'boomerang') this.crate('boomerang', p.x, p.y - 60, -200);
						}
					}
					for (const e of m.enemies) {
						if (e.hp <= 0 || s.hit.includes(e.uid)) continue;
						if (Math.abs(s.x - e.x) > 18 * e.scale || s.y < e.y - 96 * e.scale || s.y > e.y + 4) continue;
						s.hit.push(e.uid);
						const head = s.y < e.y - 74 * e.scale;
						if (e.asleep) m.label = 'SILENT SLICE';
						m.hurtBy(e, head ? G.boomDmg * 2 : G.boomDmg, head, Math.sign(s.vx || 1) * 260, -180);
						for (let i = 0; i < 6; i++) this.#fx(s.x, s.y, (this.r() - 0.5) * 300, -this.r() * 240, 0.3, 1.5, '#fff6c0', 'spark');
					}
					// lost: if it never makes it back, it drops where it is
					if (!s.gone && (s.t > 5 || p.hp <= 0)) {
						s.gone = true;
						this.crate('boomerang', s.x, Math.min(s.y, FLOOR - 40), -100);
					}
					break;
				}
				case 'burger': {
					const touched = this.#move(s, dt, 0.5, 0.72);
					if (touched && !s.onGround) {
						s.bounces++;
						this.#ev('boing');
					}
					const e = this.#body(s.x, s.y, 4);
					if (e || s.bounces > 3 || s.onGround || s.t > 2.8) this.#burgerBoom(s);
					break;
				}
				case 'chicken': {
					if (!s.onGround) {
						this.#move(s, dt, 1, 0.35);
						if (s.onGround) this.#pop(s.x, s.y - 40, 'BAWK!', 'combo');
						break;
					}
					// waddles back and forth, squawking, while they all shoot at it
					const nx = s.x + s.dir * 55 * dt;
					const blocked = !m.groundAt(nx) && !m.plats.some((pl) => Math.abs(pl.y - s.y) < 2 && nx > pl.x && nx < pl.x + pl.w) || m.solids().some((b) => nx > b.x && nx < b.x + b.w && s.y > b.y && s.y - 10 < b.y + b.h);
					if (blocked || this.r() < dt * 0.5) s.dir = -s.dir as 1 | -1;
					else s.x = nx;
					s.next -= dt;
					if (s.next <= 0) {
						s.next = 0.7 + this.r() * 0.5;
						this.#ev('squawk');
						m.noise(s.x, s.y - 20, 320);
						this.#fx(s.x, s.y - 26, (this.r() - 0.5) * 60, -80, 0.6, 3, '#fff', 'feather');
					}
					for (const b of m.bullets) {
						if (b.mine || b.life <= 0) continue;
						if (Math.abs(b.x - s.x) < 12 && b.y > s.y - 26 && b.y < s.y + 2) {
							s.hp -= b.dmg * (b.kind === 'rocket' ? 4 : 1);
							b.life = 0;
							for (let i = 0; i < 3; i++) this.#fx(s.x, s.y - 14, (this.r() - 0.5) * 200, -this.r() * 200, 1.2, 3, this.r() < 0.5 ? '#fff' : '#ffe14a', 'feather');
						}
					}
					if (s.hp <= 0 || s.t > G.chickenT) {
						s.gone = true;
						this.#ev('bawk');
						for (let i = 0; i < 30; i++) this.#fx(s.x, s.y - 14, (this.r() - 0.5) * 520, -this.r() * 480, 1.8, 3.5, this.r() < 0.6 ? '#fff' : '#ffe14a', 'feather');
						m.blast(s.x, s.y - 12, 1);
					}
					break;
				}
				default: {
					// disco / hole / cloud: thrown, bounce, then open where they stop (or after a short fuse)
					const touched = this.#move(s, dt, 1, 0.4);
					if (touched && !s.onGround && Math.abs(s.vy) > 120) this.#ev('boing');
					// … or the moment they hit somebody
					if (s.onGround || s.t > 1.1 || (s.t > 0.05 && this.#body(s.x, s.y))) {
						s.gone = true;
						this.#open(s.kind as Field['kind'], s.x, s.y);
					}
				}
			}
		}
		this.shots = this.shots.filter((s) => !s.gone);

		for (const f of this.fields) {
			f.t += dt;
			f.next -= dt;
			if (f.kind === 'disco') {
				if (f.next <= 0) {
					f.next = 0.42;
					this.#ev('beat');
				}
				for (const e of m.enemies) if (e.hp > 0 && Math.hypot(e.x - f.x, e.y - f.y) < f.r) e.dance = 0.25;
				if (this.r() < dt * 30) this.#fx(f.x + (this.r() - 0.5) * f.r * 1.4, f.y - 150 - this.r() * 40, (this.r() - 0.5) * 40, 20 + this.r() * 60, 2.2, 1.8, CONFETTI[Math.floor(this.r() * CONFETTI.length)], 'dot');
			} else if (f.kind === 'cloud') {
				for (const e of m.enemies) {
					if (e.hp <= 0 || Math.hypot(e.x - f.x, e.y - 40 - f.y) > f.r) continue;
					if (!e.baked) this.#pop(e.x, e.y - 105 * e.scale, 'BAKED', 'heal');
					e.baked = 0.3;
				}
				if (p.hp > 0 && Math.hypot(p.x - f.x, p.y - 40 - f.y) < f.r && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 6 * dt);
				if (this.r() < dt * 26) {
					const a = this.r() * Math.PI * 2, rr = this.r() * f.r * 0.85;
					this.#fx(f.x + Math.cos(a) * rr, f.y - 40 + Math.sin(a) * rr * 0.6, (this.r() - 0.5) * 30, -10 - this.r() * 20, 2.4, 14 + this.r() * 16, '#6dff8a', 'puff');
				}
			} else {
				if (f.next <= 0) {
					f.next = 0.5;
					this.#ev('suck');
				}
				const pull = f.t < f.life;
				for (const e of m.enemies) {
					if (e.hp <= 0) continue;
					const dx = f.x - e.x, dy = f.y - (e.y - 40);
					const d = Math.hypot(dx, dy) || 1;
					if (d > f.r) continue;
					e.pull = 0.1;
					e.asleep = false;
					const k = 1 - d / f.r;
					e.vx += (dx / d) * (900 + 1600 * k) * dt;
					e.vx = Math.max(-430, Math.min(430, e.vx));
					// close in: lifted off their feet and drawn into the middle (−40 holds them against gravity)
					if (d < 160) {
						const sp = Math.min(420, d * 5);
						e.vx = (dx / d) * sp;
						e.vy = (dy / d) * sp - 40;
						e.onGround = false;
					}
					if (d < 40 && pull) m.hurtBy(e, 70 * dt, false, 0, 0);
				}
				for (const c of m.corpses) {
					for (const q of c.rag.p) {
						const dx = f.x - q.x, dy = f.y - q.y, d = Math.hypot(dx, dy) || 1;
						if (d > f.r) continue;
						q.vx += (dx / d) * 1400 * dt;
						q.vy += (dy / d) * 1400 * dt - 900 * dt;
						c.rag.asleep = false;
						c.still = false;
					}
				}
				for (const k of m.pickups) {
					if (!k.cash) continue;
					const dx = f.x - k.x, d = Math.abs(dx);
					if (d < f.r && d > 6) k.x += Math.sign(dx) * 160 * dt;
				}
				if (this.r() < dt * 40) {
					const a = this.r() * Math.PI * 2, rr = f.r * (0.6 + this.r() * 0.4);
					this.#fx(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr, -Math.cos(a) * rr * 1.6, -Math.sin(a) * rr * 1.6, 0.6, 1.6, this.r() < 0.5 ? '#c9a8ff' : '#ffffff', 'spark');
				}
				if (!pull) {
					this.fields = this.fields.filter((q) => q !== f);
					m.label = 'SPAGHETTIFIED';
					m.blast(f.x, f.y, 1.35);
					this.#pop(f.x, f.y - 70, 'POP!', 'combo');
					break;
				}
			}
		}
		this.fields = this.fields.filter((f) => f.kind === 'hole' || f.t < f.life);

		for (const z of this.zaps) z.t -= dt;
		this.zaps = this.zaps.filter((z) => z.t > 0);

		for (const q of this.fx) {
			q.life -= dt;
			q.x += q.vx * dt;
			q.y += q.vy * dt;
			if (q.kind === 'feather') {
				q.vy = Math.min(q.vy + 600 * dt, 70);
				q.vx *= 1 - 1.6 * dt;
				q.x += Math.sin(q.life * 6 + q.spin) * 30 * dt;
			} else if (q.kind === 'dot') {
				q.vx += Math.sin(q.life * 5 + q.spin) * 50 * dt;
			} else if (q.kind === 'spark') q.vy += 500 * dt;
			else if (q.kind === 'flame') {
				q.vx *= 1 - 3 * dt;
			} else {
				q.vx *= 1 - dt;
				q.r += 6 * dt;
			}
		}
		this.fx = this.fx.filter((q) => q.life > 0);
	}

	#open(kind: Field['kind'], x: number, y: number) {
		const m = this.m;
		if (kind === 'disco') {
			this.fields.push({ kind, x, y, t: 0, life: G.discoT, r: G.discoR, next: 0 });
			this.#pop(x, y - 170, 'DISCO TIME!', 'combo');
		} else if (kind === 'hole') {
			this.fields.push({ kind, x, y: y - 60, t: 0, life: G.holeT, r: G.holeR, next: 0 });
			m.shake = Math.max(m.shake, 5);
		} else {
			this.fields.push({ kind, x, y: y - 20, t: 0, life: G.cloudT, r: G.cloudR, next: 0 });
			this.#ev('puff');
			for (let i = 0; i < 26; i++) this.#fx(x, y - 20, (this.r() - 0.5) * 320, -this.r() * 160, 2, 12 + this.r() * 14, '#6dff8a', 'puff');
		}
	}

	#burgerBoom(s: Shot) {
		const m = this.m;
		s.gone = true;
		m.label = 'BURGERED';
		m.blast(s.x, s.y - 4, 0.85);
		for (let i = 0; i < 18; i++) m.parts.push({ x: s.x, y: s.y - 6, vx: (this.r() - 0.5) * 520, vy: -this.r() * 460, life: 1.4, max: 1.4, kind: 'ketchup', r: 2 + this.r() * 3 });
		for (let i = 0; i < 22; i++) this.#fx(s.x, s.y - 6, (this.r() - 0.5) * 460, -this.r() * 420, 1.1, 1.4, i % 3 ? '#fff4d0' : '#4caf3a', 'spark');
	}

	/** an enemy's AI asks: are you dancing / baked / being sucked in? (true = skip your normal turn) */
	daze(e: Fighter, dt: number): boolean {
		if ((e.pull ?? 0) > 0) {
			e.pull! -= dt;
			e.charge = 0;
			e.aim += dt * 9;
			return true;
		}
		if ((e.dance ?? 0) > 0) {
			e.dance! -= dt;
			e.charge = 0;
			e.vx *= Math.max(0, 1 - 8 * dt);
			e.aim = -Math.PI / 2 + Math.sin(this.m.t * 9 + e.uid) * 0.8;
			// turn on the beat
			e.facing = Math.sin(this.m.t * Math.PI / 0.84 + e.uid) > 0 ? 1 : -1;
			e.walk += dt * 10;
			return true;
		}
		if ((e.baked ?? 0) > 0) {
			e.baked! -= dt;
			// forgets you ever were there, wanders a little, coughs
			e.asleep = true;
			e.spot = 0;
			e.charge = 0;
			e.react = Math.max(e.react, 0.6);
			e.vx = Math.sin(this.m.t * 0.9 + e.uid) * 30;
			e.facing = e.vx < 0 ? -1 : 1;
			e.aim = e.facing > 0 ? 0.9 : Math.PI - 0.9;
			if (this.r() < dt * 0.8) {
				this.#pop(e.x, e.y - 100 * e.scale, '*cough*', 'heal');
				this.#fx(e.x + e.facing * 8, e.y - 80 * e.scale, e.facing * 40, -30, 1.6, 6, '#b8ffc6', 'puff');
			}
			return true;
		}
		return false;
	}

	/** an enemy near a squawking rubber chicken aims at it instead of you */
	lure(e: Fighter): { x: number; y: number } | null {
		let best: Shot | null = null, bd: number = G.chickenLure;
		for (const s of this.shots) {
			if (s.kind !== 'chicken' || !s.onGround || s.gone) continue;
			const d = Math.abs(s.x - e.x);
			if (d < bd && Math.abs(s.y - e.y) < 220) {
				bd = d;
				best = s;
			}
		}
		return best ? { x: best.x, y: best.y - 14 } : null;
	}

	/** back at a checkpoint: the toys you dropped stay, fields fade */
	reset() {
		this.fields = this.fields.filter((f) => f.kind !== 'hole');
		this.thrust = false;
	}
}

/**
 * Speedrun gear (2026-12-01, the user: "spåna lite idéer på saker man kan plocka upp på de här banorna … typ grappling
 * hooks och sådana kul grejer", then "kör nästa bygge"). Things lying in a level you run through to take, plus two
 * fixtures they work with:
 *
 * - Grappling Hook (`hook`): once taken it's yours for the run. Hold E (pick) near a hook ring above you to hang on
 *   and swing; left / right pump the swing; let go of E (or jump) to fly off with the speed you built up.
 * - Spring Shoes (`springs`): for a few seconds every landing is a bounce (hold jump for a big one, ▼ to stop).
 * - Dash Crystal (`crystal`): flying through one gives back your air jumps and your dash; it comes back after a moment.
 * - Holk Energy (`holk`): a few seconds of turbo (you run faster).
 * - Freeze Watch (`freeze`): stops the level's machines (lasers, presses, moving platforms) for a few seconds. The
 *   speedrun clock keeps ticking.
 * - Ziplines (`zips`, a fixture): touch the cable with your hands and you ride it downhill; jump to let go.
 *
 * Pure game logic like engine.ts (no DOM); render.ts draws it with the GPT-painted pictures (gearPics.ts).
 * The engine calls: `step` (in #playerStep, before the jump), `physics` (after the player's physics), `reset` (respawn),
 * `speed` (the run speed multiplier), `frozen` (the machines' clock) and `busy` (no air steering while hanging).
 */
import type { Fighter, Input, Mayhem } from './engine.ts';
import { FLOOR } from './levels.ts';

export type GearKind = 'hook' | 'springs' | 'crystal' | 'holk' | 'freeze';
/** Never rename a kind: levels and the art key on them. */
export const GEAR_KINDS: readonly GearKind[] = ['hook', 'springs', 'crystal', 'holk', 'freeze'];

/** tuning (exported for the tests) */
export const GEAR = {
	/** the jump speed the bounces are measured against (engine P_JUMP) */
	jumpV: 811,
	/** how far a hook ring can be grabbed from (hands to ring) and the rope's shortest / longest length */
	reach: 240,
	ropeMin: 80,
	ropeMax: 180,
	/** pumping the swing: push along the swing per second */
	pump: 900,
	/** letting go: the fly-off keeps its speed in the air this long */
	flyT: 0.7,
	/** the hands sit this far above the feet (where the rope and the zip handle hold you) */
	hands: 78,
	/** zipline: the speed you start with at least, the pull down the slope, the top speed */
	zipStart: 260,
	zipPull: 1500,
	zipTop: 820,
	/** spring shoes / turbo / freeze: seconds; crystal / holk / freeze: seconds until they're back */
	springT: 6,
	turboT: 3.5,
	turbo: 1.4,
	freezeT: 3,
	back: { crystal: 2.2, holk: 8, freeze: 10, springs: 8, hook: 0 } as Record<GearKind, number>,
	/** how close the body has to come to take a thing */
	take: 30
};

export interface GearItem {
	kind: GearKind;
	x: number;
	y: number;
	/** seconds until it's back (0 = there); a taken hook stays gone */
	back: number;
}
export interface Ring {
	x: number;
	y: number;
}
export interface Zip {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/** where a cable is at x (null = not over it) */
export function zipYAt(z: Zip, x: number): number | null {
	const a = Math.min(z.x0, z.x1), b = Math.max(z.x0, z.x1);
	if (x < a || x > b) return null;
	return z.y0 + ((x - z.x0) / (z.x1 - z.x0)) * (z.y1 - z.y0);
}

export class Gear {
	m: Mayhem;
	items: GearItem[];
	rings: Ring[];
	zips: Zip[];
	hook = false;
	springT = 0;
	turboT = 0;
	freezeT = 0;
	/** hanging on a ring: the ring and the rope's length */
	rope: { r: Ring; len: number } | null = null;
	/** riding a cable: which one, the way down (+1 right) and the speed along it */
	zip: { z: Zip; dir: 1 | -1; v: number } | null = null;
	/** the ring you could grab now (drawn with the key) */
	near: Ring | null = null;
	/** ▼ let go of a cable this frame (the engine skips its ground slam) */
	ateDown = false;
	#zipCool = 0;
	#ropeCool = 0;
	#inp: Input | null = null;
	/** where the hands were last frame (a fast fall must not slip through a cable) */
	#prevHy = 0;

	constructor(m: Mayhem) {
		this.m = m;
		const L = m.level;
		this.items = (L.gear ?? []).map((g) => ({ kind: g.kind, x: g.x, y: g.y ?? FLOOR - 30, back: 0 }));
		this.rings = (L.rings ?? []).map((r) => ({ ...r }));
		this.zips = (L.zips ?? []).map((z) => ({ ...z }));
	}

	/** hanging on a rope or riding a cable: the engine leaves the steering to us */
	get busy() {
		return !!this.rope || !!this.zip;
	}
	/** the run speed multiplier (Holk Energy) */
	speed() {
		return this.turboT > 0 ? GEAR.turbo : 1;
	}
	/** the machines stand still (Freeze Watch) */
	frozen() {
		return this.freezeT > 0;
	}
	/** a new life: the timers and the rope go, the hook stays yours, everything lying around is back */
	reset() {
		this.springT = this.turboT = this.freezeT = 0;
		this.rope = null;
		this.zip = null;
		for (const it of this.items) if (it.kind !== 'hook' || !this.hook) it.back = 0;
	}

	/** the HUD's timers */
	buffs(): { id: 'turbo' | 'springs' | 'freeze' | 'hook'; left: number; max: number }[] {
		const out: { id: 'turbo' | 'springs' | 'freeze' | 'hook'; left: number; max: number }[] = [];
		if (this.hook) out.push({ id: 'hook', left: 1, max: 1 });
		if (this.turboT > 0) out.push({ id: 'turbo', left: this.turboT, max: GEAR.turboT });
		if (this.springT > 0) out.push({ id: 'springs', left: this.springT, max: GEAR.springT });
		if (this.freezeT > 0) out.push({ id: 'freeze', left: this.freezeT, max: GEAR.freezeT });
		return out;
	}

	/** before the engine's jump: take things, grab / let go of rings and cables. True = the pick key is ours this frame. */
	step(dt: number, inp: Input, press: (k: keyof Input) => boolean): boolean {
		const m = this.m, p = m.player;
		this.#inp = inp;
		this.ateDown = false;
		this.springT = Math.max(0, this.springT - dt);
		this.turboT = Math.max(0, this.turboT - dt);
		this.freezeT = Math.max(0, this.freezeT - dt);
		this.#zipCool -= dt;
		this.#ropeCool -= dt;
		for (const it of this.items) if (it.back > 0 && !(it.kind === 'hook' && this.hook)) it.back = Math.max(0, it.back - dt);
		if (p.hp <= 0) {
			this.rope = null;
			this.zip = null;
			return false;
		}
		// take what you run through
		for (const it of this.items) {
			if (it.back > 0 || (it.kind === 'hook' && this.hook)) continue;
			if (Math.abs(it.x - p.x) > GEAR.take || it.y < p.y - 95 - GEAR.take / 2 || it.y > p.y + GEAR.take / 2) continue;
			if (!this.#take(it, p)) continue;
			it.back = it.kind === 'hook' ? 1 : GEAR.back[it.kind];
		}
		if (this.turboT > 0 && Math.abs(p.vx) > 120 && m.r() < 0.6)
			m.parts.push({ x: p.x - Math.sign(p.vx) * 8, y: p.y - 6 - m.r() * 30, vx: -p.vx * 0.15, vy: -40 - m.r() * 50, life: 0.35, max: 0.35, kind: 'flame', r: 2 + m.r() * 2.5 });

		// the grappling hook
		const hy = p.y - GEAR.hands;
		this.near = null;
		if (this.hook && !this.rope && !this.zip) {
			let best = GEAR.reach;
			for (const r of this.rings) {
				const d = Math.hypot(r.x - p.x, r.y - hy);
				if (r.y < hy - 20 && d < best) (best = d), (this.near = r);
			}
		}
		let ate = false;
		if (this.rope) {
			ate = true;
			if (!inp.pick || press('jump')) this.#letGo(p, press('jump'));
		} else if (this.near && inp.pick && this.#ropeCool <= 0) {
			const r = this.near;
			const len = Math.max(GEAR.ropeMin, Math.min(GEAR.ropeMax, Math.hypot(r.x - p.x, r.y - hy)));
			this.rope = { r, len };
			p.onGround = false;
			p.dashT = 0;
			p.slam = false;
			p.stance = 'stand';
			p.slideT = 0;
			ate = true;
			m.events.push({ t: 'throw' });
			m.parts.push({ x: r.x, y: r.y, vx: 0, vy: 0, life: 0.3, max: 0.3, kind: 'ring', r: 12 });
		}

		// ziplines
		if (this.zip) {
			if (press('jump')) {
				this.#offZip(p, true);
				p.buffer = 0;
			} else if (press('down')) {
				this.#offZip(p, false);
				this.ateDown = true;
			}
		} else if (!this.rope && !p.onGround && this.#zipCool <= 0) {
			for (const z of this.zips) {
				const ly = zipYAt(z, p.x);
				// the hands crossed the cable since last frame (or touch it)
				if (ly === null || !(Math.abs(hy - ly) <= 8 || (this.#prevHy - ly) * (hy - ly) < 0)) continue;
				const down: 1 | -1 = z.y1 === z.y0 ? (p.vx >= 0 ? 1 : -1) : (z.y1 > z.y0) === (z.x1 > z.x0) ? 1 : -1;
				this.zip = { z, dir: down, v: Math.max(GEAR.zipStart, Math.abs(p.vx)) };
				p.dashT = 0;
				p.slam = false;
				p.jumps = 1;
				p.airDash = 0;
				m.events.push({ t: 'land', hard: false });
				for (let i = 0; i < 5; i++) m.parts.push({ x: p.x, y: ly, vx: (m.r() - 0.5) * 160, vy: -m.r() * 80, life: 0.3, max: 0.3, kind: 'spark', r: 1.2 });
				break;
			}
		}
		if (this.busy) p.buffer = this.zip ? p.buffer : 0;
		this.#prevHy = p.y - GEAR.hands;
		return ate;
	}

	#take(it: GearItem, p: Fighter): boolean {
		const m = this.m;
		switch (it.kind) {
			case 'crystal': {
				// only when it gives something back (standing on the ground it just floats there)
				if (p.onGround || (p.airDash === 0 && p.jumps <= 1 && p.dashCool <= 0)) return false;
				p.airDash = 0;
				p.jumps = Math.min(p.jumps, 1);
				p.dashCool = 0;
				m.stamina = Math.max(m.stamina, m.staminaMax * 0.5);
				break;
			}
			case 'hook':
				this.hook = true;
				break;
			case 'springs':
				this.springT = GEAR.springT;
				break;
			case 'holk':
				this.turboT = GEAR.turboT;
				break;
			case 'freeze':
				this.freezeT = GEAR.freezeT;
				break;
		}
		m.events.push({ t: 'key' });
		m.parts.push({ x: it.x, y: it.y, vx: 0, vy: 0, life: 0.35, max: 0.35, kind: 'ring', r: 18 });
		for (let i = 0; i < 8; i++) m.parts.push({ x: it.x, y: it.y, vx: (m.r() - 0.5) * 220, vy: (m.r() - 0.5) * 220, life: 0.4, max: 0.4, kind: 'spark', r: 1.4 });
		return true;
	}

	#letGo(p: Fighter, jumped: boolean) {
		this.rope = null;
		this.#ropeCool = 0.25;
		p.longT = GEAR.flyT;
		p.jumps = 1;
		p.airDash = 0;
		p.buffer = 0;
		if (jumped) p.vy = Math.min(p.vy - GEAR.jumpV * 0.35, -GEAR.jumpV * 0.6);
	}

	#offZip(p: Fighter, jumped: boolean) {
		this.zip = null;
		this.#zipCool = 0.35;
		p.longT = GEAR.flyT;
		p.jumps = 1;
		p.airDash = 0;
		if (jumped) p.vy = -GEAR.jumpV * 0.85;
	}

	/** after the player's physics: the rope holds you, the cable carries you, the springs bounce you */
	physics(p: Fighter, dt: number, fallV: number, wasAir: boolean) {
		const m = this.m;
		if (p.hp <= 0) return;
		const want = this.#inp ? (this.#inp.right ? 1 : 0) - (this.#inp.left ? 1 : 0) : 0;
		if (this.rope) {
			const { r, len } = this.rope;
			const dx = p.x - r.x, dy = p.y - GEAR.hands - r.y;
			const d = Math.hypot(dx, dy) || 1;
			const nx = dx / d, ny = dy / d;
			// pumping: push along the swing (the tangent pointing right)
			let tx = -ny, ty = nx;
			if (tx < 0) (tx = -tx), (ty = -ty);
			p.vx += tx * want * GEAR.pump * dt;
			p.vy += ty * want * GEAR.pump * dt;
			if (d > len || p.onGround) {
				p.x = r.x + nx * len;
				p.y = r.y + ny * len + GEAR.hands;
				const out = p.vx * nx + p.vy * ny;
				if (out > 0) {
					p.vx -= out * nx;
					p.vy -= out * ny;
				}
			}
			if (p.y > FLOOR && m.level.ground.some(([a, b]) => p.x >= a && p.x <= b)) p.y = FLOOR;
			p.onGround = false;
			return;
		}
		if (this.zip) {
			const z = this.zip;
			const slope = (z.z.y1 - z.z.y0) / (z.z.x1 - z.z.x0);
			const cos = 1 / Math.sqrt(1 + slope * slope);
			const sin = Math.abs(slope) * cos;
			z.v = Math.min(GEAR.zipTop, z.v + GEAR.zipPull * sin * dt);
			// back where the cable is (the engine moved you with its own gravity), then along it
			const x = p.x - p.vx * dt;
			const nx = x + z.dir * z.v * cos * dt;
			const ly = zipYAt(z.z, nx);
			if (ly === null) {
				// the end of the cable: off you go with the speed
				p.vx = z.dir * z.v * cos;
				p.vy = slope * p.vx * 0.5;
				this.#offZip(p, false);
				return;
			}
			p.x = nx;
			p.y = ly + GEAR.hands;
			p.vx = z.dir * z.v * cos;
			p.vy = slope * p.vx;
			p.onGround = false;
			p.facing = z.dir;
			if (m.r() < 0.5) m.parts.push({ x: p.x, y: ly, vx: -z.dir * 60 * m.r(), vy: 40 * m.r(), life: 0.2, max: 0.2, kind: 'spark', r: 1 });
			return;
		}
		// spring shoes: a landing throws you back up (▼ held = a normal landing)
		if (this.springT > 0 && wasAir && p.onGround && fallV > 220 && !this.#inp?.down) {
			const big = !!this.#inp?.jump;
			p.vy = -(big ? Math.max(fallV, GEAR.jumpV * 1.2) : Math.max(fallV * 0.85, GEAR.jumpV * 0.8));
			p.onGround = false;
			p.jumps = 1;
			p.airDash = 0;
			p.boost = 0.5;
			m.events.push({ t: 'jump', n: 2 });
			m.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.3, max: 0.3, kind: 'ring', r: 14 });
		}
	}
}

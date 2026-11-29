/**
 * Abscars Madness: the breach, the second Madness special (2026-11-29, the user: "någon gång så ska man breacha in i
 * ett rum och så switchar den till first person. Man ska skjuta allihopa och sen switchar den tillbaka och sen kör
 * man typ som en av de här arcade minigamesen … lägg till det i Madness-baren").
 *
 * Two pure, seeded pieces the engine (engine.ts `special`) runs one after the other:
 * - `BreachRoom`: a first-person room shootout. The door blows in, the first moments are in slow motion, gunmen pop
 *   up from behind desks / crates / sofas in three rows and shoot back after a moment; aim with the mouse (or tap)
 *   and fire. Shoot them all = cleared; lose all your breach health or shoot the hostage = failed.
 * - `LootRush`: the arcade minigame after a cleared room (the other one is the car run, carRun.ts): the vault's
 *   loot rains down, slide the bag left / right to catch cash and gold bars, dodge the alarm bombs (3 = busted).
 * Coordinates: the room is a 480 × 270 picture (BW × BH, the same shape as the game's view), aim comes in as a share
 * of the screen. Drawn by breachArt.ts.
 */

export const BW = 480;
export const BH = 270;
/** your health inside the room, and what one enemy shot takes */
export const BREACH_HP = 100;
export const ENEMY_DMG = 20;
/** the door blowing in (the room holds still), then this long in slow motion */
export const KICK_T = 0.7;
export const SLOWMO_T = 2.4;
export const SLOWMO = 0.35;
/** your gun in there: full auto, endless ammo */
export const FIRE_RATE = 0.11;
/** cash per kill / per headshot kill */
export const KILL_CASH = 25;
export const HEAD_CASH = 40;
/** how long the result shows before the room ends */
const CLEAR_HOLD = 1.3;
const FAIL_HOLD = 1.6;

/** the three rows from the back wall to the front: where their feet are and how big they look */
export const ROWS = [
	{ y: 166, s: 0.6 },
	{ y: 196, s: 0.8 },
	{ y: 238, s: 1.06 }
] as const;
export type Cover = 'desk' | 'crate' | 'sofa' | 'none';
export interface Target {
	id: number;
	/** share of the room's width */
	x: number;
	row: 0 | 1 | 2;
	kind: 'enemy' | 'hostage';
	cover: Cover;
	/** game time they first come up */
	popAt: number;
	/** 0 hidden behind the cover … 1 up */
	up: number;
	/** > 0 = ducking back down for this long */
	duck: number;
	/** seconds until they fire (counts while they're fully up) */
	fireT: number;
	/** a muzzle flash, and a hit flash */
	flash: number;
	hitT: number;
	dead: boolean;
	deadT: number;
	headDead: boolean;
	/** a colour / look index for the art */
	tone: number;
}
export interface Shot {
	x: number;
	y: number;
	t: number;
	/** what it hit: a body / head / the cover / nothing (the back wall) */
	hit: 'body' | 'head' | 'cover' | 'wall';
}
export type BreachEvent =
	| { t: 'boom' }
	| { t: 'shot' }
	| { t: 'hit'; head: boolean }
	| { t: 'kill'; head: boolean; n: number }
	| { t: 'hurt' }
	| { t: 'hostage' }
	| { t: 'clear' }
	| { t: 'fail' };

export function seeded(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** where a target is on the 480 × 270 picture (the art draws with the same numbers the hit test uses) */
export function targetBox(t: Target) {
	const R = ROWS[t.row];
	const s = R.s;
	const cx = t.x * BW;
	const tall = 104 * s;
	const sink = (1 - t.up) * tall * 0.95;
	const top = R.y - tall + sink;
	const headR = 10 * s;
	const headY = top + headR;
	const coverTop = t.cover === 'none' ? R.y + 1 : R.y - (t.cover === 'sofa' ? 40 : 50) * s;
	const coverW = (t.cover === 'desk' ? 74 : t.cover === 'sofa' ? 80 : 50) * s;
	return { cx, foot: R.y, s, top, headR, headY, halfW: 15 * s, coverTop, coverHalfW: coverW / 2 };
}

/** the layout of one room: 4–6 gunmen, sometimes a hostage, spread over the rows, never on top of each other */
export function makeRoom(seed: number) {
	const r = seeded(seed);
	const n = 4 + Math.floor(r() * 3);
	const hostage = r() < 0.45;
	const out: Target[] = [];
	const covers: Cover[] = ['desk', 'crate', 'sofa', 'crate', 'desk'];
	const total = n + (hostage ? 1 : 0);
	for (let i = 0; i < total; i++) {
		let x = 0.5;
		let row: 0 | 1 | 2 = 1;
		for (let tries = 0; tries < 40; tries++) {
			x = 0.12 + r() * 0.76;
			row = Math.floor(r() * 3) as 0 | 1 | 2;
			const gap = row === 2 ? 0.2 : row === 1 ? 0.16 : 0.13;
			if (out.every((o) => o.row !== row || Math.abs(o.x - x) > gap)) break;
		}
		const isHostage = hostage && i === total - 1;
		out.push({
			id: i,
			x,
			row,
			kind: isHostage ? 'hostage' : 'enemy',
			cover: isHostage ? 'none' : covers[Math.floor(r() * covers.length)],
			// three come up right away, the rest one after another
			popAt: isHostage ? 0 : i < 3 ? r() * 0.3 : 1.1 + (i - 3) * (0.9 + r() * 0.6),
			up: isHostage ? 1 : 0,
			duck: 0,
			fireT: 1.15 + r() * 0.8,
			flash: 0,
			hitT: 0,
			dead: false,
			deadT: 0,
			headDead: false,
			tone: Math.floor(r() * 4)
		});
	}
	return out;
}

export class BreachRoom {
	t = 0;
	/** game time inside the room (slow at first) */
	gt = 0;
	hp = BREACH_HP;
	targets: Target[];
	shots: Shot[] = [];
	cool = 0;
	/** the gun kicking back (art), and the red flash when you're hit */
	recoil = 0;
	hurtT = 0;
	cleared = false;
	failed = false;
	/** shot the hostage (the fail reason) */
	hostageHit = false;
	hold = 0;
	ended = false;
	kills = 0;
	heads = 0;
	cash = 0;
	/** the crosshair (shares of the screen) */
	ax = 0.5;
	ay = 0.55;
	events: BreachEvent[] = [];
	#r: () => number;

	constructor(seed: number) {
		this.targets = makeRoom(seed);
		this.#r = seeded(seed ^ 0x5bd1e995);
	}

	get won() {
		return this.cleared && !this.failed;
	}
	/** 0 … 1 while the breach slow motion is on */
	get slow() {
		return this.t >= KICK_T && this.t < KICK_T + SLOWMO_T;
	}
	get left() {
		return this.targets.filter((x) => x.kind === 'enemy' && !x.dead).length;
	}

	/** what a shot at (ax, ay) (shares of the screen) hits: the nearest row first; covers stop low shots */
	hitTest(ax: number, ay: number) {
		const x = ax * BW, y = ay * BH;
		const live = this.targets.filter((o) => !o.dead && o.up > 0.25).sort((a, b) => b.row - a.row);
		// covers of every row stand in front of the rows behind them
		for (const row of [2, 1, 0] as const) {
			for (const o of live.filter((q) => q.row === row)) {
				const b = targetBox(o);
				if (Math.hypot(x - b.cx, y - b.headY) <= b.headR * 1.2) return { o, part: 'head' as const };
				if (Math.abs(x - b.cx) <= b.halfW && y > b.headY + b.headR * 0.6 && y < Math.min(b.foot, b.coverTop)) return { o, part: 'body' as const };
			}
			for (const o of this.targets.filter((q) => q.row === row && q.cover !== 'none')) {
				const b = targetBox(o);
				if (Math.abs(x - b.cx) <= b.coverHalfW && y >= b.coverTop && y <= b.foot) return { o: null, part: 'cover' as const };
			}
		}
		return { o: null, part: 'wall' as const };
	}

	step(dt: number, ax: number, ay: number, fire: boolean) {
		this.events = [];
		if (this.ended) return;
		const was = this.t;
		this.t += dt;
		this.ax = Math.max(0, Math.min(1, ax));
		this.ay = Math.max(0, Math.min(1, ay));
		if (was < KICK_T && this.t >= KICK_T) this.events.push({ t: 'boom' });
		this.recoil = Math.max(0, this.recoil - dt * 8);
		this.hurtT = Math.max(0, this.hurtT - dt);
		for (const s of this.shots) s.t += dt;
		this.shots = this.shots.filter((s) => s.t < 0.25);
		if (this.cleared || this.failed) {
			this.hold += dt;
			for (const o of this.targets) if (o.dead) o.deadT += dt;
			if (this.hold >= (this.failed ? FAIL_HOLD : CLEAR_HOLD)) this.ended = true;
			return;
		}
		if (this.t < KICK_T) return;
		const gdt = dt * (this.slow ? SLOWMO : 1);
		this.gt += gdt;

		// your gun (works at full speed in the slow motion: that's the point of it)
		this.cool -= dt;
		if (fire && this.cool <= 0) {
			this.cool = FIRE_RATE;
			this.recoil = 1;
			this.events.push({ t: 'shot' });
			const h = this.hitTest(this.ax, this.ay);
			this.shots.push({ x: this.ax * BW, y: this.ay * BH, t: 0, hit: h.o ? h.part : h.part === 'cover' ? 'cover' : 'wall' });
			if (h.o) {
				const o = h.o;
				const head = h.part === 'head';
				if (o.kind === 'hostage') {
					o.dead = true;
					this.hostageHit = true;
					this.failed = true;
					this.events.push({ t: 'hostage' }, { t: 'fail' });
					return;
				}
				o.dead = true;
				o.headDead = head;
				o.hitT = 0.2;
				const n = head ? HEAD_CASH : KILL_CASH;
				this.kills++;
				if (head) this.heads++;
				this.cash += n;
				this.events.push({ t: 'hit', head }, { t: 'kill', head, n });
				if (this.left === 0) {
					this.cleared = true;
					this.events.push({ t: 'clear' });
					return;
				}
			}
		}

		// them: come up, take aim, fire, sometimes duck and come back up
		for (const o of this.targets) {
			o.flash = Math.max(0, o.flash - dt);
			o.hitT = Math.max(0, o.hitT - dt);
			if (o.dead) {
				o.deadT += dt;
				continue;
			}
			if (o.kind === 'hostage') continue;
			if (this.gt < o.popAt) continue;
			if (o.duck > 0) {
				o.duck -= gdt;
				o.up = Math.max(0, o.up - gdt * 6);
				continue;
			}
			o.up = Math.min(1, o.up + gdt * 4.5);
			if (o.up < 1) continue;
			o.fireT -= gdt;
			if (o.fireT <= 0) {
				o.flash = 0.12;
				this.hp -= ENEMY_DMG;
				this.hurtT = 0.35;
				this.events.push({ t: 'hurt' });
				o.fireT = 1.25 + this.#r() * 0.7;
				if (this.#r() < 0.4) o.duck = 0.55 + this.#r() * 0.5;
				if (this.hp <= 0) {
					this.hp = 0;
					this.failed = true;
					this.events.push({ t: 'fail' });
					return;
				}
			}
		}
	}
}

// ===================== the loot rush =====================

/** how long the loot rains (s); the bag's speed (shares of the half-width per second); the catch reach */
export const LOOT_T = 14;
export const BAG_SPEED = 2.7;
export const CATCH = 0.2;
/** the bag's line (share of the height): things are caught when they fall past it */
export const BAG_Y = 0.86;
/** alarm bombs you can catch before you're busted */
export const STRIKES = 3;
export const LOOT_CASH = { cash: 10, gold: 40 } as const;
export type LootKind = 'cash' | 'gold' | 'alarm';
export interface Falling {
	/** -1 … 1 across, 0 … 1 down */
	x: number;
	y: number;
	vy: number;
	kind: LootKind;
	spin: number;
	gone: boolean;
}
export type LootEvent = { t: 'cash'; n: number; gold: boolean } | { t: 'alarm' } | { t: 'win' } | { t: 'bust' };

export class LootRush {
	t = 0;
	/** the bag, -1 … 1 */
	x = 0;
	vx = 0;
	items: Falling[] = [];
	strikes = 0;
	cash = 0;
	busted = false;
	finished = false;
	hold = 0;
	ended = false;
	/** a flash when an alarm hits the bag, and a little pop on a catch */
	alarmT = 0;
	catchT = 0;
	events: LootEvent[] = [];
	#next = 0.6;
	#r: () => number;

	constructor(seed: number) {
		this.#r = seeded(seed);
	}

	get won() {
		return this.finished && !this.busted;
	}

	step(dt: number, left: boolean, right: boolean) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		this.alarmT = Math.max(0, this.alarmT - dt);
		this.catchT = Math.max(0, this.catchT - dt);
		if (this.busted || this.finished) {
			this.hold += dt;
			for (const it of this.items) it.y += it.vy * dt;
			if (this.hold >= 1.4) this.ended = true;
			return;
		}
		const want = (right ? 1 : 0) - (left ? 1 : 0);
		this.vx += Math.max(-dt * 22, Math.min(dt * 22, want * BAG_SPEED - this.vx));
		this.x = Math.max(-0.92, Math.min(0.92, this.x + this.vx * dt));
		// more and faster loot as it goes; the last two seconds nothing new
		const k = Math.min(1, this.t / LOOT_T);
		this.#next -= dt;
		if (this.#next <= 0 && this.t < LOOT_T - 2) {
			this.#next = 0.5 - k * 0.22 + this.#r() * 0.12;
			const roll = this.#r();
			const kind: LootKind = roll < 0.3 + k * 0.08 ? 'alarm' : roll > 0.86 ? 'gold' : 'cash';
			this.items.push({ x: -0.88 + this.#r() * 1.76, y: -0.05, vy: 0.42 + k * 0.4 + this.#r() * 0.12, kind, spin: (this.#r() - 0.5) * 8, gone: false });
		}
		for (const it of this.items) {
			if (it.gone) continue;
			const was = it.y;
			it.y += it.vy * dt;
			if (was < BAG_Y && it.y >= BAG_Y && Math.abs(it.x - this.x) <= CATCH) {
				it.gone = true;
				if (it.kind === 'alarm') {
					this.strikes++;
					this.alarmT = 0.5;
					this.events.push({ t: 'alarm' });
					if (this.strikes >= STRIKES) {
						this.busted = true;
						this.events.push({ t: 'bust' });
						return;
					}
				} else {
					const n = LOOT_CASH[it.kind];
					this.cash += n;
					this.catchT = 0.25;
					this.events.push({ t: 'cash', n, gold: it.kind === 'gold' });
				}
			}
			if (it.y > 1.1) it.gone = true;
		}
		this.items = this.items.filter((it) => !it.gone);
		if (this.t >= LOOT_T) {
			this.finished = true;
			this.events.push({ t: 'win' });
		}
	}
}

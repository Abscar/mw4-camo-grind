/**
 * Abscars Madness: five more Madness specials (2026-11-29, the user: "kom på 5 andra idéer på såna här
 * minigames-liknande grejer" → "Bygg alla 5"). Like the car run (carRun.ts), a full Madness bar picks one at random
 * and it just happens; the engine (engine.ts `special`) hands out the reward. Pure and seeded so tests can replay.
 *
 * Coordinates are fractions of the screen (x 0 … 1 left → right, y 0 … 1 top → bottom); the screen is 16:9, so a
 * distance compares dx × ASPECT with dy. Every game starts with READY seconds of its title card (input ignored),
 * and holds its result HOLD seconds before `ended`.
 * - heli:   a chopper's door gun over a battlefield seen from above: shoot HELI_TARGET soldiers in time.
 * - burger: catch BURGER_TARGET falling burgers on a tray; three burnt ones and it's over.
 * - duel:   three quick draws: wait for DRAW!, then click within the window (too early = lost).
 * - trip:   a holk trip through rainbow smoke: flap up between red clouds, survive TRIP_T seconds.
 * - hack:   type the arrow codes shown (three rounds, longer each time) before the timer runs out.
 * Drawn by madArcadeArt.ts.
 */

export type ArcKind = 'heli' | 'burger' | 'duel' | 'trip' | 'hack';
export const ARC_KINDS: readonly ArcKind[] = ['heli', 'burger', 'duel', 'trip', 'hack'];
export const ASPECT = 16 / 9;
export const READY = 1.4;
const HOLD = 1.5;

export interface ArcInput {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	fire: boolean;
	/** the pointer on the screen (0 … 1) */
	mx: number;
	my: number;
}
export type ArcEvent = { t: 'shot' } | { t: 'hit' } | { t: 'good' } | { t: 'bad' } | { t: 'flap' } | { t: 'draw' } | { t: 'win' } | { t: 'lose' };

function seeded(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const NO: ArcInput = { left: false, right: false, up: false, down: false, fire: false, mx: 0.5, my: 0.5 };

abstract class Mini {
	abstract readonly kind: ArcKind;
	t = 0;
	won = false;
	lost = false;
	ended = false;
	hold = 0;
	/** why it was lost (the result line), e.g. 'early' in the duel */
	why = '';
	events: ArcEvent[] = [];
	/** little pops for the drawing ("+1", "BURNT!"): where, how old, what */
	fx: { x: number; y: number; a: number; text: string; good: boolean }[] = [];
	protected r: () => number;
	protected prev: ArcInput = { ...NO };
	protected inp: ArcInput = { ...NO };
	/** the pointer moved since the last step (so a still mouse doesn't fight the keys) */
	protected moved = false;
	constructor(seed: number) {
		this.r = seeded(seed);
	}
	get over() {
		return this.won || this.lost;
	}
	get playing() {
		return this.t >= READY && !this.over;
	}
	protected press(k: 'left' | 'right' | 'up' | 'down' | 'fire') {
		return this.inp[k] && !this.prev[k];
	}
	protected win() {
		if (this.over) return;
		this.won = true;
		this.events.push({ t: 'win' });
	}
	protected lose(why = '') {
		if (this.over) return;
		this.lost = true;
		this.why = why;
		this.events.push({ t: 'lose' });
	}
	step(dt: number, inp: ArcInput) {
		this.events = [];
		if (this.ended) return;
		this.prev = this.inp;
		this.inp = { ...inp };
		this.moved = Math.abs(inp.mx - this.prev.mx) > 1e-4 || Math.abs(inp.my - this.prev.my) > 1e-4;
		this.t += dt;
		for (const f of this.fx) f.a += dt;
		if (this.fx.length) this.fx = this.fx.filter((f) => f.a < 0.9);
		if (this.over) {
			this.hold += dt;
			this.tick(dt, false);
			if (this.hold >= HOLD) this.ended = true;
			return;
		}
		if (this.t < READY) {
			// presses during the title card don't count later
			this.tick(dt, false);
			return;
		}
		this.tick(dt, true);
	}
	/** the game's own step; `live` = input counts */
	protected abstract tick(dt: number, live: boolean): void;
}

// ---------- heli: the door gun ----------

export const HELI_TIME = 14;
export const HELI_TARGET = 14;
const HELI_RATE = 0.09;
const HELI_R = 0.05;
export interface Soldier {
	x: number;
	y: number;
	vx: number;
	vy: number;
	dead: number;
	/** -1 alive, else seconds since hit */
}
export class HeliRun extends Mini {
	readonly kind = 'heli';
	cx = 0.5;
	cy = 0.5;
	kills = 0;
	soldiers: Soldier[] = [];
	/** impacts for the drawing: x, y, age */
	hits: { x: number; y: number; a: number }[] = [];
	/** how far the ground has scrolled (drawing) */
	scroll = 0;
	#spawn = 0;
	#cool = 0;
	get left() {
		return Math.max(0, HELI_TIME - (this.t - READY));
	}
	protected tick(dt: number, live: boolean) {
		this.scroll += dt * 0.06;
		// soldiers run across the field (and the field slides under the chopper)
		this.#spawn -= dt;
		if (this.#spawn <= 0 && !this.over) {
			this.#spawn = 0.42 + this.r() * 0.25;
			const fromLeft = this.r() < 0.5;
			this.soldiers.push({ x: fromLeft ? -0.04 : 1.04, y: 0.12 + this.r() * 0.62, vx: (fromLeft ? 1 : -1) * (0.07 + this.r() * 0.07), vy: (this.r() - 0.5) * 0.04, dead: -1 });
		}
		for (const s of this.soldiers) {
			if (s.dead < 0) {
				s.x += s.vx * dt;
				s.y += (s.vy + 0.06) * dt;
			} else {
				s.dead += dt;
				s.y += 0.06 * dt;
			}
		}
		this.soldiers = this.soldiers.filter((s) => s.x > -0.1 && s.x < 1.1 && s.y < 1.1 && s.dead < 3);
		for (const h of this.hits) h.a += dt;
		this.hits = this.hits.filter((h) => h.a < 0.5);
		if (!live) return;
		// the crosshair: the pointer, or the arrow keys
		if (this.moved) {
			this.cx = this.inp.mx;
			this.cy = this.inp.my;
		}
		const kx = (this.inp.right ? 1 : 0) - (this.inp.left ? 1 : 0), ky = (this.inp.down ? 1 : 0) - (this.inp.up ? 1 : 0);
		this.cx = Math.max(0.02, Math.min(0.98, this.cx + kx * 0.9 * dt));
		this.cy = Math.max(0.04, Math.min(0.92, this.cy + ky * 0.9 * dt));
		this.#cool -= dt;
		if (this.inp.fire && this.#cool <= 0) {
			this.#cool = HELI_RATE;
			const x = this.cx + (this.r() - 0.5) * 0.02, y = this.cy + (this.r() - 0.5) * 0.02;
			this.hits.push({ x, y, a: 0 });
			this.events.push({ t: 'shot' });
			for (const s of this.soldiers) {
				if (s.dead >= 0 || Math.hypot((s.x - x) * ASPECT, s.y - y) > HELI_R) continue;
				s.dead = 0;
				this.kills++;
				this.fx.push({ x: s.x, y: s.y - 0.04, a: 0, text: '+1', good: true });
				this.events.push({ t: 'hit' });
			}
			if (this.kills >= HELI_TARGET) this.win();
		}
		if (this.left <= 0) this.lose('time');
	}
}

// ---------- burger: catch them on a tray ----------

export const BURGER_TIME = 16;
export const BURGER_TARGET = 10;
export const BURGER_STRIKES = 3;
export const TRAY_Y = 0.86;
export const TRAY_HALF = 0.085;
export interface Falling {
	x: number;
	y: number;
	v: number;
	burnt: boolean;
	spin: number;
	/** caught / missed: gone */
	gone: boolean;
}
export class BurgerRain extends Mini {
	readonly kind = 'burger';
	tray = 0.5;
	caught = 0;
	strikes = 0;
	items: Falling[] = [];
	#spawn = 0.3;
	get left() {
		return Math.max(0, BURGER_TIME - (this.t - READY));
	}
	protected tick(dt: number, live: boolean) {
		if (live) {
			if (this.moved) this.tray = this.inp.mx;
			const k = (this.inp.right ? 1 : 0) - (this.inp.left ? 1 : 0);
			this.tray = Math.max(TRAY_HALF, Math.min(1 - TRAY_HALF, this.tray + k * 1.15 * dt));
			this.#spawn -= dt;
			if (this.#spawn <= 0) {
				this.#spawn = Math.max(0.26, 0.42 - (this.t - READY) * 0.01) + this.r() * 0.1;
				this.items.push({ x: 0.06 + this.r() * 0.88, y: -0.06, v: 0.34 + this.r() * 0.22 + (this.t - READY) * 0.012, burnt: this.r() < 0.25, spin: (this.r() - 0.5) * 6, gone: false });
			}
		}
		for (const f of this.items) {
			if (f.gone) continue;
			const from = f.y;
			f.y += f.v * dt;
			if (!live) continue;
			if (from < TRAY_Y && f.y >= TRAY_Y && Math.abs(f.x - this.tray) < TRAY_HALF + 0.02) {
				f.gone = true;
				this.fx.push({ x: this.tray, y: TRAY_Y - 0.08, a: 0, text: f.burnt ? 'BURNT!' : '+1', good: !f.burnt });
				if (f.burnt) {
					this.strikes++;
					this.events.push({ t: 'bad' });
					if (this.strikes >= BURGER_STRIKES) this.lose('burnt');
				} else {
					this.caught++;
					this.events.push({ t: 'good' });
					if (this.caught >= BURGER_TARGET) this.win();
				}
			}
			if (f.y > 1.1) f.gone = true;
		}
		this.items = this.items.filter((f) => !f.gone);
		if (live && this.left <= 0) this.lose('time');
	}
}

// ---------- duel: quick draw ----------

export const DUEL_ROUNDS = 3;
/** how long you have after DRAW! in each round */
export const DUEL_WINDOW = [0.8, 0.65, 0.52];
export class Duel extends Mini {
	readonly kind = 'duel';
	round = 0;
	/** 'wait' = hands on holsters, 'draw' = shoot now, 'down' = this round's enemy is down */
	phase: 'wait' | 'draw' | 'down' = 'wait';
	/** seconds in this phase, and when DRAW! comes */
	pt = 0;
	#waitFor = 0;
	/** how fast you drew in each round (seconds) */
	times: number[] = [];
	constructor(seed: number) {
		super(seed);
		this.#waitFor = this.#wait();
	}
	#wait() {
		return 1.1 + this.r() * 1.6;
	}
	protected tick(dt: number, live: boolean) {
		if (!live) return;
		this.pt += dt;
		const shot = this.press('fire') || this.press('up');
		if (this.phase === 'wait') {
			if (shot) return this.lose('early');
			if (this.pt >= this.#waitFor) {
				this.phase = 'draw';
				this.pt = 0;
				this.events.push({ t: 'draw' });
			}
		} else if (this.phase === 'draw') {
			if (shot) {
				this.times.push(this.pt);
				this.phase = 'down';
				this.pt = 0;
				this.events.push({ t: 'hit' });
				if (this.round === DUEL_ROUNDS - 1) this.win();
			} else if (this.pt > DUEL_WINDOW[this.round]) {
				this.events.push({ t: 'shot' });
				this.lose('slow');
			}
		} else if (this.pt > 0.9) {
			this.round++;
			this.phase = 'wait';
			this.pt = 0;
			this.#waitFor = this.#wait();
		}
	}
}

// ---------- trip: flap through the smoke ----------

export const TRIP_T = 12;
export const TRIP_X = 0.24;
export const TRIP_R = 0.035;
const GRAV = 1.5;
const FLAP = -0.52;
export const TRIP_SPEED = 0.3;
export const COL_W = 0.07;
export interface SmokeCol {
	x: number;
	/** the gap's middle and half height */
	gap: number;
	half: number;
	leaf: boolean;
}
export class HolkTrip extends Mini {
	readonly kind = 'trip';
	y = 0.45;
	vy = 0;
	leaves = 0;
	cols: SmokeCol[] = [];
	#spawn = 0.4;
	get left() {
		return Math.max(0, TRIP_T - (this.t - READY));
	}
	protected tick(dt: number, live: boolean) {
		if (!live) {
			// the title card: bob in place
			if (!this.over) this.y = 0.45 + Math.sin(this.t * 4) * 0.02;
			return;
		}
		if (this.press('fire') || this.press('up')) {
			this.vy = FLAP;
			this.events.push({ t: 'flap' });
		}
		this.vy = Math.min(0.9, this.vy + GRAV * dt);
		this.y += this.vy * dt;
		this.#spawn -= dt;
		if (this.#spawn <= 0 && this.left > 1.6) {
			this.#spawn = 1.35;
			this.cols.push({ x: 1.05, gap: 0.28 + this.r() * 0.44, half: 0.17, leaf: true });
		}
		for (const c of this.cols) {
			c.x -= TRIP_SPEED * dt;
			const inX = Math.abs(c.x - TRIP_X) * ASPECT < COL_W * ASPECT * 0.5 + TRIP_R;
			if (inX && Math.abs(this.y - c.gap) > c.half - TRIP_R) return this.lose('smoke');
			if (c.leaf && Math.abs(c.x - TRIP_X) < 0.02 && Math.abs(this.y - c.gap) < 0.08) {
				c.leaf = false;
				this.leaves++;
				this.fx.push({ x: TRIP_X, y: this.y - 0.06, a: 0, text: '+1 LEAF', good: true });
				this.events.push({ t: 'good' });
			}
		}
		this.cols = this.cols.filter((c) => c.x > -0.1);
		if (this.y < 0.02 || this.y > 0.98) return this.lose('smoke');
		if (this.left <= 0) this.win();
	}
}

// ---------- hack: arrow codes ----------

export type Arrow = 'L' | 'R' | 'U' | 'D';
export const HACK_LENGTHS = [4, 5, 6];
export const HACK_TIME = 5;
export class HackRun extends Mini {
	readonly kind = 'hack';
	round = 0;
	codes: Arrow[][];
	/** how many of this round's arrows are typed */
	at = 0;
	/** seconds in this round */
	rt = 0;
	/** a short pause after a round */
	#gap = 0;
	constructor(seed: number) {
		super(seed);
		const all: Arrow[] = ['L', 'R', 'U', 'D'];
		this.codes = HACK_LENGTHS.map((n) => Array.from({ length: n }, () => all[Math.floor(this.r() * 4)]));
	}
	get code() {
		return this.codes[Math.min(this.round, this.codes.length - 1)];
	}
	get timeLeft() {
		return Math.max(0, HACK_TIME - this.rt);
	}
	protected tick(dt: number, live: boolean) {
		if (!live) return;
		if (this.#gap > 0) {
			this.#gap -= dt;
			return;
		}
		this.rt += dt;
		const keys: [Arrow, 'left' | 'right' | 'up' | 'down'][] = [
			['L', 'left'],
			['R', 'right'],
			['U', 'up'],
			['D', 'down']
		];
		for (const [a, k] of keys) {
			if (!this.press(k)) continue;
			if (this.code[this.at] !== a) return this.lose('wrong');
			this.at++;
			this.events.push({ t: 'good' });
			if (this.at >= this.code.length) {
				if (this.round === this.codes.length - 1) return this.win();
				this.round++;
				this.at = 0;
				this.rt = 0;
				this.#gap = 0.5;
				this.events.push({ t: 'hit' });
			}
			return;
		}
		if (this.rt > HACK_TIME) this.lose('time');
	}
}

export type ArcGame = HeliRun | BurgerRain | Duel | HolkTrip | HackRun;

export function makeArc(kind: ArcKind, seed: number): ArcGame {
	switch (kind) {
		case 'heli':
			return new HeliRun(seed);
		case 'burger':
			return new BurgerRain(seed);
		case 'duel':
			return new Duel(seed);
		case 'trip':
			return new HolkTrip(seed);
		case 'hack':
			return new HackRun(seed);
	}
}

/**
 * Abscars Madness: more Madness specials (2026-11-29, the user picked from a list: "gör 2. 3. 8. och sedan en 'Who
 * Mekkar Fastest?' där vi simulerar att rulla en joint"). Three full-screen minigames, pure and seeded (drawn by
 * madMinisArt.ts, run by engine.ts `special.mini`):
 * - `DriveThru` (Burgi Drive-Thru Rush): cars pull up with an order; serve it item by item (◀ burger, ▼ fries,
 *   ▶ soda, ▲ shake, or tap the buttons) before their patience runs out. Serve SERVE_WIN cars in DRIVE_T = a win.
 * - `SlotSpin` (Madness Slot): a one-armed bandit; pull, then stop the reels one by one. Three of a kind = the big
 *   prize of that symbol, a pair = the small one, nothing = a little cash. Always pays something.
 * - `RollRace` ("Who Mekkar Fastest?"): roll one faster than a couch buddy: grind (alternate ◀ ▶), fill the paper
 *   (move ◀ ▶ and hold fire over the thin spots, don't spill), roll (press the arrows as shown), seal (hold, let go
 *   in the green). Finish before the buddy = a win.
 * Input comes as `MiniInput`: the arrows / jump as up, fire (click / tap), and the aim point as shares of the screen.
 */
import { seeded } from './breach.ts';

export type MiniKind = 'drive' | 'slot' | 'roll';
export interface MiniInput {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	fire: boolean;
	/** the aim point, shares of the screen (for tapping on-screen buttons) */
	ax: number;
	ay: number;
}
export type MiniEvent = { t: 'sfx'; e: string } | { t: 'cash'; n: number };

/** the shared bits: time, the end, a press = down now and not last frame */
abstract class Mini {
	t = 0;
	ended = false;
	won = false;
	events: MiniEvent[] = [];
	#prev: MiniInput = { left: false, right: false, up: false, down: false, fire: false, ax: 0, ay: 0 };
	protected r: () => number;
	constructor(seed: number) {
		this.r = seeded(seed);
	}
	protected pressed(i: MiniInput, k: 'left' | 'right' | 'up' | 'down' | 'fire') {
		return i[k] && !this.#prev[k];
	}
	protected sfx(e: string) {
		this.events.push({ t: 'sfx', e });
	}
	step(dt: number, i: MiniInput) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		this.tick(dt, i);
		this.#prev = { ...i };
	}
	protected abstract tick(dt: number, i: MiniInput): void;
}

// ===================== Burgi Drive-Thru Rush =====================

export const ITEMS = ['burger', 'fries', 'soda', 'shake'] as const;
export type Item = (typeof ITEMS)[number];
/** which arrow serves which item (same order as the on-screen buttons, left to right) */
export const ITEM_KEY: Record<Item, 'left' | 'down' | 'right' | 'up'> = { burger: 'left', fries: 'down', soda: 'right', shake: 'up' };
/** the on-screen buttons: centre x (share of the screen), the row's y and half sizes */
export const BTN_X = [0.2, 0.4, 0.6, 0.8] as const;
export const BTN_Y = 0.86;
export const BTN_HW = 0.085;
export const BTN_HH = 0.1;
export const DRIVE_T = 30;
export const SERVE_WIN = 5;
/** what a served order pays, plus a tip for every second of patience left */
export const ORDER_CASH = 15;
export const TIP = 3;
const PATIENCE = 8;
const WRONG_COST = 1.5;
const PULL_IN = 0.8;
const PULL_OUT = 0.7;

export interface Car {
	order: Item[];
	served: number;
	patience: number;
	max: number;
	/** 0 → 1 pulling in, then at the window; leaving: 0 → 1 driving off */
	inT: number;
	outT: number;
	happy: boolean | null;
	tone: number;
	/** a short shake after a wrong item */
	wrongT: number;
}

export class DriveThru extends Mini {
	readonly kind = 'drive' as const;
	car: Car;
	servedCars = 0;
	missed = 0;
	cash = 0;
	/** the last button pressed (art: it lights up) */
	lit: Item | null = null;
	litT = 0;
	done = false;
	hold = 0;

	constructor(seed: number) {
		super(seed);
		this.car = this.#newCar();
	}

	#newCar(): Car {
		const n = 2 + Math.floor(this.r() * (this.servedCars > 2 ? 3 : 2));
		const order: Item[] = [];
		for (let k = 0; k < n; k++) order.push(ITEMS[Math.floor(this.r() * ITEMS.length)]);
		const max = Math.max(5, PATIENCE - this.servedCars * 0.35);
		return { order, served: 0, patience: max, max, inT: 0, outT: 0, happy: null, tone: Math.floor(this.r() * 6), wrongT: 0 };
	}

	/** which item a tap at (ax, ay) is on */
	static buttonAt(ax: number, ay: number): Item | null {
		if (Math.abs(ay - BTN_Y) > BTN_HH) return null;
		const k = BTN_X.findIndex((x) => Math.abs(ax - x) <= BTN_HW);
		return k < 0 ? null : ITEMS[k];
	}

	protected tick(dt: number, i: MiniInput) {
		this.litT = Math.max(0, this.litT - dt);
		const c = this.car;
		c.wrongT = Math.max(0, c.wrongT - dt);
		if (this.done) {
			this.hold += dt;
			if (c.happy !== null) c.outT = Math.min(1, c.outT + dt / PULL_OUT);
			if (this.hold >= 1.8) this.ended = true;
			return;
		}
		if (this.t >= DRIVE_T) {
			this.done = true;
			this.won = this.servedCars >= SERVE_WIN;
			this.sfx(this.won ? 'win' : 'lose');
			return;
		}
		if (c.happy !== null) {
			c.outT += dt / PULL_OUT;
			if (c.outT >= 1) this.car = this.#newCar();
			return;
		}
		if (c.inT < 1) {
			c.inT = Math.min(1, c.inT + dt / PULL_IN);
			if (c.inT >= 1) this.sfx('honk');
			return;
		}
		c.patience -= dt;
		if (c.patience <= 0) {
			c.happy = false;
			this.missed++;
			this.sfx('bad');
			return;
		}
		let item: Item | null = null;
		for (const it of ITEMS) if (this.pressed(i, ITEM_KEY[it])) item = it;
		if (!item && this.pressed(i, 'fire')) item = DriveThru.buttonAt(i.ax, i.ay);
		if (!item) return;
		this.lit = item;
		this.litT = 0.18;
		if (item === c.order[c.served]) {
			c.served++;
			this.sfx('good');
			if (c.served >= c.order.length) {
				c.happy = true;
				this.servedCars++;
				const n = ORDER_CASH + Math.round(c.patience * TIP);
				this.cash += n;
				this.events.push({ t: 'cash', n });
				this.sfx('serve');
			}
		} else {
			c.patience -= WRONG_COST;
			c.wrongT = 0.35;
			this.sfx('wrong');
		}
	}
}

// ===================== Madness Slot =====================

export const SYMBOLS = ['burger', 'skull', 'cash', 'gun', 'leaf', 'bomb'] as const;
export type Sym = (typeof SYMBOLS)[number];
/** each reel's strip: some symbols more often than others (skull = the boost, rarer) */
const STRIP: Sym[] = ['burger', 'cash', 'leaf', 'bomb', 'gun', 'burger', 'cash', 'skull', 'leaf', 'bomb', 'cash', 'gun'];
/** symbols per second while a reel spins; how long before a reel stops by itself */
export const REEL_SPEED = 9;
const AUTO_STOP = 3;
const AUTO_PULL = 3;
export interface Prize {
	sym: Sym | null;
	big: boolean;
}
export class SlotSpin extends Mini {
	readonly kind = 'slot' as const;
	phase: 'ready' | 'spin' | 'show' = 'ready';
	/** each reel's position along its strip (symbols), whether it's stopped */
	pos = [0, 0, 0];
	stopped = [false, false, false];
	strips: Sym[][];
	prize: Prize | null = null;
	/** the lever's pull (art) */
	lever = 0;
	hold = 0;
	#spinT = 0;

	constructor(seed: number) {
		super(seed);
		// the same strip, each reel starting somewhere else and shuffled a little
		this.strips = [0, 1, 2].map(() => {
			const s = [...STRIP];
			for (let k = s.length - 1; k > 0; k--) {
				const j = Math.floor(this.r() * (k + 1));
				[s[k], s[j]] = [s[j], s[k]];
			}
			return s;
		});
		this.pos = [this.r() * 12, this.r() * 12, this.r() * 12];
	}

	/** the symbol a reel shows in the middle */
	showing(k: number) {
		const s = this.strips[k];
		return s[((Math.round(this.pos[k]) % s.length) + s.length) % s.length];
	}

	protected tick(dt: number, i: MiniInput) {
		const any = this.pressed(i, 'fire') || this.pressed(i, 'up') || this.pressed(i, 'down') || this.pressed(i, 'left') || this.pressed(i, 'right');
		this.lever = Math.max(0, this.lever - dt * 2);
		if (this.phase === 'ready') {
			if (any || this.t >= AUTO_PULL) {
				this.phase = 'spin';
				this.lever = 1;
				this.sfx('pull');
			}
			return;
		}
		if (this.phase === 'spin') {
			this.#spinT += dt;
			for (let k = 0; k < 3; k++) if (!this.stopped[k]) this.pos[k] += REEL_SPEED * (1 + k * 0.12) * dt;
			const next = this.stopped.indexOf(false);
			if (next >= 0 && (any || this.#spinT >= AUTO_STOP + next * 0.7)) {
				this.pos[next] = Math.round(this.pos[next]);
				this.stopped[next] = true;
				this.sfx('stop');
				if (next === 2) this.#settle();
			}
			return;
		}
		this.hold += dt;
		if (this.hold >= 2.4) this.ended = true;
	}

	#settle() {
		const s = [0, 1, 2].map((k) => this.showing(k));
		const count = new Map<Sym, number>();
		for (const x of s) count.set(x, (count.get(x) ?? 0) + 1);
		let best: Sym | null = null, n = 1;
		for (const [k, v] of count) if (v > n) [best, n] = [k, v];
		this.prize = { sym: best, big: n === 3 };
		this.won = n >= 2;
		this.phase = 'show';
		this.sfx(n === 3 ? 'jackpot' : n === 2 ? 'win' : 'lose');
	}
}

// ===================== Who Mekkar Fastest? =====================

export type RollStage = 'grind' | 'fill' | 'roll' | 'seal';
export const STAGES: RollStage[] = ['grind', 'fill', 'roll', 'seal'];
/** grind: progress per alternating press */
export const GRIND_STEP = 0.07;
/** fill: the paper's spots, how fast holding fills one, when it spills */
export const SPOTS = 6;
export const FILL_RATE = 1.6;
export const SPILL = 1.35;
const CURSOR_SPEED = 1.5;
/** roll: arrows to press */
export const ROLL_KEYS = 6;
/** seal: the lick meter's green band */
export const SEAL_MID = 0.7;
export const SEAL_HALF = 0.1;
const SEAL_RATE = 0.8;
export type Arrow = 'left' | 'right' | 'up' | 'down';

export class RollRace extends Mini {
	readonly kind = 'roll' as const;
	/** the buddy you race (index into the art's two) and how long they take */
	buddy: 0 | 1;
	buddyTime: number;
	stage = 0;
	/** grind progress 0 … 1 and the last key, fill spots + cursor, roll arrows, seal meter */
	grind = 0;
	lastKey: 'left' | 'right' | null = null;
	spots: number[] = new Array(SPOTS).fill(0);
	cursor = 0;
	spillT = 0;
	arrows: Arrow[] = [];
	arrowAt = 0;
	wrongT = 0;
	seal = 0;
	sealing = false;
	myTime = 0;
	finished = false;
	buddyDone = false;
	hold = 0;

	constructor(seed: number) {
		super(seed);
		this.buddy = this.r() < 0.5 ? 0 : 1;
		this.buddyTime = 13 + this.r() * 5;
		const A: Arrow[] = ['left', 'right', 'up', 'down'];
		for (let k = 0; k < ROLL_KEYS; k++) this.arrows.push(A[Math.floor(this.r() * 4)]);
	}

	get stageName(): RollStage {
		return STAGES[Math.min(STAGES.length - 1, this.stage)];
	}
	/** the buddy's progress 0 … 1 */
	get buddyProgress() {
		return Math.min(1, this.t / this.buddyTime);
	}
	/** your progress 0 … 1 (a quarter per stage) */
	get myProgress() {
		const part = [this.grind, this.spots.reduce((a, b) => a + Math.min(1, b), 0) / SPOTS, this.arrowAt / ROLL_KEYS, this.seal >= SEAL_MID - SEAL_HALF ? 1 : 0][Math.min(3, this.stage)] ?? 1;
		return Math.min(1, (this.stage + (this.finished ? 0 : part)) / STAGES.length);
	}

	#nextStage() {
		this.stage++;
		this.sfx('stage');
		if (this.stage >= STAGES.length) {
			this.finished = true;
			this.myTime = this.t;
			this.won = !this.buddyDone;
			this.sfx(this.won ? 'win' : 'lose');
		}
	}

	protected tick(dt: number, i: MiniInput) {
		if (this.finished || this.buddyDone) {
			this.hold += dt;
			if (this.hold >= 2) this.ended = true;
			return;
		}
		if (this.t >= this.buddyTime) {
			this.buddyDone = true;
			this.won = false;
			this.sfx('lose');
			return;
		}
		this.wrongT = Math.max(0, this.wrongT - dt);
		const st = this.stageName;
		if (st === 'grind') {
			for (const k of ['left', 'right'] as const)
				if (this.pressed(i, k)) {
					if (k !== this.lastKey) {
						this.grind = Math.min(1, this.grind + GRIND_STEP);
						this.sfx('grind');
					}
					this.lastKey = k;
				}
			if (this.grind >= 1) this.#nextStage();
		} else if (st === 'fill') {
			if (this.spillT > 0) {
				this.spillT -= dt;
				return;
			}
			const want = (i.right ? 1 : 0) - (i.left ? 1 : 0);
			this.cursor = Math.max(0, Math.min(SPOTS - 1, this.cursor + want * CURSOR_SPEED * SPOTS * 0.3 * dt));
			if (i.fire || i.up) {
				const k = Math.round(this.cursor);
				this.spots[k] += FILL_RATE * dt;
				if (this.spots[k] >= SPILL) {
					this.spots[k] = 1;
					this.spillT = 0.6;
					this.sfx('spill');
				}
			}
			if (this.spots.every((s) => s >= 1)) this.#nextStage();
		} else if (st === 'roll') {
			for (const k of ['left', 'right', 'up', 'down'] as const)
				if (this.pressed(i, k)) {
					if (k === this.arrows[this.arrowAt]) {
						this.arrowAt++;
						this.sfx('good');
					} else {
						this.wrongT = 0.3;
						this.sfx('wrong');
					}
				}
			if (this.arrowAt >= ROLL_KEYS) this.#nextStage();
		} else {
			const hold = i.fire || i.up;
			if (hold) {
				this.sealing = true;
				this.seal = Math.min(1.05, this.seal + SEAL_RATE * dt);
				if (this.seal >= 1.05) {
					this.seal = 0;
					this.sealing = false;
					this.sfx('wrong');
				}
			} else if (this.sealing) {
				this.sealing = false;
				if (Math.abs(this.seal - SEAL_MID) <= SEAL_HALF) {
					this.seal = 1;
					this.#nextStage();
				} else {
					this.seal = 0;
					this.sfx('wrong');
				}
			}
		}
	}
}

export type AnyMini = DriveThru | SlotSpin | RollRace;
export function makeMini(kind: MiniKind, seed: number): AnyMini {
	return kind === 'drive' ? new DriveThru(seed) : kind === 'slot' ? new SlotSpin(seed) : new RollRace(seed);
}

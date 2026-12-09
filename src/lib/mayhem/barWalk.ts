/**
 * Abscars Madness: Skeddbar you walk through (2026-12-03, the user: "den ska fungera likadant som HQ. man ser från sidan
 * o går inne i baren", "inte bara en bild på en bar som den är nu"). One long room seen from the side like an HQ room:
 * walk (A/D), jump + double jump (Space), dash (C), drop through a ledge (S), use a spot (E / Enter, or tap it).
 * The same feel as hq.ts (the same numbers), but its own small world: the bar is no part of the HQ building.
 * Pure: no DOM. MadnessBarWalk.svelte runs and draws it, scripts/madness-bar-walk.test.js tests it.
 * The room is the GPT painting assets/mayhem/skeddbar/bar.webp (order ritningar/till-designer/39-skedd-gang),
 * 4 px per unit, its bottom edge = the floor: every x below is measured on that painting.
 */

/**
 * The painting: 3388 × 868 px at 4 px per unit (like the HQ rooms) = 847 × 217 units. Repainted 2026-12-04 in real-life
 * scale against the operator (87 units = 1.80 m; the user: the machine and the jukebox were far too big): door ≈ 1.1×,
 * jukebox + Abscar's Fortune ≈ 0.9× his height, counter waist-high. The camera shows its whole height
 * (BAR_VIEW_H), so the operator stands a little bigger on screen than in the HQ: a cosy room.
 */
export const BAR_PIC = { w: 847, h: 217 } as const;
export const BAR_W = BAR_PIC.w;
export const BAR_VIEW_H = BAR_PIC.h;
/** the feet line on the plank floor, and the underside of the ceiling beams (a jump bumps its head there) */
export const BAR_FLOOR = 196;
export const BAR_CEIL = 9;

export type BarSpot = 'door' | 'seat' | 'fortune';
/**
 * Where you can do something: the front door (back out to the car), a seat at the counter (the middle stool: the drink
 * menu, barDrinks.ts, 2026-12-09) and Abscar's Fortune. x = where you stand to use it,
 * hit = how wide a tap on it counts, tagY = how high its "use" prompt floats (units from the top).
 */
export const BAR_SPOTS: { id: BarSpot; x: number; hit: number; tagY: number }[] = [
	{ id: 'door', x: 47, hit: 26, tagY: 97 },
	{ id: 'seat', x: 267, hit: 45, tagY: 112 },
	{ id: 'fortune', x: 728, hit: 30, tagY: 110 }
];
/** how near a spot you must stand to use it */
export const BAR_NEAR = 40;
/** where you come in: just inside the front door, facing the bar */
export const BAR_START = 82;

/** one-way ledges you can jump onto and drop through: the bar counter, the five stools, the two booth tables */
export interface BarLedge {
	x: number;
	y: number;
	w: number;
}
export const BAR_LEDGES: BarLedge[] = [
	{ x: 138, y: 152, w: 256 }, // the bar counter's top
	...[169, 219, 267, 316, 363].map((x) => ({ x: x - 11, y: 164, w: 22 })), // the stools' seats
	{ x: 474, y: 156, w: 37 }, // the booth tables
	{ x: 567, y: 156, w: 37 }
];

export interface BarInput {
	left: boolean;
	right: boolean;
	jump: boolean;
	down: boolean;
	dash: boolean;
}
export const BAR_NO_INPUT: BarInput = { left: false, right: false, jump: false, down: false, dash: false };

export type BarEvent = { t: 'jump'; n: number } | { t: 'land' } | { t: 'dash' } | { t: 'arrive'; spot: BarSpot };

// the HQ's own numbers (hq.ts), so walking in the bar feels the same as at home
const GRAV = 1500;
const WALK = 150;
const JUMP = 520;
const JUMP2 = 470;
const DASH_V = 420;
const DASH_T = 0.16;
const BODY_TOP = 92;
/** you can't walk into the walls: half a body from each end */
const EDGE = 14;

export class BarWalk {
	x: number;
	y = BAR_FLOOR;
	vx = 0;
	vy = 0;
	facing: 1 | -1 = 1;
	onGround = true;
	/** standing on ledge i (-1 = the floor) */
	ledge = -1;
	jumps = 0;
	drop = 0;
	dashT = 0;
	dashCool = 0;
	/** the walk cycle (painter.ts reads it) */
	walk = 0;
	t = 0;
	/** walking somewhere by itself (a tap): the x to reach, and the spot to use when there */
	target: { x: number; spot: BarSpot | null } | null = null;
	events: BarEvent[] = [];
	#prev: BarInput = { ...BAR_NO_INPUT };

	constructor(x = BAR_START) {
		this.x = Math.max(EDGE, Math.min(BAR_W - EDGE, x));
	}

	/** the spot you stand at (on the floor, not up on a ledge), if any */
	near(): BarSpot | null {
		if (!this.onGround || this.ledge >= 0) return null;
		let best: BarSpot | null = null;
		let d = BAR_NEAR;
		for (const s of BAR_SPOTS) {
			const k = Math.abs(s.x - this.x);
			if (k < d) {
				d = k;
				best = s.id;
			}
		}
		return best;
	}

	/** walk to an x by yourself (a tap); with a spot, it is used when you get there (an 'arrive' event) */
	walkTo(x: number, spot: BarSpot | null = null) {
		this.target = { x: Math.max(EDGE, Math.min(BAR_W - EDGE, x)), spot };
	}

	step(dt: number, inp: BarInput) {
		this.events = [];
		this.t += dt;
		const press = (k: keyof BarInput) => inp[k] && !this.#prev[k];
		// any key of your own takes over from walking by yourself
		if (inp.left || inp.right || press('jump') || press('dash') || press('down')) this.target = null;
		let want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		if (this.target) {
			const dx = this.target.x - this.x;
			if (Math.abs(dx) < 4) {
				const spot = this.target.spot;
				this.target = null;
				this.vx = 0;
				if (spot) {
					// face the thing you came to use
					const s = BAR_SPOTS.find((q) => q.id === spot);
					if (s && Math.abs(s.x - this.x) > 1) this.facing = s.x > this.x ? 1 : -1;
					if (this.near() === spot) this.events.push({ t: 'arrive', spot });
				}
				want = 0;
			} else want = Math.sign(dx);
		}
		this.dashCool = Math.max(0, this.dashCool - dt);
		this.drop = Math.max(0, this.drop - dt);

		if (want) this.facing = want > 0 ? 1 : -1;
		if (this.dashT > 0) {
			this.dashT -= dt;
			this.vx = this.facing * DASH_V;
		} else {
			const acc = this.onGround ? 1400 : 900;
			// slow down near a tap's target so you stop on it instead of running past
			const top = this.target ? Math.min(WALK, Math.abs(this.target.x - this.x) * 6 + 30) : WALK;
			this.vx += Math.max(-acc * dt, Math.min(acc * dt, want * top - this.vx));
		}
		if (press('dash') && this.dashCool <= 0) {
			this.dashT = DASH_T;
			this.dashCool = 0.55;
			this.events.push({ t: 'dash' });
		}
		if (press('jump')) {
			if (this.onGround) {
				this.vy = -JUMP;
				this.onGround = false;
				this.ledge = -1;
				this.jumps = 1;
				this.events.push({ t: 'jump', n: 1 });
			} else if (this.jumps < 2) {
				this.vy = -JUMP2;
				this.jumps = 2;
				this.events.push({ t: 'jump', n: 2 });
			}
		}
		if (press('down') && this.onGround && this.ledge >= 0) {
			this.drop = 0.2;
			this.onGround = false;
			this.ledge = -1;
		}

		// move
		this.x = Math.max(EDGE, Math.min(BAR_W - EDGE, this.x + this.vx * dt));
		if (Math.abs(this.vx) < 1 && !want) this.vx = 0;
		if (!this.onGround) {
			const was = this.y;
			this.vy = Math.min(900, this.vy + GRAV * (this.vy < 0 && !inp.jump ? 1.8 : 1) * dt);
			this.y += this.vy * dt;
			if (this.y - BODY_TOP < BAR_CEIL && this.vy < 0) {
				this.y = BAR_CEIL + BODY_TOP;
				this.vy = 0;
			}
			if (this.vy >= 0) {
				let land: number | null = null;
				let li = -1;
				if (this.drop <= 0)
					for (let i = 0; i < BAR_LEDGES.length; i++) {
						const l = BAR_LEDGES[i];
						if (was <= l.y && this.y >= l.y && this.x > l.x && this.x < l.x + l.w && (land === null || l.y < land)) {
							land = l.y;
							li = i;
						}
					}
				if (land === null && this.y >= BAR_FLOOR) land = BAR_FLOOR;
				if (land !== null) {
					if (this.vy > 380) this.events.push({ t: 'land' });
					this.y = land;
					this.vy = 0;
					this.onGround = true;
					this.ledge = li;
					this.jumps = 0;
				}
			}
		} else if (this.ledge >= 0) {
			const l = BAR_LEDGES[this.ledge];
			// walked off the end of the counter: fall
			if (this.x < l.x || this.x > l.x + l.w) {
				this.onGround = false;
				this.ledge = -1;
				this.jumps = 1;
			}
		} else this.y = BAR_FLOOR;
		if (this.onGround && Math.abs(this.vx) > 40) this.walk += Math.abs(this.vx) * dt * 0.05;
		this.#prev = { ...inp };
	}
}

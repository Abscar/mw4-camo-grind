/**
 * Abscars Madness: the drift run, the third Madness special (2026-11-29, the user: "Nästa idé. Ett minidriftingspel").
 * The car picks you up like for the car run, but drops you on a little top-down track at night: it drives itself
 * forward, you steer (left / right) and pull the handbrake (jump) to throw it sideways. Sliding = points: the wider the
 * angle and the faster, the more, and a drift held longer climbs a multiplier (×1 … ×5). Straighten out for a moment
 * and the points are banked; hit the wall and the drift you were on is lost. 30 seconds; reach GOAL for super speed +
 * fire bullets, and the score pays cash. Pure and seeded; driftArt.ts draws it, engine.ts `special` runs it.
 *
 * Polish 2026-11-29 (the user: "kameran hänger inte riktigt med … lägg ner lite mer energi på däckspåren"): a real
 * camera (`camX/camY/zoom`, stepped here so it's testable): it looks ahead where the car is going with a smoothed
 * lead, pulls back as the speed climbs, never lets the car get near the edge, and shakes on a wall hit. Tyre marks
 * are kept per back wheel as unbroken strokes (`marks` with a `side` and a `gap` where a slide starts) that
 * darken with the angle; smoke puffs and wall sparks live on as their own particles.
 */

export const DRIFT_T = 30;
/** banked points that win the boost */
export const GOAL = 2500;
/** the track's half width (asphalt), and where the wall is */
export const HALF = 58;
export const WALL = 96;
const VMAX = 300;
const GAS = 240;
const TURN = 2.7;
const GRIP = 5.5;
const SLIP_GRIP = 0.55;
const MIN_SPEED = 90;
const MIN_ANGLE = 0.26;
const BANK_AFTER = 0.6;
const MULT_EVERY = 1.1;
const HOLD = 1.6;
/** the camera: look-ahead (seconds of velocity, capped), how quickly it eases, how much it pulls back at full speed */
const LEAD = 0.42;
const LEAD_MAX = 120;
const LEAD_EASE = 3.2;
const ZOOM_OUT = 0.24;
/** tyre-mark points kept (both wheels together) */
const MAX_MARKS = 3600;

export type DriftMark = { x: number; y: number; a: number; side: number; gap: boolean };

export type DriftEvent = { t: 'bank'; n: number } | { t: 'wall' } | { t: 'end' } | { t: 'mult'; n: number };

/** the centre line of the track: a closed loop of points (world units, about 860 × 480; the bends stay wider than the wall so its inside edge never folds) */
export const TRACK: { x: number; y: number }[] = (() => {
	const out: { x: number; y: number }[] = [];
	const n = 160;
	for (let i = 0; i < n; i++) {
		const t = (i / n) * Math.PI * 2;
		out.push({ x: 430 * Math.cos(t) + 30 * Math.sin(2 * t), y: 240 * Math.sin(t) });
	}
	return out;
})();

/** how far (x, y) is from the centre line, and the nearest point's index */
export function offTrack(x: number, y: number): { d: number; i: number; nx: number; ny: number } {
	let best = { d: Infinity, i: 0, nx: 0, ny: 0 };
	for (let i = 0; i < TRACK.length; i++) {
		const a = TRACK[i], b = TRACK[(i + 1) % TRACK.length];
		const dx = b.x - a.x, dy = b.y - a.y;
		const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
		const px = a.x + dx * k, py = a.y + dy * k;
		const d = Math.hypot(x - px, y - py);
		if (d < best.d) best = { d, i, nx: px, ny: py };
	}
	return best;
}

export class Drift {
	x = TRACK[0].x;
	y = TRACK[0].y;
	/** heading (radians) and velocity */
	h: number;
	vx = 0;
	vy = 0;
	t = 0;
	score = 0;
	/** the drift going on now: its points, its multiplier, how long it has lasted, how long you've been straight */
	combo = 0;
	mult = 1;
	held = 0;
	straight = 0;
	best = 0;
	finished = false;
	ended = false;
	hold = 0;
	/** tyre marks from the back wheels, newest last: `side` -1/1, `gap` = a new stroke starts here, `a` = how hard it slid (0 … 1) */
	marks: DriftMark[] = [];
	/** smoke puffs and wall sparks, aging out */
	puffs: { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number }[] = [];
	sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
	/** the camera: where it looks (world units), how far it's zoomed (1 = normal, smaller = pulled back), its shake */
	camX = TRACK[0].x;
	camY = TRACK[0].y;
	zoom = 1;
	shake = 0;
	/** how hard the tyres are sliding right now (0 … 1), for the skid sound */
	skid = 0;
	#leadX = 0;
	#leadY = 0;
	#wasSliding = false;
	#puffT = 0;
	#rng: number;
	events: DriftEvent[] = [];
	drifting = false;
	angle = 0;
	steer = 0;

	constructor(seed = 1) {
		const a = TRACK[0], b = TRACK[1];
		this.h = Math.atan2(b.y - a.y, b.x - a.x);
		this.#rng = seed >>> 0 || 1;
	}

	#r() {
		this.#rng = (Math.imul(this.#rng, 1664525) + 1013904223) >>> 0;
		return this.#rng / 2 ** 32;
	}

	/** the camera follows: a smoothed look-ahead, pulled back with speed, the car kept well inside the view */
	#camera(dt: number) {
		const sp = this.speed;
		// look ahead along the velocity, at most LEAD_MAX, eased so a spin or a wall bounce doesn't jerk it around
		let lx = this.vx * LEAD, ly = this.vy * LEAD;
		const ll = Math.hypot(lx, ly);
		if (ll > LEAD_MAX) {
			lx *= LEAD_MAX / ll;
			ly *= LEAD_MAX / ll;
		}
		const k = 1 - Math.exp(-LEAD_EASE * dt);
		this.#leadX += (lx - this.#leadX) * k;
		this.#leadY += (ly - this.#leadY) * k;
		// the camera sits on the car + the lead (no lag on the car itself, so it can never run away from it)
		this.camX = this.x + this.#leadX;
		this.camY = this.y + this.#leadY;
		// pull back as it speeds up
		const want = 1 - ZOOM_OUT * Math.min(1, sp / VMAX);
		this.zoom += (want - this.zoom) * (1 - Math.exp(-2.5 * dt));
		this.shake = Math.max(0, this.shake - dt * 3);
	}

	/** smoke, sparks: move and fade */
	#particles(dt: number) {
		for (const p of this.puffs) {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vx *= Math.exp(-1.5 * dt);
			p.vy *= Math.exp(-1.5 * dt);
			p.r += dt * 26;
			p.life -= dt;
		}
		this.puffs = this.puffs.filter((p) => p.life > 0);
		for (const p of this.sparks) {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vx *= Math.exp(-4 * dt);
			p.vy *= Math.exp(-4 * dt);
			p.life -= dt;
		}
		this.sparks = this.sparks.filter((p) => p.life > 0);
	}

	get speed() {
		return Math.hypot(this.vx, this.vy);
	}
	get won() {
		return this.finished && this.score >= GOAL;
	}
	/** what the run pays ($), banked like loot */
	get cash() {
		return Math.min(400, Math.floor(this.score / 50));
	}

	#bank() {
		if (this.combo > 0) {
			const n = Math.round(this.combo);
			this.score += n;
			this.best = Math.max(this.best, n);
			this.events.push({ t: 'bank', n });
		}
		this.combo = 0;
		this.mult = 1;
		this.held = 0;
	}

	step(dt: number, left: boolean, right: boolean, brake: boolean) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		const want = (right ? 1 : 0) - (left ? 1 : 0);
		this.steer += Math.max(-dt * 8, Math.min(dt * 8, want - this.steer));
		if (this.finished) {
			this.hold += dt;
			this.vx *= Math.exp(-2 * dt);
			this.vy *= Math.exp(-2 * dt);
			this.x += this.vx * dt;
			this.y += this.vy * dt;
			// rolling out: still inside the walls
			const o = offTrack(this.x, this.y);
			if (o.d > WALL) {
				this.x = o.nx + ((this.x - o.nx) * WALL) / o.d;
				this.y = o.ny + ((this.y - o.ny) * WALL) / o.d;
				this.vx *= 0.3;
				this.vy *= 0.3;
			}
			this.#wasSliding = false;
			this.skid = 0;
			this.#particles(dt);
			this.#camera(dt);
			if (this.hold >= HOLD) this.ended = true;
			return;
		}
		const fx = Math.cos(this.h), fy = Math.sin(this.h);
		let vf = this.vx * fx + this.vy * fy;
		let vl = -this.vx * fy + this.vy * fx;
		const sp = Math.hypot(vf, vl);
		const off = offTrack(this.x, this.y);
		const onRoad = off.d < HALF;
		// steering turns harder when sliding; it needs some speed to turn at all
		this.h += this.steer * TURN * (brake ? 1.3 : 1) * Math.min(1, sp / 120) * dt;
		// gas (the car drives itself), drag, much more drag on the dirt
		vf += GAS * (vf < VMAX ? 1 : 0) * dt;
		vf *= Math.exp(-(onRoad ? 0.25 : 2.4) * dt);
		// grip: the handbrake or a hard turn at speed lets the back step out
		const grip = brake ? SLIP_GRIP : Math.abs(this.steer) > 0.6 && sp > 200 ? GRIP * 0.5 : GRIP;
		vl *= Math.exp(-grip * dt);
		const nfx = Math.cos(this.h), nfy = Math.sin(this.h);
		// the velocity keeps its direction relative to the old heading, rebuilt on the new one: the car slides
		this.vx = fx * vf - fy * vl;
		this.vy = fy * vf + fx * vl;
		// a bit of the speed follows the nose (otherwise it'd never come out of a spin)
		const pull = Math.min(1, grip * 0.035);
		const s2 = Math.hypot(this.vx, this.vy);
		this.vx = this.vx * (1 - pull) + nfx * s2 * pull;
		this.vy = this.vy * (1 - pull) + nfy * s2 * pull;
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		// the wall
		const now = offTrack(this.x, this.y);
		if (now.d > WALL) {
			const k = WALL / now.d;
			this.x = now.nx + (this.x - now.nx) * k;
			this.y = now.ny + (this.y - now.ny) * k;
			// bounce off it: the part of the speed going into the wall goes back out, softened
			const nx = (this.x - now.nx) / WALL, ny = (this.y - now.ny) / WALL;
			const vn = this.vx * nx + this.vy * ny;
			if (vn > 0) {
				this.vx -= nx * vn * 1.4;
				this.vy -= ny * vn * 1.4;
				this.vx *= 0.8;
				this.vy *= 0.8;
			}
			if (vn > 40) {
				this.shake = Math.min(1, this.shake + vn / 220);
				for (let i = 0; i < Math.min(18, 4 + vn / 12); i++) {
					const a = Math.atan2(-ny, -nx) + (this.#r() - 0.5) * 2.2;
					const v = 60 + this.#r() * 160;
					this.sparks.push({ x: this.x + nx * 10, y: this.y + ny * 10, vx: Math.cos(a) * v + this.vx * 0.3, vy: Math.sin(a) * v + this.vy * 0.3, life: 0.25 + this.#r() * 0.35 });
				}
				if (this.combo > 0) {
					this.combo = 0;
					this.mult = 1;
					this.held = 0;
				}
				this.events.push({ t: 'wall' });
			}
		}
		// sliding: the angle between where the nose points and where the car goes
		const speed = this.speed;
		const vfx = this.vx * nfx + this.vy * nfy;
		this.angle = speed > 1 ? Math.acos(Math.max(-1, Math.min(1, vfx / speed))) : 0;
		this.drifting = onRoad && speed > MIN_SPEED && this.angle > MIN_ANGLE && this.angle < 2.6;
		if (this.drifting) {
			this.straight = 0;
			this.held += dt;
			const m = Math.min(5, 1 + Math.floor(this.held / MULT_EVERY));
			if (m > this.mult) {
				this.mult = m;
				this.events.push({ t: 'mult', n: m });
			}
			this.combo += speed * Math.min(1.2, this.angle) * dt * this.mult * 0.9;
		} else if (this.combo > 0) {
			this.straight += dt;
			if (this.straight >= BANK_AFTER) this.#bank();
		}
		// tyre marks from the back wheels whenever the tyres slide (also a hard handbrake below the scoring speed)
		const sliding = onRoad ? speed > 40 && this.angle > 0.18 && this.angle < 2.8 : false;
		if (sliding) {
			const a = Math.min(1, (this.angle - 0.12) * 1.4) * Math.min(1, speed / 220);
			for (const side of [-1, 1]) this.marks.push({ x: this.x - nfx * 12 - nfy * 7 * side, y: this.y - nfy * 12 + nfx * 7 * side, a, side, gap: !this.#wasSliding });
			if (this.marks.length > MAX_MARKS) {
				// drop from the front, and the stroke that's cut starts fresh
				this.marks.splice(0, this.marks.length - MAX_MARKS);
				this.marks[0].gap = true;
				if (this.marks[1]) this.marks[1].gap = true;
			}
			// smoke rolls off the back wheels
			this.#puffT -= dt;
			if (this.#puffT <= 0) {
				this.#puffT = 0.035;
				const side = this.#r() < 0.5 ? -1 : 1;
				const life = 0.7 + this.#r() * 0.6;
				this.puffs.push({ x: this.x - nfx * 14 - nfy * 7 * side, y: this.y - nfy * 14 + nfx * 7 * side, vx: this.vx * 0.15 + (this.#r() - 0.5) * 40, vy: this.vy * 0.15 + (this.#r() - 0.5) * 40, r: 5 + this.#r() * 4, life, max: life });
				if (this.puffs.length > 90) this.puffs.shift();
			}
		}
		this.#wasSliding = sliding;
		this.skid = sliding ? Math.min(1, (this.angle - 0.12) * 1.4) * Math.min(1, speed / 220) : 0;
		this.#particles(dt);
		this.#camera(dt);
		if (this.t >= DRIFT_T) {
			this.#bank();
			this.finished = true;
			this.events.push({ t: 'end' });
		}
	}
}

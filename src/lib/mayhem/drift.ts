/**
 * Abscars Madness: the drift run, the third Madness special (2026-11-29, the user: "Nästa idé. Ett minidriftingspel").
 * The car picks you up like for the car run, but drops you on a little top-down track at night: it drives itself
 * forward, you steer (left / right) and pull the handbrake (jump) to throw it sideways. Sliding = points: the wider the
 * angle and the faster, the more, and a drift held longer climbs a multiplier (×1 … ×5). Straighten out for a moment
 * and the points are banked; hit the wall and the drift you were on is lost. 30 seconds; reach GOAL for super speed +
 * fire bullets, and the score pays cash. Pure and seeded; driftArt.ts draws it, engine.ts `special` runs it.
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
	/** tyre marks (pairs of points, newest last) for the art */
	marks: { x: number; y: number; a: number }[] = [];
	events: DriftEvent[] = [];
	drifting = false;
	angle = 0;
	steer = 0;

	constructor(_seed = 1) {
		const a = TRACK[0], b = TRACK[1];
		this.h = Math.atan2(b.y - a.y, b.x - a.x);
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
			// tyre marks from the back wheels
			for (const side of [-1, 1]) this.marks.push({ x: this.x - nfx * 12 - nfy * 7 * side, y: this.y - nfy * 12 + nfx * 7 * side, a: Math.min(1, this.angle) });
			if (this.marks.length > 900) this.marks.splice(0, this.marks.length - 900);
		} else if (this.combo > 0) {
			this.straight += dt;
			if (this.straight >= BANK_AFTER) this.#bank();
		}
		if (this.t >= DRIFT_T) {
			this.#bank();
			this.finished = true;
			this.events.push({ t: 'end' });
		}
	}
}

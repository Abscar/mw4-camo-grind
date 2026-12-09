/**
 * Climbing and ledge grabs (2026-12-09, the Banplan's "Klätterväggar" + "Kantgrepp", built and tried in the test room
 * "Testrum: klättring" first). Two fixtures a level can have:
 *
 * - Climb surfaces (`climbs`): drainpipes, fences, ladders and ropes. ▲ (W / ↑, touch ▲) at one grabs it (on the ground,
 *   or in the air as you fly past: catching a pipe mid-jump is part of the flow); ▲ / ▼ climb, a fence also takes
 *   ← / →. Jump with a direction (or Space without ▲) kicks you off sideways with your air jump and dash given back;
 *   ▼ + jump just lets go. Up at the top you climb onto whatever is there; down at the foot you step off.
 * - Ledges (`ledges`): the top corner of a wall or block. Falling past one with your hands just under its edge while
 *   you steer (or face) into it catches it: you hang. ▲ or jump pulls you up onto it, ▼ lets go, jump away from the
 *   wall kicks off it like a wall jump.
 *
 * Pure game logic like gear.ts (no DOM); render.ts draws the surfaces (climbArt.ts) and the poses. The engine calls
 * `step` (in #playerStep, next to the gear, before the jump), `physics` (after the player's physics, holds you on the
 * surface), `reset` (respawn) and `busy` (no air steering, dash or ground slam while you hold on).
 */
import type { Fighter, Input, Mayhem } from './engine.ts';
import { FLOOR } from './levels.ts';

export type ClimbKind = 'pipe' | 'fence' | 'ladder' | 'rope';
/** Never rename a kind: levels and the art key on them. */
export const CLIMB_KINDS: readonly ClimbKind[] = ['pipe', 'fence', 'ladder', 'rope'];

/** a climb surface: x = its left edge for a fence, its middle for the others; from `top` down to `bottom` (default the floor) */
export interface ClimbDef {
	kind: ClimbKind;
	x: number;
	top: number;
	bottom?: number;
	/** a fence's width (the others have a fixed one) */
	w?: number;
}
/** a ledge: the corner (x, y) of a top surface; `dir` = the way you face while hanging from it (into the wall) */
export interface LedgeDef {
	x: number;
	y: number;
	dir: 1 | -1;
}

/** tuning (exported for the tests) */
export const CLIMB = {
	/** on a climb surface the hands sit this far above the feet (gear.ts uses the same) */
	hands: 78,
	/** hanging from a ledge the arms reach straight up: the edge is this far above the feet */
	hang: 98,
	/** on a pipe / ladder / rope the body hugs it from one side: the middle of the body is this far from it */
	hug: 7,
	/** climbing speed up per kind (px/s); down is faster */
	up: { pipe: 200, fence: 160, ladder: 230, rope: 170 } as Record<ClimbKind, number>,
	down: 1.7,
	/** across a fence */
	side: 130,
	/** the grab area's width (a fence uses its own `w`) */
	width: { pipe: 12, fence: 60, ladder: 28, rope: 8 } as Record<ClimbKind, number>,
	/** how far beside a surface you still catch it */
	reach: 15,
	/** the kick off a surface / a ledge: sideways and up (the engine's jump is 811) */
	jumpVx: 330,
	jumpVy: 660,
	/** after letting go, no new grab for this long */
	cool: 0.3,
	/** ledge catch window: the hands may be this far over / under the edge */
	catchOver: 10,
	catchUnder: 40,
	/** ...and the front of the body this far from the wall */
	catchX: 12,
	/** ledge catch: not while still flying up faster than this */
	catchVy: -140,
	/** the pull-up takes this long (s) and ends this far onto the top */
	pullT: 0.22,
	pullIn: 14,
	/** the body's half width (engine BODY.half) */
	half: 11
};

/** where you hold on: a climb, how far you've climbed (for the pose) and where your feet are */
export interface OnClimb {
	c: ClimbDef;
	x: number;
	y: number;
	/** px climbed in total, up or down (the painter puts hands and feet on rungs from it) */
	d: number;
}

/** the middle / edges of a surface */
export function climbSpan(c: ClimbDef): { x0: number; x1: number; mid: number } {
	if (c.kind === 'fence') {
		const w = c.w ?? CLIMB.width.fence;
		return { x0: c.x, x1: c.x + w, mid: c.x + w / 2 };
	}
	const h = CLIMB.width[c.kind] / 2;
	return { x0: c.x - h, x1: c.x + h, mid: c.x };
}

export class Climb {
	m: Mayhem;
	climbs: ClimbDef[];
	ledges: LedgeDef[];
	on: OnClimb | null = null;
	hang: LedgeDef | null = null;
	pull: { t: number; x0: number; y0: number; x1: number; y1: number } | null = null;
	/** ▼ was ours this frame (the engine skips its ground slam) */
	ateDown = false;
	/** the surface you could grab now (render shows a hint) */
	near: ClimbDef | null = null;
	#cool = 0;
	#prevHy = Infinity;

	constructor(m: Mayhem) {
		this.m = m;
		this.climbs = (m.level.climbs ?? []).map((c) => ({ ...c }));
		this.ledges = (m.level.ledges ?? []).map((l) => ({ ...l }));
	}

	/** holding on to something: the engine leaves the steering to us */
	get busy() {
		return !!this.on || !!this.hang || !!this.pull;
	}

	reset() {
		this.on = null;
		this.hang = null;
		this.pull = null;
		this.#cool = 0;
	}

	/** before the engine's jump: grab, climb, hang, pull up, let go */
	step(dt: number, inp: Input, press: (k: keyof Input) => boolean) {
		const m = this.m, p = m.player;
		this.ateDown = false;
		this.#cool -= dt;
		this.near = null;
		const hy = p.y - CLIMB.hands;
		const ry = p.y - CLIMB.hang;
		const prevRy = this.#prevHy;
		this.#prevHy = ry;
		if (p.hp <= 0) return this.reset();
		const up = !!inp.gas;
		const want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		const jump = press('jump');

		if (this.pull) {
			p.buffer = 0;
			return;
		}

		if (this.hang) {
			const l = this.hang;
			p.buffer = 0;
			if (press('down')) {
				this.ateDown = true;
				this.#letGo(p);
			} else if (jump && want === -l.dir) {
				// kick off the wall, like a wall jump
				this.hang = null;
				this.#kick(p, -l.dir as 1 | -1);
			} else if (up || jump) this.#pullUp(p, l.x + l.dir * CLIMB.pullIn, l.y);
			return;
		}

		if (this.on) {
			const o = this.on, c = o.c;
			p.buffer = 0;
			if (inp.down) this.ateDown = true;
			if (jump && inp.down) return this.#letGo(p);
			// jump with a direction (or Space without ▲) = kick off sideways; ▲ on its own climbs
			if (jump && (want !== 0 || !up)) {
				this.on = null;
				return this.#kick(p, (want || p.facing) as 1 | -1);
			}
			const sp = CLIMB.up[c.kind];
			const dy = (inp.down ? sp * CLIMB.down : 0) - (up ? sp : 0);
			const bottom = c.bottom ?? FLOOR;
			let ny = o.y + dy * dt;
			let nx = o.x;
			if (c.kind !== 'fence' && want) p.facing = want as 1 | -1;
			if (c.kind === 'fence' && want) {
				const s = climbSpan(c);
				nx = Math.max(s.x0 + 4, Math.min(s.x1 - 4, o.x + want * CLIMB.side * dt));
				p.facing = want as 1 | -1;
			}
			// the top: the hands reach the top end; climbing on puts you on what is up there
			const topY = c.top + CLIMB.hands;
			if (ny < topY) {
				ny = topY;
				if (up) {
					const spot = this.#topSpot(nx, c.top, p.facing);
					if (spot !== null) return this.#pullUp(p, spot, c.top);
				}
			}
			// the foot: step off onto the floor, or drop if there is nothing
			if (ny >= bottom) {
				ny = bottom;
				if (inp.down) {
					this.on = null;
					this.#cool = CLIMB.cool;
					p.y = bottom;
					if (m.footing(nx, bottom)) {
						p.onGround = true;
						p.vy = 0;
					}
					return;
				}
			}
			o.d += Math.abs(ny - o.y) + Math.abs(nx - o.x);
			o.x = nx;
			o.y = ny;
			return;
		}

		// free: find a surface to grab and a ledge to catch
		if (this.#cool > 0) return;
		for (const c of this.climbs) {
			const s = climbSpan(c);
			const bottom = c.bottom ?? FLOOR;
			if (p.x < s.x0 - CLIMB.reach || p.x > s.x1 + CLIMB.reach) continue;
			if (hy < c.top - 6 || p.y - 24 > bottom) continue;
			this.near = c;
			// on the ground W + a direction is still a plain jump (you run past); in the air ▲ always grabs
			if (!up || (p.onGround && want !== 0)) continue;
			this.#grab(p, c, s);
			return;
		}
		if (!p.onGround && p.vy > CLIMB.catchVy && !inp.down) {
			for (const l of this.ledges) {
				// the hands are just under the edge (or a fast fall carried them past it since last frame)
				const inBand = ry >= l.y - CLIMB.catchOver && ry <= l.y + CLIMB.catchUnder;
				const crossed = prevRy < l.y - CLIMB.catchOver && ry > l.y + CLIMB.catchUnder;
				if (!inBand && !crossed) continue;
				const gap = l.dir * (l.x - p.x) - CLIMB.half;
				if (gap < -4 || gap > CLIMB.catchX) continue;
				if (want !== l.dir && !(want === 0 && p.facing === l.dir)) continue;
				this.#catch(p, l);
				return;
			}
		}
	}

	/** after the player's physics: hold the body where the hands are */
	physics(p: Fighter, dt: number) {
		if (p.hp <= 0) return;
		if (this.pull) {
			const u = this.pull;
			u.t += dt;
			const k = Math.min(1, u.t / CLIMB.pullT);
			// up first, then over the edge
			const ky = Math.min(1, k * 1.6), kx = Math.max(0, (k - 0.35) / 0.65);
			p.x = u.x0 + (u.x1 - u.x0) * kx * kx * (3 - 2 * kx);
			p.y = u.y0 + (u.y1 - u.y0) * (1 - (1 - ky) * (1 - ky));
			p.vx = p.vy = 0;
			p.onGround = false;
			if (k >= 1) {
				this.pull = null;
				p.x = u.x1;
				p.y = u.y1;
				p.onGround = true;
				this.m.events.push({ t: 'land', hard: false });
			}
			return;
		}
		if (this.hang) {
			const l = this.hang;
			p.x = l.x - l.dir * (CLIMB.half + 0.5);
			p.y = l.y + CLIMB.hang;
			p.vx = p.vy = 0;
			p.onGround = false;
			p.facing = l.dir;
			return;
		}
		if (this.on) {
			p.x = this.on.x - (this.on.c.kind === 'fence' ? 0 : p.facing * CLIMB.hug);
			p.y = this.on.y;
			p.vx = p.vy = 0;
			p.onGround = false;
		}
	}

	#grab(p: Fighter, c: ClimbDef, s: { mid: number }) {
		const m = this.m;
		const x = c.kind === 'fence' ? Math.max(c.x + 4, Math.min(c.x + (c.w ?? CLIMB.width.fence) - 4, p.x)) : s.mid;
		const bottom = c.bottom ?? FLOOR;
		const y = Math.max(c.top + CLIMB.hands, Math.min(bottom, p.y));
		// the body stays on the side you came from, facing the pipe
		if (c.kind !== 'fence' && Math.abs(p.x - x) > 1) p.facing = p.x < x ? 1 : -1;
		this.on = { c, x, y, d: 0 };
		this.#hold(p);
		m.events.push({ t: 'land', hard: false });
		for (let i = 0; i < 4; i++) m.parts.push({ x, y: y - CLIMB.hands, vx: (m.r() - 0.5) * 90, vy: -m.r() * 50, life: 0.25, max: 0.25, kind: 'debris', r: 1.3 });
	}

	#catch(p: Fighter, l: LedgeDef) {
		const m = this.m;
		this.hang = l;
		this.#hold(p);
		p.facing = l.dir;
		m.events.push({ t: 'land', hard: false });
		for (let i = 0; i < 5; i++) m.parts.push({ x: l.x, y: l.y, vx: (m.r() - 0.5) * 120, vy: -m.r() * 60, life: 0.3, max: 0.3, kind: 'smoke', r: 2 });
	}

	/** grabbing anything gives back the air jump and the dash (so a kick off it flows on) */
	#hold(p: Fighter) {
		p.vx = p.vy = 0;
		p.onGround = false;
		p.dashT = 0;
		p.slam = false;
		p.slideT = 0;
		p.stance = 'stand';
		p.sprint = false;
		p.jumps = 0;
		p.airDash = 0;
		p.lastWall = 0;
		p.longT = 0;
		p.buffer = 0;
	}

	#pullUp(p: Fighter, x: number, y: number) {
		this.on = null;
		this.hang = null;
		this.pull = { t: 0, x0: p.x, y0: p.y, x1: x, y1: y };
		this.m.events.push({ t: 'jump', n: 1 });
	}

	#kick(p: Fighter, dir: 1 | -1) {
		const m = this.m;
		this.#cool = CLIMB.cool;
		p.vx = dir * CLIMB.jumpVx;
		p.vy = -CLIMB.jumpVy;
		p.facing = dir;
		p.jumps = 1;
		p.airDash = 0;
		p.lastWall = 0;
		p.boost = 0.4;
		p.onGround = false;
		m.events.push({ t: 'wall' });
		for (let i = 0; i < 5; i++) m.parts.push({ x: p.x - dir * 6, y: p.y - 40 - m.r() * 30, vx: -dir * m.r() * 140, vy: (m.r() - 0.5) * 100, life: 0.3, max: 0.3, kind: 'debris', r: 1.5 });
	}

	#letGo(p: Fighter) {
		this.on = null;
		this.hang = null;
		this.#cool = CLIMB.cool;
		p.vy = 40;
		p.jumps = 1;
	}

	/** climbing over a surface's top: a place to stand up there, the side you face first */
	#topSpot(x: number, y: number, facing: number): number | null {
		for (const dx of [0, facing * 18, -facing * 18, facing * 30, -facing * 30]) if (this.m.footing(x + dx, y)) return x + dx;
		return null;
	}
}

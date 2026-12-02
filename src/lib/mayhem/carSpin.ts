/**
 * A painted car seen from any side (2026-12-02, the user: "kör sladda och snyggare crasher då för bara min bil").
 * The road games see the car from behind; a slide or a crash turns it, and a flat rear picture cannot turn. So a car
 * can have a set of GPT pictures painted round it (src/lib/assets/carspin/<id>-<deg>.webp, order in
 * ritningar/till-designer/37-v70-vinklar): `deg` = how far the car has turned from "seen straight from behind", its
 * RIGHT flank showing (the nose points right); the other way round is the same picture mirrored. 0 is the rear picture
 * the car already has. Pure rules here (which picture, how a slide and a wreck turn the car, where the loose parts
 * fly); carViewsArt.ts draws them.
 */

/** the angles painted per car model (a car without a row keeps its rear picture / drawing and only leans) */
export const SPIN_SETS: Record<string, readonly number[]> = {
	v70p2: [0, 15, 30, 45, 65, 90, 115, 140, 160, 180]
};

/** the loose parts a wreck throws (src/lib/assets/carspin/<id>-del-<part>.webp) */
export const SPIN_PARTS = ['bumper', 'wheel', 'mirror', 'glass', 'lamp'] as const;
export type SpinPart = (typeof SPIN_PARTS)[number];

/** any angle → (-180, 180] */
export function normDeg(d: number): number {
	const k = ((d % 360) + 360) % 360;
	return k > 180 ? k - 360 : k;
}

/** the painted picture for a heading: the nearest of `angles` to |deg|, mirrored when the car has turned left */
export function spinFrame(angles: readonly number[], deg: number, have: (a: number) => boolean = () => true): { a: number; flip: boolean } | null {
	const d = normDeg(deg);
	const want = Math.abs(d);
	let best = -1;
	for (const a of angles) if (have(a) && (best < 0 || Math.abs(a - want) < Math.abs(best - want))) best = a;
	if (best < 0) return null;
	// (straight from behind / the front are the same picture either way)
	return { a: best, flip: d < 0 && best !== 0 && best !== 180 };
}

/** how far the tail has swung out in a slide (degrees, + = the nose points right): the handbrake's yaw, a little from
 * plain steering; never past SLIDE_MAX (a slide, not a spin) */
export const SLIDE_MAX = 48;
export function slideDeg(yaw: number, vx: number): number {
	const d = yaw * 88 + Math.max(-5, Math.min(5, vx * 1.4));
	return Math.max(-SLIDE_MAX, Math.min(SLIDE_MAX, d));
}

/** a wreck spins the car: fast at the hit, easing out over WRECK_SPIN_T until it stands WRECK_TURN round (it ends up
 * facing the traffic it came from, a little askew) */
export const WRECK_SPIN_T = 0.95;
export const WRECK_TURN = 205;
export function wreckDeg(hold: number, dir: number): number {
	const k = Math.max(0, Math.min(1, hold / WRECK_SPIN_T));
	return (dir < 0 ? -1 : 1) * WRECK_TURN * (1 - (1 - k) ** 3);
}

/** how far the wreck slides sideways while it spins (car widths, the way it turns) */
export function wreckSlide(hold: number, dir: number): number {
	const k = Math.max(0, Math.min(1, hold / WRECK_SPIN_T));
	return (dir < 0 ? -1 : 1) * 0.42 * (1 - (1 - k) ** 2);
}

export interface FlyingPart {
	part: SpinPart;
	/** where it is, in car widths from the spot the car was hit (y up, 0 = the road) */
	x: number;
	y: number;
	rot: number;
	/** its width in car widths */
	size: number;
	alpha: number;
}

/** the thrown parts `hold` seconds after the hit: each flies its own arc, bounces once and lies still, then fades */
const THROWN: { part: SpinPart; vx: number; vy: number; spin: number; size: number; at: number }[] = [
	{ part: 'bumper', vx: -1.45, vy: 1.35, spin: 5, size: 0.66, at: 0.02 },
	{ part: 'wheel', vx: 2.0, vy: 1.05, spin: -9, size: 0.24, at: 0.1 },
	{ part: 'mirror', vx: 2.5, vy: 2.0, spin: 14, size: 0.11, at: 0 },
	{ part: 'lamp', vx: -2.3, vy: 2.15, spin: -12, size: 0.12, at: 0 },
	{ part: 'glass', vx: 1.0, vy: 2.3, spin: 4, size: 0.24, at: 0 },
	{ part: 'glass', vx: -1.6, vy: 1.8, spin: -6, size: 0.19, at: 0.04 },
	{ part: 'glass', vx: 1.7, vy: 2.6, spin: 8, size: 0.15, at: 0.08 }
];
const GRAV = 6.5;
export function wreckParts(hold: number, dir: number): FlyingPart[] {
	const s = dir < 0 ? -1 : 1;
	const out: FlyingPart[] = [];
	for (const p of THROWN) {
		const t = hold - p.at;
		if (t <= 0) continue;
		// first arc, then one bounce at a third of the speed, then it lies where it landed
		const t1 = (2 * p.vy) / GRAV;
		let x: number, y: number, rot: number;
		if (t < t1) {
			x = p.vx * t;
			y = p.vy * t - (GRAV * t * t) / 2;
			rot = p.spin * t;
		} else {
			const vy2 = p.vy * 0.34;
			const t2 = (2 * vy2) / GRAV;
			const u = Math.min(t - t1, t2);
			x = p.vx * t1 + p.vx * 0.45 * u;
			y = Math.max(0, vy2 * u - (GRAV * u * u) / 2);
			rot = p.spin * t1 + p.spin * 0.4 * u;
		}
		out.push({ part: p.part, x: x * s, y, rot: rot * s, size: p.size, alpha: Math.max(0, Math.min(1, 2.6 - hold * 1.6)) });
	}
	return out;
}

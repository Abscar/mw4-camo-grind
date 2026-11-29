/**
 * Abscars Madness: the car run, the first Madness special (2026-11-29, the user: "när Madness-baren är full … det
 * bara ska spawna en bil som du hoppar in i. Och sen plötsligt får vara 2D så ser vi bilen bakifrån och så ska vi
 * köra som ett litet mini-arcade. Och lyckas man då köra hela arcadet utan att krocka så kommer man tillbaka … och
 * ha super speed och fire bullets").
 *
 * A short behind-the-car road dash: three lanes (lateral -1, 0, 1), rows of blockers (parked cars, barrel stacks,
 * concrete barriers) that never fill all three lanes, cash bundles in free lanes. Steer left / right; touch a
 * blocker = crash (the run ends, no reward); reach the finish = won. Pure and seeded, so tests can replay a run.
 * Drawn by carRunArt.ts; the engine (engine.ts `special`) starts it and hands out the reward.
 */

export const LANES = [-1, 0, 1] as const;
/** how far the road goes (road units); ≈ 17 s at the speeds below */
export const RUN_LENGTH = 1000;
/** the edges of the road (lateral units): you can't steer past them */
export const ROAD_EDGE = 1.45;
/** speeds in road units per second: a quick launch to V0, then it keeps getting faster up to VMAX */
export const V0 = 44;
export const VMAX = 76;
const LAUNCH = 55;
const ACCEL = 2.2;
/** steering: lateral units per second at full lock, and how fast it gets there */
export const STEER = 4.4;
const STEER_ACC = 34;
/** how close (lateral) a blocker / cash must be to hit / take */
export const HIT = 0.6;
/** how far ahead of the camera the car's nose is: blockers / cash meet the car there (so a crash shows what you hit) */
export const CAR_FRONT = 5.2;
const TAKE = 0.7;
/** what a cash bundle is worth ($, banked like the cash enemies drop) */
export const CASH_BUNDLE = 20;
/** the result shows this long before the run ends */
const CRASH_HOLD = 1.5;
const FINISH_HOLD = 1.3;

export type BlockerKind = 'car' | 'barrels' | 'barrier';
export interface Blocker {
	z: number;
	lane: number;
	kind: BlockerKind;
	/** a parked car's colour (index into the art's palette) */
	tone: number;
}
export interface CashDrop {
	z: number;
	lane: number;
	taken: boolean;
}
export type RunEvent = { t: 'crash' } | { t: 'finish' } | { t: 'cash'; n: number } | { t: 'pass' };

function seeded(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** the road's bend at a distance (drawing only: the lanes stay where they are) */
export function bendAt(d: number) {
	return Math.sin(d / 150) * 1 + Math.sin(d / 57 + 1.3) * 0.35;
}

/** the rows of blockers + cash for one run; the first rows block only one lane, later ones up to two */
export function makeTrack(seed: number) {
	const r = seeded(seed);
	const blockers: Blocker[] = [];
	const cash: CashDrop[] = [];
	const kinds: BlockerKind[] = ['car', 'car', 'barrels', 'barrier'];
	for (let z = 110; z < RUN_LENGTH - 50; z += 34 + r() * 22) {
		const two = z > 260 && r() < 0.45;
		const free = Math.floor(r() * 3);
		const lanes = LANES.filter((_, i) => i !== free);
		const blocked = two ? lanes : [lanes[Math.floor(r() * 2)]];
		for (const lane of blocked) blockers.push({ z: Math.round(z), lane, kind: kinds[Math.floor(r() * kinds.length)], tone: Math.floor(r() * 5) });
		// cash in the free lane now and then, a little before the row (on the way to the gap)
		if (r() < 0.55) cash.push({ z: Math.round(z - 12), lane: LANES[free], taken: false });
	}
	return { blockers, cash };
}

export class CarRun {
	/** lateral position (lanes at -1, 0, 1) and its speed */
	x = 0;
	vx = 0;
	/** how far along the road, and how fast */
	dist = 0;
	v = 0;
	t = 0;
	blockers: Blocker[];
	cash: CashDrop[];
	crashed = false;
	finished = false;
	/** set once the result has been on screen long enough: the engine ends the special */
	ended = false;
	/** seconds since the crash / the finish */
	hold = 0;
	/** what this run banked */
	cashTaken = 0;
	events: RunEvent[] = [];

	constructor(seed: number) {
		const t = makeTrack(seed);
		this.blockers = t.blockers;
		this.cash = t.cash;
	}

	get won() {
		return this.finished && !this.crashed;
	}

	step(dt: number, left: boolean, right: boolean) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		if (this.crashed || this.finished) {
			// after a crash the car stands in the wreck; after the finish it keeps rolling
			this.v = this.crashed ? 0 : Math.max(V0, this.v - 20 * dt);
			this.dist += this.v * dt;
			this.hold += dt;
			if (this.hold >= (this.crashed ? CRASH_HOLD : FINISH_HOLD)) this.ended = true;
			return;
		}
		this.v = Math.min(VMAX, this.v + (this.v < V0 ? LAUNCH : ACCEL) * dt);
		const want = (right ? 1 : 0) - (left ? 1 : 0);
		this.vx += Math.max(-STEER_ACC * dt, Math.min(STEER_ACC * dt, want * STEER - this.vx));
		this.x += this.vx * dt;
		if (Math.abs(this.x) > ROAD_EDGE) {
			this.x = Math.sign(this.x) * ROAD_EDGE;
			this.vx = 0;
		}
		const from = this.dist;
		this.dist += this.v * dt;
		for (const b of this.blockers) {
			if (b.z <= from + CAR_FRONT || b.z > this.dist + CAR_FRONT) continue;
			if (Math.abs(this.x - b.lane) < HIT) {
				this.crashed = true;
				this.dist = b.z - CAR_FRONT - 0.3;
				this.v = 0;
				this.events.push({ t: 'crash' });
				return;
			}
			this.events.push({ t: 'pass' });
		}
		for (const c of this.cash) {
			if (c.taken || c.z <= from + CAR_FRONT || c.z > this.dist + CAR_FRONT || Math.abs(this.x - c.lane) >= TAKE) continue;
			c.taken = true;
			this.cashTaken += CASH_BUNDLE;
			this.events.push({ t: 'cash', n: CASH_BUNDLE });
		}
		if (this.dist >= RUN_LENGTH) {
			this.finished = true;
			this.events.push({ t: 'finish' });
		}
	}
}

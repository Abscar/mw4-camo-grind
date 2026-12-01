/**
 * Abscars Madness: the car run, the first Madness special (2026-11-29, the user: "när Madness-baren är full … det
 * bara ska spawna en bil som du hoppar in i. Och sen plötsligt får vara 2D så ser vi bilen bakifrån och så ska vi
 * köra som ett litet mini-arcade. Och lyckas man då köra hela arcadet utan att krocka så kommer man tillbaka … och
 * ha super speed och fire bullets").
 *
 * Since 2026-12-01 a highway weave (the user: "att man kör på en motorväg och man bara zigzaggar mellan en massa
 * bilar, och så kan det vara 5-filigt"): five lanes (lateral -2 … 2) of slower traffic going your way. Steer freely
 * left / right; touch a car (from behind or side by side) = crash (the run ends, no reward); reach the finish = won.
 * Passing a car close by is a NEAR MISS: cash, and more for each one that follows quickly (the combo). Some cars
 * blink and change lanes. The traffic comes in loose rows (planned on the clock of a driver at full throttle) that
 * never fill every lane and always leave a gap you can reach from the last one. Pure and seeded, so tests can replay
 * a run. Drawn by carRunArt.ts; the engine (engine.ts `special`) starts it and hands out the reward.
 */

export const LANES = [-2, -1, 0, 1, 2] as const;
/** how far the road goes (road units); ≈ 20 s at the speeds below */
export const RUN_LENGTH = 1500;
/** the edges of the road (lateral units): you can't steer past them */
export const ROAD_EDGE = 2.4;
/** speeds in road units per second: a quick launch to V0, then it keeps getting faster up to VMAX */
export const V0 = 52;
export const VMAX = 100;
const LAUNCH = 60;
const ACCEL = 2.6;
/** the traffic's speed (everyone the same, so the gaps stay where they were planned) */
export const TRAFFIC_V = 40;
/** steering: lateral units per second at full lock, and how fast it gets there */
export const STEER = 5.6;
const STEER_ACC = 60;
/** how close (lateral) two cars must be to touch */
export const HIT = 0.68;
/** passing a car this close (lateral) is a near miss */
export const NEAR = 1.25;
/** how far ahead of the camera the car's nose is; the car is PLAYER_LEN long behind that */
export const CAR_FRONT = 5.2;
export const PLAYER_LEN = 2.6;
/** a near miss pays this, plus NEAR_STEP for every step of the combo (up to NEAR_CAP) */
export const NEAR_CASH = 5;
const NEAR_STEP = 2;
const NEAR_CAP = 15;
/** the combo holds this long after a near miss */
export const COMBO_T = 2.6;
/** a lane change: blink this long once the car is CHANGE_AHEAD in front of you, then slide over in CHANGE_SLIDE */
const CHANGE_AHEAD = 58;
const CHANGE_BLINK = 0.75;
const CHANGE_SLIDE = 0.8;
/** the result shows this long before the run ends */
const CRASH_HOLD = 1.5;
const FINISH_HOLD = 1.3;

export type TrafficKind = 'car' | 'van' | 'truck';
export interface Traffic {
	/** where its rear bumper is (road units, world) and how long it is */
	z: number;
	len: number;
	/** its lateral position right now, and the lane it started in */
	x: number;
	lane: number;
	kind: TrafficKind;
	/** paint (index into the art's palette) */
	tone: number;
	/** a lane change: to which lane, and seconds since the blinker came on (-1 = not yet) */
	to: number | null;
	chg: number;
	/** passed you already; the closest it came while side by side */
	passed: boolean;
	gap: number;
}
export type RunEvent = { t: 'crash' } | { t: 'finish' } | { t: 'cash'; n: number } | { t: 'pass' } | { t: 'near'; combo: number; n: number };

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
	return Math.sin(d / 170) * 0.8 + Math.sin(d / 63 + 1.3) * 0.28;
}

/** a driver at full throttle: how far it has come after `t` seconds and how fast it goes then */
function nominal(t: number) {
	let v = 0, d = 0;
	const dt = 1 / 60;
	for (let s = 0; s < t; s += dt) {
		v = Math.min(VMAX, v + (v < V0 ? LAUNCH : ACCEL) * dt);
		d += v * dt;
	}
	return { d, v };
}

/** from every gap of the last row (wherever you went) some gap of this one is at most `max` lanes away */
const reach = (a: number[], b: number[], max: number) => a.every((x) => b.some((y) => Math.abs(x - y) <= max));

/** the traffic for one run: loose rows, never every lane, each gap reachable from the last one */
export function makeTraffic(seed: number): Traffic[] {
	const r = seeded(seed);
	const out: Traffic[] = [];
	let prevFree: number[] = [...LANES];
	let t = 1.7;
	for (;;) {
		const { d, v } = nominal(t);
		if (d > RUN_LENGTH - 60) break;
		// time between rows (for the full-throttle driver): roomy at first, tighter later
		const step = t < 4 ? 0.95 + r() * 0.4 : 0.55 + r() * 0.4;
		const maxShift = step < 0.8 ? 1 : 2;
		// where the row is when the run starts (it drives on at TRAFFIC_V)
		const z0 = d + CAR_FRONT - TRAFFIC_V * t;
		// (the first rows must start well ahead of you: at the launch the traffic is faster than you)
		if (z0 < 22) {
			t += 0.1;
			continue;
		}
		const most = t < 3.5 ? 2 : t < 9 ? 3 : r() < 0.35 ? 4 : 3;
		let lanes: number[] = [];
		for (let tries = 0; tries < 30; tries++) {
			const least = t < 3 ? 1 : 2;
			const n = least + Math.floor(r() * (most - least + 1));
			const pool: number[] = [...LANES];
			lanes = [];
			for (let i = 0; i < n; i++) lanes.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
			if (reach(prevFree, LANES.filter((l) => !lanes.includes(l)), maxShift)) break;
			lanes = [];
		}
		const free = LANES.filter((l) => !lanes.includes(l));
		// one car in the row may blink and move into a free lane next to it
		let mover = -1, to: number | null = null;
		if (t > 3.5 && lanes.length && free.length >= 2 && r() < 0.3) {
			const i = Math.floor(r() * lanes.length);
			const opts = free.filter((l) => Math.abs(l - lanes[i]) === 1);
			if (opts.length) {
				const cand = opts[Math.floor(r() * opts.length)];
				// while it slides it takes both lanes, so only the other gaps count
				const after = free.filter((l) => l !== cand);
				if (reach(prevFree, after, maxShift)) {
					mover = i;
					to = cand;
				}
			}
		}
		const add = (lane: number, z: number, to: number | null) => {
			const roll = r();
			const kind: TrafficKind = roll < 0.16 ? 'truck' : roll < 0.34 ? 'van' : 'car';
			const len = kind === 'truck' ? 6 : kind === 'van' ? 3.6 : 3;
			out.push({ z: Math.round(z * 10) / 10, len, x: lane, lane, kind, tone: Math.floor(r() * 6), to, chg: -1, passed: false, gap: 9 });
			return len;
		};
		// how far the row reaches back past its first cars (queues, the jitter): the next row waits that much longer
		let extra = 5 + PLAYER_LEN;
		lanes.forEach((lane, i) => {
			const z = z0 + (r() - 0.5) * 5;
			const len = add(lane, z, i === mover ? to : null);
			// now and then a second car close behind in the same lane (a little queue; the gaps stay the same)
			if (i !== mover && t > 2.5 && r() < 0.3) {
				const back = len + 3 + r() * 4;
				extra = Math.max(extra, 5 + PLAYER_LEN + back + add(lane, z + back, null));
			} else extra = Math.max(extra, 5 + PLAYER_LEN + len);
		});
		// the lanes that are free after any lane change (both before and after count as blocked for the next row)
		prevFree = to === null ? free : free.filter((l) => l !== to);
		t += step + extra / Math.max(12, v - TRAFFIC_V);
	}
	return out;
}

const smooth = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export class CarRun {
	/** lateral position (lanes at -2 … 2) and its speed */
	x = 0;
	vx = 0;
	/** how far along the road, and how fast */
	dist = 0;
	v = 0;
	t = 0;
	traffic: Traffic[];
	crashed = false;
	finished = false;
	/** set once the result has been on screen long enough: the engine ends the special */
	ended = false;
	/** seconds since the crash / the finish */
	hold = 0;
	/** what this run banked (near misses) */
	cashTaken = 0;
	/** near misses: how many, the combo running now, seconds since the last one */
	nears = 0;
	combo = 0;
	nearT = 99;
	/** the last near miss's pay (for the call-out) */
	lastNear = 0;
	events: RunEvent[] = [];
	/** the car you crashed into (it stops in the wreck with you; the rest drive on) */
	hit: Traffic | null = null;

	constructor(seed: number) {
		this.traffic = makeTraffic(seed);
	}

	get won() {
		return this.finished && !this.crashed;
	}

	#drive(dt: number) {
		for (const c of this.traffic) {
			if (c === this.hit) continue;
			c.z += TRAFFIC_V * dt;
			if (c.to === null) continue;
			if (c.chg < 0 && c.z - (this.dist + CAR_FRONT) < CHANGE_AHEAD) c.chg = 0;
			if (c.chg < 0) continue;
			c.chg += dt;
			c.x = c.lane + (c.to - c.lane) * smooth((c.chg - CHANGE_BLINK) / CHANGE_SLIDE);
		}
	}

	step(dt: number, left: boolean, right: boolean) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		this.nearT += dt;
		if (this.nearT > COMBO_T) this.combo = 0;
		this.#drive(dt);
		if (this.crashed || this.finished) {
			// after a crash the car stands in the wreck (the traffic drives off); after the finish it keeps rolling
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
		const fromFront = this.dist + CAR_FRONT;
		this.dist += this.v * dt;
		const front = this.dist + CAR_FRONT, rear = front - PLAYER_LEN;
		for (const c of this.traffic) {
			if (c.passed) continue;
			const side = front > c.z && rear < c.z + c.len;
			const dx = Math.abs(this.x - c.x);
			if (side && dx < HIT) {
				this.crashed = true;
				this.hit = c;
				// ran into its back: show the car right behind it
				if (fromFront <= c.z + 0.6) this.dist = c.z - CAR_FRONT - 0.3;
				this.v = 0;
				this.vx = 0;
				this.events.push({ t: 'crash' });
				return;
			}
			if (side) c.gap = Math.min(c.gap, dx);
			if (rear >= c.z + c.len) {
				c.passed = true;
				if (c.gap < NEAR) {
					this.nears++;
					this.combo = this.nearT <= COMBO_T ? this.combo + 1 : 1;
					this.nearT = 0;
					const n = Math.min(NEAR_CAP, NEAR_CASH + NEAR_STEP * (this.combo - 1));
					this.lastNear = n;
					this.cashTaken += n;
					this.events.push({ t: 'near', combo: this.combo, n }, { t: 'cash', n });
				} else this.events.push({ t: 'pass' });
			}
		}
		if (this.dist >= RUN_LENGTH) {
			this.finished = true;
			this.events.push({ t: 'finish' });
		}
	}
}

/** the car's lateral space taken by traffic between z0 and z1 (road units, world), as [left, right] pairs */
function occupied(run: CarRun, z0: number, z1: number) {
	const out: [number, number][] = [];
	for (const c of run.traffic) {
		if (c.passed || c.z > z1 || c.z + c.len < z0) continue;
		// a car that will change lanes (or is) takes both lanes
		const a = Math.min(c.x, c.to ?? c.x), b = Math.max(c.x, c.to ?? c.x);
		out.push([a, b]);
	}
	return out;
}

/**
 * A careful driver (for the tests, and anyone who wants to watch it drive itself): heads for the free lane of the
 * next stretch of traffic that is closest, but never steers into a car it is side by side with.
 */
export function carefulSteer(run: CarRun): { left: boolean; right: boolean } {
	const front = run.dist + CAR_FRONT, rear = front - PLAYER_LEN;
	const ahead = run.traffic.filter((c) => !c.passed && c.z + c.len > rear + 0.01).sort((a, b) => a.z - b.z);
	const next = ahead.find((c) => c.z > front - 0.3);
	let target = run.x;
	if (next) {
		const near = occupied(run, next.z - 2, next.z + 9);
		const ok = (l: number) => near.every(([a, b]) => l < a - HIT - 0.12 || l > b + HIT + 0.12);
		const free = LANES.filter(ok);
		if (free.length && !ok(run.x)) target = free.sort((a, b) => Math.abs(a - run.x) - Math.abs(b - run.x))[0];
		else if (free.length) target = Math.round(run.x) === run.x || ok(Math.round(run.x)) ? Math.round(run.x) : run.x;
	}
	// cars beside us right now: don't swerve into them
	const beside = occupied(run, rear - 0.5, front + 0.5);
	const dir = Math.sign(target - run.x);
	const blocked = beside.some(([a, b]) => {
		const nx = run.x + dir * 0.25;
		return nx > a - HIT - 0.06 && nx < b + HIT + 0.06;
	});
	// let go in time: the car keeps sliding a little after the key is up
	const coast = (run.vx * run.vx) / (2 * STEER_ACC);
	if (blocked || Math.abs(target - run.x) < 0.06 + (Math.sign(run.vx) === dir ? coast : 0)) return { left: false, right: false };
	return { left: dir < 0, right: dir > 0 };
}

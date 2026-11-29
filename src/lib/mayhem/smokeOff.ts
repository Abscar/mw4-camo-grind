/**
 * Abscars Madness: the smoke-off, a Madness special (2026-11-29, the user: "man spawnar in i soffa jämte [två kända
 * filmstoners] och ska ha en smoke-off"). Our own two couch buddies instead of real people: Big Haze (tall, beanie,
 * shades) and Lil Ember (round, bucket hat, hoodie). Three rounds; each round both buddies take a hit and blow a
 * cloud, then it's you: HOLD (fire / jump / tap) to breathe in, the lung meter climbs faster and faster, LET GO in the
 * green band for a big cloud. Too short = a little puff, past the top = a coughing fit (nothing). The band shrinks
 * every round. Beat both buddies' totals = you win (super speed + fire bullets + a full Holk bar).
 * Pure and seeded; drawn by smokeArt.ts.
 */
import { seeded } from './breach.ts';

export const SMOKE_ROUNDS = 3;
/** where the green band sits on the lung meter (0 … 1, 1 = the top = cough) and its half width per round */
export const ZONE_MID = [0.8, 0.79, 0.78] as const;
export const ZONE_HALF = [0.12, 0.09, 0.065] as const;
/** how fast your lungs fill: base + more the fuller they are (per second) */
export const LUNG_BASE = 0.34;
export const LUNG_ACCEL = 0.95;
/** seconds you get to start before it counts as chickening out */
export const WAIT_MAX = 6;
const INTRO = 2;
const BUDDY = 1.7;
const BLOW = 1.5;
const RESULT = 2.4;

export type Who = 'haze' | 'you' | 'ember';
export const ORDER: Who[] = ['haze', 'ember', 'you'];
export type SmokeEvent = { t: 'inhale' } | { t: 'puff'; who: Who; n: number } | { t: 'cough' } | { t: 'win' } | { t: 'lose' };

/** a cloud's score for letting go at lung level `l` in round `r` (cough = 0) */
export function cloudScore(l: number, r: number) {
	const mid = ZONE_MID[r], half = ZONE_HALF[r];
	if (l >= 1) return 0;
	if (Math.abs(l - mid) <= half) return Math.round(100 - (Math.abs(l - mid) / half) * 30);
	return Math.round(Math.min(65, (l / (mid - half)) * 60));
}

export class SmokeOff {
	t = 0;
	round = 0;
	/** whose go it is (index in ORDER), and how long it's been going */
	turn = 0;
	turnT = 0;
	phase: 'intro' | 'buddy' | 'wait' | 'hold' | 'blow' | 'result' = 'intro';
	/** your lungs 0 … 1 */
	lung = 0;
	coughing = false;
	scores: Record<Who, number[]> = { haze: [], you: [], ember: [] };
	/** the cloud being blown now: who and how big (0 … 100) */
	cloud: { who: Who; n: number; t: number } | null = null;
	ended = false;
	events: SmokeEvent[] = [];
	#buddy: Record<'haze' | 'ember', number[]>;

	constructor(seed: number) {
		const r = seeded(seed ^ 0x420);
		// the buddies are good, and get better as it goes; one of them has an off round now and then
		const roll = (k: number) => Math.round(Math.min(97, 52 + r() * 30 + k * 6 - (r() < 0.2 ? 25 : 0)));
		this.#buddy = { haze: [roll(0), roll(1), roll(2)], ember: [roll(0), roll(1), roll(2)] };
	}

	get who(): Who {
		return ORDER[this.turn];
	}
	total(w: Who) {
		return this.scores[w].reduce((a, b) => a + b, 0);
	}
	get won() {
		return this.phase === 'result' && this.total('you') > Math.max(this.total('haze'), this.total('ember'));
	}

	step(dt: number, hold: boolean) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		this.turnT += dt;
		if (this.cloud) this.cloud.t += dt;
		switch (this.phase) {
			case 'intro':
				if (this.turnT >= INTRO) this.#next(true);
				break;
			case 'buddy':
				// a long pull, then the cloud
				if (!this.cloud && this.turnT >= BUDDY * 0.55) {
					const w = this.who as 'haze' | 'ember';
					const n = this.#buddy[w][this.round];
					this.scores[w].push(n);
					this.cloud = { who: w, n, t: 0 };
					this.events.push({ t: 'puff', who: w, n });
				}
				if (this.turnT >= BUDDY) this.#next();
				break;
			case 'wait':
				if (hold) {
					this.phase = 'hold';
					this.turnT = 0;
					this.events.push({ t: 'inhale' });
				} else if (this.turnT >= WAIT_MAX) this.#blow(1);
				break;
			case 'hold':
				this.lung = Math.min(1, this.lung + (LUNG_BASE + this.lung * LUNG_ACCEL) * dt);
				if (this.lung >= 1) this.#blow(1);
				else if (!hold) this.#blow(this.lung);
				break;
			case 'blow':
				if (this.turnT >= BLOW) this.#next();
				break;
			case 'result':
				if (this.turnT >= RESULT) this.ended = true;
				break;
		}
	}

	#blow(l: number) {
		const n = cloudScore(l, this.round);
		this.coughing = n === 0;
		this.scores.you.push(n);
		this.cloud = { who: 'you', n, t: 0 };
		this.phase = 'blow';
		this.turnT = 0;
		this.events.push(n === 0 ? { t: 'cough' } : { t: 'puff', who: 'you', n });
	}

	#next(first = false) {
		this.cloud = null;
		this.coughing = false;
		this.turnT = 0;
		if (!first) {
			this.turn++;
			if (this.turn >= ORDER.length) {
				this.turn = 0;
				this.round++;
			}
		}
		if (this.round >= SMOKE_ROUNDS) {
			this.phase = 'result';
			this.events.push(this.won ? { t: 'win' } : { t: 'lose' });
			return;
		}
		this.lung = 0;
		this.phase = this.who === 'you' ? 'wait' : 'buddy';
	}
}

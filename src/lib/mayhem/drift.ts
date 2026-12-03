/**
 * Abscars Madness: the drift run, the third Madness special.
 *
 * 2026-12-01 rebuilt as a mountain pass (the user: "ett nice, kul driftingspel. Typ Touge upp och ner för ett berg.
 * Japanska coola JDM-bilar. Nice driftinghandling. Inte bara liksom en cirkel … handbromsfunktion och lite sånt"):
 * - The track is a one-way run DOWN a mountain: legs that zig-zag across the slope joined by hairpins, with sweepers,
 *   S-bends and sharp corners on the legs. Rock face on one side, guardrail over the drop on the other. Every leg only
 *   ever turns downhill first, so a leg never comes back up near the one above it (madness-drift.test checks the gap).
 * - Handling is a small bicycle model (front + rear axle, a tyre curve that peaks and then falls off, rear-wheel
 *   drive with a friction circle, yaw inertia) plus two arcade helpers: the front wheels follow the slide (auto
 *   counter-steer) and a spin guard past ~70°. 2026-12-01: a GAS pedal (W / ↑), more engine (same top speed) so the gas kicks the tail out. You steer, BRAKE (down) and
 *   pull the HANDBRAKE (jump) to lock the rear and throw it sideways. NITRO (fire / sprint) burns a bar that drifting fills.
 * - Points: sliding = points (angle × speed × multiplier, ×1 … ×5 the longer you hold it); straighten out and they
 *   bank, a hard hit loses them. Extras: CLIP zones on the apex of every hairpin, a WALL TAP when the rear bumper
 *   kisses the rail mid-drift, TANDEM (double points) while sliding close behind the rival car that leads you down,
 *   checkpoints after hairpins that add time, and a finish bonus for the time left.
 * Pure and seeded; driftArt.ts draws it, engine.ts `special` runs it.
 */

/** time on the clock at the start (s); every checkpoint adds CHECK_T */
export const DRIFT_T = 26;
export const CHECK_T = 6;
/** banked points that win the boost */
export const GOAL = 8000;
/** the road's half width (asphalt), and where the rail / rock face stops the car (gravel shoulder between) */
export const HALF = 60;
export const WALL = 80;
/** the car: front + rear axle distance from the middle, and its half length / width (world units) */
export const AXLE = 22;
export const CAR_HALF_L = 33;
export const CAR_HALF_W = 16;

const STEP = 6;
const SUBSTEPS = 2;
/**
 * 2026-12-02 a real drift car (the user: "bilen känns för klen, svänger för långsamt … börjar man gasa stillastående ska
 * bilen börja spinna däck direkt, det ska nästan inte gå att köra bilen rakt … mycket hästkrafter, bra vinkel på styrningen,
 * SNABB styrning/countersteering och en handbroms som verkligen låser bakdäcken"): much more engine, the rear wheels SPIN
 * on the gas (from a standstill fully, at speed still some) and a spinning rear has little side grip and wanders, the
 * steering wheel turns about twice as fast, a bigger angle, and the handbrake locks the rear so it is nearly ice.
 */
/** steering: yaw rate gripping (rad/s, lower at speed), in a slide, how much a slide turns by itself, how fast the yaw follows */
const TURN = 4.4;
const TURN_D = 3.3;
const BIAS = 0.62;
const YAW_EASE = 18;
const YAW_EASE_D = 13;
/** how fast the steering wheel turns (full lock per second) */
const STEER_RATE = 16;
const HB_KICK = 3;
/** sideways grip: how fast small slips die (1/s), and the most sideways force (gripping, sliding, on the handbrake) */
const G_GRIP = 12;
const G_DRIFT = 4;
const F_GRIP = 440;
const F_SLIDE = 300;
const F_HAND = 55;
/** the most the car goes sideways (rad, ~75°) */
const ANGLE_MAX = 1.3;
/** engine: push at standstill, falls to 0 at VTOP */
const ENG = 820;
const VTOP = 450;
const ENGINE_BRAKE = 45;
/**
 * wheelspin on the gas: full from a standstill, fading toward SPIN_MIN at SPIN_V; a spinning rear keeps only part of
 * its side grip (SPIN_GRIP), wanders by itself (SPIN_WOB rad/s, the tail steps out left/right) and the grip is gone.
 */
const SPIN_V = 360;
const SPIN_MIN = 0.4;
const SPIN_GRIP = 0.7;
const SPIN_WOB = 1.1;
const ROLL = 20;
const DRAG = 0.0006;
const SCRUB = 0.12;
/** pull down the mountain along the road */
const DOWNHILL = 42;
const BRAKE = 520;
const HB_DRAG = 200;
const NITRO_ENG = 2;
const NITRO_TOP = 620;
const NITRO_BURN = 0.4;

const MIN_SPEED = 90;
const MIN_ANGLE = 0.26;
const BANK_AFTER = 0.7;
const MULT_EVERY = 1.1;
const HOLD = 2;
const CLIP_R = 40;
const CLIP_PTS = 450;
const TAP_PTS = 300;
const TANDEM_D = 100;
const FINISH_PTS = 120;
/** the camera: look-ahead (seconds of velocity, capped), how quickly it eases, how much it pulls back at full speed */
const LEAD = 0.42;
const LEAD_MAX = 130;
const LEAD_EASE = 3.2;
const ZOOM_OUT = 0.24;
const VMAX_CAM = 380;
/** tyre-mark points kept (both wheels together) */
const MAX_MARKS = 4000;

export type DriftMark = { x: number; y: number; a: number; side: number; gap: boolean };

export type DriftEvent =
	| { t: 'bank'; n: number }
	| { t: 'wall' }
	| { t: 'end' }
	| { t: 'mult'; n: number }
	| { t: 'clip'; n: number }
	| { t: 'tap'; n: number }
	| { t: 'tandem' }
	| { t: 'check' }
	| { t: 'finish'; n: number }
	| { t: 'nitro' };

export type DriftInput = { left: boolean; right: boolean; hand: boolean; gas?: boolean; brake?: boolean; nitro?: boolean };

/**
 * The JDM cars of the pass (GPT-painted top views, assets/mayhem/touge/car-<id>.webp); keep the ids stable.
 * `garage` = the garage model that drives as this car (your own car, when it is one of them).
 */
export const TOUGE_CARS = [
	{ id: 'hachi', nick: 'HACHIROKU', garage: 'ae86' },
	{ id: 'kaze13', nick: 'KAZE 13', garage: 's13' },
	{ id: 'kaze15', nick: 'KAZE 15', garage: 's15' },
	{ id: 'bugeye', nick: 'BUG-EYE', garage: 'impreza-bugeye' },
	{ id: 'rotor', nick: 'ROTOR', garage: '' },
	{ id: 'kaiju', nick: 'KAIJU GT', garage: '' }
] as const;
export type TougeCar = (typeof TOUGE_CARS)[number]['id'];

/** a point on the centre line: position, distance along the road, heading, curvature (+ = turning right), height */
export type TrackPt = { x: number; y: number; s: number; h: number; k: number };

type Seg = ['s', number] | ['a', number, number];
/**
 * The pass, top to bottom. 's' = straight (length), 'a' = arc (radius, degrees; + turns right = clockwise on screen).
 * Legs going right (heading 0) may only turn + first (down), legs going left (heading 180°) only − first.
 */
const PASS: Seg[] = [
	['s', 200],
	['a', 320, 28],
	['s', 120],
	['a', 320, -28],
	['s', 140],
	['a', 150, 60],
	['a', 150, -60],
	['s', 120],
	// hairpin 1 (right)
	['a', 112, 180],
	['s', 180],
	['a', 260, -35],
	['a', 260, 35],
	['s', 100],
	['a', 140, -70],
	['s', 80],
	['a', 140, 70],
	['s', 160],
	// hairpin 2 (left)
	['a', 112, -180],
	['s', 120],
	['a', 200, 45],
	['a', 200, -45],
	['a', 200, 45],
	['a', 200, -45],
	['s', 200],
	// hairpin 3 (right)
	['a', 118, 180],
	['s', 240],
	['a', 170, -80],
	['a', 170, 80],
	['s', 120],
	['a', 360, -22],
	['a', 360, 22],
	['s', 120],
	// hairpin 4 (left)
	['a', 112, -180],
	['a', 240, 30],
	['s', 100],
	['a', 150, -30],
	['a', 150, 30],
	['a', 240, -30],
	['s', 120],
	['a', 130, 75],
	['a', 130, -75],
	['s', 120],
	// hairpin 5 (right), the last
	['a', 115, 180],
	['s', 160],
	['a', 220, -50],
	['a', 220, 50],
	['s', 260]
];

/** where each hairpin's arc starts and ends (indexes into TRACK) */
export const HAIRPINS: { from: number; to: number; dir: number }[] = [];

export const TRACK: TrackPt[] = (() => {
	const out: TrackPt[] = [];
	let x = 0, y = 0, h = 0, s = 0;
	out.push({ x, y, s, h, k: 0 });
	for (const seg of PASS) {
		const len = seg[0] === 's' ? seg[1] : (seg[1] * Math.abs(seg[2]) * Math.PI) / 180;
		const k = seg[0] === 's' ? 0 : Math.sign(seg[2]) / seg[1];
		const n = Math.max(1, Math.round(len / STEP));
		const from = out.length - 1;
		for (let i = 0; i < n; i++) {
			const ds = len / n;
			// midpoint heading for an exact arc chord
			const hm = h + (k * ds) / 2;
			x += Math.cos(hm) * ds;
			y += Math.sin(hm) * ds;
			h += k * ds;
			s += ds;
			out.push({ x, y, s, h, k });
		}
		if (seg[0] === 'a' && Math.abs(seg[2]) >= 170) HAIRPINS.push({ from, to: out.length - 1, dir: Math.sign(seg[2]) });
	}
	return out;
})();
export const TRACK_LEN = TRACK[TRACK.length - 1].s;
/** the finish line sits this far before the very end of the road (a run-off after it) */
export const FINISH_I = TRACK.length - 1 - Math.round(140 / STEP);

/** clip zones: on the inside of each hairpin's apex (and the sharp 70–80° corners) */
export const CLIPS: { x: number; y: number; i: number; dir: number }[] = (() => {
	const out: { x: number; y: number; i: number; dir: number }[] = [];
	for (const hp of HAIRPINS) {
		const i = Math.round((hp.from + hp.to) / 2);
		const p = TRACK[i];
		// the inside of a right turn (+k) is on the +lateral side (−sin h, cos h)
		const off = hp.dir * HALF * 0.68;
		out.push({ x: p.x - Math.sin(p.h) * off, y: p.y + Math.cos(p.h) * off, i, dir: hp.dir });
	}
	return out;
})();
/** checkpoints: just after each hairpin */
export const CHECKS: number[] = HAIRPINS.map((hp) => Math.min(TRACK.length - 1, hp.to + Math.round(60 / STEP)));

/** the nearest point of the centre line to (x, y), searched around `hint` (the road folds back on itself, so never globally) */
export function nearest(x: number, y: number, hint: number, span = 40): { d: number; i: number; nx: number; ny: number; side: number } {
	let best = { d: Infinity, i: hint, nx: 0, ny: 0, side: 0 };
	const lo = Math.max(0, hint - span), hi = Math.min(TRACK.length - 2, hint + span);
	for (let i = lo; i <= hi; i++) {
		const a = TRACK[i], b = TRACK[i + 1];
		const dx = b.x - a.x, dy = b.y - a.y;
		const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
		const px = a.x + dx * k, py = a.y + dy * k;
		const d = Math.hypot(x - px, y - py);
		if (d < best.d) best = { d, i: k > 0.5 ? i + 1 : i, nx: px, ny: py, side: Math.sign(-(x - px) * Math.sin(a.h) + (y - py) * Math.cos(a.h)) };
	}
	return best;
}
/** kept for older callers: nearest from the start of the road */
export function offTrack(x: number, y: number, hint = 0) {
	return nearest(x, y, hint, TRACK.length);
}

/** the rival that leads you down: rides the centre line, slides through the bends for the look, keeps a small gap */
export class Rival {
	i = 0;
	s = 110;
	v = 0;
	x = 0;
	y = 0;
	h = 0;
	slip = 0;
	steer = 0;
	/** -1 … 1 how far it is drawn to the inside of the bend */
	line = 0;
	step(dt: number, playerS: number, playerV: number, started: boolean) {
		// the speed this bit of road allows (looked a little ahead), then a rubber band to the player
		let kMax = 0;
		const ahead = Math.round(70 / STEP);
		while (this.i < TRACK.length - 2 && TRACK[this.i + 1].s < this.s) this.i++;
		for (let j = this.i; j < Math.min(TRACK.length, this.i + ahead); j++) kMax = Math.max(kMax, Math.abs(TRACK[j].k));
		let want = kMax > 0 ? Math.min(380, Math.sqrt(900 / kMax)) : 380;
		const gap = this.s - playerS;
		if (gap > 160) want = Math.min(want, playerV * 0.8);
		else if (gap < 50) want = Math.max(want, Math.min(460, playerV * 1.15 + 20));
		if (!started) want = 0;
		this.v += Math.max(-600 * dt, Math.min(400 * dt, want - this.v));
		this.s = Math.min(TRACK_LEN - 2, this.s + this.v * dt);
		while (this.i < TRACK.length - 2 && TRACK[this.i + 1].s < this.s) this.i++;
		const a = TRACK[this.i], b = TRACK[this.i + 1];
		const f = (this.s - a.s) / Math.max(1e-6, b.s - a.s);
		const k = a.k;
		const lineWant = Math.max(-1, Math.min(1, k * 150));
		this.line += (lineWant - this.line) * (1 - Math.exp(-2 * dt));
		const off = this.line * HALF * 0.45;
		const h = a.h + (b.h - a.h) * f;
		this.x = a.x + (b.x - a.x) * f - Math.sin(h) * off;
		this.y = a.y + (b.y - a.y) * f + Math.cos(h) * off;
		// slide angle: tail out in the bends (nose turned in), straight on the straights
		const slipWant = this.v > 120 ? Math.max(-0.7, Math.min(0.7, k * 95)) : 0;
		this.slip += (slipWant - this.slip) * (1 - Math.exp(-3.5 * dt));
		this.h = h + this.slip;
		this.steer = -this.slip * 0.9;
	}
	get drifting() {
		return Math.abs(this.slip) > 0.22;
	}
}


export class Drift {
	x = TRACK[2].x;
	y = TRACK[2].y;
	/** heading (radians), yaw rate, velocity */
	h = TRACK[2].h;
	w = 0;
	vx = 0;
	vy = 0;
	t = 0;
	/** seconds left on the clock */
	left = DRIFT_T;
	/** where on the road (TRACK index) and how far down (0 … 1) */
	idx = 2;
	progress = 0;
	score = 0;
	/** the drift going on now: its points, its multiplier, how long it has lasted, how long you've been straight */
	combo = 0;
	mult = 1;
	held = 0;
	straight = 0;
	best = 0;
	finished = false;
	/** reached the bottom (vs. ran out of time) */
	atFinish = false;
	ended = false;
	hold = 0;
	/** 3-2-1 before the gas comes on */
	count = 2.4;
	nitro = 0.5;
	nitroOn = false;
	tandem = false;
	/** clips taken, checkpoints passed */
	clipped: boolean[] = CLIPS.map(() => false);
	checked: boolean[] = CHECKS.map(() => false);
	/** recent call-outs for the HUD: text, age */
	calls: { text: string; t: number; tone: 'fire' | 'gold' | 'teal' | 'red' }[] = [];
	rival = new Rival();
	marks: DriftMark[] = [];
	puffs: { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number }[] = [];
	sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
	/** exhaust flames while the nitro burns */
	flames: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
	camX = TRACK[2].x;
	camY = TRACK[2].y;
	zoom = 1;
	shake = 0;
	skid = 0;
	/** steering wheel (-1 … 1, smoothed), front wheel angle, slip angle (signed) and its size */
	steer = 0;
	wheel = 0;
	beta = 0;
	angle = 0;
	drifting = false;
	handOn = false;
	/** in a slide (low grip, rotates with the slide) */
	slide = false;
	/** how much the rear wheels spin on the gas (0 … 1): smoke, marks, squeal and a loose tail */
	spin = 0;
	braking = false;
	events: DriftEvent[] = [];
	#leadX = 0;
	#leadY = 0;
	#wasSliding = false;
	#puffT = 0;
	#tapCool = 0;
	#lockT = 0;
	#stuckT = 0;
	/** phases of the wheelspin wander (seeded) */
	#wobA = 0;
	#wobB = 0;
	#rng: number;

	/** your car and the rival's (TOUGE_CARS ids) */
	car: TougeCar;
	rivalCar: TougeCar;

	/** `garageId`: your garage car's model; a JDM one drives as itself, anything else gets a random JDM car */
	constructor(seed = 1, garageId: string | null = null) {
		this.#rng = seed >>> 0 || 1;
		const mine = TOUGE_CARS.find((c) => c.garage && c.garage === garageId);
		this.car = mine ? mine.id : TOUGE_CARS[Math.floor(this.#r() * TOUGE_CARS.length)].id;
		const others = TOUGE_CARS.filter((c) => c.id !== this.car);
		this.rivalCar = others[Math.floor(this.#r() * others.length)].id;
		this.#wobA = this.#r() * 6.28;
		this.#wobB = this.#r() * 6.28;
		this.rival.step(0, 0, 0, false);
	}

	#r() {
		this.#rng = (Math.imul(this.#rng, 1664525) + 1013904223) >>> 0;
		return this.#rng / 2 ** 32;
	}

	get speed() {
		return Math.hypot(this.vx, this.vy);
	}
	get won() {
		return this.finished && this.score >= GOAL;
	}
	/** what the run pays ($), banked like loot */
	get cash() {
		return Math.min(400, Math.floor(this.score / 150));
	}

	#call(text: string, tone: 'fire' | 'gold' | 'teal' | 'red') {
		if (this.calls.some((c) => c.text === text && c.t < 0.8)) return;
		this.calls.push({ text, t: 0, tone });
		if (this.calls.length > 4) this.calls.shift();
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

	#lose() {
		if (this.combo > 0) this.#call('DRIFT LOST', 'red');
		this.combo = 0;
		this.mult = 1;
		this.held = 0;
	}

	#camera(dt: number) {
		let lx = this.vx * LEAD, ly = this.vy * LEAD;
		const ll = Math.hypot(lx, ly);
		if (ll > LEAD_MAX) {
			lx *= LEAD_MAX / ll;
			ly *= LEAD_MAX / ll;
		}
		const k = 1 - Math.exp(-LEAD_EASE * dt);
		this.#leadX += (lx - this.#leadX) * k;
		this.#leadY += (ly - this.#leadY) * k;
		this.camX = this.x + this.#leadX;
		this.camY = this.y + this.#leadY;
		const want = 1 - ZOOM_OUT * Math.min(1, this.speed / VMAX_CAM);
		this.zoom += (want - this.zoom) * (1 - Math.exp(-2.5 * dt));
		this.shake = Math.max(0, this.shake - dt * 3);
	}

	#particles(dt: number) {
		for (const p of this.puffs) {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vx *= Math.exp(-1.5 * dt);
			p.vy *= Math.exp(-1.5 * dt);
			p.r += dt * 30;
			p.life -= dt;
		}
		this.puffs = this.puffs.filter((p) => p.life > 0);
		for (const arr of [this.sparks, this.flames])
			for (const p of arr) {
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.vx *= Math.exp(-4 * dt);
				p.vy *= Math.exp(-4 * dt);
				p.life -= dt;
			}
		this.sparks = this.sparks.filter((p) => p.life > 0);
		this.flames = this.flames.filter((p) => p.life > 0);
		for (const c of this.calls) c.t += dt;
		this.calls = this.calls.filter((c) => c.t < 1.6);
	}

	/**
	 * One physics slice. Arcade drift handling: the nose turns at a yaw rate that eases toward what you steer (inertia),
	 * the sideways part of the velocity dies away with the grip. Gripping, it dies fast (the car goes where it points);
	 * in a SLIDE (entered with the handbrake, or a hard turn at speed) it dies slowly and the car keeps rotating with the
	 * slide a little by itself: steer into it = more angle, let go = it holds, counter-steer = it straightens out.
	 */
	#physics(dt: number, inp: DriftInput, go: boolean) {
		// the gas pedal (2026-12-01, the user: "en gaspedal så man får reglera gasen ensam"); nothing before GO
		const gas = go && (!!inp.gas || this.nitroOn);
		const ch = Math.cos(this.h), sh = Math.sin(this.h);
		let vf = this.vx * ch + this.vy * sh;
		let vl = -this.vx * sh + this.vy * ch;
		const sp = Math.hypot(vf, vl);
		const here = nearest(this.x, this.y, this.idx, 12);
		const gravel = here.d > HALF;
		const hand = inp.hand;
		const brake = !!inp.brake && !hand;
		this.beta = sp > 20 ? Math.atan2(vl, Math.max(1, Math.abs(vf))) : 0;
		const ab = Math.abs(this.beta);
		// wheelspin (2026-12-02): on the gas the rear wheels spin, fully from a standstill, still some at speed;
		// in a slide on the gas they keep spinning. It eases up fast and dies quickly off the gas.
		const spinT = gas && !hand && !brake ? (this.slide ? 1 : Math.max(SPIN_MIN, Math.min(1, 1.15 - Math.max(0, vf) / SPIN_V))) : 0;
		this.spin += (spinT - this.spin) * (1 - Math.exp(-(spinT > this.spin ? 14 : 6) * dt));
		const spin = this.spin;
		// into a slide: the handbrake (locked rear) at any real speed; a spinning rear lets go the moment you steer
		// (power over), and a little slip on the gas grows by itself
		if (sp > 50 && hand) this.slide = true;
		if (gas && sp > 45 && Math.abs(this.steer) > 0.25 && spin > 0.3) this.#lockT += dt * (1 + spin * 3);
		else if (sp > 220 && Math.abs(this.steer) > 0.9) this.#lockT += dt;
		else this.#lockT = 0;
		if (this.#lockT > 0.08) this.slide = true;
		if (ab > (gas ? 0.2 : 0.42) && sp > 60) this.slide = true;
		if (this.slide && ((ab < 0.07 && !hand && !(gas && Math.abs(this.steer) > 0.25)) || sp < (gas ? 30 : 60))) this.slide = false;
		// the yaw rate you ask for
		// (it can still turn slowly when nearly stopped, so you can always get off the rail)
		const turn = (TURN * Math.max(go ? 0.5 : 0, Math.min(1, sp / 90))) / (1 + sp / 700);
		let wT: number;
		if (this.slide && ab > 0.04) {
			// rotating with the slide: the drift's own direction (tail out left = turning right)
			const dir = -Math.sign(this.beta);
			// throttle steers the angle: on the gas the rear keeps spinning and the slide grows, lift and it settles;
			// a locked rear (handbrake) keeps rotating too
			const push = hand ? 1.1 : gas ? 1.4 : 0.5;
			wT = TURN_D * (this.steer + BIAS * push * dir) * Math.min(1, 0.35 + sp / 160);
			// past the limit it can't rotate further that way (no spins)
			if (ab > ANGLE_MAX && Math.sign(wT) === dir) wT = 0;
		} else if (spin > 0.5 && sp < 160 && go) {
			// spinning the rear at low speed: the tail swings round with the steering (donuts, a launch sideways)
			wT = this.steer * (turn + TURN_D * spin * 0.8) * (vf < 0 ? -1 : 1);
		} else wT = this.steer * turn * (vf < 0 ? -1 : 1);
		// the spinning rear wanders: the tail steps out by itself and you have to catch it
		if (spin > 0.05 && go) {
			const t = this.t;
			wT += SPIN_WOB * spin * (Math.sin(t * 5.3 + this.#wobA) * 0.6 + Math.sin(t * 9.7 + this.#wobB) * 0.4) * Math.min(1, sp / 60);
		}
		if (hand && sp > 50) wT += this.steer * HB_KICK;
		// a locked rear holds its spin (little to slow the rotation), a gripping car follows the wheel at once
		const ease = hand ? 5 : this.slide ? YAW_EASE_D : YAW_EASE;
		this.w += (wT - this.w) * (1 - Math.exp(-ease * dt));
		// the grip: how fast the sideways speed dies
		// (small slips die in proportion, big ones against a capped sideways force: sliding friction, which turns the car
		// as much as it slows it down)
		let fm = this.slide ? (hand ? F_HAND : F_SLIDE * (gas ? 0.75 : 1.2)) : F_GRIP * (1 - SPIN_GRIP * spin * 0.7);
		if (gravel) fm *= 0.55;
		// counter-steering a slide bites hard (it comes back fast)
		if (this.slide && !hand && Math.sign(this.steer) === Math.sign(this.beta) && Math.abs(this.steer) > 0.3) fm *= 1.6;
		const lin = this.slide ? (hand ? 1.2 : G_DRIFT) : G_GRIP * (1 - SPIN_GRIP * spin);
		vl -= Math.sign(vl) * Math.min(Math.abs(vl), Math.min(lin * Math.abs(vl), fm) * dt);
		// gas on the heading, engine braking off the gas, brakes, the handbrake's locked rear
		// (spinning tyres lose a little of the push, so a launch is all smoke for a moment)
		const nitro = this.nitroOn;
		if (gas && !hand && !brake) {
			const top = nitro ? NITRO_TOP : VTOP;
			vf += ENG * (nitro ? NITRO_ENG : 1) * (1 - 0.5 * spin * Math.max(0, 1 - sp / 160)) * Math.max(0, 1 - vf / top) * dt;
		}
		else if (go && !gas && vf > 5) vf -= ENGINE_BRAKE * dt;
		if (brake && Math.abs(vf) > 5) vf -= BRAKE * Math.sign(vf) * dt;
		if (hand && Math.abs(vf) > 5) vf -= HB_DRAG * Math.sign(vf) * dt;
		this.vx = ch * vf - sh * vl;
		this.vy = sh * vf + ch * vl;
		// drag along the velocity: rolling + air, sliding scrubs speed, the gravel much more
		const s2 = Math.hypot(this.vx, this.vy);
		if (s2 > 1) {
			const drag = ROLL + DRAG * s2 * s2 + SCRUB * Math.abs(Math.sin(this.beta)) * s2 + (gravel ? 1.3 * s2 : 0);
			const k = Math.max(0, 1 - (drag * dt) / s2);
			this.vx *= k;
			this.vy *= k;
		}
		// the slope: the road goes down, always
		if (go) {
			const tp = TRACK[here.i];
			this.vx += Math.cos(tp.h) * DOWNHILL * dt;
			this.vy += Math.sin(tp.h) * DOWNHILL * dt;
		}
		this.h += this.w * dt;
		// never more than ANGLE_MAX sideways: the nose is pulled back toward where the car goes
		if (sp > 40) {
			const vd = Math.atan2(this.vy, this.vx);
			let rel = this.h - vd;
			while (rel > Math.PI) rel -= 2 * Math.PI;
			while (rel < -Math.PI) rel += 2 * Math.PI;
			const cap = ANGLE_MAX + 0.15;
			if (Math.abs(rel) > cap && Math.abs(rel) < Math.PI - 0.4) {
				this.h -= Math.sign(rel) * Math.min(Math.abs(rel) - cap, 5 * dt);
				if (Math.sign(this.w) === Math.sign(rel)) this.w *= 0.85;
			}
		}
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		// the front wheels for the drawing: your steering, turned against the slide
		this.wheel = Math.max(-0.85, Math.min(0.85, this.steer * 0.55 + (this.slide ? this.beta * 0.75 : 0)));
	}

	/** keep the car's nose and tail inside the rail / rock face; a soft kiss with the rear mid-drift is a WALL TAP */
	#walls() {
		const fx = Math.cos(this.h), fy = Math.sin(this.h);
		for (const end of [1, -1]) {
			const px = this.x + fx * (CAR_HALF_L - 6) * end, py = this.y + fy * (CAR_HALF_L - 6) * end;
			const o = nearest(px, py, this.idx, 20);
			const lim = WALL - CAR_HALF_W * 0.6;
			if (o.d <= lim) continue;
			const nx = (px - o.nx) / o.d, ny = (py - o.ny) / o.d;
			const push = o.d - lim;
			this.x -= nx * push;
			this.y -= ny * push;
			const vn = this.vx * nx + this.vy * ny;
			if (vn <= 0) continue;
			this.vx -= nx * vn * 1.15;
			this.vy -= ny * vn * 1.15;
			// scraping along it costs a little speed; the hit turns the car
			this.vx *= 0.97;
			this.vy *= 0.97;
			if (vn > 30) this.w *= end > 0 ? 0.6 : 0.85;
			if (end < 0 && this.drifting && vn < 95 && this.#tapCool <= 0) {
				this.#tapCool = 1.2;
				const n = Math.round(TAP_PTS * this.mult);
				this.combo += n;
				this.events.push({ t: 'tap', n });
				this.#call(`WALL TAP +${n}`, 'gold');
				this.#sparks(px, py, nx, ny, 50);
				continue;
			}
			if (vn > 60) {
				this.shake = Math.min(1, this.shake + vn / 260);
				this.#sparks(px, py, nx, ny, vn);
				if (vn > 110 || end > 0) {
					this.#lose();
					this.events.push({ t: 'wall' });
				}
			}
		}
	}

	#sparks(x: number, y: number, nx: number, ny: number, vn: number) {
		for (let i = 0; i < Math.min(18, 4 + vn / 12); i++) {
			const a = Math.atan2(-ny, -nx) + (this.#r() - 0.5) * 2.2;
			const v = 60 + this.#r() * 160;
			this.sparks.push({ x, y, vx: Math.cos(a) * v + this.vx * 0.3, vy: Math.sin(a) * v + this.vy * 0.3, life: 0.25 + this.#r() * 0.35 });
		}
	}

	step(dt: number, inp: DriftInput) {
		this.events = [];
		if (this.ended) return;
		this.t += dt;
		const want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		this.steer += Math.max(-dt * STEER_RATE, Math.min(dt * STEER_RATE, want - this.steer));
		this.handOn = inp.hand && !this.finished;
		this.braking = !!inp.brake && !this.finished;
		this.#tapCool -= dt;
		const go = this.count <= 0;
		if (this.count > -1) this.count -= dt;
		if (this.finished) {
			this.hold += dt;
			for (let k = 0; k < SUBSTEPS; k++) this.#physics(dt / SUBSTEPS, { left: false, right: false, hand: false, brake: true }, false);
			this.#walls();
			this.idx = nearest(this.x, this.y, this.idx).i;
			this.rival.step(dt, TRACK[this.idx].s, this.speed, true);
			this.skid = 0;
			this.#wasSliding = false;
			this.#particles(dt);
			this.#camera(dt);
			if (this.hold >= HOLD) this.ended = true;
			return;
		}
		// nitro: hold to burn, drifting fills it
		const nOn = go && !!inp.nitro && this.nitro > 0.02 && !inp.hand && !inp.brake;
		if (nOn && !this.nitroOn) this.events.push({ t: 'nitro' });
		this.nitroOn = nOn;
		if (nOn) this.nitro = Math.max(0, this.nitro - NITRO_BURN * dt);
		for (let k = 0; k < SUBSTEPS; k++) {
			this.#physics(dt / SUBSTEPS, inp, go);
			this.#walls();
		}
		this.idx = nearest(this.x, this.y, this.idx).i;
		this.progress = TRACK[this.idx].s / TRACK_LEN;
		// stuck (nose in the rail, nearly stopped for a while): the car turns itself back down the road
		this.#stuckT = go && this.speed < 25 ? this.#stuckT + dt : 0;
		if (this.#stuckT > 1) {
			const tp = TRACK[Math.min(TRACK.length - 1, this.idx + 3)];
			let rel = tp.h - this.h;
			while (rel > Math.PI) rel -= 2 * Math.PI;
			while (rel < -Math.PI) rel += 2 * Math.PI;
			this.h += Math.sign(rel) * Math.min(Math.abs(rel), 3 * dt);
			this.w = 0;
			const o = nearest(this.x, this.y, this.idx, 6);
			if (o.d > HALF * 0.6) {
				this.x += ((o.nx - this.x) / o.d) * 40 * dt;
				this.y += ((o.ny - this.y) / o.d) * 40 * dt;
			}
		}
		const here = nearest(this.x, this.y, this.idx, 4);
		const onRoad = here.d < HALF + 6;
		this.rival.step(dt, TRACK[this.idx].s, this.speed, go);
		// sliding = points
		const speed = this.speed;
		this.angle = Math.abs(this.beta);
		this.drifting = onRoad && speed > MIN_SPEED && this.angle > MIN_ANGLE && this.angle < 2.4;
		const near = Math.hypot(this.rival.x - this.x, this.rival.y - this.y) < TANDEM_D && this.rival.s > TRACK[this.idx].s - 20;
		const tan = this.drifting && near && this.rival.drifting;
		if (tan && !this.tandem) {
			this.events.push({ t: 'tandem' });
			this.#call('TANDEM ×2', 'teal');
		}
		this.tandem = tan;
		if (this.drifting) {
			this.straight = 0;
			this.held += dt;
			const m = Math.min(5, 1 + Math.floor(this.held / MULT_EVERY));
			if (m > this.mult) {
				this.mult = m;
				this.events.push({ t: 'mult', n: m });
			}
			this.combo += speed * Math.min(1.2, this.angle) * dt * this.mult * (tan ? 2 : 1);
			this.nitro = Math.min(1, this.nitro + dt * 0.09 * (1 + this.mult * 0.25));
			// clip zones
			for (let i = 0; i < CLIPS.length; i++) {
				const c = CLIPS[i];
				if (this.clipped[i] || Math.abs(c.i - this.idx) > 30) continue;
				if (Math.hypot(this.x - c.x, this.y - c.y) < CLIP_R) {
					this.clipped[i] = true;
					const n = Math.round(CLIP_PTS * this.mult);
					this.combo += n;
					this.events.push({ t: 'clip', n });
					this.#call(`CLIP! +${n}`, 'fire');
				}
			}
		} else if (this.combo > 0) {
			this.straight += dt;
			if (this.straight >= BANK_AFTER) this.#bank();
		}
		// checkpoints
		for (let i = 0; i < CHECKS.length; i++)
			if (!this.checked[i] && this.idx >= CHECKS[i]) {
				this.checked[i] = true;
				this.left += CHECK_T;
				this.events.push({ t: 'check' });
				this.#call(`CHECKPOINT +${CHECK_T}s`, 'teal');
			}
		// marks + smoke
		const sliding = onRoad && speed > 40 && this.angle > 0.18 && this.angle < 2.8;
		const hardHand = this.handOn && speed > 40;
		// wheelspin: a burnout from a standstill leaves black lines and a cloud even going straight
		const burn = this.spin > 0.45 && this.count <= 0;
		const fx = Math.cos(this.h), fy = Math.sin(this.h);
		if (sliding || hardHand || burn) {
			const a = Math.max(hardHand ? 0.5 : 0, burn ? 0.35 + 0.5 * this.spin : 0, Math.min(1, (this.angle - 0.12) * 1.4) * Math.min(1, speed / 220));
			for (const side of [-1, 1]) this.marks.push({ x: this.x - fx * AXLE + -fy * 12 * side, y: this.y - fy * AXLE + fx * 12 * side, a, side, gap: !this.#wasSliding });
			if (this.marks.length > MAX_MARKS) {
				this.marks.splice(0, this.marks.length - MAX_MARKS);
				this.marks[0].gap = true;
				if (this.marks[1]) this.marks[1].gap = true;
			}
			this.#puffT -= dt;
			if (this.#puffT <= 0) {
				this.#puffT = 0.03;
				const side = this.#r() < 0.5 ? -1 : 1;
				const life = 0.8 + this.#r() * 0.7;
				this.puffs.push({ x: this.x - fx * AXLE - fy * 12 * side, y: this.y - fy * AXLE + fx * 12 * side, vx: this.vx * 0.15 + (this.#r() - 0.5) * 40, vy: this.vy * 0.15 + (this.#r() - 0.5) * 40, r: 6 + this.#r() * 5, life, max: life });
				if (this.puffs.length > 110) this.puffs.shift();
			}
		}
		this.#wasSliding = sliding || hardHand || burn;
		const slideSkid = sliding ? Math.min(1, (this.angle - 0.12) * 1.4) * Math.min(1, speed / 220) : 0;
		this.skid = Math.max(slideSkid, hardHand ? 0.6 : 0, burn ? 0.3 + 0.6 * this.spin * Math.max(0.4, 1 - speed / 300) : 0);
		if (this.nitroOn)
			for (let i = 0; i < 2; i++) {
				const side = i ? 1 : -1;
				this.flames.push({ x: this.x - fx * CAR_HALF_L - fy * 5 * side, y: this.y - fy * CAR_HALF_L + fx * 5 * side, vx: this.vx * 0.6 - fx * (120 + this.#r() * 80), vy: this.vy * 0.6 - fy * (120 + this.#r() * 80), life: 0.12 + this.#r() * 0.1 });
			}
		this.#particles(dt);
		this.#camera(dt);
		// the end: the finish line, or the clock
		if (go) this.left = Math.max(0, this.left - dt);
		if (this.idx >= FINISH_I) {
			this.#bank();
			const n = Math.round(this.left * FINISH_PTS);
			this.score += n;
			this.atFinish = true;
			this.finished = true;
			this.events.push({ t: 'finish', n }, { t: 'end' });
			this.#call(`FINISH +${n}`, 'gold');
		} else if (go && this.left <= 0) {
			this.#bank();
			this.finished = true;
			this.events.push({ t: 'end' });
		}
	}
}

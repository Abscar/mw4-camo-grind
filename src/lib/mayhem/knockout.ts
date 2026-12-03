/**
 * Madness Knockout (2026-12-02, the user: "bygg ett 'super smash' type spel inuti Abscars Madness"): our own platform
 * fighter in that genre. Up to four fighters on a floating stage with three thin platforms; hits add PERCENT instead
 * of taking health away, and the higher your percent the further you fly. Out past the edge of the screen = a life
 * lost. Last one with lives left wins.
 *
 * Pure rules, 60 steps a second, no drawing and no randomness of its own (the bots get a random function handed in),
 * so `scripts/madness-knockout.test.js` can play whole matches. World: x 0 = the middle of the stage, y 0 = the top of
 * the main platform, up is NEGATIVE y; a fighter's x / y is the spot between their feet.
 */

export const FPS = 60;

/** one fighter's buttons this step. up = jump, a = attack, b = smash (heavy, hold to charge), s = special, g = shield */
export interface KIn {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	a: boolean;
	b: boolean;
	s: boolean;
	g: boolean;
	t: boolean;
	/** dash (a double tap of left / right does it too) */
	d: boolean;
}
export const NO_KIN: KIn = { left: false, right: false, up: false, down: false, a: false, b: false, s: false, g: false, t: false, d: false };

export interface Plat {
	x0: number;
	x1: number;
	y: number;
}
export interface Stage {
	/** stored in settings: never rename or reuse */
	id: string;
	name: string;
	/** the solid main platform: its top is y 0 */
	main: { x0: number; x1: number; depth: number };
	/** thin platforms: land on them from above, ▼ drops through */
	plats: Plat[];
	/** past these you are out */
	blast: { l: number; r: number; t: number; b: number };
	/** where the four start (x on the main platform) */
	starts: number[];
}
export const STAGES: readonly Stage[] = [
	{
		id: 'ko-helipad',
		name: 'The Helipad',
		main: { x0: -300, x1: 300, depth: 72 },
		plats: [
			{ x0: -215, x1: -75, y: -96 },
			{ x0: 75, x1: 215, y: -96 },
			{ x0: -70, x1: 70, y: -188 }
		],
		blast: { l: -640, r: 640, t: -560, b: 330 },
		starts: [-150, 150, -50, 50]
	}
];
export const STAGE_BY_ID = new Map(STAGES.map((s) => [s.id, s]));

// ---------- the feel ----------
export const BODY_W = 26;
export const BODY_H = 74;
// 2026-12-02 polish (the user: "finslipa … gravity, punch timing, block timing"): heavier gravity with a stronger
// jump (same height, less float), a dash burst when you start running, quicker air control
const GRAV = 0.62;
/** while flying from a hit: a little floatier, so the arc reads */
const HURT_GRAV = 0.5;
const FALL = 10.5;
const FAST_FALL = 15;
const RUN = 4.6;
const RUN_ACC = 0.9;
/** the first frames of a run are a burst */
const DASH = 5.8;
const DASH_F = 9;
const AIR = 3.7;
const AIR_ACC = 0.36;
const JUMP = -11.8;
const HOP = -8;
/** let go of jump this early in a rise and it is cut short (a tap = a short hop, a hold = a full jump) */
const JUMP_CUT_F = 8;
/** the dash (2026-12-02, the user: "någon slags dash"): a burst along the ground, or once per jump through the air */
export const BURST = 9.5;
export const BURST_F = 9;
/** two taps of a direction this close together = a dash */
const TAP_F = 12;
/** hit inside this many frames of raising the shield = a perfect shield */
export const PARRY_F = 4;
/** frames the attacker stands frozen after a perfect shield */
export const PARRY_LAG = 14;
/** press shield this close before hitting the floor = land on your feet */
export const TECH_F = 14;
/** a launch this fast is a finishing blow (extra freeze, flash) */
export const KILL_SPEED = 12.5;
/** frames both sides freeze on a hit */
export const hitLag = (dmg: number) => Math.min(14, Math.round(2 + dmg * 0.5));
const JUMP2 = -10.8;
const SQUAT = 3;
export const SHIELD_MAX = 50;
export const STOCKS = [1, 2, 3, 4, 5] as const;
export const MATCH_MAX_F = 8 * 60 * FPS;
export const INTRO_F = 150;
export const END_F = 150;
const DEAD_F = 70;
const HALO_F = 150;
const LEDGE_MAX = 200;

export type KPose = 'jab' | 'kick' | 'lowkick' | 'upper' | 'heavy' | 'sweep' | 'jumpkick' | 'jumpheavy' | 'round' | 'axe' | 'rage' | 'throw' | 'spin';

export interface KMove {
	start: number;
	active: number;
	recover: number;
	dmg: number;
	/** launch speed = base × 0.13 + grow × percent × 0.08 */
	base: number;
	grow: number;
	/** 0 = straight ahead, 90 = straight up, negative = down (a spike) */
	angle: number;
	/** the hit box: its middle ahead of the fighter and above the feet, then width and height */
	box: [number, number, number, number];
	pose: KPose;
	/** hits behind as well */
	both?: boolean;
	/** the box is behind the fighter */
	back?: boolean;
	heavy?: boolean;
	/** hold the button to charge (up to 1 s, × 1.4) */
	charge?: boolean;
	/** a push when the move goes active */
	vx?: number;
	vy?: number;
	/** light hits don't stop it */
	armor?: boolean;
	/** no more moves until you land or grab the ledge */
	helpless?: boolean;
	/** frames stuck when an air move lands */
	landLag?: number;
	grab?: boolean;
	/** press attack again after it hits or misses: the next punch of the string */
	next?: string;
	/** keeps sliding along the ground */
	slide?: boolean;
	/** a hit bounces the attacker back up this fast */
	bounce?: number;
	/** keeps its push for as long as it is active (a dive) */
	holdV?: boolean;
}

/*
 * WIND-UPS (the user, 2026-12-02: "de flesta attackerna har som ett litet delay och man kan se vilken attack
 * motståndaren kommer lägga så att man kan countera den"): only the jabs are instant. Tilts / air attacks wind up
 * 8-11 frames, smashes 14-19, the big special 25. Do not shorten them again without the user asking.
 */
export const KMOVES: Record<string, KMove> = {
	jab: { start: 3, active: 2, recover: 8, dmg: 2.5, base: 7, grow: 0.08, angle: 70, box: [26, 52, 32, 22], pose: 'jab', next: 'jab2' },
	ftilt: { start: 10, active: 3, recover: 12, dmg: 8, base: 22, grow: 0.85, angle: 35, box: [32, 40, 42, 24], pose: 'kick' },
	utilt: { start: 9, active: 5, recover: 12, dmg: 7, base: 24, grow: 0.8, angle: 86, box: [8, 86, 44, 44], pose: 'upper' },
	dtilt: { start: 6, active: 3, recover: 9, dmg: 6, base: 18, grow: 0.55, angle: 74, box: [30, 10, 44, 20], pose: 'lowkick' },
	fsmash: { start: 19, active: 4, recover: 24, dmg: 15, base: 30, grow: 1.25, angle: 38, box: [34, 46, 48, 34], pose: 'heavy', heavy: true, charge: true, vx: 3.2 },
	usmash: { start: 16, active: 5, recover: 24, dmg: 14, base: 30, grow: 1.2, angle: 88, box: [6, 94, 50, 56], pose: 'upper', heavy: true, charge: true },
	dsmash: { start: 14, active: 4, recover: 26, dmg: 13, base: 28, grow: 1.1, angle: 26, box: [0, 10, 104, 24], pose: 'sweep', heavy: true, charge: true, both: true },
	nair: { start: 5, active: 10, recover: 6, dmg: 7, base: 18, grow: 0.7, angle: 48, box: [8, 30, 60, 44], pose: 'jumpkick', both: true, landLag: 6 },
	fair: { start: 11, active: 4, recover: 12, dmg: 10, base: 22, grow: 0.95, angle: 40, box: [32, 36, 42, 36], pose: 'jumpheavy', landLag: 9 },
	bair: { start: 11, active: 4, recover: 12, dmg: 11, base: 24, grow: 1.0, angle: 36, box: [32, 40, 42, 30], pose: 'round', back: true, landLag: 9 },
	uair: { start: 8, active: 5, recover: 11, dmg: 9, base: 22, grow: 0.9, angle: 84, box: [4, 88, 46, 44], pose: 'upper', landLag: 7 },
	dair: { start: 16, active: 5, recover: 18, dmg: 12, base: 22, grow: 0.95, angle: -78, box: [6, 2, 36, 40], pose: 'axe', heavy: true, landLag: 14 },
	// specials: the rage punch (armoured lunge), the dash strike, the rising uppercut (the way back), the stomp
	nspec: { start: 25, active: 5, recover: 26, dmg: 18, base: 34, grow: 1.1, angle: 40, box: [36, 46, 50, 36], pose: 'rage', heavy: true, armor: true, vx: 5.5 },
	sspec: { start: 13, active: 9, recover: 20, dmg: 9, base: 24, grow: 0.75, angle: 44, box: [26, 34, 48, 40], pose: 'jumpkick', vx: 9.5 },
	uspec: { start: 5, active: 15, recover: 8, dmg: 8, base: 26, grow: 0.7, angle: 80, box: [10, 70, 44, 60], pose: 'upper', vy: -13.6, landLag: 12 },
	dspec: { start: 15, active: 30, recover: 22, dmg: 12, base: 26, grow: 0.9, angle: 62, box: [0, 14, 70, 40], pose: 'axe', heavy: true, both: true, vy: 16, landLag: 20 },
	grab: { start: 9, active: 3, recover: 24, dmg: 0, base: 0, grow: 0, angle: 0, box: [24, 44, 32, 40], pose: 'throw', grab: true },
	// the jab string (attack, attack, attack) and the running attack
	jab2: { start: 3, active: 2, recover: 9, dmg: 2.5, base: 7, grow: 0.08, angle: 70, box: [26, 50, 32, 22], pose: 'heavy', next: 'jab3' },
	jab3: { start: 8, active: 3, recover: 16, dmg: 5, base: 24, grow: 0.75, angle: 38, box: [32, 42, 42, 28], pose: 'kick', vx: 2.6 },
	dash: { start: 9, active: 8, recover: 15, dmg: 8, base: 24, grow: 0.7, angle: 58, box: [26, 34, 46, 44], pose: 'jumpkick', vx: 6.6, slide: true },
	// the dive kick (down + attack in the air): a diagonal plunge that bounces off whoever it hits
	dive: { start: 9, active: 18, recover: 10, dmg: 8, base: 20, grow: 0.7, angle: 52, box: [14, 8, 36, 36], pose: 'jumpkick', vx: 6.4, vy: 9.5, landLag: 12, bounce: 8.5, holdV: true },
	getup: { start: 14, active: 4, recover: 12, dmg: 7, base: 22, grow: 0.5, angle: 45, box: [28, 30, 46, 40], pose: 'kick' }
};
const THROWS = {
	f: { dmg: 8, base: 26, grow: 0.6, angle: 40 },
	b: { dmg: 9, base: 26, grow: 0.65, angle: 140 },
	u: { dmg: 7, base: 28, grow: 0.6, angle: 88 },
	d: { dmg: 6, base: 20, grow: 0.5, angle: 72 }
} as const;

export const launchSpeed = (base: number, grow: number, percent: number) => base * 0.13 + grow * percent * 0.08;

export type KState =
	| 'idle'
	| 'run'
	| 'squat'
	| 'air'
	| 'attack'
	| 'hurt'
	| 'lag'
	| 'shield'
	| 'stun'
	| 'roll'
	| 'spot'
	| 'airdodge'
	| 'burst'
	| 'ledge'
	| 'climb'
	| 'hold'
	| 'held'
	| 'taunt'
	| 'halo'
	| 'dead'
	| 'out';

export interface KFighter {
	i: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	facing: 1 | -1;
	grounded: boolean;
	/** which thin platform they stand on (-1 = the main one or none) */
	plat: number;
	/** frames a thin platform is ignored after ▼ */
	drop: number;
	jumps: number;
	percent: number;
	stocks: number;
	state: KState;
	/** frames in this state */
	t: number;
	move: string | null;
	/** charge frames on a smash */
	charge: number;
	/** who this attack has already hit */
	hitIds: number[];
	/** hit-stun frames left */
	stunT: number;
	/** frozen frames on a hit (both sides) */
	lag: number;
	/** frames nothing can hit them */
	inv: number;
	shield: number;
	helpless: boolean;
	airDodged: boolean;
	sideUsed: boolean;
	/** frames before the ledge can be grabbed again; grabs since they last stood on ground */
	ledgeCd: number;
	ledgeGrabs: number;
	/** who holds / is held */
	other: number;
	lastHitBy: number;
	lastHitT: number;
	kos: number;
	falls: number;
	dealt: number;
	/** 0 = still in, else 1st, 2nd … */
	place: number;
	walk: number;
	flash: number;
	crouch: boolean;
	lie: boolean;
	prev: KIn;
	/** a press that came a moment too early */
	buf: { k: 'a' | 'b' | 's' | 'up'; t: number } | null;
	/** a press was used this step (so it is not buffered as well) */
	ate: boolean;
	/** frames spent running (the dash burst, the running attack) */
	runT: number;
	/** frames left in which letting go of jump cuts the rise short */
	jumpT: number;
	/** frames left of the tech window after a shield press while flying; and before it can be tried again */
	techT: number;
	techCd: number;
	/** frames locked in the shield after it took a hit */
	sstun: number;
	/** the air dash is used (back when you land, grab the ledge or get hit); frames before the next dash */
	airDash: boolean;
	dashCd: number;
	/**
	 * the rising uppercut is used (back when you land, grab the ledge or get hit). In the air it leaves your jumps alone,
	 * so jump / uppercut / jump in any order; started from the GROUND it takes your jumps (the user, 2026-12-02)
	 */
	upUsed: boolean;
	/** the last direction tapped and how long ago (double tap = dash); this step's dash wish */
	tapDir: number;
	tapT: number;
	dashGo: number;
	dashBtn: boolean;
}

export type KEvent =
	| { t: 'hit'; by: number; to: number; dmg: number; heavy: boolean; x: number; y: number; speed: number; kill?: boolean }
	| { t: 'parry'; by: number; to: number; x: number; y: number }
	| { t: 'tech'; who: number }
	| { t: 'shield'; by: number; to: number; x: number; y: number }
	| { t: 'break'; who: number }
	| { t: 'whiff'; who: number; heavy: boolean }
	| { t: 'jump'; who: number; second: boolean }
	| { t: 'land'; who: number; hard: boolean }
	| { t: 'grab'; by: number; to: number }
	| { t: 'throw'; by: number; to: number }
	| { t: 'ledge'; who: number }
	| { t: 'dodge'; who: number }
	| { t: 'dash'; who: number; air: boolean }
	| { t: 'ko'; who: number; by: number; x: number; y: number; side: 'l' | 'r' | 't' | 'b'; last: boolean }
	| { t: 'respawn'; who: number }
	| { t: 'count'; n: number }
	| { t: 'go' }
	| { t: 'taunt'; who: number }
	| { t: 'over'; winner: number };

export type KPhase = 'intro' | 'fight' | 'end' | 'over';

export interface KState0 {
	stage: Stage;
	f: KFighter[];
	phase: KPhase;
	phaseT: number;
	frame: number;
	events: KEvent[];
	winner: number;
	/** who holds each ledge (0 = left, 1 = right), -1 = free */
	ledges: [number, number];
	/** combo practice (the user, 2026-12-03): nobody loses a life, so the match never ends by itself */
	practice?: boolean;
}
export type KnockState = KState0;

export function newKnockout(o: { fighters?: number; stocks?: number; stage?: string; practice?: boolean } = {}): KnockState {
	const n = Math.max(2, Math.min(4, Math.round(o.fighters ?? 4)));
	const stocks = Math.max(1, Math.min(5, Math.round(o.stocks ?? 3)));
	const stage = STAGE_BY_ID.get(o.stage ?? '') ?? STAGES[0];
	const f: KFighter[] = [];
	for (let i = 0; i < n; i++) {
		const x = stage.starts[i];
		f.push({
			i,
			x,
			y: 0,
			vx: 0,
			vy: 0,
			facing: x < 0 ? 1 : -1,
			grounded: true,
			plat: -1,
			drop: 0,
			jumps: 2,
			percent: 0,
			stocks,
			state: 'idle',
			t: 0,
			move: null,
			charge: 0,
			hitIds: [],
			stunT: 0,
			lag: 0,
			inv: 0,
			shield: SHIELD_MAX,
			helpless: false,
			airDodged: false,
			sideUsed: false,
			ledgeCd: 0,
			ledgeGrabs: 0,
			other: -1,
			lastHitBy: -1,
			lastHitT: -9999,
			kos: 0,
			falls: 0,
			dealt: 0,
			place: 0,
			walk: 0,
			flash: 0,
			crouch: false,
			lie: false,
			prev: { ...NO_KIN },
			buf: null,
			ate: false,
			runT: 0,
			jumpT: 0,
			techT: 0,
			techCd: 0,
			sstun: 0,
			airDash: false,
			upUsed: false,
			dashCd: 0,
			tapDir: 0,
			tapT: 99,
			dashGo: 0,
			dashBtn: false
		});
	}
	return { stage, f, phase: 'intro', phaseT: 0, frame: 0, events: [], winner: -1, ledges: [-1, -1], ...(o.practice ? { practice: true } : {}) };
}

export const alive = (f: KFighter) => f.state !== 'out';
export const inPlay = (f: KFighter) => f.state !== 'out' && f.state !== 'dead';

function set(f: KFighter, s: KState) {
	f.state = s;
	f.t = 0;
	if (s !== 'attack') {
		f.move = null;
		f.charge = 0;
	}
	f.lie = false;
}
function startMove(f: KFighter, id: string) {
	f.state = 'attack';
	f.t = 0;
	f.move = id;
	f.charge = 0;
	f.hitIds = [];
	f.lie = false;
}
function leaveGround(f: KFighter) {
	f.grounded = false;
	f.plat = -1;
}
function landReset(f: KFighter) {
	f.jumps = 2;
	f.helpless = false;
	f.airDodged = false;
	f.sideUsed = false;
	f.airDash = false;
	f.upUsed = false;
	f.ledgeGrabs = 0;
}
/** the ground under a fighter's feet: [x0, x1] of what they stand on */
function floorOf(st: KnockState, f: KFighter): [number, number] {
	if (f.plat >= 0) {
		const p = st.stage.plats[f.plat];
		return [p.x0, p.x1];
	}
	return [st.stage.main.x0, st.stage.main.x1];
}
function freeLedge(st: KnockState, f: KFighter) {
	for (let k = 0; k < 2; k++) if (st.ledges[k] === f.i) st.ledges[k] = -1;
}

function launch(st: KnockState, by: KFighter | null, to: KFighter, dmg: number, base: number, grow: number, angle: number, dir: 1 | -1, heavy: boolean, x: number, y: number) {
	// let go of anyone they hold, come off the ledge
	if (to.state === 'hold' && to.other >= 0) {
		const v = st.f[to.other];
		if (v.state === 'held') {
			set(v, 'air');
			leaveGround(v);
		}
	}
	freeLedge(st, to);
	to.percent = Math.min(999, to.percent + dmg);
	const speed = launchSpeed(base, grow, to.percent);
	const a = (angle * Math.PI) / 180;
	to.vx = Math.cos(a) * speed * dir;
	to.vy = -Math.sin(a) * speed;
	// steering the launch: the direction held when the hit lands bends it up to 10 degrees
	const h = to.prev;
	const ix = (h.right ? 1 : 0) - (h.left ? 1 : 0);
	const iy = (h.down ? 1 : 0) - (h.up ? 1 : 0);
	if ((ix || iy) && speed > 4) {
		const r = ((to.vx * iy - to.vy * ix) / (speed * Math.hypot(ix, iy))) * 0.175;
		const c = Math.cos(r);
		const sn = Math.sin(r);
		[to.vx, to.vy] = [to.vx * c - to.vy * sn, to.vx * sn + to.vy * c];
	}
	// on the ground a downward hit bounces up; a weak hit only shoves you along the floor
	if (to.grounded && to.vy > 0) to.vy = -to.vy * 0.8;
	if (speed > 2.4 || !to.grounded) leaveGround(to);
	else to.vy = 0;
	set(to, 'hurt');
	to.stunT = Math.round(6 + speed * 3.2);
	const kill = speed >= KILL_SPEED;
	const lag = hitLag(dmg) + (kill ? 8 : 0);
	to.lag = lag;
	to.techT = 0;
	to.techCd = 0;
	to.sstun = 0;
	to.airDash = false;
	to.upUsed = false;
	to.flash = 6;
	to.helpless = false;
	to.other = -1;
	if (by) {
		by.lag = lag;
		by.dealt += dmg;
		to.lastHitBy = by.i;
		to.lastHitT = st.frame;
	}
	st.events.push({ t: 'hit', by: by ? by.i : -1, to: to.i, dmg, heavy, x, y, speed, ...(kill ? { kill } : {}) });
}

const pressed = (f: KFighter, i: KIn, k: keyof KIn) => i[k] && !f.prev[k];
/** a fresh press, or one buffered a few frames ago */
function want(f: KFighter, i: KIn, k: 'a' | 'b' | 's' | 'up') {
	if (pressed(f, i, k)) return true;
	if (f.buf && f.buf.k === k) return true;
	return false;
}
function used(f: KFighter, k: 'a' | 'b' | 's' | 'up') {
	f.ate = true;
	if (f.buf && f.buf.k === k) f.buf = null;
}

/** start a dash if one was asked for this step: along the ground, or (once per jump) any way through the air */
function tryBurst(st: KnockState, f: KFighter, i: KIn): boolean {
	if (!f.dashGo && !f.dashBtn) return false;
	if (f.dashCd > 0) return false;
	const side = i.left !== i.right;
	let dx = f.dashGo || (side ? (i.right ? 1 : -1) : 0);
	let dy = 0;
	if (!f.grounded) {
		if (f.airDash || f.helpless) return false;
		dy = i.up ? -1 : i.down ? 1 : 0;
		if (!dx && !dy) dx = f.facing;
		f.airDash = true;
	} else if (!dx) dx = f.facing;
	const len = Math.hypot(dx, dy) || 1;
	f.vx = (dx / len) * BURST;
	f.vy = f.grounded ? 0 : (dy / len) * BURST * 0.82;
	if (dx) f.facing = dx > 0 ? 1 : -1;
	const air = !f.grounded;
	set(f, 'burst');
	f.dashCd = BURST_F + 16;
	f.jumpT = 0;
	st.events.push({ t: 'dash', who: f.i, air });
	return true;
}

/** start an attack from the ground by button + direction; true when something started */
function groundAttack(f: KFighter, i: KIn): boolean {
	const side = i.left !== i.right;
	const face = () => {
		if (side) f.facing = i.right ? 1 : -1;
	};
	if (want(f, i, 's')) {
		used(f, 's');
		face();
		startMove(f, i.up ? 'uspec' : i.down ? 'dspec' : side ? 'sspec' : 'nspec');
		if (f.move === 'sspec') f.sideUsed = true;
		if (f.move === 'uspec') {
			f.upUsed = true;
			f.jumps = 0;
		}
		return true;
	}
	if (want(f, i, 'b')) {
		used(f, 'b');
		face();
		startMove(f, i.up ? 'usmash' : i.down ? 'dsmash' : 'fsmash');
		return true;
	}
	if (want(f, i, 'a')) {
		used(f, 'a');
		face();
		const running = f.state === 'run' && f.runT >= DASH_F && side && (i.right ? 1 : -1) === Math.sign(f.vx);
		face();
		startMove(f, i.up ? 'utilt' : i.down ? 'dtilt' : running ? 'dash' : side ? 'ftilt' : 'jab');
		return true;
	}
	return false;
}
function airAttack(f: KFighter, i: KIn): boolean {
	const side = i.left !== i.right;
	if (want(f, i, 's')) {
		used(f, 's');
		if (i.up) {
			if (f.upUsed) return false;
			if (side) f.facing = i.right ? 1 : -1;
			startMove(f, 'uspec');
			f.upUsed = true;
			return true;
		}
		if (i.down) {
			startMove(f, 'dspec');
			return true;
		}
		if (side) {
			if (f.sideUsed) return false;
			f.facing = i.right ? 1 : -1;
			f.sideUsed = true;
			startMove(f, 'sspec');
			return true;
		}
		startMove(f, 'nspec');
		return true;
	}
	const k = want(f, i, 'a') ? 'a' : want(f, i, 'b') ? 'b' : null;
	if (k) {
		used(f, k);
		const fwd = side && (i.right ? 1 : -1) === f.facing;
		// down + attack = the dive kick, down + smash = the spike
		startMove(f, i.up ? 'uair' : i.down ? (k === 'a' ? 'dive' : 'dair') : side ? (fwd ? 'fair' : 'bair') : 'nair');
		return true;
	}
	return false;
}

function control(st: KnockState, f: KFighter, i: KIn) {
	const side = i.left !== i.right;
	const dir: 1 | -1 = i.right ? 1 : -1;
	f.crouch = false;
	switch (f.state) {
		case 'idle':
		case 'run': {
			if (i.g && f.shield > 4) {
				if (want(f, i, 'a')) {
					used(f, 'a');
					startMove(f, 'grab');
					return;
				}
				set(f, 'shield');
				return;
			}
			if (groundAttack(f, i)) return;
			if (want(f, i, 'up')) {
				used(f, 'up');
				set(f, 'squat');
				return;
			}
			if (tryBurst(st, f, i)) return;
			if (pressed(f, i, 't')) {
				set(f, 'taunt');
				st.events.push({ t: 'taunt', who: f.i });
				return;
			}
			if (pressed(f, i, 'down') && f.plat >= 0) {
				f.drop = 14;
				leaveGround(f);
				f.jumps = 1;
				set(f, 'air');
				f.vy = 2;
				return;
			}
			if (side && !i.down) {
				// a fresh start or a turn = a burst of speed, then it settles to the run
				if (f.state !== 'run' || f.facing !== dir) {
					f.runT = 0;
					f.vx = dir * Math.max(DASH * 0.8, Math.abs(f.vx) * 0.5);
				}
				f.facing = dir;
				f.runT++;
				const top = f.runT < DASH_F ? DASH : RUN;
				const sp = Math.abs(f.vx);
				f.vx = dir * (sp + RUN_ACC > top ? Math.max(top, sp - 0.25) : sp + RUN_ACC);
				if (f.state !== 'run') f.state = 'run';
				f.walk += Math.abs(f.vx) * 0.045;
			} else {
				f.crouch = i.down;
				f.runT = 0;
				f.vx *= 0.66;
				if (Math.abs(f.vx) < 0.1) f.vx = 0;
				if (f.state !== 'idle') f.state = 'idle';
			}
			return;
		}
		case 'squat': {
			f.vx *= 0.8;
			// an attack in the jump's first frames = the UP version (so jump + attack does an up attack)
			if (want(f, i, 's')) {
				used(f, 's');
				startMove(f, 'uspec');
				f.upUsed = true;
				f.jumps = 0;
				return;
			}
			if (want(f, i, 'b')) {
				used(f, 'b');
				startMove(f, 'usmash');
				return;
			}
			if (want(f, i, 'a')) {
				used(f, 'a');
				startMove(f, 'utilt');
				return;
			}
			if (f.t >= SQUAT) {
				f.vy = i.up ? JUMP : HOP;
				f.jumpT = i.up ? JUMP_CUT_F : 0;
				if (side) f.vx = dir * Math.max(Math.abs(f.vx), RUN * 0.7);
				else f.vx *= 0.6;
				leaveGround(f);
				f.jumps = 1;
				set(f, 'air');
				st.events.push({ t: 'jump', who: f.i, second: false });
			}
			return;
		}
		case 'air': {
			if (side) {
				f.vx += dir * AIR_ACC;
				if (Math.abs(f.vx) > AIR && Math.sign(f.vx) === dir) f.vx = dir * Math.max(AIR, Math.abs(f.vx) - AIR_ACC * 1.5);
			} else f.vx *= 0.985;
			if (pressed(f, i, 'down') && f.vy > -1) f.vy = FAST_FALL;
			if (f.helpless) return;
			if (airAttack(f, i)) return;
			if (tryBurst(st, f, i)) return;
			if (pressed(f, i, 'g') && !f.airDodged) {
				f.airDodged = true;
				set(f, 'airdodge');
				const dx = side ? dir : 0;
				const dy = i.up ? -1 : i.down ? 1 : 0;
				const n = Math.hypot(dx, dy) || 1;
				f.vx = (dx / n) * 6;
				f.vy = (dy / n) * 6;
				st.events.push({ t: 'dodge', who: f.i });
				return;
			}
			if (want(f, i, 'up') && f.jumps > 0) {
				used(f, 'up');
				f.jumps--;
				f.vy = JUMP2;
				if (side) {
					f.facing = dir;
					f.vx = dir * Math.max(AIR * 0.8, Math.abs(f.vx) * 0.6);
				}
				st.events.push({ t: 'jump', who: f.i, second: true });
			}
			return;
		}
		case 'attack': {
			const m = KMOVES[f.move!];
			// hold the smash button to charge it
			if (m.charge && f.t === 3 && i.b && f.charge < 60) {
				f.charge++;
				f.t--;
			}
			// the next punch of a string: attack again once this one has swung
			if (m.next && f.t >= m.start + m.active && want(f, i, 'a')) {
				used(f, 'a');
				if (side) f.facing = dir;
				startMove(f, m.next);
				return;
			}
			if (f.grounded) f.vx *= m.slide && f.t >= m.start ? 0.93 : 0.8;
			else if (side && f.move !== 'sspec' && f.move !== 'dspec' && f.move !== 'dive') {
				f.vx += dir * AIR_ACC * 0.7;
				if (Math.abs(f.vx) > AIR) f.vx = Math.sign(f.vx) * AIR;
			}
			if (f.t === m.start) {
				if (m.vx) f.vx = m.vx * f.facing;
				if (m.vy) {
					f.vy = m.vy;
					if (m.vy < 0) leaveGround(f);
				}
			}
			if (m.holdV && !f.grounded && f.t > m.start && f.t < m.start + m.active && f.hitIds.length === 0) {
				f.vx = (m.vx ?? 0) * f.facing;
				f.vy = m.vy ?? f.vy;
			}
			if (f.move === 'sspec' && f.t > m.start && f.t < m.start + m.active) f.vy = Math.min(f.vy, 0.6);
			if (f.t >= m.start + m.active + m.recover) {
				if (f.hitIds.length === 0 && !m.grab) st.events.push({ t: 'whiff', who: f.i, heavy: !!m.heavy });
				if (m.helpless && !f.grounded) f.helpless = true;
				set(f, f.grounded ? 'idle' : 'air');
			}
			return;
		}
		case 'hurt': {
			// a little steering while flying
			if (side) f.vx += dir * 0.06;
			if (f.grounded) f.vx *= 0.86;
			if (f.stunT > 0) f.stunT--;
			else if (!f.grounded) set(f, 'air');
			else set(f, 'idle');
			return;
		}
		case 'lag': {
			f.vx *= 0.8;
			if (f.t >= f.stunT) {
				f.stunT = 0;
				set(f, f.grounded ? 'idle' : 'air');
			}
			return;
		}
		case 'shield': {
			f.vx *= 0.75;
			f.shield -= 0.14;
			if (f.shield <= 0) {
				f.shield = 0;
				set(f, 'stun');
				f.vy = -8;
				leaveGround(f);
				st.events.push({ t: 'break', who: f.i });
				return;
			}
			// a hit on the shield holds you in it for a moment
			if (f.sstun > 0) {
				f.sstun--;
				return;
			}
			if (want(f, i, 'a')) {
				used(f, 'a');
				startMove(f, 'grab');
				return;
			}
			if (pressed(f, i, 'left') || pressed(f, i, 'right')) {
				set(f, 'roll');
				f.vx = (pressed(f, i, 'right') ? 1 : -1) * 6;
				st.events.push({ t: 'dodge', who: f.i });
				return;
			}
			if (pressed(f, i, 'down')) {
				set(f, 'spot');
				st.events.push({ t: 'dodge', who: f.i });
				return;
			}
			if (pressed(f, i, 'up')) {
				set(f, 'squat');
				return;
			}
			if (!i.g && f.t > 4) {
				set(f, 'lag');
				f.stunT = 7;
			}
			return;
		}
		case 'stun': {
			f.vx *= 0.9;
			if (f.t >= 170 && f.grounded) {
				f.shield = SHIELD_MAX * 0.6;
				set(f, 'idle');
			}
			return;
		}
		case 'roll': {
			if (f.t > 14) f.vx *= 0.6;
			if (f.t >= 24) set(f, 'idle');
			return;
		}
		case 'spot': {
			f.vx = 0;
			if (f.t >= 20) set(f, 'idle');
			return;
		}
		case 'burst': {
			// a few frames in you can act out of it: the running attack, a jump that keeps the speed, any air attack
			if (f.t >= 3) {
				if (f.grounded) {
					if (want(f, i, 'a') && !i.up && !i.down) {
						used(f, 'a');
						startMove(f, 'dash');
						return;
					}
					if (groundAttack(f, i)) return;
					if (want(f, i, 'up')) {
						used(f, 'up');
						set(f, 'squat');
						return;
					}
				} else {
					if (airAttack(f, i)) return;
					if (want(f, i, 'up')) {
						f.vx *= 0.75;
						set(f, 'air');
						return;
					}
				}
			}
			if (f.t >= BURST_F) {
				if (f.grounded) {
					const d = Math.sign(f.vx) || f.facing;
					f.vx = d * RUN;
					f.runT = DASH_F;
					f.state = i.left !== i.right ? 'run' : 'idle';
					f.t = 0;
				} else {
					f.vx *= 0.5;
					f.vy *= 0.35;
					set(f, 'air');
				}
			}
			return;
		}
		case 'airdodge': {
			f.vx *= 0.9;
			f.vy *= 0.9;
			if (f.t >= 24) set(f, f.grounded ? 'idle' : 'air');
			return;
		}
		case 'ledge': {
			f.vx = 0;
			f.vy = 0;
			const k = st.ledges[0] === f.i ? 0 : 1;
			const lx = k === 0 ? st.stage.main.x0 : st.stage.main.x1;
			f.x = lx - f.facing * 12;
			f.y = BODY_H - 2;
			const inward = (f.facing === 1 && i.right) || (f.facing === -1 && i.left);
			const outward = (f.facing === 1 && i.left) || (f.facing === -1 && i.right);
			if (f.t < 8) return;
			if (pressed(f, i, 'a') || pressed(f, i, 'b')) {
				freeLedge(st, f);
				f.x = lx + f.facing * 16;
				f.y = 0;
				f.grounded = true;
				f.plat = -1;
				landReset(f);
				f.inv = Math.max(f.inv, 14);
				startMove(f, 'getup');
			} else if (pressed(f, i, 'up')) {
				freeLedge(st, f);
				f.ledgeCd = 30;
				f.vy = JUMP;
				f.vx = f.facing * 2.4;
				f.jumps = 1;
				f.helpless = false;
				set(f, 'air');
				st.events.push({ t: 'jump', who: f.i, second: false });
			} else if (inward) {
				freeLedge(st, f);
				set(f, 'climb');
			} else if (pressed(f, i, 'down') || outward || f.t >= LEDGE_MAX) {
				freeLedge(st, f);
				f.ledgeCd = 40;
				f.jumps = Math.max(f.jumps, 1);
				f.helpless = false;
				set(f, 'air');
				f.vy = 1;
			}
			return;
		}
		case 'climb': {
			// up over the edge: out of reach while climbing
			const lx = f.facing === 1 ? st.stage.main.x0 : st.stage.main.x1;
			const k = Math.min(1, f.t / 18);
			f.x = lx - f.facing * 12 + f.facing * 30 * k;
			f.y = (BODY_H - 2) * (1 - k);
			f.vx = f.vy = 0;
			if (f.t >= 18) {
				f.y = 0;
				f.grounded = true;
				f.plat = -1;
				landReset(f);
				set(f, 'idle');
			}
			return;
		}
		case 'hold': {
			f.vx = 0;
			const v = st.f[f.other];
			if (!v || v.state !== 'held') {
				set(f, 'idle');
				return;
			}
			v.x = f.x + f.facing * 24;
			v.y = f.y;
			v.vx = v.vy = 0;
			v.facing = f.facing === 1 ? -1 : 1;
			let th: keyof typeof THROWS | null = null;
			if (f.t >= 10) {
				if (i.up) th = 'u';
				else if (i.down) th = 'd';
				else if (side) th = dir === f.facing ? 'f' : 'b';
			}
			if (f.t >= 42) th = 'f';
			if (th) {
				const T = THROWS[th];
				const d: 1 | -1 = f.facing;
				v.grounded = false;
				v.other = -1;
				launch(st, f, v, T.dmg, T.base, T.grow, T.angle, d, false, v.x, v.y - 40);
				st.events.push({ t: 'throw', by: f.i, to: v.i });
				f.other = -1;
				set(f, 'lag');
				f.stunT = 16;
			}
			return;
		}
		case 'held':
			f.vx = f.vy = 0;
			return;
		case 'taunt':
			f.vx *= 0.7;
			if (f.t >= 44) set(f, 'idle');
			return;
		case 'halo': {
			f.vx = f.vy = 0;
			f.inv = 2;
			const any = i.left || i.right || i.up || i.down || i.a || i.b || i.s || i.g;
			if ((f.t > 20 && any) || f.t >= HALO_F) {
				set(f, 'air');
				f.jumps = 1;
				f.inv = 100;
			}
			return;
		}
	}
}

function physics(st: KnockState, f: KFighter, i: KIn) {
	const S = st.stage;
	if (f.state === 'ledge' || f.state === 'climb' || f.state === 'held' || f.state === 'halo' || f.state === 'dead' || f.state === 'out') return;
	const groundedBefore = f.grounded;
	if (!f.grounded) {
		if (f.state !== 'airdodge' && f.state !== 'burst') {
			const cap = f.vy > FALL ? Math.max(FALL, f.vy) : FALL;
			f.vy = Math.min(cap, f.vy + (f.state === 'hurt' ? HURT_GRAV : GRAV));
		}
		if (f.state === 'hurt') f.vx *= 0.985;
	} else f.vy = 0;
	const py = f.y;
	f.x += f.vx;
	f.y += f.vy;

	if (f.grounded) {
		const [x0, x1] = floorOf(st, f);
		const stuck = f.state !== 'idle' && f.state !== 'run' && f.state !== 'hurt' && f.state !== 'burst';
		if (f.x < x0 || f.x > x1) {
			if (stuck) {
				f.x = Math.max(x0, Math.min(x1, f.x));
				f.vx = 0;
			} else {
				// walked off the edge
				leaveGround(f);
				f.jumps = Math.min(f.jumps, 1);
				if (f.state !== 'hurt') set(f, 'air');
			}
		}
		return;
	}
	// landing: the main platform's top, then the thin ones
	if (f.vy >= 0) {
		let landY: number | null = null;
		let plat = -1;
		if (f.x >= S.main.x0 && f.x <= S.main.x1 && py <= 0.01 && f.y >= 0) landY = 0;
		if (landY === null && f.drop <= 0 && !(i.down && f.state === 'air')) {
			for (let k = 0; k < S.plats.length; k++) {
				const p = S.plats[k];
				if (f.x >= p.x0 && f.x <= p.x1 && py <= p.y + 0.01 && f.y >= p.y) {
					landY = p.y;
					plat = k;
					break;
				}
			}
		}
		if (landY !== null) {
			const hard = f.vy > 8;
			f.y = landY;
			f.grounded = true;
			f.plat = plat;
			f.vy = 0;
			const wasHelpless = f.helpless;
			landReset(f);
			if (!groundedBefore) st.events.push({ t: 'land', who: f.i, hard });
			if (f.state === 'hurt') {
				if (f.stunT > 8 && f.techT > 0) {
					// shield pressed just before the floor: land on your feet (hold a direction to roll away)
					f.techT = 0;
					f.vy = 0;
					f.inv = Math.max(f.inv, 16);
					if (i.left !== i.right) {
						set(f, 'roll');
						f.vx = (i.right ? 1 : -1) * 6;
					} else {
						f.vx *= 0.3;
						set(f, 'lag');
						f.stunT = 8;
					}
					st.events.push({ t: 'tech', who: f.i });
				} else if (f.stunT > 8) {
					// knocked flat for a moment
					f.vx *= 0.5;
					const n = Math.min(26, 10 + f.stunT / 2);
					set(f, 'lag');
					f.stunT = n;
					f.lie = true;
				} else set(f, 'idle');
			} else if (f.state === 'attack') {
				const m = KMOVES[f.move!];
				const n = m.landLag ?? 0;
				if (n) {
					set(f, 'lag');
					f.stunT = n;
				}
			} else if (f.state === 'burst') {
				set(f, 'idle');
			} else if (f.state === 'air' || f.state === 'airdodge') {
				const was = f.state;
				// landing spent (after the rising special) or out of an air dodge costs a moment
				const spent = was === 'airdodge' || wasHelpless;
				set(f, spent ? 'lag' : 'idle');
				if (spent) f.stunT = was === 'airdodge' ? 8 : 10;
			}
			return;
		}
	}
	// the main platform is solid from the sides and from below
	if (f.y > 0.01 && f.y - BODY_H < S.main.depth && f.x > S.main.x0 - BODY_W / 2 && f.x < S.main.x1 + BODY_W / 2) {
		const left = f.x - (S.main.x0 - BODY_W / 2);
		const right = S.main.x1 + BODY_W / 2 - f.x;
		const up = f.y - BODY_H < S.main.depth && py - BODY_H >= S.main.depth - 0.01;
		if (up) {
			f.y = S.main.depth + BODY_H;
			if (f.vy < 0) f.vy = 0;
		} else if (left < right) {
			f.x = S.main.x0 - BODY_W / 2;
			if (f.vx > 0) f.vx = f.state === 'hurt' ? -f.vx * 0.6 : 0;
		} else {
			f.x = S.main.x1 + BODY_W / 2;
			if (f.vx < 0) f.vx = f.state === 'hurt' ? -f.vx * 0.6 : 0;
		}
	}
	// grab the ledge: falling, hands by the corner, not holding ▼
	if ((f.state === 'air' || f.state === 'burst' || (f.state === 'hurt' && f.stunT <= 0)) && f.vy >= 0 && f.ledgeCd <= 0 && !i.down) {
		for (let k = 0; k < 2; k++) {
			const lx = k === 0 ? S.main.x0 : S.main.x1;
			const out = k === 0 ? f.x <= lx : f.x >= lx;
			if (!out || st.ledges[k] !== -1) continue;
			if (Math.abs(f.x - lx) < 30 && f.y > 30 && f.y < 104) {
				st.ledges[k] = f.i;
				f.facing = k === 0 ? 1 : -1;
				set(f, 'ledge');
				f.helpless = false;
				f.jumps = Math.max(f.jumps, 1);
				f.airDodged = false;
				f.sideUsed = false;
				f.airDash = false;
				f.upUsed = false;
				// only the first grab since standing makes you safe (no hiding on the ledge)
				if (f.ledgeGrabs === 0) f.inv = Math.max(f.inv, 34);
				f.ledgeGrabs++;
				f.vx = f.vy = 0;
				st.events.push({ t: 'ledge', who: f.i });
				break;
			}
		}
	}
}

/** a fighter's body box [x0, y0, x1, y1] (y0 = top) */
function body(f: KFighter): [number, number, number, number] {
	const h = f.lie ? 26 : f.crouch ? BODY_H * 0.68 : BODY_H;
	const w = f.lie ? BODY_H * 0.8 : BODY_W;
	return [f.x - w / 2, f.y - h, f.x + w / 2, f.y];
}
/** the live hit box of an attack, or null */
export function hitBox(f: KFighter): [number, number, number, number] | null {
	if (f.state !== 'attack' || !f.move) return null;
	const m = KMOVES[f.move];
	if (f.t < m.start || f.t >= m.start + m.active) return null;
	const d = (m.back ? -1 : 1) * f.facing;
	const [ox, oy, w, h] = m.box;
	const cx = f.x + (m.both ? 0 : ox * d);
	const cy = f.y - oy;
	return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
}
const canBeHit = (f: KFighter) => {
	if (f.inv > 0) return false;
	switch (f.state) {
		case 'dead':
		case 'out':
		case 'halo':
		case 'held':
		case 'climb':
			return false;
		case 'roll':
			return !(f.t >= 4 && f.t <= 16);
		case 'spot':
			return !(f.t >= 3 && f.t <= 15);
		case 'airdodge':
			return !(f.t >= 3 && f.t <= 20);
	}
	return true;
};

function hits(st: KnockState) {
	for (const a of st.f) {
		const hb = hitBox(a);
		if (!hb) continue;
		const m = KMOVES[a.move!];
		for (const v of st.f) {
			if (v === a || a.hitIds.includes(v.i) || !canBeHit(v)) continue;
			const b = body(v);
			if (hb[0] > b[2] || hb[2] < b[0] || hb[1] > b[3] || hb[3] < b[1]) continue;
			a.hitIds.push(v.i);
			const x = Math.max(hb[0], Math.min(hb[2], v.x));
			const y = Math.max(hb[1], Math.min(hb[3], v.y - BODY_H * 0.55));
			if (m.grab) {
				if (v.state === 'hold' || v.state === 'ledge') continue;
				// a grab goes straight through a shield
				freeLedge(st, v);
				set(v, 'held');
				v.other = a.i;
				v.grounded = a.grounded;
				set(a, 'hold');
				a.other = v.i;
				st.events.push({ t: 'grab', by: a.i, to: v.i });
				break;
			}
			const mult = 1 + (a.charge / 60) * 0.4;
			const dmg = Math.round(m.dmg * mult * 10) / 10;
			if (v.state === 'shield' && v.t <= PARRY_F && v.sstun <= 0) {
				// a perfect shield: raised just in time. Nothing lost, and the attacker stands frozen: your turn
				a.lag = PARRY_LAG;
				a.vx = 0;
				v.inv = Math.max(v.inv, 8);
				v.flash = 5;
				st.events.push({ t: 'parry', by: a.i, to: v.i, x, y });
				continue;
			}
			if (v.state === 'shield') {
				v.shield -= dmg * 1.1;
				v.vx = a.facing * (1.4 + dmg * 0.12);
				a.vx = -a.facing * 1.6;
				a.lag = Math.max(2, hitLag(dmg) - 2);
				v.sstun = Math.round(2 + dmg * 0.45);
				st.events.push({ t: 'shield', by: a.i, to: v.i, x, y });
				if (v.shield <= 0) {
					v.shield = 0;
					set(v, 'stun');
					v.vy = -8;
					leaveGround(v);
					st.events.push({ t: 'break', who: v.i });
				}
				continue;
			}
			// the armoured rage punch shrugs off light hits
			if (v.state === 'attack' && v.move && KMOVES[v.move].armor && v.t < KMOVES[v.move].start + KMOVES[v.move].active && !m.heavy) {
				v.percent = Math.min(999, v.percent + dmg);
				v.flash = 4;
				a.dealt += dmg;
				v.lastHitBy = a.i;
				v.lastHitT = st.frame;
				st.events.push({ t: 'hit', by: a.i, to: v.i, dmg, heavy: false, x, y, speed: 0 });
				continue;
			}
			// which way they fly: away from the attacker (both-sided moves) or the way the attacker faces
			let dir: 1 | -1 = (m.back ? -1 : 1) * a.facing === 1 ? 1 : -1;
			if (m.both) dir = v.x >= a.x ? 1 : -1;
			launch(st, a, v, dmg, m.base * (m.charge ? mult : 1), m.grow, m.angle, dir, !!m.heavy, x, y);
			if (m.bounce && !a.grounded) {
				a.vy = -m.bounce;
				a.vx = -a.facing * 1.5;
				a.t = Math.max(a.t, m.start + m.active);
			}
		}
	}
}

function spawnX(st: KnockState, i: number) {
	return [-90, 90, -30, 30][i] ?? 0;
}

function blast(st: KnockState) {
	const B = st.stage.blast;
	for (const f of st.f) {
		if (f.state === 'dead') {
			if (f.t >= DEAD_F) {
				if (f.stocks > 0) {
					set(f, 'halo');
					f.x = spawnX(st, f.i);
					f.y = -270;
					f.vx = f.vy = 0;
					f.percent = 0;
					f.grounded = false;
					f.plat = -1;
					f.facing = f.x < 0 ? 1 : -1;
					f.shield = SHIELD_MAX;
					landReset(f);
					st.events.push({ t: 'respawn', who: f.i });
				} else {
					set(f, 'out');
				}
			}
			continue;
		}
		if (f.state === 'out' || f.state === 'halo') continue;
		const side = f.x < B.l ? 'l' : f.x > B.r ? 'r' : f.y < B.t ? 't' : f.y > B.b ? 'b' : null;
		// off the top only counts while flying from a hit
		if (!side || (side === 't' && f.state !== 'hurt')) continue;
		if (f.state === 'hold' && f.other >= 0 && st.f[f.other].state === 'held') {
			set(st.f[f.other], 'air');
			leaveGround(st.f[f.other]);
		}
		freeLedge(st, f);
		if (!st.practice) f.stocks--;
		f.falls++;
		const by = st.frame - f.lastHitT < 360 ? f.lastHitBy : -1;
		if (by >= 0 && by !== f.i) st.f[by].kos++;
		const left = st.f.filter((o) => o !== f && o.stocks > 0).length;
		if (f.stocks <= 0) f.place = left + 1;
		st.events.push({ t: 'ko', who: f.i, by, x: f.x, y: f.y, side, last: f.stocks <= 0 });
		set(f, 'dead');
		f.vx = f.vy = 0;
		f.stunT = 0;
		f.other = -1;
		f.lastHitBy = -1;
	}
}

/** one step of the match. `ins[i]` = fighter i's buttons */
export function knockStep(st: KnockState, ins: KIn[]) {
	st.events = [];
	st.frame++;
	st.phaseT++;
	if (st.phase === 'over') return;
	if (st.phase === 'intro') {
		if (st.phaseT === 1 || st.phaseT === 41 || st.phaseT === 81) st.events.push({ t: 'count', n: 3 - Math.floor(st.phaseT / 40) });
		if (st.phaseT >= INTRO_F - 30) {
			st.phase = 'fight';
			st.phaseT = 0;
			st.events.push({ t: 'go' });
		}
		return;
	}
	const frozen = st.phase === 'end';
	for (const f of st.f) {
		const i = frozen ? NO_KIN : (ins[f.i] ?? NO_KIN);
		if (f.flash > 0) f.flash--;
		if (f.lag > 0) {
			f.lag--;
			// a press during the freeze is not lost
			for (const k of ['a', 'b', 's', 'up'] as const) if (pressed(f, i, k)) f.buf = { k, t: 8 };
			f.prev = { ...i };
			continue;
		}
		if (f.inv > 0) f.inv--;
		if (f.drop > 0) f.drop--;
		if (f.ledgeCd > 0) f.ledgeCd--;
		if (f.state !== 'shield' && f.state !== 'stun' && f.shield < SHIELD_MAX) f.shield = Math.min(SHIELD_MAX, f.shield + 0.07);
		f.t++;
		f.ate = false;
		// a tap of jump = a short hop: letting go early in the rise cuts it
		if (f.jumpT > 0) {
			f.jumpT--;
			if (f.grounded || f.state === 'hurt' || f.vy >= 0) f.jumpT = 0;
			else if (!i.up) {
				f.vy *= 0.6;
				f.jumpT = 0;
			}
		}
		// a dash: its button, or two quick taps of the same direction
		if (f.dashCd > 0) f.dashCd--;
		f.dashGo = 0;
		f.dashBtn = pressed(f, i, 'd');
		if (f.tapT < 99) f.tapT++;
		for (const d of [-1, 1] as const) {
			if (!pressed(f, i, d < 0 ? 'left' : 'right')) continue;
			if (f.tapDir === d && f.tapT <= TAP_F) {
				f.dashGo = d;
				f.tapT = 99;
			} else {
				f.tapDir = d;
				f.tapT = 0;
			}
		}
		// the tech window: shield pressed while flying from a hit (no mashing: a miss must wait)
		if (f.techT > 0) f.techT--;
		if (f.techCd > 0) f.techCd--;
		if (f.state === 'hurt' && pressed(f, i, 'g') && f.techCd <= 0) {
			f.techT = TECH_F;
			f.techCd = 40;
		}
		control(st, f, i);
		physics(st, f, i);
		// remember a press that could not be used yet
		for (const k of ['a', 'b', 's', 'up'] as const) if (!f.ate && pressed(f, i, k) && (f.state === 'attack' || f.state === 'lag' || f.state === 'squat' || f.state === 'burst')) f.buf = { k, t: 7 };
		if (f.buf && --f.buf.t <= 0) f.buf = null;
		f.prev = { ...i };
	}
	hits(st);
	blast(st);
	if (st.phase === 'fight') {
		const left = st.f.filter((f) => f.stocks > 0);
		if (left.length <= 1 || st.frame >= MATCH_MAX_F) {
			// time ran out: most lives, then lowest percent
			const best = [...st.f].filter((f) => f.stocks > 0).sort((a, b) => b.stocks - a.stocks || a.percent - b.percent);
			st.winner = best[0]?.i ?? st.f.find((f) => f.place === 1)?.i ?? -1;
			let p = 1;
			for (const f of best) f.place = p++;
			st.phase = 'end';
			st.phaseT = 0;
		}
	} else if (st.phase === 'end' && st.phaseT >= END_F) {
		st.phase = 'over';
		st.phaseT = 0;
		st.events.push({ t: 'over', winner: st.winner });
	}
}

/** the final table: best first */
export function standings(st: KnockState): KFighter[] {
	return [...st.f].sort((a, b) => (a.place || 99) - (b.place || 99));
}

// ---------- the bots ----------

/** 'dummy' = the bots stand still: combo practice, no lives lost, no pay, nothing recorded (the user, 2026-12-03) */
export type KnockDiff = 'dummy' | 'easy' | 'normal' | 'hard';
export const KNOCK_DIFFS: readonly KnockDiff[] = ['dummy', 'easy', 'normal', 'hard'];
interface BotSkill {
	/** frames between decisions to attack */
	react: number;
	aggro: number;
	shield: number;
	/** how often they go for the big hit when you are ripe */
	finish: number;
	/** chance per frame of botching the way back */
	fumble: number;
	/** how often they land on their feet after a hit */
	tech: number;
}
export const BOT_SKILL: Record<KnockDiff, BotSkill> = {
	dummy: { react: 999, aggro: 0, shield: 0, finish: 0, fumble: 0, tech: 0 },
	easy: { react: 30, aggro: 0.35, shield: 0.04, finish: 0.25, fumble: 0.02, tech: 0.1 },
	normal: { react: 15, aggro: 0.6, shield: 0.2, finish: 0.5, fumble: 0.004, tech: 0.45 },
	hard: { react: 7, aggro: 0.85, shield: 0.45, finish: 0.8, fumble: 0, tech: 0.85 }
};

export class KnockBot {
	skill: BotSkill;
	rnd: () => number;
	cool = 20;
	holdUp = 0;
	holdB = 0;
	shieldT = 0;
	wait = 0;
	last: KIn = { ...NO_KIN };
	still: boolean;
	constructor(diff: KnockDiff, rnd: () => number) {
		this.still = diff === 'dummy';
		this.skill = BOT_SKILL[diff] ?? BOT_SKILL.normal;
		this.rnd = rnd;
	}
	input(st: KnockState, me: number): KIn {
		if (this.still) return { ...NO_KIN };
		const o = this.think(st, me);
		// a button must come up before it counts as pressed again
		for (const k of ['a', 's', 'g', 'd'] as const) if (o[k] && this.last[k] && !(k === 'g' && this.shieldT > 0)) o[k] = false;
		if (o.b && this.last.b && this.holdB <= 0) o.b = false;
		if (o.up && this.last.up && this.holdUp <= 0) o.up = false;
		if (o.down && this.last.down && st.f[me].state !== 'idle') o.down = false;
		this.last = { ...o };
		return o;
	}
	private think(st: KnockState, me: number): KIn {
		const o: KIn = { ...NO_KIN };
		const f = st.f[me];
		const K = this.skill;
		const r = this.rnd;
		if (st.phase !== 'fight' || f.state === 'dead' || f.state === 'out' || f.state === 'held') return o;
		if (this.cool > 0) this.cool--;
		if (this.holdUp > 0) {
			this.holdUp--;
			o.up = true;
		}
		if (this.holdB > 0) {
			this.holdB--;
			o.b = true;
		}
		const S = st.stage.main;
		if (f.state === 'halo') {
			if (f.t > 30 + me * 9) o.down = true;
			return o;
		}
		if (f.state === 'ledge') {
			if (this.wait <= 0) this.wait = 12 + Math.floor(r() * 30);
			if (f.t >= this.wait) {
				const c = r();
				if (c < 0.45) o[f.facing === 1 ? 'right' : 'left'] = true;
				else if (c < 0.75) {
					o.up = true;
					this.holdUp = 5;
				} else o.a = true;
				this.wait = 0;
			}
			return o;
		}
		if (f.state === 'hold') {
			// throw toward the nearest edge
			if (f.t >= 12) o[f.x < 0 ? 'left' : 'right'] = true;
			return o;
		}
		// flying from a hit: steer back toward the middle
		if (f.state === 'hurt') {
			o[f.x < 0 ? 'right' : 'left'] = true;
			// about to hit the floor: land on their feet
			if (f.vy > 2 && f.stunT > 8 && f.techCd <= 0 && f.x > S.x0 && f.x < S.x1 && f.y < 0 && f.y + f.vy * 8 >= 0 && r() < K.tech) o.g = true;
			return o;
		}
		const off = f.x < S.x0 - 2 || f.x > S.x1 + 2;
		if (!f.grounded && (off || f.y > 2)) {
			// the way back
			if (r() < K.fumble) return o;
			if (f.x < S.x0 + 8) o.right = true;
			else if (f.x > S.x1 - 8) o.left = true;
			const far = Math.max(S.x0 - f.x, f.x - S.x1, 0);
			if (f.state === 'air' && !f.helpless && f.vy > 0) {
				if (f.y > -30 && f.jumps > 0) {
					o.up = true;
					this.holdUp = 4;
				} else if (f.jumps <= 0 && !f.airDash && f.dashCd <= 0 && far > 70 && f.y > -40 && f.y < 70) {
					// out of jumps and still short: the air dash toward the stage (upward when low)
					o.d = true;
					if (f.y > 10) o.up = true;
				} else if (f.jumps <= 0 && !f.upUsed && (f.y > 60 || (far > 150 && f.y > -10))) {
					o.up = true;
					o.s = true;
				} else if (far > 190 && !f.sideUsed && f.y < 40) {
					o.s = true;
				}
			}
			return o;
		}
		// who to go for: the closest fighter in play
		let tg: KFighter | null = null;
		let best = 1e9;
		for (const v of st.f) {
			if (v === f || !inPlay(v) || v.state === 'halo') continue;
			const d = Math.abs(v.x - f.x) + Math.abs(v.y - f.y) * 1.3 - Math.min(60, v.percent * 0.4);
			if (d < best) {
				best = d;
				tg = v;
			}
		}
		if (!tg) return o;
		const dx = tg.x - f.x;
		const dy = tg.y - f.y;
		const adx = Math.abs(dx);
		const toward: 'left' | 'right' = dx >= 0 ? 'right' : 'left';
		const away: 'left' | 'right' = dx >= 0 ? 'left' : 'right';
		const tgOff = tg.x < S.x0 - 6 || tg.x > S.x1 + 6 || tg.y > 6;

		// shield or roll when something is coming
		if (this.shieldT > 0) {
			this.shieldT--;
			o.g = true;
			if (this.shieldT === 6 && r() < 0.3) o[r() < 0.5 ? away : toward] = true;
			return o;
		}
		const threat = tg.state === 'attack' && tg.move !== 'grab' && adx < 80 && Math.abs(dy) < 60 && tg.t < KMOVES[tg.move!].start + 2;
		if (threat && f.grounded && (f.state === 'idle' || f.state === 'run') && r() < K.shield * 0.5) {
			this.shieldT = 14 + Math.floor(r() * 10);
			o.g = true;
			return o;
		}

		if (f.grounded) {
			// a jab that landed: keep punching
			if (f.state === 'attack' && f.move && KMOVES[f.move].next && f.hitIds.length > 0 && r() < 0.5 + K.aggro * 0.4) o.a = true;
			if (f.state !== 'idle' && f.state !== 'run') return o;
			const close = adx < 50 && Math.abs(dy) < 30;
			const above = adx < 44 && dy < -36 && dy > -130;
			if ((close || above) && this.cool <= 0 && r() < K.aggro) {
				this.cool = K.react + Math.floor(r() * K.react);
				if (above) {
					o.up = true;
					if (tg.percent > 70 && r() < K.finish) {
						o.b = true;
						this.holdB = 4 + Math.floor(r() * 10);
					} else o.a = true;
					return o;
				}
				const c = r();
				const ripe = tg.percent > 75 || tg.state === 'stun';
				if (tg.state === 'shield' || c < 0.14) {
					o[toward] = true;
					o.g = true;
					o.a = true;
				} else if (ripe && r() < K.finish) {
					o[toward] = true;
					if (tg.state === 'stun' && r() < 0.5) o.s = true;
					else {
						o.b = true;
						this.holdB = 4 + Math.floor(r() * (tg.state === 'stun' ? 40 : 12));
					}
				} else if (c < 0.45) {
					o[toward] = true;
					o.a = true;
				} else if (c < 0.62) {
					o.down = true;
					o.a = true;
				} else if (c < 0.72) {
					o.down = true;
					o.b = true;
					this.holdB = 3;
				} else {
					if (f.facing !== (dx >= 0 ? 1 : -1)) o[toward] = true;
					o.a = true;
				}
				return o;
			}
			// a dash strike from mid range now and then
			if (adx > 110 && adx < 210 && Math.abs(dy) < 24 && this.cool <= 0 && r() < K.aggro * 0.03 && !tgOff) {
				this.cool = K.react * 2;
				o[toward] = true;
				o.s = true;
				return o;
			}
			// close the gap with a dash now and then
			if (adx > 150 && adx < 320 && Math.abs(dy) < 30 && !tgOff && f.plat < 0 && f.dashCd <= 0 && r() < K.aggro * 0.04) {
				const nx = f.x + (dx > 0 ? 110 : -110);
				if (nx > S.x0 + 30 && nx < S.x1 - 30) {
					o[toward] = true;
					o.d = true;
					return o;
				}
			}
			// get to them, but never walk off the stage
			const [x0, x1] = f.plat >= 0 ? [st.stage.plats[f.plat].x0, st.stage.plats[f.plat].x1] : [S.x0, S.x1];
			if (tgOff && f.plat < 0) {
				// wait near the edge they are coming back to
				const edge = tg.x < 0 ? S.x0 + 46 : S.x1 - 46;
				if (Math.abs(f.x - edge) > 14) o[f.x < edge ? 'right' : 'left'] = true;
				return o;
			}
			if (dy > 40 && f.plat >= 0 && adx < 160) {
				o.down = true;
				return o;
			}
			if (adx > 34) {
				const nx = f.x + (dx > 0 ? 8 : -8);
				if (f.plat >= 0 || (nx > x0 + 10 && nx < x1 - 10)) o[toward] = true;
			}
			if (dy < -60 && adx < 150 && this.cool <= 0 && r() < 0.12) {
				o.up = true;
				this.holdUp = 6;
			}
			return o;
		}
		// in the air over the stage
		if (f.state !== 'air') return o;
		if (adx > 20 && f.x + (dx > 0 ? 30 : -30) > S.x0 && f.x + (dx > 0 ? 30 : -30) < S.x1) o[toward] = true;
		if (adx < 58 && Math.abs(dy) < 62 && this.cool <= 0 && r() < K.aggro) {
			this.cool = K.react + Math.floor(r() * K.react);
			o.left = o.right = false;
			if (dy < -28) o.up = true;
			else if (dy > 34 && f.x > S.x0 + 30 && f.x < S.x1 - 30) o.down = true;
			else if (adx > 18) o[toward] = true;
			o.a = true;
			// up + attack in the air must not also burn the second jump
			if (o.up) this.last.up = true;
			return o;
		}
		if (dy < -70 && adx < 90 && f.jumps > 0 && f.vy > 0 && r() < 0.2) {
			o.up = true;
			this.holdUp = 3;
		}
		return o;
	}
}

// ---------- settings + what the game saves ----------

export interface KnockSettings {
	/** fighters in the match, you included */
	fighters: number;
	stocks: number;
	diff: KnockDiff;
	more?: Record<string, unknown>;
}
export const KNOCK_DEFAULTS: KnockSettings = { fighters: 4, stocks: 3, diff: 'normal' };
export function cleanKnockSettings(raw: unknown): KnockSettings {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
	const { fighters, stocks, diff, ...more } = r;
	return {
		fighters: n(fighters, 2, 4, KNOCK_DEFAULTS.fighters),
		stocks: n(stocks, 1, 5, KNOCK_DEFAULTS.stocks),
		diff: (KNOCK_DIFFS as readonly string[]).includes(diff as string) ? (diff as KnockDiff) : KNOCK_DEFAULTS.diff,
		...(Object.keys(more).length ? { more } : {})
	};
}

/** what the save remembers (camp.knock): unknown fields are kept */
export interface KnockSave {
	played: number;
	won: number;
	kos: number;
	/** the day (YYYY-MM-DD) and how many paid wins that day */
	day: string;
	paid: number;
	[k: string]: unknown;
}
export const NO_KNOCK: KnockSave = { played: 0, won: 0, kos: 0, day: '', paid: 0 };
const CAP = 1_000_000;
export function cleanKnock(raw: unknown): KnockSave {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(CAP, Math.floor(v))) : 0);
	return { ...r, played: n(r.played), won: n(r.won), kos: n(r.kos), day: typeof r.day === 'string' ? r.day.slice(0, 10) : '', paid: n(r.paid) };
}
/** cash for a win: more for more opponents and a harder setting; only the first few wins a day pay */
export const PAID_WINS_A_DAY = 5;
export function winPay(s: KnockSettings): number {
	if (s.diff === 'dummy') return 0;
	const d = s.diff === 'hard' ? 2 : s.diff === 'normal' ? 1.4 : 1;
	return Math.round((60 * (s.fighters - 1) * d) / 10) * 10;
}
export function recordKnock(save: KnockSave, s: KnockSettings, place: number, kos: number, today: string): { state: KnockSave; pay: number } {
	if (s.diff === 'dummy') return { state: save, pay: 0 };
	const sameDay = save.day === today;
	const paidToday = sameDay ? save.paid : 0;
	const won = place === 1;
	const pay = won && paidToday < PAID_WINS_A_DAY ? winPay(s) : 0;
	return {
		state: { ...save, played: Math.min(CAP, save.played + 1), won: Math.min(CAP, save.won + (won ? 1 : 0)), kos: Math.min(CAP, save.kos + Math.max(0, kos)), day: today, paid: paidToday + (pay ? 1 : 0) },
		pay
	};
}

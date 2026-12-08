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
 *
 * Night run, 2026-12-01 (the user: "nattetid … ännu mer bilar … lite svårare … handbroms/drifting mekanik … andra
 * racers som också åker och zigzaggar, och åker man nära dem så får man extra poäng. swervar man riktigt nära någon
 * så kan man få en liten slow motion grej"): denser traffic and a longer, faster road; the HANDBRAKE (jump key) kicks
 * the tail out: you slow down, slide sideways faster with little grip, and letting go after a slide pays drift cash
 * and gives a kick of speed back (one pull lasts HB_MAX); RIVALS (squad callsigns) race the same road, weaving
 * through the traffic on their own: touching one is only a BUMP (you lose speed and the combo, never a crash), passing
 * one close pays extra; squeezing past anything closer than CLOSE pays double. (The slow motion on a squeeze and the
 * exhaust flame were taken out again, 2026-12-02, the user.)
 *
 * A TRIP (2026-12-02, the user: "man hoppar in i sin bil, går in i sin gps/navigator väljer location … kör på
 * motorvägen, navigatorn säger åt dig när du ska svänga av, du kan ju visa navigatorns vita linje som guidar dig"):
 * the same road as a way to get somewhere (`new CarRun(seed, { place, name })`). No rivals, thinner traffic, a lower
 * top speed, no cash. A crash never ends the trip (the user, 2026-12-02: "krockar man så respawnar man bara"): the car
 * stands in the wreck for WRECK_HOLD, then it is back on the road in a free lane, untouchable for SAFE_T (`safeT`,
 * it blinks). An exit lane opens on the right
 * RAMP_LEN before `exitAt`; be in it when you get there and the car rolls off the road by itself (`exiting`, then
 * `ended` with `won`). Miss it and the navigator finds the next exit EXIT_GAP further on. `guideX` is the
 * navigator's white line; `nav` events tell the page what the navigator says.
 *
 * THE POLICE (2026-12-02, the user: "polisen kan börja jaga oss när vi är på väg nånstans", then "kör" on: a chance
 * per trip, more after a crash; they pull alongside and try to force you off; caught = a fine and the trip goes on;
 * hold out or take the exit and they give up). One chase a trip at most: COP_CHANCE when you set off, COP_CRASH_CHANCE
 * after a crash. The patrol car (`cop`) comes up from behind through the traffic, draws level in the lane beside you
 * and after RAM_WAIT swerves in to where you were (a committed swerve: `ramX`); a touch = `busted`: you are pulled over for
 * BUST_HOLD, `fines` goes up (the page takes FINE off the wallet) and you roll on. CHASE_T without being caught, or
 * the exit, and they drop back. Steer away when they swerve, or pull the handbrake so they overshoot.
 */

export const LANES = [-2, -1, 0, 1, 2] as const;
/** how far the road goes (road units); ≈ 20 s at the speeds below */
export const RUN_LENGTH = 1700;
/** the edges of the road (lateral units): you can't steer past them */
export const ROAD_EDGE = 2.4;
/** speeds in road units per second: a quick launch to V0, then it keeps getting faster up to VMAX */
export const V0 = 52;
export const VMAX = 106;
const LAUNCH = 60;
const ACCEL = 2.6;
/** the traffic's speed (everyone the same, so the gaps stay where they were planned) */
export const TRAFFIC_V = 40;
/** steering: lateral units per second at full lock, and how fast it gets there */
export const STEER = 5.6;
const STEER_ACC = 60;
/** wider lanes (the user, 2026-12-03: "gör filerna lite bredare"): the cars are this much narrower than a lane than
 *  they were, both drawn (carRunArt.ts) and when they touch; the lanes themselves stay 1 lateral unit apart */
export const LANE_WIDE = 1.32;
/** the room the drivers (rivals, the police, the bot) keep from a car, in lanes: unchanged by LANE_WIDE */
export const HIT = 0.68;
/** how close (lateral) you must be to touch a car straight from behind */
export const REAR_HIT = HIT / LANE_WIDE;
/** side by side the traffic counts narrower than straight from behind, and its front part narrower still (hitWidth) */
export const SIDE_HIT = 0.56 / LANE_WIDE;
export const FRONT_HIT = 0.46 / LANE_WIDE;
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
/** the handbrake: it slows you this fast down to HB_MIN, lets you slide HB_STEER × faster sideways with little grip,
 *  one pull lasts HB_MAX s; a slide longer than DRIFT_MIN pays when you let go and gives DRIFT_KICK speed back */
const HB_DECEL = 34;
export const HB_MIN = 62;
const HB_STEER = 1.5;
export const HB_MAX = 1.4;
const DRIFT_MIN = 0.3;
const DRIFT_KICK = 16;
/** the rivals: how long their car is, the pay for passing one close (closer than RIVAL_NEAR), what a bump costs */
export const RIVAL_LEN = 2.8;
export const RIVAL_NEAR = 1.4;
const RIVAL_CASH = 12;
const BUMP_LOSS = 10;
const RIVAL_STEER = 4.4;
/** squeezing past something closer than CLOSE pays double */
export const CLOSE = 0.8;
/** who races you: the squad's callsigns (add a new operator here too) */
export const RIVAL_NAMES = ['Phillestar', 'Drängen Lars Åke', 'Da Jeeven', 'Ingman', 'AW', 'TheJoker_BPL', 'Meili'];
/** the result shows this long before the run ends */
const CRASH_HOLD = 1.5;
const FINISH_HOLD = 1.3;

/** a trip: where to (a stored place id) and what the signs say */
export interface TripPlan {
	place: string;
	name: string;
	/** the tests' switch: the police never / always turn up (default: by chance) */
	police?: 'never' | 'always';
	/** "Just go for a drive" (2026-12-04): no navigator, no end; now and then an exit to a hidden spot (FREE_SPOTS) */
	free?: boolean;
	/** the exit is on the left (trips.ts Place.left) */
	left?: boolean;
	/** Soppatorsk (soppa.ts): the mate's car on the right hard shoulder */
	mate?: MatePlan;
}
/**
 * THE MATE (soppa.ts, 2026-12-08): a car parked on the right hard shoulder `at` road units down the road, hazards on (or
 * a wreck). `rescue` = the drive to him with the diesel: no exit, no navigator; stop on the hard shoulder just behind his
 * car (at most RESCUE_ZONE behind) within RESCUE_T s of road time = `rescued`; later, someone ploughs into it = `late`
 * (the car rolls on for LATE_HOLD s, then the trip is over). Running into his car is a crash like any other.
 */
export interface MatePlan {
	at: number;
	wreck?: boolean;
	rescue?: boolean;
}
export interface Mate {
	z: number;
	x: number;
	len: number;
	wreck: boolean;
	/** seconds since it was hit (a wreck from an earlier day: long ago) */
	hitT: number;
	dented?: boolean;
}
export const MATE_X = 3.0;
export const RESCUE_ZONE = 26;
export const RESCUE_T = 45;
const LATE_HOLD = 2.8;
const SAVED_HOLD = 2.8;
/** where a free drive's exits lead (stored place ids in trips.ts PLACES, found by driving) */
export const FREE_SPOTS = [
	{ id: 'smokespot', name: 'Smokespot' },
	{ id: 'stash', name: 'Stash', left: true }
] as const;
/** a free drive: the first exit, then the next one this far on (plus up to FREE_GAP_RND) */
export const FREE_FIRST = 620;
export const FREE_GAP = 650;
const FREE_GAP_RND = 450;
/** gas and brake on a trip (2026-12-04, the user: "gör så man kan åka fram o bak på motorvägen"): the gas takes you
 *  up to TRIP_BOOST, the brake slows you BRAKE_DECEL a second, held at a stop the car backs up to REVERSE_V; let go of
 *  both and it rolls back to TRIP_VMAX */
export const TRIP_BOOST = 128;
const GAS_ACC = 24;
const BRAKE_DECEL = 75;
export const REVERSE_V = -16;
/** the hard shoulder (2026-12-04, the user: "Gör så att man kan stanna helt på vägrenen om man vill. Och bara stå
 *  stilla"): on a trip the car can steer out onto it (its middle up to SHOULDER_X); brake to a stop out there, let go,
 *  and it stays `parked` (hazard lights) until you give it gas. On the road a stop still drives off by itself */
export const SHOULDER_X = 3.0;
export const SHOULDER_IN = 2.6;
/** the police's top speed (you can outrun them with the gas), and how far behind they must fall to lose you */
export const COP_VMAX = 116;
export const LOSE_GAP = 70;
/** the police: the chance of a chase when you set off and after a crash, how long they keep at it, how long they
 *  sit beside you before they swerve in, how long you stand pulled over, and what it costs */
export const COP_CHANCE = 0.25;
export const COP_CRASH_CHANCE = 0.35;
export const CHASE_T = 12;
export const RAM_WAIT = 0.9;
export const BUST_HOLD = 2.6;
export const FINE = 200;
const COP_STEER = 5.3;
/** the patrol car: rear bumper (road units, world), lateral position + speed, road speed, how long it has been level
 *  with you, and whether it has given up (it drops back and is gone) */
export interface Cop {
	z: number;
	x: number;
	vx: number;
	v: number;
	besideT: number;
	/** where it is swerving to (it commits to where you were when it turned in), null = not swerving */
	ramX: number | null;
	gone: boolean;
	/** it swerved into a traffic car (2026-12-04, a way to get rid of them): it stands in the wreck */
	wreck?: boolean;
}
/** a trip: how far the first exit is, how much further the next one is after a miss, the top speed */
export const TRIP_EXIT = 1050;
export const EXIT_GAP = 430;
export const TRIP_VMAX = 92;
/** the exit lane: where its middle is (lateral), how long before the exit it runs and how long it takes to open */
export const RAMP_X = 3.05;
export const RAMP_LEN = 95;
const RAMP_TAPER = 26;
/** at the exit you must be at least this far right to take it */
export const RAMP_IN = 2.5;
/** the navigator speaks this far before the exit ("in 300 metres": a road unit is about 0.83 m) and right at it */
export const NAV_SOON = 360;
export const NAV_NOW = 125;
/** a trip: a crash keeps you in the wreck this long; back on the road nothing can touch you for SAFE_T */
export const WRECK_HOLD = 1.2;
/** which way a hit spins you: the corner that struck stops, the rest of the car swings round it (toward the thing
 *  you hit); dead centre = the way you were steering */
export function spinWay(x: number, hitX: number, vx: number): 1 | -1 {
	const d = hitX - x;
	if (Math.abs(d) > 0.05) return d > 0 ? 1 : -1;
	return vx < 0 ? -1 : 1;
}
export const SAFE_T = 1.8;
/** the car rolls down the exit this long before the trip ends */
const EXIT_HOLD = 2;
/** road units to metres (the speedometer shows v × 3 km/h) */
export const UNIT_M = 3 / 3.6;

const smooth01 = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
/** how much of the exit lane is there at a distance (0 = none, 1 = a whole lane); it runs on past the exit as the ramp */
export function rampWidth(d: number, exitAt: number) {
	const k = d - (exitAt - RAMP_LEN);
	if (k <= 0 || d > exitAt + 260) return 0;
	return smooth01(k / RAMP_TAPER);
}
/** the middle of the exit lane (lateral): beside the road up to the exit, then it swings away to the right */
export function rampX(d: number, exitAt: number) {
	return d <= exitAt ? RAMP_X : RAMP_X + Math.min(14, ((d - exitAt) / 52) ** 2 * 1.15);
}
/** the navigator's white line (lateral) at a distance: the middle lane, over to the right lane in good time, then
 *  into the exit lane and down the ramp */
export function guideX(d: number, exitAt: number) {
	const a = exitAt - NAV_SOON;
	if (d < a) return 0;
	const over = 2 * smooth01((d - a) / 130);
	const b = exitAt - RAMP_LEN + RAMP_TAPER;
	if (d < b) return over;
	if (d < exitAt) return 2 + (RAMP_X - 2) * smooth01((d - b) / 34);
	return rampX(d, exitAt);
}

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
	/** squeezed past closer than CLOSE (pays double) */
	close?: boolean;
	/** a trip: you crashed into it (no near miss for that one) */
	dented?: boolean;
	/** a trip: its own speed when it is held up behind you or another car (undefined = TRAFFIC_V), how long it has
	 *  been held up, and a lane change it made itself to get round (finished when it is over) */
	v?: number;
	wait?: number;
	self?: boolean;
}
/** a rival racer: weaves through the traffic on its own at about your speed */
export interface Rival {
	name: string;
	/** paint / glow (index into the art's rival colours) */
	tone: number;
	/** rear bumper (road units, world), lateral position + speed, road speed and the speed it likes to cruise at */
	z: number;
	x: number;
	vx: number;
	v: number;
	cruise: number;
	/** the lane it is heading for, and when it picks a new one just for the fun of it */
	tx: number;
	weaveT: number;
	/** side by side with you right now; the closest it came; bumped during this pass; squeezed past it */
	beside: boolean;
	gap: number;
	bumped: boolean;
	close: boolean;
	/** it brakes (brake lights) */
	braking: boolean;
}
export type RunEvent =
	| { t: 'crash' }
	| { t: 'finish' }
	| { t: 'cash'; n: number }
	| { t: 'pass' }
	| { t: 'near'; combo: number; n: number; close: boolean }
	| { t: 'rival'; combo: number; n: number; name: string; close: boolean }
	| { t: 'drift'; n: number }
	| { t: 'bump' }
	| { t: 'respawn' }
	| { t: 'cop'; k: 'on' | 'lost' | 'busted' | 'free' | 'wreck' }
	| { t: 'fine'; n: number }
	| { t: 'nav'; k: 'start' | 'soon' | 'now' | 'miss' | 'exit' }
	| { t: 'soppa'; k: 'saved' | 'late' };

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
		const step = t < 4 ? 0.9 + r() * 0.4 : 0.48 + r() * 0.36;
		const maxShift = step < 0.8 ? 1 : 2;
		// where the row is when the run starts (it drives on at TRAFFIC_V)
		const z0 = d + CAR_FRONT - TRAFFIC_V * t;
		// (the first rows must start well ahead of you: at the launch the traffic is faster than you)
		if (z0 < 22) {
			t += 0.1;
			continue;
		}
		const most = t < 3.5 ? 2 : t < 8 ? 3 : r() < 0.55 ? 4 : 3;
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
		if (t > 3.5 && lanes.length && free.length >= 2 && r() < 0.4) {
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
			if (i !== mover && t > 2.5 && r() < 0.4) {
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

/** something on the road a rival must not drive into: its rear, length, lateral span and speed */
type Obstacle = { z: number; len: number; a: number; b: number; v: number };

/**
 * How close (lateral) you may come to a traffic car before it's a crash, by where along it you are (the user,
 * 2026-12-01: "hitboxen på NPC-bilarna är lite smalare längre fram så att man kan köra om dem och nästan liksom
 * nudda dem"): straight into its back = REAR_HIT; side by side the body counts narrower (SIDE_HIT), and narrower still
 * along its front part (FRONT_HIT, the nose tapers), so overtaking feels a hair's breadth away.
 * `along` = how far your nose has come past its rear bumper, in road units.
 */
export function hitWidth(c: { len: number }, along: number, rearEnd: boolean) {
	if (rearEnd) return REAR_HIT;
	const k = along / c.len;
	return k > 0.6 ? FRONT_HIT : SIDE_HIT;
}

export class CarRun {
	/** lateral position (lanes at -2 … 2) and its speed */
	x = 0;
	vx = 0;
	/** how far along the road, and how fast */
	dist = 0;
	v = 0;
	/** game time and real time (the same since the slow motion went, 2026-12-02) */
	t = 0;
	real = 0;
	traffic: Traffic[];
	rivals: Rival[] = [];
	crashed = false;
	finished = false;
	/** set once the result has been on screen long enough: the engine ends the special */
	ended = false;
	/** seconds since the crash / the finish */
	hold = 0;
	/** what this run banked (near misses, rivals, drifts) */
	cashTaken = 0;
	/** near misses: how many, the combo running now, seconds since the last one */
	nears = 0;
	combo = 0;
	nearT = 99;
	/** the last near miss's pay (for the call-out), and whether it was a rival / a squeeze */
	lastNear = 0;
	lastRival = '';
	lastClose = false;
	events: RunEvent[] = [];
	/** the car you crashed into (it stops in the wreck with you; the rest drive on) */
	hit: Traffic | null = null;
	/** the handbrake: held now, how long this pull has lasted, how long the car has slid, the tail's angle (rad,
	 *  + = the nose points right), how hard the tyres are sliding (0 … 1, sound + smoke) */
	hand = false;
	handT = 0;
	driftT = 0;
	yaw = 0;
	skid = 0;
	/** a drift on a trip: the side the tail is out on while the handbrake is held (0 = not sliding) */
	slideSide = 0;
	/** the way a crash spins your car (carSpin.ts): + = the nose swings right (you hit something on your right) */
	spinDir = 1;
	/** the last drift's pay and seconds since it (the call-out) */
	lastDrift = 0;
	driftShow = 99;
	/** seconds since the last bump with a rival */
	bumpT = 99;
	/** a trip (null = the Madness special): where the exit you are heading for is, rolling down it now, how many you
	 *  have missed, how many times you have crashed, seconds left in which nothing can touch you (just back on the
	 *  road), what the navigator said last and how long ago */
	trip: TripPlan | null = null;
	exitAt = 0;
	exiting = false;
	missed = 0;
	wrecks = 0;
	safeT = 0;
	/** the police (a trip): the patrol car while it is on the road, seconds of chase so far, pulled over right now,
	 *  how many fines this trip, and their last call-out (for the HUD) with seconds since */
	cop: Cop | null = null;
	chaseT = 0;
	busted = false;
	fines = 0;
	copK: 'on' | 'lost' | 'busted' | 'free' | 'wreck' | '' = '';
	copMsgT = 99;
	/** when the chase starts (run time; -1 = no chase planned), and whether this trip has had its chase */
	#copAt = -1;
	#copDone = false;
	navK: 'start' | 'soon' | 'now' | 'miss' | 'exit' | '' = '';
	navT = 99;
	/** a free drive: the spot the next exit leads to (FREE_SPOTS id + name), and the gas / brake held this step */
	exitTo = '';
	exitName = '';
	/** which side the exit is on: 1 = right, -1 = left (the ramp, the line, the signs and RAMP_IN all mirror) */
	exitSide: 1 | -1 = 1;
	gas = false;
	brake = false;
	#said = 0;
	#r: () => number;
	/** the trip's own dice for the traffic that keeps coming (so the police's dice stay the same) */
	#tr: () => number = () => 0.5;
	/** the traffic keeps coming on a trip (the tests switch it off for an empty road) */
	stream = true;
	/** Soppatorsk: the mate's car on the hard shoulder, and how the drive to him went */
	mate: Mate | null = null;
	rescued = false;
	late = false;
	#lateT = 0;

	constructor(seed: number, trip: TripPlan | null = null) {
		this.traffic = makeTraffic(seed);
		this.#r = seeded(seed ^ 0x5bd1e995);
		if (trip) {
			// a trip: about two cars in three stay (a drive, not a race), nobody races you
			this.trip = trip;
			this.exitAt = TRIP_EXIT;
			if (trip.left) this.exitSide = -1;
			if (trip.mate) {
				this.mate = { z: trip.mate.at, x: MATE_X, len: PLAYER_LEN, wreck: !!trip.mate.wreck, hitT: trip.mate.wreck ? 999 : 0 };
				// (the drive to him has no exit)
				if (trip.mate.rescue) this.exitAt = Number.POSITIVE_INFINITY;
			}
			const thin = seeded(seed ^ 0x2c1b3c6d);
			this.traffic = this.traffic.filter(() => thin() < 0.64);
			this.#tr = seeded(seed ^ 0x1b873593);
			if (trip.free) {
				this.exitAt = FREE_FIRST + this.#tr() * 250;
				this.#pickSpot();
			}
			const roll = this.#r(), when = 3.5 + this.#r() * 5;
			if (trip.police === 'always' || (trip.police !== 'never' && roll < COP_CHANCE)) this.#copAt = when;
			return;
		}
		const names = [...RIVAL_NAMES];
		const pick = () => names.splice(Math.floor(this.#r() * names.length), 1)[0];
		// two on the line beside you (a race start), a third comes screaming up from behind later
		const rear = CAR_FRONT - PLAYER_LEN;
		this.rivals.push(this.#rival(pick(), 0, rear + 0.6, -1.7, V0 + 34 + this.#r() * 14));
		this.rivals.push(this.#rival(pick(), 1, rear - 0.6, 1.7, V0 + 34 + this.#r() * 14));
		this.rivals.push(this.#rival(pick(), 2, -60, LANES[Math.floor(this.#r() * 5)], VMAX + 8));
	}

	#rival(name: string, tone: number, z: number, x: number, cruise: number): Rival {
		return { name, tone, z, x, vx: 0, v: 0, cruise, tx: x, weaveT: 1.5 + this.#r() * 2, beside: false, gap: 9, bumped: false, close: false, braking: false };
	}

	get won() {
		return this.finished && !this.crashed;
	}
	/** a free drive: where the next exit leads (never the same spot twice in a row) */
	#pickSpot() {
		const opts = FREE_SPOTS.filter((s) => s.id !== this.exitTo);
		const s = opts[Math.floor(this.#tr() * opts.length)] ?? FREE_SPOTS[0];
		this.exitTo = s.id;
		this.exitName = s.name;
		this.exitSide = 'left' in s && s.left ? -1 : 1;
	}
	/** where the car is on the road (its middle), for the exit and the navigator */
	get at() {
		return this.dist + CAR_FRONT - PLAYER_LEN / 2;
	}
	/** standing still on the hard shoulder (a trip) */
	get parked() {
		return !!this.trip && !this.ended && !this.exiting && this.v === 0 && Math.abs(this.x) >= SHOULDER_IN;
	}
	/** metres left to the exit (a trip) */
	get exitIn() {
		return Math.max(0, (this.exitAt - this.at) * UNIT_M);
	}

	#nav(k: 'start' | 'soon' | 'now' | 'miss' | 'exit') {
		this.navK = k;
		this.navT = 0;
		this.events.push({ t: 'nav', k });
	}

	/** the mate's car: run into it = a crash; the drive to him: delivered in time, or too late (true = this step is over) */
	#mateStep(dt: number, fromFront: number, front: number, rear: number): boolean {
		const m = this.mate!;
		m.hitT += dt;
		if (this.safeT <= 0 && front > m.z && rear < m.z + m.len && Math.abs(this.x - m.x) < REAR_HIT * 1.3) {
			const backInto = fromFront - PLAYER_LEN >= m.z + m.len - 0.6;
			this.#wreck(m, !backInto && fromFront <= m.z + 0.6, backInto);
			return true;
		}
		if (!this.trip?.mate?.rescue || this.rescued) return false;
		if (!this.late && this.t >= RESCUE_T) {
			this.late = true;
			m.wreck = true;
			m.hitT = 0;
			this.events.push({ t: 'soppa', k: 'late' });
		}
		if (this.late) {
			this.#lateT += dt;
			if (this.#lateT >= LATE_HOLD) {
				this.finished = true;
				this.hold = 0;
			}
			return false;
		}
		// (stopped or crawling: down backs you up once you stand still, so "exactly 0" would be a fiddly target)
		if (!this.crashed && Math.abs(this.v) < 4 && this.x >= SHOULDER_IN && front <= m.z + 0.5 && m.z - front <= RESCUE_ZONE) {
			this.v = 0;
			this.rescued = true;
			this.finished = true;
			this.hold = 0;
			this.events.push({ t: 'soppa', k: 'saved' });
			return true;
		}
		return false;
	}

	/** a trip: a crash stops you in the wreck (the traffic drives on); #respawn puts you back on the road */
	#wreck(c: Pick<Traffic, 'z' | 'x' | 'len' | 'dented'>, rearEnd: boolean, backInto = false) {
		if (rearEnd) this.dist = c.z - CAR_FRONT - 0.3;
		else if (backInto) this.dist = c.z + c.len + PLAYER_LEN - CAR_FRONT + 0.3;
		this.spinDir = spinWay(this.x, c.x, this.vx);
		this.crashed = true;
		this.hold = 0;
		this.v = 0;
		this.vx = 0;
		this.wrecks++;
		this.combo = 0;
		this.nearT = 99;
		c.dented = true;
		this.events.push({ t: 'crash' });
	}

	#copSay(k: 'on' | 'lost' | 'busted' | 'free' | 'wreck') {
		this.copK = k;
		this.copMsgT = 0;
		this.events.push({ t: 'cop', k });
	}

	/** pulled over: you stop, the patrol car stops beside you */
	#bust() {
		this.busted = true;
		this.crashed = false;
		this.hold = 0;
		this.vx = 0;
		this.combo = 0;
		this.nearT = 99;
		this.#copSay('busted');
	}

	/** the fine is written: the patrol car leaves, you roll on (untouchable for a moment) */
	#release() {
		this.busted = false;
		this.hold = 0;
		this.fines++;
		this.cop = null;
		this.#copDone = true;
		this.safeT = SAFE_T;
		this.events.push({ t: 'fine', n: FINE });
		this.#copSay('free');
	}

	/** a lane the patrol car can use: no traffic from just behind it to a little ahead */
	#copClear(r: Cop, l: number) {
		const front = r.z + RIVAL_LEN;
		return this.traffic.every((c) => c.z > front + 7 + r.v * 0.12 || c.z + c.len < r.z - 1 || (Math.abs(c.x - l) > 0.92 && Math.abs((c.to ?? c.x) - l) > 0.92));
	}

	#copUnstick(r: Cop) {
		for (let n = 0; n < 8; n++) {
			const c = this.traffic.find((c) => r.z < c.z + c.len && r.z + RIVAL_LEN > c.z && Math.abs(r.x - c.x) < HIT);
			if (!c) return;
			r.z = c.z - RIVAL_LEN - 0.05;
			r.v = Math.min(r.v, TRAFFIC_V);
		}
	}

	/** the chase: catch up, draw level beside you, swerve in; give up after CHASE_T or when you take the exit */
	#copStep(dt: number) {
		const front = this.dist + CAR_FRONT, rear = front - PLAYER_LEN;
		if (!this.cop) {
			// they turn up once the trip is under way, never right at the exit
			if (this.#copAt < 0 || this.#copDone || this.t < this.#copAt || this.exiting || this.exitAt - this.at < 420) return;
			const lane = [...LANES].sort((a, b) => Math.abs(a - this.x) - Math.abs(b - this.x)).find((l) => Math.abs(l - this.x) > 0.6) ?? 0;
			this.cop = { z: rear - 46, x: lane, vx: 0, v: this.v + 8, besideT: 0, ramX: null, gone: false };
			this.#copUnstick(this.cop);
			this.chaseT = 0;
			this.#copSay('on');
			return;
		}
		const r = this.cop;
		if (r.wreck) {
			// crashed into the traffic: it stands there until it is far behind (or you are far behind it)
			if (rear - r.z > 70 || r.z - rear > 160) this.cop = null;
			return;
		}
		if (!r.gone) {
			this.chaseT += dt;
			// (outrun with the gas: far enough behind and they give up too)
			if (this.chaseT >= CHASE_T || this.exiting || (this.chaseT > 1 && rear - (r.z + RIVAL_LEN) > LOSE_GAP)) {
				r.gone = true;
				this.#copDone = true;
				this.#copSay('lost');
			}
		}
		const behind = rear - (r.z + RIVAL_LEN);
		const beside = r.z < front - 0.3 && r.z + RIVAL_LEN > rear + 0.3;
		// its speed: gone = it drops back; else faster the further behind, your speed when level, slower if it overshot
		const want = Math.min(COP_VMAX, r.gone ? Math.max(20, this.v - 30) : beside ? this.v : behind > 0 ? this.v + Math.min(24, 5 + behind * 1.3) : this.v - 10);
		// (it is slow on the brakes: pull the handbrake and it shoots past)
		r.v += Math.max(-12 * dt, Math.min(28 * dt, want - r.v));
		// its lane: the one beside you (the side it is on), then into you once it has sat there for RAM_WAIT
		let side = Math.sign(r.x - this.x) || (this.x > 0 ? -1 : 1);
		if (Math.abs(this.x + side * 1.15) > ROAD_EDGE) side = -side;
		// (no swerve while you are untouchable: it waits beside you)
		r.besideT = beside && !r.gone && this.safeT <= 0 ? r.besideT + dt : 0;
		// the swerve is committed: it turns in to where you were at that moment; a miss and it lines up again
		if (!beside || r.gone || this.safeT > 0) r.ramX = null;
		else if (r.ramX === null && r.besideT > RAM_WAIT) r.ramX = this.x;
		else if (r.ramX !== null && Math.abs(r.x - r.ramX) < 0.12) {
			r.ramX = null;
			r.besideT = RAM_WAIT * 0.2;
		}
		let tx = r.gone ? r.x : (r.ramX ?? this.x + side * 1.15);
		// traffic in the way: it takes the clear lane nearest to where it wants to be, and holds back behind what it can't pass
		if (!beside && !this.#copClear(r, tx)) {
			const ok = [...LANES].filter((l) => this.#copClear(r, l)).sort((a, b) => Math.abs(a - tx) - Math.abs(b - tx));
			if (ok.length) tx = ok[0];
		}
		const ahead = this.traffic.find((c) => c.z > r.z + RIVAL_LEN - 0.4 && c.z < r.z + RIVAL_LEN + 5 && Math.abs(c.x - r.x) < HIT + 0.1);
		if (ahead) r.v = Math.min(r.v, (ahead.v ?? TRAFFIC_V) - 1);
		r.z += r.v * dt;
		const steer = Math.max(-1, Math.min(1, (tx - r.x) * 3)) * COP_STEER;
		r.vx += Math.max(-34 * dt, Math.min(34 * dt, steer - r.vx));
		r.x = Math.max(-ROAD_EDGE, Math.min(ROAD_EDGE, r.x + r.vx * dt));
		// never through your tail, never inside a traffic car (it drops in behind it)
		if (!beside && behind < 0.2 && behind > -1.2 && Math.abs(r.x - this.x) < HIT) {
			r.z = rear - RIVAL_LEN - 0.2;
			r.v = Math.min(r.v, this.v);
		}
		// its swerve took it into a traffic car: it is out of the chase (bait it next to the traffic)
		if (r.ramX !== null) {
			const into = this.traffic.find((c) => r.z < c.z + c.len && r.z + RIVAL_LEN > c.z && Math.abs(r.x - c.x) < SIDE_HIT);
			if (into) {
				r.wreck = true;
				r.gone = true;
				r.v = 0;
				r.vx = 0;
				r.ramX = null;
				this.#copDone = true;
				this.#copSay('wreck');
				return;
			}
		}
		this.#copUnstick(r);
		if (r.gone) {
			if (rear - r.z > 70 || r.z - rear > 160) this.cop = null;
			return;
		}
		// the swerve lands: pulled over
		if (beside && Math.abs(r.x - this.x) < SIDE_HIT && this.safeT <= 0) this.#bust();
	}

	/** back on the road after a crash: the free lane closest to where you stood, rolling, untouchable for a moment */
	#respawn() {
		const front = this.dist + CAR_FRONT, rear = front - PLAYER_LEN;
		// (roomy if it can be, else just clear of the cars beside you; you are untouchable for a moment anyway)
		const free = (l: number, ahead: number, behind: number) => this.traffic.every((c) => c.z > front + ahead || c.z + c.len < rear - behind || (Math.abs(c.x - l) > 0.9 && Math.abs((c.to ?? c.x) - l) > 0.9));
		const near = [...LANES].sort((a, b) => Math.abs(a - this.x) - Math.abs(b - this.x));
		this.x = near.find((l) => free(l, 28, 12)) ?? near.find((l) => free(l, 14, 5)) ?? near.find((l) => free(l, 6, 1)) ?? near[0];
		this.crashed = false;
		this.hold = 0;
		this.v = V0;
		this.vx = 0;
		this.yaw = 0;
		this.safeT = SAFE_T;
		this.events.push({ t: 'respawn' });
		// (the patrol car that pulled up beside the wreck sets off with you)
		if (this.cop && !this.cop.gone) this.cop.v = Math.max(this.cop.v, V0 - 4);
		// a crash can bring the police (once a trip)
		if (this.trip && this.trip.police !== 'never' && !this.cop && !this.#copDone && this.#copAt < 0 && this.#r() < COP_CRASH_CHANCE) this.#copAt = this.t + 1.2;
	}

	/** a trip: the traffic is held up by whatever is right in front of it in its lane (you when you brake, stop or
	 *  back up; a car that is held up), and after a while it blinks and goes round in a free lane next to it */
	#follow(dt: number) {
		const pRear = this.dist + CAR_FRONT - PLAYER_LEN;
		const pv = this.crashed || this.busted ? 0 : this.v;
		const span = (c: Traffic) => [Math.min(c.x, c.to ?? c.x), Math.max(c.x, c.to ?? c.x)];
		for (const c of this.traffic) {
			if (c === this.hit) continue;
			const [a, b] = span(c);
			const front = c.z + c.len;
			let gap = 99, lead = TRAFFIC_V;
			// you, ahead of it in its lane
			if (pRear > front - 0.5 && this.x > a - 0.95 && this.x < b + 0.95) {
				gap = pRear - front;
				lead = pv;
			}
			for (const o of this.traffic) {
				if (o === c || o.z < front - 0.5 || o.z - front > gap) continue;
				const [oa, ob] = span(o);
				if (ob < a - 0.9 || oa > b + 0.9) continue;
				gap = o.z - front;
				lead = o === this.hit ? 0 : (o.v ?? TRAFFIC_V);
			}
			// (it keeps a gap that grows with its speed, and never rolls backwards)
			const want = gap > 30 || lead >= TRAFFIC_V ? TRAFFIC_V : Math.max(0, Math.min(TRAFFIC_V, lead + (gap - 2.5) * 2.2));
			const v = c.v ?? TRAFFIC_V;
			const nv = want < v ? Math.max(want, v - 60 * dt) : Math.min(want, v + 14 * dt);
			c.v = nv >= TRAFFIC_V - 0.01 ? undefined : nv;
			if (gap < 0.25 && lead < v) c.v = Math.max(0, Math.min(lead, c.v ?? TRAFFIC_V));
			c.wait = c.v !== undefined && c.v < TRAFFIC_V - 6 ? (c.wait ?? 0) + dt : 0;
			// held up long enough: round it, into a lane next to it with nothing beside it
			if (c.wait > 1.1 && c.to === null) {
				const free = (l: number) =>
					Math.abs(l) <= 2 &&
					!(pRear < c.z + c.len + 6 && pRear + PLAYER_LEN > c.z - 6 && Math.abs(this.x - l) < 1) &&
					this.traffic.every((o) => o === c || o.z > c.z + c.len + 8 || o.z + o.len < c.z - 8 || (Math.abs(o.x - l) > 0.95 && Math.abs((o.to ?? o.x) - l) > 0.95));
				const opts = [c.lane - 1, c.lane + 1].filter(free);
				if (opts.length) {
					c.to = opts[Math.floor(this.#tr() * opts.length)];
					c.chg = 0;
					c.self = true;
					c.wait = 0;
				}
			}
		}
	}

	/** a trip: the traffic keeps coming (rows of one to three cars ahead, and from behind while you are slower than
	 *  it), and what is far behind or far ahead is let go */
	#refill() {
		const at = this.dist + CAR_FRONT;
		this.traffic = this.traffic.filter((c) => c === this.hit || (c.z > at - 140 && c.z < at + 1400));
		let far = -1e9, back = 1e9;
		for (const c of this.traffic) {
			far = Math.max(far, c.z);
			back = Math.min(back, c.z);
		}
		const row = (z: number) => {
			const n = 1 + Math.floor(this.#tr() * (this.#tr() < 0.3 ? 3 : 2));
			const pool = [...LANES] as number[];
			for (let i = 0; i < n; i++) {
				const lane = pool.splice(Math.floor(this.#tr() * pool.length), 1)[0];
				const roll = this.#tr();
				const kind: TrafficKind = roll < 0.14 ? 'truck' : roll < 0.32 ? 'van' : 'car';
				const len = kind === 'truck' ? 6 : kind === 'van' ? 3.6 : 3;
				this.traffic.push({ z: z + (this.#tr() - 0.5) * 4, len, x: lane, lane, kind, tone: Math.floor(this.#tr() * 6), to: null, chg: -1, passed: z < at, gap: 9 });
			}
		};
		// ahead: once the last car is inside the view, a new row out in the haze
		for (let n = 0; n < 3 && far < at + 175; n++) {
			far = Math.max(far + 18 + this.#tr() * 22, at + 175);
			row(far);
		}
		// behind: only while you are slower than the traffic (it comes up from behind you)
		if (this.v < TRAFFIC_V - 4 && back > at - 70) row(Math.min(back - 20 - this.#tr() * 18, at - 70));
	}

	#drive(dt: number) {
		if (this.trip) {
			this.#follow(dt);
			if (this.stream) this.#refill();
		}
		for (const c of this.traffic) {
			if (c === this.hit) continue;
			c.z += (c.v ?? TRAFFIC_V) * dt;
			if (c.self) {
				// its own lane change to get round something: blink, slide over, done
				c.chg += dt;
				c.x = c.lane + ((c.to ?? c.lane) - c.lane) * smooth((c.chg - CHANGE_BLINK * 0.6) / CHANGE_SLIDE);
				if (c.chg > CHANGE_BLINK * 0.6 + CHANGE_SLIDE) {
					c.lane = c.x = c.to ?? c.lane;
					c.to = null;
					c.chg = -1;
					c.self = false;
				}
				continue;
			}
			if (c.to === null) continue;
			if (c.chg < 0 && c.z - (this.dist + CAR_FRONT) < CHANGE_AHEAD) c.chg = 0;
			if (c.chg < 0) continue;
			c.chg += dt;
			c.x = c.lane + (c.to - c.lane) * smooth((c.chg - CHANGE_BLINK) / CHANGE_SLIDE);
		}
	}

	/** a rival never sits inside a traffic car: if it got there (shoved, a car changed lanes into it) it drops in behind */
	#unstick(r: Rival) {
		for (let n = 0; n < 4; n++) {
			const c = this.traffic.find((c) => r.z < c.z + c.len && r.z + RIVAL_LEN > c.z && Math.abs(r.x - c.x) < HIT);
			if (!c) return;
			r.z = c.z - RIVAL_LEN - 0.05;
			r.v = Math.min(r.v, c === this.hit ? 0 : TRAFFIC_V);
		}
	}

	/** one more near miss (traffic or a rival) for the combo; returns the pay */
	#near(base: number, close: boolean) {
		this.nears++;
		this.combo = this.nearT <= COMBO_T ? this.combo + 1 : 1;
		this.nearT = 0;
		const n = this.trip ? 0 : (base + Math.min(NEAR_CAP - NEAR_CASH, NEAR_STEP * (this.combo - 1))) * (close ? 2 : 1);
		this.lastNear = n;
		this.lastClose = close;
		this.cashTaken += n;
		return n;
	}

	/** the rivals race: cruise, weave for the fun of it, steer round what's ahead, brake when boxed in */
	#rivals(dt: number) {
		const pRear = this.dist + CAR_FRONT - PLAYER_LEN;
		const obs: Obstacle[] = [];
		for (const c of this.traffic) if (c.z > pRear - 120 && c.z < pRear + 220) obs.push({ z: c.z, len: c.len, a: Math.min(c.x, c.to ?? c.x), b: Math.max(c.x, c.to ?? c.x), v: c === this.hit ? 0 : TRAFFIC_V });
		if (!this.crashed) obs.push({ z: pRear, len: PLAYER_LEN, a: this.x, b: this.x, v: this.v });
		for (const r of this.rivals) {
			const front = r.z + RIVAL_LEN;
			const look = 7 + r.v * 0.5;
			// only what is near it counts (the rest of the road is far off)
			const others = obs.filter((o) => o.z < front + look && o.z + o.len > r.z - 1.5);
			for (const o of this.rivals) if (o !== r && o.z < front + look && o.z + RIVAL_LEN > r.z - 1.5) others.push({ z: o.z, len: RIVAL_LEN, a: o.x, b: o.x, v: o.v });
			const m = HIT + 0.22;
			// a lane is clear if nothing ahead (or beside) covers it, and nothing beside sits between here and there
			const clear = (l: number) =>
				others.every((o) => {
					if (o.z > front + look || o.z + o.len < r.z - 1.2) return true;
					const lo = Math.min(l, r.x), hi = Math.max(l, r.x);
					const besideIt = o.z < front + 1.5 && o.z + o.len > r.z - 1;
					return besideIt ? o.b < lo - m || o.a > hi + m : l < o.a - m || l > o.b + m;
				});
			r.weaveT -= dt;
			if (!clear(r.tx) || r.weaveT <= 0) {
				const ok = LANES.filter(clear).sort((a, b) => Math.abs(a - r.x) - Math.abs(b - r.x));
				// a weave just for show picks another lane now and then; boxed in it takes the nearest open one
				if (ok.length) r.tx = r.weaveT <= 0 && ok.length > 1 && this.#r() < 0.6 ? ok[1 + Math.floor(this.#r() * (ok.length - 1))] : ok[0];
				if (r.weaveT <= 0) r.weaveT = 1.2 + this.#r() * 2.2;
			}
			// the closest thing ahead in its way: hold back so it never runs into it
			let ahead: Obstacle | null = null;
			for (const o of others) if (o.z > front - 0.3 && r.x > o.a - HIT - 0.05 && r.x < o.b + HIT + 0.05 && (!ahead || o.z < ahead.z)) ahead = o;
			const gap = ahead ? ahead.z - front : 99;
			const need = ahead ? 1.5 + Math.max(0, r.v - ahead.v) ** 2 / (2 * 50) : 0;
			r.braking = !!ahead && gap < need;
			if (ahead && r.braking) r.v = Math.max(ahead.v - 1, r.v - 50 * dt);
			else r.v = Math.min(r.cruise, r.v + (r.v < V0 ? LAUNCH * 0.9 : 9) * dt);
			r.z += r.v * dt;
			const want = Math.max(-1, Math.min(1, (r.tx - r.x) * 3)) * RIVAL_STEER;
			r.vx += Math.max(-30 * dt, Math.min(30 * dt, want - r.vx));
			r.x = Math.max(-ROAD_EDGE, Math.min(ROAD_EDGE, r.x + r.vx * dt));
			// never inside a traffic car: if it got there anyway it sits right behind it
			// far ahead or far behind: it comes back up from behind you
			if (r.z - pRear > 150 || pRear - r.z > 90) {
				r.z = pRear - 45 - this.#r() * 15;
				r.v = this.v + 22;
				r.cruise = VMAX + 6 + this.#r() * 8;
				r.x = r.tx = LANES[Math.floor(this.#r() * 5)];
				r.vx = 0;
				r.beside = false;
			} else if (pRear - r.z > 30) r.cruise = Math.max(r.cruise, this.v + 14);
			this.#unstick(r);
		}
	}

	/** one step. gas / brake only count on a trip (the special keeps its own speed) */
	step(dt: number, left: boolean, right: boolean, hand = false, gas = false, brake = false) {
		this.events = [];
		this.gas = !!this.trip && gas && !brake;
		this.brake = !!this.trip && brake;
		if (this.ended) return;
		this.real += dt;
		this.t += dt;
		this.nearT += dt;
		this.driftShow += dt;
		this.bumpT += dt;
		if (this.nearT > COMBO_T) this.combo = 0;
		this.navT += dt;
		this.#drive(dt);
		this.#rivals(dt);
		if (this.exiting) {
			// down the exit by itself: it follows the ramp and slows down, then the trip is over
			if (this.cop) {
				// (the police stay on the motorway: they have lost you)
				if (!this.cop.gone) {
					this.cop.gone = true;
					this.#copDone = true;
					this.#copSay('lost');
				}
				this.cop.z += this.cop.v * dt;
			}
			this.v += (46 - this.v) * Math.min(1, dt * 1.4);
			this.dist += this.v * dt;
			this.x += (this.exitSide * rampX(this.at, this.exitAt) - this.x) * Math.min(1, dt * 5);
			this.vx = 0;
			this.hand = false;
			this.skid = Math.max(0, this.skid - dt * 4);
			this.yaw += (0.1 - this.yaw) * Math.min(1, dt * 3);
			this.hold += dt;
			if (this.hold >= EXIT_HOLD) {
				this.finished = true;
				this.ended = true;
				this.events.push({ t: 'finish' });
			}
			return;
		}
		this.copMsgT += dt;
		if (this.trip && this.busted) {
			// pulled over: you brake to a stop with the patrol car beside you, the fine is written, you roll on
			this.hold += dt;
			this.v = Math.max(0, this.v - 80 * dt);
			this.dist += this.v * dt;
			this.hand = false;
			this.skid = Math.max(0, this.skid - dt * 4);
			this.yaw *= Math.max(0, 1 - dt * 6);
			const c = this.cop;
			if (c) {
				c.v = this.v;
				// (half a length ahead of you, where you can see it)
				c.z += this.v * dt + (this.dist + CAR_FRONT - PLAYER_LEN + 2.2 - c.z) * Math.min(1, dt * 4);
				// (it eases back out to stand beside you, never on top of you)
				const side = Math.sign(c.x - this.x) || 1;
				c.x += (this.x + side * 1.15 - c.x) * Math.min(1, dt * 5);
				c.vx = 0;
			}
			if (this.hold >= BUST_HOLD) this.#release();
			return;
		}
		if (this.trip && this.crashed) {
			// a trip: in the wreck for a moment, then back on the road (the police pull up, but a crash is not a fine)
			this.hold += dt;
			this.hand = false;
			this.skid = Math.max(0, this.skid - dt * 4);
			this.yaw *= Math.max(0, 1 - dt * 6);
			const c = this.cop;
			if (c && !c.gone) {
				// (the patrol car pulls up beside the wreck)
				const rear = this.dist + CAR_FRONT - PLAYER_LEN;
				c.v = Math.max(0, Math.min(c.v, (rear - 0.2 - c.z) * 3));
				c.z += c.v * dt;
				this.#copUnstick(c);
			}
			if (this.hold >= WRECK_HOLD) this.#respawn();
			return;
		}
		this.safeT = Math.max(0, this.safeT - dt);
		if (this.crashed || this.finished) {
			// after a crash the car stands in the wreck (the traffic drives off); after the finish it keeps rolling
			// (the diesel delivered: you stay parked behind him)
			this.v = this.crashed || this.rescued ? 0 : Math.max(V0, this.v - 20 * dt);
			this.dist += this.v * dt;
			// (delivered: you roll slowly up to stand right behind his car, where you can see it)
			if (this.rescued && this.mate) this.dist += (this.mate.z - CAR_FRONT - 2.5 - this.dist) * Math.min(1, dt * 1.6);
			this.hold += dt;
			this.hand = false;
			this.skid = Math.max(0, this.skid - dt * 4);
			this.yaw *= Math.max(0, 1 - dt * 6);
			if (this.mate) this.mate.hitT += dt;
			if (this.hold >= (this.crashed ? CRASH_HOLD : this.rescued ? SAVED_HOLD : FINISH_HOLD)) this.ended = true;
			return;
		}
		const want = (right ? 1 : 0) - (left ? 1 : 0);
		const vmax = this.trip ? TRIP_VMAX : VMAX;
		// the handbrake: one pull lasts HB_MAX (then the wheels roll again until you let go and pull again).
		// On a trip you drift for as long as you hold it (2026-12-02, the user: "vill kunna sladda på t.ex. motorvägen")
		const pulled = hand && this.v > 8 && (this.trip !== null || this.handT < HB_MAX);
		if (hand) this.handT += dt;
		else this.handT = 0;
		if (pulled) {
			if (this.v > HB_MIN) this.v = Math.max(HB_MIN, this.v - HB_DECEL * dt);
			// little grip: it slides on, and the key swings it harder than normal steering
			const acc = want ? 26 : 3;
			this.vx += Math.max(-acc * dt, Math.min(acc * dt, want * STEER * HB_STEER - this.vx));
			if (this.trip || Math.abs(this.vx) > 1.5) this.driftT += dt;
			// the side the tail hangs out on: the way you steer, else the way it was already going
			this.slideSide = want || this.slideSide || Math.sign(this.vx) || 1;
		} else {
			if (this.hand && this.driftT >= DRIFT_MIN) {
				// let go after a slide: drift cash and the speed comes back with a kick
				const n = this.trip ? 0 : Math.min(25, Math.round(4 + this.driftT * 12));
				this.cashTaken += n;
				this.lastDrift = n;
				this.driftShow = 0;
				this.v = Math.min(vmax, this.v + DRIFT_KICK);
				this.events.push({ t: 'drift', n });
				if (n) this.events.push({ t: 'cash', n });
			}
			this.driftT = 0;
			if (this.brake) {
				// the brake: down to a stop, then (still held) it backs up slowly
				this.v = this.v > 0.5 ? Math.max(0, this.v - BRAKE_DECEL * dt) : Math.max(REVERSE_V, this.v - 14 * dt);
			} else if (this.trip && !this.gas && Math.abs(this.v) < 1 && Math.abs(this.x) >= SHOULDER_IN) {
				// stopped on the hard shoulder: it just stands there
				this.v = 0;
			} else if (this.v < 0) this.v = Math.min(0, this.v + 30 * dt) + (this.v > -0.5 ? LAUNCH * dt : 0);
			else if (this.gas) this.v = Math.min(TRIP_BOOST, this.v + (this.v < V0 ? LAUNCH : GAS_ACC) * dt);
			else if (this.v > vmax) this.v = Math.max(vmax, this.v - 16 * dt);
			else this.v = Math.min(vmax, this.v + (this.v < V0 ? LAUNCH : ACCEL) * dt);
			// (slow or standing still the wheel turns the car less)
			const grip = Math.min(1, Math.abs(this.v) / 30);
			this.vx += Math.max(-STEER_ACC * dt, Math.min(STEER_ACC * dt, want * STEER * grip - this.vx));
		}
		this.hand = pulled;
		if (!pulled) this.slideSide = 0;
		// (a trip: the tail stays out while you hold it, further the longer the drift, also along the road's edge or
		// straight down a lane; steer the other way and it flicks across)
		const tail = !pulled
			? 0
			: this.trip
				? Math.max(-0.55, Math.min(0.55, this.slideSide * (0.32 + Math.min(0.2, this.driftT * 0.1)) + this.vx * 0.02))
				: Math.max(-0.55, Math.min(0.55, (want || Math.sign(this.vx)) * 0.32 + this.vx * 0.04));
		this.yaw += (tail - this.yaw) * Math.min(1, dt * (pulled ? 7 : 9));
		this.skid += ((pulled && this.v > 30 ? Math.min(1, 0.45 + Math.abs(this.vx) / 9) : 0) - this.skid) * Math.min(1, dt * 10);
		this.x += this.vx * dt;
		// (a trip: the exit lane widens the road on its side for a while)
		const wider = this.trip ? rampWidth(this.at, this.exitAt) * (RAMP_X + 0.3 - ROAD_EDGE) : 0;
		const edgeR = this.trip ? Math.max(SHOULDER_X, ROAD_EDGE + (this.exitSide > 0 ? wider : 0)) : ROAD_EDGE;
		const edgeL = this.trip ? Math.max(SHOULDER_X, ROAD_EDGE + (this.exitSide < 0 ? wider : 0)) : ROAD_EDGE;
		if (this.x > edgeR) {
			this.x = edgeR;
			this.vx = Math.min(0, this.vx);
		} else if (this.x < -edgeL) {
			this.x = -edgeL;
			this.vx = 0;
		}
		const fromFront = this.dist + CAR_FRONT;
		this.dist += this.v * dt;
		const front = this.dist + CAR_FRONT, rear = front - PLAYER_LEN;
		for (const c of this.traffic) {
			if (c.passed) {
				// (a trip: what you passed can still be hit: you brake, back into it, or it comes past you again)
				if (!this.trip) continue;
				if (c.z >= front) {
					c.passed = false;
					c.gap = 9;
					c.close = false;
					continue;
				}
				if (!(front > c.z && rear < c.z + c.len) || this.safeT > 0) continue;
				const backInto = fromFront - PLAYER_LEN >= c.z + c.len - 0.6;
				if (Math.abs(this.x - c.x) < hitWidth(c, front - c.z, backInto)) {
					this.#wreck(c, false, backInto);
					return;
				}
				continue;
			}
			const side = front > c.z && rear < c.z + c.len;
			const dx = Math.abs(this.x - c.x);
			const rearEnd = fromFront <= c.z + 0.6;
			if (side && dx < hitWidth(c, front - c.z, rearEnd)) {
				if (this.trip) {
					// (just back on the road: nothing touches you)
					if (this.safeT > 0) continue;
					this.#wreck(c, rearEnd);
					return;
				}
				this.spinDir = spinWay(this.x, c.x, this.vx);
				this.crashed = true;
				this.hit = c;
				// ran into its back: show the car right behind it
				if (rearEnd) this.dist = c.z - CAR_FRONT - 0.3;
				this.v = 0;
				this.vx = 0;
				this.events.push({ t: 'crash' });
				return;
			}
			if (side) {
				c.gap = Math.min(c.gap, dx);
				// a real squeeze: pays double
				if (dx < CLOSE) c.close = true;
			}
			if (rear >= c.z + c.len) {
				c.passed = true;
				if (c.gap < NEAR && !c.dented) {
					const n = this.#near(NEAR_CASH, !!c.close);
					this.lastRival = '';
					this.events.push({ t: 'near', combo: this.combo, n, close: !!c.close });
					if (n) this.events.push({ t: 'cash', n });
				} else this.events.push({ t: 'pass' });
			}
		}
		// the rivals: a touch is a bump (speed and the combo gone, never a crash); a close pass pays extra
		for (const r of this.rivals) {
			const side = front > r.z && rear < r.z + RIVAL_LEN;
			const dx = Math.abs(this.x - r.x);
			if (side && dx < SIDE_HIT) {
				const behindIt = front - r.z < 1.2, itBehind = r.z + RIVAL_LEN - rear < 1.2;
				if (behindIt) {
					this.dist = r.z - CAR_FRONT - 0.05;
					this.v = Math.max(HB_MIN - 10, Math.min(this.v, r.v) - BUMP_LOSS * 0.5);
				} else if (itBehind) {
					r.z = rear - RIVAL_LEN - 0.05;
					r.v = Math.min(r.v, this.v) - 6;
				} else {
					// side by side: it gets shoved away (you hold your line)
					const away = Math.sign(r.x - this.x) || 1;
					r.x = Math.max(-ROAD_EDGE, Math.min(ROAD_EDGE, this.x + away * (SIDE_HIT + 0.05)));
					r.vx = away * 3;
					this.v = Math.max(HB_MIN - 10, this.v - BUMP_LOSS);
				}
				this.#unstick(r);
				r.bumped = true;
				r.beside = true;
				if (this.bumpT > 0.5) {
					this.combo = 0;
					this.nearT = 99;
					this.events.push({ t: 'bump' });
				}
				this.bumpT = 0;
				continue;
			}
			if (side) {
				r.beside = true;
				r.gap = Math.min(r.gap, dx);
				if (dx < CLOSE && !r.bumped) r.close = true;
			} else if (r.beside) {
				// it's past (or you are): paid if it was close and clean
				if (!r.bumped && r.gap < RIVAL_NEAR && this.t > 2.5) {
					const n = this.#near(RIVAL_CASH, r.close);
					this.lastRival = r.name;
					this.events.push({ t: 'rival', combo: this.combo, n, name: r.name, close: r.close }, { t: 'cash', n });
				}
				r.beside = false;
				r.gap = 9;
				r.bumped = false;
				r.close = false;
			}
		}
		if (this.trip) {
			this.#copStep(dt);
			if (this.busted) return;
			if (this.mate && this.#mateStep(dt, fromFront, front, rear)) return;
			if (this.trip.mate?.rescue) return;
			const left = this.exitAt - this.at;
			if (this.trip.free) {
				// a free drive: no navigator; an exit to a hidden spot now and then (take it or drive on)
				if (left <= 0) {
					if (this.x * this.exitSide >= RAMP_IN) {
						this.exiting = true;
						this.hold = 0;
					} else {
						this.exitAt += FREE_GAP + this.#tr() * FREE_GAP_RND;
						this.#pickSpot();
					}
				}
				return;
			}
			// the navigator: the route, "in 300 metres", "now"; at the exit you are in its lane or you have missed it
			if (this.#said === 0 && this.t > 1.1) {
				this.#said = 1;
				if (!this.missed) this.#nav('start');
			}
			if (this.#said < 2 && left < NAV_SOON) {
				this.#said = 2;
				this.#nav('soon');
			}
			if (this.#said < 3 && left < NAV_NOW) {
				this.#said = 3;
				this.#nav('now');
			}
			if (left <= 0) {
				if (this.x * this.exitSide >= RAMP_IN) {
					this.exiting = true;
					this.hold = 0;
					this.#nav('exit');
				} else {
					this.missed++;
					this.exitAt += EXIT_GAP;
					this.#said = 1;
					this.#nav('miss');
				}
			}
			return;
		}
		if (this.dist >= RUN_LENGTH) {
			this.finished = true;
			this.events.push({ t: 'finish' });
		}
	}
}

/** a driver that follows the navigator's line (for the tests): careful in the traffic, then over to the exit */
export function tripSteer(run: CarRun): { left: boolean; right: boolean } {
	if (run.exitAt - run.at > NAV_SOON - 40) return carefulSteer(run);
	const target = run.exitSide * guideX(run.at + 6, run.exitAt);
	const d = target - run.x;
	return { left: d < -0.08, right: d > 0.08 };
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

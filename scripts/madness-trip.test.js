// Abscars Madness: a trip on the highway (carRun.ts "A TRIP", trips.ts): the navigator's line, the exit on the
// right, a crash that only holds you up (back on the road), the next exit after a miss, the places you can drive to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUST_HOLD, CHASE_T, CarRun, FINE, HIT, RIVAL_LEN, SAFE_T, WRECK_HOLD, EXIT_GAP, guideX, makeTraffic, NAV_SOON, RAMP_IN, RAMP_X, rampWidth, rampX, ROAD_EDGE, TRIP_EXIT, TRIP_VMAX, tripSteer } from '../src/lib/mayhem/carRun.ts';
import { canSkip, cleanTrips, CRUISE, HOME, listed, markSeen, PLACES, placeOf, planTo } from '../src/lib/mayhem/trips.ts';
import { SHOULDER_X, SHOULDER_IN } from '../src/lib/mayhem/carRun.ts';
import { COP_VMAX, FREE_FIRST, FREE_SPOTS, LOSE_GAP, RAMP_IN as IN, REVERSE_V, TRIP_BOOST } from '../src/lib/mayhem/carRun.ts';

const PLAN = { place: 'skeddbar', name: 'Skeddbar', police: 'never' };
const CHASE = { place: 'skeddbar', name: 'Skeddbar', police: 'always' };

function drive(run, steer, max = 90) {
	const said = [];
	for (let i = 0; i < max * 60 && !run.ended; i++) {
		const s = steer(run);
		run.step(1 / 60, s.left, s.right);
		for (const e of run.events) {
			if (e.t === 'nav') said.push(e.k);
			assert.notEqual(e.t, 'cash');
		}
	}
	return { said };
}

test('a trip: thinner traffic, nobody racing, never any cash', () => {
	for (let seed = 1; seed < 30; seed++) {
		const run = new CarRun(seed, PLAN);
		assert.equal(run.rivals.length, 0);
		assert.ok(run.traffic.length < makeTraffic(seed).length);
		assert.ok(run.traffic.length > 15, `seed ${seed}: ${run.traffic.length} cars`);
		assert.equal(run.exitAt, TRIP_EXIT);
	}
	// the special is untouched: three rivals, the full traffic
	const race = new CarRun(7);
	assert.equal(race.trip, null);
	assert.equal(race.rivals.length, 3);
	assert.equal(race.traffic.length, makeTraffic(7).length);
});

test('following the white line takes the exit: route, "in 300 metres", "now", arrived', () => {
	for (let seed = 1; seed <= 60; seed++) {
		const run = new CarRun(seed, PLAN);
		const { said } = drive(run, tripSteer);
		assert.ok(run.ended && run.won, `seed ${seed}: never arrived`);
		assert.equal(run.missed, 0, `seed ${seed}: missed the exit`);
		assert.deepEqual(said, ['start', 'soon', 'now', 'exit'], `seed ${seed}`);
		assert.equal(run.cashTaken, 0);
		assert.ok(run.v <= TRIP_VMAX + 0.01);
		// a short drive: 12 to 25 seconds
		assert.ok(run.t > 12 && run.t < 25, `seed ${seed}: took ${run.t.toFixed(1)} s`);
		// it rolled off to the right, clear of the road
		assert.ok(run.x > RAMP_X, `seed ${seed}: x ${run.x}`);
	}
});

test('never steering: crashes never end the trip, the exit is missed and the next one comes', () => {
	const none = () => ({ left: false, right: false });
	let dented = 0;
	for (let seed = 1; seed <= 25; seed++) {
		const run = new CarRun(seed, PLAN);
		const said = [];
		for (let i = 0; i < 40 * 60; i++) {
			run.step(1 / 60, false, false);
			for (const e of run.events) if (e.t === 'nav') said.push(e.k);
			assert.ok(!run.ended && !run.finished);
		}
		if (run.wrecks) dented++;
		assert.ok(run.missed >= 2, `seed ${seed}: missed ${run.missed}`);
		assert.equal(run.exitAt, TRIP_EXIT + run.missed * EXIT_GAP);
		assert.equal(said[0], 'start');
		assert.equal(said.filter((k) => k === 'miss').length, run.missed);
		// every exit is announced again
		assert.ok(said.filter((k) => k === 'soon').length >= run.missed);
		assert.ok(Math.abs(run.x) <= ROAD_EDGE + 0.001);
		void none;
	}
	assert.ok(dented > 5, `only ${dented} of 25 straight drives crashed`);
});

test('after a miss the next exit can still be taken', () => {
	const run = new CarRun(3, PLAN);
	// stay left past the first exit, then follow the line
	const { said } = drive(run, (r) => (r.missed ? tripSteer(r) : { left: r.x > -1.5, right: false }));
	assert.equal(run.missed, 1);
	assert.ok(run.won);
	assert.deepEqual(said.slice(-3), ['soon', 'now', 'exit']);
});

test('a crash: stopped in the wreck, then back on the road in a free lane, untouchable for a moment', () => {
	for (const seed of [3, 11, 19, 27]) {
		const run = new CarRun(seed, PLAN);
		const ev = [];
		for (let i = 0; i < 30 * 60 && !run.wrecks; i++) {
			run.step(1 / 60, false, false);
			ev.push(...run.events.map((e) => e.t));
		}
		assert.equal(run.wrecks, 1, `seed ${seed}`);
		assert.ok(run.crashed && run.v === 0 && ev.includes('crash'));
		// it stands still for WRECK_HOLD (the keys do nothing), then it respawns
		const d0 = run.dist;
		let back = false;
		for (let i = 0; i < Math.ceil(WRECK_HOLD * 60) + 2; i++) {
			run.step(1 / 60, true, false);
			if (run.events.some((e) => e.t === 'respawn')) {
				back = true;
				break;
			}
			assert.equal(run.dist, d0);
		}
		assert.ok(back && !run.crashed && !run.ended, `seed ${seed}: not back`);
		assert.ok(run.v > 40 && run.safeT > SAFE_T - 0.1);
		assert.ok(Number.isInteger(run.x), 'in a lane');
		// nothing beside or right in front of it where it came back
		const front = run.dist + 5.2;
		for (const c of run.traffic) assert.ok(!(c.z < front + 5 && c.z + c.len > front - 2.6 - 1 && Math.abs(c.x - run.x) < 0.9), `seed ${seed}: came back into a car`);
		// while it blinks nothing can crash it
		const w = run.wrecks;
		for (let i = 0; i < SAFE_T * 60 - 3; i++) run.step(1 / 60, false, false);
		assert.equal(run.wrecks, w);
	}
});

test('the exit lane: only there near the exit, the line leads into it and down the ramp', () => {
	const e = TRIP_EXIT;
	assert.equal(rampWidth(e - 200, e), 0);
	assert.equal(rampWidth(e - 30, e), 1);
	assert.equal(rampWidth(e + 40, e), 1);
	assert.equal(rampWidth(e + 400, e), 0);
	assert.equal(rampX(e - 10, e), RAMP_X);
	assert.ok(rampX(e + 100, e) > RAMP_X + 3);
	// the line: the middle lane, the right lane well before the exit, in the exit lane at the exit
	assert.equal(guideX(e - NAV_SOON - 50, e), 0);
	assert.equal(guideX(e - 150, e), 2);
	assert.ok(guideX(e - 1, e) >= RAMP_IN);
	// it never jumps sideways (the same slope a car can follow)
	for (let d = e - NAV_SOON - 20; d < e + 120; d += 1) assert.ok(Math.abs(guideX(d + 1, e) - guideX(d, e)) < 0.2, `jump at ${d - e}`);
	// outside the exit lane's stretch you get no further than the hard shoulder
	const run = new CarRun(5, PLAN);
	for (let i = 0; i < 4 * 60; i++) run.step(1 / 60, false, true);
	assert.ok(run.x > ROAD_EDGE && run.x <= SHOULDER_X + 0.001);
	// (the car special keeps its narrow road)
	const race = new CarRun(5);
	for (let i = 0; i < 4 * 60; i++) race.step(1 / 60, false, true);
	assert.ok(race.x <= ROAD_EDGE + 0.001);
});

test('places: ids are unique, home is not a destination, fast travel only after a real drive', () => {
	const ids = PLACES.map((p) => p.id);
	assert.equal(new Set(ids).size, ids.length);
	assert.ok(!ids.includes(HOME.id));
	assert.ok(ids.includes('skeddbar'));
	for (const p of PLACES) {
		assert.ok(p.name.length <= 16, `${p.id}: the name must fit the road sign`);
		assert.ok(p.blurb && p.hello);
		assert.deepEqual(planTo(p), { place: p.id, name: p.name, ...(p.left ? { left: true } : {}) });
		assert.equal(placeOf(p.id), p);
	}
	assert.equal(placeOf('hq'), HOME);
	assert.equal(placeOf('nowhere'), null);
	let s = cleanTrips(null);
	assert.deepEqual(s, { v: 1, seen: [] });
	assert.equal(canSkip(s, 'skeddbar'), false);
	s = markSeen(s, 'skeddbar');
	assert.equal(canSkip(s, 'skeddbar'), true);
	assert.equal(markSeen(s, 'skeddbar'), s);
	assert.equal(markSeen(s, 'nowhere'), s);
	// junk in storage is cleaned, known places are kept
	assert.deepEqual(cleanTrips({ seen: ['skeddbar', 'skeddbar', 7, 'x'] }), { v: 1, seen: ['skeddbar'] });
	assert.deepEqual(cleanTrips('junk'), { v: 1, seen: [] });
});

// ---------- the police ----------

/** steps a run and gathers what the police said */
function chase(run, steer, max = 90) {
	const said = [];
	let fine = 0;
	for (let i = 0; i < max * 60 && !run.ended; i++) {
		const s = steer(run);
		run.step(1 / 60, s.left, s.right, s.hand ?? false);
		for (const e of run.events) {
			if (e.t === 'cop') said.push(e.k);
			if (e.t === 'fine') fine += e.n;
		}
		const c = run.cop;
		// while it chases, the patrol car is never inside a traffic car
		if (c && !c.gone && !run.busted && !run.crashed && !run.exiting)
			for (const t of run.traffic) assert.ok(!(c.z < t.z + t.len - 0.01 && c.z + RIVAL_LEN > t.z + 0.01 && Math.abs(c.x - t.x) < HIT - 0.01), 'the patrol car is inside traffic');
	}
	return { said, fine };
}

test('the police: never when switched off, by chance otherwise, at most one chase a trip', () => {
	let chases = 0;
	for (let seed = 1; seed <= 200; seed++) {
		const off = new CarRun(seed, PLAN);
		const a = chase(off, tripSteer);
		assert.deepEqual(a.said, [], `seed ${seed}`);
		assert.equal(off.fines, 0);
		const run = new CarRun(seed, { place: 'skeddbar', name: 'Skeddbar' });
		const b = chase(run, tripSteer);
		assert.ok(run.ended && run.won, `seed ${seed}: the trip must still end`);
		const on = b.said.filter((k) => k === 'on').length;
		assert.ok(on <= 1, `seed ${seed}: ${on} chases`);
		if (on) chases++;
		assert.equal(b.fine, run.fines * FINE);
	}
	// a quarter of the trips, plus some after a crash
	assert.ok(chases > 30 && chases < 110, `${chases} of 200 trips had a chase`);
});

test('the police: a driver who ignores them is pulled over, fined once, and still arrives', () => {
	let busted = 0;
	for (let seed = 1; seed <= 40; seed++) {
		const run = new CarRun(seed, CHASE);
		// (holds the lane while they are on it: no steering, no brake)
		const { said, fine } = chase(run, (r) => (r.cop && !r.cop.gone ? { left: false, right: false } : tripSteer(r)));
		assert.ok(run.won, `seed ${seed}`);
		assert.equal(said[0], 'on');
		assert.ok(run.fines <= 1);
		assert.equal(fine, run.fines * FINE);
		if (run.fines) {
			busted++;
			assert.deepEqual(said.slice(0, 3), ['on', 'busted', 'free'], `seed ${seed}`);
		} else assert.ok(said.includes('lost'), `seed ${seed}: ${said}`);
		assert.ok(!run.cop || run.cop.gone, 'the patrol car has given up by the end');
	}
	// (many of them crash into the traffic instead, and a crash is not a fine)
	assert.ok(busted >= 8, `only ${busted} of 40 drivers who ignored the police were caught`);
});

test('the police: pulled over = you stand still for a moment with the patrol car beside you, then roll on untouchable', () => {
	let run = null;
	for (let seed = 1; seed < 20 && !run?.busted; seed++) {
		run = new CarRun(seed, CHASE);
		for (let i = 0; i < 60 * 60 && !run.busted && !run.ended; i++) {
			const s = tripSteer(run);
			run.step(1 / 60, s.left, s.right);
		}
	}
	assert.ok(run.busted && run.cop);
	for (let i = 0; i < 90; i++) run.step(1 / 60, true, false);
	assert.ok(run.v < 1, 'stopped');
	assert.ok(Math.abs(run.cop.z - (run.dist + 5.2 - 2.6)) < 2.5, 'the patrol car stands beside you');
	let fine = 0;
	for (let i = 0; i < BUST_HOLD * 60 && run.busted; i++) {
		run.step(1 / 60, false, false);
		for (const e of run.events) if (e.t === 'fine') fine += e.n;
	}
	assert.ok(!run.busted && run.fines === 1 && fine === FINE);
	assert.equal(run.cop, null);
	assert.ok(run.safeT > SAFE_T - 0.1);
});

/** a driver who watches the mirror: keeps away from the patrol car's side, brakes it past when pinned at the edge */
function dodger(run) {
	const base = tripSteer(run);
	const c = run.cop;
	if (!c || c.gone || run.exitAt - run.at < 110) return base;
	const front = run.dist + 5.2, rear = front - 2.6;
	const beside = c.z < front + 0.5 && c.z + RIVAL_LEN > rear - 0.5;
	if (!beside) return base;
	// it is turning in (or about to): a lane away if there is room on that side, else the handbrake
	const away = Math.sign(run.x - c.x) || 1;
	const room = away > 0 ? 2.4 - run.x : run.x + 2.4;
	if (c.ramX === null && c.besideT < 0.45) return { left: false, right: false };
	// (only into a lane with no traffic beside or just ahead of you)
	const lane = run.x + away * 1.1;
	const open = room > 1 && run.traffic.every((t) => t.z > front + 12 || t.z + t.len < rear - 1 || (Math.abs(t.x - lane) > 1 && Math.abs((t.to ?? t.x) - lane) > 1));
	return open ? { left: away < 0, right: away > 0 } : { left: false, right: false, hand: true };
}

test('the police can be shaken off: keeping away and braking them past gets most drivers through unfined', () => {
	let clean = 0, lost = 0;
	for (let seed = 1; seed <= 40; seed++) {
		const run = new CarRun(seed, CHASE);
		const { said } = chase(run, dodger);
		assert.ok(run.won, `seed ${seed}`);
		if (!run.fines) clean++;
		if (said.includes('lost')) lost++;
		assert.ok(run.chaseT <= CHASE_T + 0.1);
	}
		// (a simple bot: it sometimes steers into them or into the traffic; a touch is a fine)
	assert.ok(clean >= 18, `only ${clean} of 40 dodging drivers got away`);
	assert.ok(lost >= 18);
});

test('the police on an empty road: hold your lane and they have you within seconds; one lane away in time and they miss', () => {
	for (let seed = 1; seed <= 20; seed++) {
		const run = new CarRun(seed, CHASE);
		run.traffic = [];
		run.stream = false;
		for (let i = 0; i < 60 * 60 && !run.cop; i++) run.step(1 / 60, false, false);
		assert.ok(run.cop, 'they turn up');
		for (let i = 0; i < 7 * 60 && !run.busted; i++) run.step(1 / 60, false, false);
		assert.ok(run.busted, `seed ${seed}: not caught after ${run.chaseT.toFixed(1)} s`);
		assert.ok(run.chaseT < 7);
	}
	// the swerve is committed: step a lane away as it turns in and it misses
	const run = new CarRun(2, CHASE);
	run.traffic = [];
		run.stream = false;
	for (let i = 0; i < 60 * 60 && !(run.cop && run.cop.ramX !== null); i++) run.step(1 / 60, false, false);
	const c = run.cop;
	assert.ok(c && c.ramX !== null && !run.busted);
	const away = Math.sign(run.x - c.x) || 1;
	for (let i = 0; i < 30 && run.cop?.ramX !== null; i++) run.step(1 / 60, away < 0, away > 0);
	assert.ok(!run.busted, 'dodged the swerve');
});

test('on a trip a drift lasts as long as you hold the handbrake, and flicks across when you steer the other way', async () => {
	const { slideDeg } = await import('../src/lib/mayhem/carSpin.ts');
	const run = new CarRun(11, { place: 'skeddbar', name: 'Skeddbar', police: 'never' });
	run.traffic = [];
		run.stream = false;
	for (let i = 0; i < 4 * 60; i++) run.step(1 / 60, false, false);
	// five seconds held (far longer than one pull in the car special): still sliding, the tail well out to the left (away from the exit lane)
	for (let i = 0; i < 5 * 60; i++) run.step(1 / 60, i < 30, false, true);
	assert.ok(run.hand, 'still drifting');
	assert.ok(run.yaw < -0.4, `tail out ${run.yaw.toFixed(2)}`);
	assert.ok(slideDeg(run.yaw, run.vx) < -30, 'the car shows its flank');
	assert.ok(run.skid > 0.3, 'tyres smoking');
	// steer right without letting go: it flicks to the other side
	for (let i = 0; i < 40; i++) run.step(1 / 60, false, true, true);
	assert.ok(run.yaw > 0.3, `flicked ${run.yaw.toFixed(2)}`);
	// let go: it straightens and picks the speed back up
	const v = run.v;
	for (let i = 0; i < 90; i++) run.step(1 / 60, false, false, false);
	assert.ok(!run.hand && Math.abs(run.yaw) < 0.05);
	assert.ok(run.v > v, 'a kick of speed');
});

// ---------- 2026-12-04: the night drive (gas / brake / back up, "Just go for a drive", hidden spots, ways to lose the police) ----------
const FREE = { place: 'cruise', name: 'Just driving', free: true, police: 'never' };

test('gas, brake and backing up: the gas goes past the cruise, the brake stops, held at a stop it backs up', () => {
	const run = new CarRun(4, PLAN);
	run.traffic = [];
	run.stream = false;
	for (let i = 0; i < 20 * 60; i++) run.step(1 / 60, false, false);
	assert.ok(Math.abs(run.v - TRIP_VMAX) < 0.01, `cruises at the trip speed (${run.v})`);
	for (let i = 0; i < 6 * 60; i++) run.step(1 / 60, false, false, false, true);
	assert.ok(run.v > TRIP_VMAX + 20 && run.v <= TRIP_BOOST, `gas: ${run.v.toFixed(1)}`);
	for (let i = 0; i < 4 * 60; i++) run.step(1 / 60, false, false);
	assert.ok(run.v < TRIP_BOOST - 20, 'let go and it rolls back down');
	for (let i = 0; i < 2 * 60; i++) run.step(1 / 60, false, false, false, false, true);
	assert.ok(run.v <= 0, 'stopped');
	const d = run.dist;
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false, false, false, true);
	assert.ok(run.v < -5 && run.v >= REVERSE_V && run.dist < d - 5, 'backing up');
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false);
	assert.ok(run.v > 30, 'let go and it drives off again');
	// (the car special has no gas or brake)
	const race = new CarRun(4);
	for (let i = 0; i < 60; i++) race.step(1 / 60, false, false, false, false, true);
	assert.ok(race.v > 40);
});

test('the traffic never drives through you: standing on the brake for half a minute it queues and goes round', () => {
	for (let seed = 1; seed <= 12; seed++) {
		const run = new CarRun(seed, FREE);
		for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false);
		const w = run.wrecks;
		for (let i = 0; i < 30 * 60; i++) run.step(1 / 60, false, false, false, false, i < 40 * 60 && run.v > 0);
		assert.equal(run.wrecks, w, `seed ${seed}: hit while standing still`);
		// nothing stands inside you
		const front = run.dist + 5.2;
		for (const c of run.traffic) assert.ok(!(c.z < front && c.z + c.len > front - 2.6 && Math.abs(c.x - run.x) < 0.4), `seed ${seed}: a car inside you`);
		// some of it came up from behind and went round you
		assert.ok(run.traffic.some((c) => c.z > front + 10 && c.passed === false), `seed ${seed}`);
	}
});

test('just go for a drive: no navigator, no end, exits to hidden spots now and then; keep right and you get there', () => {
	for (let seed = 1; seed <= 20; seed++) {
		const run = new CarRun(seed, FREE);
		assert.ok(run.exitAt >= FREE_FIRST && FREE_SPOTS.some((s) => s.id === run.exitTo));
		// stay in the left lanes for a minute: no words from the navigator, never ends, the exits keep coming
		const spots = new Set();
		for (let i = 0; i < 60 * 60; i++) {
			run.step(1 / 60, run.x > -1, false);
			spots.add(run.exitTo);
			for (const e of run.events) assert.notEqual(e.t, 'nav');
			assert.ok(!run.ended);
		}
		assert.ok(run.exitAt > FREE_FIRST + 900, `seed ${seed}: the next exit moved on (${run.exitAt})`);
		assert.equal(spots.size, 2, 'both spots come up');
	}
	// a careful driver who keeps right near an exit takes it and arrives at that spot
	let got = 0;
	for (let seed = 1; seed <= 30; seed++) {
		const run = new CarRun(seed, FREE);
		for (let i = 0; i < 90 * 60 && !run.ended; i++) {
			const near = run.exitAt - run.at < 300;
			const s = near ? { left: run.exitSide < 0 && run.x > -(IN + 0.4), right: run.exitSide > 0 && run.x < IN + 0.4 } : tripSteer(run);
			run.step(1 / 60, s.left, s.right);
		}
		if (run.won) {
			got++;
			assert.ok(placeOf(run.exitTo)?.hidden, `seed ${seed}: ${run.exitTo}`);
		}
	}
	assert.ok(got >= 20, `only ${got} of 30 took a free drive's exit`);
});

test('the hidden spots: on the navigator only once found; "Just go for a drive" is never stored', () => {
	const fresh = cleanTrips(null);
	assert.ok(!listed(fresh).some((p) => p.hidden));
	assert.ok(listed(fresh).some((p) => p.id === 'skeddbar'));
	for (const s of FREE_SPOTS) assert.ok(placeOf(s.id)?.hidden, s.id);
	const found = markSeen(fresh, 'stash');
	assert.ok(listed(found).some((p) => p.id === 'stash'));
	assert.ok(!listed(found).some((p) => p.id === 'smokespot'));
	assert.equal(markSeen(fresh, CRUISE.id), fresh);
	assert.equal(planTo(CRUISE).free, true);
	assert.ok(!planTo(PLACES[0]).free);
});

test('the stash: its exit is on the LEFT; the line, the ramp and the arrival all go left, keeping right misses it', () => {
	const stash = placeOf('stash');
	assert.ok(stash?.left);
	assert.equal(planTo(stash).left, true);
	assert.ok(!planTo(placeOf('smokespot')).left);
	assert.ok(FREE_SPOTS.find((s) => s.id === 'stash')?.left);
	for (let seed = 1; seed <= 30; seed++) {
		const run = new CarRun(seed, planTo(stash));
		run.trip.police = 'never';
		assert.equal(run.exitSide, -1);
		const { said } = drive(run, tripSteer);
		assert.ok(run.ended && run.won && run.missed === 0, `seed ${seed}: never took the left exit`);
		assert.deepEqual(said, ['start', 'soon', 'now', 'exit'], `seed ${seed}`);
		assert.ok(run.x < -RAMP_X, `seed ${seed}: rolled off to the left (x ${run.x})`);
	}
	// over on the right at the exit: missed
	const run = new CarRun(3, { ...planTo(stash), police: 'never' });
	run.traffic = [];
	run.stream = false;
	for (let i = 0; i < 30 * 60 && run.missed === 0; i++) run.step(1 / 60, false, run.x < 2);
	assert.equal(run.missed, 1);
	// the right-hand exits are still on the right
	assert.equal(new CarRun(3, PLAN).exitSide, 1);
});

test('the hard shoulder: steer out, brake to a stop, let go and it just stands there (hazards) until the gas', () => {
	for (let seed = 1; seed <= 12; seed++) {
		for (const side of [1, -1]) {
			const run = new CarRun(seed, { ...PLAN, police: 'never' });
			for (let i = 0; i < 2 * 60; i++) run.step(1 / 60, side < 0, side > 0);
			assert.ok(Math.abs(run.x) >= SHOULDER_IN, `seed ${seed}: out on the shoulder (${run.x})`);
			for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, side < 0, side > 0, false, false, run.v > 0);
			const w = run.wrecks, d = run.dist;
			// a whole minute standing still: never moves, nothing hits it, the traffic drives past
			for (let i = 0; i < 60 * 60; i++) {
				run.step(1 / 60, false, false);
				assert.ok(run.parked, `seed ${seed} side ${side}: rolled off at ${i}`);
			}
			assert.equal(run.dist, d);
			assert.equal(run.wrecks, w, `seed ${seed} side ${side}: hit while parked`);
			assert.ok(run.traffic.some((c) => c.z > d + 30 && !c.passed), 'the traffic goes past');
			// the gas drives off again
			for (let i = 0; i < 2 * 60; i++) run.step(1 / 60, false, false, false, true);
			assert.ok(run.v > 30 && !run.parked);
		}
	}
	// stopped in a lane it drives off by itself (as before)
	const run = new CarRun(2, { ...PLAN, police: 'never' });
	run.traffic = [];
	run.stream = false;
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false, false, false, run.v > 0);
	assert.ok(!run.parked);
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false);
	assert.ok(run.v > 30);
});

test('losing the police: floor it and they fall behind; lure their swerve into a car and they crash', () => {
	let lost = 0;
	for (let seed = 1; seed <= 20; seed++) {
		const run = new CarRun(seed, CHASE);
		run.traffic = [];
		run.stream = false;
		for (let i = 0; i < 60 * 60 && !run.cop; i++) run.step(1 / 60, false, false);
		assert.ok(run.cop);
		// full gas and weave away from their side: they can't keep up
		for (let i = 0; i < 12 * 60 && run.cop && !run.cop.gone && !run.busted; i++) {
			const away = run.cop.x > run.x ? -1 : 1;
			run.step(1 / 60, away < 0 && run.x > -2.2, away > 0 && run.x < 2.2, false, true);
			assert.ok(!run.cop || run.cop.v <= COP_VMAX + 0.01);
		}
		if (!run.fines && run.copK === 'lost' && run.chaseT < 11) lost++;
	}
	assert.ok(lost >= 14, `only ${lost} of 20 outran them`);
	void LOSE_GAP;
	// the swerve into a car beside them: out of the chase, never a fine
	const run = new CarRun(2, CHASE);
	run.traffic = [];
	run.stream = false;
	for (let i = 0; i < 60 * 60 && !(run.cop && run.cop.ramX !== null); i++) run.step(1 / 60, false, false);
	const c = run.cop;
	assert.ok(c && c.ramX !== null);
	run.traffic.push({ z: c.z + 2, len: 3, x: c.x + (run.x - c.x) * 0.3, lane: 0, kind: 'car', tone: 0, to: null, chg: -1, passed: true, gap: 9 });
	const said = [];
	for (let i = 0; i < 60; i++) {
		run.step(1 / 60, false, false);
		for (const e of run.events) if (e.t === 'cop') said.push(e.k);
	}
	assert.ok(said.includes('wreck'), `said ${said}`);
	assert.ok(!run.busted && run.fines === 0);
});

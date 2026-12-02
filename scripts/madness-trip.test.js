// Abscars Madness: a trip on the highway (carRun.ts "A TRIP", trips.ts): the navigator's line, the exit on the
// right, a crash that only holds you up (back on the road), the next exit after a miss, the places you can drive to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarRun, SAFE_T, WRECK_HOLD, EXIT_GAP, guideX, makeTraffic, NAV_SOON, RAMP_IN, RAMP_X, rampWidth, rampX, ROAD_EDGE, TRIP_EXIT, TRIP_VMAX, tripSteer } from '../src/lib/mayhem/carRun.ts';
import { canSkip, cleanTrips, HOME, markSeen, PLACES, placeOf, planTo } from '../src/lib/mayhem/trips.ts';

const PLAN = { place: 'skeddbar', name: 'Skeddbar' };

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
	// outside the exit lane's stretch you can't leave the road on the right
	const run = new CarRun(5, PLAN);
	for (let i = 0; i < 4 * 60; i++) run.step(1 / 60, false, true);
	assert.ok(run.x <= ROAD_EDGE + 0.001);
});

test('places: ids are unique, home is not a destination, fast travel only after a real drive', () => {
	const ids = PLACES.map((p) => p.id);
	assert.equal(new Set(ids).size, ids.length);
	assert.ok(!ids.includes(HOME.id));
	assert.ok(ids.includes('skeddbar'));
	for (const p of PLACES) {
		assert.ok(p.name.length <= 16, `${p.id}: the name must fit the road sign`);
		assert.ok(p.blurb && p.hello);
		assert.deepEqual(planTo(p), { place: p.id, name: p.name });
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

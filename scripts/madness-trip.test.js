// Abscars Madness: a trip on the highway (carRun.ts "A TRIP", trips.ts): the navigator's line, the exit on the
// right, dents instead of crashes, the next exit after a miss, the places you can drive to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarRun, EXIT_GAP, guideX, makeTraffic, NAV_SOON, RAMP_IN, RAMP_X, rampWidth, rampX, ROAD_EDGE, TRIP_EXIT, TRIP_VMAX, tripSteer } from '../src/lib/mayhem/carRun.ts';
import { canSkip, cleanTrips, HOME, markSeen, PLACES, placeOf, planTo } from '../src/lib/mayhem/trips.ts';

const PLAN = { place: 'skeddbar', name: 'Skeddbar' };

function drive(run, steer, max = 90) {
	const said = [];
	let bumps = 0;
	for (let i = 0; i < max * 60 && !run.ended; i++) {
		const s = steer(run);
		run.step(1 / 60, s.left, s.right);
		for (const e of run.events) {
			if (e.t === 'nav') said.push(e.k);
			if (e.t === 'bump') bumps++;
			assert.notEqual(e.t, 'crash');
			assert.notEqual(e.t, 'cash');
		}
	}
	return { said, bumps };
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

test('never steering: dents but no crash, the exit is missed and the next one comes', () => {
	const none = () => ({ left: false, right: false });
	let dented = 0;
	for (let seed = 1; seed <= 25; seed++) {
		const run = new CarRun(seed, PLAN);
		const said = [];
		for (let i = 0; i < 40 * 60; i++) {
			run.step(1 / 60, false, false);
			for (const e of run.events) if (e.t === 'nav') said.push(e.k);
			assert.ok(!run.crashed && !run.ended);
		}
		if (run.dents) dented++;
		assert.ok(run.missed >= 2, `seed ${seed}: missed ${run.missed}`);
		assert.equal(run.exitAt, TRIP_EXIT + run.missed * EXIT_GAP);
		assert.equal(said[0], 'start');
		assert.equal(said.filter((k) => k === 'miss').length, run.missed);
		// every exit is announced again
		assert.ok(said.filter((k) => k === 'soon').length >= run.missed);
		assert.ok(Math.abs(run.x) <= ROAD_EDGE + 0.001);
		void none;
	}
	assert.ok(dented > 5, `only ${dented} of 25 straight drives touched a car`);
});

test('after a miss the next exit can still be taken', () => {
	const run = new CarRun(3, PLAN);
	// stay left past the first exit, then follow the line
	const { said } = drive(run, (r) => (r.missed ? tripSteer(r) : { left: r.x > -1.5, right: false }));
	assert.equal(run.missed, 1);
	assert.ok(run.won);
	assert.deepEqual(said.slice(-3), ['soon', 'now', 'exit']);
});

test('a dent slows you down and shoves you clear', () => {
	const run = new CarRun(11, PLAN);
	let v0 = 0;
	for (let i = 0; i < 30 * 60 && !run.dents; i++) {
		v0 = run.v;
		run.step(1 / 60, false, false);
	}
	assert.ok(run.dents >= 1);
	assert.ok(run.v < v0);
	const front = run.dist + 5.2;
	for (const c of run.traffic) assert.ok(!(front > c.z + 0.31 && front - 2.6 < c.z + c.len && Math.abs(run.x - c.x) < 0.5), 'still inside a car');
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

// Abscars Madness: Soppatorsk på motorvägen (src/lib/mayhem/soppa.ts, carRun.ts "THE MATE", trips.ts). The mate's car
// stands on the hard shoulder on every trip while the quest is open, the drive to him is won by stopping behind his car
// in time, too slow and someone ploughs into it, and the stage only ever moves forward.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAR_FRONT, CarRun, RESCUE_T, RESCUE_ZONE } from '../src/lib/mayhem/carRun.ts';
import { cleanStage, MATE_PASS_AT, mateFor, rescuePlan, SOPPA_AT, soppaOpen } from '../src/lib/mayhem/soppa.ts';
import { cleanTrips, listed, markSeen, PLACES, planTo, POLAREN, setSoppa } from '../src/lib/mayhem/trips.ts';

/** an empty road (no traffic, no police) */
function road(plan) {
	const run = new CarRun(7, { ...plan, police: 'never' });
	run.traffic = [];
	run.stream = false;
	return run;
}
const DT = 1 / 60;
/** steer towards a lateral position */
const toward = (run, x) => ({ left: run.x > x + 0.08, right: run.x < x - 0.08 });

test('the stage: stored names only, forward only, never past an ending', () => {
	assert.equal(cleanStage('can'), 'can');
	assert.equal(cleanStage('nope'), undefined);
	assert.equal(soppaOpen(undefined), true);
	assert.equal(soppaOpen('late'), false);
	let s = cleanTrips(null);
	s = setSoppa(s, 'can');
	assert.equal(s.soppa, 'can');
	s = setSoppa(s, 'saved');
	assert.equal(s.soppa, 'saved');
	assert.equal(setSoppa(s, 'late'), s);
	assert.equal(setSoppa(s, 'can'), s);
	// the save keeps it (and old saves without it still load)
	assert.deepEqual(cleanTrips({ seen: ['skeddbar'], soppa: 'late' }), { v: 1, seen: ['skeddbar'], soppa: 'late' });
	assert.deepEqual(cleanTrips({ seen: [], soppa: 'x' }), { v: 1, seen: [] });
	assert.equal(markSeen(s, 'macken').soppa, 'saved');
});

test('Macken is on the navigator only while the quest is going; the mate on the road follows the stage', () => {
	const has = (s) => listed(s).some((p) => p.id === 'macken');
	assert.ok(PLACES.some((p) => p.id === 'macken'));
	assert.equal(has(cleanTrips(null)), true);
	assert.equal(has({ v: 1, seen: [], soppa: 'can' }), true);
	assert.equal(has({ v: 1, seen: [], soppa: 'saved' }), false);
	assert.deepEqual(mateFor(undefined), { at: MATE_PASS_AT });
	assert.deepEqual(mateFor('late'), { at: MATE_PASS_AT, wreck: true });
	assert.equal(mateFor('saved'), undefined);
	const sk = PLACES[0];
	assert.equal(planTo(sk).mate, undefined);
	assert.deepEqual(planTo(sk, { soppa: undefined }).mate, { at: MATE_PASS_AT });
	assert.deepEqual(planTo(POLAREN, { soppa: 'can' }), rescuePlan());
	// his car stands before any exit's lane opens (a trip's exit and a free drive's first one)
	assert.ok(MATE_PASS_AT + 40 < 620 - 95);
});

test('an ordinary trip drives past his car on the hard shoulder without touching it', () => {
	const run = road(planTo(PLACES[0], { soppa: undefined }));
	assert.ok(run.mate && !run.mate.wreck);
	for (let i = 0; i < 60 * 30 && !run.ended; i++) run.step(DT, false, false);
	assert.equal(run.wrecks, 0);
	assert.ok(run.dist > MATE_PASS_AT + 50);
});

test('driving into his car is a crash', () => {
	const run = road(planTo(PLACES[0], { soppa: undefined }));
	let crashed = false;
	for (let i = 0; i < 60 * 12 && !crashed; i++) {
		const s = toward(run, 3);
		run.step(DT, s.left, s.right);
		crashed = run.crashed;
	}
	assert.equal(crashed, true);
	assert.ok(Math.abs(run.dist + CAR_FRONT - run.mate.z) < 4);
});

test('the drive to him: stop on the hard shoulder behind his car in time = delivered', () => {
	const run = road(rescuePlan());
	assert.equal(run.exitAt, Number.POSITIVE_INFINITY);
	const events = [];
	for (let i = 0; i < 60 * 40 && !run.ended; i++) {
		const front = run.dist + CAR_FRONT;
		const left = run.mate.z - front;
		// floor it in the middle, over to the hard shoulder in good time, brake to stand a few metres behind him
		const s = left < 260 ? toward(run, 3) : toward(run, 0);
		const brake = left < 30 + run.v * 0.5;
		run.step(DT, s.left, s.right, false, !brake && left > 260, brake);
		events.push(...run.events);
	}
	assert.equal(run.rescued, true, `stopped ${run.mate.z - run.dist - CAR_FRONT} short, t ${run.t.toFixed(1)}`);
	assert.equal(run.late, false);
	assert.ok(events.some((e) => e.t === 'soppa' && e.k === 'saved'));
	assert.ok(run.ended);
	const gap = run.mate.z - run.dist - CAR_FRONT;
	assert.ok(gap >= -0.5 && gap <= RESCUE_ZONE, `gap ${gap}`);
	assert.ok(run.t < RESCUE_T);
});

test('too slow: someone ploughs into his car and the drive ends', () => {
	const run = road(rescuePlan());
	const events = [];
	// dawdle: pull onto the hard shoulder at once and stand there
	for (let i = 0; i < 60 * (RESCUE_T + 8) && !run.ended; i++) {
		const s = toward(run, 3);
		run.step(DT, s.left, s.right, false, false, run.t > 0.4);
		events.push(...run.events);
	}
	assert.equal(run.rescued, false);
	assert.equal(run.late, true);
	assert.equal(run.mate.wreck, true);
	assert.ok(events.some((e) => e.t === 'soppa' && e.k === 'late'));
	assert.ok(run.ended);
	assert.ok(SOPPA_AT > 1000);
});

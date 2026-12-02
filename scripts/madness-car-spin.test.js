// The pictures painted round a car (mayhem/carSpin.ts): which one a heading picks, how a slide and a wreck turn the
// car, the thrown parts, and that every angle / part in the data has its picture (and no stray files).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { SPIN_SETS, SPIN_PARTS, normDeg, spinFrame, slideDeg, SLIDE_MAX, wreckDeg, wreckSlide, wreckParts, WRECK_SPIN_T, WRECK_TURN } from '../src/lib/mayhem/carSpin.ts';
import { CAR_MODELS } from '../src/lib/mayhem/carModelsArt.ts';
import { CarRun, spinWay, WRECK_HOLD } from '../src/lib/mayhem/carRun.ts';

const DIR = new URL('../src/lib/assets/carspin/', import.meta.url);

test('every painted angle and wreck part has its picture, and nothing else lies there', () => {
	const ids = new Set(CAR_MODELS.map((m) => m.id));
	const want = new Set();
	for (const [id, set] of Object.entries(SPIN_SETS)) {
		assert.ok(ids.has(id), `${id} is a car model`);
		assert.equal(set[0], 0, `${id}: starts at the rear view`);
		assert.equal(set[set.length - 1], 180, `${id}: ends at the front`);
		for (let i = 1; i < set.length; i++) assert.ok(set[i] > set[i - 1] && set[i] - set[i - 1] <= 30, `${id}: steps of at most 30 degrees`);
		// (0 is the rear picture the car already has)
		for (const a of set) if (a > 0) want.add(`${id}-${a}.webp`);
		for (const p of SPIN_PARTS) want.add(`${id}-del-${p}.webp`);
	}
	for (const f of want) assert.ok(existsSync(new URL(f, DIR)), `${f} exists`);
	for (const f of readdirSync(DIR)) {
		assert.ok(want.has(f), `${f} is in the data`);
		assert.ok(statSync(new URL(f, DIR)).size <= 110 * 1024, `${f} stays small`);
	}
});

test('a heading picks the nearest picture, mirrored when the car has turned left', () => {
	const set = SPIN_SETS.v70p2;
	assert.deepEqual(spinFrame(set, 0), { a: 0, flip: false });
	assert.deepEqual(spinFrame(set, 6), { a: 0, flip: false });
	assert.deepEqual(spinFrame(set, 9), { a: 15, flip: false });
	assert.deepEqual(spinFrame(set, -9), { a: 15, flip: true });
	assert.deepEqual(spinFrame(set, 100), { a: 90, flip: false });
	assert.deepEqual(spinFrame(set, -178), { a: 180, flip: false });
	assert.deepEqual(spinFrame(set, 205), { a: 160, flip: true }, '205 = -155');
	// a picture that has not loaded is skipped
	assert.deepEqual(spinFrame(set, 16, (a) => a !== 15), { a: 30, flip: false });
	assert.equal(spinFrame(set, 16, () => false), null);
	assert.equal(normDeg(540), 180);
	assert.equal(normDeg(-190), 170);
});

test('a slide swings the tail out the way you steer, never into a spin', () => {
	assert.equal(slideDeg(0, 0), 0);
	assert.ok(slideDeg(0.32, 2) > 20, 'a handbrake pull to the right shows the flank');
	assert.ok(slideDeg(-0.32, -2) < -20);
	assert.ok(Math.abs(slideDeg(0, 3.5)) < 7.5, 'plain steering stays on the rear picture');
	assert.equal(slideDeg(5, 50), SLIDE_MAX);
});

test('a wreck spins round once it is hit and comes to rest', () => {
	assert.equal(wreckDeg(0, 1), 0);
	let last = 0;
	for (let t = 0.05; t <= WRECK_SPIN_T + 0.3; t += 0.05) {
		const d = wreckDeg(t, 1);
		assert.ok(d >= last, 'never turns back');
		last = d;
	}
	assert.equal(last, WRECK_TURN);
	assert.equal(wreckDeg(9, -1), -WRECK_TURN);
	assert.ok(WRECK_SPIN_T < WRECK_HOLD, 'it has stopped before a trip puts you back on the road');
	assert.ok(wreckSlide(9, -1) < 0 && wreckSlide(9, 1) > 0);
});

test('the thrown parts leave the car, land on the road and fade', () => {
	assert.equal(wreckParts(0, 1).length, 0);
	const mid = wreckParts(0.3, 1);
	assert.ok(mid.length >= 5);
	assert.ok(mid.some((p) => p.y > 0.2), 'in the air');
	for (const p of mid) assert.ok(SPIN_PARTS.includes(p.part));
	const late = wreckParts(1.1, 1);
	for (const p of late) assert.ok(p.y >= 0 && p.y < 0.5, 'down on the road');
	assert.ok(wreckParts(2, 1).every((p) => p.alpha === 0), 'gone');
	// the other way round is the mirror image
	const l = wreckParts(0.3, -1);
	mid.forEach((p, i) => assert.ok(Math.abs(p.x + l[i].x) < 1e-9));
});

test('a crash spins you toward the thing you hit', () => {
	assert.equal(spinWay(0, 1, 0), 1);
	assert.equal(spinWay(0, -1, 3), -1);
	assert.equal(spinWay(0, 0, -2), -1, 'dead centre: the way you were steering');
	assert.equal(spinWay(0, 0, 0), 1);
	const run = new CarRun(7);
	assert.ok(run.spinDir === 1 || run.spinDir === -1);
});

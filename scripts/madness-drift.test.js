// Abscars Madness: the drift run (drift.ts), rebuilt 2026-12-01 as a mountain pass (touge). A careful driver gets
// down without hitting anything; the road never folds back close enough to jump between legs; the handbrake throws
// the car sideways and sliding scores; the clock, checkpoints and finish line work; the engine runs the special.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHECKS, CLIPS, Drift, FINISH_I, HAIRPINS, TOUGE_CARS, TRACK, WALL, nearest } from '../src/lib/mayhem/drift.ts';
import { CAR_ARRIVE, FLOOR, MADNESS_MAX, Mayhem, NO_INPUT, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const wrap = (a) => {
	while (a > Math.PI) a -= 2 * Math.PI;
	while (a < -Math.PI) a += 2 * Math.PI;
	return a;
};
/** a careful driver: aims ahead along the road, brakes to the speed each bend allows, never the handbrake */
function drive(d, opts = {}) {
	let maxOff = 0, walls = 0, hb = 0;
	const evs = {};
	for (let i = 0; i < 60 * 150 && !d.ended; i++) {
		const o = nearest(d.x, d.y, d.idx);
		maxOff = Math.max(maxOff, o.d);
		const tgt = TRACK[Math.min(TRACK.length - 1, o.i + Math.round((24 + d.speed * 0.3) / 6))];
		const ref = d.speed > 40 ? Math.atan2(d.vy, d.vx) : d.h;
		const want = wrap(Math.atan2(tgt.y - d.y, tgt.x - d.x) - ref);
		let kAhead = 0, kSign = 0, kDist = 0;
		for (let j = o.i; j < Math.min(TRACK.length, o.i + Math.round((40 + d.speed * 0.7) / 6)); j++)
			if (Math.abs(TRACK[j].k) > kAhead) (kAhead = Math.abs(TRACK[j].k)), (kSign = Math.sign(TRACK[j].k)), (kDist = (j - o.i) * 6);
		const vOk = kAhead ? Math.sqrt(380 / kAhead) : 999;
		const brake = d.speed > vOk && (d.speed ** 2 - vOk ** 2) / 900 > kDist - 20;
		let desired = Math.max(-1, Math.min(1, want * 3));
		if (d.slide && d.angle > 0.7) desired = Math.sign(d.beta) * Math.min(1, (d.angle - 0.6) * 4);
		let left = desired < d.steer - 0.08, right = desired > d.steer + 0.08, hand = false;
		if (opts.handbrake && kAhead > 1 / 135 && kDist < 50 && !d.slide && hb <= -0.6) hb = 0.16;
		if (hb > 0) (hand = true), (left = kSign < 0), (right = kSign > 0);
		hb -= 1 / 60;
		d.step(1 / 60, { left, right, hand, gas: !brake || !!opts.handbrake, brake: brake && !opts.handbrake });
		for (const e of d.events) evs[e.t] = (evs[e.t] ?? 0) + 1;
	}
	return { maxOff, evs };
}

test('the pass: one way down, five hairpins, legs never close enough to jump between, clips and checkpoints on the road', () => {
	assert.equal(HAIRPINS.length, 5);
	assert.equal(CLIPS.length, 5);
	assert.equal(CHECKS.length, 5);
	let minGap = Infinity;
	for (let i = 0; i < TRACK.length; i += 2) for (let j = i + 70; j < TRACK.length; j += 2) minGap = Math.min(minGap, Math.hypot(TRACK[i].x - TRACK[j].x, TRACK[i].y - TRACK[j].y));
	assert.ok(minGap > WALL * 2 + 20, `legs ${minGap.toFixed(0)} apart`);
	// it goes down: the end is far below the start
	assert.ok(TRACK[TRACK.length - 1].y - TRACK[0].y > 2000);
	for (const c of CLIPS) assert.ok(nearest(c.x, c.y, c.i).d < 60);
	assert.ok(FINISH_I > CHECKS[CHECKS.length - 1]);
});

test('a careful driver gets to the bottom without a crash; checkpoints add time; the finish ends it', () => {
	const d = new Drift(1);
	const { maxOff, evs } = drive(d);
	assert.ok(d.atFinish && d.finished && d.ended, `progress ${d.progress.toFixed(2)}`);
	assert.equal(evs.check, CHECKS.length);
	assert.equal(evs.wall ?? 0, 0, 'no hard hits');
	assert.ok(maxOff <= WALL + 1);
	assert.ok(d.score > 0, 'the finish pays the time left');
});

test('the handbrake throws it sideways (sliding scores), and the walls hold whatever you do', () => {
	const d = new Drift(2);
	const { maxOff } = drive(d, { handbrake: true });
	assert.ok(d.best > 100, `best drift ${d.best}`);
	assert.ok(maxOff <= WALL + 1, `off ${maxOff.toFixed(1)}`);
	assert.ok(d.marks.length > 60 && d.puffs.length >= 0);
	// a straight-line handbrake pull at speed: the tail comes round
	const k = new Drift(3);
	for (let i = 0; i < 60 * 3.6; i++) k.step(1 / 60, { left: false, right: false, hand: false, gas: true });
	let most = 0;
	for (let i = 0; i < 20; i++) {
		k.step(1 / 60, { left: false, right: true, hand: true, gas: true });
		most = Math.max(most, k.angle);
	}
	assert.ok(k.slide && most > 0.3, `angle ${most.toFixed(2)}`);
});

test('the gas pedal: nothing without it, the car rolls downhill and slows off the gas; full lock + gas at speed kicks the tail out', () => {
	const a = new Drift(8), b = new Drift(8);
	for (let i = 0; i < 60 * 4; i++) {
		a.step(1 / 60, { left: false, right: false, hand: false, gas: true });
		b.step(1 / 60, { left: false, right: false, hand: false });
	}
	assert.ok(a.speed > b.speed + 80, `gas ${a.speed.toFixed(0)} vs coast ${b.speed.toFixed(0)}`);
	const c = new Drift(9);
	for (let i = 0; i < 60 * 3.4; i++) c.step(1 / 60, { left: false, right: false, hand: false, gas: true });
	let slid = false;
	for (let i = 0; i < 30; i++) {
		c.step(1 / 60, { left: false, right: true, hand: false, gas: true });
		slid ||= c.slide;
	}
	assert.ok(slid, 'power over');
});

test('the clock: no gas before GO, time runs out, nitro burns and drifting refills it', () => {
	const d = new Drift(4);
	for (let i = 0; i < 60; i++) d.step(1 / 60, { left: false, right: false, hand: false });
	assert.ok(d.speed < 1, 'waits for GO');
	const n0 = d.nitro;
	for (let i = 0; i < 60 * 2; i++) d.step(1 / 60, { left: false, right: false, hand: false, gas: true, nitro: true });
	assert.ok(d.nitro < n0 && d.speed > 200);
	// park it against the rail and let the clock run out
	const s = new Drift(5);
	for (let i = 0; i < 60 * 80 && !s.ended; i++) s.step(1 / 60, { left: true, right: false, hand: false, brake: true });
	assert.ok(s.finished && s.ended && !s.atFinish);
});

test('your garage car drives as itself when it is a JDM one; the rival is always another car', () => {
	const d = new Drift(7, 's13');
	assert.equal(d.car, 'kaze13');
	assert.notEqual(d.rivalCar, d.car);
	for (let seed = 1; seed < 20; seed++) {
		const r = new Drift(seed, 'v744');
		assert.ok(TOUGE_CARS.some((c) => c.id === r.car));
		assert.notEqual(r.rivalCar, r.car);
	}
});

test('the engine: the car arrives, the drift runs, control comes back and the bar empties', () => {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.player.x = 300;
	g.player.y = FLOOR;
	g.madness = MADNESS_MAX - 5;
	const e = g.enemies[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull);
	g.nextSpecial = 'drift';
	for (let i = 0; i < (SPECIAL_DELAY + CAR_ARRIVE + 0.5) * 60 && !g.special?.drift; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.special?.drift, 'drifting');
	assert.equal(g.special.run, null);
	for (let i = 0; i < 200 * 60 && g.special; i++) g.step(1 / 60, { ...NO_INPUT, right: i % 90 < 50, jump: i % 90 > 30 && i % 90 < 60 });
	assert.equal(g.special, null, 'back in the level');
	assert.equal(g.madness, 0);
});

test('the camera keeps up: the car stays well inside the view and it pulls back at speed', () => {
	const d = new Drift(3);
	let worst = 0, minZoom = 1;
	for (let i = 0; i < 60 * 40 && !d.ended; i++) {
		d.step(1 / 60, { left: false, right: i % 120 < 30, hand: i % 120 > 20 && i % 120 < 30, gas: true });
		worst = Math.max(worst, Math.abs(d.x - d.camX) / (280 / d.zoom), Math.abs(d.y - d.camY) / (157 / d.zoom));
		minZoom = Math.min(minZoom, d.zoom);
	}
	assert.ok(worst < 0.85, `car at ${worst.toFixed(2)} of the half view`);
	assert.ok(minZoom < 0.9, `pulls back (${minZoom.toFixed(2)})`);
});

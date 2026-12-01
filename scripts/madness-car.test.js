// Abscars Madness: the car run (carRun.ts) and the special it sets off in the engine (a full Madness bar → a car
// drives in → the road dash → finish = super speed + fire bullets; crash = nothing; the bar empties either way).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarRun, carefulSteer, CLOSE, FRONT_HIT, HB_MIN, HIT, hitWidth, LANES, makeTraffic, RUN_LENGTH, SIDE_HIT, V0 } from '../src/lib/mayhem/carRun.ts';
import { BOOST_SPEED, BOOST_T, CAR_ARRIVE, FLOOR, MADNESS_MAX, Mayhem, NO_INPUT, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

/** a careful driver (carRun.ts): heads for the nearest gap in the next traffic, never swerves into a car beside it */
const driver = carefulSteer;

function drive(run, steer, max = 60) {
	for (let i = 0; i < max * 60 && !run.ended; i++) {
		const s = steer(run);
		run.step(1 / 60, s.left, s.right);
	}
	return run;
}

test('five lanes of traffic: rows never fill every lane, lots of cars, the same for the same seed', () => {
	assert.equal(LANES.length, 5);
	let changers = 0, lorries = 0;
	for (let seed = 1; seed < 80; seed++) {
		const cars = makeTraffic(seed);
		assert.ok(cars.length >= 42, `seed ${seed}: only ${cars.length} cars`);
		if (cars.some((c) => c.to !== null)) changers++;
		if (cars.some((c) => c.kind === 'truck')) lorries++;
		// cars that overlap along the road never cover all five lanes (a lane changer covers both its lanes)
		for (const a of cars) {
			const lanes = new Set();
			for (const b of cars) if (b.z < a.z + a.len + 3 && b.z + b.len + 3 > a.z) for (const l of [b.lane, b.to ?? b.lane]) lanes.add(l);
			assert.ok(lanes.size < 5, `seed ${seed}: a wall of cars at ${a.z}`);
		}
	}
	assert.ok(changers > 60 && lorries > 60, `lane changers in ${changers}/79 runs, lorries in ${lorries}/79`);
	assert.deepEqual(makeTraffic(7), makeTraffic(7));
});

test('a careful driver finishes every track; sitting still crashes', () => {
	for (let seed = 1; seed < 120; seed++) {
		const run = drive(new CarRun(seed), driver);
		assert.ok(run.won, `seed ${seed} crashed at ${Math.round(run.dist)}`);
		assert.ok(run.dist >= RUN_LENGTH);
		assert.ok(run.t > 16 && run.t < 32, `takes ${run.t.toFixed(1)} s`);
		assert.ok(run.nears > 3 && run.cashTaken > 0, `seed ${seed}: ${run.nears} near misses`);
	}
	let crashes = 0;
	for (let seed = 1; seed < 40; seed++) if (drive(new CarRun(seed), () => ({ left: false, right: false })).crashed) crashes++;
	assert.ok(crashes >= 35, `idle crashed ${crashes}/39`);
});

/** a game with the Madness bar about to be full */
function fullGame() {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.nextSpecial = 'car';
	g.player.x = 300;
	g.player.y = FLOOR;
	// one takedown fills it (kill + silent ≥ what's missing)
	g.madness = MADNESS_MAX - 5;
	const e = g.enemies[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull, 'bar full');
	// the full bar picks one of several specials at random: this file is about the car
	g.nextSpecial = 'car';
	return g;
}

function toDrive(g) {
	const evs = [];
	for (let i = 0; i < (SPECIAL_DELAY + CAR_ARRIVE + 0.5) * 60 && !g.special?.run; i++) {
		g.step(1 / 60, NO_INPUT);
		evs.push(...g.events);
	}
	return evs;
}

test('a full bar sets off the car: it drives in, the run starts, finishing gives super speed + fire bullets', () => {
	const g = fullGame();
	const evs = toDrive(g);
	assert.ok(evs.some((e) => e.t === 'special' && e.k === 'car'), 'special event');
	assert.ok(evs.some((e) => e.t === 'car' && e.e === 'start'), 'engine starts');
	assert.ok(g.special?.run, 'driving');
	assert.ok(g.inCar);
	// the world stands still while driving
	const enemyX = g.enemies.map((e) => e.x);
	const run = g.special.run;
	for (let i = 0; i < 60 * 60 && g.special; i++) {
		const s = driver(run);
		g.step(1 / 60, { ...NO_INPUT, left: s.left, right: s.right });
	}
	assert.equal(g.special, null, 'back in the level');
	assert.ok(run.won);
	assert.deepEqual(
		g.enemies.map((e) => e.x),
		enemyX
	);
	assert.equal(g.madness, 0, 'bar emptied');
	assert.ok(g.boostT > BOOST_T - 0.1, 'boost on');
	// faster on foot
	g.player.vx = 0;
	for (let i = 0; i < 40; i++) g.step(1 / 60, { ...NO_INPUT, right: true, aimX: g.player.x + 400, aimY: FLOOR - 60 });
	assert.ok(g.player.vx > 255 * 1.2 * (BOOST_SPEED / 1.6), `speed ${Math.round(g.player.vx)}`);
	// fire bullets
	g.bullets = [];
	g.player.cool = 0;
	g.step(1 / 60, { ...NO_INPUT, fire: true, aimX: g.player.x + 400, aimY: g.player.y - 60 });
	const mine = g.bullets.filter((b) => b.mine);
	assert.ok(mine.length && mine.every((b) => b.perk === 'fire'), 'fire bullets');
	// it runs out
	for (let i = 0; i < (BOOST_T + 1) * 60; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.boostT, 0);
});

test('crashing gives nothing, but the bar still empties', () => {
	const g = fullGame();
	toDrive(g);
	const run = g.special.run;
	for (let i = 0; i < 60 * 60 && g.special; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(run.crashed);
	assert.equal(g.special, null);
	assert.equal(g.madness, 0);
	assert.equal(g.boostT, 0);
});

test('a near miss pays and builds a combo; touching a car side by side is a crash', () => {
	const run = new CarRun(3);
	// one car right ahead in the next lane, nothing else
	run.traffic = [{ z: 40, len: 3, x: 1, lane: 1, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9 }];
	run.x = 0.2;
	run.rivals = [];
	for (let i = 0; i < 6 * 60 && !run.traffic[0].passed; i++) run.step(1 / 60, false, false);
	assert.ok(!run.crashed);
	assert.equal(run.nears, 1);
	assert.equal(run.combo, 1);
	assert.ok(run.cashTaken > 0);
	const side = new CarRun(3);
	side.traffic = [{ z: 40, len: 3, x: 1, lane: 1, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9 }];
	side.x = 1 - HIT - 0.4;
	side.rivals = [];
	// drive until it's beside us, then steer into it
	for (let i = 0; i < 6 * 60 && !side.crashed && !side.traffic[0].passed; i++) {
		const c = side.traffic[0];
		const beside = side.dist + 5.2 > c.z + 1;
		side.step(1 / 60, false, beside);
	}
	assert.ok(side.crashed, 'side swipe');
});

test('the traffic is narrower from the side than from behind, and narrowest along its front', () => {
	const car = { len: 3 };
	assert.equal(hitWidth(car, 0.3, true), HIT);
	assert.equal(hitWidth(car, 1, false), SIDE_HIT);
	assert.equal(hitWidth(car, 2.5, false), FRONT_HIT);
	assert.ok(FRONT_HIT < SIDE_HIT && SIDE_HIT < HIT && CLOSE > SIDE_HIT);
	// overtaking a car with its front just 0.5 lanes off your side: no crash, a squeeze (slow motion, double pay)
	const run = new CarRun(5);
	run.rivals = [];
	run.v = 60;
	run.traffic = [{ z: 20, len: 3, x: 0.5, lane: 0, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9 }];
	run.x = 0;
	run.dist = 20 - 5.2 + 1.9; // your nose already past most of it
	let slow = false;
	for (let i = 0; i < 120 && !run.traffic[0].passed; i++) {
		run.step(1 / 60, false, false);
		if (run.events.some((e) => e.t === 'slow')) slow = true;
	}
	assert.ok(!run.crashed, 'no crash past its nose');
	assert.ok(slow && run.slowK >= 0, 'slow motion');
	assert.equal(run.nears, 1);
	assert.ok(run.lastClose && run.lastNear >= 10, 'double pay');
});

test('the handbrake slows you, slides you sideways faster, and letting go after a slide pays + kicks', () => {
	const run = new CarRun(9);
	run.traffic = [];
	run.rivals = [];
	for (let i = 0; i < 6 * 60; i++) run.step(1 / 60, false, false);
	const v = run.v;
	let maxVx = 0, maxYaw = 0;
	for (let i = 0; i < 60; i++) {
		run.step(1 / 60, i < 20, false, true);
		maxVx = Math.max(maxVx, Math.abs(run.vx));
		maxYaw = Math.max(maxYaw, Math.abs(run.yaw));
	}
	assert.ok(run.v < v && run.v >= HB_MIN, `slowed ${v.toFixed(0)} → ${run.v.toFixed(0)}`);
	assert.ok(maxVx > 6.5, `slides ${maxVx.toFixed(1)}`);
	assert.ok(maxYaw > 0.2, 'the tail is out');
	const slow = run.v;
	run.step(1 / 60, false, false, false);
	assert.ok(run.events.some((e) => e.t === 'drift' && e.n > 0), 'drift pays');
	assert.ok(run.v > slow + 10, 'a kick of speed');
	// one pull lasts a moment only: holding it longer lets the wheels roll again
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false, true);
	assert.ok(!run.hand);
});

test('rivals race the road with you: touching one is a bump, never a crash; they never drive into the traffic', () => {
	for (let seed = 1; seed < 40; seed++) {
		const run = new CarRun(seed);
		assert.equal(run.rivals.length, 3);
		assert.equal(new Set(run.rivals.map((r) => r.name)).size, 3);
		for (let i = 0; i < 60 * 60 && !run.ended; i++) {
			const s = carefulSteer(run);
			run.step(1 / 60, s.left, s.right);
			for (const r of run.rivals)
				for (const c of run.traffic) assert.ok(!(r.z < c.z + c.len - 0.01 && r.z + 2.8 > c.z + 0.01 && Math.abs(r.x - c.x) < HIT - 0.01), `seed ${seed}: ${r.name} inside a car`);
		}
		assert.ok(run.won, `seed ${seed}`);
	}
	// drive straight into a rival side by side: a bump (speed lost, combo gone), the run goes on
	const run = new CarRun(4);
	run.traffic = [];
	for (let i = 0; i < 3 * 60; i++) run.step(1 / 60, false, false);
	const r = run.rivals[0];
	Object.assign(r, { z: run.dist + 5.2 - 2, x: run.x + 0.3, v: run.v, cruise: run.v, tx: run.x + 0.3 });
	run.combo = 3;
	run.nearT = 0;
	const v = run.v;
	run.step(1 / 60, false, false);
	assert.ok(run.events.some((e) => e.t === 'bump'));
	assert.ok(!run.crashed && run.v < v && run.combo === 0);
	assert.ok(V0 > 0);
});

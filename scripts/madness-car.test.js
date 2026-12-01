// Abscars Madness: the car run (carRun.ts) and the special it sets off in the engine (a full Madness bar → a car
// drives in → the road dash → finish = super speed + fire bullets; crash = nothing; the bar empties either way).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarRun, carefulSteer, HIT, LANES, makeTraffic, RUN_LENGTH } from '../src/lib/mayhem/carRun.ts';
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
		assert.ok(cars.length >= 30, `seed ${seed}: only ${cars.length} cars`);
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
		assert.ok(run.t > 14 && run.t < 26, `takes ${run.t.toFixed(1)} s`);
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
	for (let i = 0; i < 6 * 60 && !run.traffic[0].passed; i++) run.step(1 / 60, false, false);
	assert.ok(!run.crashed);
	assert.equal(run.nears, 1);
	assert.equal(run.combo, 1);
	assert.ok(run.cashTaken > 0);
	const side = new CarRun(3);
	side.traffic = [{ z: 40, len: 3, x: 1, lane: 1, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9 }];
	side.x = 1 - HIT - 0.4;
	// drive until it's beside us, then steer into it
	for (let i = 0; i < 6 * 60 && !side.crashed && !side.traffic[0].passed; i++) {
		const c = side.traffic[0];
		const beside = side.dist + 5.2 > c.z + 1;
		side.step(1 / 60, false, beside);
	}
	assert.ok(side.crashed, 'side swipe');
});

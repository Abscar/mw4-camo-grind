// Abscars Madness (2026-11-29): the smoke-off special (smokeOff.ts) and the Madness bar's 45 s rest after a special.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cloudScore, SmokeOff, ZONE_HALF, ZONE_MID } from '../src/lib/mayhem/smokeOff.ts';
import { BOOST_T, FLOOR, MADNESS_COOLDOWN, MADNESS_MAX, Mayhem, NO_INPUT, SMOKE_ARRIVE, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

test('cloud score: the green band pays big, early is small, the top is a cough', () => {
	for (let r = 0; r < 3; r++) {
		assert.equal(cloudScore(ZONE_MID[r], r), 100);
		assert.ok(cloudScore(ZONE_MID[r] + ZONE_HALF[r] * 0.99, r) >= 70);
		assert.ok(cloudScore(0.3, r) < 40);
		assert.equal(cloudScore(1, r), 0);
	}
});

/** a player who lets go at the middle of the band (or `at`), or never presses / never lets go */
function play(seed, how) {
	const s = new SmokeOff(seed);
	for (let i = 0; i < 60 * 60 && !s.ended; i++) {
		const r = Math.min(2, s.round);
		const hold = how === 'never' ? false : how === 'forever' ? true : s.phase === 'wait' || (s.phase === 'hold' && s.lung < ZONE_MID[r]);
		s.step(1 / 60, hold);
	}
	return s;
}

test('a steady hand wins the smoke-off; chickening out or never letting go loses', () => {
	let wins = 0;
	for (let seed = 1; seed < 41; seed++) {
		const s = play(seed, 'good');
		assert.ok(s.ended);
		assert.equal(s.scores.you.length, 3);
		assert.equal(s.scores.haze.length, 3);
		if (s.won) wins++;
	}
	assert.ok(wins >= 36, `won ${wins}/40`);
	for (const how of ['never', 'forever']) {
		const s = play(5, how);
		assert.ok(s.ended && !s.won, how);
		assert.equal(s.total('you'), 0, how);
	}
});

/** a game with the bar full (one takedown) and `kind` next */
function fullGame(kind) {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.nextSpecial = kind;
	g.player.x = 300;
	g.player.y = FLOOR;
	g.madness = MADNESS_MAX - 5;
	const e = new Mayhem('w1', STARTER, [], 2).enemies[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull, 'bar full');
	return g;
}

test('a full bar can put you on the couch: smoke rolls in, win = boost + a full Holk bar, then the bar rests 45 s', () => {
	const g = fullGame('smoke');
	g.holk = 10;
	for (let i = 0; i < (SPECIAL_DELAY + SMOKE_ARRIVE + 0.3) * 60 && !g.special?.smoke; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.special?.smoke && g.takeover, 'on the couch');
	const so = g.special.smoke;
	for (let i = 0; i < 60 * 60 && g.special; i++) {
		const r = Math.min(2, so.round);
		const hold = so.phase === 'wait' || (so.phase === 'hold' && so.lung < ZONE_MID[r]);
		g.step(1 / 60, { ...NO_INPUT, fire: hold });
	}
	assert.equal(g.special, null);
	if (so.won) {
		assert.ok(g.boostT > BOOST_T - 0.5);
		assert.equal(g.holk, 100);
	}
	// the rest: kills don't fill the bar for 45 s
	assert.equal(g.madness, 0);
	assert.ok(g.madnessCool > MADNESS_COOLDOWN - 1, `cooling ${g.madnessCool}`);
});

test('after any special the bar rests MADNESS_COOLDOWN seconds before kills fill it again', () => {
	const g = fullGame('smoke');
	for (let i = 0; i < 60 * 60 && !g.special?.smoke; i++) g.step(1 / 60, NO_INPUT);
	// chicken out: never press
	for (let i = 0; i < 60 * 60 && g.special; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.special, null);
	assert.ok(g.madnessCool > 40);
	const e = new Mayhem('w1', STARTER, [], 2).enemies[0];
	const kill = () => {
		Object.assign(e, { hp: e.maxHp, x: g.player.x + 200, y: FLOOR });
		if (!g.enemies.includes(e)) g.enemies.push(e);
		g.hurtBy(e, 9999, false, 100, -100);
	};
	kill();
	assert.equal(g.madness, 0, 'nothing while it rests');
	for (let i = 0; i < (MADNESS_COOLDOWN + 1) * 60; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.madnessCool, 0);
	kill();
	assert.ok(g.madness > 0, 'fills again once rested');
});

// Abscars Madness: the Showdown (engine.ts #showdown), the second thing a full Madness bar can set off: time stops,
// every enemy you can see on screen gets a target that fills while you wait; click and each one takes a shot as hard
// as its target filled. Also: the bar fills half as fast as before (2026-11-29) and a title card holds the world.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, MADNESS_GAIN, MADNESS_MAX, Mayhem, NO_INPUT, SHOWDOWN, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };

/** a game whose bar just filled, with `n` enemies standing on screen to the right */
function fullGame(n) {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.player.x = 300;
	g.player.y = FLOOR;
	g.madness = MADNESS_MAX - 5;
	const all = g.enemies;
	const e = all[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull);
	// somebody on screen to draw on
	const crowd = all.slice(1, 1 + n);
	crowd.forEach((f, i) => Object.assign(f, { x: g.player.x + 120 + i * 60, y: FLOOR, home: g.player.x + 120 + i * 60, hp: f.maxHp, asleep: true }));
	g.enemies = crowd;
	g.nextSpecial = 'showdown';
	return g;
}

test('the bar fills half as fast as it used to', () => {
	assert.equal(MADNESS_GAIN.kill, 5);
	assert.equal(MADNESS_GAIN.silent, 4);
});

test('the title card holds the world, then the Showdown starts', () => {
	const g = fullGame(2);
	const xs = g.enemies.map((e) => e.x);
	let saw = false;
	for (let i = 0; i < (SPECIAL_DELAY + 0.2) * 60 && !g.special; i++) {
		g.step(1 / 60, NO_INPUT);
		if (g.events.some((e) => e.t === 'special' && e.k === 'showdown')) saw = true;
		if (g.madnessCard > 0) assert.deepEqual(g.enemies.map((e) => e.x), xs, 'nobody moves under the card');
	}
	assert.ok(saw, 'showdown event');
	assert.equal(g.special?.kind, 'showdown');
	assert.equal(g.madnessCard, -1);
});

test('targets fill while you wait; a click fires one shot each and drops them', () => {
	const g = fullGame(3);
	for (let i = 0; i < (SPECIAL_DELAY + 0.2) * 60 && !g.special; i++) g.step(1 / 60, NO_INPUT);
	// wait ~1.5 s: enough to drop a normal enemy
	for (let i = 0; i < 90; i++) g.step(1 / 60, NO_INPUT);
	const s = g.special;
	assert.equal(s.phase, 'aim');
	assert.equal(s.targets.length, 3);
	assert.ok(s.targets.every((t) => t.lock > 300 && t.lock <= SHOWDOWN.max));
	const before = g.stats.kills;
	g.step(1 / 60, { ...aim, fire: true });
	for (let i = 0; i < 120 && g.special; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.special, null, 'back to the level');
	assert.equal(g.stats.kills - before, 3, 'all three dropped');
	assert.equal(g.madness, 0, 'the bar empties');
});

test('nobody to shoot: it fires by itself after the fuse and just ends', () => {
	const g = fullGame(1);
	for (let i = 0; i < (SPECIAL_DELAY + 0.2) * 60 && !g.special; i++) g.step(1 / 60, NO_INPUT);
	g.enemies = [];
	for (let i = 0; i < (SHOWDOWN.aim + SHOWDOWN.after + 1) * 60 && g.special; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.special, null);
	assert.equal(g.madness, 0);
});

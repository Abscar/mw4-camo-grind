// Abscars Madness: Munchies (engine.ts #munchies), the fourth thing a full Madness bar can set off: the world keeps
// going, burgers rain from the top of the screen, every one eaten (even at full health) makes you bigger and your hits
// harder; then the food coma: back to size, the bar empty, cash per burger.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, MADNESS_MAX, MUNCH, Mayhem, NO_INPUT, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

function fullGame() {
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
	g.nextSpecial = 'munchies';
	return g;
}

test('burgers rain, eating them makes you bigger, then the food coma pays and empties the bar', () => {
	const g = fullGame();
	for (let i = 0; i < (SPECIAL_DELAY + 0.2) * 60 && g.munchT <= 0; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.munchT > 0, 'munchies on');
	assert.equal(g.special, null, 'the world keeps going');
	// stand under the rain: walk to every falling burger
	let cash = 0;
	for (let i = 0; i < (MUNCH.t + 1) * 60 && g.munchT > 0; i++) {
		const b = g.pickups.filter((k) => k.munch).sort((a, b2) => Math.abs(a.x - g.player.x) - Math.abs(b2.x - g.player.x))[0];
		const inp = { ...NO_INPUT, aimX: g.player.x + 100, aimY: FLOOR - 60 };
		if (b) inp[b.x < g.player.x ? 'left' : 'right'] = Math.abs(b.x - g.player.x) > 6;
		g.step(1 / 60, inp);
		if (g.munchAte >= 3 && g.munchT > 0) assert.ok(g.player.scale > 1.05, 'bigger');
		cash += g.events.filter((e) => e.t === 'cash').reduce((n, e) => n + e.n, 0);
	}
	assert.equal(g.munchT, 0);
	assert.ok(g.munchAte >= 5, `ate ${g.munchAte}`);
	assert.equal(g.player.scale, 1, 'back to size');
	assert.equal(g.madness, 0);
	assert.ok(cash >= g.munchAte * MUNCH.cash);
	assert.ok(!g.pickups.some((k) => k.munch), 'leftovers cleared');
});

test('the Holk Cannon: your gun turns into it while it lasts, fires smoke balls, and the gun comes back', () => {
	const g = fullGame();
	const before = g.player.held?.id;
	assert.ok(before, 'had a gun');
	for (let i = 0; i < (SPECIAL_DELAY + 0.2) * 60 && g.munchT <= 0; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.player.held, null, 'gun put away');
	for (let i = 0; i < 40; i++) g.step(1 / 60, { ...NO_INPUT, fire: true, aimX: g.player.x + 300, aimY: g.player.y - 60 });
	assert.ok(g.bullets.some((b) => b.holk), 'smoke balls');
	g.munchT = 0.01;
	g.step(1 / 60, NO_INPUT);
	assert.equal(g.player.held?.id, before, 'gun back');
});

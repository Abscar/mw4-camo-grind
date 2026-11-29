// Abscars Madness: Holk Haze (engine.ts HAZE). Picking up a holk turns it on; enemies then move in slow motion and,
// confused, fight each other (their shots count as yours, so they hit enemies, not you); it wears off.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, HAZE, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

function haze() {
	const g = new Mayhem('o2', STARTER, [], 7);
	g.player.x = 300;
	g.player.y = FLOOR;
	g.pickups.push({ uid: 9999, x: 300, y: FLOOR - 6, vx: 0, vy: 0, gun: null, heal: 0, life: 15, spin: 0, onGround: true, haze: true });
	g.step(1 / 60, NO_INPUT);
	return g;
}

test('a holk on the floor starts the haze', () => {
	const g = haze();
	assert.ok(g.hazeT > HAZE.t - 0.2);
	assert.ok(!g.pickups.some((k) => k.haze));
});

test('confused enemies go for each other, their shots hurt each other and not you', () => {
	const g = haze();
	const [a, b] = g.enemies.filter((e) => e.held);
	assert.ok(a && b, 'two armed enemies');
	Object.assign(a, { x: 700, y: FLOOR, home: 700, asleep: false, react: 0, facing: 1 });
	Object.assign(b, { x: 900, y: FLOOR, home: 900, asleep: false, react: 0, facing: -1 });
	g.enemies = [a, b];
	const hp = g.player.hp;
	let hurt = false;
	for (let i = 0; i < 60 * 6 && g.hazeT > 0; i++) {
		g.step(1 / 60, NO_INPUT);
		if (a.hp < a.maxHp || b.hp < b.maxHp) hurt = true;
	}
	assert.ok(a.foe !== undefined || b.foe !== undefined || hurt, 'confused');
	assert.ok(hurt, 'they hit each other');
	assert.equal(g.player.hp, hp, 'you are not shot');
});

test('it wears off and they come back to normal', () => {
	const g = haze();
	g.hazeT = 0.02;
	for (let i = 0; i < 10; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.hazeT, 0);
	for (const e of g.enemies) assert.equal(e.foe, undefined);
});

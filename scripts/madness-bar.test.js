// Abscars Madness: the Madness bar (engine.ts `#fillMadness`). Every kill of yours fills it, a headshot / silent
// kill / juggernaut fill more, a combo adds a little; full fires one 'madness' event and stays full; dying halves it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, MADNESS_GAIN, MADNESS_MAX, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };

/** puts enemy e, unaware with its back turned, right in front of the player and takes it down; returns the events */
function takedown(g, e) {
	// let the last swing / kill cam finish first
	for (let i = 0; i < 60; i++) g.step(1 / 60, aim);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	g.player.y = FLOOR;
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	assert.equal(g.canTakedown(), e, 'can take it down');
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(e.hp <= 0, 'killed');
	return g.events;
}

function game() {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.player.x = 300;
	const all = g.enemies;
	// the level's enemies, taken down one at a time right in front of the player
	g.enemies = [];
	return { g, all };
}

test('starts empty; a takedown fills kill + silent', () => {
	const { g, all } = game();
	assert.equal(g.madness, 0);
	takedown(g, all[0]);
	assert.equal(g.madness, MADNESS_GAIN.kill + MADNESS_GAIN.silent);
	assert.equal(g.madnessFull, false);
});

test('kills fill it to full with one madness event, then it stays full; dying halves it', () => {
	const { g, all } = game();
	let events = 0;
	let kills = 0;
	let last = 0;
	for (const e of all) {
		if (g.madnessFull) break;
		events += takedown(g, e).filter((v) => v.t === 'madness').length;
		kills++;
		assert.ok(g.madness > last, 'every kill adds');
		last = g.madness;
	}
	assert.ok(g.madnessFull, `full after ${kills} kills`);
	assert.equal(g.madness, MADNESS_MAX, 'never past max');
	assert.equal(events, 1);
	// the full-screen title card starts (render.ts drawMadnessCard), and the world holds still under it
	assert.equal(g.madnessCard, 0);
	const t0 = g.t;
	g.step(1 / 60, NO_INPUT);
	assert.ok(g.madnessCard > 0 && g.t === t0, 'the card runs, the world waits');
	assert.equal(g.madness, MADNESS_MAX);
	// die → respawn with half
	g.player.hp = 0;
	g.respawnT = 0.01;
	for (let i = 0; i < 10; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.madness, MADNESS_MAX / 2);
});

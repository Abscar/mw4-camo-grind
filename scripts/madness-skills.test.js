// Abscars Madness: the movement tech's restrictions + flow, and the 20 skills added 2026-11-29 (skills.ts, engine.ts).
// The user: "restrictions och lite mer flow på alla movement tech-grejer, typ dubbelhopp till dash … 20 steg till".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, KNIVES_MAX, KNIVES_START, Mayhem, NO_INPUT, STAM, STAMINA_MAX, GLIDE_V } from '../src/lib/mayhem/engine.ts';
import { MOVE_TECH, SKILLS } from '../src/lib/mayhem/skills.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const idle = { ...NO_INPUT };
const run = (g, secs, inp = idle) => {
	for (let i = 0; i < secs * 60; i++) g.step(1 / 60, typeof inp === 'function' ? inp(i) : inp);
};
const empty = (id, skills = []) => {
	const g = new Mayhem(id, STARTER, skills, 1);
	g.enemies = [];
	return g;
};
const put = (g, x, y = FLOOR) => Object.assign(g.player, { x, y, vx: 0, vy: 0 });
/** the basic moves + both Rebirth Demon tier-1 picks + the one asked for (the 2026-11-30 tree: skills.ts NODES) */
const upTo = (id) => [...MOVE_TECH, 'triple', 'airdash', id];

test('a dash costs stamina: out of stamina, no dash', () => {
	const g = empty('o2', MOVE_TECH);
	run(g, 0.3);
	const s0 = g.stamina;
	g.step(1 / 60, { ...idle, dash: true, aimX: g.player.x + 300 });
	assert.ok(g.player.dashT > 0);
	assert.ok(s0 - g.stamina >= STAM.dash - 1, 'paid for it');
	run(g, 1);
	g.stamina = 2;
	g.step(1 / 60, { ...idle, dash: true, aimX: g.player.x + 300 });
	assert.ok(g.player.dashT <= 0 && g.staminaFlash > 0, 'no stamina = no dash, the bar flashes');
});

test('jump during a dash cuts it short; Dash Jump keeps the speed for a long jump', () => {
	const far = (skills) => {
		const g = empty('o1', skills);
		put(g, 300);
		run(g, 0.3);
		g.step(1 / 60, { ...idle, dash: true, right: true, aimX: 900 });
		run(g, 0.06, { ...idle, right: true });
		assert.ok(g.player.dashT > 0);
		g.step(1 / 60, { ...idle, jump: true, right: true });
		assert.ok(g.player.dashT <= 0 && g.player.vy < 0, 'the jump ended the dash');
		const x0 = g.player.x;
		for (let i = 0; i < 120 && !(g.player.onGround && i > 5); i++) g.step(1 / 60, { ...idle, jump: i < 20 });
		return g.player.x - x0;
	};
	const plain = far(['double', 'dash']);
	const long = far(['double', 'dash', 'wall', 'dashjump']);
	assert.ok(long > plain + 120, `dash jump ${Math.round(long)} vs plain ${Math.round(plain)}`);
});

test('Wall Jump: a skill, and never off the same wall twice in a row', () => {
	const wallJumps = (skills) => {
		const g = empty('o2', skills);
		// the red key door: closed, full height, a wall to kick off
		const wb = g.blocks.find((b) => b.id === 'dr');
		put(g, wb.x - 40);
		run(g, 0.2);
		let n = 0;
		for (let i = 0; i < 110; i++) {
			g.step(1 / 60, { ...idle, right: true, jump: i < 16 || (i > 24 && i % 6 < 3) });
			n += g.events.filter((e) => e.t === 'wall').length;
		}
		return n;
	};
	assert.equal(wallJumps(['double', 'dash']), 0, 'no wall jump without the skill');
	assert.equal(wallJumps(['double', 'dash', 'wall']), 1, 'one kick off the same wall, not a climb');
});

test('Flow State: chaining different moves adds speed; the same move twice does not', () => {
	const g = empty('o1', upTo('flow'));
	put(g, 300);
	run(g, 0.3);
	assert.equal(g.flowMult, 1);
	g.step(1 / 60, { ...idle, jump: true, right: true });
	run(g, 0.15, { ...idle, right: true });
	g.step(1 / 60, { ...idle, jump: true, right: true }); // air jump
	run(g, 0.1, { ...idle, right: true });
	g.step(1 / 60, { ...idle, dash: true, right: true });
	assert.deepEqual(g.player.flowMoves, ['jump', 'air', 'dash']);
	assert.ok(Math.abs(g.flowMult - 1.14) < 1e-9, `×${g.flowMult}`);
	// without the skill nothing is counted
	const h = empty('o1', upTo('airdash'));
	put(h, 300);
	run(h, 0.3);
	h.step(1 / 60, { ...idle, jump: true });
	assert.equal(h.flowMult, 1);
	assert.equal(h.player.flowMoves.length, 0);
});

test('Head Stomp hurts, bounces you up and gives an air jump back; Slide Kick sweeps legs', () => {
	const g = new Mayhem('o1', STARTER, upTo('stomp'), 2);
	const e = g.enemies[0];
	g.enemies = [e];
	Object.assign(e, { x: 250, y: FLOOR, vx: 0, vy: 0, asleep: true });
	Object.assign(g.player, { x: 250, y: FLOOR - 140, vx: 0, vy: 300, onGround: false, jumps: 2 });
	const hp = e.hp;
	for (let i = 0; i < 20 && g.player.vy > 0; i++) g.step(1 / 60, { ...idle, aimX: 900 });
	assert.ok(g.player.vy < 0, 'bounced up');
	assert.ok(e.hp < hp, 'hurt');
	assert.equal(g.player.jumps, 1, 'an air jump back');

	const k = new Mayhem('o1', STARTER, upTo('slidekick'), 3);
	const v = k.enemies[0];
	k.enemies = [v];
	Object.assign(v, { x: 630, y: FLOOR, vx: 0, vy: 0, asleep: true });
	put(k, 560);
	run(k, 0.2);
	k.step(1 / 60, { ...idle, slide: true, right: true, aimX: 900 });
	const vh = v.hp;
	run(k, 0.4, { ...idle, right: true, aimX: 900 });
	assert.ok(v.hp < vh && v.stun > 0, 'swept');
});

test('Holk Glide: out of jumps, holding jump falls slowly', () => {
	const fall = (skills) => {
		const g = empty('o1', skills);
		Object.assign(g.player, { x: 600, y: 150, vx: 0, vy: 0, onGround: false, jumps: 3 });
		run(g, 0.5, { ...idle, jump: true });
		return g.player.vy;
	};
	assert.ok(fall(upTo('glide')) <= GLIDE_V + 1, 'glides');
	assert.ok(fall(upTo('dashhit')) > GLIDE_V * 2, 'falls without it');
});

test('the new Firepower + Holk & Body skills', () => {
	const all = SKILLS.map((s) => s.id);
	const g = empty('o2', all);
	assert.equal(g.knives, KNIVES_START + 2, 'Knife Belt');
	assert.equal(g.knivesMax, KNIVES_MAX + 2);
	assert.equal(g.staminaMax, STAMINA_MAX * 1.5, 'Marathon');
	assert.equal(g.stamina, g.staminaMax);
	assert.equal(g.holk, 100, 'Holk Starter');
	// Ketchup Armor + Thick Skull: a 40 headshot is a 40 × 0.85 body hit
	const hp = g.player.hp;
	g.player.safeT = 0;
	const shooter = new Mayhem('o2', STARTER, [], 1).enemies[0];
	g.enemies = [shooter];
	// reach the private #damage through a bullet would be fiddly: an explosion is not a headshot, so test via a bullet
	g.bullets.push({ x: g.player.x - 30, y: g.player.y - 82, vx: 900, vy: 0, dmg: 40, mine: false, life: 1, pierce: 0, hit: [], kind: 'bullet', from: shooter.uid });
	g.step(1 / 60, idle);
	g.step(1 / 60, idle);
	assert.ok(hp - g.player.hp <= 40 * 0.85 + 0.01 && hp - g.player.hp > 0, `took ${hp - g.player.hp}`);
	// Burger Lover: double healing
	g.player.hp = 50;
	g.pickups.push({ uid: 9999, x: g.player.x, y: g.player.y - 20, vx: 0, vy: 0, gun: null, heal: 30, life: 10, spin: 0, onGround: true });
	g.step(1 / 60, idle);
	assert.equal(g.player.hp, 110);
	// no skills: the old numbers
	const n = empty('o2');
	assert.equal(n.knives, KNIVES_START);
	assert.equal(n.staminaMax, STAMINA_MAX);
	assert.ok(n.holk < 100);
});

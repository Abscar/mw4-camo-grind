// Abscars Madness swing throw (engine.ts SWING, 2026-11-30): the throw comes from swinging the mouse, not a button.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT, SWING, swingStep } from '../src/lib/mayhem/engine.ts';
import { gunOf, OUT_WEAPONS, STARTER } from '../src/lib/mayhem/guns.ts';
import { stillThrow, swingThrow } from './swing-throw.js';

const idle = { ...NO_INPUT };
const run = (g, secs, inp = idle) => {
	for (let i = 0; i < secs * 60; i++) g.step(1 / 60, inp);
};
const empty = (id = 'o2', gun = STARTER) => {
	const g = new Mayhem(id, gun, [], 1);
	g.enemies = [];
	run(g, 0.2);
	return g;
};
const thrown = (g) => g.bullets.find((b) => b.kind === 'thrown');
const speed = (b) => Math.hypot(b.vx, b.vy);

test('swingStep: the arm speeds up only so fast, never past its top speed, and settles on the mouse', () => {
	const arm = SWING.gun;
	let a = 0, w = 0;
	const s1 = swingStep(a, w, Math.PI * 0.9, 1 / 60, arm);
	assert.ok(Math.abs(s1.w) <= arm.acc / 60 + 1e-9, 'one frame can only add acc·dt');
	for (let i = 0; i < 120; i++) ({ a, w } = swingStep(a, w, 2, 1 / 60, arm));
	assert.ok(Math.abs(w) <= arm.wMax + 1e-9);
	assert.ok(Math.abs(Math.atan2(Math.sin(a - 2), Math.cos(a - 2))) < 0.05, 'reached the mouse');
	assert.ok(Math.abs(w) < 1, 'and stopped there');
});

test('holding the key without swinging the mouse just drops it (no more standing still and rocketing it)', () => {
	const g = empty();
	const aim = { ...idle, aimX: g.player.x + 300, aimY: FLOOR - 60 };
	g.step(1 / 60, aim);
	stillThrow(g, aim);
	assert.equal(g.player.held, null);
	const b = thrown(g);
	assert.ok(b, 'it left your hand');
	assert.ok(speed(b) < SWING.drop, `just a drop: ${speed(b)}`);
	assert.equal(b.dmg, 0, 'a drop hurts nobody');
});

test('a full overhand swing throws it hard and flat, forward', () => {
	const g = empty();
	swingThrow(g, idle, 'pick', 0.1);
	const b = thrown(g);
	assert.ok(b, 'thrown');
	assert.ok(speed(b) > 900, `hard: ${speed(b)}`);
	assert.ok(b.vx > 0, 'forward (you face right)');
	assert.ok(Math.abs(b.vy) < b.vx * 0.6, `fairly flat: ${b.vx}, ${b.vy}`);
	assert.ok(b.dmg >= 55, `hurts: ${b.dmg}`);
});

test('no timing: let go early or late, it flies where the mouse points', () => {
	const early = empty(), late = empty();
	swingThrow(early, idle, 'pick', -0.6);
	swingThrow(late, idle, 'pick', 0.9);
	for (const g of [early, late]) {
		const b = thrown(g), p = g.player;
		assert.ok(speed(b) > 600, `still a real throw: ${speed(b)}`);
		const d = Math.atan2(b.vy, b.vx) - p.aim;
		assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.05, 'straight at the mouse');
	}
});

test('E: a quick tap with a gun and nothing around keeps the gun (no accidental throw)', () => {
	const g = empty();
	g.step(1 / 60, { ...idle, pick: true });
	for (let i = 0; i < 3; i++) g.step(1 / 60, { ...idle, pick: true });
	g.step(1 / 60, idle);
	assert.ok(g.player.held, 'still holding the gun');
	assert.ok(!thrown(g), 'nothing thrown');
	assert.equal(g.windup, -1);
});

test('a short flick is weaker than a long swing (you have to wind up)', () => {
	const g = empty();
	const p = g.player;
	const sx = p.x, sy = p.y - 62;
	// press with the mouse ahead, flick it a little up and let go
	g.step(1 / 60, { ...idle, aimX: sx + 200, aimY: sy, pick: true });
	for (let i = 0; i < 4; i++) g.step(1 / 60, { ...idle, aimX: sx + 140, aimY: sy - 140, pick: true });
	g.step(1 / 60, { ...idle, aimX: sx + 140, aimY: sy - 140 });
	const flick = speed(thrown(g));
	const g2 = empty();
	swingThrow(g2, idle, 'pick', 0.1);
	assert.ok(speed(thrown(g2)) > flick * 2, `swing ${speed(thrown(g2))} vs flick ${flick}`);
});

test('running adds to the throw', () => {
	const still = empty(), runner = empty();
	runner.player.vx = 300;
	swingThrow(still, idle, 'pick', 0.1);
	swingThrow(runner, { ...idle, right: true }, 'pick', 0.1);
	assert.ok(thrown(runner).vx > thrown(still).vx + 100, `${thrown(runner).vx} vs ${thrown(still).vx}`);
});

test('an empty gun: click and hold, swing, let go of the button', () => {
	const g = empty();
	g.player.held.ammo = 0;
	swingThrow(g, idle, 'fire', 0.1);
	assert.equal(g.player.held, null);
	assert.ok(speed(thrown(g)) > 900);
});

test('a hard-thrown rifle skewers an enemy: a kill, and the gun stays stuck in the body', () => {
	const ar = OUT_WEAPONS.find((w) => gunOf(w.id).kind === 'ar');
	const g = new Mayhem('o2', ar.id, [], 1);
	run(g, 0.2);
	const e = g.enemies[0];
	g.enemies = [e];
	e.hp = 400; // more than any normal throw does
	e.asleep = true;
	const p = g.player;
	e.x = p.x + 150;
	e.y = FLOOR;
	e.home = e.x;
	e.vx = e.vy = 0;
	swingThrow(g, idle, 'pick', 0.25);
	const b = thrown(g);
	assert.ok(b && b.skewer, `flies as a skewer (${b && speed(b)})`);
	for (let i = 0; i < 40 && e.hp > 0; i++) g.step(1 / 60, idle);
	assert.ok(e.hp <= 0, 'skewered');
	const c = g.corpses.find((k) => k.f === e);
	assert.ok(c && c.stuck && c.stuck.id === ar.id, 'the rifle is stuck in the body');
	assert.ok(!g.pickups.some((k) => k.gun?.id === ar.id && k.heal >= 0 && k.life < 1e8), 'not dropped on the floor as well');
});

test('a pistol never skewers, however hard', () => {
	const g = empty();
	swingThrow(g, idle, 'pick', 0.1);
	assert.ok(!thrown(g).skewer);
});

test('touch (autoSwing): holding THROW still winds up by itself and throws at the aim', () => {
	const g = empty();
	const aim = { ...idle, aimX: g.player.x + 300, aimY: FLOOR - 60, autoSwing: true };
	stillThrow(g, aim, 'pick', 0.7);
	const b = thrown(g);
	assert.ok(b && speed(b) > 900, `thrown hard: ${b && speed(b)}`);
});

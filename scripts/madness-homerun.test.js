// Abscars Madness: Run Home (homeRun.ts). A simple runner that sprints right, jumps fences / rakes / Lego, slides
// under washing lines and goes back for the bag when it drops gets home before mum wakes up; no gun on this job; the
// door won't open without the bag; a rake knocks the bag out; a full-speed jump is a flip; the clock runs out = late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { HOME_LEVEL, HOME_LIMIT, dogBox, trapBox } from '../src/lib/mayhem/homeRun.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const D = HOME_LEVEL.home;

function runner(g) {
	const p = g.player, h = g.home;
	const inp = { ...NO_INPUT, aimX: p.x + 200, aimY: p.y - 60 };
	if (!h.bag && h.loose) {
		const dir = h.loose.x < p.x ? -1 : 1;
		inp[dir < 0 ? 'left' : 'right'] = true;
		const back = D.traps.find((t) => t.kind === 'line' && (t.x - p.x) * dir < 120 && (t.x - p.x) * dir > 30);
		const dogBack = h.dogs.find((d) => d.awake && d.bite <= 0.4 && (d.x - p.x) * dir > 0 && (d.x - p.x) * dir < 90);
		if (dogBack) inp.jump = true;
		else if (back && p.onGround) inp.slide = true;
		return inp;
	}
	inp.right = true;
	inp.sprint = true;
	const wall = HOME_LEVEL.blocks.find((b) => b.x > p.x && b.x - p.x < 70 && b.y < p.y - 4);
	const trap = D.traps.find((t) => (t.kind === 'rake' || t.kind === 'lego') && t.x > p.x && t.x - p.x < 60);
	const line = D.traps.find((t) => t.kind === 'line' && t.x - p.x < 120 && t.x - p.x > 30);
	const dog = g.home.dogs.find((d) => d.awake && d.bite <= 0.4 && d.x > p.x && d.x - p.x < 90);
	if (wall || trap || dog) inp.jump = true;
	else if (line && p.onGround) inp.slide = true;
	return inp;
}

function play(skills = ['double']) {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, skills, 3);
	let held = 0;
	for (let i = 0; i < (HOME_LIMIT + 2) * 60 && !g.over; i++) {
		const inp = runner(g);
		// jump: press, hold a little, let go
		if (inp.jump) held++;
		else held = 0;
		if (held > 12) inp.jump = false;
		if (held > 16) held = 0;
		g.step(1 / 60, inp);
	}
	return g;
}

test('no gun on this job, the bag in hand, the clock running', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	assert.equal(g.player.held, null);
	assert.ok(g.home.bag);
	assert.equal(g.home.timeLeft, HOME_LIMIT);
	assert.equal(g.enemies.length, 0);
});

test('a runner gets home in time', () => {
	const g = play();
	assert.ok(g.complete, `not home: x ${Math.round(g.player.x)} of ${D.house}, late ${g.home.late}`);
	assert.ok(g.home.bag);
	assert.ok(g.time < HOME_LIMIT);
	assert.ok(g.home.flips >= 1, 'flipped');
});

test('a rake knocks the bag out; the door needs it; touching it gives it back', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	const rake = D.traps.find((t) => t.kind === 'rake');
	Object.assign(g.player, { x: rake.x - 30, y: FLOOR, vx: 0, onGround: true });
	for (let i = 0; i < 30 && g.home.bag; i++) g.step(1 / 60, { ...NO_INPUT, right: true });
	assert.equal(g.home.bag, false, 'dropped');
	assert.equal(g.home.drops, 1);
	Object.assign(g.player, { x: rake.x + 400, y: FLOOR, vx: 0 });
	for (let i = 0; i < 90; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.home.bag, false);
	// at the door without it: no way in
	Object.assign(g.player, { x: D.house + 10, y: FLOOR, vx: 0 });
	for (let i = 0; i < 20; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.complete, false);
	// walk to the bag
	Object.assign(g.player, { x: g.home.loose.x, y: g.home.loose.y });
	for (let i = 0; i < 40 && !g.home.bag; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.home.bag, 'picked back up');
});

test('the clock runs out: mum wakes up', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.time = HOME_LIMIT - 0.05;
	for (let i = 0; i < 10; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.home.late && g.over && !g.complete);
});

// ---------- the hitboxes (2026-11-29, the user: "i luften i linje med den så blir man fortfarande stoppad") ----------
/** put the player somewhere and run a few frames; did the bag drop? */
function at(x, y, ground, extra = {}) {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.home.dogs.forEach((d) => (d.x = d.home = -9999));
	Object.assign(g.player, { x, y, vx: 0, vy: 0, onGround: ground, ...extra });
	for (let i = 0; i < 3; i++) {
		if (!ground) Object.assign(g.player, { x, y, vy: 0, onGround: false });
		g.step(1 / 60, NO_INPUT);
	}
	return g;
}
const line = D.traps.find((t) => t.kind === 'line');
const rake = D.traps.find((t) => t.kind === 'rake');
const lego = D.traps.find((t) => t.kind === 'lego');

test('washing line: standing under it drops the bag; over it, beside it or sliding under it does not', () => {
	const ly = FLOOR - line.h;
	assert.equal(at(line.x, FLOOR, true).home.bag, false, 'standing under it');
	assert.ok(at(line.x, ly - 4, false).home.bag, 'in the air over it');
	const [, x1] = trapBox(line);
	assert.ok(at(x1 + 14, FLOOR, true).home.bag, 'just past its pole');
	assert.ok(at(line.x, FLOOR, true, { slideT: 0.4, stance: 'slide' }).home.bag, 'sliding under it');
});

test('rake / Lego: only with your feet on the ground on top of it, never in the air above it', () => {
	const [r0, r1] = trapBox(rake);
	assert.equal(at((r0 + r1) / 2, FLOOR, true).home.bag, false, 'stepped on the rake');
	assert.ok(at((r0 + r1) / 2, FLOOR - 40, false).home.bag, 'in the air over the rake');
	assert.ok(at(rake.x - 22, FLOOR, true).home.bag, 'on the handle end');
	const g = at(lego.x, FLOOR - 50, false);
	assert.equal(g.player.stun > 0.2, false, 'Lego in the air: nothing');
});

test('dog: it bites at its height, not when you are above its back', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	const d = g.home.dogs[0];
	const [, , h] = dogBox(d);
	Object.assign(d, { x: 1000, awake: true, bite: 0 });
	Object.assign(g.player, { x: 1000, y: FLOOR - h - 6, vy: 0, onGround: false });
	g.step(1 / 60, NO_INPUT);
	assert.ok(g.home.bag, 'jumped over it');
	Object.assign(d, { x: 1000, awake: true, bite: 0 });
	Object.assign(g.player, { x: 1010, y: FLOOR, vy: 0, onGround: true });
	g.step(1 / 60, NO_INPUT);
	assert.equal(g.home.bag, false, 'bitten on the ground');
});

test('a normal sprint jump clears a washing line (no clothesline in the air)', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.home.dogs.forEach((d) => (d.x = d.home = d.x0 = d.x1 = -9999));
	const [x0, x1] = trapBox(line);
	Object.assign(g.player, { x: x0 - 120, y: FLOOR, vx: 0, onGround: true });
	for (let i = 0; i < 80; i++) g.step(1 / 60, { ...NO_INPUT, right: true, sprint: true, jump: i >= 9 && i < 25, aimX: g.player.x + 200, aimY: FLOOR - 60 });
	assert.ok(g.player.x > x1, 'got past it');
	assert.ok(g.home.bag, 'kept the bag');
});

// Abscars Madness: Run Home (homeRun.ts). A simple runner that sprints right, jumps fences / rakes / Lego, slides
// under washing lines and goes back for the bag when it drops gets home before mum wakes up; no gun on this job; the
// door won't open without the bag; a rake knocks the bag out; a full-speed jump is a flip; the clock runs out = late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { HOME_LEVEL, HOME_LIMIT } from '../src/lib/mayhem/homeRun.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const D = HOME_LEVEL.home;

function runner(g) {
	const p = g.player, h = g.home;
	const inp = { ...NO_INPUT, aimX: p.x + 200, aimY: p.y - 60 };
	if (!h.bag && h.loose) {
		const dir = h.loose.x < p.x ? -1 : 1;
		inp[dir < 0 ? 'left' : 'right'] = true;
		const back = D.traps.find((t) => t.kind === 'line' && (t.x - p.x) * dir < 120 && (t.x - p.x) * dir > 30);
		const dogBack = h.dogs.find((d) => d.awake && (d.x - p.x) * dir > 0 && (d.x - p.x) * dir < 90);
		if (dogBack) inp.jump = true;
		else if (back && p.onGround) inp.slide = true;
		return inp;
	}
	inp.right = true;
	inp.sprint = true;
	const wall = HOME_LEVEL.blocks.find((b) => b.x > p.x && b.x - p.x < 70 && b.y < p.y - 4);
	const trap = D.traps.find((t) => (t.kind === 'rake' || t.kind === 'lego') && t.x > p.x && t.x - p.x < 60);
	const line = D.traps.find((t) => t.kind === 'line' && t.x - p.x < 120 && t.x - p.x > 30);
	const dog = g.home.dogs.find((d) => d.awake && d.x > p.x && d.x - p.x < 90);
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

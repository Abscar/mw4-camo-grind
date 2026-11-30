// Abscars Madness: Run Home (homeRun.ts). A simple runner that sprints right and jumps fences / rakes / Lego / dogs
// gets home before mum wakes up; no gun on this job; a hit (rake, dog) stuns you but the bag stays in your hand
// (2026-11-30); no washing lines; two dogs roam; jumps are lower than in the campaign; the clock runs out = late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { HOME_JUMP, HOME_LEVEL, HOME_LIMIT, dogBox, trapBox } from '../src/lib/mayhem/homeRun.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { LEVELS } from '../src/lib/mayhem/levels.ts';

const D = HOME_LEVEL.home;

function runner(g) {
	const p = g.player, h = g.home;
	const inp = { ...NO_INPUT, aimX: p.x + 200, aimY: p.y - 60 };
	inp.right = true;
	inp.sprint = true;
	const wall = HOME_LEVEL.blocks.find((b) => b.x > p.x && b.x - p.x < 70 && b.y < p.y - 4);
	const trap = D.traps.find((t) => (t.kind === 'rake' || t.kind === 'lego') && t.x > p.x && t.x - p.x < 60);
	const dog = h.dogs.find((d) => d.awake && d.bite <= 0.4 && Math.abs(d.x - p.x) < 90);
	if (wall || trap || dog) inp.jump = true;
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

test('a rake hits you (stun, a small push back) but the bag stays in your hand; the door lets you in', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	const rake = D.traps.find((t) => t.kind === 'rake');
	Object.assign(g.player, { x: rake.x - 30, y: FLOOR, vx: 0, onGround: true });
	for (let i = 0; i < 30 && g.home.drops === 0; i++) g.step(1 / 60, { ...NO_INPUT, right: true });
	assert.equal(g.home.drops, 1, 'hit');
	assert.ok(g.home.bag, 'kept the bag');
	assert.ok(Math.abs(g.player.vx) <= 160, 'only a small push');
	Object.assign(g.player, { x: D.house + 10, y: FLOOR, vx: 0, onGround: true });
	for (let i = 0; i < 20 && !g.complete; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.complete, 'in through the door');
});

test('no washing lines any more', () => {
	assert.equal(D.traps.filter((t) => t.kind === 'line').length, 0);
});

test('jumps are lower than in the campaign, but still clear every fence', () => {
	const peak = (lv) => {
		const g = new Mayhem(lv, STARTER, [], 1);
		if (g.home) g.home.dogs.forEach((d) => (d.x = d.home = d.x0 = d.x1 = -9999));
		Object.assign(g.player, { x: 200, y: FLOOR, vx: 0, onGround: true });
		let top = FLOOR;
		for (let i = 0; i < 70; i++) {
			g.step(1 / 60, { ...NO_INPUT, jump: i < 30, aimX: g.player.x + 200, aimY: FLOOR - 60 });
			top = Math.min(top, g.player.y);
		}
		return FLOOR - top;
	};
	const home = peak(HOME_LEVEL.id);
	const camp = peak(LEVELS[0].id);
	assert.ok(HOME_JUMP < 1);
	assert.ok(home < camp * 0.7, `home ${Math.round(home)} vs campaign ${Math.round(camp)}`);
	const fences = HOME_LEVEL.blocks.filter((b) => b.w <= 14).map((b) => b.h);
	assert.ok(home > Math.max(...fences) + 6, `a single jump (${Math.round(home)}) clears the highest fence (${Math.max(...fences)})`);
});

test('a roaming dog trots its garden on its own and stays inside it', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	const d = g.home.dogs.find((x) => x.roam);
	assert.ok(d, 'there is a roaming dog');
	Object.assign(g.player, { x: 100, y: FLOOR, vx: 0, onGround: true });
	const seen = new Set();
	for (let i = 0; i < 60 * 10; i++) {
		g.step(1 / 60, NO_INPUT);
		seen.add(Math.round(d.x / 50));
		assert.ok(d.x >= d.x0 && d.x <= d.x1);
	}
	assert.ok(seen.size > 6, 'it moved around');
	assert.equal(d.awake, false, 'not chasing anybody');
});

test('the clock runs out: mum wakes up', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.time = HOME_LIMIT - 0.05;
	for (let i = 0; i < 10; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.home.late && g.over && !g.complete);
});

// ---------- the hitboxes (2026-11-29, the user: "i luften i linje med den så blir man fortfarande stoppad") ----------
/** put the player somewhere and run a few frames; were you hit? (`hit`) */
function at(x, y, ground, extra = {}) {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.home.dogs.forEach((d) => (d.x = d.home = -9999));
	Object.assign(g.player, { x, y, vx: 0, vy: 0, onGround: ground, ...extra });
	for (let i = 0; i < 3; i++) {
		if (!ground) Object.assign(g.player, { x, y, vy: 0, onGround: false });
		g.step(1 / 60, NO_INPUT);
	}
	g.hit = g.home.drops > 0;
	return g;
}
const rake = D.traps.find((t) => t.kind === 'rake');
const lego = D.traps.find((t) => t.kind === 'lego');

test('rake / Lego: only with your feet on the ground on top of it, never in the air above it', () => {
	const [r0, r1] = trapBox(rake);
	assert.ok(at((r0 + r1) / 2, FLOOR, true).hit, 'stepped on the rake');
	assert.ok(!at((r0 + r1) / 2, FLOOR - 40, false).hit, 'in the air over the rake');
	assert.ok(!at(rake.x - 22, FLOOR, true).hit, 'on the handle end');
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
	assert.equal(g.home.drops, 0, 'jumped over it');
	Object.assign(d, { x: 1000, awake: true, bite: 0 });
	Object.assign(g.player, { x: 1010, y: FLOOR, vy: 0, onGround: true });
	g.step(1 / 60, NO_INPUT);
	assert.equal(g.home.drops, 1, 'bitten on the ground');
	assert.ok(g.home.bag, 'still has the bag');
});

test('a runner without the double jump skill gets home too (the sheds and hedges are reachable)', () => {
	const g = play([]);
	assert.ok(g.complete, `not home: x ${Math.round(g.player.x)} of ${D.house}`);
});

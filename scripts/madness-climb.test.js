// Abscars Madness: climb surfaces + ledge grabs (src/lib/mayhem/climb.ts) and the test room "Testrum: klättring"
// (climbTest.ts). Run on the real engine: grab a pipe, climb onto the wall, catch a ledge you just miss, pull up, let
// go, kick off with the air jump + dash back, a fence sideways, a ladder onto a walkway, a rope kick-off to a ledge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { FLOOR, SPEED_BASE, LEVEL_BY_ID } from '../src/lib/mayhem/levels.ts';
import { CLIMB, CLIMB_KINDS, climbSpan } from '../src/lib/mayhem/climb.ts';
import { CLIMB_TEST, CLIMB_TEST_ID } from '../src/lib/mayhem/climbTest.ts';

const MOVES = [...SPEED_BASE];
const game = (x, y = FLOOR) => {
	const g = new Mayhem(CLIMB_TEST_ID, undefined, MOVES, 1, null, CLIMB_TEST);
	g.enemies = [];
	g.player.x = x;
	g.player.y = y;
	return g;
};
const run = (g, n, inp = {}) => {
	for (let i = 0; i < n; i++) g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x + 200, aimY: g.player.y - 60, ...(typeof inp === 'function' ? inp(i) : inp) });
};
const settle = (g) => run(g, 20);
/** run until cond() (at most n frames); true if it happened */
const until = (g, n, inp, cond) => {
	for (let i = 0; i < n; i++) {
		run(g, 1, typeof inp === 'function' ? inp(i) : inp);
		if (cond()) return true;
	}
	return false;
};

test('the test room: its own level, not in the campaign or the speedruns, climbs and ledges that fit the blocks', () => {
	assert.equal(LEVEL_BY_ID.get(CLIMB_TEST_ID), undefined);
	const L = CLIMB_TEST;
	assert.ok(L.climbs.length >= 4 && L.ledges.length >= 4);
	for (const k of CLIMB_KINDS) assert.ok(L.climbs.some((c) => c.kind === k), k);
	for (const c of L.climbs) {
		assert.ok(c.top < (c.bottom ?? FLOOR) - 60, 'tall enough');
		const s = climbSpan(c);
		assert.ok(s.x0 > 0 && s.x1 < L.w);
	}
	// every ledge is the top corner of a block, the top behind it is free to stand on
	for (const l of L.ledges) {
		const b = L.blocks.find((b) => b.y === l.y && (l.dir === 1 ? b.x === l.x : b.x + b.w === l.x));
		assert.ok(b, `ledge ${l.x},${l.y} on a block`);
	}
	assert.ok(L.exit > L.ledges.at(-1).x);
});

test('pipe: ▲ at the foot grabs (no jump), ▲ climbs, the top puts you on the wall', () => {
	const g = game(282);
	settle(g);
	run(g, 1, { gas: true, jump: true });
	assert.ok(g.climb.on, 'grabbed');
	assert.equal(g.climb.on.c.kind, 'pipe');
	const y0 = g.player.y;
	run(g, 20, { gas: true });
	assert.ok(g.player.y < y0 - 40, 'climbs up');
	run(g, 120, { gas: true });
	assert.equal(g.climb.busy, false);
	assert.ok(g.player.onGround && g.player.y === 240, 'on top of the wall');
});

test('pipe: ▼ climbs down and steps off at the foot; jump with a direction kicks off with air jump + dash back', () => {
	const g = game(282);
	settle(g);
	run(g, 1, { gas: true, jump: true });
	run(g, 40, { gas: true });
	g.player.airDash = 1;
	run(g, 1, { jump: true, left: true });
	assert.equal(g.climb.on, null);
	assert.ok(g.player.vx < -200 && g.player.vy < -400, 'kicked off left');
	assert.equal(g.player.jumps, 1);
	assert.equal(g.player.airDash, 0);
	// the air jump still works right after
	run(g, 6);
	run(g, 1, { jump: true });
	assert.equal(g.player.jumps, 2);
	// down: back on the pipe, all the way to the floor
	const h = game(282);
	settle(h);
	run(h, 1, { gas: true, jump: true });
	run(h, 30, { gas: true });
	run(h, 200, { down: true });
	assert.equal(h.climb.busy, false);
	assert.ok(h.player.onGround && h.player.y === FLOOR);
	assert.equal(h.player.slam, false, 'no ground slam from ▼ on a pipe');
});

test('ledge: falling just short of a wall with the hands under its edge catches it; ▲ pulls up onto it', () => {
	const g = game(560, 260);
	g.player.vx = 0;
	g.player.vy = 120;
	// hands 98 over the feet: put them a little under the edge (y 170), steering into the wall
	g.player.y = 170 + CLIMB.hang + 6;
	g.player.x = 600 - CLIMB.half - 3;
	run(g, 1, { right: true });
	assert.ok(g.climb.hang, 'caught');
	assert.equal(g.player.facing, 1);
	run(g, 30);
	assert.ok(g.climb.hang, 'still hanging without input');
	run(g, 1, { gas: true });
	run(g, 30);
	assert.equal(g.climb.busy, false);
	assert.ok(g.player.onGround && g.player.y === 170 && g.player.x > 600, 'standing on top');
});

test('ledge: a real jump from wall A that falls short of wall B ends hanging from B', () => {
	const g = game(420, 240);
	settle(g);
	assert.ok(g.player.onGround && g.player.y === 240, 'on wall A');
	let caught = false;
	run(g, 90, (i) => {
		if (g.climb.hang) caught = true;
		return { right: true, jump: i < 25 };
	});
	assert.ok(caught, 'caught the ledge');
});

test('ledge: ▼ lets go (no regrab straight away); jump away from the wall kicks off', () => {
	const g = game(560);
	g.player.y = 170 + CLIMB.hang + 4;
	g.player.x = 600 - CLIMB.half - 2;
	g.player.vy = 100;
	run(g, 1, { right: true });
	assert.ok(g.climb.hang);
	run(g, 1, { down: true });
	assert.equal(g.climb.hang, null);
	run(g, 5, { right: true });
	assert.equal(g.climb.hang, null, 'no instant regrab');
	assert.equal(g.player.slam, false);
	const h = game(560);
	h.player.y = 170 + CLIMB.hang + 4;
	h.player.x = 600 - CLIMB.half - 2;
	h.player.vy = 100;
	run(h, 1, { right: true });
	run(h, 1, { left: true, jump: true });
	assert.equal(h.climb.hang, null);
	assert.ok(h.player.vx < -200 && h.player.vy < 0);
});

test('a ledge is not caught while flying up fast, or when steering away', () => {
	const g = game(560);
	g.player.y = 170 + CLIMB.hang + 4;
	g.player.x = 600 - CLIMB.half - 2;
	g.player.vy = -500;
	run(g, 1, { right: true });
	assert.equal(g.climb.hang, null);
	const h = game(560);
	h.player.y = 170 + CLIMB.hang + 4;
	h.player.x = 600 - CLIMB.half - 2;
	h.player.vy = 100;
	run(h, 1, { left: true });
	assert.equal(h.climb.hang, null);
});

test('fence: climb, ← / → along it, over the top onto the wall behind', () => {
	const g = game(930);
	settle(g);
	run(g, 1, { gas: true });
	assert.equal(g.climb.on?.c.kind, 'fence');
	const x0 = g.player.x;
	run(g, 20, { right: true });
	assert.ok(g.player.x > x0 + 20, 'moves along the fence');
	assert.ok(g.climb.on, 'still on it');
	assert.ok(until(g, 200, { gas: true, right: true }, () => g.climb.pull), 'climbs over the top');
	assert.ok(until(g, 30, {}, () => !g.climb.busy));
	assert.ok(g.player.onGround && g.player.y === 300 && g.player.x > 1000, 'on the wall behind');
});

test('ladder: up onto the walkway', () => {
	const g = game(1310);
	settle(g);
	run(g, 1, { gas: true });
	assert.equal(g.climb.on?.c.kind, 'ladder');
	run(g, 150, { gas: true });
	assert.equal(g.climb.busy, false);
	assert.ok(g.player.onGround && g.player.y === 190);
});

test('rope: jump at it with ▲ held grabs in the air; kick off right reaches the high wall (ledge or top)', () => {
	const g = game(1620);
	settle(g);
	let grabbed = false;
	run(g, 60, (i) => {
		if (g.climb.on) grabbed = true;
		return { gas: true, jump: i < 25, right: i < 14 };
	});
	assert.ok(grabbed && g.climb.on?.c.kind === 'rope', 'on the rope');
	run(g, 60, { gas: true });
	let up = false;
	run(g, 100, (i) => {
		if (g.climb.hang || (g.player.onGround && g.player.y === 210)) up = true;
		if (g.climb.hang) return { gas: true };
		return { right: true, jump: i === 0 };
	});
	assert.ok(up, 'hanging from / standing on wall D');
});

test('dying lets go of everything', () => {
	const g = game(282);
	settle(g);
	run(g, 1, { gas: true, jump: true });
	assert.ok(g.climb.on);
	g.climb.reset();
	assert.equal(g.climb.busy, false);
});

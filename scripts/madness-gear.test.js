// Abscars Madness' speedrun gear (src/lib/mayhem/gear.ts, 2026-12-01): the grappling hook swings you over a gap,
// a zipline carries you down fast, spring shoes bounce, crystals give the dash back, Holk Energy speeds you up and the
// Freeze Watch stops the machines. Run on the real engine with the gear levels (sr11–sr14).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { SPEED_BASE, SPEEDRUN, FLOOR } from '../src/lib/mayhem/levels.ts';
import { GEAR, GEAR_KINDS } from '../src/lib/mayhem/gear.ts';

const game = (id, kit = []) => {
	const g = new Mayhem(id, undefined, [...SPEED_BASE, ...kit], 1);
	g.enemies = [];
	return g;
};
const run = (g, n, inp = {}) => {
	for (let i = 0; i < n; i++) g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x + 200, aimY: g.player.y - 60, ...(typeof inp === 'function' ? inp(i) : inp) });
};

test('every gear level uses known gear inside the level', () => {
	for (const l of SPEEDRUN) {
		for (const it of l.gear ?? []) {
			assert.ok(GEAR_KINDS.includes(it.kind), `${l.id}: ${it.kind}`);
			assert.ok(it.x > 0 && it.x < l.w, `${l.id}: ${it.kind} at ${it.x}`);
		}
		for (const r of l.rings ?? []) assert.ok(r.y > (l.top ?? 0) + 30 && r.x > 0 && r.x < l.w, `${l.id}: ring at ${r.x},${r.y}`);
		for (const z of l.zips ?? []) assert.ok(z.x0 !== z.x1 && z.x0 > 0 && z.x1 < l.w, `${l.id}: zip`);
		if (l.rings?.length) assert.ok(l.gear?.some((it) => it.kind === 'hook' && it.x < l.rings[0].x), `${l.id}: the hook lies before the first ring`);
	}
});

test('the hook: you take it, hang from a ring, swing and fly off far', () => {
	const g = game('sr11');
	const hook = g.gear.items.find((it) => it.kind === 'hook');
	g.player.x = hook.x - 40;
	run(g, 30, { right: true });
	assert.equal(g.gear.hook, true, 'took the hook');
	// run off the last ground with a full jump, hang from each ring and let go on the way up past it
	let hung = 0, hold = 0, far = 0;
	run(g, 60 * 12, () => {
		const p = g.player, gr = g.gear;
		if (gr.rope && !hung) hung = 1;
		const roped = !!gr.rope;
		const pick = roped ? !(p.x > gr.rope.r.x + 60 && p.vy < 0) : !!gr.near && gr.near.x > p.x - 20;
		if (p.onGround && p.x > 560 && p.x < 640) hold = 22;
		// falling low between rings: the double jump
		if (!roped && !p.onGround && p.vy > 200 && !gr.near && p.y > 380 && p.jumps < 2 && hold <= 0) hold = 18;
		const jump = hold-- > 0;
		far = Math.max(far, p.x);
		return { right: true, jump, pick };
	});
	assert.ok(hung, 'hung from a ring');
	assert.ok(g.complete && g.deaths === 0, `swung all the way across (got to ${Math.round(far)}, ${g.deaths} deaths)`);
});

test('a zipline carries you down faster than running', () => {
	const g = game('sr12');
	const z = g.gear.zips[0];
	g.player.x = 300;
	g.player.y = -1100;
	let rode = false, top = 0;
	run(g, 60 * 3, (i) => {
		if (g.gear.zip) {
			rode = true;
			top = Math.max(top, Math.abs(g.player.vx));
		}
		return { right: true };
	});
	assert.ok(rode, 'caught the cable');
	assert.ok(top > 500, `rode at ${Math.round(top)} px/s`);
	assert.ok(g.player.x > z.x1 - 200 || g.player.y > z.y1, `got down the cable (${Math.round(g.player.x)}, ${Math.round(g.player.y)})`);
});

test('spring shoes bounce you back up; ▼ lands normally', () => {
	const g = game('sr14');
	g.gear.springT = GEAR.springT;
	g.player.y = FLOOR - 200;
	g.player.x = 450;
	let up = 0;
	run(g, 60, () => ({}));
	run(g, 50, () => {
		up = Math.max(up, FLOOR - g.player.y);
		return {};
	});
	assert.ok(up > 100, `bounced ${Math.round(up)} high`);
	const h = game('sr14');
	h.gear.springT = GEAR.springT;
	h.player.y = FLOOR - 200;
	h.player.x = 450;
	run(h, 90, { down: true });
	assert.ok(h.player.onGround, 'held ▼: stood still');
});

test('a crystal gives the air dash back; Holk Energy speeds you up', () => {
	const g = game('sr14');
	const c = g.gear.items.find((it) => it.kind === 'crystal');
	g.player.x = c.x;
	g.player.y = c.y + 40;
	g.player.onGround = false;
	g.player.airDash = 1;
	g.player.jumps = 2;
	g.player.dashCool = 0.2;
	run(g, 1);
	assert.equal(g.player.airDash, 0);
	assert.ok(c.back > 0, 'it went');
	run(g, 60 * 3);
	assert.equal(c.back, 0, 'and came back');

	const fast = game('sr14');
	const can = fast.gear.items.find((it) => it.kind === 'holk');
	fast.player.x = can.x - 10;
	run(fast, 2, { right: true });
	assert.ok(fast.gear.turboT > 0, 'took the can');
	let v = 0;
	run(fast, 20, () => ((v = Math.max(v, fast.player.vx)), { right: true }));
	assert.ok(v > 255 * 1.2, `ran at ${Math.round(v)}`);
});

test('the Freeze Watch stops the lifts and puts the lasers out; the clock keeps going', () => {
	const g = game('sr13');
	g.gear.freezeT = GEAR.freezeT;
	const y0 = g.movers.map((m) => m.y);
	const t0 = g.time;
	run(g, 60);
	assert.deepEqual(g.movers.map((m) => m.y), y0, 'the lifts stood still');
	assert.ok(g.lasers.every((l) => !l.on), 'the lasers are out');
	assert.ok(g.time > t0 + 0.9, 'the speedrun clock kept ticking');
	run(g, 60 * 3);
	assert.notDeepEqual(g.movers.map((m) => m.y), y0, 'and they move again after');
});

test('dying resets the timers but keeps the hook', () => {
	const g = game('sr11');
	g.gear.hook = true;
	g.gear.turboT = 2;
	g.player.x = 1000;
	g.player.y = FLOOR + 300; // in the water
	run(g, 60 * 4);
	assert.ok(g.deaths > 0);
	assert.equal(g.gear.turboT, 0);
	assert.equal(g.gear.hook, true);
});

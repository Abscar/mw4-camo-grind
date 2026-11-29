// Abscars Madness' barricades (2026-11-29; later the same day the levels' barricades became gates into rooms,
// rooms.ts / madness-rooms.test.js: the barricade itself still works, so these tests put one in by hand) (2026-11-29, the user: "outdoors or high ceilings, where we don't go up or down … barriers
// so you can't just jump-dash through the whole level"): full-height scrap barricades you have to break through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BARRICADE_HP, CEIL, FLOOR, LEVELS } from '../src/lib/mayhem/levels.ts';

/** level 1 with a barricade where its first gate stands (the gate taken out) */
function withBarricade() {
	const g = new Mayhem('o1', undefined, [], 1);
	g.enemies = [];
	const at = g.blocks.find((b) => b.kind === 'gate');
	g.blocks = g.blocks.filter((b) => b.kind !== 'gate');
	const bar = { id: 'bx', x: at.x, y: CEIL, w: 30, h: FLOOR - CEIL, kind: 'barricade', hp: BARRICADE_HP, open: false, openT: 0, gone: false, hitT: 0 };
	g.blocks.push(bar);
	return { g, bar };
}
import { Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';

test('every gate (where the barricades stood) stands on the ground, clear of spawns, pickups and puzzle pieces', () => {
	let n = 0;
	for (const l of LEVELS)
		for (const b of l.blocks) {
			if (b.kind !== 'gate') continue;
			n++;
			const at = `${l.id} ${b.id}`;
			assert.ok(l.ground.some(([a, z]) => b.x - 20 >= a && b.x + b.w + 20 <= z), `${at} stands on the ground`);
			assert.ok(b.y <= 60 && b.y + b.h === FLOOR, `${at} goes from the ceiling to the floor`);
			const near = (x) => x > b.x - 40 && x < b.x + b.w + 40;
			for (const e of l.enemies) if ((e.y ?? FLOOR) === FLOOR) assert.ok(!near(e.x), `${at}: not on the ${e.kind} at ${e.x}`);
			for (const p of [...l.guns, ...l.burgers, ...l.crates, ...l.barrels, ...l.keys, ...l.switches, ...l.lasers]) assert.ok(!near(p.x), `${at}: not on something at ${p.x}`);
			for (const c of l.checkpoints) assert.ok(!near(typeof c === 'number' ? c : c[0]), `${at}: not on a checkpoint`);
			assert.ok(!near(l.start) && !near(l.exit), `${at}: not at the start or exit`);
			for (const o of l.blocks) if (o !== b) assert.ok(o.x + o.w < b.x - 40 || o.x > b.x + b.w + 40, `${at}: not on ${o.id}`);
		}
	assert.ok(n >= 15, `gates placed: ${n}`);
});

test('a barricade stops jumping and dashing, and comes down when shot', () => {
	const { g, bar } = withBarricade();
	assert.equal(bar.hp, BARRICADE_HP);
	g.player.x = bar.x - 200;
	g.player.y = FLOOR;
	// run, jump, double jump and dash at it for 3 s
	for (let i = 0; i < 180; i++) {
		const p = g.player;
		g.step(1 / 60, { ...NO_INPUT, right: true, aimX: p.x + 200, aimY: p.y - 60, jump: i % 30 < 12, dash: i % 30 === 14 });
	}
	assert.ok(g.player.x < bar.x, `still on this side (${Math.round(g.player.x)} < ${bar.x})`);
	// shoot it
	for (let i = 0; i < 60 * 8 && !bar.gone; i++) {
		if (g.player.held) g.player.held.ammo = 99;
		g.step(1 / 60, { ...NO_INPUT, aimX: bar.x + 400, aimY: FLOOR - 70, fire: i % 2 === 0 });
	}
	assert.ok(bar.gone, `barricade down (hp ${bar.hp}, x ${Math.round(g.player.x)}, held ${JSON.stringify(g.player.held)})`);
	for (let i = 0; i < 120; i++) g.step(1 / 60, { ...NO_INPUT, right: true, aimX: g.player.x + 200, aimY: FLOOR - 60 });
	assert.ok(g.player.x > bar.x + bar.w, 'walks through once it is down');
});

test('an explosion and fists hurt a barricade too', () => {
	const { g, bar } = withBarricade();
	g.blast(bar.x - 30, FLOOR - 40, 1);
	assert.ok(bar.hp < BARRICADE_HP, 'a blast hits it');
	const after = bar.hp;
	g.player.held = null;
	g.player.x = bar.x - 14;
	g.player.y = FLOOR;
	for (let i = 0; i < 60; i++) g.step(1 / 60, { ...NO_INPUT, aimX: bar.x + 100, aimY: FLOOR - 60, fire: i % 2 === 0 });
	assert.ok(bar.hp < after, `a punch chips it (${after} → ${bar.hp})`);
});

test('drawing a barricade always finishes (a plate loop once froze the game when a barricade came on screen)', async () => {
	const { barricade } = await import('../src/lib/mayhem/render.ts');
	// a fake canvas: every call does nothing, gradients are fakes too
	const ctx = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
	let n = 0;
	for (const x of [700, 1150, 2350])
		for (const hp of [BARRICADE_HP, BARRICADE_HP * 0.6, BARRICADE_HP * 0.3, 1]) {
			barricade(ctx, { x, y: CEIL, w: 30, h: FLOOR - CEIL, hp, hitT: 0.1 }, BARRICADE_HP, 1);
			n++;
		}
	// odd sizes and spots too (the loop depended on where the plates happened to land)
	for (let x = 0; x < 4000; x += 37) for (const h of [200, 460, 470]) { barricade(ctx, { x, y: 40, w: 30, h, hp: 450 }, 450, 0); n++; }
	assert.ok(n > 300);
});

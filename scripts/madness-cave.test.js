// Abscars Madness' Cave (src/lib/mayhem/caveMap.ts): one big connected cave, gated by items. Checked on the tile
// grid with a plain single jump (≈ 3 tiles up, 4 across; the engine's held jump rises ≈ 150 px and carries ≈ 200):
//  - without the pickaxe you reach the pickaxe, but not the headlamp or the den;
//  - with the pickaxe you reach the headlamp; with the headlamp the dark part and the den; the crystal behind the
//    boss door; every ore, mushroom, camp and burger; and from everywhere you can get back to the start (no traps).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAVE, CAVE_LEVEL, CAVE_Y0, COLS, ROWS, T } from '../src/lib/mayhem/caveMap.ts';

const L = CAVE_LEVEL;
const D = CAVE;
const col = (x) => Math.floor(x / T);
const row = (y) => Math.round((y - CAVE_Y0) / T);
const plats = L.platforms.map((p) => ({ c0: col(p.x), c1: col(p.x + p.w - 1), r: row(p.y) }));

function grid(st) {
	const solid = new Uint8Array(COLS * ROWS);
	for (let i = 0; i < solid.length; i++) solid[i] = D.rock[i];
	for (const b of L.blocks) {
		if (b.kind === 'wall') continue;
		const open = b.kind === 'door' ? st.boss : st.pick && (!D.hard.includes(b.id) || st.pick2);
		if (open) continue;
		for (let r = row(b.y); r < row(b.y + b.h); r++) for (let c = col(b.x); c <= col(b.x + b.w - 1); c++) solid[r * COLS + c] = 1;
	}
	const dark = (c, r) => !st.lamp && D.dark.some((d) => c * T >= d.x0 && c * T < d.x1 && (r - 1) * T + CAVE_Y0 >= d.y0 && (r - 1) * T + CAVE_Y0 < d.y1);
	const rockAt = (c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS || solid[r * COLS + c] === 1;
	const plank = (c, r) => plats.some((p) => p.r === r && c >= p.c0 && c <= p.c1);
	const clear = (c, r) => !rockAt(c, r) && !dark(c, r);
	const body = (c, fr) => clear(c, fr - 1) && clear(c, fr - 2) && clear(c, fr - 3);
	const stand = (c, fr) => body(c, fr) && (rockAt(c, fr) || plank(c, fr));
	return { rockAt, plank, clear, body, stand };
}

/** every standing spot reachable from (c, fr), and the moves between spots */
function moves(g, c, fr) {
	const out = [];
	// fall straight down from (c, r) until something holds you
	const fallFrom = (cc, r) => {
		for (let k = r; k < ROWS; k++) {
			if (!g.body(cc, k)) return;
			if (g.stand(cc, k)) return out.push([cc, k]);
		}
	};
	for (const d of [-1, 1]) {
		if (g.stand(c + d, fr)) out.push([c + d, fr]);
		else if (g.body(c + d, fr)) fallFrom(c + d, fr);
	}
	// drop through a plank
	if (g.plank(c, fr) && !g.rockAt(c, fr)) fallFrom(c, fr + 1);
	// jumps: up to 3 rows up, up to 4 columns across (rise in place, then drift over)
	for (let up = 0; up <= 3; up++) {
		if (!g.body(c, fr - up)) break;
		const top = fr - up;
		for (const d of [-1, 1])
			for (let k = 1; k <= 4; k++) {
				const cc = c + d * k;
				if (!g.body(cc, top)) break;
				if (g.stand(cc, top)) out.push([cc, top]);
				else fallFrom(cc, top);
			}
	}
	return out;
}

function reach(st, from = [col(D.lift.x), row(D.lift.y)]) {
	const g = grid(st);
	const seen = new Set([from.join(',')]);
	const q = [from];
	while (q.length) {
		const [c, r] = q.pop();
		for (const m of moves(g, c, r)) {
			const k = m.join(',');
			if (!seen.has(k)) {
				seen.add(k);
				q.push(m);
			}
		}
	}
	return { seen, g };
}
/** a thing standing at (x, y) is reachable: a spot within a column of it on the same floor */
const got = (seen, x, y) => [-1, 0, 1].some((d) => seen.has(`${col(x) + d},${row(y)}`));

test('the start and every thing stand on something', () => {
	const g = grid({ pick: true, pick2: true, lamp: true, boss: true });
	const all = [D.lift, D.crystal, ...D.ores, ...D.shrooms, ...D.camps, ...D.items, ...L.burgers, ...L.enemies];
	for (const p of all) assert.ok(g.stand(col(p.x), row(p.y)), `nothing to stand on at ${col(p.x)},${row(p.y)}`);
});

test('without the pickaxe: the pickaxe yes, the headlamp and the den no', () => {
	const { seen } = reach({});
	const item = (id) => D.items.find((i) => i.id === id);
	assert.ok(got(seen, item('pick').x, item('pick').y), 'pickaxe out of reach');
	assert.ok(!got(seen, item('lamp').x, item('lamp').y), 'headlamp reachable without the pickaxe');
	assert.ok(!got(seen, D.crystal.x, D.crystal.y));
	assert.ok(got(seen, D.camps[0].x, D.camps[0].y));
});

test('with the pickaxe: the headlamp; with the headlamp: the den; the crystal behind the boss door', () => {
	const item = (id) => D.items.find((i) => i.id === id);
	const a = reach({ pick: true }).seen;
	assert.ok(got(a, item('lamp').x, item('lamp').y), 'headlamp out of reach with the pickaxe');
	assert.ok(!got(a, D.camps[2].x, D.camps[2].y), 'the deep camp is reachable in the dark');
	const b = reach({ pick: true, lamp: true }).seen;
	assert.ok(got(b, D.camps[2].x, D.camps[2].y), 'deep camp out of reach');
	assert.ok(got(b, D.crystal.x - 3 * T, D.crystal.y) || got(b, D.crystal.x - 4 * T, D.crystal.y), 'the den out of reach');
	assert.ok(!got(b, D.crystal.x, D.crystal.y), 'the crystal is reachable with the door shut');
	const c = reach({ pick: true, lamp: true, boss: true }).seen;
	assert.ok(got(c, D.crystal.x, D.crystal.y), 'crystal out of reach');
});

test('everything can be reached, and from everywhere you get back to the start', () => {
	const st = { pick: true, pick2: true, lamp: true, boss: true };
	const { seen } = reach(st);
	for (const p of [...D.ores, ...D.shrooms, ...D.camps, ...L.burgers]) assert.ok(got(seen, p.x, p.y), `out of reach: ${p.id ?? ''} ${col(p.x)},${row(p.y)}`);
	const start = `${col(D.lift.x)},${row(D.lift.y)}`;
	// the reverse: every spot that can reach the start
	const g = grid(st);
	const back = new Map();
	for (const k of seen) {
		const [c, r] = k.split(',').map(Number);
		for (const m of moves(g, c, r)) {
			const mk = m.join(',');
			if (!back.has(mk)) back.set(mk, []);
			back.get(mk).push(k);
		}
	}
	const ok = new Set([start]);
	const q = [start];
	while (q.length) for (const k of back.get(q.pop()) ?? []) if (!ok.has(k)) ok.add(k), q.push(k);
	const stuck = [...seen].filter((k) => !ok.has(k));
	assert.deepEqual(stuck, [], 'spots you can get into but not out of');
});

test('the rock is a few hundred rectangles at most (collisions stay cheap)', () => {
	const rocks = L.blocks.filter((b) => b.kind === 'wall').length;
	assert.ok(rocks < 260, String(rocks));
});

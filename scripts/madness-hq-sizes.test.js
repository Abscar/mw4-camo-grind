// The HQ editor, more variety (2026-12-09, the user: "koppla saker på sidorna utav helipaden … trappor upp och trappor ner
// … i olika storlekar"): rooms / pieces beside the Helipad up on the roof, and stairwells 1, 2 or 3 flights long that go
// down or up. hq.ts reads the layout from storage when it loads, so this file sets it first.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const STD = {
	heli: [780, 0], war: [0, 270], barber: [480, 270], s1: [960, 270], workshop: [1152, 358], armory: [0, 580], lab: [480, 580], s2: [960, 580],
	sim: [1152, 668], admin: [2112, 668], gym: [240, 920], club: [720, 920], s3: [1200, 920], dealer: [1392, 1008], garage: [1872, 1008], pgarage: [2352, 1008]
};
// on the roof right of the Helipad: a corridor, a long stairwell down (3 flights), a landing, a short one up, a corridor
const LAY = {
	place: { ...STD, p1: [1260, 0], p6: [1740, 0], p2: [2220, 0], p3: [2796, 264], p4: [2956, 264], p5: [3148, 176] },
	ladders: [
		{ top: 'heli', bot: 'barber', wx: 840 },
		{ top: 'war', bot: 'armory', wx: 392 },
		{ top: 'lab', bot: 'gym', wx: 554 }
	],
	pieces: [
		{ key: 'p1', kind: 'hall', w: 480 },
		{ key: 'p6', kind: 'hall', w: 480 },
		{ key: 'p2', kind: 'stair', w: 576, n: 3 },
		{ key: 'p3', kind: 'hall', w: 160 },
		{ key: 'p4', kind: 'stair', w: 192 },
		{ key: 'p5', kind: 'hall', w: 160 }
	],
	flip: ['p4']
};
const store = new Map([['mw4-camo-grind:madness-hq-layout', JSON.stringify(LAY)]]);
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const L = await import('../src/lib/mayhem/hqLayout.ts');
const H = await import('../src/lib/mayhem/hq.ts');
const kinds = (lay) => L.problems(H.BOXES, lay, H.NEAR).map((p) => `${p.k}:${p.keys.join('+')}`);

test('pieces beside the Helipad, a long stairwell down and one up: no problems, and in use', () => {
	assert.deepEqual(kinds(LAY), []);
	assert.ok(H.CUSTOM_LAYOUT, 'the saved layout is used');
	assert.ok(H.JOINS.some((j) => j.a === 'heli' && j.b === 'p1'), 'a door on the Helipad’s side');
	const p2 = H.worldBox(H.AREA.get('p2'));
	assert.deepEqual([p2.x1 - p2.x0, p2.y1 - p2.y0], [576, 264], 'three flights: three times as wide and as deep');
	assert.equal(H.flightsIn(H.AREA.get('p2')), 3);
	assert.ok(L.sameLayout(L.cleanLayout(JSON.parse(JSON.stringify(LAY)), H.BOXES), LAY), 'read back the same (with its size)');
});

test('the Helipad stays the top: nothing higher than its floor, but beside it is fine', () => {
	const high = { ...LAY, flip: ['p2', 'p4'] };
	assert.ok(kinds(high).includes('roof:heli'), 'a stairwell going up from the roof');
	const side = { ...LAY, pieces: LAY.pieces.slice(0, 1), place: { ...STD, p1: [1260, 0] }, flip: [] };
	const left = { ...side, place: { ...STD, p1: [300, 0] } };
	assert.deepEqual(kinds(left), [], 'on the left side too');
	assert.deepEqual(kinds(side), []);
});

test('the floor of a long stairwell: flight after flight, each with its landings, no jumps', () => {
	const a = H.AREA.get('p2');
	const g = (x) => H.groundAt(a, x);
	assert.equal(g(a.x0), a.y0);
	assert.equal(g(a.x1), a.y1);
	for (let k = 1; k < 3; k++) assert.equal(g(a.x0 + k * H.STAIR_W + 30), a.y0 + k * H.STAIR_DROP, `landing ${k}`);
	let last = g(a.x0);
	for (let x = a.x0; x <= a.x1; x += 2) {
		const y = g(x);
		assert.ok(y >= last && y - last < 6, `steady at ${x - a.x0}`);
		last = y;
	}
	const up = H.AREA.get('p4');
	assert.ok(up.flip && H.groundAt(up, up.x1) === up.y1 && up.y1 < up.y0, 'the turned one goes up to the right');
});

test('walking: down the long stairwell from the roof and up the short one', () => {
	const hq = new H.Hq('heli');
	const NO = H.HQ_NO_INPUT;
	hq.p.x += H.worldBox(H.AREA.get('heli')).x1 - hq.wx - 30;
	for (let i = 0; i < 60 * 14 && hq.at.key !== 'p5'; i++) hq.step(1 / 60, { ...NO, right: true });
	assert.equal(hq.at.key, 'p5', `walked through to the far corridor (at ${hq.at.key})`);
	assert.equal(Math.round(hq.wy), 176);
});

test('the piece box: stairs S / M / L, down or up', () => {
	const base = { place: STD, ladders: [] };
	const m = L.addPiece(H.BOXES, base, 'stair', 0, { n: 2 });
	assert.deepEqual(m.lay.pieces, [{ key: 'p1', kind: 'stair', w: 384, n: 2 }]);
	assert.equal(m.lay.flip, undefined);
	const u = L.addPiece(H.BOXES, base, 'stair', 0, { n: 3, up: true });
	assert.deepEqual(u.lay.flip, ['p1']);
	const b = L.boxesOf(H.BOXES, u.lay).find((x) => x.key === 'p1');
	assert.deepEqual([b.w, b.drop], [576, -264]);
	const s = L.addPiece(H.BOXES, base, 'stair', 0, { n: 1 });
	assert.deepEqual(s.lay.pieces, [{ key: 'p1', kind: 'stair', w: 192 }], 'a small one stores like before');
	const odd = L.cleanLayout({ place: { ...STD, p1: [0, 2000] }, ladders: [], pieces: [{ key: 'p1', kind: 'stair', w: 9, n: 9 }] }, H.BOXES);
	assert.deepEqual(odd.pieces, [{ key: 'p1', kind: 'stair', w: 576, n: 3 }], 'a size too big is clamped, not dropped');
});

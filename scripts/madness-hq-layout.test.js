// The HQ layout as data (src/lib/mayhem/hqLayout.ts): the standard layout is clean, the doors come from who meets whom,
// swapping two rooms keeps the building whole, and a broken layout is caught.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOXES, CUSTOM_LAYOUT, DEFAULT_LAYOUT, JOINS, LADDERS, MAP_CELL, NEAR } from '../src/lib/mayhem/hq.ts';
import { addLadder, cleanLayout, joinsOf, problems, relink, rowOf, sameLayout, snapTo, swap } from '../src/lib/mayhem/hqLayout.ts';

const kinds = (lay) => problems(BOXES, lay, NEAR).map((p) => `${p.k}:${p.keys.join('+')}`);

test('the standard layout: no problems, the same doors and ladders as before', () => {
	assert.equal(CUSTOM_LAYOUT, null, 'no saved layout in Node');
	assert.deepEqual(kinds(DEFAULT_LAYOUT), []);
	const doors = JOINS.map((j) => `${j.a}|${j.b}|${j.door ? 'door' : 'open'}`).sort();
	assert.deepEqual(doors, ['barber|s1|door', 'club|s3|door', 'dealer|garage|open', 'garage|pgarage|door', 'gym|club|open', 'lab|s2|door', 's1|workshop|door', 's2|sim|door', 's3|dealer|door', 'war|barber|door', 'armory|lab|door', 'sim|admin|door'].sort());
	assert.deepEqual(LADDERS.map((l) => [l.top, l.bot, l.wx]), [['heli', 'barber', 840], ['war', 'armory', 392], ['lab', 'gym', 554]]);
	assert.deepEqual(MAP_CELL.heli, [2, 1]);
	assert.deepEqual(rowOf(BOXES, DEFAULT_LAYOUT.place, 's1'), ['war', 'barber', 's1', 'workshop']);
});

test('swapping two rooms as wide: they trade spots, ladders join the new rooms, still no problems', () => {
	const l = swap(BOXES, DEFAULT_LAYOUT, 'war', 'lab');
	assert.deepEqual(l.place.war, DEFAULT_LAYOUT.place.lab);
	assert.deepEqual(l.place.lab, DEFAULT_LAYOUT.place.war);
	assert.deepEqual(l.ladders.map((v) => [v.top, v.bot]), [['heli', 'barber'], ['lab', 'armory'], ['war', 'gym']]);
	assert.deepEqual(kinds(l), []);
	// in the same row
	const r = swap(BOXES, DEFAULT_LAYOUT, 'war', 'barber');
	assert.deepEqual(r.place.barber, [0, 270]);
	assert.deepEqual(r.place.war, [480, 270]);
	assert.ok(joinsOf(BOXES, r.place).some((j) => j.a === 'barber' && j.b === 'war'));
	// swapping back gives the standard layout again
	assert.ok(sameLayout(swap(BOXES, swap(BOXES, DEFAULT_LAYOUT, 'armory', 'dealer'), 'armory', 'dealer'), DEFAULT_LAYOUT));
});

test('swapping a narrow room with a wide one: the row moves along so the doors still meet', () => {
	const l = swap(BOXES, DEFAULT_LAYOUT, 'barber', 'workshop');
	assert.deepEqual(l.place.workshop, [480, 270]);
	assert.deepEqual(l.place.s1, [1440, 270]);
	assert.deepEqual(l.place.barber, [1632, 358]);
	assert.deepEqual(rowOf(BOXES, l.place, 'war'), ['war', 'workshop', 's1', 'barber']);
});

test('the roof and the stairwells cannot be swapped', () => {
	assert.equal(swap(BOXES, DEFAULT_LAYOUT, 'heli', 'war'), null);
	assert.equal(swap(BOXES, DEFAULT_LAYOUT, 's1', 'war'), null);
	assert.equal(swap(BOXES, DEFAULT_LAYOUT, 'war', 'war'), null);
});

test('problems: overlaps, a room nobody reaches, the roof, ladders that do not fit', () => {
	const over = { ...DEFAULT_LAYOUT, place: { ...DEFAULT_LAYOUT.place, armory: [100, 580] } };
	assert.ok(kinds(over).includes('overlap:armory+lab'));
	const far = { ...DEFAULT_LAYOUT, place: { ...DEFAULT_LAYOUT.place, pgarage: [4000, 2000] } };
	assert.ok(kinds(far).includes('reach:pgarage'));
	const low = { ...DEFAULT_LAYOUT, place: { ...DEFAULT_LAYOUT.place, heli: [780, 40] } };
	assert.ok(kinds(low).includes('roof:heli'));
	const out = { ...DEFAULT_LAYOUT, ladders: [{ top: 'war', bot: 'armory', wx: 470 }] };
	assert.ok(kinds(out).some((k) => k.startsWith('ladderOut')));
	const nearSt = { ...DEFAULT_LAYOUT, ladders: [...DEFAULT_LAYOUT.ladders, { top: 'barber', bot: 'lab', wx: 480 + 270 }] };
	assert.ok(kinds(nearSt).some((k) => k.startsWith('ladderNear') || k.startsWith('ladderOut')));
	const through = { ...DEFAULT_LAYOUT, ladders: [...DEFAULT_LAYOUT.ladders, { top: 'barber', bot: 'club', wx: 900 }] };
	assert.ok(kinds(through).some((k) => k === 'ladderThrough:lab'));
});

test('dragging: snaps to the neighbours, the roof only slides; ladders relink to the room now under them', () => {
	assert.deepEqual(snapTo(BOXES, DEFAULT_LAYOUT.place, 'pgarage', 2340, 1000), [2352, 1008]);
	assert.deepEqual(snapTo(BOXES, DEFAULT_LAYOUT.place, 'heli', 801, 300), [800, 0]);
	// the lab moves away, the Armory takes its spot: the lab↔gym ladder now starts in the Armory
	const before = DEFAULT_LAYOUT.place;
	const after = { ...before, lab: [0, 580], armory: [480, 580] };
	const ls = relink(BOXES, before, after, DEFAULT_LAYOUT.ladders);
	assert.deepEqual(ls[2], { top: 'armory', bot: 'gym', wx: 554 });
	assert.deepEqual(ls[1], { top: 'war', bot: 'lab', wx: 392 });
});

test('a new ladder finds a spot that fits; a stored layout is read back safely', () => {
	const l = addLadder(BOXES, DEFAULT_LAYOUT, 'barber', NEAR);
	assert.ok(l);
	assert.equal(l.ladders.length, 4);
	assert.equal(l.ladders[3].bot, 'lab');
	assert.deepEqual(kinds(l), []);
	assert.equal(addLadder(BOXES, DEFAULT_LAYOUT, 's1', NEAR), null);
	assert.equal(cleanLayout(null, BOXES), null);
	assert.equal(cleanLayout({ place: { war: [0, 0] }, ladders: [] }, BOXES), null, 'every area needs a place');
	const back = cleanLayout(JSON.parse(JSON.stringify({ ...DEFAULT_LAYOUT, ladders: [...DEFAULT_LAYOUT.ladders, { top: 'nope', bot: 'war', wx: 1 }] })), BOXES);
	assert.ok(sameLayout(back, DEFAULT_LAYOUT), 'unknown rooms are dropped');
});

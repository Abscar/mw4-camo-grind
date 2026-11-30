// Operation Holk, the hidden side quest in Abscars Madness' HQ (src/lib/mayhem/holkQuest.ts): the steps' spots are
// reachable and clear of stations / ladders / squad bunks, the bag lies on the tool loft, saved steps are read safely.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOORS, FLOOR_W, Hq, HQ_NO_INPUT, LADDERS, LEDGES, ROOMS, SPOTS, NEAR, VAULT_X, roomAt } from '../src/lib/mayhem/hq.ts';
import { INTRO, STEPS, nearStep, parseStep } from '../src/lib/mayhem/holkQuest.ts';

test('the steps: unique ids, the bag first and the lighting last', () => {
	assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
	assert.equal(STEPS[0].id, 'bag');
	assert.equal(STEPS.at(-1).id, 'light');
	assert.ok(INTRO.length >= 3);
	for (const s of STEPS) {
		assert.ok(s.todo.length > 0 && s.prompt.length > 0 && s.done.line.length > 0, s.id);
		assert.ok(s.taps >= 1, s.id);
	}
});

test('every spot is inside its room, walkable, and clear of stations, ladders and squad bunks', () => {
	for (const s of STEPS) {
		const r = ROOMS.find((x) => x.id === s.room);
		assert.ok(r, s.id);
		assert.equal(r.floor, s.floor, s.id);
		assert.ok(s.x > r.x0 + 20 && s.x < r.x1 - 20, `${s.id} inside ${r.id}`);
		assert.equal(roomAt(s.x, FLOORS[s.floor]).id, s.room, s.id);
		assert.ok(s.x < FLOOR_W[s.floor] - 14, s.id);
		if (s.floor === 0) assert.ok(s.x < VAULT_X - 16, `${s.id} not behind the vault door`);
		for (const st of SPOTS) if (st.floor === s.floor) assert.ok(Math.abs(st.sx - s.x) > NEAR + 40, `${s.id} vs station ${st.station}`);
		if (s.id !== 'bag') for (const lx of LADDERS) assert.ok(Math.abs(lx - s.x) > 50, `${s.id} vs ladder ${lx}`);
		if (s.id === 'bag') assert.ok(LEDGES.some((l) => l.y === s.y && s.x > l.x + 10 && s.x < l.x + l.w - 10), 'the bag lies on a ledge');
		else assert.equal(s.y, FLOORS[s.floor], s.id);
	}
});

test('the bag can really be reached: jump up onto the tool loft', () => {
	const bag = STEPS[0];
	const loft = LEDGES.find((l) => l.y === bag.y);
	const hq = new Hq('workshop');
	hq.p.x = loft.x + loft.w / 2;
	// double jump from the floor below the loft
	let landed = false;
	for (let i = 0; i < 120 && !landed; i++) {
		const jump = i < 3 || (i > 18 && i < 22);
		hq.step(1 / 60, { ...HQ_NO_INPUT, jump });
		landed = hq.p.onGround && hq.p.y === loft.y;
	}
	assert.ok(landed, 'stood on the loft');
	hq.p.x = bag.x;
	assert.ok(nearStep(bag, hq.p));
	hq.p.y = FLOORS[0];
	assert.ok(!nearStep(bag, hq.p), 'not from the floor under it');
});

test('saved steps: junk reads as the start, the finished state starts over', () => {
	assert.equal(parseStep(null), 0);
	assert.equal(parseStep('3'), 3);
	assert.equal(parseStep('abc'), 0);
	assert.equal(parseStep('-1'), 0);
	assert.equal(parseStep('2.5'), 0);
	assert.equal(parseStep(String(STEPS.length)), 0);
});

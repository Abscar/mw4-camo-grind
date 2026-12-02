// A PlayStation controller in the two fighting games (src/lib/mayhem/gamepad.ts): reading the pad, the two layouts,
// "went down / came up" per game key, and where a menu's focus goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_PAD, KNOCK_PAD, PAD_BTNS, PAD_LABEL, PadReader, menuNext, readPad } from '../src/lib/mayhem/gamepad.ts';
import { NO_FIN } from '../src/lib/mayhem/fight.ts';
import { NO_KIN } from '../src/lib/mayhem/knockout.ts';

const IDX = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, options: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
/** a fake pad: the named buttons down, the stick where you say */
function fake(down = [], axes = [0, 0, 0, 0]) {
	const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
	for (const b of down) buttons[IDX[b]] = { pressed: true, value: 1 };
	return { buttons, axes };
}

test('readPad: buttons by their standard places, the left stick counts as the d-pad past the dead zone', () => {
	const none = readPad(fake());
	assert.ok(PAD_BTNS.every((b) => none[b] === false));
	const s = readPad(fake(['square', 'r2']));
	assert.deepEqual(PAD_BTNS.filter((b) => s[b]), ['square', 'r2']);
	assert.equal(readPad(fake([], [-0.9, 0])).left, true);
	assert.equal(readPad(fake([], [0.9, 0.9])).right, true);
	assert.equal(readPad(fake([], [0.9, 0.9])).down, true);
	assert.equal(readPad(fake([], [0, -0.9])).up, true);
	assert.equal(readPad(fake([], [0.3, -0.3])).right, false, 'a resting stick drifts a little: nothing');
	// an analogue trigger half pulled counts by its value
	const p = fake();
	p.buttons[7] = { pressed: false, value: 0.8 };
	assert.equal(readPad(p).r2, true);
	// a short pad (no buttons at all) never throws
	assert.equal(readPad({ buttons: [], axes: [] }).cross, false);
});

test('every button has a label and both layouts only use real game keys', () => {
	for (const b of PAD_BTNS) assert.ok(PAD_LABEL[b]);
	// the brawl's taunt is an optional key (not in NO_FIN)
	for (const [map, keys] of [[FIGHT_PAD, { ...NO_FIN, t: false }], [KNOCK_PAD, NO_KIN]]) {
		for (const [b, ks] of Object.entries(map)) {
			assert.ok(PAD_BTNS.includes(b), b);
			for (const k of ks) assert.ok(k in keys, `${b} → ${k}`);
		}
		// every key the game reads can be reached from the pad
		const reach = new Set(Object.values(map).flat());
		for (const k of Object.keys(keys)) assert.ok(reach.has(k), `${k} has a button`);
	}
});

test('PadReader: a key goes down once, comes up once, and a shoulder button holds two', () => {
	let now = fake();
	const r = new PadReader(FIGHT_PAD, () => now);
	assert.deepEqual(r.poll(), { changes: [], hit: [] });
	now = fake(['square']);
	assert.deepEqual(r.poll(), { changes: [['p', true]], hit: ['square'] });
	assert.deepEqual(r.poll(), { changes: [], hit: [] }, 'held: nothing new');
	now = fake(['square', 'r1']);
	assert.deepEqual(r.poll(), { changes: [['h', true]], hit: ['r1'] }, 'R1 = both punches; the light one was down already');
	now = fake(['r1']);
	assert.deepEqual(r.poll().changes, [], 'R1 still holds the light punch');
	now = fake();
	assert.deepEqual(new Map(r.poll().changes), new Map([['p', false], ['h', false]]));
	now = fake(['l2']);
	assert.deepEqual(new Map(r.poll().changes), new Map([['p', true], ['k', true]]), 'L2 = the throw');
});

test('PadReader: no controller = null; forget makes a held direction count again after a pause', () => {
	assert.equal(new PadReader(FIGHT_PAD, () => null).poll(), null);
	let now = fake([], [0.9, 0]);
	const r = new PadReader(KNOCK_PAD, () => now);
	assert.deepEqual(r.poll().changes, [['right', true]]);
	assert.deepEqual(r.poll().changes, []);
	r.forget(['left', 'right', 'down']);
	assert.deepEqual(r.poll().changes, [['right', true]]);
	// Super Snapa Smash: ✕ jumps, R2 grabs (shield + attack)
	now = fake(['cross']);
	assert.deepEqual(new Map(r.poll().changes), new Map([['right', false], ['up', true]]));
	now = fake(['r2']);
	assert.deepEqual(new Map(r.poll().changes), new Map([['up', false], ['a', true], ['g', true]]));
});

test('menuNext: steps through a menu and stops at the ends', () => {
	assert.equal(menuNext(-1, 3, 1), 0, 'nothing in focus: the first');
	assert.equal(menuNext(0, 3, 1), 1);
	assert.equal(menuNext(2, 3, 1), 2);
	assert.equal(menuNext(0, 3, -1), 0);
	assert.equal(menuNext(0, 0, 1), -1);
});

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

test('layouts you choose yourself: a swap never leaves two actions on one button', async () => {
	const { BINDABLE, DEFAULT_FIGHT_BINDS, DEFAULT_KNOCK_BINDS, FIGHT_KEYS, KNOCK_KEYS, bindPad, cleanBinds, cleanPad, padMap, padName } = await import('../src/lib/mayhem/gamepad.ts');
	// the defaults are the layout the game always had
	assert.deepEqual(padMap(DEFAULT_FIGHT_BINDS, FIGHT_KEYS), FIGHT_PAD);
	assert.deepEqual(padMap(DEFAULT_KNOCK_BINDS, KNOCK_KEYS), KNOCK_PAD);
	// light punch onto ✕ (the light kick's button): they swap
	const b = bindPad(DEFAULT_FIGHT_BINDS, 'p', 'cross');
	assert.equal(b.p, 'cross');
	assert.equal(b.k, 'square');
	assert.equal(new Set(Object.values(b)).size, Object.keys(b).length);
	assert.equal(DEFAULT_FIGHT_BINDS.p, 'square', 'the defaults are not touched');
	// a free button: nothing else moves; the d-pad and OPTIONS can't be taken
	assert.equal(bindPad(DEFAULT_FIGHT_BINDS, 't', 'l3').t, 'l3');
	assert.equal(bindPad(DEFAULT_FIGHT_BINDS, 'p', 'up'), DEFAULT_FIGHT_BINDS);
	assert.equal(bindPad(DEFAULT_FIGHT_BINDS, 'p', 'options'), DEFAULT_FIGHT_BINDS);
	assert.ok(!BINDABLE.includes('options') && !BINDABLE.includes('left'));
	// the new layout is what the reader feels
	let now = fake(['cross']);
	const r = new PadReader(FIGHT_PAD, () => now);
	r.setMap(padMap(b, FIGHT_KEYS));
	assert.deepEqual(r.poll().changes, [['p', true]]);
	// saved copies: junk and doubles fall back, an action left empty stays empty, unknown saves = the defaults
	assert.deepEqual(cleanPad(null), { fight: DEFAULT_FIGHT_BINDS, knock: DEFAULT_KNOCK_BINDS });
	assert.deepEqual(cleanBinds(b, DEFAULT_FIGHT_BINDS), b);
	const c = cleanBinds({ p: 'cross', h: 'cross', k: 'up', x: 7, t: '' }, DEFAULT_FIGHT_BINDS);
	assert.equal(c.p, 'cross');
	assert.equal(c.h, 'triangle', 'a doubled button: back to its default');
	assert.equal(c.k, '', 'its default is taken: on no button');
	assert.equal(c.x, 'circle');
	assert.equal(c.t, '');
	assert.equal(new Set(Object.values(c).filter(Boolean)).size, Object.values(c).filter(Boolean).length);
	assert.equal(padName('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'DualSense Wireless Controller');
	assert.equal(padName(undefined), '');
});

test('the saved settings carry the controller layout', async () => {
	const { cleanBrawl, DEFAULT_BRAWL } = await import('../src/lib/mayhem/controls.ts');
	const { DEFAULT_PAD, bindPad } = await import('../src/lib/mayhem/gamepad.ts');
	assert.deepEqual(cleanBrawl({}).pad, DEFAULT_PAD, 'a save from before: the defaults');
	const mine = { ...DEFAULT_PAD, knock: bindPad(DEFAULT_PAD.knock, 'up', 'circle') };
	assert.deepEqual(cleanBrawl({ ...DEFAULT_BRAWL, pad: mine }).pad, mine);
});

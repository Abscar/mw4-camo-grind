// Abscars Madness: the HQ quick wheel (src/lib/mayhem/hqWheel.ts, Idébank "snabbhjul i HQ"): its own rebindable key,
// only the rooms you have seen, picking a slice by pointing, stepping round with the keys, landing at the station,
// and a line on the HQ's how-to card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, DEFAULT_KEYS, cleanSettings, inputOf, keyMap } from '../src/lib/mayhem/controls.ts';
import { Hq, ROOMS, ROOM_BY_ID, tierOf } from '../src/lib/mayhem/hq.ts';
import { WHEEL_DEAD, WHEEL_ICON, slicePos, wheelPick, wheelRooms, wheelStep } from '../src/lib/mayhem/hqWheel.ts';
import { GUIDES } from '../src/lib/mayhem/pauseGuide.ts';

test('the wheel has its own key (Q), clashes with nothing, is no level input, and an old save gets it', () => {
	assert.ok(ACTIONS.some((a) => a.a === 'wheel'));
	assert.deepEqual(DEFAULT_KEYS.wheel, ['KeyQ', '']);
	assert.equal(keyMap(DEFAULT_KEYS).get('KeyQ'), 'wheel');
	assert.equal(inputOf('wheel'), null);
	// a save from before the wheel gets Q; one where Q is already bound by hand keeps it there and the wheel waits for a key
	assert.deepEqual(cleanSettings({ keys: { jump: ['Space', 'KeyW'] } }).keys.wheel, ['KeyQ', '']);
	const taken = cleanSettings({ keys: { dash: ['KeyQ', ''] } });
	assert.deepEqual(taken.keys.dash, ['KeyQ', '']);
	assert.deepEqual(taken.keys.wheel, ['', '']);
});

test('only rooms you have seen; a seen zone brings its rooms (club → gym, dealer → garages); roof first, cellar last', () => {
	assert.deepEqual(wheelRooms([]), []);
	assert.deepEqual(wheelRooms(['war']), ['war']);
	const cell = wheelRooms(['club', 'dealer']);
	assert.deepEqual([...cell].sort(), ['club', 'dealer', 'garage', 'gym', 'pgarage']);
	const all = wheelRooms(ROOMS.map((r) => r.id));
	assert.equal(all.length, ROOMS.length);
	assert.equal(new Set(all).size, all.length);
	assert.equal(all[0], 'heli');
	for (let i = 1; i < all.length; i++) assert.ok(tierOf(all[i - 1]) <= tierOf(all[i]), `${all[i - 1]} before ${all[i]}`);
	for (const r of ROOMS) assert.ok(WHEEL_ICON[r.id], `icon for ${r.id}`);
});

test('pointing picks the slice under the pointer; the middle picks nothing', () => {
	const n = 8;
	const R = 100;
	assert.equal(wheelPick(0, -80, R, n), 0, 'up');
	assert.equal(wheelPick(80, 0, R, n), 2, 'right');
	assert.equal(wheelPick(0, 80, R, n), 4, 'down');
	assert.equal(wheelPick(-80, 0, R, n), 6, 'left');
	assert.equal(wheelPick(-5, -90, R, n), 0, 'just left of up is still the top');
	assert.equal(wheelPick(0, -500, R, n), 0, 'past the rim still counts');
	assert.equal(wheelPick(0, -R * WHEEL_DEAD * 0.9, R, n), -1, 'dead middle');
	assert.equal(wheelPick(0, -80, R, 0), -1);
	// each slice's own spot picks itself
	for (const k of [1, 3, 5, 9, 12]) for (let i = 0; i < k; i++) {
		const p = slicePos(i, k);
		assert.equal(wheelPick(p.x * 70, p.y * 70, R, k), i, `${i} of ${k}`);
	}
});

test('keys step round and wrap', () => {
	assert.equal(wheelStep(-1, 5, 1), 0);
	assert.equal(wheelStep(-1, 5, -1), 4);
	assert.equal(wheelStep(4, 5, 1), 0);
	assert.equal(wheelStep(0, 5, -1), 4);
	assert.equal(wheelStep(2, 5, 1), 3);
	assert.equal(wheelStep(0, 0, 1), -1);
});

test('landing puts you at once in front of the room\'s station, from anywhere', () => {
	const hq = new Hq('war');
	for (const id of wheelRooms(ROOMS.map((r) => r.id))) {
		hq.teleport(id);
		hq.step(1 / 60, { left: false, right: false, jump: false, down: false, dash: false });
		assert.equal(hq.at.key, id);
		const r = ROOM_BY_ID.get(id);
		assert.equal(hq.near()?.station, r.station, `${id} lands at ${r.station}`);
	}
});

test('the HQ how-to card explains the wheel and offers its key', () => {
	const g = GUIDES.hq;
	assert.ok(g.binds.includes('wheel'));
	assert.ok(g.steps.some((s) => s.keys.includes('wheel')));
});

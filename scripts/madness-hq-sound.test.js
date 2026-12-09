// The HQ's own sounds (hqSound.ts, 2026-12-09)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hqBeds, METAL_ROOMS, PRESS_X, ROOM_BED } from '../src/lib/mayhem/hqSound.ts';
import { CLIPS } from '../src/lib/mayhem/soundMap.ts';

const base = { room: 'war', onRoof: false, x: 0, vx: 0, onGround: true, climbing: false, ride: null, active: true, tv: 0, pressLv: 0, pressFull: false, mates: 0 };

test('every clip it plays is a looping CLIPS row', () => {
	const names = new Set();
	for (const room of ['war', 'heli', 'lab', 'gym', 'workshop', 'garage', 'barber']) {
		for (const b of [hqBeds({ ...base, room, vx: 150 }), hqBeds({ ...base, room, x: PRESS_X, pressLv: 1, mates: 3, ride: 'lift', vx: 0 }), hqBeds({ ...base, room, onRoof: true })]) for (const k of Object.keys(b)) names.add(k);
	}
	for (const n of names) {
		assert.ok(CLIPS[n], n + ' in CLIPS');
		assert.equal(CLIPS[n].loop, true, n + ' loops');
	}
});

test('each room with a bed plays it, softer behind a panel', () => {
	for (const [room, bed] of Object.entries(ROOM_BED)) {
		const on = hqBeds({ ...base, room })[bed.clip];
		const off = hqBeds({ ...base, room, active: false })[bed.clip];
		assert.ok(on && off && off.vol < on.vol, room);
	}
});

test('boots: metal or concrete by room, only while walking on a floor', () => {
	assert.ok(hqBeds({ ...base, room: 'heli', vx: 150 })['steg-metall']);
	assert.ok(METAL_ROOMS.has('heli'));
	assert.ok(hqBeds({ ...base, room: 'war', vx: 150 })['steg-betong']);
	assert.equal(hqBeds({ ...base, room: 'war', vx: 0 })['steg-betong'], undefined);
	assert.equal(hqBeds({ ...base, room: 'war', vx: 150, onGround: false })['steg-betong'], undefined);
	assert.equal(hqBeds({ ...base, room: 'war', vx: 150, climbing: true })['steg-betong'], undefined);
});

test('the printer clacks near it only when bought and not full; the squad chats by the bunks', () => {
	const w = { ...base, room: 'workshop', x: PRESS_X };
	assert.equal(hqBeds(w)['hq-pengamaskin'], undefined);
	assert.ok(hqBeds({ ...w, pressLv: 2 })['hq-pengamaskin']);
	assert.equal(hqBeds({ ...w, pressLv: 2, pressFull: true })['hq-pengamaskin'], undefined);
	assert.equal(hqBeds({ ...w, pressLv: 2, x: PRESS_X + 5000 })['hq-pengamaskin'], undefined);
	assert.ok(hqBeds({ ...w, mates: 2 })['squad-smaprat']);
	assert.equal(hqBeds({ ...base, mates: 2 })['squad-smaprat'], undefined);
});

test('on the roof: only the wind; the TV static rides along in the War room', () => {
	assert.deepEqual(Object.keys(hqBeds({ ...base, onRoof: true, tv: 0.5 })), ['hq-helipad-vind']);
	assert.ok(hqBeds({ ...base, tv: 0.5 })['hq-tv-brus']);
});

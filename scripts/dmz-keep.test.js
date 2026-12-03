// The DMZ keep list (2026-12-03): saved shape, clamping instead of dropping, unknown data kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKeep, serializeKeep, setKeep, removeKeep, toggleKeep, hasKeep, countOf, clampCount, emptyKeep, KEEP_MAX } from '../src/lib/dmzKeep.ts';

test('add, update, remove, toggle', () => {
	let l = emptyKeep();
	l = setKeep(l, 'gold-bar', 5);
	l = setKeep(l, 'nuclear-program-files', 15);
	assert.deepEqual(l.items.map((e) => e.id), ['nuclear-program-files', 'gold-bar'], 'newest first');
	l = setKeep(l, 'gold-bar', 7);
	assert.equal(countOf(l, 'gold-bar'), 7);
	assert.equal(l.items.length, 2);
	l = toggleKeep(l, 'gold-bar', 5);
	assert.equal(hasKeep(l, 'gold-bar'), false);
	l = toggleKeep(l, 'gold-bar', 5);
	assert.equal(countOf(l, 'gold-bar'), 5);
	l = removeKeep(l, 'nuclear-program-files');
	assert.deepEqual(l.items, [{ id: 'gold-bar', count: 5 }]);
});

test('counts clamp, never drop a row', () => {
	assert.equal(clampCount(0), 1);
	assert.equal(clampCount(-4), 1);
	assert.equal(clampCount(1e9), KEEP_MAX);
	assert.equal(clampCount('12'), 12);
	assert.equal(clampCount('x'), 1);
	const l = parseKeep(JSON.stringify({ v: 1, items: [{ id: 'gold-bar', count: 1e9 }, { id: 'medkit', count: 'oops' }] }));
	assert.deepEqual(l.items, [{ id: 'gold-bar', count: KEEP_MAX }, { id: 'medkit', count: 1 }]);
});

test('round trip keeps unknown ids and unknown fields', () => {
	const raw = JSON.stringify({ v: 1, items: [{ id: 'an-item-from-the-future', count: 3, note: 'hi' }], sortBy: 'name' });
	const l = parseKeep(raw);
	assert.equal(l.items[0].id, 'an-item-from-the-future');
	const back = JSON.parse(serializeKeep(setKeep(l, 'gold-bar', 5)));
	assert.equal(back.sortBy, 'name');
	assert.equal(back.items.find((e) => e.id === 'an-item-from-the-future').note, 'hi');
});

test('unreadable or empty storage gives an empty list', () => {
	for (const raw of [null, '', '{', '"x"', '{"items":5}', 'null']) assert.deepEqual(parseKeep(raw).items, [], String(raw));
	const dup = parseKeep(JSON.stringify({ v: 1, items: [{ id: 'a', count: 2 }, { id: 'a', count: 3 }, { count: 4 }] }));
	assert.deepEqual(dup.items, [{ id: 'a', count: 2 }]);
});

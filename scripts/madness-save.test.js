// Abscars Madness' save file (src/lib/mayhem/saveGame.ts): the checkpoint bundles every Madness key, keeps the one
// before it, never bundles a broken key, and mends a damaged key from the save (keeping the broken text aside).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEFORE_LOAD_KEY, applySave, MADNESS_KEYS, PREV_KEY, SAVE_KEY, SAVE_TEXT, lastSaved, makeSave, parseSave, recover, writeSave } from '../src/lib/mayhem/saveGame.ts';

function store(init = {}) {
	const m = new Map(Object.entries(init));
	return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) };
}
const MAIN = 'mw4-camo-grind:mayhem';
const OUTFIT = 'mw4-camo-grind:madness-outfit';

test('a checkpoint holds every Madness key there is, and nothing else', () => {
	const s = store({ [MAIN]: '{"camp":{"cash":5}}', 'mw4-camo-grind:holk-quest': '3', 'mw4-camo-grind:v2': '{"other":1}' });
	const f = makeSave(s, 'auto', 1000);
	assert.deepEqual(Object.keys(f.data).sort(), [MAIN, 'mw4-camo-grind:holk-quest'].sort());
	assert.ok(Object.keys(f.data).every((k) => MADNESS_KEYS.includes(k)));
	assert.equal(f.at, 1000);
});

test('writing keeps the one before, and a broken key is never bundled', () => {
	const s = store({ [MAIN]: '{"camp":{"cash":5}}' });
	assert.equal(writeSave(s, 'auto', 1000), 1000);
	assert.equal(s.getItem(PREV_KEY), null);
	s.setItem(MAIN, '{"camp":{"cash":9}}');
	assert.equal(writeSave(s, 'manual', 2000), 2000);
	assert.equal(parseSave(s.getItem(PREV_KEY)).at, 1000);
	assert.equal(lastSaved(s), 2000);
	s.setItem(MAIN, '{"camp":{"ca');
	writeSave(s, 'auto', 3000);
	assert.equal(parseSave(s.getItem(SAVE_KEY)).data[MAIN], undefined, 'the broken text is left out');
});

test('a damaged key comes back from the save, the broken text kept aside', () => {
	const s = store({ [MAIN]: '{"camp":{"cash":42}}', [OUTFIT]: '{"a":1}' });
	writeSave(s, 'auto', 1000);
	s.setItem(MAIN, '{"camp":{"cash":4');
	assert.deepEqual(recover(s, 5000), [MAIN]);
	assert.equal(s.getItem(MAIN), '{"camp":{"cash":42}}');
	assert.equal(s.getItem(`${MAIN}:broken-5000`), '{"camp":{"cash":4');
	assert.equal(s.getItem(OUTFIT), '{"a":1}', 'good keys are left alone');
});

test('falls back to the save before; good, missing or unrecoverable keys are never touched', () => {
	const s = store({ [MAIN]: '{"x":1}' });
	writeSave(s, 'auto', 1000);
	s.setItem(SAVE_KEY, 'garbage');
	s.setItem(MAIN, '{bad');
	// the latest save is garbage: PREV is empty too, so nothing to restore from
	assert.deepEqual(recover(s), []);
	assert.equal(s.getItem(MAIN), '{bad', 'never wiped when there is nothing to put back');
	const t = store({ [MAIN]: '{"x":1}' });
	writeSave(t, 'auto', 1000);
	writeSave(t, 'auto', 2000);
	t.setItem(SAVE_KEY, 'garbage');
	t.setItem(MAIN, '{bad');
	assert.deepEqual(recover(t), [MAIN]);
	assert.equal(t.getItem(MAIN), '{"x":1}');
	assert.deepEqual(recover(store()), []);
});

test('a blocked storage never throws; the texts are short', () => {
	const bad = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
	assert.equal(writeSave(bad, 'auto'), null);
	assert.equal(lastSaved(bad), null);
	assert.deepEqual(recover(bad), []);
	for (const [k, v] of Object.entries(SAVE_TEXT)) if (typeof v === 'string') assert.ok(v.length <= 60, k);
	assert.match(SAVE_TEXT.last(null), /Not saved/);
	assert.match(SAVE_TEXT.last(Date.now()), /Last saved/);
});

test('loading a save file puts its keys back, keeps what was there aside, and leaves other keys alone', () => {
	const old = store({ [MAIN]: '{"camp":{"cash":999}}' });
	writeSave(old, 'manual', 1000);
	const file = parseSave(old.getItem(SAVE_KEY));
	const s = store({ [MAIN]: '{"camp":{"cash":1}}', [OUTFIT]: '{"a":1}', 'mw4-camo-grind:v2': '{"site":1}' });
	assert.equal(applySave(s, file, 7000), 1);
	assert.equal(s.getItem(MAIN), '{"camp":{"cash":999}}');
	assert.equal(s.getItem(OUTFIT), '{"a":1}', 'a key the file lacks stays');
	assert.equal(s.getItem('mw4-camo-grind:v2'), '{"site":1}', 'the site is never touched');
	assert.equal(parseSave(s.getItem(BEFORE_LOAD_KEY)).data[MAIN], '{"camp":{"cash":1}}', 'the game before the load is kept');
	assert.equal(lastSaved(s), 1000);
});

test('a save file with a broken key never overwrites a good one', () => {
	const s = store({ [MAIN]: '{"camp":{"cash":1}}' });
	assert.equal(applySave(s, { v: 1, at: 5, why: 'auto', data: { [MAIN]: '{"camp":{"ca' } }, 7000), 0);
	assert.equal(s.getItem(MAIN), '{"camp":{"cash":1}}');
});

test('the trips and the chosen operator are part of the save', () => {
	assert.ok(MADNESS_KEYS.includes('mw4-camo-grind:madness-trips'));
	assert.ok(MADNESS_KEYS.includes('mw4-camo-grind:madness-op'));
});

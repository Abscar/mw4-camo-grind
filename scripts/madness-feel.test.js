import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, FEEL_BASE, FEEL_KEY, FEEL_KNOBS, FEEL_MAX, FEEL_MIN, clampFeel, feelChanged, loadFeel, parseFeel, resetFeel, saveFeel, setFeel } from '#lib/mayhem/feel.ts';
import { Mayhem } from '#lib/mayhem/engine.ts';
import { LEVELS, SPEEDRUN } from '#lib/mayhem/levels.ts';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };

test('feel: untouched = the game as built', () => {
	resetFeel();
	for (const k of FEEL_KNOBS) assert.equal(FEEL[k], 1);
	assert.equal(feelChanged(), false);
});
test('feel: knobs clamp, never throw on junk', () => {
	assert.equal(clampFeel(99), FEEL_MAX);
	assert.equal(clampFeel(-3), FEEL_MIN);
	assert.equal(clampFeel('x'), 1);
	assert.deepEqual(parseFeel('nope'), { ...FEEL_BASE });
	assert.equal(parseFeel({ run: 1.2, bogus: 4 }).run, 1.2);
	assert.equal('bogus' in parseFeel({ bogus: 4 }), false);
});
test('feel: saved and read back', () => {
	const s = mem();
	setFeel('dash', 1.3);
	assert.equal(saveFeel(s), true);
	resetFeel();
	loadFeel(s);
	assert.equal(FEEL.dash, 1.3);
	assert.ok(s.getItem(FEEL_KEY));
	resetFeel();
});
test('feel: the engine reads it live, speedrun levels never do', () => {
	const g = new Mayhem(LEVELS[0].id);
	setFeel('run', 1.4);
	assert.equal(g.feel.run, 1.4);
	const sr = new Mayhem(SPEEDRUN[0].id);
	assert.equal(sr.feel.run, 1);
	resetFeel();
	assert.equal(g.feel.run, 1);
});

// Abscars Madness: the pause screen's "how to play" card (pauseGuide.ts). Every Madness special has its own card, the
// breach shows its bonus round once that starts, the modes fall back in the right order, and the cards only point at
// key bindings that exist and stay short enough for the pause card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIALS } from '../src/lib/mayhem/engine.ts';
import { ACTIONS } from '../src/lib/mayhem/controls.ts';
import { GUIDES, guideFor } from '../src/lib/mayhem/pauseGuide.ts';

test('every Madness special has its own card', () => {
	for (const k of SPECIALS) {
		assert.ok(GUIDES[k], `no card for ${k}`);
		assert.equal(guideFor({ special: { kind: k } }), k);
	}
});

test('the breach shows the room, then the loot rush or the car run', () => {
	assert.equal(guideFor({ special: { kind: 'breach' } }), 'breach');
	assert.equal(guideFor({ special: { kind: 'breach', loot: {} } }), 'loot');
	assert.equal(guideFor({ special: { kind: 'breach', run: {} } }), 'car');
});

test('without a special the mode decides', () => {
	assert.equal(guideFor({}), 'level');
	assert.equal(guideFor({ munching: true, speedrun: true }), 'munchies');
	assert.equal(guideFor({ speedrun: true }), 'speedrun');
	assert.equal(guideFor({ cave: true }), 'cave');
	assert.equal(guideFor({ sim: true }), 'zombies');
	assert.equal(guideFor({ sim: true, home: true }), 'home');
	assert.equal(guideFor({ tutorial: true }), 'tutorial');
	assert.equal(guideFor({ squadIn: true }), 'squad');
	assert.equal(guideFor({ special: { kind: 'nope' } }), 'level');
});

test('cards use real key bindings and fit the pause card', () => {
	const real = new Set(ACTIONS.map((a) => a.a));
	const fixed = new Set(['mouse', 'click', 'holdClick', 'arrows', 'gas', 'space']);
	for (const [id, g] of Object.entries(GUIDES)) {
		assert.ok(g.title.length <= 24, `${id} title too long`);
		assert.ok(g.goal.length <= 140, `${id} goal too long`);
		assert.ok(g.steps.length >= 1 && g.steps.length <= 9, `${id} steps`);
		for (const b of g.binds) assert.ok(real.has(b), `${id} binds unknown ${b}`);
		for (const s of g.steps) for (const k of s.keys) assert.ok(real.has(k) || fixed.has(k), `${id} step key ${k}`);
	}
});

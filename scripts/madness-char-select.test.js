// Abscars Madness: the choose-a-character screen (charSelect.ts). Every operator has a spot in every scene, the spots
// run left to right in squad order inside the picture, the scene never repeats twice in a row, and stepping wraps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SQUAD_OPS } from '../src/lib/squad-codec.ts';
import { CS_HANDS, CS_SCENE, CS_SCENES, CS_SPOTS, CS_UNLOCKED, isUnlocked, playableOp, cleanOp, nextScene, stepOp } from '../src/lib/mayhem/charSelect.ts';

test('every scene has every operator, left to right in squad order, inside the picture', () => {
	for (const sc of CS_SCENES) {
		let lastX = -1;
		for (const op of SQUAD_OPS) {
			const p = CS_SPOTS[sc][op];
			assert.ok(p, `${sc}: no spot for ${op}`);
			assert.ok(p.x > 0 && p.x < 1 && p.top > 0 && p.foot <= 1 && p.top < p.foot, `${sc}/${op} out of the picture`);
			assert.ok(p.x > lastX + 0.05, `${sc}/${op} not right of the one before`);
			lastX = p.x;
		}
		assert.equal(Object.keys(CS_SPOTS[sc]).length, SQUAD_OPS.length, `${sc}: extra spots`);
	}
});

test('the scene is random but never the same twice in a row', () => {
	for (const last of CS_SCENES) {
		for (const r of [0, 0.3, 0.6, 0.9999]) {
			const n = nextScene(last, () => r);
			assert.notEqual(n, last);
			assert.ok(CS_SCENES.includes(n));
		}
	}
	assert.ok(CS_SCENES.includes(nextScene(undefined)));
	const seen = new Set(Array.from({ length: 60 }, () => nextScene('nope')));
	assert.equal(seen.size, CS_SCENES.length, 'all three scenes come up');
});

test('stepping wraps round and a stored pick is cleaned', () => {
	assert.equal(stepOp('abscar', -1), 'meili');
	assert.equal(stepOp('meili', 1), 'abscar');
	assert.equal(stepOp('lars', 1), 'jeeven');
	assert.equal(cleanOp('ingman'), 'ingman');
	assert.equal(cleanOp('nobody'), 'abscar');
	assert.equal(cleanOp(null), 'abscar');
});

test('the campfire: everyone has a hand for the holk, on his own body', () => {
	assert.ok(CS_SCENES.includes(CS_SCENE));
	for (const op of SQUAD_OPS) {
		const h = CS_HANDS[op];
		const p = CS_SPOTS.barrel[op];
		assert.ok(h, `no hand for ${op}`);
		assert.ok(Math.abs(h.x - p.x) < 0.07, `${op}: hand too far from his body`);
		assert.ok(h.y > p.top && h.y < p.foot, `${op}: hand not between head and feet`);
	}
	assert.equal(Object.keys(CS_HANDS).length, SQUAD_OPS.length);
});

test('only Abscar is unlocked; a stored locked pick falls back to him', () => {
	assert.deepEqual([...CS_UNLOCKED], ['abscar']);
	assert.ok(isUnlocked('abscar'));
	for (const op of SQUAD_OPS) if (op !== 'abscar') assert.ok(!isUnlocked(op), op);
	assert.equal(playableOp('phillestar'), 'abscar');
	assert.equal(playableOp('abscar'), 'abscar');
	assert.equal(playableOp(null), 'abscar');
});

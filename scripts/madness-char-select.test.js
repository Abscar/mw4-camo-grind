// Abscars Madness: the choose-a-character screen (charSelect.ts). Every operator has a spot in every scene, the spots
// run left to right in squad order inside the picture, the scene never repeats twice in a row, and stepping wraps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SQUAD_OPS } from '../src/lib/squad-codec.ts';
import { CS_SCENES, CS_SPOTS, cleanOp, nextScene, stepOp } from '../src/lib/mayhem/charSelect.ts';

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

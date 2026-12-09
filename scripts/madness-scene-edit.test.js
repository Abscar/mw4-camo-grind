// The simple studio's rules (sceneEdit.ts): cutting blocks, moving them, the latest scenes, a scene's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { actorAt, actorMs, cleanScene, clipMs } from '#lib/mayhem/scenes.ts';
import { STAGES, blockAt, blocks, dropClip, emptied, latest, moveClip, setupScene, splitClip, stageOf, touch } from '#lib/mayhem/sceneEdit.ts';
import { ROW } from '#lib/mayhem/takes.ts';
import { recPlan } from '#lib/mayhem/sceneRec.ts';

const row = (x, facing = 1) => ROW.map((k) => (k === 'x' ? x : k === 'facing' ? facing : k === 'ground' || k === 'scale' ? 1 : 0));
// 2 s walking right 0 → 300, turning round half way (and walking back to 150)
const rows = [];
for (let i = 0; i <= 60; i++) rows.push(i <= 30 ? row(i * 10, 1) : row(300 - (i - 30) * 5, -1));
const take = { id: 'tk-a', name: 'A', fps: 30, guns: [], rows };
const lib = { move: () => null, take: (id) => (id === 'tk-a' ? take : null) };
const scene = (clips) => ({ id: 'sc-a', name: 'A', actors: [{ who: 'you', x: 0, face: 1, clips }], lines: [], when: { k: 'off' } });

test('a cut recording plays exactly as before, as two blocks', () => {
	const whole = scene([{ k: 'take', id: 'tk-a' }]);
	for (const cut of [400, 1000, 1500]) {
		const two = splitClip(whole, 0, cut, lib);
		assert.equal(two.actors[0].clips.length, 2);
		assert.equal(Math.round(actorMs(two.actors[0], lib)), Math.round(actorMs(whole.actors[0], lib)));
		for (let ms = 0; ms <= 2300; ms += 50) {
			const a = actorAt(whole.actors[0], ms, lib), b = actorAt(two.actors[0], ms, lib);
			assert.ok(Math.abs(a.x - b.x) < 0.01, `x at ${ms} (cut ${cut}): ${a.x} vs ${b.x}`);
			assert.equal(a.pose.facing, b.pose.facing, `facing at ${ms} (cut ${cut})`);
		}
		// and it survives being saved and read again
		assert.deepEqual(cleanScene(JSON.parse(JSON.stringify(two))).actors[0].clips, two.actors[0].clips);
	}
});
test('a piece can be cut again, and a piece thrown away shortens the scene', () => {
	const two = splitClip(scene([{ k: 'take', id: 'tk-a' }]), 0, 1000, lib);
	const three = splitClip(two, 0, 1500, lib);
	assert.equal(three.actors[0].clips.length, 3);
	assert.equal(Math.round(actorMs(three.actors[0], lib)), 2000);
	const cutOff = dropClip(three, 0, 2);
	assert.equal(Math.round(actorMs(cutOff.actors[0], lib)), 1500);
	// he stays where the kept part ended (300 → back to 225)
	assert.ok(Math.abs(actorAt(cutOff.actors[0], 5000, lib).x - 225) < 1);
});
test('a pause and a walk can be cut, a turn cannot, and never too close to an edge', () => {
	const s = scene([{ k: 'wait', ms: 1000 }, { k: 'walk', dx: 240 }, { k: 'turn' }]);
	const a = splitClip(s, 0, 400, lib);
	assert.deepEqual(a.actors[0].clips.slice(0, 2), [{ k: 'wait', ms: 400 }, { k: 'wait', ms: 600 }]);
	const b = splitClip(s, 0, 2000, lib);
	assert.deepEqual(b.actors[0].clips.slice(1, 3), [{ k: 'walk', dx: 120 }, { k: 'walk', dx: 120 }]);
	assert.equal(splitClip(s, 0, 3050, lib), s);
	assert.equal(splitClip(s, 0, 20, lib), s);
	assert.equal(splitClip(s, 0, 990, lib), s);
});
test('blocks lie one after the other and can be moved', () => {
	const s = scene([{ k: 'wait', ms: 500 }, { k: 'take', id: 'tk-a' }, { k: 'walk', dx: 120 }]);
	assert.deepEqual(blocks(s.actors[0], lib).map((b) => Math.round(b.at)), [0, 500, 2500]);
	assert.equal(blockAt(s.actors[0], 600, lib), 1);
	assert.equal(blockAt(s.actors[0], 99999, lib), -1);
	assert.deepEqual(moveClip(s, 0, 0, 2).actors[0].clips.map((c) => c.k), ['take', 'walk', 'wait']);
	assert.equal(moveClip(s, 0, 1, 1), s);
	assert.equal(clipMs({ k: 'take', id: 'tk-a', from: 500, to: 1500 }, lib), 1000);
});
test('a new scene: the place, the others in a row, and the latest first', () => {
	const s = setupScene([], 'Fight', 'docks', { sweat: 2, zombie: 9, jugg: 0 }, 100);
	assert.equal(stageOf(s), 'docks');
	assert.deepEqual(s.actors.map((a) => a.who), ['you', 'sweat', 'sweat', 'zombie', 'zombie', 'zombie', 'zombie']);
	assert.ok(s.actors.slice(1).every((a) => a.face === -1 && a.x > 100));
	// the place survives the save (it lives in `more`) and the recording stage gets it
	const back = cleanScene(JSON.parse(JSON.stringify(s)));
	assert.equal(stageOf(back), 'docks');
	assert.equal(recPlan(back, 0, lib).level.theme, 'docks');
	assert.equal(recPlan(back, 0, lib).level.enemies.length, 6);
	assert.equal(stageOf(scene([])), 'warehouse');
	const old = { ...scene([]), id: 'sc-old' }, mid = touch({ ...scene([]), id: 'sc-mid' }, 50);
	assert.deepEqual(latest({ v: 1, scenes: [old, mid, s], played: [] }).map((x) => x.id), [s.id, 'sc-mid', 'sc-old']);
	assert.equal(emptied(splitClip(scene([{ k: 'wait', ms: 900 }]), 0, 300, lib)).actors[0].clips.length, 0);
	assert.ok(new Set(STAGES.map((x) => x.id)).size === STAGES.length);
});

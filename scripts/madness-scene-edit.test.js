// The simple studio's rules (sceneEdit.ts): cutting blocks, moving them, the latest scenes, a scene's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { actorAt, actorMs, cleanScene, clipMs, markPlayed, sceneFor, sceneForPlace, scenesForLevel } from '#lib/mayhem/scenes.ts';
import { BACKDROPS, afterOf, withAfter, withStage, STAGES, blockAt, blocks, dropClip, emptied, latest, moveClip, setupScene, splitAll, splitClip, stageOf, touch } from '#lib/mayhem/sceneEdit.ts';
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
test('a cut goes through everyone at once; who cannot be cut stays as he is', () => {
	const s = { ...scene([{ k: 'take', id: 'tk-a' }]), actors: [
		{ who: 'you', x: 0, face: 1, clips: [{ k: 'take', id: 'tk-a' }] },
		{ who: 'sweat', x: 200, face: -1, clips: [{ k: 'wait', ms: 3000 }] },
		{ who: 'jugg', x: 300, face: -1, clips: [{ k: 'turn' }, { k: 'wait', ms: 500 }] }
	] };
	const n = splitAll(s, 1000, lib);
	assert.deepEqual(n.actors.map((a) => a.clips.length), [2, 2, 2]);
	assert.deepEqual(n.actors[1].clips, [{ k: 'wait', ms: 1000 }, { k: 'wait', ms: 2000 }]);
	assert.deepEqual(n.actors[2].clips, s.actors[2].clips);
	for (let i = 0; i < 3; i++) assert.equal(Math.round(actorMs(n.actors[i], lib)), Math.round(actorMs(s.actors[i], lib)));
	assert.equal(splitAll(s, 20, lib), s);
});
test('backgrounds: every one unique and complete, changed afterwards without touching the scene, a painting is the recording stage', () => {
	assert.equal(new Set(BACKDROPS.map((b) => b.id)).size, BACKDROPS.length);
	for (const b of BACKDROPS) assert.ok(b.group === 'level' ? !!b.pic : b.file && b.w > 0 && b.h > 0 && b.floor > 0 && b.floor <= b.h, b.id);
	const s0 = setupScene([], 'Oj', 'docks', { phillestar: 3, sweat: 1 }, 1);
	assert.deepEqual(s0.actors.map((a) => a.who), ['you', 'phillestar', 'sweat']);
	const s1 = withStage(s0, 'hq-sim');
	assert.equal(stageOf(s1), 'hq-sim');
	assert.deepEqual(s1.actors, s0.actors);
	assert.equal(stageOf(withStage(s0, 'nowhere')), 'docks');
	assert.equal(stageOf(cleanScene(JSON.parse(JSON.stringify(s1)))), 'hq-sim');
	const plan = recPlan(s1, 0, lib);
	assert.equal(plan.level.scenePic?.file, 'hq/sim');
	assert.equal(plan.level.w, 960);
	// the squad mate stands there (drawn), the enemy is a real one
	assert.deepEqual(plan.level.standIns.map((o) => o.who), ['phillestar']);
	assert.deepEqual(plan.level.enemies.map((e) => e.kind), ['sweat']);
	assert.ok(plan.startX > 0 && plan.startX < plan.level.w);
	// playing someone else: you stand there as yourself
	assert.deepEqual(recPlan(s1, 1, lib).level.standIns.map((o) => o.who), ['abscar']);
});
test('plays when: a scene may wait for a number of cleared levels', () => {
	const sc = { ...withAfter(setupScene([], 'Oj', 'hq-sim', {}, 1), 20), when: { k: 'room', room: 'sim', once: true } };
	sc.actors[0].clips = [{ k: 'wait', ms: 500 }];
	const save = { v: 1, scenes: [sc], played: [] };
	assert.equal(afterOf(sc), 20);
	assert.equal(sceneFor(save, 'sim', 19), null);
	assert.equal(sceneFor(save, 'sim', 20).id, sc.id);
	assert.equal(sceneFor(save, 'sim').id, sc.id);
	const lv = { ...sc, when: { k: 'level', level: 'sr1', x: 100, once: false } };
	assert.deepEqual(scenesForLevel({ ...save, scenes: [lv] }, 'sr1', 3), []);
	assert.equal(afterOf(cleanScene(JSON.parse(JSON.stringify(sc)))), 20);
	assert.equal(afterOf(withAfter(sc, -5)), 0);
});
test('plays when I arrive somewhere with the car: kept when saved, waits for cleared levels, once is once', () => {
	const sc = { ...withAfter(setupScene([], 'Macken', 'pl-macken', {}, 1), 2), when: { k: 'place', place: 'macken', once: true } };
	sc.actors[0].clips = [{ k: 'wait', ms: 500 }];
	const back = cleanScene(JSON.parse(JSON.stringify(sc)));
	assert.deepEqual(back.when, { k: 'place', place: 'macken', once: true });
	const save = { v: 1, scenes: [back], played: [] };
	assert.equal(sceneForPlace(save, 'macken', 1), null);
	assert.equal(sceneForPlace(save, 'macken', 2).id, sc.id);
	assert.equal(sceneForPlace(save, 'skeddbar'), null);
	assert.equal(sceneForPlace(markPlayed(save, sc.id), 'macken'), null);
	assert.equal(sceneFor(save, 'macken'), null);
	assert.deepEqual(cleanScene({ ...sc, when: { k: 'place', place: 'Bad Place!' } }).when, { k: 'off' });
});

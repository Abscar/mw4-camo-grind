// The record button's takes (takes.ts) and the Director's scenes (scenes.ts), 2026-12-09.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TAKES, TAKES_KEY, TAKE_FPS, TAKE_MAX_S, TakeRecorder, addTake, cleanTake, dropTake, parseTakes, readTakes, renameTake, takeAt, takeEnd, takeMs, writeTakes } from '#lib/mayhem/takes.ts';
import { SCENES_KEY, TAIL_MS, WALK_SPEED, actorAt, actorMs, blankScene, cleanScene, dropScene, markPlayed, parseScenes, readScenes, sceneAt, sceneFor, sceneMs, upsertScene, writeScenes } from '#lib/mayhem/scenes.ts';
import { STARTER_MOVES, moveMs, moveOf } from '#lib/mayhem/moves.ts';
import { MADNESS_KEYS } from '#lib/mayhem/saveGame.ts';

const store = () => {
	const m = new Map();
	return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), m };
};
const pose = (o = {}) => ({ facing: 1, aim: 0, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: 0, ...o });
/** a 2 s run to the right at 100 px/s from (500, 300), drawn at 60 fps */
function run(extra = () => ({})) {
	const r = new TakeRecorder();
	r.start();
	for (let i = 0; i <= 120; i++) {
		const t = 10 + i / 60;
		r.sample(t, 500 + (100 * i) / 60, 300, 1, pose({ vx: 100, walk: i * 0.1, ...extra(i) }), 'ak');
	}
	return r.stop('tk-run', 'Run');
}

test('the recorder keeps one row per 1/30 s, from where the take started', () => {
	const t = run();
	assert.equal(t.fps, TAKE_FPS);
	assert.ok(Math.abs(t.rows.length - 61) <= 1, `rows ${t.rows.length}`);
	assert.deepEqual(t.rows[0].slice(0, 2), [0, 0]);
	assert.ok(Math.abs(takeMs(t) - 2000) < 60);
	assert.ok(Math.abs(takeEnd(t).x - 200) < 4);
	// nothing recorded = no take
	const r = new TakeRecorder();
	r.start();
	r.sample(1, 0, 0, 1, pose());
	assert.equal(r.stop('tk-x', 'x'), null);
	assert.equal(r.on, false);
});

test('a take stops filling at its longest', () => {
	const r = new TakeRecorder();
	r.start();
	for (let i = 0; i < (TAKE_MAX_S + 5) * 30; i++) r.sample(i / 30, i, 0, 1, pose());
	assert.equal(r.full, true);
	assert.equal(r.stop('tk-long', 'long').rows.length, TAKE_MAX_S * TAKE_FPS);
});

test('playing a take: between two rows it is mixed, after the end it holds, mirrored it runs the other way', () => {
	const t = run();
	const mid = takeAt(t, 1000);
	assert.ok(Math.abs(mid.x - 100) < 3, `x ${mid.x}`);
	assert.equal(mid.pose.facing, 1);
	assert.equal(mid.pose.vx, 100);
	assert.equal(mid.pose.onGround, true);
	assert.ok(Math.abs(takeAt(t, 99999).x - 200) < 4);
	assert.equal(takeAt(t, -5).x, 0);
	const m = takeAt(t, 1000, true);
	assert.ok(Math.abs(m.x + 100) < 3);
	assert.equal(m.pose.facing, -1);
	assert.equal(m.pose.vx, -100);
	assert.ok(Math.abs(Math.cos(m.pose.aim) + 1) < 1e-9, 'aim mirrored');
});

test('a take keeps the gun, a slide, a spin and a crouch', () => {
	const t = run((i) => ({ gun: 'ar', slide: i > 60, drop: i > 60 ? 20 : 0, lean: 0.3, spin: i > 100 ? 0.5 : undefined }));
	assert.deepEqual(t.guns, [{ kind: 'ar', id: 'ak' }]);
	const a = takeAt(t, 500), b = takeAt(t, 1500), c = takeAt(t, 1900);
	assert.equal(a.pose.gun, 'ar');
	assert.deepEqual(a.gun, { kind: 'ar', id: 'ak' });
	assert.equal(a.pose.slide, undefined);
	assert.equal(b.pose.slide, true);
	assert.equal(b.pose.drop, 20);
	assert.ok(Math.abs(b.pose.lean - 0.3) < 1e-6);
	assert.equal(a.pose.spin, undefined);
	assert.equal(c.pose.spin, 0.5);
});

test('takes are saved under their own key, cleaned, and the list makes room when it is full', () => {
	const st = store();
	const t = run();
	let s = addTake(readTakes(st), t);
	assert.equal(writeTakes(st, s), true);
	assert.ok(st.m.has(TAKES_KEY));
	assert.deepEqual(readTakes(st).takes, [t]);
	assert.equal(renameTake(s, t.id, '  Big   flip ').takes[0].name, 'Big flip');
	assert.deepEqual(dropTake(s, t.id).takes, []);
	for (let i = 0; i < MAX_TAKES + 3; i++) s = addTake(s, { ...t, id: `tk-n${i}` });
	assert.equal(s.takes.length, MAX_TAKES);
	assert.equal(s.takes[s.takes.length - 1].id, `tk-n${MAX_TAKES + 2}`);
	assert.equal(cleanTake({ id: 'nope', rows: [[0], [1]] }), null);
	assert.equal(cleanTake({ id: 'tk-a', rows: [[0]] }), null);
	const wild = cleanTake({ id: 'tk-a', rows: [[1e12, 'x', NaN], [0, 0, 1]], guns: [{ kind: 'banana' }], later: 1 });
	assert.deepEqual(wild.rows[0], [1e5, 0, 0]);
	assert.deepEqual(wild.guns, [{ kind: 'pistol' }]);
	assert.deepEqual(wild.more, { later: 1 });
	assert.deepEqual(parseTakes('{bad'), { v: 1, takes: [] });
	assert.ok(MADNESS_KEYS.includes(TAKES_KEY) && MADNESS_KEYS.includes(SCENES_KEY));
});

const take = run();
const lib = { move: (id) => moveOf(null, id), take: (id) => (id === take.id ? take : null) };

test('an actor plays his clips one after the other and keeps where each one left him', () => {
	const point = STARTER_MOVES.find((m) => m.id === 'mv-point');
	const a = { who: 'you', x: 50, face: 1, clips: [{ k: 'walk', dx: 240 }, { k: 'move', id: 'mv-point' }, { k: 'take', id: take.id }, { k: 'wait', ms: 500 }, { k: 'turn' }] };
	const walk = 2000, mv = moveMs(point), tk = takeMs(take);
	assert.equal(actorMs(a, lib), walk + mv + tk + 500 + 180);
	// half way through the walk
	const w = actorAt(a, 1000, lib);
	assert.equal(w.x, 50 + 120);
	assert.equal(w.pose.vx, WALK_SPEED);
	assert.ok(w.pose.walk > 0);
	// in the move: standing at the end of the walk, the fist is where the move has it
	const p = actorAt(a, walk + mv - 1, lib);
	assert.equal(p.x, 290);
	assert.equal(p.pose.vx, 0);
	assert.ok(p.pose.strike.hf[0] > 7);
	// in the take: from where he stands
	const t = actorAt(a, walk + mv + 1000, lib);
	assert.ok(Math.abs(t.x - (290 + 100)) < 3);
	assert.equal(t.pose.gun, null);
	// waiting where the take ended, then turned round for good
	const e = takeEnd(take).x;
	assert.ok(Math.abs(actorAt(a, walk + mv + tk + 100, lib).x - (290 + e)) < 0.01);
	assert.equal(actorAt(a, walk + mv + tk + 100, lib).pose.facing, 1);
	assert.equal(actorAt(a, 999999, lib).pose.facing, -1);
});

test('walking left faces left; an actor facing left plays a right-recorded take mirrored; a move holds its last pose', () => {
	const a = { who: 'lars', x: 0, face: -1, clips: [{ k: 'take', id: take.id }] };
	assert.ok(actorAt(a, 1000, lib).x < -90);
	assert.equal(actorAt(a, 1000, lib).pose.facing, -1);
	assert.ok(actorAt({ ...a, clips: [{ k: 'take', id: take.id, mirror: true }] }, 1000, lib).x > 90);
	const l = actorAt({ who: 'you', x: 0, face: 1, clips: [{ k: 'walk', dx: -120 }] }, 500, lib);
	assert.equal(l.x, -60);
	assert.equal(l.pose.facing, -1);
	const sit = STARTER_MOVES.find((m) => m.id === 'mv-sit');
	const held = actorAt({ who: 'you', x: 0, face: 1, clips: [{ k: 'move', id: 'mv-sit' }] }, 99999, lib);
	assert.equal(held.pose.drop, sit.frames[sit.frames.length - 1].drop);
	// a clip whose move / take is gone just takes no time
	assert.equal(actorMs({ who: 'you', x: 0, face: 1, clips: [{ k: 'move', id: 'mv-gone' }, { k: 'take', id: 'tk-gone' }] }, lib), 0);
	// no clips at all: he just stands there
	assert.equal(actorAt({ who: 'aw', x: 30, face: -1, clips: [] }, 500, lib).x, 30);
});

test('a scene: every actor at once, the lines that are being said, done after the last thing + a breath', () => {
	const s = cleanScene({
		id: 'sc-t',
		name: 'Test',
		actors: [{ who: 'you', x: 0, face: 1, clips: [{ k: 'wait', ms: 1000 }] }, { who: 'phillestar', x: 200, face: -1, clips: [{ k: 'walk', dx: -120 }] }],
		lines: [{ a: 1, at: 200, ms: 600, text: 'Tjena!' }, { a: 9, at: 0, ms: 5000, text: 'nobody' }],
		when: { k: 'room', room: 'gym', once: true }
	});
	assert.equal(sceneMs(s, lib), 5000 + TAIL_MS);
	const shot = sceneAt(s, 500, lib);
	assert.equal(shot.actors.length, 2);
	assert.equal(shot.actors[1].x, 140);
	assert.deepEqual(shot.lines, [{ a: 1, who: 'phillestar', text: 'Tjena!' }]);
	assert.equal(shot.done, false);
	assert.equal(sceneAt(s, 900, lib).lines.length, 0);
	assert.equal(sceneAt(s, 5000 + TAIL_MS, lib).done, true);
});

test('scenes are cleaned and saved; a room\'s scene is found, a once-scene only until it has played', () => {
	assert.equal(cleanScene({ id: 'x' }), null);
	const c = cleanScene({ id: 'sc-a', actors: [{ who: 'BAD WHO', x: 1e9, clips: [{ k: 'jump' }, { k: 'wait', ms: 1 }, { k: 'walk', dx: 'far' }] }], when: { k: 'room', room: '../x' }, later: 2 });
	assert.deepEqual(c.actors, [{ who: 'you', x: 4000, face: 1, clips: [{ k: 'wait', ms: 50 }, { k: 'walk', dx: 100 }] }]);
	assert.deepEqual(c.when, { k: 'off' });
	assert.deepEqual(c.more, { later: 2 });
	const st = store();
	let save = readScenes(st);
	assert.deepEqual(save, { v: 1, scenes: [], played: [] });
	const sc = { ...blankScene([], 'Gym hello'), when: { k: 'room', room: 'gym', once: true } };
	save = upsertScene(save, sc);
	save = upsertScene(save, { ...sc, name: 'Gym hello 2' });
	assert.equal(save.scenes.length, 1);
	assert.equal(writeScenes(st, save), true);
	assert.deepEqual(readScenes(st).scenes[0].name, 'Gym hello 2');
	assert.equal(sceneFor(save, 'gym').id, sc.id);
	assert.equal(sceneFor(save, 'war'), null);
	save = markPlayed(save, sc.id);
	assert.equal(sceneFor(save, 'gym'), null);
	// "every time" scenes keep playing
	const every = upsertScene(save, { ...sc, when: { k: 'room', room: 'gym', once: false } });
	assert.equal(sceneFor(every, 'gym').id, sc.id);
	// a scene with nobody in it never starts; deleting a scene forgets that it played
	assert.equal(sceneFor(upsertScene(every, { ...sc, actors: [], when: { k: 'room', room: 'gym', once: false } }), 'gym'), null);
	assert.deepEqual(dropScene(save, sc.id), { v: 1, scenes: [], played: [] });
	assert.deepEqual(parseScenes('nope'), { v: 1, scenes: [], played: [] });
});

// The record button's takes (takes.ts) and the Director's scenes (scenes.ts), 2026-12-09.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TAKES, TAKES_KEY, TAKE_FPS, TAKE_MAX_S, TakeRecorder, addTake, cleanTake, dropTake, parseTakes, readTakes, renameTake, takeAt, takeEnd, takeMs, writeTakes } from '#lib/mayhem/takes.ts';
import { SCENES_KEY, TAIL_MS, WALK_SPEED, actorAt, actorMs, blankScene, cleanScene, dropScene, markPlayed, parseScenes, readScenes, sceneAt, sceneFor, sceneMs, scenesForLevel, upsertScene, writeScenes } from '#lib/mayhem/scenes.ts';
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

// ---------- scenes in a level (2026-12-09) ----------
import { Mayhem, FLOOR } from '#lib/mayhem/engine.ts';
import { ALL_LEVELS, SPEEDRUN } from '#lib/mayhem/levels.ts';
import { STARTER } from '#lib/mayhem/guns.ts';

const LIB = { move: (id) => moveOf({ v: 1, moves: [] }, id), take: () => null };
const NO = { left: false, right: false, jump: false, fire: false, use: false, aimX: 0, aimY: 0 };
/** a flat stretch of a speedrun level to stage on: [level, x] with floor 400 px each way and no wall in it */
function stage() {
	for (const l of SPEEDRUN) {
		const g = new Mayhem(l.id, STARTER, [], 1);
		for (let x = l.start + 300; x < l.w - 500; x += 50) {
			let ok = true;
			for (let d = -300; d <= 400 && ok; d += 20) ok = g.footing(x + d, FLOOR) && !g.solids().some((b) => x + d > b.x - 20 && x + d < b.x + b.w + 20 && b.y < FLOOR - 2 && b.y + b.h > FLOOR - 90);
			if (ok) return [l, x];
		}
	}
	throw new Error('no flat stretch');
}
const levelScene = (level, x, extra = {}) => ({ id: 'sc-lvl', name: 'End room', actors: [{ who: 'you', x: 0, face: 1, clips: [{ k: 'walk', dx: 120 }, { k: 'wait', ms: 500 }] }, { who: 'jugg', x: 260, face: -1, clips: [{ k: 'wait', ms: 800 }] }], lines: [{ a: 1, at: 200, ms: 800, text: 'You again.' }], when: { k: 'level', level, x, once: false }, ...extra });

test('a scene keeps its place in a level, and every level id can be stored', () => {
	const s = cleanScene(levelScene('sr1', 1234.6, { when: { k: 'level', level: 'sr1', x: 1234.6, once: true } }));
	assert.deepEqual(s.when, { k: 'level', level: 'sr1', x: 1235, once: true });
	assert.deepEqual(cleanScene(levelScene('sr1', -50)).when.x, 0);
	assert.equal(cleanScene({ ...levelScene('sr1', 5), when: { k: 'level', level: 'NOT OK', x: 5 } }).when.k, 'off');
	for (const l of ALL_LEVELS) assert.equal(cleanScene(levelScene(l.id, 100)).when.k, 'level', l.id);
	// the level's list: only its own, in the order you reach them, "once" ones only until they have played
	const a = levelScene('sr1', 900), b = { ...levelScene('sr1', 300, { when: { k: 'level', level: 'sr1', x: 300, once: true } }), id: 'sc-b' }, c = { ...levelScene('sr2', 10), id: 'sc-c' };
	const save = { v: 1, scenes: [a, b, c], played: [] };
	assert.deepEqual(scenesForLevel(save, 'sr1').map((s) => s.id), ['sc-b', 'sc-lvl']);
	assert.deepEqual(scenesForLevel(markPlayed(save, 'sc-b'), 'sr1').map((s) => s.id), ['sc-lvl']);
	assert.equal(sceneFor(save, 'sr1'), null);
});

test('in a level: the scene starts at its spot, the level holds still, then you have the controls where your actor ended', () => {
	const [l, x] = stage();
	const g = new Mayhem(l.id, STARTER, [], 1);
	const sc = levelScene(l.id, x);
	g.setScenes([sc, { ...sc, id: 'sc-other', when: { k: 'level', level: 'nope', x: 0, once: false } }], LIB);
	assert.equal(g.cuts.length, 1);
	const p = g.player;
	p.x = x - 60;
	p.y = FLOOR;
	for (let i = 0; i < 20; i++) g.step(1 / 60, NO);
	assert.equal(g.cut, null, 'not there yet');
	for (let i = 0; i < 120 && !g.cut; i++) g.step(1 / 60, { ...NO, right: true });
	assert.ok(g.cut, 'it started when you got there');
	assert.equal(g.cut.ax, x);
	assert.equal(g.cuts.length, 0);
	const time0 = g.time, hp0 = p.hp;
	const foes = g.enemies.map((e) => [e.x, e.y]);
	// holding keys does nothing; half a second in you are being walked
	for (let i = 0; i < 30; i++) g.step(1 / 60, { ...NO, left: true });
	assert.ok(Math.abs(p.x - (x + 60)) < 8, `walked by the scene: ${p.x - x}`);
	assert.equal(g.cut.shot.lines[0].text, 'You again.');
	assert.equal(g.cut.shot.actors[1].who, 'jugg');
	for (let i = 0; i < 200 && g.cut; i++) g.step(1 / 60, NO);
	assert.equal(g.cut, null, 'it ended by itself');
	assert.deepEqual(g.cutEnded, ['sc-lvl']);
	assert.ok(Math.abs(p.x - (x + 120)) < 2, 'you stand where your actor ended');
	assert.equal(g.time, time0, 'the clock stood still');
	assert.equal(p.hp, hp0);
	assert.deepEqual(g.enemies.map((e) => [e.x, e.y]), foes, 'nobody moved');
	// and the controls are yours again; it does not start twice in one run
	const x1 = p.x;
	for (let i = 0; i < 30; i++) g.step(1 / 60, { ...NO, left: true });
	assert.ok(p.x < x1 - 20, 'you can walk again');
	for (let i = 0; i < 60; i++) g.step(1 / 60, { ...NO, right: true });
	assert.equal(g.cut, null);
});

test('in a level: jump skips the scene (not in its first moment) and puts you at its end; no floor there = back at the spot', () => {
	const [l, x] = stage();
	const g = new Mayhem(l.id, STARTER, [], 1);
	g.player.x = x;
	g.player.y = FLOOR;
	g.step(1 / 60, NO);
	assert.ok(g.startScene(levelScene(l.id, x)));
	g.step(1 / 60, { ...NO, jump: true });
	assert.ok(g.cut, 'too early to skip');
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO);
	g.step(1 / 60, { ...NO, jump: true });
	assert.equal(g.cut, null);
	assert.ok(Math.abs(g.player.x - (x + 120)) < 2);
	assert.ok(g.player.onGround);
	// a scene that walks you far out over nothing: you are kept inside the level and put back on floor
	const far = levelScene(l.id, x);
	far.actors[0].clips = [{ k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }, { k: 'walk', dx: 4000 }];
	g.player.x = x;
	g.startScene(far);
	g.skipScene();
	assert.ok(g.player.x <= g.mainW - 24);
	assert.ok(g.footing(g.player.x, g.player.y), 'on something');
});

test('the Director\x27s "try it in the level" plays the scene at its spot at once', () => {
	const [l, x] = stage();
	const g = new Mayhem(l.id, STARTER, [], 1);
	g.startIntro();
	assert.ok(g.tryScene(levelScene(l.id, x), LIB));
	assert.equal(g.intro, null);
	assert.equal(g.cut.ax, x);
	assert.equal(g.player.x, x);
});

// ---------- recording everyone (2026-12-09) ----------
import { CAST_NEAR, MAX_CAST } from '#lib/mayhem/takes.ts';
import { sceneFromCast } from '#lib/mayhem/scenes.ts';
import { saveRecording } from '#lib/mayhem/recSave.ts';

const ragPts = (x, y) => Array.from({ length: 10 }, (_, i) => ({ x: x + i * 3, y: y - i * 2 }));
/** you walk right for 2 s; an enemy 200 px ahead stands for 1 s from 0.5 s in, then lies limp for 1 s; one far away is never seen */
function fight() {
	const r = new TakeRecorder();
	r.start();
	// (someone drawn before you is not in it: the recording starts with you)
	r.body(9, 'sweat', 10, 520, 300, 1, pose());
	for (let i = 0; i <= 120; i++) {
		const t = 10 + i / 60;
		r.sample(t, 500 + (100 * i) / 60, 300, 1, pose({ vx: 100 }), 'ak');
		r.body(77, 'zombie', t, 5000, 300, 1, pose());
		if (i >= 30 && i < 90) r.body(5, 'jugg', t, 700, 260, 1.2, pose({ facing: -1, gun: 'ar' }));
		if (i >= 90) r.limp(5, t, ragPts(700 + (i - 90), 260 + (i - 90) / 2), 1.2, -1);
		// a body that was never seen alive is not recorded
		r.limp(6, t, ragPts(600, 300), 1, 1);
	}
	let n = 0;
	return r.stopAll(() => `tk-f${n++}`, 'Take 1', (w) => `Take 1 · ${w}`);
}

test('recording everyone: each body near you becomes a take, with when and where it came in and the limp part', () => {
	const { take, cast } = fight();
	assert.equal(take.id, 'tk-f0');
	assert.equal(take.who, undefined);
	assert.equal(cast.length, 1, 'the far one, the one before you and the never-alive body are not in it');
	const c = cast[0];
	assert.equal(c.take.who, 'jugg');
	assert.equal(c.take.name, 'Take 1 · jugg');
	assert.ok(Math.abs(c.at - 500) < 40, `came in at ${c.at}`);
	assert.ok(Math.abs(c.ox - 200) < 4, `200 px ahead of where you started: ${c.ox}`);
	assert.equal(c.oy, -40);
	assert.ok(Math.abs(c.take.rows.length - 30) <= 1);
	assert.ok(Math.abs(c.take.rag.rows.length - 15) <= 1);
	assert.equal(c.take.rag.rows[0].length, 20);
	assert.deepEqual(c.take.guns, [{ kind: 'ar' }], 'an enemy keeps the painter\'s own gun (no player gun picture)');
	assert.ok(Math.abs(takeMs(c.take) - 1500) < 80);
	// posed first, limp after; mirrored it falls the other way
	assert.equal(takeAt(c.take, 300).rag, undefined);
	const limp = takeAt(c.take, 1400);
	assert.equal(limp.rag.pts.length, 10);
	assert.equal(limp.rag.s, 1.2);
	assert.equal(limp.rag.facing, -1);
	assert.ok(limp.x + limp.rag.pts[0].x > 10, 'it slid to the right of where he stood');
	const mir = takeAt(c.take, 1400, true);
	assert.equal(mir.rag.facing, 1);
	assert.ok(Math.abs(mir.x + mir.rag.pts[0].x + (limp.x + limp.rag.pts[0].x)) < 0.01);
	// cleaned and kept; a limp part with rubbish in it is clamped, not dropped
	const k = cleanTake(JSON.parse(JSON.stringify(c.take)));
	assert.equal(k.who, 'jugg');
	assert.equal(k.rag.rows.length, c.take.rag.rows.length);
	assert.equal(cleanTake({ ...c.take, who: 'NOT OK', rag: { s: 999, facing: 5, rows: [[1, 2, 3, 4, 5, 6, 7, 'x']] } }).rag.s, 6);
	// never more than MAX_CAST others
	const r = new TakeRecorder();
	r.start();
	for (let i = 0; i < 4; i++) {
		r.sample(i / 30, 0, 0, 1, pose());
		for (let u = 0; u < MAX_CAST + 5; u++) r.body(u, 'sweat', i / 30, u * 10, 0, 1, pose());
		r.body(999, 'sweat', i / 30, CAST_NEAR + 50, 0, 1, pose());
	}
	let n = 0;
	assert.equal(r.stopAll(() => `tk-m${n++}`, 'x').cast.length, MAX_CAST);
});

test('a recording of everyone becomes a scene: you play yours, he waits, plays his and stays lying where he fell', () => {
	const { take, cast } = fight();
	const sc = cleanScene(sceneFromCast('sc-cast', 'Take 1 (everyone)', take, cast));
	assert.deepEqual(sc.actors.map((a) => [a.who, a.x, a.y ?? 0, a.face, a.clips.map((c) => c.k).join(',')]), [['you', 0, 0, 1, 'take'], ['jugg', 200, -40, -1, 'wait,take']]);
	const lib = { move: () => null, take: (id) => (id === take.id ? take : id === cast[0].take.id ? cast[0].take : null) };
	const early = sceneAt(sc, 200, lib).actors[1];
	assert.deepEqual([early.x, early.y, early.rag], [200, -40, undefined]);
	const standing = sceneAt(sc, 1000, lib).actors[1];
	assert.equal(standing.pose.gun, 'ar');
	assert.equal(standing.scale, 1.2);
	const down = sceneAt(sc, 1900, lib).actors[1];
	assert.ok(down.rag, 'limp');
	// long after: he has not got up, and you stand where your take ended
	const late = sceneAt(sc, 60000, lib);
	assert.ok(late.actors[1].rag, 'still lying there');
	assert.deepEqual(late.actors[1].rag.pts, sceneAt(sc, 2100, lib).actors[1].rag.pts);
	assert.ok(Math.abs(late.actors[0].x - 200) < 4);
	assert.equal(late.actors[0].pose.vx, 0);
});

test('saving a recording: alone = one take; with others = their takes too and a scene in the Director', () => {
	const T = { who: { jugg: 'Jugg' }, dir: { takeName: (n) => `Take ${n}`, recSaved: (n) => `saved ${n}`, recNone: 'none', recSavedAll: (n, k) => `saved ${n} + ${k}`, castScene: (n) => `${n} (everyone)` } };
	const s = store();
	const alone = new TakeRecorder();
	alone.start();
	for (let i = 0; i < 10; i++) alone.sample(i / 30, i, 0, 1, pose());
	assert.equal(saveRecording(s, alone, T), 'saved Take 1');
	assert.equal(readScenes(s).scenes.length, 0);
	// the same fight again through the recorder
	const r = new TakeRecorder();
	r.start();
	for (let i = 0; i <= 60; i++) {
		r.sample(i / 60, i, 0, 1, pose());
		if (i < 40) r.body(5, 'jugg', i / 60, 100, 0, 1, pose());
		else r.limp(5, i / 60, ragPts(100, 0), 1, 1);
	}
	assert.equal(saveRecording(s, r, T), 'saved Take 2 + 1');
	const takes = readTakes(s).takes;
	assert.deepEqual(takes.map((t) => t.name), ['Take 1', 'Take 2', 'Take 2 · Jugg']);
	const sc = readScenes(s).scenes;
	assert.deepEqual(sc.map((x) => [x.name, x.when.k, x.actors.map((a) => a.who).join(',')]), [['Take 2 (everyone)', 'off', 'you,jugg']]);
	assert.deepEqual(sc[0].actors.map((a) => a.clips[a.clips.length - 1].id), [takes[1].id, takes[2].id]);
	const empty = new TakeRecorder();
	empty.start();
	assert.equal(saveRecording(s, empty, T), 'none');
});

// ---------- shots and effects in a recording (2026-12-09) ----------
import { fxAt } from '#lib/mayhem/takes.ts';

/** you stand still for 2 s at (500, 300), the floor is at 300; a shot of yours flies right for 0.5 s, a spark, blood that lands, a stain, a shell */
function shootout() {
	const r = new TakeRecorder();
	r.start();
	const shot = { x: 520, y: 260, vx: 1200, vy: 0, mine: true, kind: 'bullet' };
	const spark = { x: 700, y: 250, vx: 60, vy: -120, life: 0.4, max: 0.4, kind: 'spark', r: 2, c: '#ffcc00' };
	const blood = { x: 700, y: 250, vx: 30, vy: -50, life: 3, max: 3, kind: 'ketchup', r: 3 };
	const far = { x: 9000, y: 250, vx: 0, vy: 0, life: 1, max: 1, kind: 'smoke', r: 5 };
	const ghost = { x: 500, y: 300, vx: 0, vy: 0, life: 1, max: 1, kind: 'ghost', r: 1 };
	const stain = { x: 720, y: 300, r: 6, a: 0.85 };
	const burger = { x: 520, y: 260, vx: 900, vy: 0, mine: true, kind: 'bullet', perk: 'burger' };
	for (let i = 0; i <= 120; i++) {
		const t = 10 + i / 60;
		r.sample(t, 500, 300, 1, pose(), 'ak');
		const parts = [], shots = [], splats = [];
		if (i >= 30) parts.push(spark, blood, far, ghost);
		if (i >= 30 && i < 60) {
			shot.x = 520 + 1200 * ((i - 30) / 60);
			shots.push(shot, burger);
		}
		if (i >= 90) splats.push(stain);
		r.fx(t, parts, shots, splats, 300, 1700);
	}
	let n = 0;
	return r.stopAll(() => `tk-s${n++}`, 'Take 1').take;
}

test('a recording keeps the shots, sparks, blood and stains: each written down once, played back by the game\'s own rules', () => {
	const tk = shootout();
	const fx = tk.fx;
	assert.equal(fx.floor, 0);
	assert.equal(fx.parts.length, 2, 'the far one and the dash ghost are not kept, the others once each');
	assert.equal(fx.shots.length, 1, 'a secret gun\'s own thing is not kept');
	assert.equal(fx.splats.length, 1);
	assert.ok(JSON.stringify(fx).length < 400, `small: ${JSON.stringify(fx).length} bytes`);
	// nothing before it happened
	assert.deepEqual(fxAt(tk, 300), { shots: [], parts: [], splats: [] });
	// the shot is where it was, and gone once it was gone
	const mid = fxAt(tk, 750);
	assert.equal(mid.shots.length, 1);
	assert.ok(Math.abs(mid.shots[0].x - (20 + 1200 * 0.25)) < 12, `shot at ${mid.shots[0].x}`);
	assert.equal(mid.shots[0].y, -40);
	assert.equal(mid.shots[0].mine, true);
	assert.equal(fxAt(tk, 1100).shots.length, 0);
	// the spark rises, then falls, keeps its colour and dies on time
	const sp = mid.parts.find((p) => p.kind === 'spark');
	assert.equal(sp.c, '#ffcc00');
	assert.ok(sp.x > 200 && sp.y < -50, 'it flew up and right');
	assert.ok(Math.abs(sp.life - 0.15) < 0.03);
	assert.equal(fxAt(tk, 950).parts.some((p) => p.kind === 'spark'), false);
	// the blood falls to the floor and is gone there; the stain is there from when it landed, and stays
	assert.ok(mid.parts.some((p) => p.kind === 'ketchup'));
	assert.equal(fxAt(tk, 1400).parts.some((p) => p.kind === 'ketchup'), false, 'it has landed');
	assert.equal(fxAt(tk, 1400).splats.length, 0);
	assert.deepEqual(fxAt(tk, 60000).splats, [{ x: 220, y: 0, r: 6, a: 0.85 }]);
	// mirrored: everything on the other side
	const mir = fxAt(tk, 750, true);
	assert.equal(mir.shots[0].x, -mid.shots[0].x);
	assert.equal(mir.shots[0].vx, -1200);
	assert.equal(mir.parts[0].x, -mid.parts[0].x);
	// cleaned and kept; rubbish is clamped, an empty one is left out
	const k = cleanTake(JSON.parse(JSON.stringify(tk)));
	assert.deepEqual(k.fx, fx);
	const bad = cleanTake({ ...tk, fx: { floor: 'x', grav: -5, kinds: ['spark', '<b>'], cols: [7], parts: [[0, 0, 0, 0, 0, 9999, 0, 0, 99999, -1], 'x', [1]], shots: 'no', splats: [] } });
	assert.deepEqual([bad.fx.floor, bad.fx.grav, bad.fx.kinds, bad.fx.cols, bad.fx.shots], [0, 1700, ['spark', ''], [''], []]);
	assert.deepEqual([bad.fx.parts.length, bad.fx.parts[0][5], bad.fx.parts[0][6], bad.fx.parts[0][8]], [1, 30, 0.01, 400]);
	assert.equal(cleanTake({ ...tk, fx: { parts: [], shots: [], splats: [] } }).fx, undefined);
	// a take recorded alone in the HQ (the drawing never hands over effects) has none
	const alone = new TakeRecorder();
	alone.start();
	for (let i = 0; i < 10; i++) alone.sample(i / 30, 0, 0, 1, pose());
	assert.equal(alone.stop('tk-a', 'x').fx, undefined);
});

test('a scene carries the effects of the takes in it: from where the actor stood, and the stains stay after the take', () => {
	const tk = shootout();
	const lib = { move: () => null, take: (id) => (id === tk.id ? tk : null) };
	const sc = cleanScene({ id: 'sc-fx', name: 'x', actors: [{ who: 'you', x: 100, face: 1, clips: [{ k: 'wait', ms: 1000 }, { k: 'take', id: tk.id }] }], lines: [], when: { k: 'off' } });
	assert.deepEqual(sceneAt(sc, 500, lib).fx, [], 'nothing while he waits');
	const mid = sceneAt(sc, 1750, lib);
	assert.equal(mid.fx.length, 1);
	assert.deepEqual([mid.fx[0].ox, mid.fx[0].oy], [100, 0]);
	assert.equal(mid.fx[0].f.shots.length, 1);
	const late = sceneAt(sc, 50000, lib);
	assert.equal(late.fx[0].f.splats.length, 1);
	assert.equal(late.fx[0].f.shots.length + late.fx[0].f.parts.length, 0);
});

// ---------- the level's own enemies play the parts (2026-12-09) ----------
test('in a level an enemy actor is played by the enemy standing there: hidden meanwhile, lying or standing where the scene left him', () => {
	const fresh = () => {
		const g = new Mayhem('w1', STARTER, [], 1);
		g.skipIntro();
		const e = g.enemies.filter((e) => e.hp > 0 && Math.abs(e.y - FLOOR) < 2).sort((a, b) => a.x - b.x)[0];
		return [g, e];
	};
	const [g0, e0] = fresh();
	const pts = Array.from({ length: 13 }, (_, i) => ({ x: i * 6 - 30, y: -4 - (i % 3) }));
	const fallen = { id: 'tk-fall', name: 'f', fps: 30, guns: [], who: e0.kind, rows: Array.from({ length: 15 }, () => [0, 0, 100, 0, 0, 0, 0, 0, 0, 0]), rag: { s: 1, facing: 1, rows: [pts.flatMap((p) => [p.x + 40, p.y])] } };
	const lib = { move: () => null, take: (id) => (id === fallen.id ? fallen : null) };
	const scene = (clips) => ({ id: 'sc-role', name: 'x', actors: [{ who: 'you', x: 0, face: 1, clips: [{ k: 'wait', ms: 900 }] }, { who: e0.kind, x: 170, face: 1, clips }, { who: 'nobodyhere', x: 300, face: 1, clips: [{ k: 'wait', ms: 100 }] }], lines: [], when: { k: 'off' } });
	// he falls in the scene: gone from the living, a body where the take left him, nothing dropped
	{
		const [g, e] = fresh();
		g.setScenes([], lib);
		const n = g.enemies.length, bodies = g.corpses.length, drops = g.pickups.length;
		assert.ok(g.startScene(scene([{ k: 'take', id: fallen.id }]), e.x - 170));
		assert.deepEqual([...g.cut.roles.keys()], [1], 'only the actor with a living enemy of his kind there');
		assert.ok(g.cut.hide.has(e.uid));
		g.skipScene();
		assert.equal(g.cut, null);
		assert.equal(g.enemies.length, n - 1);
		assert.equal(g.enemies.includes(e), false);
		assert.equal(g.corpses.length, bodies + 1);
		assert.equal(g.pickups.length, drops);
		const c = g.corpses[g.corpses.length - 1];
		assert.equal(c.f, e);
		assert.ok(Math.abs(c.rag.p[0].x - (e0.x + 40 + pts[0].x)) < 0.01, `the body lies where it lay in the scene: ${c.rag.p[0].x} vs ${e0.x + 40 + pts[0].x}, ${c.rag.p.length} points`);
	}
	// he only walks in the scene: still alive, standing where it left him
	{
		const [g, e] = fresh();
		g.setScenes([], lib);
		const n = g.enemies.length, x0 = e.x;
		g.startScene(scene([{ k: 'walk', dx: -60 }]), e.x - 170);
		for (let i = 0; i < 240 && g.cut; i++) g.step(1 / 60, NO);
		assert.equal(g.cut, null);
		assert.equal(g.enemies.length, n);
		assert.ok(Math.abs(e.x - (x0 - 60)) < 3, `he stands at ${e.x}, started at ${x0}`);
		assert.equal(e.hp > 0, true);
	}
	// nobody of that kind near: the scene plays with its own figures only
	const far = new Mayhem('w1', STARTER, [], 1);
	far.skipIntro();
	far.setScenes([], lib);
	far.startScene(scene([{ k: 'wait', ms: 100 }]), e0.x + 3000);
	assert.equal(far.cut.roles.size, 0);
	void g0;
});

// ---------- the Director's Record: play it yourself, straight into the scene (2026-12-09) ----------
import { recPlan, recMerge, REC_STAGE_ID } from '#lib/mayhem/sceneRec.ts';
import { saveSceneRecording } from '#lib/mayhem/recSave.ts';

test('recording into a scene: you start where your actor ended, the enemies stand on the stage, and it all lands after what was there', () => {
	// you have walked 120 to the right (about 1 s); a jugg 300 ahead has waited 0.4 s; Phillestar is no enemy; one zombie already lies dead
	const dead = { id: 'tk-dead', name: 'd', fps: 30, guns: [], who: 'zombie', rows: Array.from({ length: 3 }, () => [0, 0, 100, 0, 0, 0, 0, 0, 0, 0]), rag: { s: 1, facing: 1, rows: Array.from({ length: 4 }, () => Array.from({ length: 26 }, (_, i) => i)) } };
	const lib0 = { move: () => null, take: (id) => (id === dead.id ? dead : null) };
	const sc = cleanScene({ id: 'sc-rec', name: 'Fight', actors: [
		{ who: 'you', x: 0, face: 1, clips: [{ k: 'walk', dx: 120 }] },
		{ who: 'jugg', x: 420, face: -1, clips: [{ k: 'wait', ms: 400 }] },
		{ who: 'phillestar', x: -200, face: 1, clips: [] },
		{ who: 'zombie', x: 600, face: 1, clips: [{ k: 'take', id: dead.id }] }
	], lines: [], when: { k: 'off' } });
	const plan = recPlan(sc, 0, lib0);
	assert.equal(plan.level.id, REC_STAGE_ID);
	assert.equal(plan.t0, sceneMs(sc, lib0) - 400, 'the end of the action, without the quiet tail');
	assert.deepEqual(plan.ends.map((e) => [e.x, e.on]), [[120, false], [420, true], [-200, false], [plan.ends[3].x, false]]);
	assert.deepEqual(plan.level.enemies, [{ kind: 'jugg', x: plan.startX + 300 }], 'the living enemy, 300 ahead of you');
	assert.equal(plan.face, 1);
	// the stage really runs in the game: you stand there, he stands there, nobody thinks
	const g = new Mayhem(REC_STAGE_ID, STARTER, [], 1, null, plan.level);
	g.skipIntro();
	g.noThink = true;
	assert.ok(Math.abs(g.player.x - plan.startX) < 2);
	assert.equal(g.enemies.length, 1);
	const ex = g.enemies[0].x;
	for (let i = 0; i < 120; i++) g.step(1 / 60, { ...NO, right: true });
	assert.ok(g.player.x > plan.startX + 100, 'you walk');
	assert.ok(Math.abs(g.enemies[0].x - ex) < 1, 'he stands still');
	// what was recorded: you faced LEFT at first (the mouse), the jugg came in 200 ms later and fell; a sweat nobody had put there too
	const row = (x, f) => [x, 0, 100 * f, 0, 0, 0, 0, 0, 0, 0];
	const mine = { id: 'tk-me', name: 'Take 1', fps: 30, guns: [], rows: [row(0, -1), ...Array.from({ length: 29 }, (_, i) => row(i * 5, 1))] };
	const jugg = { id: 'tk-j', name: 'j', fps: 30, guns: [], who: 'jugg', rows: Array.from({ length: 10 }, () => row(0, -1)), rag: { s: 1, facing: -1, rows: Array.from({ length: 6 }, () => Array.from({ length: 26 }, (_, i) => i)) } };
	const sweat = { id: 'tk-s', name: 's', fps: 30, guns: [], who: 'sweat', rows: Array.from({ length: 10 }, () => row(0, 1)) };
	const m = recMerge(sc, plan, mine, [{ take: jugg, at: 200, ox: 302, oy: 0 }, { take: sweat, at: 500, ox: -150, oy: -40 }]);
	assert.equal(m.others, 2);
	assert.deepEqual(m.scene.actors[0].clips, [{ k: 'walk', dx: 120 }, { k: 'take', id: 'tk-me', mirror: true }], 'right after your walk, turned the way it was recorded');
	const t0 = plan.t0;
	assert.deepEqual(m.scene.actors[1].clips, [{ k: 'wait', ms: 400 }, { k: 'wait', ms: t0 + 200 - 400 }, { k: 'take', id: 'tk-j' }]);
	assert.deepEqual(m.scene.actors[2].clips, [], 'Phillestar was not there');
	assert.deepEqual(m.scene.actors[4], { who: 'sweat', x: -30, y: -40, face: 1, clips: [{ k: 'wait', ms: t0 + 500 }, { k: 'take', id: 'tk-s' }] });
	// played back: at t0 you stand where you stood, then do the take as recorded; the jugg starts his 200 ms later, at his own spot
	const lib = { move: () => null, take: (id) => ({ 'tk-me': mine, 'tk-j': jugg, 'tk-s': sweat, 'tk-dead': dead })[id] ?? null };
	const scene = cleanScene(m.scene);
	const at = (ms) => sceneAt(scene, ms, lib).actors;
	assert.equal(at(t0 + 1)[0].pose.facing, -1, 'not mirrored');
	assert.ok(Math.abs(at(t0 + 500)[0].x - (120 + 14 * 5)) < 6);
	assert.equal(at(t0 + 100)[1].x, 420);
	assert.ok(at(t0 + 200 + 400)[1].rag, 'he has fallen');
	// a second recording goes after the first, and the jugg (lying now) is not put on the stage again
	const plan2 = recPlan(scene, 0, lib);
	assert.ok(plan2.t0 > t0 + 900);
	assert.deepEqual(plan2.level.enemies.map((e) => e.kind), ['sweat']);
	// an actor with no room left: nothing is changed
	const stuffed = { ...sc, actors: [{ ...sc.actors[0], clips: Array.from({ length: 40 }, () => ({ k: 'turn' })) }] };
	assert.equal(recMerge(stuffed, recPlan(stuffed, 0, lib0), mine, []).full, true);
	// saved: the takes and the scene are in the store
	const s = store();
	writeScenes(s, upsertScene(readScenes(s), sc));
	const r = new TakeRecorder();
	r.start();
	for (let i = 0; i < 20; i++) {
		r.sample(i / 30, plan.startX + i * 4, 500, 1, pose());
		r.body(7, 'jugg', i / 30, plan.startX + 300, 500, 1, pose({ facing: -1 }));
	}
	const T = { who: { jugg: 'Jugg' }, dir: { takeName: (n) => `Take ${n}`, recSaved: () => '', recNone: 'none', recSavedAll: () => '', castScene: () => '', recInto: (n, k) => `into ${n} + ${k}`, recFull: 'full' } };
	assert.equal(saveSceneRecording(s, r, T, plan), 'into Fight + 1');
	const kept = readScenes(s).scenes.find((x) => x.id === 'sc-rec');
	assert.deepEqual(kept.actors.map((a) => a.clips[a.clips.length - 1]?.k), ['take', 'take', undefined, 'take']);
	assert.equal(kept.actors.length, 4);
	assert.equal(readTakes(s).takes.length, 2);
});

// The Level maker (src/lib/mayhem/levelMaker.ts): pieces go down where you click, ground and pits paint, things move
// and get removed, a level read back from storage is cleaned piece by piece (never dropped whole), and a made level
// plays in the real engine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	BRUSH,
	MADE_KEY,
	TOOLS,
	blankLevel,
	boxOf,
	cleanLevel,
	dropMade,
	fileName,
	levelFile,
	move,
	newId,
	paintGround,
	parseMade,
	pick,
	place,
	playable,
	problems,
	readLevelFile,
	readMade,
	remove,
	resize,
	setBest,
	upsert,
	writeMade
} from '../src/lib/mayhem/levelMaker.ts';
import { FLOOR, LEVEL_BY_ID } from '../src/lib/mayhem/levels.ts';
import { MADNESS_KEYS } from '../src/lib/mayhem/saveGame.ts';
import { Mayhem } from '../src/lib/mayhem/engine.ts';

const NO_INPUT = { left: false, right: false, jump: false, down: false, fire: false, pick: false, aimX: 0, aimY: 0 };

test('made level ids never clash with the real levels', () => {
	for (let i = 0; i < 50; i++) {
		const id = newId(Date.now() + i, Math.random());
		assert.ok(id.startsWith('my-'));
		assert.ok(!LEVEL_BY_ID.has(id));
	}
	assert.equal(cleanLevel({ ...blankLevel(), id: 'o1' }), null, 'a real level id is not a made level');
});

test('the made levels are part of the save bundle', () => {
	assert.ok(MADNESS_KEYS.includes(MADE_KEY));
});

test('every tool puts something down (or changes the ground) and the result is still a clean level', () => {
	for (const t of TOOLS) {
		if (t.id === 'select' || t.id === 'erase') continue;
		const l = { ...blankLevel('my-test'), ground: [[0, 850], [950, 3000]] };
		const r = place(l, t.id, BRUSH, 800, 300, 1000, 460);
		assert.notDeepEqual(r.l, l, `${t.id} changed nothing`);
		const c = cleanLevel(r.l);
		assert.ok(c, `${t.id}: not clean`);
		assert.deepEqual(c, cleanLevel(c), `${t.id}: cleaning twice changes it`);
		if (r.ref && r.ref.list !== 'start' && r.ref.list !== 'exit') assert.ok(boxOf(r.l, r.ref), `${t.id}: no box`);
	}
});

test('a point piece lands on the platform under the click', () => {
	let l = blankLevel('my-test');
	l = place(l, 'platform', BRUSH, 600, 380, 800, 380).l;
	const r = place(l, 'enemy', BRUSH, 700, 200);
	assert.equal(r.l.enemies[0].y, 380);
	const g = place(l, 'gun', BRUSH, 300, 200);
	assert.equal(g.l.guns[0].y, undefined, 'on the floor: no y');
});

test('ground and pits paint and join up', () => {
	let g = [[0, 3000]];
	g = paintGround(g, 1000, 1200, false);
	assert.deepEqual(g, [[0, 1000], [1200, 3000]]);
	g = paintGround(g, 900, 1300, true);
	assert.deepEqual(g, [[0, 3000]]);
	g = paintGround(g, 0, 200, false);
	assert.deepEqual(g, [[200, 3000]]);
});

test('pick finds the smallest thing under the cursor, move snaps, remove cleans up switch links', () => {
	let l = blankLevel('my-test');
	l = place(l, 'wall', BRUSH, 1000, 300, 1100, 500).l;
	l = place(l, 'burger', BRUSH, 1050, 400).l;
	// the burger falls onto the wall's top (y 300)
	assert.equal(l.burgers[0].y, 300);
	assert.equal(pick(l, 1050, 290)?.list, 'burgers');
	assert.equal(pick(l, 1020, 450)?.list, 'blocks');
	l = move(l, { list: 'blocks', i: 0 }, 33, 0);
	assert.equal(l.blocks[0].x, 1030);
	l = place(l, 'switch', BRUSH, 400, 400).l;
	l = place(l, 'door', { ...BRUSH, lock: 'switch' }, 1500, 400).l;
	const door = l.blocks.find((b) => b.kind === 'door');
	assert.deepEqual(door.lock, { sw: l.switches[0].id });
	assert.deepEqual(l.switches[0].opens, [door.id]);
	const noSwitch = remove(l, { list: 'switches', i: 0 });
	assert.deepEqual(noSwitch.blocks.find((b) => b.kind === 'door').lock, { kill: 'a' });
	const noDoor = remove(l, { list: 'blocks', i: l.blocks.indexOf(door) });
	assert.deepEqual(noDoor.switches[0].opens, []);
	assert.equal(remove(l, { list: 'start', i: 0 }), l, 'start stays');
});

test('a broken stored level keeps its good pieces', () => {
	const raw = { ...blankLevel('my-x'), w: 'lots', enemies: [{ kind: 'dragon', x: 99999 }, null, { kind: 'jugg', x: 500, zone: 'b' }], platforms: 'nope', theme: 'moon' };
	const c = cleanLevel(raw);
	assert.equal(c.w, 3000);
	assert.equal(c.theme, 'warehouse');
	assert.equal(c.enemies.length, 3);
	assert.equal(c.enemies[0].kind, 'random');
	assert.equal(c.enemies[0].x, 3000, 'clamped into the world');
	assert.deepEqual(c.platforms, []);
});

test('the list keeps the newest first, one per id, and a best time survives only an unchanged level', () => {
	let s = parseMade(null);
	const a = blankLevel('my-a', 'A');
	const b = blankLevel('my-b', 'B');
	s = upsert(s, a, 1);
	s = upsert(s, b, 2);
	assert.deepEqual(s.list.map((e) => e.level.id), ['my-b', 'my-a']);
	s = setBest(s, 'my-a', 42.123);
	assert.equal(s.list.find((e) => e.level.id === 'my-a').best, 42.12);
	s = upsert(s, a, 3);
	assert.equal(s.list[0].best, 42.12, 'same level: best kept');
	s = upsert(s, { ...a, name: 'A2' }, 4);
	assert.equal(s.list[0].best, 0, 'changed level: best reset');
	s = dropMade(s, 'my-a');
	assert.deepEqual(s.list.map((e) => e.level.id), ['my-b']);
	const m = new Map();
	const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
	assert.ok(writeMade(store, s));
	assert.deepEqual(readMade(store), s);
	assert.deepEqual(parseMade('{broken'), { v: 1, list: [] });
});

test('problems: a start over a pit, a key with no door, an empty area', () => {
	let l = blankLevel('my-p');
	assert.deepEqual(problems(l), []);
	l = { ...l, ground: [[200, 3000]] };
	l = place(l, 'key', BRUSH, 500, 400).l;
	l = place(l, 'door', { ...BRUSH, lock: 'kill', zone: 'z' }, 900, 400).l;
	const p = problems(l).map((x) => x.p);
	assert.ok(p.includes('noGroundStart'));
	assert.ok(p.includes('keyNoDoor'));
	assert.ok(p.includes('zoneEmpty'));
});

test('growing a level stretches the last ground and moves the exit along', () => {
	const l = resize(blankLevel('my-r'), 5000);
	assert.equal(l.w, 5000);
	assert.deepEqual(l.ground, [[0, 5000]]);
	assert.equal(l.exit, 4910);
	const s = resize(l, 2000);
	assert.ok(s.exit <= 2000);
});

test('the file for Claude reads back as the same level', () => {
	let l = blankLevel('my-f', 'Lars Åke: "the run"?');
	l = place(l, 'enemy', BRUSH, 900, 400).l;
	const f = levelFile(l, new Date(0));
	assert.equal(f.kind, 'abscars-madness-level');
	assert.deepEqual(readLevelFile(JSON.stringify(f)), f.level);
	assert.equal(fileName(l), 'Bana - Lars Åke the run .json'.replace(' .json', '.json'));
});

test('a made level with every kind of piece plays in the real engine', () => {
	let l = blankLevel('my-play');
	l = place(l, 'pit', BRUSH, 1200, 400, 1300, 400).l;
	l = place(l, 'platform', BRUSH, 600, 380, 800, 380).l;
	for (const [t, x] of [['enemy', 700], ['gun', 300], ['burger', 400], ['crate', 900], ['barrel', 1000], ['pad', 1100], ['key', 1400], ['switch', 1500], ['laser', 1600], ['spikes', 1700], ['checkpoint', 1800], ['cracked', 1900], ['gate', 2100], ['crusher', 2300]])
		l = place(l, t, BRUSH, x, 400, x + 80, 400).l;
	l = place(l, 'door', { ...BRUSH, lock: 'key' }, 2500, 400).l;
	l = place(l, 'mover', BRUSH, 1400, 300, 1550, 300).l;
	l = place(l, 'belt', BRUSH, 2600, 480, 2800, 480).l;
	l = place(l, 'crumble', BRUSH, 2000, 340, 2100, 340).l;
	const p = playable(l);
	const g = new Mayhem(p.id, undefined, [], 7, null, p);
	assert.equal(g.level.name, p.name);
	assert.equal(g.totalEnemies >= 1, true);
	for (let i = 0; i < 240; i++) g.step(1 / 60, { ...NO_INPUT, right: true, aimX: g.player.x + 100, aimY: g.player.y - 40 });
	assert.ok(g.player.x > p.start, 'the player moved');
	assert.ok(g.player.y <= FLOOR + 400);
});

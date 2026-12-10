// The Posing studio's moves (src/lib/mayhem/moves.ts, 2026-12-09): frames, the easing between them, storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	LIMITS,
	MAX_FRAMES,
	MOVES_KEY,
	MS_MAX,
	MS_MIN,
	REST,
	STARTER_MOVES,
	allMoves,
	between,
	blankMove,
	cleanFrame,
	cleanMove,
	copyMove,
	dropMove,
	frameAt,
	moveDone,
	moveMs,
	moveOf,
	movesFile,
	parseMoves,
	readMoves,
	readMovesFile,
	toPose,
	upsertMove,
	writeMoves
} from '#lib/mayhem/moves.ts';
import { MADNESS_KEYS } from '#lib/mayhem/saveGame.ts';

const store = () => {
	const m = new Map();
	return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), m };
};

const SEATED = new Set(['mv-gaming', 'mv-sleep']);
test('the starter moves are there, with ids that never change', () => {
	assert.deepEqual(STARTER_MOVES.map((m) => m.id), ['mv-pickup', 'mv-phone', 'mv-look', 'mv-point', 'mv-sit', 'mv-feetup', 'mv-gaming', 'mv-sleep']);
	for (const m of STARTER_MOVES) {
		assert.ok(m.built && m.name && m.frames.length >= 3, m.id);
		assert.ok(moveMs(m) > 800 && moveMs(m) < 8000, `${m.id} takes ${moveMs(m)} ms`);
		// every frame is already clean (nothing outside the limits)
		for (const f of m.frames) assert.deepEqual(cleanFrame(f), f, m.id);
		// they all start standing in the rest pose (the chair's own moves start seated: the chair slides into them)
		if (SEATED.has(m.id)) assert.ok(m.frames[0].drop >= 10, m.id);
		else assert.deepEqual({ ...m.frames[0], ms: 0 }, { ...REST, ms: 0 }, m.id);
	}
});

test('a frame is cleaned: wild numbers are clamped, missing ones filled in, never dropped', () => {
	const f = cleanFrame({ ms: 99999, hf: [9999, -9999], hb: 'x', drop: NaN, lean: 50, nod: -50, bend: { hf: -1, ff: 7 } });
	assert.equal(f.ms, MS_MAX);
	assert.deepEqual(f.hf, [LIMITS.x, LIMITS.up]);
	assert.deepEqual(f.hb, REST.hb);
	assert.equal(f.drop, 0);
	assert.equal(f.lean, LIMITS.lean);
	assert.equal(f.nod, -LIMITS.nod);
	assert.deepEqual(f.bend, { hf: -1, hb: 1, ff: -1, fb: -1 });
	assert.equal(cleanFrame({ ms: 1 }).ms, MS_MIN);
	assert.deepEqual(cleanFrame(null), { ...REST });
});

test('a move is cleaned: needs a mv- id, keeps unknown fields, caps the frames', () => {
	assert.equal(cleanMove({ id: 'x', frames: [] }), null);
	assert.equal(cleanMove(null), null);
	const m = cleanMove({ id: 'mv-a1', name: '  My   move  ', loop: true, frames: Array(100).fill({}), later: 7, prop: 'phone' });
	assert.equal(m.name, 'My move');
	assert.equal(m.loop, true);
	assert.equal(m.frames.length, MAX_FRAMES);
	assert.deepEqual(m.more, { later: 7 });
	assert.equal(m.prop, 'phone');
	// no frames at all = one frame in the rest pose (a move can always be drawn)
	assert.equal(cleanMove({ id: 'mv-b2' }).frames.length, 1);
	assert.equal(cleanMove({ id: 'mv-b2' }).built, undefined);
});

test('easing between two frames: the ends are exact, the middle is half way, a bend flips half way', () => {
	const a = cleanFrame({ hf: [0, -40], drop: 0, bend: { hf: 1 } });
	const b = cleanFrame({ hf: [20, -60], drop: 30, bend: { hf: -1 } });
	assert.deepEqual(between(a, b, 0).hf, [0, -40]);
	assert.deepEqual(between(a, b, 1).hf, [20, -60]);
	assert.deepEqual(between(a, b, 0.5).hf, [10, -50]);
	assert.equal(between(a, b, 0.5).drop, 15);
	// eased: slow out of the first pose
	assert.ok(between(a, b, 0.1).drop < 3 * 0.9);
	assert.equal(between(a, b, 0.3).bend.hf, 1);
	assert.equal(between(a, b, 0.7).bend.hf, -1);
	assert.deepEqual(between(a, b, 5).hf, [20, -60]);
});

test('playing a move: it starts on the first frame, hits every frame on time and holds the last', () => {
	const m = cleanMove({ id: 'mv-t', frames: [{ ms: 400, drop: 0 }, { ms: 200, drop: 10 }, { ms: 300, drop: 20 }] });
	assert.equal(moveMs(m), 500);
	assert.equal(frameAt(m, 0).drop, 0);
	assert.equal(frameAt(m, 200).drop, 10);
	assert.equal(frameAt(m, 500).drop, 20);
	assert.equal(frameAt(m, 99999).drop, 20);
	assert.equal(frameAt(m, -50).drop, 0);
	assert.ok(frameAt(m, 100).drop > 0 && frameAt(m, 100).drop < 10);
	assert.equal(moveDone(m, 499), false);
	assert.equal(moveDone(m, 500), true);
	// one frame = a pose that just stands
	const one = cleanMove({ id: 'mv-o', frames: [{ drop: 12 }] });
	assert.equal(frameAt(one, 1234).drop, 12);
	assert.equal(moveMs(one), 0);
});

test('a looping move goes round: the first frame\'s time is the way back', () => {
	const m = cleanMove({ id: 'mv-l', loop: true, frames: [{ ms: 400, drop: 0 }, { ms: 200, drop: 10 }, { ms: 300, drop: 20 }] });
	assert.equal(moveMs(m), 900);
	assert.equal(frameAt(m, 500).drop, 20);
	assert.equal(frameAt(m, 700).drop, 10); // half way back
	assert.equal(frameAt(m, 900).drop, 0);
	assert.equal(frameAt(m, 900 + 200).drop, 10);
	assert.equal(moveDone(m, 1e9), false);
});

test('a frame becomes the painter\'s pose: empty hands, exact fists and feet, both ways round', () => {
	const f = STARTER_MOVES[0].frames[1];
	const p = toPose(f, -1);
	assert.equal(p.gun, null);
	assert.equal(p.onGround, true);
	assert.equal(p.facing, -1);
	assert.deepEqual(p.strike, { hf: f.hf, hb: f.hb, ff: f.ff, fb: f.fb });
	assert.equal(p.drop, f.drop);
	assert.equal(p.lean, f.lean);
	assert.equal(p.nod, f.nod);
	assert.deepEqual(p.bend, f.bend);
	// a copy: changing the pose never changes the frame
	p.strike.hf[0] = 999;
	assert.notEqual(f.hf[0], 999);
});

test('saving: written under its own key, read back the same, broken text = an empty list', () => {
	const st = store();
	let s = readMoves(st);
	assert.deepEqual(s, { v: 1, moves: [] });
	const m = blankMove([], 'Wave');
	s = upsertMove(s, m);
	s = upsertMove(s, { ...m, name: 'Wave 2' });
	assert.equal(s.moves.length, 1);
	assert.equal(writeMoves(st, s), true);
	assert.ok(st.m.has(MOVES_KEY));
	assert.deepEqual(readMoves(st).moves, [{ ...m, name: 'Wave 2' }]);
	assert.deepEqual(dropMove(s, m.id).moves, []);
	assert.deepEqual(parseMoves('{oops'), { v: 1, moves: [] });
	assert.equal(writeMoves(null, s), false);
	assert.deepEqual(readMoves({ getItem() { throw new Error('no'); }, setItem() {} }), { v: 1, moves: [] });
	// the game's save file carries the moves
	assert.ok(MADNESS_KEYS.includes(MOVES_KEY));
});

test('a saved move can never take over one of the game\'s own ids; unknown fields in the save are kept', () => {
	const s = parseMoves(JSON.stringify({ v: 1, later: 1, moves: [{ id: 'mv-pickup', name: 'Hijack', frames: [{}] }, { id: 'mv-mine', frames: [{}] }, { id: 'mv-mine', frames: [{}] }] }));
	assert.deepEqual(s.moves.map((m) => m.id), ['mv-mine']);
	assert.deepEqual(s.more, { later: 1 });
	assert.equal(moveOf(s, 'mv-pickup').name, 'Pick up');
	assert.equal(moveOf(s, 'mv-mine').id, 'mv-mine');
	assert.equal(moveOf(s, 'mv-nope'), null);
	assert.equal(allMoves(s).length, STARTER_MOVES.length + 1);
});

test('copying one of the game\'s moves gives your own with a new id; a file of moves round-trips', () => {
	const c = copyMove(STARTER_MOVES[1], STARTER_MOVES.map((m) => m.id), 'Phone (mine)');
	assert.ok(c.id.startsWith('mv-') && c.id !== STARTER_MOVES[1].id);
	assert.equal(c.built, undefined);
	assert.deepEqual(c.frames, STARTER_MOVES[1].frames);
	assert.notEqual(c.frames[0], STARTER_MOVES[1].frames[0]);
	const text = JSON.stringify(movesFile([c], '2026-12-09T00:00:00.000Z'));
	assert.deepEqual(readMovesFile(text), [c]);
	assert.equal(readMovesFile('{"kind":"other"}'), null);
	assert.equal(readMovesFile('nope'), null);
});

// ---------- the whole body: flips, in the air, sideways (2026-12-09) ----------
import { rootOf as rootOf2, between as between2, cleanFrame as cleanFrame2, frameAt as frameAt2, toPose as toPose2, cleanMove as cleanMove2, LIMITS as LIMITS2, REST as REST2 } from '#lib/mayhem/moves.ts';
import { actorAt as actorAt2, clipStart as clipStart2 } from '#lib/mayhem/scenes.ts';

test('a frame can turn the whole body round and move it; an old frame has none of it', () => {
	const plain = cleanFrame2(REST2);
	assert.equal('turn' in plain, false);
	assert.equal('dx' in plain, false);
	assert.deepEqual(rootOf2(plain), [0, 0]);
	assert.equal(toPose2(plain).turn, undefined);
	const f = cleanFrame2({ ...REST2, turn: Math.PI * 2, dx: 40, dy: -80 });
	assert.ok(Math.abs(f.turn - Math.PI * 2) < 0.001, 'a whole turn is kept, not wrapped to 0');
	assert.deepEqual(rootOf2(f, 1), [40, -80]);
	assert.deepEqual(rootOf2(f, -1), [-40, -80], 'forward follows the way he faces');
	assert.ok(Math.abs(toPose2(f).turn - Math.PI * 2) < 0.001);
	// wild numbers are clamped, never dropped
	const wild = cleanFrame2({ ...REST2, turn: 9999, dx: -9999, dy: -9999 });
	assert.equal(wild.turn, Math.round(LIMITS2.turn * 1000) / 1000);
	assert.equal(wild.dx, -LIMITS2.dx);
	assert.equal(wild.dy, LIMITS2.dyUp);
	assert.equal(cleanFrame2({ ...REST2, dy: 9999 }).dy, LIMITS2.dyDown);
});

test('a flip: from 0 to a whole turn between two frames goes all the way round, up and down again', () => {
	const m = cleanMove2({ id: 'mv-flip', name: 'Flip', frames: [{ ...REST2 }, { ...REST2, ms: 400, turn: Math.PI, dy: -90, dx: 30 }, { ...REST2, ms: 400, turn: Math.PI * 2, dx: 60 }] });
	const mid = frameAt2(m, 400);
	assert.ok(Math.abs(mid.turn - Math.PI) < 0.01);
	assert.ok(Math.abs(mid.dy + 90) < 0.5);
	const q = frameAt2(m, 600);
	assert.ok(q.turn > Math.PI && q.turn < Math.PI * 2, 'still going the same way round');
	assert.ok(q.dy < 0 && q.dy > -90);
	const end = frameAt2(m, 5000);
	assert.ok(Math.abs(end.turn - Math.PI * 2) < 0.001);
	assert.equal(end.dy ?? 0, 0);
	assert.equal(between2(m.frames[0], m.frames[0], 0.5).turn, 0);
	// a loop goes on the short way back to its first frame: it never unwinds the flip
	const loop = { ...m, loop: true };
	const total = 400 + 400 + m.frames[0].ms;
	const back = frameAt2(loop, total - m.frames[0].ms / 2);
	assert.ok(Math.abs(back.turn - Math.PI * 2) < 0.01, `no unwinding: ${back.turn}`);
});

test('in a scene a stop motion carries the actor: the next clip goes on from where it left him', () => {
	const m = cleanMove2({ id: 'mv-roll', name: 'Roll', frames: [{ ...REST2 }, { ...REST2, ms: 500, turn: Math.PI * 2, dx: 100, dy: -40 }, { ...REST2, ms: 500, turn: Math.PI * 2, dx: 200 }] });
	const lib = { move: (id) => (id === 'mv-roll' ? m : null), take: () => null };
	const a = { who: 'you', x: 50, face: -1, clips: [{ k: 'move', id: 'mv-roll' }, { k: 'wait', ms: 500 }] };
	const half = actorAt2(a, 500, lib);
	assert.ok(Math.abs(half.x - (50 - 100)) < 1, 'facing left, forward is left');
	assert.ok(Math.abs(half.y + 40) < 1);
	assert.ok(Math.abs(half.pose.turn - Math.PI * 2) < 0.01);
	const after = actorAt2(a, 1200, lib);
	assert.equal(after.x, 50 - 200);
	assert.equal(after.y, 0);
	assert.deepEqual(clipStart2(a, 1, lib), { ms: 1000, x: -150, face: -1 });
	assert.deepEqual(clipStart2(a, 0, lib), { ms: 0, x: 50, face: -1 });
	// the last clip holds its last frame, at the same place
	const hold = actorAt2({ ...a, clips: [a.clips[0]] }, 9000, lib);
	assert.equal(hold.x, 50 - 200);
});

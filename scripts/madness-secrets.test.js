// Abscars Madness' secret entrances + bonus levels (levels.ts `secret` / `BONUS`, engine.ts foundSecret): each
// secret is reachable with a Triple Jump on the real engine (2026-11-29: was a double jump), never with a double jump
// (even with every other movement skill), and opens its bonus level.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { ALL_LEVELS, BONUS, LEVEL_BY_ID, LEVELS, secretOf } from '../src/lib/mayhem/levels.ts';
import { SKILLS } from '../src/lib/mayhem/skills.ts';

/** every skill you can own without Triple Jump (it sits after Double Jump, Dash, Wall Jump and Dash Jump in its
 *  branch, so Air Dash, Flow State and Holk Glide come after it), and the whole tree */
const tripleAt = SKILLS.findIndex((s) => s.id === 'triple');
const NO_TRIPLE = SKILLS.filter((s, i) => s.branch !== 'move' || i < tripleAt).map((s) => s.id);
const ALL = SKILLS.map((s) => s.id);

const secrets = LEVELS.filter((l) => l.secret);

/** stand at (x, y), hold `dir` for `hold` frames, press jump `jumps` times every `gap` frames (the first held a bit
 *  longer), and with `dash` dash twice after the last jump, holding jump; true when it reaches the secret */
function attempt(id, x, y, dir, hold, gap, skills, jumps, dash) {
	const g = new Mayhem(id, undefined, skills, 7);
	g.enemies = [];
	// zone doors open once their area is cleared (the test has no enemies)
	for (const b of g.blocks) if (b.kind === 'door') b.open = true;
	Object.assign(g.player, { x, y, vx: 0, vy: 0, onGround: true });
	for (let i = 0; i < 170 && !g.complete; i++) {
		const inp = { ...NO_INPUT, aimX: x + (dir || 1) * 300, aimY: y - 60, right: dir > 0 && i < hold, left: dir < 0 && i < hold };
		let j = false;
		for (let k = 0; k < jumps; k++) if (i >= k * gap && i < k * gap + (k ? 14 : 16)) j = true;
		inp.jump = j || (dash && i > jumps * gap + 10);
		inp.dash = dash && (i === jumps * gap + 2 || i === jumps * gap + 28);
		g.step(1 / 60, inp);
	}
	return !!g.foundSecret;
}
/** any of a spread of timings from (x, y) */
function reach(id, x, y, skills, jumps, dirs = [-1, 0, 1]) {
	for (const dir of dirs)
		for (const hold of dir ? [10, 30, 60, 100, 140] : [0])
			for (const gap of [14, 16, 18, 20, 24, 30, 38]) for (const dash of [false, true]) if (attempt(id, x, y, dir, hold, gap, skills, jumps, dash)) return [x, y, dir, hold, gap, dash];
	return null;
}
/** every spot within 750 px of the vent you could jump from: the floor every 40 px, each ledge's ends and middle */
function spots(l) {
	const out = [];
	for (const [a, b] of l.ground) for (let x = a + 20; x < b; x += 40) if (Math.abs(x - l.secret.x) < 750) out.push([x, FLOOR]);
	for (const p of l.platforms)
		if (p.y !== l.secret.y) for (const x of [p.x + 8, p.x + p.w / 2, p.x + p.w - 8]) if (Math.abs(x - l.secret.x) < 750) out.push([x, p.y]);
	return out;
}

test('every secret points at a bonus level, each bonus level has exactly one entrance', () => {
	assert.ok(secrets.length >= 2);
	for (const b of BONUS) {
		assert.equal(b.bonus, true);
		assert.equal(LEVELS.filter((l) => l.secret?.to === b.id).length, 1, b.id);
		assert.equal(secretOf(b.id)?.secret?.to, b.id);
		assert.equal(LEVEL_BY_ID.get(b.id), b);
	}
	for (const l of secrets) {
		assert.ok(BONUS.some((b) => b.id === l.secret.to), l.id);
		// it stands on a ledge of that level
		assert.ok(l.platforms.some((p) => p.y === l.secret.y && l.secret.x > p.x && l.secret.x < p.x + p.w), `${l.id}: no ledge under the vent`);
	}
	assert.equal(new Set(ALL_LEVELS.map((l) => l.id)).size, ALL_LEVELS.length, 'ids are unique');
});

test('level 3 hides a bonus entrance (the user’s example)', () => {
	assert.equal(LEVELS[2].secret?.to, BONUS[0].id);
});

test('every vent: a Triple Jump from the floor below reaches it', () => {
	for (const l of secrets) assert.ok(reach(l.id, l.secret.x, FLOOR, ALL, 3, [0]), l.id);
});

test('every vent: never without Triple Jump, from anywhere near it, with every skill you can have before it', () => {
	for (const l of secrets)
		for (const [x, y] of spots(l)) {
			const hit = reach(l.id, x, y, NO_TRIPLE, 2);
			assert.equal(hit, null, `${l.id}: reached without Triple Jump from ${JSON.stringify(hit)}`);
		}
});

test('stepping into the vent ends the level as a secret, not a clear', () => {
	const l = LEVELS[2];
	const g = new Mayhem(l.id, undefined, [], 1);
	g.enemies = [];
	Object.assign(g.player, { x: l.secret.x, y: l.secret.y, vx: 0, vy: 0, onGround: true });
	g.step(1 / 60, { ...NO_INPUT });
	assert.equal(g.complete, true);
	assert.equal(g.foundSecret, l.secret.to);
	assert.ok(g.events.some((e) => e.t === 'complete'));
});

test('bonus levels load and can be finished at their exit', () => {
	for (const b of BONUS) {
		const g = new Mayhem(b.id, undefined, [], 3);
		assert.equal(g.level.id, b.id);
		g.enemies = [];
		Object.assign(g.player, { x: b.exit + 10, y: 500, vx: 0, vy: 0, onGround: true });
		for (let i = 0; i < 10; i++) g.step(1 / 60, { ...NO_INPUT });
		assert.equal(g.complete, true, b.id);
		assert.equal(g.foundSecret, null);
	}
});

// Abscars Madness: the gadgets (2026-11-29): crates in every level, the slot, and what each of the nine does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_KEYS } from '../src/lib/mayhem/controls.ts';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { G, GADGET_IDS, GADGETS, levelGadgets } from '../src/lib/mayhem/gadgets.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { ALL_LEVELS } from '../src/lib/mayhem/levels.ts';

const idle = { ...NO_INPUT };
const run = (g, secs, inp = idle) => {
	for (let i = 0; i < Math.round(secs * 60); i++) g.step(1 / 60, inp);
};
/** level 1 with nobody in it and no crates; the player on the floor at x */
const empty = (x = 300) => {
	const g = new Mayhem('o1', STARTER, [], 1);
	g.enemies = [];
	g.pickups = [];
	Object.assign(g.player, { x, y: FLOOR, vx: 0, vy: 0, onGround: true, safeT: 99 });
	return g;
};
/** enemies borrowed from level 2, put where we want them */
const withEnemies = (g, spots, awake = true) => {
	const src = new Mayhem('o2', STARTER, [], 3).enemies.filter((e) => e.kind === 'random' || e.kind === 'sweat');
	g.enemies = spots.map((x, i) => {
		const e = src[i % src.length];
		Object.assign(e, { uid: 900 + i, x, y: FLOOR, home: x, vx: 0, vy: 0, onGround: true, asleep: !awake, spot: 0, react: 0, pause: 99, hp: e.maxHp });
		return e;
	});
	return g.enemies;
};
const give = (g, id, uses) => (g.kit.slot = { id, uses: uses ?? GADGETS.find((q) => q.id === id).uses });
const use = (g, aimX, aimY) => {
	run(g, 0.05, { ...idle, aimX, aimY });
	g.step(1 / 60, { ...idle, gadget: true, aimX, aimY });
};

test('every level gets two different gadget crates, and every gadget turns up somewhere', () => {
	const seen = new Set();
	for (const L of ALL_LEVELS) {
		const [a, b] = levelGadgets(L.id);
		assert.notEqual(a, b, L.id);
		seen.add(a).add(b);
		const g = new Mayhem(L.id, STARTER, [], 7);
		// speedrun levels (levels.ts SPEEDRUN) have none: everyone runs the same course
		assert.equal(g.pickups.filter((k) => k.gadget).length, L.speedrun ? 0 : 2, `${L.id} has ${L.speedrun ? 0 : 2} crates`);
	}
	for (const id of GADGET_IDS) assert.ok(seen.has(id), `${id} is in some level`);
	assert.equal(DEFAULT_KEYS.gadget[0], 'KeyT');
});

test('crates: walk over one to take it; a different one needs the pick key, and yours drops', () => {
	const g = empty();
	g.kit.crate('tesla', 300, FLOOR - 6);
	run(g, 0.1);
	assert.deepEqual(g.kit.slot, { id: 'tesla', uses: 8 });
	g.kit.crate('tesla', 300, FLOOR - 6);
	run(g, 0.1);
	assert.equal(g.kit.slot.uses, 16, 'the same gadget tops up (to its max)');
	g.kit.crate('disco', 300, FLOOR - 6);
	run(g, 0.1);
	assert.equal(g.kit.slot.id, 'tesla', 'a different one is not taken by walking over it');
	assert.ok(g.kit.near, 'it shows the swap hint');
	g.step(1 / 60, { ...idle, pick: true });
	assert.equal(g.kit.slot.id, 'disco');
	const dropped = g.pickups.find((k) => k.gadget === 'tesla');
	assert.ok(dropped && dropped.uses === 16, 'your old one drops with its uses');
	// boots are fuel, not the slot
	g.kit.crate('boots', 300, FLOOR - 6);
	run(g, 0.1);
	assert.equal(g.kit.slot.id, 'disco');
	assert.equal(g.kit.fuel, 6);
});

test('enemies drop crates now and then; a juggernaut always does', () => {
	const g = empty();
	const [e] = withEnemies(g, [600]);
	e.kind = 'jugg';
	g.kit.onKill(e);
	assert.equal(g.pickups.filter((k) => k.gadget).length, 1);
});

test('Knife Bundle: five knives in a fan, your own knives untouched', () => {
	const g = empty();
	give(g, 'knives');
	const knives = g.knives;
	use(g, 900, FLOOR - 60);
	assert.equal(g.bullets.filter((b) => b.kind === 'knife').length, 5);
	assert.equal(g.knives, knives);
	assert.equal(g.kit.slot.uses, 2);
});

test('Tesla Glove: the lightning jumps from one enemy to the next', () => {
	const g = empty();
	const es = withEnemies(g, [460, 560, 660]);
	const before = es.map((e) => e.hp);
	give(g, 'tesla');
	use(g, 460, FLOOR - 50);
	es.forEach((e, i) => assert.ok(e.hp < before[i] || g.enemies.indexOf(e) < 0, `enemy ${i} was hit`));
	assert.equal(g.kit.zaps.length, 1);
	assert.equal(g.kit.zaps[0].pts.length, 4, 'you + three enemies');
});

test('Disco Bomb: everyone close by dances instead of shooting', () => {
	const g = empty();
	const [e] = withEnemies(g, [520]);
	give(g, 'disco');
	use(g, 440, FLOOR - 120);
	run(g, 1.6, { ...idle, aimX: 440, aimY: FLOOR - 60 });
	assert.equal(g.kit.fields.filter((f) => f.kind === 'disco').length, 1, 'the disco opened');
	assert.ok(e.dance > 0, 'dancing');
	const shots = g.stats.shots;
	g.bullets = [];
	run(g, 2);
	assert.equal(g.bullets.filter((b) => !b.mine).length, 0, 'no shots while dancing');
	assert.equal(g.stats.shots, shots);
	assert.ok(e.hp > 0);
});

test('Black Hole: pulls them in, then pops', () => {
	const g = empty(150);
	const [e] = withEnemies(g, [640]);
	give(g, 'hole');
	use(g, 420, FLOOR - 120);
	run(g, 1.2);
	const hole = g.kit.fields.find((f) => f.kind === 'hole');
	assert.ok(hole, 'the hole opened');
	run(g, 0.6);
	assert.ok(Math.hypot(e.x - hole.x, e.y - 40 - hole.y) < 40, 'pulled into the middle');
	run(g, 1);
	assert.ok(g.enemies.indexOf(e) < 0, 'and it ate them');
	run(g, 3);
	assert.equal(g.kit.fields.length, 0, 'it popped');
});

test('Holk Cloud: awake enemies inside get baked and forget you', () => {
	const g = empty();
	const [e] = withEnemies(g, [470]);
	assert.equal(e.asleep, false);
	give(g, 'cloud');
	use(g, 470, FLOOR - 30);
	run(g, 1.2);
	assert.ok(g.kit.fields.some((f) => f.kind === 'cloud'));
	assert.ok(e.baked > 0 && e.asleep, 'baked = unaware again');
});

test('Burger Bazooka: a burger that blows up on an enemy', () => {
	const g = empty();
	const [e] = withEnemies(g, [520]);
	give(g, 'burger');
	use(g, 520, FLOOR - 40);
	run(g, 1.5);
	assert.ok(g.enemies.indexOf(e) < 0 || e.hp < e.maxHp, 'hit by the blast');
	assert.equal(g.kit.shots.length, 0);
});

test('Rubber Chicken: they aim at the chicken, then it goes boom', () => {
	const g = empty(100);
	const [e] = withEnemies(g, [700]);
	give(g, 'chicken');
	use(g, 420, FLOOR - 100);
	run(g, 1.2);
	const ch = g.kit.shots.find((s) => s.kind === 'chicken');
	assert.ok(ch && ch.onGround, 'the chicken landed');
	const lure = g.kit.lure(e);
	assert.ok(lure && Math.abs(lure.x - ch.x) < 1, 'the enemy goes for it');
	run(g, G.chickenT + 1);
	assert.equal(g.kit.shots.filter((s) => s.kind === 'chicken').length, 0, 'it blew up');
});

test('Boomerang Machete: cuts on the way out and comes back to your hand', () => {
	const g = empty();
	const [e] = withEnemies(g, [480]);
	give(g, 'boomerang');
	use(g, 900, FLOOR - 50);
	assert.equal(g.kit.slot, null, 'thrown');
	run(g, 2.5, { ...idle, aimX: 900, aimY: FLOOR - 50 });
	assert.ok(g.enemies.indexOf(e) < 0 || e.hp < e.maxHp, 'it hit');
	assert.deepEqual(g.kit.slot, { id: 'boomerang', uses: 1 }, 'caught again');
});

test('Rocket Boots: holding jump in the air flies you higher, and burns fuel', () => {
	const top = (fuel) => {
		const g = empty();
		g.kit.fuel = fuel;
		let best = g.player.y;
		for (let i = 0; i < 90; i++) {
			g.step(1 / 60, { ...idle, jump: true });
			best = Math.min(best, g.player.y);
		}
		return { best, g };
	};
	const plain = top(0).best;
	const { best, g } = top(6);
	assert.ok(best < plain - 80, `boots ${FLOOR - best} vs jump ${FLOOR - plain}`);
	assert.ok(g.kit.fuel < 6);
});

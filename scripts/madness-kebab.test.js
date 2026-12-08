// Abscars Madness: Kebabrundan i Henja (src/lib/mayhem/kebab.ts + speedrun level sr15): the kebab cools all the time,
// good moves put heat back, the same move again doesn't, Da Jeeven tips a hot one. Run on the real engine too.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { SPEED_BASE, SPEEDRUN, LEVEL_BY_ID } from '../src/lib/mayhem/levels.ts';
import { DIFFICULTY } from '../src/lib/mayhem/rewards.ts';
import { KEBAB, KEBAB_LINES, KebabRun, lineOf, tipOf, verdictOf } from '../src/lib/mayhem/kebab.ts';

const game = () => {
	const g = new Mayhem('sr15', undefined, [...SPEED_BASE], 1);
	g.enemies = [];
	return g;
};
const run = (g, n, inp = {}) => {
	for (let i = 0; i < n; i++) g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x + 200, aimY: g.player.y - 60, ...(typeof inp === 'function' ? inp(i) : inp) });
};

test('the level: a speedrun level with a kebab, a difficulty, par times, last in the list', () => {
	const l = LEVEL_BY_ID.get('sr15');
	assert.ok(l && l.speedrun && l.kebab);
	assert.equal(SPEEDRUN[SPEEDRUN.length - 1].id, 'sr15');
	assert.ok(DIFFICULTY.sr15);
	assert.ok(l.par[0] < l.par[1] && l.par[1] < l.par[2]);
	// only this level carries a kebab
	assert.deepEqual(SPEEDRUN.filter((x) => x.kebab).map((x) => x.id), ['sr15']);
	// the painted tower-block backdrop (assets/mayhem/backdrops/henja-1.webp, henja-2.webp)
	assert.equal(l.backdrop, 'henja');
	for (const n of [1, 2]) assert.ok(existsSync(new URL(`../src/lib/assets/mayhem/backdrops/henja-${n}.webp`, import.meta.url)), 'layer ' + n);
});

test('heat drains, a new move warms it, the same move again does not, never over the top', () => {
	const k = new KebabRun();
	assert.equal(k.heat, KEBAB.max);
	k.step(5);
	assert.equal(k.heat, KEBAB.max - 5 * KEBAB.drain);
	const a = k.move('dashslide');
	assert.equal(a, KEBAB.warm.dashslide);
	assert.equal(k.move('dashslide'), 0, 'spam');
	assert.ok(k.move('wall') > 0);
	assert.equal(k.move('dashslide'), 0, 'one of the last two');
	k.move('jump');
	k.move('air');
	assert.ok(k.move('dashslide') > 0, 'back again after two others');
	for (let i = 0; i < 50; i++) k.move(['air', 'wall', 'dash', 'landslide'][i % 4]);
	assert.equal(k.heat, KEBAB.max);
	k.step(1000);
	assert.equal(k.heat, 0);
});

test('verdict and tip: only a hot kebab tips, more when hotter, whole tens', () => {
	assert.equal(verdictOf(100), 'hot');
	assert.equal(verdictOf(KEBAB.hot), 'hot');
	assert.equal(verdictOf(KEBAB.hot - 1), 'warm');
	assert.equal(verdictOf(KEBAB.warmAt), 'warm');
	assert.equal(verdictOf(KEBAB.warmAt - 1), 'cold');
	assert.equal(tipOf(KEBAB.hot - 1), 0);
	assert.equal(tipOf(KEBAB.hot), KEBAB.tip);
	assert.equal(tipOf(100), KEBAB.tipMax);
	assert.ok(tipOf(90) > tipOf(75));
	for (let h = 0; h <= 100; h += 5) assert.equal(tipOf(h) % 10, 0);
	for (const v of ['hot', 'warm', 'cold']) for (const l of KEBAB_LINES[v]) assert.ok(l.length > 0 && l.length <= 60, l);
	assert.ok(KEBAB_LINES.hot.includes(lineOf(95, 3)));
	assert.ok(KEBAB_LINES.cold.includes(lineOf(5, -7)));
});

test('in the engine: the kebab cools while you stand still and warms when you move well', () => {
	const g = game();
	assert.ok(g.kebab, 'the level makes a kebab');
	assert.equal(new Mayhem('sr14', undefined, [...SPEED_BASE], 1).kebab, null, 'other levels have none');
	run(g, 60 * 3);
	const still = g.kebab.heat;
	assert.ok(still < KEBAB.max - 2 * KEBAB.drain, `cooled to ${still}`);
	// run right and jump / dash now and then: moves feed it back
	let gained = 0;
	const was = g.kebab.move.bind(g.kebab);
	g.kebab.move = (n) => {
		const a = was(n);
		gained += a;
		return a;
	};
	run(g, 60 * 2, (i) => ({ right: true, jump: i % 40 < 6, dash: i % 50 === 20 }));
	assert.ok(gained > 0, 'moves put heat back');
});

// Abscars Madness (2026-12-08): dash → slide cancel, the "Hitta sativan" flow meter, low HP, catching an enemy's thrown gun.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT, SATIVA } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { lowHp, LOW_HP, wantedLoops } from '../src/lib/mayhem/soundMap.ts';

const idle = { ...NO_INPUT };
const run = (g, secs, inp = idle) => {
	for (let i = 0; i < Math.round(secs * 60); i++) g.step(1 / 60, inp);
};
const empty = (skills = ['dash']) => {
	const g = new Mayhem('o1', STARTER, skills, 1);
	g.enemies = [];
	return g;
};
const put = (g, x, y = FLOOR) => Object.assign(g.player, { x, y, vx: 0, vy: 0, onGround: true });
const right = { ...idle, right: true, aimX: 3000, aimY: FLOOR - 60 };

test('dash → slide: a slide pressed during a ground dash keeps much more speed than a plain slide', () => {
	const a = empty();
	put(a, 200);
	run(a, 0.4, right);
	a.step(1 / 60, { ...right, slide: true });
	const plain = Math.abs(a.player.vx);
	assert.equal(a.player.stance, 'slide');

	const b = empty();
	put(b, 200);
	run(b, 0.4, right);
	b.step(1 / 60, { ...right, dash: true });
	assert.ok(b.player.dashT > 0, 'dashing');
	b.step(1 / 60, right);
	b.step(1 / 60, { ...right, slide: true });
	assert.equal(b.player.stance, 'slide');
	assert.equal(b.player.dashT, 0, 'the dash is cut');
	assert.ok(Math.abs(b.player.vx) > plain * 1.25, `dash-slide ${b.player.vx} vs plain ${plain}`);
});

test('Hitta sativan: the same move over and over never fills it; full + in the air = the drag and the bonus', () => {
	const g = empty();
	put(g, 200);
	for (let i = 0; i < 12; i++) {
		g.step(1 / 60, { ...idle, jump: true });
		run(g, 0.9);
	}
	assert.ok(g.sativa < 12, `spamming jumps: ${g.sativa}`);

	const h = empty();
	put(h, 200);
	h.sativa = SATIVA.max - 1;
	h.step(1 / 60, { ...right, dash: true }); // a ground dash: a new move, it fills up
	assert.ok(h.sativaReady, 'full, waiting for the air');
	run(h, 0.3, right);
	h.step(1 / 60, { ...right, jump: true });
	run(h, 0.05, right);
	assert.ok(h.sativaT > 0, 'the bonus runs');
	assert.ok(h.sativaToke > 0, 'the drag pose');
	const st = h.stamina;
	run(h, 0.6, { ...right, sprint: true });
	assert.ok(h.stamina >= st, 'no stamina cost in the bonus');
	run(h, SATIVA.t + 0.5, right);
	assert.equal(h.sativaT, 0);
	assert.equal(h.sativa, 0);
});

test('Hitta sativan: standing around drains it', () => {
	const g = empty();
	put(g, 200);
	g.sativa = 50;
	run(g, SATIVA.idleAfter + 2);
	assert.ok(g.sativa < 50, `${g.sativa}`);
});

test('low HP: 0 when fine, rises to 1 near death, and the heartbeat loop comes in', () => {
	const g = empty();
	assert.equal(lowHp(g), 0);
	assert.equal(wantedLoops(g)['lagt-hp-hjarta'], undefined);
	g.player.hp = g.player.maxHp * LOW_HP * 0.5;
	assert.ok(Math.abs(lowHp(g) - 0.5) < 0.01);
	assert.ok(wantedLoops(g)['lagt-hp-hjarta'].vol > 0.5);
	g.player.hp = 1;
	assert.ok(lowHp(g) > 0.95);
});

test('an enemy\'s empty gun flying at you: E catches it and sends it back, and it fills the meter', () => {
	const g = empty();
	put(g, 400);
	const gun = { ...g.player.held, ammo: 0 };
	g.bullets.push({ x: 480, y: FLOOR - 60, vx: -500, vy: 0, dmg: 22, mine: false, life: 1.5, pierce: 0, hit: [], kind: 'thrown', gun, spin: -16, from: 999, foe: true });
	assert.ok(g.catchable());
	const before = g.sativa;
	g.step(1 / 60, { ...idle, pick: true });
	assert.equal(g.bullets.filter((b) => b.foe && b.life > 0).length, 0, 'caught');
	assert.ok(g.bullets.some((b) => b.mine && b.kind === 'thrown'), 'thrown back');
	assert.ok(g.sativa > before + 15, `meter ${before} → ${g.sativa}`);
});

test('low HP: a squad mate calls over the radio once, and again only after healing up', () => {
	const g = empty();
	put(g, 200);
	g.player.hp = g.player.maxHp * 0.15;
	run(g, 0.1);
	const calls = () => g.popups.filter((p) => p.tone === 'alert').length;
	assert.equal(calls(), 1);
	run(g, 0.5);
	assert.equal(calls(), 1, 'only once');
});

test('a perfect dash → slide leaves a speed streak', () => {
	const g = empty();
	put(g, 200);
	run(g, 0.3, right);
	g.step(1 / 60, { ...right, dash: true });
	run(g, 0.1, right);
	g.step(1 / 60, { ...right, slide: true });
	assert.ok(g.player.streakT > 0 || g.parts.some((q) => q.kind === 'ghost'), 'afterimages');
});

test('the new events reach their recorded sounds (2026-12-08)', async () => {
	const { clipsFor, BLEED_CLIPS, CLIPS } = await import('../src/lib/mayhem/soundMap.ts');
	assert.deepEqual(clipsFor({ t: 'smooth' }), ['smooth-pling']);
	assert.deepEqual(clipsFor({ t: 'sativa', e: 'full' }), ['sativa-full']);
	assert.deepEqual(clipsFor({ t: 'sativa', e: 'end' }), ['sativa-slut']);
	assert.equal(clipsFor({ t: 'sativa', e: 'start' }), null);
	for (let i = 0; i < 4; i++) assert.deepEqual(clipsFor({ t: 'bleed', i }), [BLEED_CLIPS[i]]);
	for (const k of [...BLEED_CLIPS, 'hp-suck', 'fanga-vapen']) assert.ok(CLIPS[k], k);
});

// landing in a slide + the sativa run (2026-12-08, the user)
const plainSlide = () => {
	const a = empty();
	put(a, 200);
	run(a, 0.4, right);
	a.step(1 / 60, { ...right, slide: true });
	return Math.abs(a.player.vx);
};
const falling = (g, h = 200, vx = 520) => Object.assign(g.player, { x: 200, y: FLOOR - h, vx, vy: 0, onGround: false });
const untilGround = (g, inp = right) => {
	for (let i = 0; i < 120 && !g.player.onGround; i++) g.step(1 / 60, inp);
};

test('▼ just before landing with speed = land straight into a faster slide, no ground pound', () => {
	const plain = plainSlide();
	const g = empty();
	put(g, 200);
	falling(g, 60);
	g.step(1 / 60, { ...right, down: true });
	assert.ok(!g.player.slam, 'no ground pound');
	untilGround(g);
	g.step(1 / 60, right);
	assert.equal(g.player.stance, 'slide');
	assert.ok(Math.abs(g.player.vx) > plain * 1.1, `landed slide ${g.player.vx} vs plain ${plain}`);
});

test('the slide key in the air is remembered too; a slide right after landing gets the boost', () => {
	const plain = plainSlide();
	const g = empty();
	put(g, 200);
	falling(g, 60);
	g.step(1 / 60, { ...right, slide: true });
	untilGround(g);
	g.step(1 / 60, right);
	assert.equal(g.player.stance, 'slide');
	assert.ok(Math.abs(g.player.vx) > plain * 1.1);

	const h = empty();
	put(h, 200);
	falling(h, 200);
	untilGround(h);
	h.step(1 / 60, { ...right, slide: true });
	assert.equal(h.player.stance, 'slide');
	assert.ok(Math.abs(h.player.vx) > plain * 1.1, `slide on landing ${h.player.vx}`);
});

test('▼ in the air with no direction, or held high up, is still the ground pound', () => {
	const g = empty();
	put(g, 200);
	falling(g, 300, 0);
	g.step(1 / 60, { ...idle, down: true });
	assert.ok(g.player.slam, 'standing still: ground pound');

	const h = empty();
	put(h, 200);
	Object.assign(h.player, { y: FLOOR - 900, vx: 520, vy: -300, onGround: false });
	h.step(1 / 60, { ...right, down: true });
	assert.ok(!h.player.slam, 'first a slide wish');
	run(h, 0.4, { ...right, down: true });
	assert.ok(h.player.slam, 'held high up: ground pound after all');
});

test('the sativa high: holding a direction always runs, and you land straight into the run without a hop', () => {
	const g = empty();
	put(g, 200);
	g.sativaT = SATIVA.t;
	run(g, 0.2, right);
	assert.ok(g.player.sprint, 'running without the sprint key');
	falling(g, 120, 200);
	g.player.sprint = false;
	untilGround(g);
	g.step(1 / 60, right);
	assert.ok(g.player.sprint, 'running the moment you land');
	assert.ok(g.player.onGround && g.player.vy >= 0, 'no kick-off hop on landing');

	const n = empty();
	put(n, 200);
	run(n, 0.3, right);
	assert.ok(!n.player.sprint, 'no high = no automatic run');
});

// Abscars Madness: the five Madness minigames (madArcade.ts). Each is winnable by a decent bot, losable by doing
// nothing (or the wrong thing), never ends before its title card, and holds its result before `ended`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	ASPECT,
	BURGER_STRIKES,
	BURGER_TARGET,
	DUEL_ROUNDS,
	HACK_LENGTHS,
	HELI_TARGET,
	makeArc,
	READY,
	TRAY_Y,
	TRIP_X
} from '../src/lib/mayhem/madArcade.ts';

const NO = { left: false, right: false, up: false, down: false, fire: false, mx: 0.5, my: 0.5 };

function play(m, bot, max = 40) {
	let tick = 0;
	for (let i = 0; i < max * 60 && !m.ended; i++) m.step(1 / 60, { ...NO, ...bot(m, tick++) });
	return m;
}
const idle = () => ({});

const bots = {
	heli: (m) => {
		const live = m.soldiers.filter((s) => s.dead < 0).sort((a, b) => Math.hypot((a.x - m.cx) * ASPECT, a.y - m.cy) - Math.hypot((b.x - m.cx) * ASPECT, b.y - m.cy));
		if (!live.length) return {};
		const s = live[0];
		// lead a little, aim with the pointer
		return { mx: s.x + s.vx * 0.05, my: s.y + 0.003, fire: true };
	},
	burger: (m) => {
		const good = m.items.filter((f) => !f.burnt && f.y < TRAY_Y).sort((a, b) => b.y - a.y);
		const bad = m.items.filter((f) => f.burnt && f.y < TRAY_Y && f.y > 0.55);
		let target = good[0]?.x ?? 0.5;
		for (const b of bad) if (Math.abs(b.x - target) < 0.12) target = target + (target > b.x ? 0.14 : -0.14);
		return { left: m.tray > target + 0.02, right: m.tray < target - 0.02 };
	},
	duel: (m, tick) => ({ fire: m.phase === 'draw' && m.pt > 0.18 && tick % 2 === 0 }),
	trip: (m, tick) => {
		const next = m.cols.find((c) => c.x + 0.05 > TRIP_X);
		const gap = next ? next.gap : 0.5;
		return { up: m.vy > -0.05 && m.y > gap + 0.03 && tick % 2 === 0 };
	},
	hack: (m, tick) => {
		if (tick % 12 !== 0) return {};
		const a = m.code[m.at];
		return { left: a === 'L', right: a === 'R', up: a === 'U', down: a === 'D' };
	}
};

test('every minigame is won by a decent bot, over many seeds', () => {
	for (const kind of Object.keys(bots)) {
		let wins = 0;
		for (let seed = 1; seed <= 30; seed++) {
			const m = play(makeArc(kind, seed), bots[kind]);
			assert.ok(m.ended, `${kind} ${seed} ended`);
			if (m.won) wins++;
		}
		assert.ok(wins >= 27, `${kind}: bot won ${wins}/30`);
	}
});

test('doing nothing loses every minigame', () => {
	for (const kind of Object.keys(bots)) {
		for (let seed = 1; seed <= 10; seed++) {
			const m = play(makeArc(kind, seed), idle);
			assert.ok(m.ended && m.lost && !m.won, `${kind} ${seed}`);
		}
	}
});

test('nothing counts during the title card; the result holds before it ends', () => {
	for (const kind of Object.keys(bots)) {
		const m = makeArc(kind, 3);
		for (let i = 0; i < (READY - 0.1) * 60; i++) m.step(1 / 60, { ...NO, fire: i % 2 === 0, up: i % 3 === 0 });
		assert.ok(!m.over, `${kind}: over during the title card`);
	}
	const m = play(makeArc('duel', 5), bots.duel);
	assert.ok(m.won && m.hold >= 1.4);
});

test('game details: heli target, burnt burgers, early draw, wrong code', () => {
	const h = play(makeArc('heli', 2), bots.heli);
	assert.ok(h.kills >= HELI_TARGET);
	// a tray that only catches burnt ones loses after three
	const b = play(makeArc('burger', 4), (m) => {
		const bad = m.items.filter((f) => f.burnt && f.y < TRAY_Y).sort((a, c) => c.y - a.y)[0];
		return bad ? { left: m.tray > bad.x + 0.02, right: m.tray < bad.x - 0.02 } : {};
	});
	assert.ok(b.lost && b.strikes === BURGER_STRIKES && b.caught < BURGER_TARGET);
	const d = play(makeArc('duel', 6), (m, t) => ({ fire: m.playing && t % 20 === 0 }));
	assert.ok(d.lost && d.why === 'early');
	const ok = play(makeArc('duel', 6), bots.duel);
	assert.equal(ok.times.length, DUEL_ROUNDS);
	const k = play(makeArc('hack', 8), (m, t) => {
		if (t % 12 !== 0) return {};
		const a = m.code[m.at];
		// always the wrong one
		return { left: a !== 'L', right: a === 'L' };
	});
	assert.ok(k.lost && k.why === 'wrong');
	const w = play(makeArc('hack', 8), bots.hack);
	assert.ok(w.won && w.round === HACK_LENGTHS.length - 1);
});

// ---------- in the game: a full bar sets off a forced minigame, the bot plays it through the engine's input ----------
import { BURGER_CASH, FLOOR, GOD_T, HACK_T, HELI_NADES, MADNESS_MAX, Mayhem, NO_INPUT, SLOWMO_T, SPECIAL_DELAY, SPECIALS, VH, VW } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

function fullGame(kind) {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.player.x = 300;
	g.player.y = FLOOR;
	g.nextSpecial = kind;
	const all = g.enemies;
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const e = all[0];
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	// the others stand around the player (for the duel / hack rewards)
	const rest = all.slice(1, 6);
	rest.forEach((o, i) => Object.assign(o, { x: g.player.x + 160 + i * 70, y: FLOOR, home: g.player.x + 160 + i * 70, vx: 0, vy: 0, hp: o.maxHp, asleep: true, spot: 0, facing: 1 }));
	g.enemies = [e, ...rest];
	g.madness = MADNESS_MAX - 5;
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull);
	for (let i = 0; i < (SPECIAL_DELAY + 0.3) * 60 && !g.special; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.special?.kind, kind);
	return g;
}

function playIn(g, bot) {
	let tick = 0;
	const evs = [];
	for (let i = 0; i < 60 * 60 && g.special; i++) {
		const m = g.special.arc;
		const b = { ...NO, ...bot(m, tick++) };
		g.step(1 / 60, { ...NO_INPUT, left: b.left, right: b.right, jump: b.up, down: b.down, fire: b.fire, aimX: g.cam.x + b.mx * VW, aimY: g.cam.y + b.my * VH });
		evs.push(...g.events);
	}
	return evs;
}

test('the five arcade specials are in the full bar\'s pool', () => {
	for (const k of ['heli', 'burger', 'duel', 'trip', 'hack']) assert.ok(SPECIALS.includes(k), k);
});

test('each minigame runs inside the game and pays its reward; the world stands still meanwhile', () => {
	// heli: full health + grenades
	let g = fullGame('heli');
	g.player.hp = 20;
	const nades = g.grenades;
	const xs = g.enemies.map((e) => e.x);
	const evs = playIn(g, bots.heli);
	assert.ok(evs.some((e) => e.t === 'arc' && e.k === 'heli' && e.e === 'win'));
	assert.deepEqual(g.enemies.map((e) => e.x), xs, 'world frozen');
	assert.equal(g.madness, 0);
	assert.equal(g.player.hp, g.player.maxHp);
	assert.equal(g.grenades, nades + HELI_NADES);
	// burger: cash + god mode (nothing hurts)
	g = fullGame('burger');
	const cash = g.cash;
	playIn(g, bots.burger);
	assert.equal(g.cash, cash + BURGER_CASH);
	assert.ok(g.godT > GOD_T - 0.1 && g.player.safeT >= g.godT - 0.01);
	// duel: the three nearest drop dead, the rest are stunned
	g = fullGame('duel');
	const before = g.enemies.filter((e) => e.hp > 0).length;
	playIn(g, bots.duel);
	assert.equal(g.enemies.filter((e) => e.hp > 0).length, before - 3);
	assert.ok(g.enemies.filter((e) => e.hp > 0).every((e) => e.stun > 0));
	// trip: slow-mo + full holk
	g = fullGame('trip');
	playIn(g, bots.trip);
	assert.ok(g.slowmoT > SLOWMO_T - 0.1);
	assert.equal(g.holk, 100);
	// hack: nearby enemies fight for you and their bullets hit enemies, not you
	g = fullGame('hack');
	playIn(g, bots.hack);
	const allies = g.enemies.filter((e) => e.hp > 0 && e.hacked > 0);
	assert.ok(allies.length >= 1 && g.hackT > HACK_T - 0.1, `${allies.length} allies`);
	// a fresh enemy walks in; the allies shoot it
	const L = new Mayhem('w1', STARTER, [], 1);
	const foe = L.enemies[0];
	Object.assign(foe, { x: g.player.x + 450, y: FLOOR, home: g.player.x + 450, hp: foe.maxHp, asleep: false, vx: 0, vy: 0 });
	foe.uid = 9999;
	g.enemies.push(foe);
	const hp0 = g.player.hp;
	for (let i = 0; i < 8 * 60 && foe.hp > 0; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(foe.hp < foe.maxHp, 'the allies hurt the foe');
	assert.ok(g.bullets.every((b) => !(b.mine === false && allies.includes(g.enemies.find((e) => e.uid === b.from)))), 'ally bullets are yours');
	assert.ok(g.player.hp >= hp0 - 60, 'you are not their target');
});

test('a lost minigame pays nothing but still empties the bar', () => {
	for (const kind of ['heli', 'burger', 'duel', 'trip', 'hack']) {
		const g = fullGame(kind);
		const cash = g.cash;
		playIn(g, () => ({}));
		assert.equal(g.special, null);
		assert.equal(g.madness, 0, kind);
		assert.equal(g.cash, cash);
		assert.equal(g.godT + g.slowmoT + g.hackT, 0, kind);
	}
});

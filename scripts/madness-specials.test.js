// Abscars Madness (2026-11-29): the Madness specials from the user's picks: the Madness Slot,
// "Who Mekkar Fastest?" (madMinis.ts) and the squad airdrop (engine.ts). Bots play each one with the real rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FREE_MACHINES, FREE_SPIN_MAX, FREE_SPIN_MIN, freeSpinCash, FreeSpins, RollRace, SEAL_MID, SlotSpin, SPOTS } from '../src/lib/mayhem/madMinis.ts';
import { BOOST_T, FLOOR, MADNESS_COOLDOWN, MADNESS_MAX, Mayhem, NO_INPUT, SPECIAL_DELAY, SPECIALS, SQUAD_T, VH, VW } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const NONE = { left: false, right: false, up: false, down: false, fire: false, ax: 0.5, ay: 0.5 };
/** run a minigame with a bot that returns the input for each frame */
function play(g, bot, max = 60) {
	for (let f = 0; f < max * 60 && !g.ended; f++) g.step(1 / 60, { ...NONE, ...bot(g, f) });
	return g;
}

test('slot: pull, three stops, always a prize; three of a kind is big, a pair small; it ends by itself too', () => {
	let big = 0, pairs = 0, none = 0;
	for (let seed = 1; seed < 400; seed++) {
		const g = play(new SlotSpin(seed), (g, f) => ({ fire: f % 20 === 5 }));
		assert.ok(g.ended && g.prize, `seed ${seed}`);
		const s = [0, 1, 2].map((k) => g.showing(k));
		const n = Math.max(...s.map((x) => s.filter((y) => y === x).length));
		assert.equal(g.prize.big, n === 3);
		assert.equal(g.prize.sym !== null, n >= 2);
		if (n === 3) big++;
		else if (n === 2) pairs++;
		else none++;
	}
	assert.ok(big > 0 && big < 60, `three of a kind ${big}/399`);
	assert.ok(pairs > 80, `pairs ${pairs}`);
	assert.ok(none > 80, `nothing ${none}`);
	const lazy = play(new SlotSpin(9), () => ({}));
	assert.ok(lazy.ended && lazy.prize, 'auto pull + auto stop');
});

/** the roller: alternates ◀ ▶, fills the thinnest spot without spilling, presses the shown arrows, seals in the green */
function roller(g, f) {
	const st = g.stageName;
	if (st === 'grind') return { [f % 8 < 4 ? 'left' : 'right']: f % 4 === 0 };
	if (st === 'fill') {
		// the first spot that still needs filling (one at a time, left to right)
		let k = g.spots.findIndex((x) => x < 1);
		if (k < 0) k = SPOTS - 1;
		const at = Math.round(g.cursor);
		if (at !== k) return { left: g.cursor > k, right: g.cursor < k };
		return { fire: g.spots[k] < 1.05 };
	}
	if (st === 'roll') return f % 6 === 0 ? { [g.arrows[g.arrowAt]]: true } : {};
	return { fire: g.seal < SEAL_MID };
}

test('who mekkar fastest: a quick roller beats the buddy; doing nothing loses when the buddy finishes', () => {
	let wins = 0;
	for (let seed = 1; seed < 31; seed++) {
		const g = play(new RollRace(seed), roller);
		assert.ok(g.ended);
		if (g.won) {
			wins++;
			assert.ok(g.myTime < g.buddyTime);
		}
	}
	assert.ok(wins >= 27, `won ${wins}/30`);
	const idle = play(new RollRace(2), () => ({}));
	assert.ok(idle.ended && !idle.won && idle.buddyDone);
	// grinding needs alternating keys: the same key over and over does nothing past the first press
	const one = new RollRace(3);
	for (let f = 0; f < 120; f++) one.step(1 / 60, { ...NONE, left: f % 4 === 0 });
	assert.ok(one.grind < 0.1, `same key: ${one.grind}`);
});

/** a game with the bar full (one takedown) and `kind` next */
function fullGame(kind) {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.nextSpecial = kind;
	g.player.x = 300;
	g.player.y = FLOOR;
	g.madness = MADNESS_MAX - 5;
	const e = g.enemies[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull, 'bar full');
	return g;
}

test('the Drive-Thru is gone (removed 2026-11-29)', () => {
	assert.ok(!SPECIALS.includes('drive') && !SPECIALS.includes('burger'));
});

for (const kind of ['slot', 'roll'])
	test(`the Madness bar can set off ${kind}: full screen, played with the page's input, back in the level, bar rests`, () => {
		const g = fullGame(kind);
		for (let i = 0; i < (SPECIAL_DELAY + 2) * 60 && !g.special?.mini; i++) g.step(1 / 60, NO_INPUT);
		assert.ok(g.special?.mini && g.takeover, 'minigame on');
		const m = g.special.mini;
		const bot = kind === 'slot' ? (_, f) => ({ fire: f % 20 === 5 }) : roller;
		const cash0 = g.cash;
		for (let f = 0; f < 70 * 60 && g.special; f++) {
			// the free spins are played by the page (MadnessFreeSpins.svelte): it hands the engine the burgers won
			if (kind === 'slot' && f === 120) m.finish(340);
			const b = { ...NONE, ...bot(m, f) };
			g.step(1 / 60, { ...NO_INPUT, left: b.left, right: b.right, jump: b.up, down: b.down, fire: b.fire, aimX: g.cam.x + b.ax * VW, aimY: g.cam.y + b.ay * VH });
		}
		assert.equal(g.special, null);
		assert.equal(g.madness, 0);
		assert.ok(g.madnessCool > MADNESS_COOLDOWN - 1);
		if (kind === 'roll') assert.ok(m.won && g.boostT > BOOST_T - 0.5 && g.holk === 100);
		if (kind === 'slot') {
			assert.ok(FREE_MACHINES.includes(m.machine), 'the wheel picks a casino machine');
			assert.equal(g.cash - cash0, 340, 'burgers won = cash');
		}
	});

test('slot prizes land: cash, a full heal, the boost, a secret gun, Holk, grenades', () => {
	for (const [sym, check] of [
		['cash', (g, b) => g.cash > b.cash],
		['burger', (g) => g.player.hp >= 80],
		['skull', (g) => g.boostT > 0],
		['gun', (g, b) => g.pickups.filter((k) => k.gun).length > b.guns],
		['leaf', (g) => g.holk === 100],
		['bomb', (g, b) => g.grenades > b.nades]
	])
		for (const big of [true, false]) {
			const g = new Mayhem('o1', STARTER, [], 3);
			g.enemies = [];
			g.player.hp = 20;
			g.holk = 0;
			const b = { cash: g.cash, guns: g.pickups.filter((k) => k.gun).length, nades: g.grenades };
			g.slotPrize({ sym, big });
			if (sym === 'leaf' && !big) assert.ok(g.holk >= 50, 'small leaf');
			else assert.ok(check(g, b), `${sym} ${big ? 'big' : 'small'}`);
		}
});

test('squad airdrop: three of the squad parachute in, fight with you, kills count, gone after SQUAD_T', () => {
	const g = fullGame('squad');
	for (let i = 0; i < (SPECIAL_DELAY + 0.5) * 60 && !g.mates.length; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.mates.length, 3);
	assert.equal(g.special, null, 'the level keeps going');
	assert.equal(g.madness, 0);
	assert.ok(g.madnessCool > MADNESS_COOLDOWN - 1);
	assert.ok(g.mates.every((m) => m.y < FLOOR - 100), 'they start up in the air');
	// a target for them
	const foe = new Mayhem('w1', STARTER, [], 5).enemies[0];
	Object.assign(foe, { x: g.player.x + 260, y: FLOOR, hp: 200, maxHp: 200, asleep: true, react: 1e9, stun: 1e9 });
	g.enemies = [foe];
	g.player.safeT = 1e9;
	const kills0 = g.stats.kills;
	for (let i = 0; i < 8 * 60; i++) g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x - 300, aimY: FLOOR - 60 });
	assert.ok(g.mates.every((m) => Math.abs(m.y - FLOOR) < 2 || m.onGround), 'landed');
	assert.ok(foe.hp <= 0 && g.stats.kills > kills0, 'they shot it and the kill counts');
	for (let i = 0; i < (SQUAD_T + 2) * 60; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.mates.length, 0, 'gone');
});

test('Madness Slot free spins: every casino slot machine can come up, the cash is clamped (never dropped)', () => {
	const seen = new Set();
	for (let seed = 1; seed < 400; seed++) seen.add(new FreeSpins(seed).machine);
	assert.deepEqual([...seen].sort(), [...FREE_MACHINES].sort());
	assert.equal(freeSpinCash(0), FREE_SPIN_MIN);
	assert.equal(freeSpinCash(1234), 1234);
	assert.equal(freeSpinCash(1e12), FREE_SPIN_MAX);
	assert.equal(freeSpinCash(Number.NaN), FREE_SPIN_MIN);
});

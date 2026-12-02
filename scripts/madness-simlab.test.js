// Abscars Madness: the Simulation room's lab (simLab.ts). Settings are clamped to the panel's choices, presets survive
// junk one entry at a time, saving the same name updates it, Run Home gets its clock / dogs / traps from the settings,
// and the engine honours god mode, endless ammo, the start wave, the horde size and the Madness special on repeat.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT, SPECIALS, MADNESS_MAX } from '../src/lib/mayhem/engine.ts';
import { SIM_LEVEL } from '../src/lib/mayhem/levels.ts';
import { HOME_LEVEL } from '../src/lib/mayhem/homeRun.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { NO_CLOCK, addPreset, cleanPresets, cleanSettings, isPlain, labDefaults, labHomeLevel } from '../src/lib/mayhem/simLab.ts';

test('settings are clamped to the choices; missing fields come from the game', () => {
	const s = cleanSettings('zombies', { wave: 999, horde: -3, pace: 'x', special: 'nope', fill: 'turbo', god: 'yes', clock: 50 }, SPECIALS);
	assert.equal(s.wave, 30);
	assert.equal(s.horde, 0.5);
	assert.equal(s.pace, 1);
	assert.equal(s.special, 'random');
	assert.equal(s.fill, 'normal');
	assert.equal(s.god, false);
	assert.equal(s.clock, 45);
	assert.equal(cleanSettings('madness', null, SPECIALS).fill, 'instant');
	assert.equal(cleanSettings('zombies', { special: 'car' }, SPECIALS).special, 'car');
	assert.ok(isPlain('zombies', labDefaults('zombies')));
	assert.ok(!isPlain('zombies', { ...labDefaults('zombies'), wave: 5 }));
});

test('presets: junk entries skipped one by one, same name updates', () => {
	const list = cleanPresets({ list: [null, { id: 'a', game: 'home', name: '  Chill  run ', s: { clock: 0 } }, { id: 'b', name: '' }, { id: 'a', name: 'dupe' }, 7] }, SPECIALS);
	assert.equal(list.length, 1);
	assert.equal(list[0].name, 'Chill run');
	assert.equal(list[0].s.clock, 0);
	assert.deepEqual(cleanPresets('garbage', SPECIALS), []);
	const two = addPreset(list, 'home', 'chill RUN', { ...list[0].s, dogs: 'big' }, 'c');
	assert.equal(two.length, 1);
	assert.equal(two[0].s.dogs, 'big');
	assert.equal(addPreset(two, 'zombies', 'Chill run', labDefaults('zombies'), 'd').length, 2);
	assert.equal(addPreset(two, 'zombies', '   ', labDefaults('zombies'), 'e').length, 1);
});

test('Run Home built from the settings', () => {
	const base = HOME_LEVEL.home;
	const lv = labHomeLevel({ ...labDefaults('home'), clock: 0, dogs: 'off', traps: false });
	assert.equal(lv.home.limit, NO_CLOCK);
	assert.equal(lv.home.dogs.length, 0);
	assert.equal(lv.home.traps.length, 0);
	const big = labHomeLevel({ ...labDefaults('home'), dogs: 'big', clock: 120 });
	assert.ok(big.home.dogs.length === base.dogs.length && big.home.dogs.every((d) => d.big));
	assert.equal(big.home.limit, 120);
	assert.ok(base.dogs.some((d) => !d.big), 'the real level is untouched');
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1, null, lv);
	assert.equal(g.home.dogs.length, 0);
	for (let i = 0; i < 60 * 80; i++) g.step(1 / 60, { ...NO_INPUT, aimX: 0, aimY: 0 });
	assert.ok(!g.over, 'no clock: still running after 80 s');
});

test('the engine: start wave, horde, god mode, endless ammo, a Madness special on repeat', () => {
	const g = new Mayhem(SIM_LEVEL.id, STARTER, [], 3);
	g.brawlOn = false; // Munchies takes the gun: an unarmed touch would open a Brawl (the page plays that)
	g.lab = { ...labDefaults('madness'), wave: 10, horde: 2, ammo: true, special: 'munchies' };
	const inp = { ...NO_INPUT, aimX: g.player.x + 200, aimY: g.player.y - 60 };
	const ammo0 = g.player.held?.ammo;
	let specials = 0;
	for (let i = 0; i < 60 * 40; i++) {
		inp.fire = i % 2 === 0;
		g.step(1 / 60, inp);
		for (const e of g.events) if (e.t === 'special') {
			assert.equal(e.k, 'munchies');
			specials++;
		}
	}
	assert.ok(g.wave >= 10, 'starts at wave 10');
	assert.ok(g.totalEnemies >= Math.round(Math.min(40, 4 + 10 * 2) * 2), 'twice the horde');
	assert.ok(g.player.hp > 0 && g.deaths === 0, 'god mode: never dies');
	if (ammo0 !== undefined) assert.equal(g.player.held?.ammo ?? ammo0, ammo0);
	assert.ok(specials >= 2, `Munchies on repeat (${specials})`);
	assert.ok(g.madness <= MADNESS_MAX && FLOOR > 0);
});

test('fight practice: the dummy never attacks or blocks, combos count, health refills, no KO with refill', async () => {
	const { newFight, newPractice, dummyInput, fightStep, NO_FIN, withDiff } = await import('../src/lib/mayhem/fight.ts');
	const s = cleanSettings('fight', { dummy: 'crouch', foe: 'jugg', refill: 'x', rage: false }, SPECIALS);
	assert.equal(s.dummy, 'crouch');
	assert.equal(s.foe, 'jugg');
	assert.equal(s.refill, true);
	assert.equal(s.rage, false);
	assert.equal(cleanSettings('fight', { dummy: 'block', foe: 'boss' }, SPECIALS).dummy, 'stand');

	const st = newFight({}, withDiff('random'), 0);
	st.practice = newPractice({ dummy: 'stand', refill: true, rage: true });
	let blocks = 0;
	let maxCombo = 0;
	for (let i = 0; i < 60 * 30; i++) {
		const me = st.f[0];
		const d = Math.abs(st.f[1].x - me.x);
		const toward = st.f[1].x > me.x ? { right: true } : { left: true };
		// walk in and mash a light-punch string
		const you = d > 50 ? { ...NO_FIN, ...toward } : { ...NO_FIN, p: i % 8 === 0, h: i % 8 === 4 };
		const them = dummyInput(st);
		assert.ok(!them.p && !them.k && !them.h && !them.x && !them.left && !them.right, 'the dummy presses no buttons and never holds back');
		fightStep(st, you, them);
		for (const e of st.events) if (e.t === 'block') blocks++;
		maxCombo = Math.max(maxCombo, st.f[1].combo);
		assert.ok(st.f[1].state !== 'attack', 'the dummy never attacks');
	}
	assert.equal(blocks, 0, 'the dummy never blocks');
	assert.ok(st.stats.hits > 20, `hits land (${st.stats.hits})`);
	assert.equal(st.phase, 'fight', 'refill: never knocked out, no clock');
	assert.equal(st.f[0].hp, st.f[0].maxHp);
	assert.ok(st.practice.bestHits >= 2 && st.practice.bestDmg > 0, 'best combo kept');
	assert.ok(st.f[0].rage, 'rage always ready');
	// stop and let it settle: health back (the strings can end in a launch + knockdown now, so give it time to get up)
	for (let i = 0; i < 240; i++) fightStep(st, NO_FIN, dummyInput(st));
	assert.equal(st.f[1].hp, st.f[1].maxHp, 'health refilled after the combo');

	// refill off: the dummy can be knocked out
	const ko = newFight({}, withDiff('random'), 0);
	ko.practice = newPractice({ refill: false });
	for (let i = 0; i < 60 * 60 && ko.winner === null; i++) {
		const d = Math.abs(ko.f[1].x - ko.f[0].x);
		const toward = ko.f[1].x > ko.f[0].x ? { right: true } : { left: true };
		fightStep(ko, d > 50 ? { ...NO_FIN, ...toward } : { ...NO_FIN, p: i % 8 === 0, h: i % 8 === 4 }, dummyInput(ko));
	}
	assert.equal(ko.winner, 0, 'refill off: a K.O. is possible');
	// crouching dummy holds down; hopping dummy jumps now and then
	const cr = newFight();
	cr.phase = 'fight';
	cr.practice = newPractice({ dummy: 'crouch' });
	assert.ok(dummyInput(cr).down);
});

test('fight practice: a real opponent at each difficulty hits back, refill keeps both alive, off allows a K.O.', async () => {
	const { newFight, newPractice, dummyInput, fightStep, NO_FIN, withDiff, FightAi, practiceDiff, DUMMY_MODES } = await import('../src/lib/mayhem/fight.ts');
	assert.equal(cleanSettings('fight', { dummy: 'brutal' }, SPECIALS).dummy, 'brutal');
	for (const m of ['easy', 'normal', 'hard', 'brutal']) assert.ok(DUMMY_MODES.includes(m) && practiceDiff(m) === m);
	assert.equal(practiceDiff('stand'), null);
	let rng = 7;
	const r = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);
	for (const diff of ['easy', 'brutal']) {
		const st = newFight({}, withDiff('random', diff), 0);
		st.practice = newPractice({ dummy: diff, refill: true, rage: false });
		const ai = new FightAi(withDiff('random', diff), r);
		const out = dummyInput(st);
		assert.ok(!out.p && !out.k && !out.left && !out.right && !out.down, 'the dummy keys stay idle; the AI plays');
		let hurt = false;
		for (let i = 0; i < 60 * 40; i++) {
			fightStep(st, NO_FIN, ai.input(st));
			if (st.f[0].hp < st.f[0].maxHp) hurt = true;
			assert.ok(st.f[0].hp >= 1, 'refill on: you can not be knocked out');
		}
		assert.ok(hurt, `${diff}: the opponent hits back`);
		assert.notEqual(st.phase, 'over');
	}
	// refill off: the opponent can knock you out
	const ko = newFight({}, withDiff('random', 'brutal'), 0);
	ko.practice = newPractice({ dummy: 'brutal', refill: false, rage: false });
	const ai = new FightAi(withDiff('random', 'brutal'), r);
	for (let i = 0; i < 60 * 120 && ko.winner == null; i++) fightStep(ko, NO_FIN, ai.input(ko));
	assert.equal(ko.winner, 1, 'refill off: the opponent can win');
});

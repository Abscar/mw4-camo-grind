// Madness Brawl (fight.ts): the fighting-game duel that starts when you walk unarmed into an enemy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FightAi, INTRO_F, MOVES, TAUNT_F, TAUNT_MAX, SWAG_F, NO_FIN, ROUND_SECS, FPS, SKILL, fightStep, newFight, withDiff, fightAgainst } from '../src/lib/mayhem/fight.ts';
import { rng } from '../src/lib/mayhem/engine.ts';

const idle = { ...NO_FIN };
function skipIntro(st) {
	for (let i = 0; i < INTRO_F + 1; i++) fightStep(st, idle, idle);
	assert.equal(st.phase, 'fight');
}
function run(st, you, them, n) {
	const ev = [];
	for (let i = 0; i < n; i++) {
		fightStep(st, typeof you === 'function' ? you(i) : you, typeof them === 'function' ? them(i) : them);
		ev.push(...st.events);
	}
	return ev;
}
/** presses one button for a frame then lets go */
const tap = (keys) => (i) => (i === 0 ? { ...NO_FIN, ...keys } : idle);
function close(st, gap = 40) {
	st.f[0].x = 300;
	st.f[1].x = 300 + gap;
}

test('a jab lands on a standing enemy and hurts', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	const ev = run(st, tap({ p: true }), idle, 30);
	assert.ok(ev.some((e) => e.t === 'hit' && e.by === 0));
	assert.equal(st.f[1].hp, 100 - MOVES.jab.dmg);
});

test('P P P chains into a 3-hit combo with scaling', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	const presses = new Set([0, 10, 24]);
	const ev = run(st, (i) => (presses.has(i) ? { ...NO_FIN, p: true } : idle), idle, 60);
	const hits = ev.filter((e) => e.t === 'hit' && e.by === 0);
	assert.equal(hits.length, 3, 'three hits');
	assert.equal(Math.max(...hits.map((h) => h.combo)), 3);
	assert.ok(st.callouts.some((c) => c.text === '3 HITS') || st.stats.best === 3);
	assert.ok(st.f[1].hp < 100 - MOVES.jab.dmg - MOVES.jab2.dmg);
});

test('holding back blocks a mid, crouching ducks a high, a low beats a standing guard', () => {
	// mid kick vs standing guard (the enemy faces left, so back = right)
	let st = newFight();
	skipIntro(st);
	close(st);
	let ev = run(st, tap({ k: true }), { ...NO_FIN, right: true }, 30);
	assert.ok(ev.some((e) => e.t === 'block'), 'kick blocked');
	assert.equal(st.f[1].hp, 100);
	// high jab vs crouch: whiff
	st = newFight();
	skipIntro(st);
	close(st);
	ev = run(st, (i) => (i === 4 ? { ...NO_FIN, p: true } : idle), { ...NO_FIN, down: true }, 30);
	assert.equal(st.f[1].hp, 100, 'ducked');
	// sweep vs standing guard: hits and knocks down
	st = newFight();
	skipIntro(st);
	close(st);
	ev = run(st, (i) => (i < 6 ? { ...NO_FIN, down: true, x: i === 1 } : idle), { ...NO_FIN, right: true }, 30);
	assert.ok(st.f[1].hp < 100, 'sweep hits through a standing guard');
	assert.ok(['air', 'down'].includes(st.f[1].state));
	// sweep vs low guard: blocked
	st = newFight();
	skipIntro(st);
	close(st);
	ev = run(st, (i) => (i < 6 ? { ...NO_FIN, down: true, x: i === 1 } : idle), { ...NO_FIN, right: true, down: true }, 30);
	assert.equal(st.f[1].hp, 100, 'low guard blocks it');
});

test('a throw beats blocking, is ducked by crouching', () => {
	let st = newFight();
	skipIntro(st);
	close(st, 30);
	run(st, tap({ p: true, k: true }), { ...NO_FIN, right: true }, 50);
	assert.equal(st.f[1].hp, 100 - MOVES.throw.dmg);
	st = newFight();
	skipIntro(st);
	close(st, 30);
	run(st, tap({ p: true, k: true }), { ...NO_FIN, down: true }, 50);
	assert.equal(st.f[1].hp, 100);
});

test('the uppercut launches and you can juggle', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	run(st, (i) => (i < 3 ? { ...NO_FIN, down: true, h: i === 1 } : idle), idle, 18);
	assert.equal(st.f[1].state, 'air');
	// jab them in the air
	const ev = run(st, (i) => (i % 8 === 0 ? { ...NO_FIN, p: true } : idle), idle, 40);
	assert.ok(ev.filter((e) => e.t === 'hit' && e.by === 0).length >= 1, 'juggle hit');
});

test('rage only once under 30 %', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	const ev0 = run(st, tap({ h: true, x: true }), idle, 40);
	assert.ok(!ev0.some((e) => e.t === 'rage'), 'no rage at full health');
	const st2 = newFight();
	skipIntro(st2);
	close(st2);
	st2.f[0].hp = 25;
	st2.f[0].rage = true;
	const ev = run(st2, tap({ h: true, x: true }), idle, 40);
	assert.ok(ev.some((e) => e.t === 'rage'));
	assert.ok(st2.f[1].hp <= 100 - 30);
	assert.equal(st2.f[0].rage, false);
});

test('a KO ends the round, the clock ends it too', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	st.f[1].hp = 3;
	run(st, tap({ p: true }), idle, 400);
	assert.equal(st.winner, 0);
	assert.equal(st.phase, 'over');
	const t = newFight();
	skipIntro(t);
	t.f[0].hp = 50;
	run(t, idle, idle, ROUND_SECS * FPS + 400);
	assert.equal(t.timeUp, true);
	assert.equal(t.winner, 1);
});

test('the AI fights back: every fight ends, the tough enemies beat a button masher sometimes', () => {
	for (const kind of Object.keys(SKILL)) {
		let wins = 0;
		let theirHits = 0;
		for (let seed = 1; seed <= 6; seed++) {
			const r = rng(seed * 97);
			const st = newFight({}, SKILL[kind]);
			const ai = new FightAi(SKILL[kind], r);
			const mash = rng(seed);
			let n = 0;
			while (st.phase !== 'over' && n++ < 8000) {
				const m = mash();
				const you = { ...NO_FIN, right: m < 0.3, left: m > 0.9, p: m > 0.55 && m < 0.7, k: m > 0.7 && m < 0.8, h: m > 0.8 && m < 0.84, down: m > 0.84 && m < 0.9 };
				fightStep(st, you, ai.input(st));
				theirHits += st.events.filter((e) => e.t === 'hit' && e.by === 1).length;
			}
			assert.equal(st.phase, 'over', `${kind} fight ends`);
			assert.ok(Number.isFinite(st.f[0].x) && Number.isFinite(st.f[1].x));
			if (st.winner === 0) wins++;
		}
		assert.ok(theirHits > 6, `${kind} lands hits`);
		if (kind === 'sweat' || kind === 'jugg') assert.ok(wins < 6, `${kind}: the masher doesn't always win (${wins}/6)`);
	}
});

test('an attack has to finish: holding back mid-move does not block, the hit lands (and counters in start-up)', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	// you throw a haymaker (slow), then hold back right away; the enemy jabs you during your start-up
	const ev = run(st, (i) => (i === 0 ? { ...NO_FIN, h: true } : { ...NO_FIN, left: true }), (i) => (i === 3 ? { ...NO_FIN, p: true } : idle), 30);
	assert.ok(ev.some((e) => e.t === 'hit' && e.by === 1 && e.counter), 'counter hit, not blocked');
	assert.ok(!ev.some((e) => e.t === 'block' && e.by === 1));
	// a whiffed sweep: recovery can't be cancelled into a block either
	const t = newFight();
	skipIntro(t);
	t.f[0].x = 200;
	t.f[1].x = 380;
	run(t, (i) => (i < 3 ? { ...NO_FIN, down: true, x: i === 1 } : { ...NO_FIN, left: true }), idle, 10);
	assert.equal(t.f[0].state, 'attack', 'still in the sweep');
	assert.equal(t.f[0].guard, false);
});

test('in a level: empty-handed + walking into an enemy starts a brawl; winning KOs them, losing downs you', async () => {
	const { Mayhem, FLOOR: FL, NO_INPUT } = await import('../src/lib/mayhem/engine.ts');
	const { STARTER } = await import('../src/lib/mayhem/guns.ts');
	const setup = () => {
		const g = new Mayhem('o1', STARTER, [], 3);
		const e = g.enemies[0];
		g.enemies = [e];
		g.pickups = [];
		g.player.x = 300;
		g.player.y = FL;
		Object.assign(e, { x: 380, y: FL, home: 380, vx: 0, vy: 0, asleep: true, facing: 1, onGround: true, entering: false });
		return { g, e };
	};
	// with a gun: no brawl
	let { g, e } = setup();
	for (let i = 0; i < 40; i++) g.step(1 / 60, { ...NO_INPUT, right: true, aimX: 900, aimY: FL - 60 });
	assert.equal(g.brawl, null, 'armed = no brawl');
	({ g, e } = setup());
	g.player.held = null;
	let started = false;
	for (let i = 0; i < 60 && !g.brawl; i++) {
		g.step(1 / 60, { ...NO_INPUT, right: true, aimX: 900, aimY: FL - 60 });
		started ||= g.events.some((x) => x.t === 'brawl');
	}
	assert.equal(g.brawl, e);
	assert.ok(started);
	const x = e.x;
	g.step(1 / 60, { ...NO_INPUT, right: true, aimX: 900, aimY: FL - 60 });
	assert.equal(e.x, x, 'the level holds still during the brawl');
	const kills = g.stats.kills;
	g.endBrawl(true);
	assert.equal(g.brawl, null);
	assert.ok(e.hp <= 0 && g.stats.kills === kills + 1, 'KO counts as a kill');
	// losing
	({ g, e } = setup());
	g.player.held = null;
	for (let i = 0; i < 60 && !g.brawl; i++) g.step(1 / 60, { ...NO_INPUT, right: true, aimX: 900, aimY: FL - 60 });
	g.endBrawl(false);
	assert.ok(g.player.hp <= 0, 'you go down');
});

test('four buttons like the genre: light / heavy punch, light / heavy kick, and their crouching versions', () => {
	const first = (keys) => {
		const st = newFight();
		skipIntro(st);
		close(st, 200);
		run(st, tap(keys), idle, 6);
		return st.f[0].move;
	};
	assert.equal(first({ p: true }), 'jab');
	assert.equal(first({ h: true }), 'heavy');
	assert.equal(first({ k: true }), 'kick');
	assert.equal(first({ x: true }), 'spin');
	const low = (b) => {
		const st = newFight();
		skipIntro(st);
		close(st, 200);
		run(st, (i) => (i < 6 ? { ...NO_FIN, down: true, [b]: i === 1 } : idle), idle, 6);
		return st.f[0].move;
	};
	assert.deepEqual(['p', 'h', 'k', 'x'].map(low), ['lowjab', 'upper', 'lowkick', 'sweep']);
	// lights are faster than heavies, heavies hurt more
	assert.ok(MOVES.jab.start < MOVES.heavy.start && MOVES.kick.start < MOVES.spin.start);
	assert.ok(MOVES.heavy.dmg > MOVES.jab.dmg * 2 && MOVES.spin.dmg > MOVES.kick.dmg);
	// heavy kick knocks down; light kick into heavy kick is a string
	const st = newFight();
	skipIntro(st);
	close(st, 46);
	run(st, tap({ x: true }), idle, 24);
	assert.ok(['air', 'down'].includes(st.f[1].state), 'spinning heel kick knocks down');
	const t = newFight();
	skipIntro(t);
	close(t);
	const ev = run(t, (i) => (i === 0 ? { ...NO_FIN, k: true } : i === 8 ? { ...NO_FIN, x: true } : idle), idle, 60);
	assert.equal(ev.filter((e) => e.t === 'hit' && e.by === 0).length, 2, 'LK HK = 2 hits');
});

test('a punch pressed as a throw grabs you breaks it', () => {
	const st = newFight();
	skipIntro(st);
	close(st, 30);
	const ev = run(st, tap({ p: true, k: true }), (i) => (i === 6 ? { ...NO_FIN, p: true } : idle), 40);
	assert.equal(st.f[1].hp, 100, 'no damage');
	assert.ok(st.callouts.some((c) => c.text === 'THROW BREAK!') || ev.some((e) => e.t === 'block'));
});

test('difficulty and round time settings', () => {
	const e = withDiff('random', 'easy'), b = withDiff('random', 'brutal'), n = withDiff('random', 'normal');
	assert.deepEqual({ ...n }, { ...SKILL.random, react: SKILL.random.react, dmg: 1, hp: 100 });
	assert.ok(e.react > n.react && b.react < n.react && e.block < n.block && b.block > n.block && e.dmg < b.dmg);
	// easy is beatable by a masher far more often than brutal
	const wins = (diff) => {
		let w = 0;
		for (let seed = 1; seed <= 12; seed++) {
			const { state: st, skill } = fightAgainst('sweat', diff);
			const ai = new FightAi(skill, rng(seed * 31));
			const mash = rng(seed);
			for (let n = 0; st.phase !== 'over' && n < 9000; n++) {
				const m = mash();
				fightStep(st, { ...NO_FIN, right: m < 0.3, p: m > 0.55 && m < 0.68, k: m > 0.7 && m < 0.8, h: m > 0.8 && m < 0.84, x: m > 0.84 && m < 0.87 }, ai.input(st));
			}
			if (st.winner === 0) w++;
		}
		return w;
	};
	assert.ok(wins('easy') > wins('brutal'), 'easier on easy');
	// no clock: never times out
	const nc = newFight({}, {}, 0);
	skipIntro(nc);
	run(nc, idle, idle, ROUND_SECS * FPS * 2);
	assert.equal(nc.phase, 'fight');
	assert.equal(fightAgainst('random', 'normal', 30).state.timer, 30 * FPS);
});

test('a low kick on someone just knocked down is a ground hit that keeps the combo (once per knockdown)', () => {
	const st = newFight();
	skipIntro(st);
	close(st);
	const lowK = (i) => (i < 6 ? { ...NO_FIN, down: true, k: i === 0 } : idle);
	// sweep them off their feet
	run(st, (i) => (i < 6 ? { ...NO_FIN, down: true, x: i === 0 } : idle), idle, 6);
	let n = 0;
	while (st.f[1].state !== 'down' && n++ < 200) fightStep(st, idle, idle);
	assert.equal(st.f[1].state, 'down');
	assert.equal(st.f[1].combo, 1);
	const hp = st.f[1].hp;
	// straight after the sweep's recovery, from where the sweep left you (no stepping in)
	n = 0;
	while (st.f[0].state !== 'idle' && n++ < 60) fightStep(st, idle, idle);
	assert.equal(st.f[1].state, 'down');
	const ev = run(st, lowK, idle, 14);
	assert.ok(ev.some((e) => e.t === 'hit' && e.by === 0), 'the ground hit lands');
	assert.ok(st.f[1].hp < hp);
	assert.equal(st.f[1].combo, 2, 'still the same combo');
	assert.ok(st.callouts.some((c) => c.text === 'GROUND HIT!'));
	// they land and lie down again: a second ground hit on the same knockdown whiffs
	n = 0;
	while (st.f[1].state !== 'down' && n++ < 200) fightStep(st, idle, idle);
	st.f[0].x = st.f[1].x - 40;
	const hp2 = st.f[1].hp;
	run(st, lowK, idle, 14);
	assert.equal(st.f[1].hp, hp2, 'only one ground hit per knockdown');
	// a mid on the floor never connects
	const st2 = newFight();
	skipIntro(st2);
	close(st2);
	run(st2, (i) => (i < 6 ? { ...NO_FIN, down: true, x: i === 0 } : idle), idle, 6);
	n = 0;
	while (st2.f[1].state !== 'down' && n++ < 200) fightStep(st2, idle, idle);
	st2.f[0].x = st2.f[1].x - 40;
	const hp3 = st2.f[1].hp;
	run(st2, tap({ k: true }), idle, 14);
	assert.equal(st2.f[1].hp, hp3);
});

test('the taunt (T): a tap is a quick drag, holding stretches it, a hit on you is a counter, finishing buffs the next hit', () => {
	// a tap: back to neutral after TAUNT_F frames, with the bonus and a callout
	const st = newFight();
	skipIntro(st);
	close(st, 200);
	run(st, tap({ t: true }), idle, 1);
	assert.equal(st.f[0].state, 'taunt');
	let n = 1;
	const ev = [];
	while (st.f[0].state === 'taunt' && n < 200) {
		fightStep(st, idle, idle);
		ev.push(...st.events);
		n++;
	}
	assert.ok(Math.abs(n - TAUNT_F) <= 1, 'a tap lasts about TAUNT_F frames, got ' + n);
	assert.ok(ev.some((e) => e.t === 'taunt' && e.by === 0));
	assert.ok(st.f[0].swag > 0);
	assert.ok(st.callouts.some((c) => c.text === 'UNBOTHERED'));
	// held T: longer, but never past TAUNT_MAX
	const st2 = newFight();
	skipIntro(st2);
	close(st2, 200);
	n = 0;
	run(st2, { ...NO_FIN, t: true }, idle, 1);
	while (st2.f[0].state === 'taunt' && n < 300) {
		fightStep(st2, { ...NO_FIN, t: true }, idle);
		n++;
	}
	assert.ok(n > TAUNT_F + 10 && n <= TAUNT_MAX + 1, 'held = longer drag, capped; got ' + n);
	// can't attack mid-taunt
	const st3 = newFight();
	skipIntro(st3);
	close(st3);
	run(st3, tap({ t: true }), idle, 1);
	run(st3, tap({ p: true }), idle, 5);
	assert.equal(st3.f[0].state, 'taunt', 'a press does nothing while taunting');
	// a jab on someone taunting = COUNTER and more damage than a plain jab
	const plain = newFight();
	skipIntro(plain);
	close(plain);
	run(plain, idle, tap({ p: true }), 20);
	const plainDmg = 100 - plain.f[0].hp;
	const st4 = newFight();
	skipIntro(st4);
	close(st4);
	run(st4, tap({ t: true }), idle, 1);
	run(st4, idle, tap({ p: true }), 20);
	assert.ok(100 - st4.f[0].hp > plainDmg, 'counter damage');
	assert.ok(st4.callouts.some((c) => c.text === 'COUNTER!'));
	assert.ok(!st4.f[0].swag, 'hit out of it: no bonus');
	// the bonus: the next jab does +20 % (rounded), then it's gone
	const st5 = newFight();
	skipIntro(st5);
	close(st5);
	st5.f[0].swag = SWAG_F;
	run(st5, tap({ p: true }), idle, 20);
	assert.ok(100 - st5.f[1].hp > plainDmg, 'buffed jab');
	assert.equal(st5.f[0].swag, 0);
});

// ---------------------------------------------------------------- styles, specials, long combos, the finisher (2026-12-02)

test('every style: its buttons start real moves, its strings and specials exist, no string loops forever', async () => {
	const { STYLES, STYLE_IDS, CHORDS } = await import('../src/lib/mayhem/fightStyles.ts');
	const { nextOf } = await import('../src/lib/mayhem/fight.ts');
	assert.deepEqual([...STYLE_IDS], ['street', 'boxer', 'kicker', 'bruiser'], 'style ids are stored: never rename');
	for (const id of STYLE_IDS) {
		const s = STYLES[id];
		for (const b of ['p', 'h', 'k', 'x']) assert.ok(MOVES[s.neutral[b]] && MOVES[s.low[b]], `${id} ${b}`);
		for (const c of CHORDS) assert.ok(MOVES[s.chords[c]]?.special, `${id} ${c} is a special`);
		assert.ok(MOVES[s.finisher.move]?.fin && s.finisher.keys.length >= 3, `${id} finisher`);
		for (const [from, nx] of Object.entries(s.next)) {
			assert.ok(MOVES[from], `${id}: ${from}`);
			for (const to of Object.values(nx)) assert.ok(MOVES[to], `${id}: ${from} -> ${to}`);
		}
		// follow every string from every button: it must end (no endless stun lock)
		const f = { style: id };
		const depth = (m, seen) => {
			assert.ok(!seen.includes(m), `${id}: string loops at ${m}`);
			return 1 + Math.max(0, ...Object.values(nextOf(f, m)).map((n) => depth(n, [...seen, m])));
		};
		const longest = Math.max(...['p', 'h', 'k', 'x'].map((b) => depth(s.neutral[b], [])));
		assert.ok(longest >= 4 && longest <= 7, `${id}: longest string ${longest}`);
	}
	let thens = 0;
	for (const [id, m] of Object.entries(MOVES)) {
		if (m.then) {
			thens++;
			assert.ok(MOVES[m.then], `${id}.then`);
		}
	}
	assert.ok(thens >= 6);
});

test('every combo in every style lands in full on a standing dummy', async () => {
	const { STYLES, STYLE_IDS } = await import('../src/lib/mayhem/fightStyles.ts');
	const { ComboRunner } = await import('../src/lib/mayhem/fight.ts');
	for (const id of STYLE_IDS) {
		assert.ok(STYLES[id].combos.length >= 5, id);
		for (const row of STYLES[id].combos) {
			const st = newFight({ style: id }, { hp: 9999 }, 0);
			skipIntro(st);
			close(st, 38);
			const runner = new ComboRunner(row.k);
			let best = 0;
			for (let n = 0; n < 600 && !(runner.done && st.f[0].state === 'idle' && st.f[1].combo === 0); n++) {
				fightStep(st, runner.input(st.f[0]), idle);
				best = Math.max(best, st.f[1].combo);
			}
			const groups = row.k.split(' ').length;
			assert.ok(best >= groups, `${id} "${row.k}": ${best} hits in one combo, wanted ${groups}`);
			assert.ok(row.t && row.n && row.t.length <= 40);
		}
	}
});

test('two buttons at once = the style special; both heavies is Holk Rage only when it is ready', async () => {
	const { STYLES, STYLE_IDS } = await import('../src/lib/mayhem/fightStyles.ts');
	for (const id of STYLE_IDS) {
		for (const [c, keys] of [['ph', { p: true, h: true }], ['kx', { k: true, x: true }], ['hx', { h: true, x: true }]]) {
			const st = newFight({ style: id }, { hp: 500 });
			skipIntro(st);
			close(st, 36);
			const ev = run(st, tap(keys), idle, 3);
			assert.equal(st.f[0].move, STYLES[id].chords[c], `${id} ${c}`);
			assert.ok(ev.some((e) => e.t === 'special' && e.by === 0));
			ev.push(...run(st, idle, idle, 140));
			assert.ok(st.f[1].hp < 500, `${id} ${c} hurts`);
			assert.equal(st.f[0].state, 'idle', `${id} ${c} ends`);
		}
		const st = newFight({ style: id });
		skipIntro(st);
		close(st);
		st.f[0].rage = true;
		const ev = run(st, tap({ h: true, x: true }), idle, 3);
		assert.equal(st.f[0].move, 'rage');
		assert.ok(ev.some((e) => e.t === 'rage'));
	}
	// a multi-hit special lands every hit
	const st = newFight({ style: 'boxer' }, { hp: 500 });
	skipIntro(st);
	close(st, 36);
	const ev = run(st, tap({ p: true, h: true }), idle, 120);
	assert.equal(ev.filter((e) => e.t === 'hit' && e.by === 0).length, 5, 'Machine Gun = 5 hits');
	// whiffed: it stops after the first swing
	const far = newFight({ style: 'boxer' });
	skipIntro(far);
	close(far, 300);
	run(far, tap({ p: true, h: true }), idle, 12);
	assert.equal(far.f[0].move, 'bx_mg1');
	run(far, idle, idle, 40);
	assert.equal(far.f[0].state, 'idle');
});

test('the finisher: the key combination right after the knockout blow = one last big blow', async () => {
	const { STYLES, STYLE_IDS } = await import('../src/lib/mayhem/fightStyles.ts');
	const { groupKeys, FIN_WINDOW } = await import('../src/lib/mayhem/fight.ts');
	for (const id of STYLE_IDS) {
		const st = newFight({ style: id });
		skipIntro(st);
		close(st);
		st.f[1].hp = 3;
		let n = 0;
		while (st.phase !== 'ko' && n++ < 200) fightStep(st, n === 1 ? { ...NO_FIN, k: true } : idle, idle);
		assert.equal(st.phase, 'ko');
		assert.ok(st.fin && st.fin.by === null);
		const keys = STYLES[id].finisher.keys;
		const ev = [];
		// one key every 8 frames, each held for 3
		for (let i = 0; i < 60; i++) {
			const k = Math.floor((i - 4) / 8);
			fightStep(st, i >= 4 && k < keys.length && (i - 4) % 8 < 3 ? groupKeys(st.f[0], [keys[k]]) : idle, idle);
			ev.push(...st.events);
		}
		assert.ok(ev.some((e) => e.t === 'finisher' && e.by === 0), `${id}: finisher starts`);
		assert.equal(st.finisher, 0);
		ev.push(...run(st, idle, idle, 900));
		assert.ok(ev.some((e) => e.t === 'finhit' && e.by === 0), `${id}: the blow lands`);
		assert.equal(st.phase, 'over');
		assert.equal(st.winner, 0);
		assert.equal(st.f[1].state, 'ko');
	}
	// wrong keys or too late: a plain knockout
	const st = newFight();
	skipIntro(st);
	close(st);
	st.f[1].hp = 3;
	let n = 0;
	while (st.phase !== 'ko' && n++ < 200) fightStep(st, n === 1 ? { ...NO_FIN, p: true } : idle, idle);
	run(st, (i) => (i % 6 === 0 ? { ...NO_FIN, p: true } : idle), idle, 40);
	assert.equal(st.fin.by, null);
	run(st, idle, idle, FIN_WINDOW);
	const late = STYLES.street.finisher.keys;
	run(st, (i) => (i % 8 < 3 && i / 8 < late.length ? groupKeys(st.f[0], [late[Math.floor(i / 8)]]) : idle), idle, 40);
	assert.equal(st.finisher, null, 'too late');
	run(st, idle, idle, 400);
	assert.equal(st.phase, 'over');
	// the clock running out opens no finisher
	const t = newFight();
	skipIntro(t);
	t.f[0].hp = 50;
	run(t, idle, idle, ROUND_SECS * FPS + 5);
	assert.equal(t.fin, null);
});

test('styles in the ring: every enemy kind has one, every style against every style ends', async () => {
	const { STYLES, STYLE_IDS, opStyle, pickStyle } = await import('../src/lib/mayhem/fightStyles.ts');
	for (const k of Object.keys(SKILL)) assert.ok(STYLES[SKILL[k].style], k);
	assert.equal(opStyle('abscar'), 'street');
	assert.equal(opStyle('nobody'), 'street');
	assert.equal(pickStyle('auto', 'lars'), 'bruiser');
	assert.equal(pickStyle('kicker', 'lars'), 'kicker');
	assert.equal(pickStyle(undefined, 'aw'), 'boxer');
	assert.equal(pickStyle('nonsense', 'aw'), 'boxer');
	let fins = 0, specials = 0, long = 0;
	for (const a of STYLE_IDS) {
		for (const b of STYLE_IDS) {
			for (let seed = 1; seed <= 3; seed++) {
				// two AIs: the left one is mirrored through a swapped view of the state
				const skill = { ...SKILL.sweat, style: b };
				const st = newFight({ style: a }, skill);
				const right = new FightAi(skill, rng(seed * 13));
				const mash = rng(seed * 7);
				let n = 0;
				while (st.phase !== 'over' && n++ < 9000) {
					const m = mash();
					fightStep(st, { ...NO_FIN, right: m < 0.3, p: m > 0.5 && m < 0.62, h: m > 0.62 && m < 0.7, k: m > 0.7 && m < 0.8, x: m > 0.8 && m < 0.86, down: m > 0.9 }, right.input(st));
					for (const e of st.events) {
						if (e.t === 'special' && e.by === 1) specials++;
						if (e.t === 'hit' && e.by === 1 && e.combo >= 4) long++;
					}
				}
				assert.equal(st.phase, 'over', `${a} v ${b} ends`);
				assert.ok(Number.isFinite(st.f[0].x) && Number.isFinite(st.f[1].x));
				if (st.finisher === 1) fins++;
			}
		}
	}
	assert.ok(specials > 10, `the enemy uses specials (${specials})`);
	assert.ok(long > 3, `the enemy lands long combos (${long})`);
	assert.ok(fins > 0, `the enemy finishes you sometimes (${fins})`);
});

test('bigger = slower but stronger (Idébank): size scales speed down and damage up, within bounds', async () => {
	const { SIZE_MIN, SIZE_MAX, clampSize, sizeMods, sizeOfGrow } = await import('../src/lib/mayhem/fight.ts');
	assert.deepEqual(sizeMods(1), { speed: 1, dmg: 1, reach: 1 });
	const big = sizeMods(SIZE_MAX), small = sizeMods(SIZE_MIN);
	assert.ok(big.speed < 1 && big.dmg > 1 && big.reach > 1, 'big: slower, harder, a little longer arms');
	assert.ok(small.speed > 1 && small.dmg < 1 && small.reach === 1, 'small: quicker, softer (same reach)');
	// moderate: never past these
	for (const m of [big, small]) {
		assert.ok(m.speed >= 0.75 && m.speed <= 1.15, `speed ${m.speed}`);
		assert.ok(m.dmg >= 0.8 && m.dmg <= 1.3, `dmg ${m.dmg}`);
		assert.ok(m.reach >= 0.9 && m.reach <= 1.15, `reach ${m.reach}`);
	}
	assert.equal(clampSize(9), SIZE_MAX);
	assert.equal(clampSize(0), SIZE_MIN);
	assert.equal(clampSize(NaN), 1);
	assert.equal(clampSize(undefined), 1);
	// the gym's strength makes you bigger in the ring
	assert.equal(sizeOfGrow(0), 1);
	assert.ok(sizeOfGrow(0.5) > 1 && sizeOfGrow(1) > sizeOfGrow(0.5) && sizeOfGrow(1) <= SIZE_MAX);
	// in a fight: a big fighter walks a shorter way in the same time and his jab does more
	const walk = (size) => {
		const st = newFight({ size }, {}, 0);
		skipIntro(st);
		st.f[0].x = 200;
		st.f[1].x = 700;
		run(st, { ...NO_FIN, right: true }, idle, 40);
		return st.f[0].x - 200;
	};
	assert.ok(walk(1.25) < walk(1) - 10 && walk(1) < walk(0.85) - 5, `walk ${walk(1.25)} / ${walk(1)} / ${walk(0.85)}`);
	const jab = (size) => {
		const st = newFight({ size }, { hp: 9999 }, 0);
		skipIntro(st);
		close(st);
		run(st, tap({ h: true }), idle, 40);
		return 9999 - st.f[1].hp;
	};
	assert.ok(jab(1.25) > jab(1) && jab(1) > jab(0.85), `heavy ${jab(1.25)} / ${jab(1)} / ${jab(0.85)}`);
	// the enemy kinds: the juggernaut is the big one, his fight stays as tough as before (≈ 1.3 damage, ≈ 0.72 speed)
	const jg = newFight({}, SKILL.jugg).f[1];
	assert.ok(jg.size > 1.15);
	assert.ok(Math.abs(jg.dmgMult / newFight({}, { style: 'bruiser' }).f[1].dmgMult - 1.3) < 0.03, `jugg dmg ${jg.dmgMult}`);
});

test('every combo in every style still lands in full at the smallest and the biggest size', async () => {
	const { STYLES, STYLE_IDS } = await import('../src/lib/mayhem/fightStyles.ts');
	const { ComboRunner, SIZE_MIN, SIZE_MAX } = await import('../src/lib/mayhem/fight.ts');
	for (const size of [SIZE_MIN, SIZE_MAX])
		for (const id of STYLE_IDS)
			for (const row of STYLES[id].combos) {
				// against a dummy of the other size too (a big one into a small one and the other way round)
				const st = newFight({ style: id, size }, { hp: 9999, size: size === SIZE_MIN ? SIZE_MAX : SIZE_MIN }, 0);
				skipIntro(st);
				close(st, 38);
				const runner = new ComboRunner(row.k);
				let best = 0;
				for (let n = 0; n < 600 && !(runner.done && st.f[0].state === 'idle' && st.f[1].combo === 0); n++) {
					fightStep(st, runner.input(st.f[0]), idle);
					best = Math.max(best, st.f[1].combo);
				}
				const groups = row.k.split(' ').length;
				assert.ok(best >= groups, `size ${size} ${id} "${row.k}": ${best} hits, wanted ${groups}`);
			}
});

test('perfect block: back pressed just before the blow = PERFECT BLOCK (half the stun); held long before or pressed late is a normal block / a hit', async () => {
	const { PERFECT_BLOCK_F } = await import('../src/lib/mayhem/fight.ts');
	// played properly: you (left, back = left) defend against the enemy's front kick
	const defend = (pressAt) => {
		const st = newFight({ style: 'street' }, { hp: 9999, style: 'street' }, 0);
		skipIntro(st);
		st.f[0].x = 300;
		st.f[1].x = 340;
		const ev = [];
		let stun = 0;
		for (let i = 0; i < 40; i++) {
			fightStep(st, { ...NO_FIN, left: pressAt !== null && i >= pressAt }, i === 0 ? { ...NO_FIN, k: true } : idle);
			ev.push(...st.events);
			if (st.f[0].state === 'block') stun = Math.max(stun, st.f[0].stun);
		}
		return { ev, stun, hp: st.f[0].hp, blocked: ev.some((e) => e.t === 'block' && e.by === 1), perfect: ev.some((e) => e.t === 'perfect' && e.kind === 'block' && e.by === 0) };
	};
	// find the frame the kick lands on (no defence)
	const open = newFight({}, { style: 'street' }, 0);
	skipIntro(open);
	open.f[0].x = 300;
	open.f[1].x = 340;
	let land = -1;
	for (let i = 0; i < 40 && land < 0; i++) {
		fightStep(open, idle, i === 0 ? { ...NO_FIN, k: true } : idle);
		if (open.events.some((e) => e.t === 'hit')) land = i;
	}
	assert.ok(land > 4, `the kick lands on step ${land}`);
	const perfect = defend(land - 2);
	assert.ok(perfect.blocked && perfect.perfect, 'pressed 2 frames before: perfect');
	const edge = defend(land - PERFECT_BLOCK_F);
	assert.ok(edge.perfect, `pressed ${PERFECT_BLOCK_F} frames before: still perfect`);
	const early = defend(land - PERFECT_BLOCK_F - 4);
	assert.ok(early.blocked && !early.perfect, 'held from well before: a normal block');
	const turtle = defend(0);
	assert.ok(turtle.blocked && !turtle.perfect, 'holding back all along never gets it');
	assert.ok(perfect.stun < turtle.stun, `perfect = less block stun (${perfect.stun} vs ${turtle.stun})`);
	const late = defend(land + 1);
	assert.ok(!late.blocked && late.hp < 100, 'pressed after it landed: you get hit');
	assert.equal(perfect.hp, 100);
});

test('perfect link: the next button pressed right as the hit lands = PERFECT!; buffered early or mashed it is a normal string', () => {
	// P P (jab → jab2): find when the jab connects, then press P at that moment vs during its start-up
	const play = (pressAt) => {
		const st = newFight({ style: 'street' }, { hp: 9999 }, 0);
		skipIntro(st);
		close(st);
		const ev = [];
		for (let i = 0; i < 50; i++) {
			fightStep(st, i === 0 || i === pressAt ? { ...NO_FIN, p: true } : idle, idle);
			ev.push(...st.events);
		}
		return { hits: ev.filter((e) => e.t === 'hit' && e.by === 0).length, perfect: ev.filter((e) => e.t === 'perfect' && e.kind === 'link' && e.by === 0).length };
	};
	const st = newFight({ style: 'street' }, { hp: 9999 }, 0);
	skipIntro(st);
	close(st);
	let land = -1;
	for (let i = 0; i < 30 && land < 0; i++) {
		fightStep(st, i === 0 ? { ...NO_FIN, p: true } : idle, idle);
		if (st.events.some((e) => e.t === 'hit')) land = i;
	}
	const just = play(land + 1);
	assert.equal(just.hits, 2, 'the string still lands');
	assert.equal(just.perfect, 1, 'pressed as the jab lands: PERFECT');
	// (pressed in the jab's start-up, once the attack has begun: the chord wait is over)
	const early = play(land - 2);
	assert.equal(early.hits, 2, 'buffered early still chains');
	assert.equal(early.perfect, 0, 'buffered in the start-up: no PERFECT');
	// mashing: an early press already queued the follow-up, so a second one on the hit frame does not count
	const st2 = newFight({ style: 'street' }, { hp: 9999 }, 0);
	skipIntro(st2);
	close(st2);
	const ev2 = [];
	for (let i = 0; i < 50; i++) {
		fightStep(st2, i === 0 || i === land - 2 || i === land + 1 ? { ...NO_FIN, p: true } : idle, idle);
		ev2.push(...st2.events);
	}
	assert.equal(ev2.filter((e) => e.t === 'perfect').length, 0, 'mashing gets no PERFECT');
});

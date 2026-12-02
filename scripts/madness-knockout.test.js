// Madness Knockout (mayhem/knockout.ts): the platform fighter's rules, played by the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_H, KMOVES, KNOCK_DEFAULTS, KnockBot, MATCH_MAX_F, NO_KIN, PAID_WINS_A_DAY, SHIELD_MAX, STAGES, cleanKnock, cleanKnockSettings, knockStep, launchSpeed, newKnockout, recordKnock, standings, winPay } from '../src/lib/mayhem/knockout.ts';

const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const none = () => ({ ...NO_KIN });
/** a match past the countdown, everyone standing still */
function ready(o = {}) {
	const st = newKnockout(o);
	while (st.phase === 'intro') knockStep(st, []);
	return st;
}
function run(st, n, ins = () => []) {
	for (let k = 0; k < n; k++) knockStep(st, ins(k));
}

test('stages: thin platforms sit over the main one, starts are on it, the blast zone is outside everything', () => {
	const ids = new Set();
	for (const s of STAGES) {
		assert.ok(!ids.has(s.id));
		ids.add(s.id);
		assert.ok(s.starts.length >= 4);
		for (const x of s.starts) assert.ok(x > s.main.x0 && x < s.main.x1);
		for (const p of s.plats) {
			assert.ok(p.y < 0 && p.x0 >= s.main.x0 && p.x1 <= s.main.x1 && p.x1 > p.x0);
			assert.ok(p.y > s.blast.t + 150);
		}
		assert.ok(s.blast.l < s.main.x0 - 200 && s.blast.r > s.main.x1 + 200 && s.blast.b > s.main.depth);
	}
});

test('every move has sane frames and a hit box', () => {
	for (const [id, m] of Object.entries(KMOVES)) {
		assert.ok(m.start > 0 && m.active > 0 && m.recover > 0, id);
		assert.ok(m.box[2] > 0 && m.box[3] > 0, id);
		if (!m.grab) assert.ok(m.dmg > 0 && m.base > 0, id);
	}
});

test('the higher the percent, the further you fly', () => {
	const m = KMOVES.fsmash;
	assert.ok(launchSpeed(m.base, m.grow, 120) > launchSpeed(m.base, m.grow, 0) * 2);
	const fly = (percent) => {
		const st = ready({ fighters: 2 });
		const [a, b] = st.f;
		a.x = 0;
		b.x = 34;
		a.facing = 1;
		b.percent = percent;
		knockStep(st, [{ ...NO_KIN, b: true }]);
		let far = b.x;
		for (let k = 0; k < 240; k++) {
			knockStep(st, []);
			if (b.state === 'dead') return 9999;
			far = Math.max(far, b.x);
		}
		return far;
	};
	const low = fly(0);
	const mid = fly(60);
	assert.ok(mid > low + 80, `${low} → ${mid}`);
	assert.equal(fly(200), 9999, 'a smash at 200 % is a knockout');
	assert.ok(low < 300, 'a smash at 0 % keeps you on the stage');
});

test('a hit adds percent; out past the edge costs a life and you come back at 0 %', () => {
	const st = ready({ fighters: 2, stocks: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 30;
	a.facing = 1;
	knockStep(st, [{ ...NO_KIN, a: true }]);
	run(st, 12);
	assert.ok(b.percent > 0);
	b.x = st.stage.blast.r + 5;
	b.grounded = false;
	knockStep(st, []);
	assert.equal(b.stocks, 1);
	assert.equal(b.state, 'dead');
	assert.equal(a.kos, 1, 'the last one to hit them gets the knockout');
	run(st, 80);
	assert.equal(b.state, 'halo');
	assert.equal(b.percent, 0);
	run(st, 200);
	assert.notEqual(b.state, 'halo', 'the halo lets go by itself');
});

test('the last life: out, placed, and the match ends with a winner', () => {
	const st = ready({ fighters: 3, stocks: 1 });
	st.f[2].x = st.stage.blast.l - 5;
	st.f[2].grounded = false;
	knockStep(st, []);
	assert.equal(st.f[2].place, 3);
	st.f[1].y = st.stage.blast.b + 5;
	st.f[1].grounded = false;
	knockStep(st, []);
	assert.equal(st.f[1].place, 2);
	run(st, 200);
	assert.equal(st.phase, 'over');
	assert.equal(st.winner, 0);
	assert.deepEqual(standings(st).map((f) => f.i), [0, 1, 2]);
});

test('jump, double jump, no third; thin platforms: land on top, down drops through', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	const p = st.stage.plats[0];
	a.x = (p.x0 + p.x1) / 2;
	let top = 0;
	run(st, 70, (k) => [{ ...NO_KIN, up: k < 12 }]);
	assert.equal(a.grounded, true);
	assert.equal(a.y, p.y, 'landed on the thin platform');
	knockStep(st, [{ ...NO_KIN, down: true }]);
	run(st, 40);
	assert.equal(a.y, 0, 'dropped through to the main platform');
	// many presses in the air: only two jumps
	a.x = 0;
	let jumps = 0;
	for (let k = 0; k < 160; k++) {
		knockStep(st, [{ ...NO_KIN, up: k % 14 < 5 }]);
		jumps += st.events.filter((e) => e.t === 'jump' && e.who === 0).length;
		top = Math.min(top, a.y);
		if (a.grounded && k > 30) break;
	}
	assert.ok(jumps >= 2);
	assert.ok(top > -330, `no third jump (top ${top})`);
});

test('falling past the corner grabs the ledge; toward the stage climbs up', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	a.x = st.stage.main.x0 - 16;
	a.y = -10;
	a.grounded = false;
	a.state = 'air';
	run(st, 40);
	assert.equal(a.state, 'ledge');
	assert.equal(a.y, BODY_H - 2);
	run(st, 10);
	run(st, 30, () => [{ ...NO_KIN, right: true }]);
	assert.equal(a.grounded, true);
	assert.equal(a.y, 0);
	assert.ok(a.x > st.stage.main.x0);
});

test('the shield stops hits, shrinks, and breaks; a grab goes through it', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 32;
	a.facing = 1;
	b.facing = -1;
	knockStep(st, [none(), { ...NO_KIN, g: true }]);
	assert.equal(b.state, 'shield');
	knockStep(st, [{ ...NO_KIN, a: true, right: true }, { ...NO_KIN, g: true }]);
	run(st, 14, () => [none(), { ...NO_KIN, g: true }]);
	assert.equal(b.percent, 0);
	assert.ok(b.shield < SHIELD_MAX - 5);
	let broke = false;
	for (let k = 0; k < 500 && !broke; k++) {
		knockStep(st, [none(), { ...NO_KIN, g: true }]);
		broke = b.state === 'stun';
	}
	assert.ok(broke, 'held too long: it breaks');
	const st2 = ready({ fighters: 2 });
	st2.f[0].x = 0;
	st2.f[1].x = 26;
	st2.f[0].facing = 1;
	knockStep(st2, [none(), { ...NO_KIN, g: true }]);
	knockStep(st2, [{ ...NO_KIN, g: true, a: true }, { ...NO_KIN, g: true }]);
	run(st2, 10, () => [none(), { ...NO_KIN, g: true }]);
	assert.equal(st2.f[1].state, 'held');
	run(st2, 60);
	assert.ok(st2.f[1].percent > 0, 'thrown');
});

test('the rising special gets you back from below the stage', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	a.x = st.stage.main.x0 - 20;
	a.y = 150;
	a.grounded = false;
	a.state = 'air';
	a.jumps = 0;
	a.facing = 1;
	knockStep(st, [{ ...NO_KIN, up: true, s: true }]);
	let ok = false;
	for (let k = 0; k < 120; k++) {
		knockStep(st, [{ ...NO_KIN, right: true }]);
		if (a.state === 'ledge' || a.grounded) ok = true;
	}
	assert.ok(ok);
});

test('one press = one attack (a buffered press is not played twice)', () => {
	const st = ready({ fighters: 2 });
	st.f[1].x = 250;
	let whiffs = 0;
	knockStep(st, [{ ...NO_KIN, a: true }]);
	for (let k = 0; k < 60; k++) {
		knockStep(st, []);
		whiffs += st.events.filter((e) => e.t === 'whiff').length;
	}
	assert.equal(whiffs, 1);
});

for (const diff of ['easy', 'normal', 'hard']) {
	test(`four ${diff} bots play whole matches: someone wins by knockouts, nobody gets stuck`, () => {
		for (const seed of [1, 7, 42]) {
			const st = newKnockout({ fighters: 4, stocks: 3 });
			const r = rng(seed * 977 + diff.length);
			const bots = st.f.map(() => new KnockBot(diff, r));
			const kinds = new Set();
			let n = 0;
			while (st.phase !== 'over' && n++ < MATCH_MAX_F + 600) {
				knockStep(st, st.f.map((f) => bots[f.i].input(st, f.i)));
				for (const e of st.events) kinds.add(e.t);
				for (const f of st.f) assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
			}
			assert.equal(st.phase, 'over');
			assert.ok(st.winner >= 0, 'a winner');
			assert.ok(n < MATCH_MAX_F, `the match ended by knockouts, not the clock (seed ${seed}: ${n} steps)`);
			assert.deepEqual(standings(st).map((f) => f.place), [1, 2, 3, 4]);
			for (const k of ['hit', 'ko', 'jump', 'land', 'respawn']) assert.ok(kinds.has(k), `${k} happened (seed ${seed})`);
		}
	});
}

test('better bots win more: hard beats easy over a few matches', () => {
	let hard = 0;
	for (let seed = 1; seed <= 8; seed++) {
		const st = newKnockout({ fighters: 2, stocks: 2 });
		const r = rng(seed * 31);
		const bots = [new KnockBot('hard', r), new KnockBot('easy', r)];
		if (seed % 2) bots.reverse();
		let n = 0;
		while (st.phase !== 'over' && n++ < MATCH_MAX_F + 600) knockStep(st, st.f.map((f) => bots[f.i].input(st, f.i)));
		if (st.winner === (seed % 2 ? 1 : 0)) hard++;
	}
	assert.ok(hard >= 6, `hard won ${hard}/8`);
});

test('settings and the save are cleaned by clamping, unknown fields kept', () => {
	assert.deepEqual(cleanKnockSettings(null), KNOCK_DEFAULTS);
	const s = cleanKnockSettings({ fighters: 99, stocks: -3, diff: 'nope', later: 1 });
	assert.equal(s.fighters, 4);
	assert.equal(s.stocks, 1);
	assert.equal(s.diff, 'normal');
	assert.deepEqual(s.more, { later: 1 });
	const k = cleanKnock({ played: 1e12, won: 'x', future: [1] });
	assert.equal(k.played, 1_000_000);
	assert.equal(k.won, 0);
	assert.deepEqual(k.future, [1]);
});

test('a win pays, more for a harder match, and only the first few a day', () => {
	assert.ok(winPay({ fighters: 4, stocks: 3, diff: 'hard' }) > winPay({ fighters: 2, stocks: 3, diff: 'easy' }));
	let save = cleanKnock(null);
	let total = 0;
	for (let k = 0; k < PAID_WINS_A_DAY + 3; k++) {
		const r = recordKnock(save, KNOCK_DEFAULTS, 1, 2, '2026-12-02');
		save = r.state;
		total += r.pay;
	}
	assert.equal(total, winPay(KNOCK_DEFAULTS) * PAID_WINS_A_DAY);
	assert.equal(save.won, PAID_WINS_A_DAY + 3);
	assert.equal(recordKnock(save, KNOCK_DEFAULTS, 2, 0, '2026-12-02').pay, 0, 'second place pays nothing');
	assert.ok(recordKnock(save, KNOCK_DEFAULTS, 1, 0, '2026-12-03').pay > 0, 'a new day pays again');
});

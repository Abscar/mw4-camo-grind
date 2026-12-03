// Madness Knockout (mayhem/knockout.ts): the platform fighter's rules, played by the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BURST, BURST_F, BODY_H, KILL_SPEED, PARRY_LAG, hitLag, KMOVES, KNOCK_DEFAULTS, KnockBot, MATCH_MAX_F, NO_KIN, PAID_WINS_A_DAY, SHIELD_MAX, STAGES, cleanKnock, cleanKnockSettings, knockStep, launchSpeed, newKnockout, recordKnock, standings, winPay } from '../src/lib/mayhem/knockout.ts';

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

// ---------- the 2026-12-02 polish: timing and the genre's mechanics ----------

test('a tap of jump is a short hop, a held jump is a full one', () => {
	const top = (hold) => {
		const st = ready({ fighters: 2 });
		const a = st.f[0];
		a.x = 0;
		let y = 0;
		for (let k = 0; k < 80; k++) {
			knockStep(st, [{ ...NO_KIN, up: k < hold }]);
			y = Math.min(y, a.y);
		}
		assert.equal(a.grounded, true);
		return -y;
	};
	const tap = top(2);
	const mid = top(6);
	const full = top(30);
	assert.ok(full > 100 && full < 125, `full ${full}`);
	assert.ok(tap < full * 0.6, `tap ${tap}`);
	assert.ok(mid < full && mid >= tap, `a quick release is lower (${mid})`);
});

test('less float: a full jump is over in under 40 steps, and fast fall is faster still', () => {
	const air = (ff) => {
		const st = ready({ fighters: 2 });
		const a = st.f[0];
		a.x = 0;
		let n = 0;
		let left = false;
		for (let k = 0; k < 90; k++) {
			knockStep(st, [{ ...NO_KIN, up: k < 20, down: ff && a.vy > 0 && k % 2 === 0 }]);
			if (!a.grounded) {
				left = true;
				n++;
			} else if (left) break;
		}
		return n;
	};
	const normal = air(false);
	assert.ok(normal < 40, String(normal));
	assert.ok(air(true) < normal - 3);
});

test('a perfect shield (raised just before the hit) costs nothing and freezes the attacker', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 32;
	a.facing = 1;
	knockStep(st, [{ ...NO_KIN, a: true, right: true }]);
	const m = KMOVES.ftilt;
	// raise the shield two steps before the kick lands
	let parry = false;
	for (let k = 0; k < m.start + 3; k++) {
		knockStep(st, [none(), { ...NO_KIN, g: k >= m.start - 3 }]);
		if (st.events.some((e) => e.t === 'parry')) parry = true;
	}
	assert.ok(parry);
	assert.ok(b.shield > SHIELD_MAX - 1.5, 'the hit took nothing off the shield');
	assert.equal(b.percent, 0);
	assert.ok(a.lag >= PARRY_LAG - 4, 'the attacker is frozen');
});

test('a hit on a held shield locks you in it for a moment (no instant counter)', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 34;
	a.facing = 1;
	run(st, 10, () => [none(), { ...NO_KIN, g: true }]);
	knockStep(st, [{ ...NO_KIN, b: true }, { ...NO_KIN, g: true }]);
	let hit = false;
	for (let k = 0; k < 30 && !hit; k++) {
		knockStep(st, [none(), { ...NO_KIN, g: true }]);
		hit = st.events.some((e) => e.t === 'shield');
	}
	assert.ok(hit);
	assert.ok(b.sstun >= 6, String(b.sstun));
	// letting go at once does not drop the shield yet
	run(st, 3);
	assert.equal(b.state, 'shield');
	run(st, 20);
	assert.notEqual(b.state, 'shield');
});

test('attack, attack, attack = a three-punch string that ends with a launcher', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 30;
	a.facing = 1;
	const moves = [];
	for (let k = 0; k < 60; k++) {
		knockStep(st, [{ ...NO_KIN, a: k < 18 && k % 6 === 0 }]);
		if (a.move && moves.at(-1) !== a.move) moves.push(a.move);
	}
	assert.deepEqual(moves, ['jab', 'jab2', 'jab3']);
	assert.ok(b.percent >= 9, String(b.percent));
});

test('attack while running is the sliding running attack; from a standstill it is the side kick', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	a.x = -200;
	st.f[1].x = 250;
	run(st, 16, () => [{ ...NO_KIN, right: true }]);
	assert.ok(a.vx > 4, 'running');
	knockStep(st, [{ ...NO_KIN, right: true, a: true }]);
	assert.equal(a.move, 'dash');
	const x = a.x;
	run(st, 14);
	assert.ok(a.x > x + 30, 'it slides forward');
	const st2 = ready({ fighters: 2 });
	st2.f[1].x = 250;
	knockStep(st2, [{ ...NO_KIN, right: true, a: true }]);
	assert.equal(st2.f[0].move, 'ftilt');
});

test('running starts with a burst and settles', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	a.x = -250;
	st.f[1].x = 280;
	run(st, 3, () => [{ ...NO_KIN, right: true }]);
	const burst = a.vx;
	run(st, 30, () => [{ ...NO_KIN, right: true }]);
	assert.ok(burst > a.vx + 0.5, `${burst} then ${a.vx}`);
	run(st, 12);
	assert.equal(a.vx, 0, 'stops quickly');
});

test('the direction you hold when a big hit lands bends the launch', () => {
	const fly = (held) => {
		const st = ready({ fighters: 2 });
		const [a, b] = st.f;
		a.x = 0;
		b.x = 34;
		a.facing = 1;
		b.percent = 80;
		knockStep(st, [{ ...NO_KIN, b: true }, none()]);
		let v = null;
		for (let k = 0; k < 40 && v === null; k++) {
			// the direction goes in just before the hit lands (too late to jump or duck out of it)
			knockStep(st, [none(), k >= KMOVES.fsmash.start - 3 ? held : none()]);
			if (st.events.some((e) => e.t === 'hit')) v = Math.atan2(-b.vy, b.vx);
		}
		return (v * 180) / Math.PI;
	};
	const flat = fly(none());
	const up = fly({ ...NO_KIN, up: true });
	const down = fly({ ...NO_KIN, down: true });
	assert.ok(up > flat + 5 && up < flat + 11, `${flat} → ${up}`);
	assert.ok(down < flat - 5, `${flat} → ${down}`);
});

test('shield just before the floor after a launch = land on your feet; without it you are knocked flat', () => {
	const land = (tech) => {
		const st = ready({ fighters: 2 });
		const b = st.f[1];
		b.x = 0;
		b.y = -60;
		b.vx = 3;
		b.vy = 4;
		b.grounded = false;
		b.state = 'hurt';
		b.stunT = 60;
		let teched = false;
		for (let k = 0; k < 30 && !b.grounded; k++) {
			knockStep(st, [none(), { ...NO_KIN, g: tech && k === 3 }]);
			if (st.events.some((e) => e.t === 'tech')) teched = true;
		}
		return { teched, lie: b.lie };
	};
	assert.deepEqual(land(true), { teched: true, lie: false });
	assert.deepEqual(land(false), { teched: false, lie: true });
});

test('a jab keeps them on the floor; a finishing blow is flagged and freezes longer', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = 0;
	b.x = 30;
	a.facing = 1;
	knockStep(st, [{ ...NO_KIN, a: true }]);
	run(st, 4);
	assert.ok(b.percent > 0);
	assert.equal(b.grounded, true);
	assert.ok(hitLag(15) > hitLag(3) + 4);
	const st2 = ready({ fighters: 2 });
	st2.f[0].x = 0;
	st2.f[1].x = 34;
	st2.f[0].facing = 1;
	st2.f[1].percent = 160;
	knockStep(st2, [{ ...NO_KIN, b: true }]);
	let kill = false;
	for (let k = 0; k < 30; k++) {
		knockStep(st2, []);
		const h = st2.events.find((e) => e.t === 'hit');
		if (h) {
			kill = !!h.kill;
			assert.ok(h.speed >= KILL_SPEED);
		}
	}
	assert.ok(kill);
});

// ---------- 2026-12-02: movement moves (dash, the last-bit uppercut, the dive kick) ----------

test('a dash: the button or two taps of a direction; a burst along the ground you can attack out of', () => {
	for (const how of ['button', 'taps']) {
		const st = ready({ fighters: 2 });
		const a = st.f[0];
		a.x = -200;
		st.f[1].x = 280;
		const x = a.x;
		if (how === 'button') knockStep(st, [{ ...NO_KIN, right: true, d: true }]);
		else {
			knockStep(st, [{ ...NO_KIN, right: true }]);
			knockStep(st, []);
			knockStep(st, []);
			knockStep(st, [{ ...NO_KIN, right: true }]);
		}
		assert.equal(a.state, 'burst', how);
		run(st, BURST_F - 1, () => [{ ...NO_KIN, right: true }]);
		assert.ok(a.x > x + BURST * (BURST_F - 2), `${how}: ${a.x - x}`);
		run(st, 3, () => [{ ...NO_KIN, right: true }]);
		assert.equal(a.state, 'run', 'it runs on');
	}
	const st = ready({ fighters: 2 });
	st.f[0].x = -200;
	st.f[1].x = 280;
	knockStep(st, [{ ...NO_KIN, right: true, d: true }]);
	run(st, 3);
	knockStep(st, [{ ...NO_KIN, a: true }]);
	assert.equal(st.f[0].move, 'dash', 'attack out of a dash = the running attack');
	// one slow tap, then another much later, is not a dash
	const st2 = ready({ fighters: 2 });
	knockStep(st2, [{ ...NO_KIN, right: true }]);
	run(st2, 30);
	knockStep(st2, [{ ...NO_KIN, right: true }]);
	assert.notEqual(st2.f[0].state, 'burst');
});

test('the air dash: once per jump, any direction, no falling while it lasts; back after landing', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	a.x = 0;
	run(st, 14, (k) => [{ ...NO_KIN, up: true }]);
	assert.equal(a.grounded, false);
	const y = a.y;
	const x = a.x;
	knockStep(st, [{ ...NO_KIN, left: true, d: true }]);
	assert.equal(a.state, 'burst');
	run(st, BURST_F - 2);
	assert.ok(Math.abs(a.y - y) < 1, 'level');
	assert.ok(a.x < x - 60);
	run(st, 4);
	assert.equal(a.grounded, false);
	a.dashCd = 0;
	knockStep(st, [{ ...NO_KIN, right: true, d: true }]);
	assert.notEqual(a.state, 'burst', 'only one per jump');
	run(st, 90);
	assert.equal(a.grounded, true);
	assert.equal(a.airDash, false);
	// upward: it climbs
	const st2 = ready({ fighters: 2 });
	const b = st2.f[0];
	b.x = 0;
	run(st2, 22, () => [{ ...NO_KIN, up: true }]);
	const y2 = b.y;
	knockStep(st2, [{ ...NO_KIN, up: true, d: true }]);
	run(st2, BURST_F);
	assert.ok(b.y < y2 - 50, String(b.y - y2));
});

test('the rising uppercut is yours to throw: never by itself, once per fall, and it leaves your jumps alone in the air', () => {
	const air = () => {
		const st = ready({ fighters: 2 });
		const a = st.f[0];
		a.x = 0;
		a.y = -300;
		a.vy = 0;
		a.grounded = false;
		a.state = 'air';
		a.jumps = 2;
		return { st, a };
	};
	const upper = (st) => knockStep(st, [{ ...NO_KIN, up: true, s: true }]);
	const jump = (st) => knockStep(st, [{ ...NO_KIN, up: true }]);
	const settle = (st, a) => {
		for (let k = 0; k < 40 && a.state === 'attack'; k++) knockStep(st, []);
	};
	// out of jumps, pressing jump does nothing by itself
	{
		const { st, a } = air();
		a.jumps = 0;
		a.vy = 3;
		jump(st);
		assert.equal(a.move, null);
	}
	// uppercut first, then both jumps
	{
		const { st, a } = air();
		upper(st);
		assert.equal(a.move, 'uspec');
		settle(st, a);
		assert.equal(a.jumps, 2);
		jump(st);
		knockStep(st, []);
		jump(st);
		assert.equal(a.jumps, 0);
		knockStep(st, []);
		upper(st);
		assert.equal(a.move, null, 'only one uppercut per fall');
	}
	// a jump, the uppercut, then the other jump
	{
		const { st, a } = air();
		jump(st);
		knockStep(st, []);
		upper(st);
		assert.equal(a.move, 'uspec');
		settle(st, a);
		assert.equal(a.jumps, 1);
		const vy = a.vy;
		jump(st);
		assert.ok(a.vy < vy - 5, 'the second jump still works');
	}
	// both jumps, then the uppercut
	{
		const { st, a } = air();
		jump(st);
		knockStep(st, []);
		jump(st);
		knockStep(st, []);
		upper(st);
		assert.equal(a.move, 'uspec');
	}
});

test('an uppercut from the ground takes your jumps; landing gives everything back', () => {
	const st = ready({ fighters: 2 });
	const a = st.f[0];
	st.f[1].x = 250;
	knockStep(st, [{ ...NO_KIN, up: true, s: true }]);
	assert.equal(a.move, 'uspec');
	let top = 0;
	for (let k = 0; k < 30; k++) {
		knockStep(st, [{ ...NO_KIN, up: k % 4 === 0 }]);
		top = Math.min(top, a.y);
	}
	assert.equal(a.jumps, 0);
	assert.ok(top > -175, `no jump on top of it (${top})`);
	run(st, 120);
	assert.equal(a.grounded, true);
	assert.equal(a.jumps, 2);
	assert.equal(a.upUsed, false);
});

test('jump, jump, dash, uppercut gets you back from far out where two jumps alone do not', () => {
	const back = (full) => {
		const st = ready({ fighters: 2 });
		const a = st.f[0];
		a.x = st.stage.main.x0 - 330;
		a.y = 60;
		a.vy = 0;
		a.vx = 0;
		a.grounded = false;
		a.state = 'air';
		a.jumps = 1;
		let step = 0;
		for (let k = 0; k < 260; k++) {
			const i = { ...NO_KIN, right: true };
			if (step === 0) {
				i.up = true;
				step = 1;
			} else if (full && step === 1 && a.vy > 1) {
				i.d = true;
				step = 2;
			} else if (full && step === 2 && a.state === 'air' && a.vy > 3) {
				i.up = true;
				i.s = true;
				step = 3;
			}
			knockStep(st, [i]);
			if (a.state === 'ledge' || a.grounded) return true;
			if (a.state === 'dead') return false;
		}
		return false;
	};
	assert.equal(back(false), false, 'the double jump alone falls short');
	assert.equal(back(true), true);
});

test('the dive kick: down + attack in the air plunges diagonally and bounces off a hit; down + smash is still the spike', () => {
	const st = ready({ fighters: 2 });
	const [a, b] = st.f;
	a.x = -60;
	a.y = -180;
	a.grounded = false;
	a.state = 'air';
	a.facing = 1;
	b.x = 0;
	knockStep(st, [{ ...NO_KIN, down: true, a: true }]);
	assert.equal(a.move, 'dive');
	let hit = false;
	let bounced = false;
	for (let k = 0; k < 40; k++) {
		knockStep(st, []);
		if (st.events.some((e) => e.t === 'hit' && e.to === 1)) hit = true;
		if (hit && a.vy < 0) bounced = true;
	}
	assert.ok(hit, 'it came down on them');
	assert.ok(bounced, 'and bounced off');
	const st2 = ready({ fighters: 2 });
	const c = st2.f[0];
	c.y = -120;
	c.grounded = false;
	c.state = 'air';
	knockStep(st2, [{ ...NO_KIN, down: true, b: true }]);
	assert.equal(c.move, 'dair');
});

test('the wind-ups can be read: only the jabs are instant, the big hits take longest', () => {
	for (const k of ['jab', 'jab2']) assert.ok(KMOVES[k].start <= 3, k);
	for (const [k, m] of Object.entries(KMOVES)) {
		if (k === 'jab' || k === 'jab2' || k === 'nair' || k === 'uspec') continue;
		assert.ok(m.start >= 6, `${k} winds up (${m.start})`);
		if (m.heavy) assert.ok(m.start >= 14, `${k} is a heavy hit you can see coming (${m.start})`);
	}
});

test('the stand-still dummy: it never presses anything, nobody loses a life, no pay and nothing recorded', () => {
	const st = ready({ fighters: 2, stocks: 1, practice: true });
	const bot = new KnockBot('dummy', () => 0.5);
	const b = st.f[1];
	for (let k = 0; k < 300; k++) {
		const i = bot.input(st, 1);
		assert.deepEqual(i, NO_KIN);
		knockStep(st, [{ ...NO_KIN, a: k % 20 === 0 }, i]);
	}
	assert.equal(b.x, st.stage.starts[1]);
	// knocked off the screen: back again with the life still there
	b.x = st.stage.blast.r + 50;
	run(st, 400);
	assert.equal(b.stocks, 1);
	assert.notEqual(st.phase, 'over');
	assert.ok(b.falls >= 1);
	const s = { fighters: 2, stocks: 3, diff: 'dummy' };
	assert.equal(cleanKnockSettings(s).diff, 'dummy');
	assert.equal(winPay(s), 0);
	const save = cleanKnock(null);
	const r = recordKnock(save, s, 1, 3, '2026-12-03');
	assert.equal(r.pay, 0);
	assert.deepEqual(r.state, save);
});

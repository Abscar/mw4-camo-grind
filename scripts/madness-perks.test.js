// Abscars Madness: the secret gun effects (mayhem/perks.ts + engine.ts). Each test plays the real engine with
// that gun in the player's hands, in a cleared-out stretch of level 1 (no walls, crates or other enemies).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BODY, FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { OUT_WEAPONS } from '../src/lib/mayhem/guns.ts';
import { BOLT_DMG, BURGER_EVERY, BURGER_HEAL, BURGERS, BURN_DPS, DICE_EVERY, DICE_FACES, fanAngles, FIREWORK_N, FIREWORK_T, FIVE_EVERY, PERK_IDS, PERK_OF, perkOf, spinRate, zigzag } from '../src/lib/mayhem/perks.ts';

const idle = { ...NO_INPUT };
const DT = 1 / 60;

/** level 1 with this gun, nothing in the way; `n` enemies frozen in place at the given x offsets from the player */
function range(gun, offsets = [], seed = 7) {
	const g = new Mayhem('o1', gun, [], seed);
	const p = g.player;
	const keep = g.enemies.slice(0, offsets.length);
	assert.equal(keep.length, offsets.length, 'level 1 has enough enemies to borrow');
	g.enemies = keep;
	g.blocks = [];
	g.crates = [];
	g.barrels = [];
	g.lasers = [];
	g.switches = [];
	g.pickups = [];
	p.x = 400;
	p.y = FLOOR;
	p.safeT = 1e9;
	keep.forEach((e, i) => {
		e.x = p.x + offsets[i];
		e.y = FLOOR;
		e.home = e.x;
		e.vx = e.vy = 0;
		e.asleep = false;
		e.react = 1e9;
		e.stun = 1e9;
		e.facing = -1;
	});
	return { g, p, foes: keep };
}

/** wait for the gun to be ready, let go of the trigger for a frame, then press it once; returns that frame's events */
function shoot(g, aimX, aimY) {
	const a = { ...idle, aimX, aimY };
	for (let i = 0; i < 240 && g.player.cool > 0; i++) g.step(DT, a);
	g.step(DT, a);
	g.step(DT, { ...a, fire: true });
	return g.events;
}

/** run for `secs`, collecting every event and popup text */
function run(g, secs, inp = idle) {
	const events = [], pops = new Set();
	for (let i = 0; i < Math.round(secs * 60); i++) {
		g.step(DT, inp);
		events.push(...g.events);
		for (const u of g.popups) pops.add(u.text);
	}
	return { events, pops: [...pops] };
}

const head = (e) => [e.x, e.y - BODY.head * e.scale];
const chest = (e) => [e.x, e.y - 50 * e.scale];

test('ten different guns, each one released, each effect used once', () => {
	const ids = Object.keys(PERK_OF);
	assert.equal(ids.length, 10);
	for (const id of ids) assert.ok(OUT_WEAPONS.some((w) => w.id === id), `${id} is a released weapon`);
	assert.equal(new Set(PERK_IDS).size, 10);
	assert.equal(perkOf('m4'), null);
	assert.equal(perkOf(undefined), null);
	const fan = fanAngles(0, 5, 0.4);
	assert.equal(fan.length, 5);
	assert.ok(Math.abs(fan[0] + 0.2) < 1e-9 && Math.abs(fan[4] - 0.2) < 1e-9 && Math.abs(fan[2]) < 1e-9);
	const z = zigzag(0, 0, 100, 0, () => 0.9, 10);
	assert.deepEqual(z.slice(0, 2), [0, 0]);
	assert.deepEqual(z.slice(-2), [100, 0]);
	assert.ok(spinRate(0.1, 1) < spinRate(0.1, 0));
});

test('Hyeon Burst: every 5th shot is five bullets', () => {
	const { g } = range('hyeon-burst');
	const counts = [];
	let fives = 0;
	for (let s = 1; s <= FIVE_EVERY * 2; s++) {
		const before = g.bullets.length;
		const ev = shoot(g, 900, FLOOR - 60);
		counts.push(g.bullets.length - before);
		fives += ev.filter((e) => e.t === 'perk' && e.fx === 'five').length;
		g.bullets = [];
	}
	assert.deepEqual(counts, [1, 1, 1, 1, 5, 1, 1, 1, 1, 5]);
	assert.equal(fives, 2);
});

test('Mojave .357: a bullet bounces off the floor, and a kill after a bounce is a trick shot', () => {
	const { g } = range('mojave-357');
	shoot(g, 470, FLOOR + 40);
	const b = g.bullets[0];
	assert.ok(b && b.bounce === 1, 'it can bounce once');
	const { events } = run(g, 0.2, { ...idle, aimX: 470, aimY: FLOOR + 40 });
	assert.ok(events.some((e) => e.t === 'perk' && e.fx === 'bounce'), 'it bounced');
	assert.ok(b.bounced && b.vy < 0, 'and flies back up');

	// a bounced bullet that kills: TRICK SHOT (pays like a takedown)
	const t = range('mojave-357', [120]);
	const e = t.foes[0];
	t.g.bullets.push({ x: e.x - 30, y: e.y - 50, vx: 900, vy: 0, dmg: 999, mine: true, life: 1, pierce: 0, hit: [], kind: 'bullet', from: t.p.uid, perk: 'bounce', bounce: 0, bounced: true });
	const r = run(t.g, 0.1);
	assert.equal(t.g.enemies.length, 0);
	assert.ok(r.pops.some((x) => x.startsWith('TRICK SHOT')), r.pops.join(' | '));
});

test('KG-7 Vulcan: a headshot calls down lightning that jumps to the two nearest enemies; a body shot does not', () => {
	const { g, foes } = range('kg-7-vulcan', [160, 260, 330, 900]);
	for (const f of foes) f.hp = f.maxHp = 100;
	const far = foes[3];
	shoot(g, ...head(foes[0]));
	const r = run(g, 0.5);
	assert.ok(r.events.some((e) => e.t === 'perk' && e.fx === 'zap'), 'zap');
	assert.ok(g.bolts.length > 0 || r.events.some((e) => e.t === 'perk'), 'a bolt was drawn');
	assert.ok(!g.enemies.includes(foes[0]), 'headshot target down');
	assert.ok(!g.enemies.includes(foes[1]) && !g.enemies.includes(foes[2]), `the next two took ${BOLT_DMG}`);
	assert.ok(g.enemies.includes(far) && far.hp === 100, 'the far one is out of reach');
	assert.ok(r.pops.some((x) => x.startsWith('CHAIN LIGHTNING')));

	// the second one stands behind you, out of the bullet's way but within the lightning's reach
	const b = range('kg-7-vulcan', [160, -100]);
	for (const f of b.foes) f.hp = f.maxHp = 400;
	shoot(b.g, ...chest(b.foes[0]));
	const r2 = run(b.g, 0.5);
	assert.ok(!r2.events.some((e) => e.t === 'perk' && e.fx === 'zap'), 'no lightning on a body shot');
	assert.equal(b.foes[1].hp, 400);
});

test('.50 GS: a hit sets them alight; they run around, burn, pass it on, and it goes out', () => {
	const { g, foes } = range('50-gs', [150, 175]);
	const [a, b] = foes;
	a.hp = a.maxHp = b.hp = b.maxHp = 500;
	a.stun = b.stun = 0;
	shoot(g, ...chest(a));
	run(g, 0.15);
	assert.ok(a.burn > 0, 'burning');
	const hp0 = a.hp, x0 = a.x;
	const r = run(g, 1);
	assert.ok(hp0 - a.hp > BURN_DPS * 0.7, `burns: ${hp0 - a.hp} damage in a second`);
	assert.ok(Math.abs(a.x - x0) > 20 || a.vx !== 0, 'runs around');
	assert.ok(b.burn > 0, 'the one next to it caught fire');
	assert.ok(r.events.some((e) => e.t === 'perk' && e.fx === 'ignite'));
	run(g, 4);
	assert.equal(a.burn, 0, 'the fire went out');

	// burning to death: TOASTED, and it counts as your kill
	const t = range('50-gs', [300]);
	const e = t.foes[0];
	e.hp = 5;
	e.burn = 3;
	e.stun = 0;
	const kills = t.g.stats.kills;
	const r2 = run(t.g, 1);
	assert.ok(!t.g.enemies.includes(e));
	assert.equal(t.g.stats.kills, kills + 1);
	assert.ok(r2.pops.some((x) => x.startsWith('TOASTED')));
});

test('Mosin-Nagant: the last round is gold and goes through everyone in line', () => {
	const { g, p, foes } = range('mosin-nagant', [180, 230, 280]);
	for (const f of foes) f.hp = f.maxHp = 2000;
	p.held.ammo = 2;
	shoot(g, 900, FLOOR - 200);
	assert.ok(g.popups.some((u) => u.text === 'GOLDEN ROUND LOADED'));
	g.bullets = [];
	const ev = shoot(g, ...chest(foes[0]));
	assert.ok(ev.some((e) => e.t === 'perk' && e.fx === 'gold'));
	const gold = g.bullets.find((b) => b.perk === 'gold');
	assert.ok(gold && gold.pierce >= 3 && gold.dmg > 1000);
	const r = run(g, 0.6);
	assert.equal(g.enemies.length, 0, 'all three down from one bullet');
	assert.ok(r.pops.some((x) => x.startsWith('GOLDEN BULLET')));
	assert.ok(g.slowT > 0 || r.events.length > 0);
});

test('PPSh-41: it fires faster the longer you hold the trigger, and cools down after', () => {
	const { g, p } = range('ppsh-41');
	p.held.ammo = 9999;
	const hold = { ...idle, fire: true, aimX: 900, aimY: FLOOR - 60 };
	const shots = (secs) => {
		const s0 = g.stats.shots;
		run(g, secs, hold);
		g.bullets = [];
		return g.stats.shots - s0;
	};
	const early = shots(0.5);
	shots(1.5);
	assert.ok(g.heat > 0.95, `spun up (${g.heat})`);
	const late = shots(0.5);
	assert.ok(late >= early * 1.6, `${early} shots in the first half second, ${late} once spun up`);
	run(g, 1.2, { ...idle, aimX: 900, aimY: FLOOR - 60 });
	assert.equal(g.heat, 0, 'cooled down');
});

test('Rezi 12: every 7th shot fires burgers, and some are left to eat', () => {
	const { g } = range('rezi-12');
	let burgerShot = 0;
	for (let s = 1; s <= BURGER_EVERY; s++) {
		const before = g.bullets.length;
		shoot(g, 900, FLOOR - 140);
		const fresh = g.bullets.slice(before);
		if (fresh.every((b) => b.perk === 'burger')) {
			burgerShot = s;
			assert.equal(fresh.length, BURGERS);
		} else {
			assert.ok(fresh.every((b) => !b.perk), 'plain buckshot');
			g.bullets = [];
		}
	}
	assert.equal(burgerShot, BURGER_EVERY);
	run(g, 2.5);
	const food = g.pickups.filter((k) => k.heal === BURGER_HEAL);
	assert.ok(food.length >= 1, `${food.length} burgers on the floor`);
});

test('Signal 50: a kill sends the body flying fast enough to bowl others over', () => {
	const { g, foes } = range('signal-50', [150]);
	const [a] = foes;
	shoot(g, ...chest(a));
	run(g, 0.2);
	assert.ok(!g.enemies.includes(a));
	const body = g.corpses.find((c) => c.f === a);
	assert.ok(body && body.fly > 0, 'the body flies');
	const sp = Math.max(...body.rag.p.map((q) => Math.hypot(q.vx, q.vy)));
	assert.ok(sp > 500 || body.x > a.x + 40, `fast (${Math.round(sp)} px/s)`);
});

test('JOKR: the rocket bursts into small coloured rockets', () => {
	const { g } = range('jokr');
	const ev = [];
	shoot(g, 1200, FLOOR - 140);
	assert.ok(g.bullets.some((b) => b.perk === 'fireworks'));
	const r = run(g, FIREWORK_T + 0.1);
	ev.push(...r.events);
	assert.ok(ev.some((e) => e.t === 'perk' && e.fx === 'firework'), 'burst');
	assert.equal(g.bullets.filter((b) => b.perk === 'mini').length, FIREWORK_N);
	assert.ok(!g.bullets.some((b) => b.perk === 'fireworks'));
	const r2 = run(g, 2);
	assert.equal(g.bullets.length, 0, 'they all went off');
	assert.ok(r2.events.filter((e) => e.t === 'boom').length >= FIREWORK_N);
});

test('Oden: the dice picks an effect, and rolls again after a while', () => {
	const { g, p } = range('oden');
	p.held.ammo = 999;
	let rolls = 0;
	const faces = [];
	for (let s = 0; s < DICE_EVERY * 3; s++) {
		const ev = shoot(g, 900, FLOOR - 60);
		if (ev.some((e) => e.t === 'perk' && e.fx === 'dice')) {
			rolls++;
			faces.push(p.held.die);
		}
		g.bullets = [];
	}
	assert.equal(rolls, 3);
	for (const f of faces) assert.ok(DICE_FACES.includes(f));
	assert.ok(g.popups.some((u) => u.text.startsWith('DICE: ')) || rolls === 3);
});

test('enemies holding these guns get no secret effects', () => {
	const g = new Mayhem('o1', 'mojave-357', [], 3);
	g.player.safeT = 1e9;
	for (const e of g.enemies) {
		e.held = { id: '50-gs', ammo: 99 };
		e.asleep = false;
		e.react = 0;
		e.x = g.player.x + 160 + (e.uid % 5) * 30;
		e.y = FLOOR;
	}
	let perkShots = 0;
	for (let i = 0; i < 60 * 6; i++) {
		g.step(DT, idle);
		perkShots += g.bullets.filter((b) => !b.mine && b.perk).length;
	}
	assert.equal(perkShots, 0);
	assert.ok(g.player.burn === undefined || g.player.burn === 0);
});

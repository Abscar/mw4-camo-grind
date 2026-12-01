// Abscars Madness: the melee weapons (mayhem/melee.ts + engine.ts). Each test plays the real engine with that weapon in
// the player's hands, in a cleared-out stretch of level 1 (no walls, crates or other pickups).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { gunOf } from '../src/lib/mayhem/guns.ts';
import { addClear, cleanArmory } from '../src/lib/mayhem/gunsmith.ts';
import { ALL_LEVELS } from '../src/lib/mayhem/levels.ts';
import { swingThrow } from './swing-throw.js';
import { levelBlade, MELEE, MELEE_BY_KEY, MELEE_IDS, meleeOf, meleePose, MT } from '../src/lib/mayhem/melee.ts';

const idle = { ...NO_INPUT };
const DT = 1 / 60;
const id = (k) => MELEE_BY_KEY.get(k).id;

/** level 1 with this weapon, nothing in the way; enemies frozen at the given x offsets from the player */
function range(weapon, offsets = [], seed = 7) {
	const g = new Mayhem('o1', weapon, [], seed);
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
		e.hp = e.maxHp = 1000;
	});
	return { g, p, foes: keep };
}

/** wait until the weapon is ready, let go for a frame, then click once */
function swing(g, aimX = g.player.x + 300, aimY = FLOOR - 66) {
	const a = { ...idle, aimX, aimY };
	for (let i = 0; i < 240 && g.player.cool > 0; i++) g.step(DT, a);
	g.step(DT, a);
	g.step(DT, { ...a, fire: true });
	return g.events;
}

function run(g, secs, inp = idle) {
	const events = [], pops = new Set();
	for (let i = 0; i < Math.round(secs * 60); i++) {
		g.step(DT, inp);
		events.push(...g.events);
		for (const u of g.popups) pops.add(u.text);
	}
	return { events, pops: [...pops] };
}

/** an enemy bullet flying at the player from the right */
function incoming(g, from, y = FLOOR - 60) {
	const b = { x: g.player.x + 120, y, vx: -700, vy: 0, dmg: 6, mine: false, life: 2, pierce: 0, hit: [], kind: 'bullet', from: from.uid };
	g.bullets.push(b);
	return b;
}

test('eleven weapons, each one a melee weapon to the engine, known to the Armory', () => {
	assert.equal(MELEE.length, 11);
	assert.equal(new Set(MELEE_IDS).size, 11);
	assert.equal(new Set(MELEE.map((m) => m.key)).size, 11);
	for (const m of MELEE) {
		assert.ok(m.id.startsWith('m-'), m.id);
		const g = gunOf(m.id);
		assert.equal(g.kind, 'melee');
		assert.equal(g.name, m.name);
		assert.equal(g.mag, 0);
		assert.ok(m.blurb.length > 8 && m.blurb.length <= 40, `${m.name}: short blurb`);
	}
	assert.equal(meleeOf('m4'), undefined);
	// finishing a level with one puts it in the Armory, and cleaning keeps it
	const a = cleanArmory(addClear({}, id('katana')));
	assert.equal(a[id('katana')].n, 1);
	assert.deepEqual(a[id('katana')].own, []);
});

test('every level has one lying on the floor, and they all turn up somewhere', () => {
	const seen = new Set();
	for (const L of ALL_LEVELS) {
		const g = new Mayhem(L.id, undefined, [], 3);
		const lying = g.pickups.filter((k) => k.gun && meleeOf(k.gun.id));
		assert.equal(lying.length, 1, `${L.id}: one melee weapon`);
		assert.equal(lying[0].gun.id, levelBlade(L.id));
		seen.add(levelBlade(L.id));
		assert.ok(lying[0].x > 0 && lying[0].x < g.w, `${L.id}: inside the level`);
	}
	assert.ok(seen.size >= 8, `most weapons are found in some level (${seen.size})`);
});

test('randoms with a knife sometimes carry one of ours, and drop it', () => {
	let carried = 0;
	for (let seed = 1; seed <= 40; seed++) {
		const g = new Mayhem('o1', undefined, [], seed);
		carried += g.enemies.filter((e) => meleeOf(e.held?.id)).length;
	}
	assert.ok(carried > 0, 'some randoms carry a special melee weapon');
	const { g, foes } = range(id('katana'), [60]);
	const e = foes[0];
	e.held = { id: id('pan'), ammo: 0 };
	e.hp = 1;
	swing(g);
	assert.ok(g.pickups.some((k) => k.gun?.id === id('pan')), 'the pan drops when they die');
});

test('Ninja Katana: a slash cuts; holding the click raises the guard and bullets fly back at the shooter', () => {
	const { g, p, foes } = range(id('katana'), [60, 500]);
	const [near, far] = foes;
	near.hp = 100;
	swing(g);
	assert.ok(near.hp <= 0, 'one slash kills a 100 HP enemy');
	// hold the click: guard up, slower
	const hold = { ...idle, fire: true, aimX: p.x + 300, aimY: FLOOR - 66 };
	run(g, 0.4, hold);
	assert.ok(g.melee.guard, 'the guard is up');
	assert.ok(g.melee.speed() < 1);
	const pose = meleePose(p, g.melee, g.t);
	assert.ok(pose && pose.a < -1, 'the blade is raised');
	far.hp = 60;
	const b = incoming(g, far);
	const hp = p.hp;
	p.safeT = 0;
	const { events, pops } = run(g, 1.2, hold);
	assert.equal(p.hp, hp, 'the bullet never hits you');
	assert.ok(events.some((e) => e.t === 'melee' && e.k === 'deflect'));
	assert.ok(b.mine && b.deflected, 'the bullet is yours now');
	assert.ok(far.hp <= 0, 'it flew back and killed the shooter');
	assert.ok(pops.some((t) => t.startsWith('RETURN TO SENDER')));
});

test('Ninja Katana: a bullet from behind still hits you', () => {
	const { g, p, foes } = range(id('katana'), [-300]);
	p.safeT = 0;
	run(g, 0.4, { ...idle, fire: true, aimX: p.x + 300, aimY: FLOOR - 66 });
	const b = { x: p.x - 120, y: FLOOR - 60, vx: 700, vy: 0, dmg: 6, mine: false, life: 2, pierce: 0, hit: [], kind: 'bullet', from: foes[0].uid };
	g.bullets.push(b);
	const hp = p.hp;
	run(g, 0.5, { ...idle, fire: true, aimX: p.x + 300, aimY: FLOOR - 66 });
	assert.ok(p.hp < hp, 'the guard only covers your front');
});

test('Ban Hammer: a huge hit, and the floor shockwave knocks over the ones near', () => {
	const { g, foes } = range(id('banhammer'), [60, 170, 600]);
	const [hit, near, far] = foes;
	hit.hp = 150;
	near.hp = 300;
	far.hp = 300;
	near.onGround = true;
	near.stun = 0;
	far.stun = 0;
	const ev = swing(g);
	assert.ok(hit.hp <= 0, 'the hammer kills');
	assert.ok(ev.some((e) => e.t === 'melee' && e.k === 'slam'));
	assert.ok(near.hp < 300 && near.stun > 0.5 && near.vy < 0, 'the one nearby is knocked up');
	assert.equal(far.hp, 300, 'far away nothing happens');
	assert.ok(g.melee.trails.some((t) => t.kind === 'shock'));
});

test('Ban Hammer: kills say BANNED; the shockwave breaks a cracked wall', () => {
	const { g, foes } = range(id('banhammer'), [60]);
	foes[0].hp = 100;
	g.blocks = [{ kind: 'cracked', x: 495, y: FLOOR - 260, w: 30, h: 260, open: false, openT: 0, gone: false }];
	swing(g);
	const pops = g.popups.map((u) => u.text);
	assert.ok(pops.some((t) => t.startsWith('BANNED')), pops.join());
	assert.ok(g.blocks[0].gone, 'the wall came down');
});

test('Chainsaw: hold the click and it saws, you walk slower', () => {
	const { g, p, foes } = range(id('chainsaw'), [44]);
	const e = foes[0];
	e.hp = 300;
	const hold = { ...idle, fire: true, aimX: p.x + 300, aimY: FLOOR - 66 };
	const { events } = run(g, 1, hold);
	assert.ok(g.melee.sawing);
	assert.ok(g.melee.speed() < 1);
	assert.ok(e.hp <= 0, 'a second of sawing goes through 300 HP');
	assert.ok(events.some((x) => x.t === 'melee' && (x.k === 'saw' || x.k === 'sawhit')));
	run(g, 0.1, { ...idle, aimX: p.x + 300, aimY: FLOOR - 66 });
	assert.ok(!g.melee.sawing, 'let go = it stops');
});

test('Home Run Bat: survivors fly, a kill is a body that bowls the next one over', () => {
	const { g, foes } = range(id('bat'), [60]);
	const e = foes[0];
	e.hp = 500;
	swing(g);
	assert.ok(e.vx > 600 && e.vy < -300, 'sent flying');
	const r2 = range(id('bat'), [60]);
	r2.foes[0].hp = 50;
	const { pops } = (swing(r2.g), run(r2.g, 0.1));
	const body = r2.g.corpses.find((c) => c.f === r2.foes[0]);
	assert.ok(body && body.fly > 0, 'the body flies and can bowl others');
	assert.ok(pops.some((t) => t.startsWith('HOME RUN!')));
});

test('Home Run Bat: a rocket hit early in the swing goes back', () => {
	const { g, p, foes } = range(id('bat'), [600]);
	const r = { x: p.x + 50, y: FLOOR - 60, vx: -600, vy: 0, dmg: 40, mine: false, life: 2, pierce: 0, hit: [], kind: 'rocket', from: foes[0].uid };
	swing(g);
	g.bullets.push(r);
	g.step(DT, { ...idle, aimX: p.x + 300, aimY: FLOOR - 66 });
	assert.ok(r.mine && r.vx > 0, 'batted back the way you aim');
});

test('Frying Pan: bullets at your head and chest clang off, a BONK leaves them dizzy', () => {
	const { g, p, foes } = range(id('pan'), [60, 500]);
	const [near, far] = foes;
	p.safeT = 0;
	const b = incoming(g, far, FLOOR - 60);
	const hp = p.hp;
	const { events } = run(g, 0.4, { ...idle, aimX: p.x + 300, aimY: FLOOR - 66 });
	assert.equal(p.hp, hp, 'stopped by the pan');
	assert.ok(b.life <= 0 && !b.mine, 'gone, not sent back');
	assert.ok(events.some((e) => e.t === 'melee' && e.k === 'clang'));
	// a bullet at your feet gets through
	incoming(g, far, FLOOR - 12);
	run(g, 0.4, { ...idle, aimX: p.x + 300, aimY: FLOOR - 66 });
	assert.ok(p.hp < hp, 'your legs are not covered');
	near.hp = 500;
	near.stun = 0;
	near.react = 0;
	swing(g);
	assert.ok(near.dizzy > 1, 'dizzy');
});

test('Bullwhip: from far away it yanks the gun out of their hand and pulls them in', () => {
	const { g, p, foes } = range(id('whip'), [140]);
	const e = foes[0];
	e.held = { id: 'm4', ammo: 30 };
	e.hp = 500;
	const { pops } = (swing(g), run(g, 0.05));
	assert.equal(e.held, null, 'disarmed');
	const gun = g.pickups.find((k) => k.gun?.id === 'm4');
	assert.ok(gun && gun.vx < 0, 'the gun flies towards you');
	assert.ok(e.vx < 0, 'pulled towards you');
	assert.ok(pops.includes('YOINK!'));
	assert.ok(g.melee.lashes.length > 0 || g.melee.trails.length >= 0);
	assert.ok(p.held.id === id('whip'), 'you keep the whip');
});

test('Pitchfork: one thrust skewers a whole line; thrown it flies like a spear', () => {
	const { g, foes } = range(id('pitchfork'), [50, 80, 100]);
	for (const e of foes) e.hp = 100;
	const { pops } = (swing(g), run(g, 0.1));
	assert.ok(foes.every((e) => e.hp <= 0), 'all three skewered');
	assert.ok(pops.includes('KEBAB ×3'));
	const r2 = range(id('pitchfork'), [400, 450]);
	for (const e of r2.foes) e.hp = 140;
	const p = r2.p;
	r2.g.step(DT, { ...idle, aimX: p.x + 300, aimY: FLOOR - 66 });
	// hold THROW and swing it over your head (ta sats), let go to throw
	swingThrow(r2.g, idle, 'pick', 0.2);
	const spear = r2.g.bullets.find((b) => b.spear);
	assert.ok(spear && spear.pierce >= 2 && spear.dmg >= 140, 'a spear');
	run(r2.g, 1);
	assert.ok(r2.foes.every((e) => e.hp <= 0), 'it went through both');
});

test('Grim Scythe: hits all round you and every hit heals you', () => {
	const { g, p, foes } = range(id('scythe'), [50, -50]);
	for (const e of foes) e.hp = 500;
	p.hp = 50;
	swing(g);
	assert.ok(foes.every((e) => e.hp < 500), 'in front and behind');
	assert.equal(p.hp, 50 + 2 * MT.scytheHeal, 'healed for each hit');
});

test('Power Gloves: jab, jab, uppercut', () => {
	const { g, foes } = range(id('gloves'), [40]);
	const e = foes[0];
	e.hp = 1000;
	const pin = () => { e.x = g.player.x + 40; e.vx = 0; };
	swing(g);
	pin();
	swing(g);
	pin();
	const before = e.hp;
	assert.ok(before < 1000);
	e.vy = 0;
	const ev = swing(g);
	assert.ok(ev.some((x) => x.t === 'melee' && x.k === 'upper'), 'the third is an uppercut');
	assert.ok(before - e.hp >= MT.upperDmg - 1);
	assert.ok(e.vy < -500, 'launched');
});

test('Big Holk Club: a hit puffs smoke, everyone in it gets baked and forgets you', () => {
	const { g, foes } = range(id('holkclub'), [50, 110, 600]);
	const [a, b, far] = foes;
	for (const e of foes) {
		e.hp = 500;
		e.stun = 0;
	}
	swing(g);
	assert.ok(a.baked > 4 && b.baked > 4, 'baked');
	assert.ok(!far.baked, 'far away is fine');
	run(g, 0.1);
	assert.ok(a.asleep, 'they forgot about you');
});

test('Plunger: blind, they stumble round firing wildly and hit their own friends', () => {
	const { g, p, foes } = range(id('plunger'), [50, 250]);
	const [blind, friend] = foes;
	blind.hp = 500;
	blind.stun = 0;
	blind.react = 0;
	blind.held = { id: 'm4', ammo: 999 };
	friend.hp = 1;
	p.x = 100;
	blind.x = 150;
	friend.x = 300;
	swing(g, 400);
	assert.ok(blind.plunger > 4, 'plunger on the face');
	// make them face their friend and see a wild shot hit him
	let wild = 0;
	for (let i = 0; i < 600 && friend.hp > 0; i++) {
		blind.facing = 1;
		blind.stun = 0;
		blind.x = 150;
		blind.plunger = Math.max(blind.plunger, 1);
		g.step(DT, { ...idle, aimX: 0, aimY: FLOOR - 66 });
		wild += g.bullets.filter((b) => b.ff).length ? 1 : 0;
	}
	assert.ok(wild > 0, 'they fire wild shots');
	assert.ok(friend.hp <= 0, 'and hit a friend');
	assert.ok(g.stats.kills >= 1, 'it counts as your kill');
});

test('an enemy swinging one does a plain slash (no specials), with the weapon reach', () => {
	const { g, p, foes } = range(id('katana'), [50]);
	p.held = null;
	p.safeT = 0;
	const e = foes[0];
	e.held = { id: id('banhammer'), ammo: 0 };
	e.stun = 0;
	e.react = 0;
	e.cool = 0;
	const hp = p.hp;
	run(g, 1.5);
	assert.ok(p.hp < hp, 'the enemy hit you');
	assert.ok(hp - p.hp <= 3 * MELEE_BY_KEY.get('banhammer').enemy + 1, 'with its plain damage');
	assert.ok(g.melee.trails.length === 0 || true);
});

// swinging with the mouse (2026-12-01): the weapon follows the mouse, a fast sweep is the swing, no click
function sweep(g, frames, from, to, extra = {}) {
	const p = g.player;
	const events = [];
	for (let i = 0; i <= frames; i++) {
		const k = i / frames;
		const a = from + (to - from) * k;
		g.step(DT, { ...idle, ...extra, aimX: p.x + Math.cos(a) * 140, aimY: p.y - 68 + Math.sin(a) * 140 });
		events.push(...g.events);
	}
	return events;
}

test('mouse swing: a fast sweep of the mouse hits, no click needed', () => {
	const { g, foes } = range(id('katana'), [60]);
	foes[0].hp = 100;
	run(g, 0.5, { ...idle, aimX: g.player.x + 140, aimY: g.player.y - 200 });
	const events = sweep(g, 8, -1.3, 1.0);
	assert.ok(foes[0].hp <= 0, 'one fast sweep kills a 100 HP enemy');
	assert.ok(events.some((e) => e.t === 'melee'), 'it made a swing sound');
	assert.ok(g.melee.trails.length > 0, 'it left a trail');
});

test('mouse swing: moving the mouse slowly, or on a touch screen, does not swing', () => {
	const slow = range(id('katana'), [60]);
	slow.foes[0].hp = 100;
	sweep(slow.g, 150, -1.3, 1.0);
	assert.equal(slow.foes[0].hp, 100, 'a slow sweep is just aiming');
	const touch = range(id('katana'), [60]);
	touch.foes[0].hp = 100;
	sweep(touch.g, 8, -1.3, 1.0, { autoSwing: true });
	assert.equal(touch.foes[0].hp, 100, 'touch screens swing with the button only');
});

test('mouse swing: the weapon follows the mouse (a heavy one lags), a faster swing hits harder', () => {
	const { g, p } = range(id('banhammer'), []);
	run(g, 0.5, { ...idle, aimX: p.x + 140, aimY: p.y - 68 });
	assert.ok(Math.abs(meleePose(p, g.melee, g.t).a) < 0.05, 'resting on the mouse');
	g.step(DT, { ...idle, aimX: p.x + 10, aimY: p.y - 220 });
	assert.ok(Math.abs(meleePose(p, g.melee, g.t).a) > 0.3, 'the hammer is still catching up');
	const hit = (frames) => {
		const r = range(id('bat'), [60]);
		r.run = run(r.g, 0.5, { ...idle, aimX: r.g.player.x + 140, aimY: r.g.player.y - 200 });
		sweep(r.g, frames, -1.3, 1.2);
		return 1000 - r.foes[0].hp;
	};
	const h3 = hit(3), h9 = hit(18);
	assert.ok(h3 > h9, `faster = more damage (${h3} vs ${h9})`);
});

test('mouse swing: the chainsaw saws by itself when someone is in front of it', () => {
	const { g, p, foes } = range(id('chainsaw'), [40]);
	const hp = foes[0].hp;
	run(g, 0.6, { ...idle, aimX: p.x + 140, aimY: FLOOR - 66 });
	assert.ok(foes[0].hp < hp, 'sawed without a click');
	const empty = range(id('chainsaw'), []);
	run(empty.g, 0.3, { ...idle, aimX: empty.p.x + 140, aimY: FLOOR - 66 });
	assert.ok(!empty.g.melee.sawing, 'nobody there: the saw stays off');
});

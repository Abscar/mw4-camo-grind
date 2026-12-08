// Abscars Madness: things you pick up off the floor are held on E (2026-12-01, the user: "allting som man plockar upp ska
// vara att man håller in E. När du släpper E så tappar du den igen"). A melee weapon is held only while E is held and
// your gun comes back when you let go; walking over one doesn't pick it up. Guns stay in your hand as before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const DT = 1 / 60;
function setup() {
	const g = new Mayhem('o1', STARTER, [], 5);
	const p = g.player;
	g.enemies = [];
	g.pickups = [];
	p.safeT = 1e9;
	p.x = 400;
	p.y = FLOOR;
	return { g, p };
}
const run = (g, secs, inp) => {
	for (let i = 0; i < Math.round(secs * 60); i++) g.step(DT, inp);
};
const bat = (g, p) => g.pickups.push({ uid: 9999, x: p.x + 6, y: FLOOR - 10, vx: 0, vy: 0, gun: { id: 'm-bat', ammo: 0 }, heal: 0, life: 99, spin: 0, onGround: true });

test('melee weapons: not picked up by walking over them; one tap of E takes it, it stays after letting go; 2 brings your gun back', () => {
	// 2026-12-08, the user: "tryck E en gång för att plocka upp och hålla det (i dag måste man hålla inne E …)"
	const { g, p } = setup();
	const aim = { ...NO_INPUT, aimX: p.x + 300, aimY: FLOOR - 60 };
	run(g, 0.5, aim);
	const gun = p.held;
	assert.ok(gun, 'you start with a gun');
	bat(g, p);
	run(g, 0.3, aim);
	assert.equal(p.held, gun, 'walking over it does not take it');
	run(g, 0.05, { ...aim, pick: true });
	run(g, 0.6, { ...aim, right: true });
	assert.equal(p.held?.id, 'm-bat', 'one tap: the bat stays in your hand');
	assert.equal(g.meleeOnE, p.held);
	assert.equal(g.backs[1], gun, 'your pistol waits on your back');
	run(g, 0.05, { ...aim, slot2: true });
	run(g, 0.05, aim);
	assert.equal(p.held, gun, '2: your own gun is back');
	assert.ok(g.pickups.some((k) => k.gun?.id === 'm-bat'), 'the bat is on the floor again');
	assert.equal(g.meleeOnE, null);
});

test('a melee weapon in hand: hold E and let go = it is thrown, and your gun comes back', () => {
	const { g, p } = setup();
	const aim = { ...NO_INPUT, aimX: p.x + 300, aimY: FLOOR - 60 };
	run(g, 0.5, aim);
	const gun = p.held;
	bat(g, p);
	run(g, 0.05, { ...aim, pick: true });
	run(g, 0.2, aim);
	assert.equal(p.held?.id, 'm-bat');
	// wind up with a swing of the mouse, then let go
	for (let i = 0; i < 30; i++) g.step(DT, { ...aim, pick: true, aimX: p.x + 300 * Math.cos(i / 4), aimY: p.y - 60 - 300 * Math.sin(i / 4) });
	run(g, 0.1, aim);
	assert.ok(g.bullets.some((b) => b.kind === 'thrown' && b.gun?.id === 'm-bat') || g.pickups.some((k) => k.gun?.id === 'm-bat'), 'the bat left your hand');
	assert.equal(p.held, gun, 'your gun is back');
});

test('guns stay in your hand without E; a quick E tap keeps it', () => {
	const { g, p } = setup();
	const aim = { ...NO_INPUT, aimX: p.x + 300, aimY: FLOOR - 60 };
	run(g, 0.5, aim);
	const gun = p.held;
	run(g, 2, aim);
	assert.equal(p.held, gun, 'kept without touching E');
	run(g, 0.05, { ...aim, pick: true });
	run(g, 0.2, aim);
	assert.equal(p.held, gun, 'a tap of E keeps it');
});

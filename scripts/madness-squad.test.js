// Abscars Madness: the squad call (engine.ts SQUAD_CALL / MATES). The call key drops a random mate (never the
// operator you play) next to you; they fight on your side (their shots hit enemies, never you), leave after the time
// is up; one call per level, back again at a checkpoint.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT, SQUAD_CALL } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

function game() {
	const g = new Mayhem('o1', STARTER, [], 11);
	g.me = 'phillestar';
	g.player.x = 300;
	g.player.y = FLOOR;
	return g;
}
const call = (g) => {
	g.step(1 / 60, { ...NO_INPUT, call: true });
	g.step(1 / 60, NO_INPUT);
};

test('the call key brings a mate (never yourself); a second press does nothing while they are here', () => {
	const g = game();
	call(g);
	assert.equal(g.allies.length, 1);
	assert.notEqual(g.allies[0].ally, 'phillestar');
	assert.equal(g.calls, SQUAD_CALL.calls - 1);
	call(g);
	assert.equal(g.allies.length, 1);
});

test('the mate shoots the enemies, not you, and leaves when the time is up', () => {
	const g = game();
	const e = g.enemies.find((x) => x.held);
	Object.assign(e, { x: 520, y: FLOOR, home: 520, asleep: true, hp: e.maxHp });
	g.enemies = [e];
	call(g);
	const hp = g.player.hp;
	g.player.safeT = 99;
	for (let i = 0; i < (SQUAD_CALL.t + 1) * 60; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(e.hp < e.maxHp, 'the enemy got hit');
	assert.ok(g.player.hp >= hp);
	assert.equal(g.allies.length, 0, 'gone');
});

test('out of calls: a message; a checkpoint gives the call back', () => {
	const g = game();
	g.calls = 0;
	g.step(1 / 60, { ...NO_INPUT, call: true });
	assert.equal(g.allies.length, 0);
	assert.ok(g.popups.some((p) => /NO SQUAD CALLS/.test(p.text)));
	g.player.x = g.level.checkpoints[0] + 10;
	for (let i = 0; i < 5; i++) g.step(1 / 60, NO_INPUT);
	assert.equal(g.calls, SQUAD_CALL.calls);
});

// Abscars Madness: the MADNESS BAR FULL title card's look and words (madnessCard.ts). Every special has a card style,
// the car only before the driving ones, the lines fit the band and change from one full bar to the next.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_HEADS, CARD_LINES, CARD_STYLE, cardStyle, cardWords } from '../src/lib/mayhem/madnessCard.ts';
import { FLOOR, MADNESS_MAX, Mayhem, NO_INPUT, SPECIALS } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };

test('every special has its own card style', () => {
	for (const k of SPECIALS) assert.ok(CARD_STYLE[k], `${k} has a card`);
	const styles = new Set(SPECIALS.map(cardStyle));
	assert.ok(styles.size >= 8, `${styles.size} different looks`);
});

test('the car card only before the driving specials', () => {
	const road = SPECIALS.filter((k) => cardStyle(k) === 'road').sort();
	assert.deepEqual(road, ['car', 'drift', 'drive']);
	assert.equal(cardStyle(null), 'road');
	assert.equal(cardStyle('something-new'), 'road');
});

test('the lines fit the band and only the driving card says the classic', () => {
	for (const h of CARD_HEADS) assert.ok(h.length <= 18, h);
	for (const [style, lines] of Object.entries(CARD_LINES)) {
		assert.ok(lines.length >= 3, `${style} has a few lines`);
		for (const l of lines) assert.ok(l.length <= 18, `${style}: ${l}`);
		if (style !== 'road') assert.ok(!lines.includes("LET'S FUCKING GO!"), style);
	}
	assert.equal(cardWords('car', 0).line, "LET'S FUCKING GO!");
	assert.equal(cardWords('car', 0).head, 'MADNESS BAR FULL');
});

test('the same special twice in a row reads differently', () => {
	for (const k of SPECIALS) {
		for (let n = 0; n < 8; n++) assert.notEqual(cardWords(k, n).line, cardWords(k, n + 1).line, `${k} at ${n}`);
	}
});

test('the engine counts every full bar', () => {
	const g = new Mayhem('w1', STARTER, [], 1);
	assert.equal(g.madnessFills, 0);
	const e = g.enemies[0];
	g.enemies = [e];
	g.player.x = 300;
	g.player.y = FLOOR;
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.madness = MADNESS_MAX - 1;
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull, 'the takedown filled it');
	assert.equal(g.madnessFills, 1);
	assert.ok(g.nextSpecial, 'the card knows what comes next');
});

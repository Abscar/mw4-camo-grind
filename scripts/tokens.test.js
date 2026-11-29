// Tokens from Abscars Madness: the Lucky Coin for BurgiCasino (src/lib/tokens.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	cleanTokens,
	luckChance,
	luckRound,
	rollLuck,
	saveTokens,
	useLuck,
	EMPTY_TOKENS,
	LUCK_DROP,
	LUCK_EXTRA_CAP,
	LUCK_LEFT_MAX,
	LUCK_MAX,
	LUCK_ROUNDS
} from '../src/lib/tokens.ts';

test('the first clear always drops a coin, later ones by difficulty', () => {
	assert.equal(luckChance(EMPTY_TOKENS, 1, false), 1);
	const seen = { ...EMPTY_TOKENS, got: 1 };
	assert.equal(luckChance(seen, 1, false), LUCK_DROP[1]);
	assert.ok(luckChance(seen, 5, false) > luckChance(seen, 1, false));
	assert.ok(luckChance(seen, 3, true) > luckChance(seen, 3, false));
	for (const d of [1, 2, 3, 4, 5]) assert.ok(LUCK_DROP[d] > 0 && LUCK_DROP[d] < 0.5);
	const first = rollLuck(EMPTY_TOKENS, 1, false, 0.999);
	assert.equal(first.dropped, true);
	assert.deepEqual(first.tokens, { luck: 1, luckLeft: 0, got: 1 });
	assert.equal(rollLuck(seen, 1, false, 0.5).dropped, false);
	assert.equal(rollLuck(seen, 5, false, 0.1).dropped, true);
	assert.equal(rollLuck({ ...seen, luck: LUCK_MAX }, 5, false, 0).dropped, false);
});

test('using a coin gives ten lucky rounds, stacking', () => {
	assert.equal(useLuck(EMPTY_TOKENS), null);
	const a = useLuck({ luck: 2, luckLeft: 0, got: 2 });
	assert.deepEqual(a, { luck: 1, luckLeft: LUCK_ROUNDS, got: 2 });
	assert.equal(useLuck(a).luckLeft, LUCK_ROUNDS * 2);
});

test('a lucky round: a win pays once more (capped), every round uses one', () => {
	const on = { luck: 0, luckLeft: 2, got: 1 };
	const win = luckRound(on, 1200);
	assert.equal(win.extra, 1200);
	assert.equal(win.tokens.luckLeft, 1);
	const loss = luckRound(win.tokens, -500);
	assert.equal(loss.extra, 0);
	assert.equal(loss.tokens.luckLeft, 0);
	const off = luckRound(loss.tokens, 9999);
	assert.equal(off.extra, 0);
	assert.equal(off.tokens, loss.tokens);
	assert.equal(luckRound(on, 10_000_000).extra, LUCK_EXTRA_CAP);
	assert.equal(luckRound(on, 0).extra, 0);
	assert.equal(luckRound(on, Number.NaN).extra, 0);
});

test('saved copies: clamped, never dropped, unknown fields kept', () => {
	assert.deepEqual(cleanTokens(null), EMPTY_TOKENS);
	assert.deepEqual(cleanTokens([1]), EMPTY_TOKENS);
	const c = cleanTokens({ luck: 5000, luckLeft: -3, got: 2.7, xp: 3 });
	assert.equal(c.luck, LUCK_MAX);
	assert.equal(c.luckLeft, 0);
	assert.equal(c.got, 2);
	assert.deepEqual(c.more, { xp: 3 });
	assert.equal(cleanTokens({ luckLeft: 1e9 }).luckLeft, LUCK_LEFT_MAX);
	const back = cleanTokens(JSON.parse(JSON.stringify(saveTokens(c))));
	assert.deepEqual(back, c);
});

// Abscars Madness: burgers for clearing levels, by difficulty (src/lib/mayhem/rewards.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_LEVELS } from '../src/lib/mayhem/levels.ts';
import {
	BIT_ALL,
	BIT_CLEAN,
	BIT_CLEAR,
	burgersFrom,
	CLEAR_PAY,
	cleanMadness,
	DIFFICULTY,
	levelMax,
	levelPay,
	madnessTotal,
	mergeMadness
} from '../src/lib/mayhem/rewards.ts';
import { burgerBank } from '../src/lib/squad-fun.ts';

test('every level has a difficulty, and no difficulty names a level that does not exist', () => {
	for (const l of ALL_LEVELS) assert.ok(DIFFICULTY[l.id] >= 1 && DIFFICULTY[l.id] <= 5, l.id);
	const ids = new Set(ALL_LEVELS.map((l) => l.id));
	for (const id of Object.keys(DIFFICULTY)) assert.ok(ids.has(id), id);
});

test('harder levels pay more; medals add 25 % each', () => {
	const pays = [1, 2, 3, 4, 5].map((d) => CLEAR_PAY[d]);
	for (let i = 1; i < pays.length; i++) assert.ok(pays[i] > pays[i - 1]);
	assert.equal(levelPay('o1', 0), 0);
	assert.equal(levelPay('o1', BIT_CLEAR), 10_000);
	assert.equal(levelPay('o1', BIT_CLEAR | BIT_ALL), 12_500);
	assert.equal(levelMax('w4'), 375_000);
	// medals without a clear pay nothing
	assert.equal(levelPay('w4', BIT_ALL | BIT_CLEAN), 0);
	// the last level of each chapter is among the hardest
	assert.equal(DIFFICULTY.w4, 5);
	assert.equal(DIFFICULTY.v8, 5);
});

test('records → bits; replaying never pays twice; two devices never double up', () => {
	const a = burgersFrom({ o1: { clear: 1, all: 1 }, o2: { best: 30 }, nope: { clear: 1 } });
	assert.deepEqual(a, { o1: BIT_CLEAR | BIT_ALL });
	assert.equal(burgersFrom({}), undefined);
	const b = burgersFrom({ o1: { clear: 1, clean: 1 }, w4: { clear: 1 } });
	const both = mergeMadness(a, b);
	assert.deepEqual(both, { o1: 7, w4: 1 });
	assert.equal(madnessTotal(both), 15_000 + 250_000);
	assert.deepEqual(mergeMadness(both, both), both);
});

test('cleaning drops junk but keeps unknown level ids', () => {
	assert.deepEqual(cleanMadness({ o1: 3, x9: 1, bad: 2, 'no way': 1, w4: 9, v1: 1.5 }), { o1: 3, x9: 1 });
	assert.equal(cleanMadness([1]), undefined);
	assert.equal(cleanMadness(null), undefined);
});

test('the burger bank counts them', () => {
	const m = { weapons: {}, mastery: {}, recent: [], name: 'A', online: undefined, casino: undefined, madness: { o1: 1, v8: 7 } };
	const row = burgerBank({ app: 'x', squad: 1, members: {} }, { a: m })['a'];
	assert.equal(row.madness, 10_000 + 375_000);
	const without = burgerBank({ app: 'x', squad: 1, members: {} }, { a: { ...m, madness: undefined } })['a'];
	assert.equal(row.balance - without.balance, 385_000);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { asCash, cash, cashLine } from '#lib/cashText.ts';

test('burgers become Madness cash in a machine’s words', () => {
	assert.equal(cashLine('Collected 1,200 🍔'), 'Collected $1,200');
	assert.equal(cashLine('+50 🍔 won'), '+$50 won');
	assert.equal(cashLine('Out of 🍔'), 'Out of $');
	assert.equal(cashLine('Burgers'), 'Cash');
	assert.equal(cashLine('Burgers won'), 'Burgers won');
	const t = asCash({ a: 'x 5 🍔', f: (n) => `Gamble ${n} 🍔`, deep: { b: ['1k 🍔'] } });
	assert.equal(t.a, 'x $5');
	assert.equal(t.f(30), 'Gamble $30');
	assert.equal(t.deep.b[0], '$1k');
	assert.equal(cash(1234.4), '$1,234');
});

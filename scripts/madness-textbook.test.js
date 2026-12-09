import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT_MAX, applyTextbook, findRows, parseTextbook, readTextbook, setText, textRows, writeTextbook } from '#lib/mayhem/textbook.ts';
import { TEXT_BOOKS, TEXT_BASE } from '#lib/i18n/mayhem.ts';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };
const books = () => ({ game: { title: 'Hello', hq: { rooms: { war: 'War room' } }, fn: (n) => `x${n}`, n: 3 } });

test('textbook: lists every plain string by its path, skips code-built lines', () => {
	assert.deepEqual(textRows(books()).map((r) => r.path), ['game.title', 'game.hq.rooms.war']);
});
test('textbook: your wording is written into the books, unknown paths do nothing', () => {
	const b = books();
	const n = applyTextbook(b, { v: 1, own: { 'game.hq.rooms.war': 'Krigsrummet', 'game.gone.x': 'y', 'game.fn': 'no', 'game.n': 'no', '__proto__.x': 'no' } });
	assert.equal(n, 1);
	assert.equal(b.game.hq.rooms.war, 'Krigsrummet');
	assert.equal(typeof b.game.fn, 'function');
	assert.equal(b.game.n, 3);
	assert.equal({}.x, undefined);
});
test('textbook: setting a line back to the game\'s own wording clears it', () => {
	let s = setText({ v: 1, own: {} }, 'game.title', 'Tjena', 'Hello');
	assert.equal(s.own['game.title'], 'Tjena');
	s = setText(s, 'game.title', 'Hello', 'Hello');
	assert.equal('game.title' in s.own, false);
	s = setText(setText(s, 'game.title', 'Tjena', 'Hello'), 'game.title', '   ', 'Hello');
	assert.equal('game.title' in s.own, false);
});
test('textbook: junk never breaks it, long lines are cut', () => {
	assert.deepEqual(parseTextbook('nope').own, {});
	assert.deepEqual(parseTextbook({ own: { a: 5, b: '' } }).own, {});
	assert.equal(parseTextbook({ own: { a: 'x'.repeat(999) } }).own.a.length, TEXT_MAX);
	const s = mem();
	assert.equal(writeTextbook(s, { v: 1, own: { a: 'b' } }), true);
	assert.deepEqual(readTextbook(s).own, { a: 'b' });
});
test('textbook: search looks in the path, the game\'s words and yours', () => {
	const rows = textRows(books());
	const save = { v: 1, own: { 'game.title': 'Tjena' } };
	assert.equal(findRows(rows, save, 'war', false).total, 1);
	assert.equal(findRows(rows, save, 'tjena', false).total, 1);
	assert.equal(findRows(rows, save, '', true).total, 1);
	assert.equal(findRows(rows, save, '', false, 1).rows.length, 1);
});
test('textbook: the game\'s real books are listed, with the original wording kept', () => {
	const rows = textRows(TEXT_BOOKS);
	assert.ok(rows.length > 300, `only ${rows.length} lines`);
	assert.equal(TEXT_BASE.length, rows.length);
	assert.ok(rows.some((r) => r.path === 'game.hq.rooms.war'));
});

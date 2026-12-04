// The DMZ helper (2026-12-04): the Worker route POST /v1/<code>/ask (squad codes only, a daily cap) and the
// knowledge picker that sends it the right pieces of our own DMZ data. `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoryEnv } from './sync-dev-server.js';
import { route, aiTick, aiConfig } from '../sync-worker/worker.js';
import { contextFor, pickChunks, dmzChunks, words } from '../src/lib/dmzBrain.ts';
import { DMZ_ITEMS, FOB_UPGRADES } from '../src/lib/data/dmzItems.ts';

const { perDay: AI_PER_DAY, rules: AI_RULES } = aiConfig();
const CODE = 'abcdefghijklmnopqrstuv';
const OTHER = 'zyxwvutsrqponmlkjihgfe';
const url = (c, tail = '') => `https://x.test/v1/${c}${tail}`;

function envWithAi(reply = 'Go to F4.') {
	const env = memoryEnv();
	env.calls = [];
	env.AI = { run: async (model, input) => (env.calls.push({ model, input }), { response: reply }) };
	return env;
}
const ask = (env, c, body) => route(new Request(url(c, '/ask'), { method: 'POST', body: JSON.stringify(body) }), env);
const putDoc = (env, c, data) => route(new Request(url(c), { method: 'PUT', body: JSON.stringify({ baseRev: 0, data }) }), env);

test('dmz helper: only a real squad code may ask', async () => {
	const env = envWithAi();
	assert.equal((await ask(env, CODE, { question: 'hi' })).status, 403);
	await putDoc(env, OTHER, { app: 'mw4-camo-grind', progress: {} }); // a sync doc, not a squad
	assert.equal((await ask(env, OTHER, { question: 'hi' })).status, 403);
	assert.equal((await ask(env, 'short', { question: 'hi' })).status, 404);
	assert.equal(env.calls.length, 0);
});

test('dmz helper: answers with the rules + notes, caps sizes, keeps old routes working', async () => {
	const env = envWithAi('Counting Room Vault is in F4.');
	await putDoc(env, CODE, { app: 'mw4-camo-grind', squad: 1, members: {} });
	const res = await ask(env, CODE, {
		question: 'x'.repeat(1000),
		context: 'NOTE '.repeat(2000),
		history: Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'turn ' + i }))
	});
	assert.equal(res.status, 200);
	assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
	const body = await res.json();
	assert.equal(body.answer, 'Counting Room Vault is in F4.');
	assert.equal(body.left, AI_PER_DAY - 1);
	const { messages } = env.calls[0].input;
	assert.equal(messages[0].role, 'system');
	assert.ok(messages[0].content.startsWith(AI_RULES));
	assert.ok(messages[0].content.length < AI_RULES.length + 9100);
	assert.equal(messages.length, 1 + 4 + 1); // rules, last 4 turns, the question
	assert.equal(messages.at(-1).content.length, 600);
	// a second question right away is told to slow down
	assert.equal((await ask(env, CODE, { question: 'again' })).status, 429);
	// the squad document itself is untouched
	const doc = await (await route(new Request(url(CODE)), env)).json();
	assert.equal(doc.data.squad, 1);
	assert.equal((await route(new Request(url(CODE, '/ask')), env)).status, 405);
	assert.equal((await ask(env, CODE, { question: '' })).status, 400);
});

test('dmz helper: a daily cap per code, new day starts over', async () => {
	const data = new Map();
	const store = { get: async (k) => data.get(k), put: async (k, v) => void data.set(k, v) };
	const day = Date.parse('2026-12-04T08:00:00Z');
	for (let i = 0; i < AI_PER_DAY; i++) assert.equal((await aiTick(store, day + i * 5000)).status, 200);
	const over = await aiTick(store, day + AI_PER_DAY * 5000);
	assert.equal(over.status, 429);
	assert.equal((await over.json()).error, 'quota');
	assert.equal((await aiTick(store, Date.parse('2026-12-05T00:00:01Z'))).status, 200);
});

test('dmz knowledge: every item and upgrade is in it, and questions find the right pieces', () => {
	const ids = new Set(dmzChunks().map((c) => c.id));
	for (const i of DMZ_ITEMS) assert.ok(ids.has('item:' + i.id), i.name);
	for (const u of FOB_UPGRADES) assert.ok(ids.has('fob:' + u.id), u.name);
	const top = (q) => pickChunks(q)[0]?.id;
	assert.equal(top('What do I need for Bank Upgrade IV?'), 'fob:bank4');
	assert.equal(top('var är nyckeln till counting room vault'), 'item:counting-room-vault');
	assert.equal(top('vad kostar stash weapon 3'), 'fob:stashWeapon3');
	assert.equal(top('sefl revive'), 'item:self-revive-kit');
	assert.match(contextFor('should I sell gold bar'), /Gold Bar/);
	assert.ok(contextFor('where is the counting room vault key').length <= 6500);
	assert.deepEqual(words('Var är nyckeln?'), ['where', 'key']);
});

test('dmz chat on the device: shape, caps, kept fields, the squad code', async () => {
	const m = await import('../src/lib/dmzAi.ts');
	for (const junk of [null, '', '{', '[]', '"x"', 'null']) assert.deepEqual(m.parseAi(junk), m.emptyAi(), String(junk));
	const many = Array.from({ length: 50 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'm' + i }));
	const s = m.parseAi(JSON.stringify({ v: 1, code: 'abcdefghijklmnopqrstuv', msgs: [...many, { role: 'system', content: 'x' }, { role: 'user', content: '  ' }], later: 7 }));
	assert.equal(s.code, 'abcdefghijklmnopqrstuv');
	assert.equal(s.msgs.length, m.MSG_MAX - 2); // the last 30 lines, minus the 2 bad ones among them
	assert.equal(JSON.parse(m.serializeAi(m.addMsg(s, 'user', 'hi'))).later, 7);
	assert.equal(m.parseAi(JSON.stringify({ code: 'short' })).code, undefined);
	assert.equal(m.squadCodeOf(JSON.stringify({ code: 'abcdefghijklmnopqrstuv', me: {} })), 'abcdefghijklmnopqrstuv');
	assert.equal(m.squadCodeOf('{oops'), null);
	assert.equal(m.codeFromText('https://abscar.github.io/mw4-camo-grind/#squad=abcdefghijklmnopqrstuv'), 'abcdefghijklmnopqrstuv');
	assert.equal(m.codeFromText('hello'), null);
	assert.equal(m.cleanAnswer('**Gold Bar**\n* keep 5\n## Tip'), 'Gold Bar\n• keep 5\nTip');
	assert.match(m.errorText('quota'), /tomorrow/);
});

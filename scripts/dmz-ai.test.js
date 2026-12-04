// The DMZ helper (2026-12-04): the Worker route POST /v1/<code>/ask (squad codes only, a daily cap) and the
// knowledge picker that sends it the right pieces of our own DMZ data. `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoryEnv } from './sync-dev-server.js';
import { route, aiTick, aiConfig } from '../sync-worker/worker.js';
import { contextFor, pickChunks, dmzChunks, words } from '../src/lib/dmzBrain.ts';
import { DMZ_ITEMS, FOB_UPGRADES } from '../src/lib/data/dmzItems.ts';

const { perDay: AI_PER_DAY, rules: AI_RULES } = aiConfig();
const KEY = 'test-key-not-the-real-one-123';
const ASK = 'https://x.test/v1/dmz/ask';

function envWithAi(reply = 'Go to F4.') {
	const env = memoryEnv();
	env.DMZ_KEY = KEY;
	env.calls = [];
	env.AI = { run: async (model, input) => (env.calls.push({ model, input }), { response: reply }) };
	return env;
}
const ask = (env, body, key = KEY) =>
	route(new Request(ASK, { method: 'POST', headers: key === null ? {} : { 'X-Dmz-Key': key }, body: JSON.stringify(body) }), env);

test('dmz helper: only the secret key may ask', async () => {
	const env = envWithAi();
	assert.equal((await ask(env, { question: 'hi' }, null)).status, 403);
	assert.equal((await ask(env, { question: 'hi' }, 'wrong')).status, 403);
	assert.equal((await ask(env, { question: 'hi' }, KEY.slice(0, -1) + 'X')).status, 403);
	// no secret set on the Worker: nobody gets in, not even with an empty key
	const bare = envWithAi();
	delete bare.DMZ_KEY;
	assert.equal((await ask(bare, { question: 'hi' }, '')).status, 403);
	assert.equal(env.calls.length + bare.calls.length, 0);
	// the old squad-code route is gone
	assert.equal((await route(new Request('https://x.test/v1/abcdefghijklmnopqrstuv/ask', { method: 'POST', body: '{}' }), env)).status, 404);
	const pre = await route(new Request(ASK, { method: 'OPTIONS' }), env);
	assert.match(pre.headers.get('Access-Control-Allow-Headers'), /X-Dmz-Key/);
});

test('dmz helper: answers with the rules + notes, caps sizes, slows down', async () => {
	const env = envWithAi('Counting Room Vault is in F4.');
	const res = await ask(env, {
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
	assert.equal((await ask(env, { question: 'again' })).status, 429);
	assert.equal((await route(new Request(ASK, { headers: { 'X-Dmz-Key': KEY } }), env)).status, 405);
	assert.equal((await ask(env, { question: '' })).status, 400);
});

test('dmz helper: a daily cap, new day starts over', async () => {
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

test('dmz chat on the device: shape, caps, kept fields', async () => {
	const m = await import('../src/lib/dmzAi.ts');
	for (const junk of [null, '', '{', '[]', '"x"', 'null']) assert.deepEqual(m.parseAi(junk), m.emptyAi(), String(junk));
	const many = Array.from({ length: 50 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'm' + i }));
	const s = m.parseAi(JSON.stringify({ v: 1, msgs: [...many, { role: 'system', content: 'x' }, { role: 'user', content: '  ' }], later: 7 }));
	assert.equal(s.msgs.length, m.MSG_MAX - 2); // the last 30 lines, minus the 2 bad ones among them
	assert.equal(JSON.parse(m.serializeAi(m.addMsg(s, 'user', 'hi'))).later, 7);
	assert.equal(m.cleanAnswer('**Gold Bar**\n* keep 5\n## Tip'), 'Gold Bar\n• keep 5\nTip');
	assert.match(m.errorText('quota'), /tomorrow/);
	assert.match(m.errorText('no-key'), /new one/);
});

test('dmz secret link: key in the hash, taken out again, only the right key opens', async () => {
	const g = await import('../src/lib/dmzGate.ts');
	const k = 'abcdefghijklmnopqrstuvwx';
	assert.equal(g.keyFromHash('#k=' + k), k);
	assert.equal(g.keyFromHash('#x=1&k=' + k), k);
	assert.equal(g.keyFromHash('#k=short'), null);
	assert.equal(g.keyFromHash(''), null);
	assert.equal(g.hashWithoutKey('#k=' + k), '');
	assert.equal(g.hashWithoutKey('#x=1&k=' + k), '#x=1');
	const want = await g.sha256Hex(k);
	assert.equal(await g.isDmzKey(k, want), true);
	assert.equal(await g.isDmzKey(k + 'y', want), false);
	assert.equal(await g.isDmzKey(k), false, 'a made-up key does not open the real page');
	assert.equal(await g.isDmzKey(null), false);
	assert.match(g.KEY_SHA256, /^[0-9a-f]{64}$/);
});

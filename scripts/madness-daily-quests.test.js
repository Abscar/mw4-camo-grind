// Abscars Madness: daily squad quests in the HQ (mayhem/dailyQuests.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PER_DAY, QUESTS, QUEST_BY_ID, QUEST_NEAR, QUEST_SPOT, claimQuest, cleanQuests, dailyQuests, dayKey, questsOf, stepOf, tickQuests } from '#lib/mayhem/dailyQuests.ts';
import { SPEEDRUN } from '#lib/mayhem/levels.ts';
import { NEAR, ROOM_BY_ID, SPOTS, laddersIn } from '#lib/mayhem/hq.ts';
import { MATE_SPOTS } from '#lib/mayhem/hqWorkshopArt.ts';
import { STEPS } from '#lib/mayhem/holkQuest.ts';
import { ROOF_STAIRS } from '#lib/mayhem/rooftop.ts';

const DAY = '2026-12-08';

test('quest ids are stored: unique, stable, short; every room has a spot', () => {
	const ids = QUESTS.map((q) => q.id);
	assert.equal(new Set(ids).size, ids.length);
	// never rename these (camp.quests holds them)
	for (const id of ['sr-runs3', 'smash-win', 'smash-kos', 'braddah-2', 'clicker-150', 'cave-ore8', 'gym-10', 'loot-300', 'beat-sr3', 'gold-sr1']) assert.ok(QUEST_BY_ID.has(id), id);
	for (const l of SPEEDRUN) assert.ok(QUEST_BY_ID.has(`beat-${l.id}`) && QUEST_BY_ID.has(`gold-${l.id}`), l.id);
	for (const q of QUESTS) {
		assert.ok(q.id.length < 40 && q.todo.length <= 48, q.id);
		assert.ok(q.need > 0 && q.pay > 0 && q.pay <= 500, q.id);
		assert.ok(QUEST_SPOT[q.room], q.room);
		assert.ok(q.who.length > 0 && !q.who.includes('abscar'), q.id);
	}
});

test('a quest mate stands clear of every station, ladder, the bunk mates, the side quest and the fire escape', () => {
	const FLOOR_OF = { war: 0, heli: 0, workshop: 0, sim: 1, gym: 1, club: 1 };
	for (const [room, s] of Object.entries(QUEST_SPOT)) {
		assert.equal(s.f, FLOOR_OF[room], room);
		for (const st of SPOTS) if (st.id === room) assert.ok(Math.abs(st.sx - s.x) > NEAR + QUEST_NEAR, `${room} vs ${st.station}`);
		for (const m of MATE_SPOTS) if (m.f === s.f) assert.ok(Math.abs(m.x - s.x) > 60, `${room} vs bunk mate ${m.x}`);
		for (const h of STEPS) if (h.room === room) assert.ok(Math.abs(h.x - s.x) > 50, `${room} vs holk ${h.id}`);
		if (room === 'heli') assert.ok(Math.abs(ROOF_STAIRS.x - s.x) > 60);
		// not on a ladder hole, inside the room with room to stand
		for (const lx of laddersIn(room)) assert.ok(Math.abs(lx - s.x) > 40, `${room} vs ladder ${lx}`);
		const r = ROOM_BY_ID.get(room);
		assert.ok(s.x > r.x0 + 24 && s.x < r.x1 - 24, room);
	}
});

test('the day picks the same three all day, one speedrun job, never two in a room; other days differ', () => {
	const a = questsOf(DAY).map((q) => q.id);
	assert.deepEqual(questsOf(DAY).map((q) => q.id), a);
	assert.equal(a.length, PER_DAY);
	const qs = questsOf(DAY);
	assert.equal(qs[0].room, 'war');
	assert.equal(new Set(qs.map((q) => q.room)).size, PER_DAY);
	const seen = new Set();
	for (let d = 1; d <= 28; d++) seen.add(questsOf(`2027-02-${String(d).padStart(2, '0')}`).map((q) => q.id).join());
	assert.ok(seen.size > 20, `only ${seen.size} different days`);
});

test('dayKey is the local day (new quests at local midnight)', () => {
	const late = new Date(2026, 11, 8, 23, 59, 30).getTime();
	assert.equal(dayKey(late), '2026-12-08');
	assert.equal(dayKey(late + 60_000), '2026-12-09');
});

test('the mates: three different ones, never the operator you play', () => {
	for (const me of ['abscar', 'phillestar', 'aw', 'meili']) {
		const d = dailyQuests(null, DAY, me);
		assert.equal(d.length, PER_DAY);
		assert.equal(new Set(d.map((x) => x.who)).size, PER_DAY);
		assert.ok(!d.some((x) => x.who === me), me);
		for (const x of d) assert.ok(x.line.length > 0 && x.name.length > 0);
	}
});

test('progress comes from what a write changed; a run under the time counts', () => {
	const q = (kind) => QUESTS.find((x) => x.kind === kind);
	assert.equal(stepOf(q('smashWin'), { knock: { won: 3 } }, { knock: { won: 4 } }), 1);
	assert.equal(stepOf(q('smashKos'), {}, { knock: { kos: 5 } }), 5);
	assert.equal(stepOf(q('braddah'), { brawl: { played: 1 } }, { brawl: { played: 2 } }), 1);
	assert.equal(stepOf(q('clicker'), { clicker: { taps: 10 } }, { clicker: { taps: 50 } }), 40);
	assert.equal(stepOf(q('cave'), { cave: { mined: ['a'] } }, { cave: { mined: ['a', 'b', 'c'] } }), 2);
	assert.equal(stepOf(q('gym'), { gym: { reps: 4 } }, { gym: { reps: 5 } }), 1);
	assert.equal(stepOf(q('loot'), { cash: 100 }, { cash: 160 }), 60);
	// spending (going down) never counts backwards
	assert.equal(stepOf(q('loot'), { cash: 160 }, { cash: 100 }), 0);
	const beat = QUEST_BY_ID.get('beat-sr3');
	assert.equal(stepOf(beat, {}, {}, { id: 'sr3', time: beat.time }), 1);
	assert.equal(stepOf(beat, {}, {}, { id: 'sr3', time: beat.time + 0.01 }), 0);
	assert.equal(stepOf(beat, {}, {}, { id: 'sr4', time: 1 }), 0);
	assert.equal(stepOf(q('srRuns'), {}, {}, { id: 'sr9', time: 60 }), 1);
	assert.equal(stepOf(q('srRuns'), {}, {}, { id: 'c1l1', time: 60 }), 0);
});

test('tick, finish, claim once; a new day starts fresh', () => {
	const today = questsOf(DAY);
	// push every one of today's quests to done with the matching change
	let save = null;
	for (const q of today) {
		const big = 1e5;
		const prev = { cash: 0, knock: { won: 0, kos: 0 }, brawl: { played: 0 }, clicker: { taps: 0 }, cave: { mined: [] }, gym: { reps: 0 } };
		const next = { cash: big, knock: { won: big, kos: big }, brawl: { played: big }, clicker: { taps: big }, cave: { mined: Array(50).fill('x') }, gym: { reps: big } };
		const run = q.level ? { id: q.level, time: 1 } : q.kind === 'srRuns' ? { id: 'sr1', time: 1 } : null;
		for (let i = 0; i < q.need; i++) save = tickQuests(save, DAY, prev, next, run) ?? save;
	}
	for (const q of today) assert.equal(save.prog[q.id], q.need, q.id);
	// nothing changed = nothing to write
	assert.equal(tickQuests(save, DAY, { cash: 5 }, { cash: 5 }), null);
	const d = dailyQuests(save, DAY, 'abscar');
	assert.ok(d.every((x) => x.done && !x.got));
	const first = claimQuest(save, today[0].id, DAY);
	assert.equal(first.pay, today[0].pay);
	assert.equal(claimQuest(first.state, today[0].id, DAY).pay, 0);
	assert.ok(dailyQuests(first.state, DAY, 'abscar')[0].got);
	// not today's / not done: no pay
	const other = QUESTS.find((q) => !today.includes(q));
	assert.equal(claimQuest({ day: DAY, prog: { [other.id]: 999 }, got: [] }, other.id, DAY).pay, 0);
	assert.equal(claimQuest(null, today[1].id, DAY).pay, 0);
	// the next day: fresh, and the first write stores the new day
	const fresh = cleanQuests(first.state, '2026-12-09');
	assert.deepEqual([fresh.prog, fresh.got], [{}, []]);
	assert.equal(tickQuests(first.state, '2026-12-09', {}, {})?.day, '2026-12-09');
});

test('junk in the save is cleaned, unknown fields kept', () => {
	const s = cleanQuests({ day: DAY, prog: { a: -3, b: 'x', c: 4.7, d: 1e12 }, got: ['a', 'a', 7], extra: 1 }, DAY);
	assert.deepEqual(s.prog, { c: 4, d: 1_000_000 });
	assert.deepEqual(s.got, ['a']);
	assert.equal(s.extra, 1);
	assert.deepEqual(cleanQuests([1, 2], DAY).prog, {});
	assert.deepEqual(cleanQuests('junk', DAY).got, []);
});

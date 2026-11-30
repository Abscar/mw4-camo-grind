// Abscars Madness speedruns: level times in hundredths and the squad's board (src/lib/mayhem/speedrun.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardFor, cleanTimes, fmtDiff, fmtRun, MAX_CS, mergeTimes, recordCount, timesFrom, toCs } from '../src/lib/mayhem/speedrun.ts';
import { fromSquadWire, makeMemberId, memberEntry, toSquadWire } from '../src/lib/squad-codec.ts';

test('formats runs and gaps', () => {
	assert.equal(fmtRun(8346), '1:23.46');
	assert.equal(fmtRun(372500), '62:05.00');
	assert.equal(fmtRun(905), '0:09.05');
	assert.equal(fmtDiff(-124), '−1.24');
	assert.equal(fmtDiff(30), '+0.30');
	assert.equal(fmtDiff(6512), '+1:05.12');
	assert.equal(toCs(83.456), 8346);
});

test('level records → times: old whole seconds and new hundredths, only cleared levels', () => {
	const t = timesFrom({ o1: { clear: 1, best: 61 }, o2: { clear: 1, best: 47.31 }, o3: { best: 20 }, o4: { clear: 1 } });
	assert.deepEqual(t, { o1: 6100, o2: 4731 });
	assert.equal(timesFrom({}), undefined);
});

test('clean: bad entries dropped one by one, slow ones clamped (never the whole record)', () => {
	const t = cleanTimes({ o1: 4731.4, o2: 'x', 'BAD ID': 5000, o3: 10, o4: 99999999, o5: NaN });
	assert.deepEqual(t, { o1: 4731, o4: MAX_CS });
	assert.equal(cleanTimes([1, 2]), undefined);
	assert.equal(cleanTimes(null), undefined);
});

test('merge keeps the faster time per level', () => {
	assert.deepEqual(mergeTimes({ o1: 5000, o2: 7000 }, { o1: 4800, o3: 9000 }), { o1: 4800, o2: 7000, o3: 9000 });
	assert.deepEqual(mergeTimes(undefined, { o1: 1000 }), { o1: 1000 });
});

test('board: fastest first, ties share a place, gaps to the record', () => {
	const runners = [
		{ id: 'a', name: 'Abscar', mine: true, times: { o1: 5000 } },
		{ id: 'b', name: 'Phillestar', mine: false, times: { o1: 4800, o2: 3000 } },
		{ id: 'c', name: 'Ingman', mine: false, times: { o1: 5000 } },
		{ id: 'd', name: 'AW', mine: false }
	];
	const b = boardFor('o1', runners);
	assert.deepEqual(b.map((r) => [r.name, r.place, r.gap]), [['Phillestar', 1, 0], ['Abscar', 2, 200], ['Ingman', 2, 200]]);
	assert.deepEqual(boardFor('zz', runners), []);
	assert.deepEqual(recordCount(['o1', 'o2'], runners).map((r) => [r.name, r.n]), [['Phillestar', 2]]);
});

test('the squad doc carries madTimes and keeps them through a round trip', () => {
	const id = makeMemberId();
	const me = { id, name: 'Abscar', op: 'abscar' };
	const entry = memberEntry(me, { weapons: {}, mastery: {}, prestige: {} }, 1_800_000_000_000, false, { madTimes: { o1: 4731 } });
	assert.deepEqual(entry.madTimes, { o1: 4731 });
	const doc = fromSquadWire(JSON.parse(JSON.stringify(toSquadWire({ members: { [id]: entry } }))));
	assert.deepEqual(doc?.members[id].madTimes, { o1: 4731 });
});

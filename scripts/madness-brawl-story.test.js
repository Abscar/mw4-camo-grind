// Madness Brawl's story mode (src/lib/mayhem/brawlStory.ts): the five chapters, unlocking, pay and the saved state.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_BRAWL, STORY, STORY_PAY, cleanBrawl, hasBelt, isOpen, nextChapter, recordFight } from '../src/lib/mayhem/brawlStory.ts';
import { BRAWL_DIFFS, SKILL } from '../src/lib/mayhem/fight.ts';
import { LOOKS } from '../src/lib/mayhem/painter.ts';

test('five chapters with unique ids, real foes and short words', () => {
	assert.equal(STORY.length, 5);
	assert.equal(new Set(STORY.map((c) => c.id)).size, STORY.length);
	for (const c of STORY) {
		assert.ok(SKILL[c.foe], `${c.id} fights like a known kind`);
		assert.ok(LOOKS[c.foe], `${c.id} looks like a known kind`);
		assert.ok(BRAWL_DIFFS.includes(c.diff));
		assert.ok(c.secs === 0 || c.secs >= 30);
		assert.ok(c.name.length <= 18, `${c.id} name fits the health bar`);
		assert.ok(c.intro.length >= 1 && c.intro.length <= 3);
		assert.ok(c.pay > 0);
	}
	// gets harder (never easier) the further you go
	const rank = (d) => BRAWL_DIFFS.indexOf(d);
	for (let i = 1; i < STORY.length; i++) assert.ok(rank(STORY[i].diff) >= rank(STORY[i - 1].diff));
	assert.equal(STORY_PAY, STORY.reduce((a, c) => a + c.pay, 0));
});

test('only the next chapter is open; winning opens the one after', () => {
	let s = cleanBrawl(null);
	assert.equal(nextChapter(s), 0);
	assert.ok(isOpen(s, 0));
	assert.ok(!isOpen(s, 1));
	s = recordFight(s, STORY[0].id, false, false).state;
	assert.equal(nextChapter(s), 0, 'a loss opens nothing');
	assert.equal(s.played, 1);
	const r = recordFight(s, STORY[0].id, true, false);
	assert.equal(r.pay, STORY[0].pay);
	assert.ok(r.first);
	assert.ok(isOpen(r.state, 1));
	assert.equal(nextChapter(r.state), 1);
});

test('a chapter pays only the first time; perfect is kept; the belt comes with the last', () => {
	let s = { ...NO_BRAWL, won: [], perfect: [] };
	let total = 0;
	let belts = 0;
	for (const c of STORY) {
		const r = recordFight(s, c.id, true, c.id === 'bs-3');
		total += r.pay;
		if (r.belt) belts++;
		s = r.state;
	}
	assert.equal(total, STORY_PAY);
	assert.equal(belts, 1);
	assert.ok(hasBelt(s));
	assert.equal(nextChapter(s), STORY.length);
	assert.deepEqual(s.perfect, ['bs-3']);
	const again = recordFight(s, 'bs-1', true, true);
	assert.equal(again.pay, 0);
	assert.ok(!again.belt, 'the belt is only won once');
	assert.ok(again.state.perfect.includes('bs-1'));
	// an unknown chapter id counts as played, nothing else
	const odd = recordFight(s, 'nope', true, true);
	assert.equal(odd.pay, 0);
	assert.equal(odd.state.played, s.played + 1);
});

test('cleanBrawl drops junk field by field and keeps unknown fields', () => {
	assert.deepEqual(cleanBrawl('x'), { won: [], perfect: [], played: 0 });
	assert.deepEqual(cleanBrawl([1, 2]), { won: [], perfect: [], played: 0 });
	const s = cleanBrawl({ won: ['bs-1', 'bs-1', 3, '', 'bs-9'], perfect: 'no', played: -4, future: { a: 1 } });
	assert.deepEqual(s.won, ['bs-1', 'bs-9']);
	assert.deepEqual(s.perfect, []);
	assert.equal(s.played, 0);
	assert.deepEqual(s.future, { a: 1 });
	assert.equal(cleanBrawl({ played: 1e12 }).played, 1e7, 'clamped, not dropped');
});

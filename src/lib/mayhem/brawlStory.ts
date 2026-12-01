/**
 * Madness Brawl's story mode (2026-12-01, the user: "gör ett litet snabbt story mode till Madness Brawl"): five
 * fights in a row in the Brawl Club's ring (hq.ts room `club`), each against a tougher fighter, a few lines from the
 * coach before and after. Beat one to open the next; beating the champion wins the Madness Belt. Each fight pays its
 * cash the first time you win it. Our own characters (they wear the game's enemy looks, painter.ts LOOKS).
 * Pure: no DOM; BrawlStory.svelte runs a chapter, MadnessBrawlClub.svelte shows the ladder, tests in
 * scripts/madness-brawl-story.test.js. Saved in the Madness save as `camp.brawl` (unknown fields kept).
 */
import type { BrawlDiff } from './fight.ts';

export interface Chapter {
	/** stored in saves: never rename or reuse */
	id: string;
	/** the enemy kind they fight like and look like (fight.ts SKILL, painter.ts LOOKS) */
	foe: string;
	diff: BrawlDiff;
	/** round time in seconds (0 = no clock) */
	secs: number;
	/** their ring name (on the health bar) */
	name: string;
	/** a word under the name on the ladder */
	title: string;
	/** the coach before the fight, then what they shout at you */
	intro: string[];
	taunt: string;
	/** the coach after a win / a loss */
	win: string;
	lose: string;
	/** cash the first time you win it */
	pay: number;
}

export const STORY_TITLE = 'Road to the Belt';
export const STORY_PROLOGUE = 'Nobody in the underground circuit has heard of Abscar. Five fights, one belt. Let\'s change that.';
export const STORY_EPILOGUE = 'The Madness Belt is yours. The whole basement chants your name. Coach says it\'s the best night of his life.';
export const COACH = 'COACH';

export const STORY: readonly Chapter[] = [
	{
		id: 'bs-1',
		foe: 'random',
		diff: 'easy',
		secs: 60,
		name: 'GLASS JAW GARY',
		title: 'The warm-up',
		intro: ['First fight. Gary talks big, but he folds if you breathe on him.', 'Jab, jab, heavy. Keep it simple.'],
		taunt: 'They let robots fight now? I\'ll scrap you for parts!',
		win: 'Told you. Glass jaw. The crowd noticed you though.',
		lose: 'Gary?! Shake it off. Hold back to block and go again.',
		pay: 150
	},
	{
		id: 'bs-2',
		foe: 'shotty',
		diff: 'normal',
		secs: 60,
		name: 'THE DOORMAN',
		title: 'Never lets anyone in',
		intro: ['The Doorman rushes in and swings wild.', 'Block the first hit, then punish him. Low kicks break his rhythm.'],
		taunt: 'Name\'s not on the list. You\'re not getting in.',
		win: 'He\'s still counting the stars. Next one is smarter.',
		lose: 'He rushed you. Hold back, let him swing, then hit back.',
		pay: 250
	},
	{
		id: 'bs-3',
		foe: 'camper',
		diff: 'normal',
		secs: 60,
		name: 'TORTOISE',
		title: 'The wall',
		intro: ['Tortoise blocks everything. Punches just bounce off.', 'Throw him (punch + kick together). A throw goes right through a guard.'],
		taunt: 'Go on. Hit me. I\'ll wait.',
		win: 'You cracked the shell! Half the club bet against you.',
		lose: 'Stop punching his guard. Throw him, or go low when he blocks high.',
		pay: 350
	},
	{
		id: 'bs-4',
		foe: 'sweat',
		diff: 'hard',
		secs: 60,
		name: 'SWEATLORD',
		title: 'Plays this every night',
		intro: ['Sweatlord knows every combo and never stops pressing.', 'Don\'t button-mash. Block, wait for a whiff, then go for the uppercut juggle.'],
		taunt: 'I\'ve got ten thousand hours in this ring. You\'ve got ten minutes.',
		win: 'You out-sweated the Sweatlord. Only the champ is left.',
		lose: 'He punishes every mistake. Fewer buttons, more blocking.',
		pay: 500
	},
	{
		id: 'bs-5',
		foe: 'jugg',
		diff: 'hard',
		secs: 90,
		name: 'BIG BERTHA',
		title: 'The champion',
		intro: ['The champion. Armoured, slow, and every hit feels like a car.', 'Stay out of reach, dash in, hit, dash out. Save your Rage for the end.'],
		taunt: 'Nobody takes my belt. Nobody.',
		win: 'THE BELT IS YOURS! Abscar, champion of the Madness Brawl!',
		lose: 'Close! Dash in and out. Don\'t trade hits with her.',
		pay: 1000
	}
];

export const CHAPTER_BY_ID = new Map(STORY.map((c) => [c.id, c]));
/** cash for the whole story, first time through */
export const STORY_PAY = STORY.reduce((a, c) => a + c.pay, 0);

export interface BrawlSave {
	/** chapter ids you have beaten (in any order; unknown ids are kept for newer pages) */
	won: string[];
	/** chapter ids you won with a PERFECT K.O. */
	perfect: string[];
	/** fights played in story mode (wins + losses) */
	played: number;
	[k: string]: unknown;
}
export const NO_BRAWL: BrawlSave = { won: [], perfect: [], played: 0 };

const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 40))].slice(0, 200) : []);

/** a stored `camp.brawl` made safe (junk dropped field by field, unknown fields kept) */
export function cleanBrawl(raw: unknown): BrawlSave {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...NO_BRAWL, won: [], perfect: [] };
	const r = raw as Record<string, unknown>;
	const played = typeof r.played === 'number' && Number.isFinite(r.played) && r.played > 0 ? Math.min(Math.floor(r.played), 1e7) : 0;
	return { ...r, won: ids(r.won), perfect: ids(r.perfect), played };
}

/** the first chapter not won yet (STORY.length = all done) */
export function nextChapter(s: BrawlSave): number {
	const i = STORY.findIndex((c) => !s.won.includes(c.id));
	return i < 0 ? STORY.length : i;
}
/** a chapter is open when every one before it is won */
export function isOpen(s: BrawlSave, i: number): boolean {
	return i >= 0 && i < STORY.length && STORY.slice(0, i).every((c) => s.won.includes(c.id));
}
export const hasBelt = (s: BrawlSave) => STORY.every((c) => s.won.includes(c.id));

/** after a fight: the new save and the cash it pays (only the first win of a chapter pays) */
export function recordFight(s: BrawlSave, id: string, won: boolean, perfect: boolean): { state: BrawlSave; pay: number; first: boolean; belt: boolean } {
	const ch = CHAPTER_BY_ID.get(id);
	const state: BrawlSave = { ...s, won: [...s.won], perfect: [...s.perfect], played: Math.min(s.played + 1, 1e7) };
	if (!ch || !won) return { state, pay: 0, first: false, belt: false };
	const first = !state.won.includes(id);
	const hadBelt = hasBelt(s);
	if (first) state.won.push(id);
	if (perfect && !state.perfect.includes(id)) state.perfect.push(id);
	return { state, pay: first ? ch.pay : 0, first, belt: !hadBelt && hasBelt(state) };
}

/**
 * The season countdown (SeasonStrip, under the news radar; 2026-11-11, the user's pick from a
 * brainstorm). A dated SNAPSHOT: refresh it when Activision posts a date (the Season 1 Reloaded blog
 * should bring the mid-season dates), or when the user asks ("uppdatera").
 *
 * Checked 2026-11-11, re-checked 2026-11-12 (Wager Match started; nothing else moved) and 2026-12-01
 * (Wager Match ends 2 Dec, so it left the strip; Reloaded expected 3 Dec; Ranked Play in Season 2). Only the Season 1 start is official. callofduty.com couldn't be read directly,
 * so "official" = Activision's own wording as quoted by Impulse Gamer, timesaver.gg and GamerFuzion.
 * Everything not announced is `verified: false` with where the guess comes from, so the page marks it.
 * Dates are whole days ("YYYY-MM-DD", the viewer's calendar): no source gives times for the guesses.
 */

import type { Fact } from './weapons.ts';

export const SEASON_CHECKED = '2026-12-01';

export interface SeasonInfo {
	name: string;
	/** First day, "YYYY-MM-DD". */
	start: string;
	/** Last day ("YYYY-MM-DD"), and how sure we are about it. */
	end: string;
	endFact: Fact;
}

export const SEASON: SeasonInfo = {
	name: 'Season 1',
	// 6 Nov 2026, 00:00 ET = 06:00 Swedish time (callofduty.com Season 1 blog, 28 Oct, via timesaver.gg / GamerFuzion)
	start: '2026-11-06',
	end: '2027-01-06',
	endFact: {
		text: 'Season 1 ends',
		verified: false,
		note: 'Estimate: ggseason.com (7 Nov), from past season lengths. Activision hasn’t announced the end, and newer estimates run later (8 to 28 Jan; timesaver, 27 Nov). The Battle Pass catch-up runs to day 50 (25 Dec), so it lasts at least until then.'
	}
};

/**
 * What's coming that matters for the grind, in the order shown. `on` ("YYYY-MM-DD") when a date is
 * known: the strip counts down to it, or says it's on once the day has come. Without `on`, `when`.
 */
export interface SeasonEvent {
	id: string;
	name: string;
	on?: string;
	when?: string;
	fact: Fact;
}

export const SEASON_EVENTS: SeasonEvent[] = [
	{
		id: 'reloaded',
		name: 'Season 1 Reloaded',
		on: '2026-12-03',
		fact: {
			text: 'Mid-season update',
			verified: false,
			note: 'Not announced by Activision. The in-game Battle Pass Bonus Rewards countdown ends 2 Dec 10 PM PT = 3 Dec 07:00 Swedish time (timesaver, unplayed, iggm), and Infinity Ward wrote around 25 Nov that they’d “be back next week with Season 1 Reloaded”.'
		}
	},
	{
		id: 'newGuns',
		name: 'JAK 12 + ZLR Talonhawk',
		when: 'later in Season 1',
		fact: {
			text: 'Two more weapons to grind',
			verified: true,
			note: 'Activision’s Season 1 blog: “Later in the season, gain access to the full-auto JAK 12 Shotgun and the … ZLR Talonhawk” (in-season event rewards). Which event: not announced.'
		}
	},
	{
		id: 'doubleXp',
		name: 'Double Weapon XP',
		when: 'none announced yet',
		fact: {
			text: 'No event announced',
			verified: true,
			note: 'Nothing announced for December as of 1 Dec. Two have run: 13–16 Nov and 25–30 Nov (Double XP + Double Weapon XP, announced on X by Infinity Ward / Call of Duty). Joint Fire gives an XP boost for 24 hours every Friday of Season 1.'
		}
	},
	{
		id: 'ranked',
		name: 'Ranked Play',
		when: 'Season 2',
		fact: {
			text: 'Multiplayer and Warzone',
			verified: true,
			note: 'Infinity Ward’s weekly update, 11 Nov: “Ranked for Warzone and multiplayer will be coming in Season 2” (quoted by timesaver, Insider Gaming, unplayed). No day given.'
		}
	}
];

/** "YYYY-MM-DD" → a day number (days since 1970 on the viewer's calendar), so day counts ignore clock times. */
export function dayNumber(isoDay: string): number {
	const [y, m, d] = isoDay.split('-').map(Number);
	return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Today's day number on the viewer's calendar. */
export function today(now: Date): number {
	return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}

export interface SeasonView {
	/** 1 on the first day. */
	day: number;
	/** Days in the season, first and last day included. */
	length: number;
	/** Days until the last day (0 on it), never below 0. */
	daysLeft: number;
	/** How far through the season, 0–1. */
	share: number;
	ended: boolean;
}

export function seasonView(nowDay: number, s: SeasonInfo = SEASON): SeasonView {
	const start = dayNumber(s.start);
	const end = dayNumber(s.end);
	const length = end - start + 1;
	const day = nowDay - start + 1;
	return {
		day,
		length,
		daysLeft: Math.max(0, end - nowDay),
		share: Math.max(0, Math.min(1, day / length)),
		ended: nowDay > end
	};
}

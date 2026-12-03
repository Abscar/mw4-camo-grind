/**
 * The season countdown (SeasonStrip, under the news radar; 2026-11-11, the user's pick from a
 * brainstorm). A dated SNAPSHOT: refresh it when Activision posts a date (the Season 1 Reloaded blog
 * should bring the mid-season dates), or when the user asks ("uppdatera").
 *
 * Checked 2026-11-11, re-checked 2026-11-12 (Wager Match started; nothing else moved) and 2026-12-01
 * (Wager Match ends 2 Dec, so it left the strip; Reloaded expected 3 Dec; Ranked Play in Season 2) and 2026-12-03
 * (Reloaded came 2 Dec, read in Activision's own Reloaded blog + patch notes in the browser: JAK 12 + ZLR
 * Talonhawk are out, War on Christmas dates, Ranked Preseason coming soon). The Season 1 end is still a guess. Before 3 Dec callofduty.com
 * couldn't be read directly, so "official" there = Activision's wording as quoted by Impulse Gamer,
 * timesaver.gg and GamerFuzion.
 * Everything not announced is `verified: false` with where the guess comes from, so the page marks it.
 * Dates are whole days ("YYYY-MM-DD", the viewer's calendar): no source gives times for the guesses.
 */

import type { Fact } from './weapons.ts';

export const SEASON_CHECKED = '2026-12-03';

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
		id: 'tinyMaps',
		name: 'Stairway + Hallway',
		on: '2026-12-04',
		fact: {
			text: 'Two tiny Multiplayer maps (fast kills)',
			verified: true,
			note: 'Activision’s Season 1 Reloaded blog (1 Dec), War on Christmas Scheduled Operations: “December 4: two tiny maps drop into Multiplayer: Stairway, Hallway”.'
		}
	},
	{
		id: 'snowModes',
		name: 'Stay Frosty + Snowball Fight',
		on: '2026-12-09',
		fact: {
			text: 'Two limited-time Multiplayer modes',
			verified: true,
			note: 'Activision’s Season 1 Reloaded blog (1 Dec), War on Christmas Scheduled Operations: “December 9: Stay Frosty and Snowball Fight” arrive in Multiplayer.'
		}
	},
	{
		id: 'newGuns',
		name: 'JAK 12 + ZLR Talonhawk',
		when: 'out now: free in the War on Christmas Event Pass',
		fact: {
			text: 'Two more weapons to grind',
			verified: true,
			note: 'Activision’s Season 1 Reloaded blog (1 Dec) and patch notes (2 Dec): both are free-track rewards in the War on Christmas Event Pass (earn XP in any mode), live since 2 Dec. The event runs to about 5 Jan (Gamerant, Dexerto).'
		}
	},
	{
		id: 'doubleXp',
		name: 'Double Weapon XP',
		when: 'none announced yet',
		fact: {
			text: 'No event announced',
			verified: true,
			note: 'Nothing announced for December as of 3 Dec. Two have run: 13–16 Nov and 25–30 Nov. The War on Christmas free track has a 1-hour Double XP token, and Joint Fire gives an XP boost for 24 hours every Friday of Season 1 (Activision, 2 Dec).'
		}
	},
	{
		id: 'ranked',
		name: 'Ranked Play',
		when: 'Preseason coming soon',
		fact: {
			text: 'Multiplayer, CDL rules',
			verified: true,
			note: 'Activision’s 2 Dec patch notes list “Ranked Preseason (CDL Moshpit)” under Coming Soon: 4v4 Hardpoint, Search and Destroy and Hijack, friendly fire on, no day given. Infinity Ward said full Ranked comes in Season 2 (11 Nov).'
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

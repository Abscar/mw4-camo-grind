/**
 * The story levels (chapters 1–3 + the secret bonus levels) are put away for now (Abscar, 2026-12-05: "banorna suger,
 * tråkigt och enformigt"; he wants new levels with a free feeling: infiltrate a base, sneak, parkour, climbing,
 * minigames, jokes). Only the speedrun levels, the bootcamp and the home run are playable.
 *
 * Nothing is deleted: every story level still lives in levels.ts (LEVELS / BONUS) with its pictures, records and
 * tests, so they can be looked at, reused or brought back. Bring them back = set this to true.
 * While it is false the basic moves (double jump, dash, dash jump, wall jump) are known from the start, since
 * clearing levels 1-1 to 1-4 used to teach them (skills.ts basicFrom).
 */
export const STORY_ON = false;

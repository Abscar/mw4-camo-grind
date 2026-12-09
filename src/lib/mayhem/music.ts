/**
 * Abscars Madness: the background music (2026-12-03, the user: "fixa lite musik till spelet": lo-fi in the HQ, slowed
 * hardtekk on the highway, one song per chapter in the missions, boss music in Braddah). Every song is made in
 * ElevenLabs Music (instrumental; prompts in ritningar/till-designer/43-spelmusik/LÄS-MIG.txt) and lives in
 * assets/mayhem/musik/<file>.mp3. This is the pure part: the songs with their level and loop (whole bars, measured
 * like the title song's), and which song goes with what is on screen (trackFor). musicPlayer.ts plays them.
 * The title menu keeps its own song (titleMusic.ts). scripts/madness-music.test.js.
 */

export interface Track {
	/** assets/mayhem/musik/<file>.mp3 */
	file: string;
	/** loudness, 0 … 1 (music sits under the game's sounds) */
	vol: number;
	/** plays from 0, then repeats loopStart → loopEnd (s, whole bars) */
	loopStart: number;
	loopEnd: number;
}

export const TRACKS = {
	/** the HQ: lo-fi chill */
	// (levels even out how loud the files are: the highway file is the loudest, the boss file the quietest)
	/** the HQ: lo-fi chill ("Midnight Hideout", 78 BPM, 16 bars) */
	hq: { file: 'hq', vol: 0.28, loopStart: 6.575, loopEnd: 55.812 },
	/** the highway (a drive, the car run): slowed hardtekk ("Empty Motorway", 125 BPM, 24 bars) */
	highway: { file: 'motorvag', vol: 0.28, loopStart: 7.724, loopEnd: 53.804 },
	/** the missions: one song per chapter ("Office Heist Shuffle" 112 BPM, "Night Ascent" 128, "War Room Protocol" 140) */
	ch1: { file: 'kapitel-1', vol: 0.27, loopStart: 10.743, loopEnd: 53.6 },
	ch2: { file: 'kapitel-2', vol: 0.25, loopStart: 9.468, loopEnd: 54.472 },
	ch3: { file: 'kapitel-3', vol: 0.26, loopStart: 13.786, loopEnd: 54.92 },
	/** the speedrun levels: running, parkour ("Skyline Ascent", 128 BPM, 20 bars; the user 2026-12-09: "passade jävligt bra till speedrun-banorna") */
	speedrun: { file: 'speedrun', vol: 0.24, loopStart: 18.783, loopEnd: 56.295 },
	/** inside Skeddbar: smoky late-night lo-fi ("Smoke Room Loop", the HQ prompt's other take, 78 BPM, 12 bars; the user 2026-12-09) */
	skeddbar: { file: 'skeddbar', vol: 0.24, loopStart: 18.496, loopEnd: 55.414 },
	/** Braddah (a brawl in a level, the story, practice): boss music ("Final Duel", 142 BPM) */
	boss: { file: 'boss', vol: 0.36, loopStart: 13.544, loopEnd: 54.104 }
} as const satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;
export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];
/** cross-fade at a loop's seam (s) */
export const SEAM = 0.08;

/** what is on screen right now, as far as the music cares */
export interface Scene {
	/** the game's screen: the HQ ('menu'), a level ('play'), a result ('done') */
	screen: 'menu' | 'play' | 'done';
	/** a Braddah fight is up (in a level, the story, practice) */
	fight: boolean;
	/** driving on the highway: a trip, or the car run in a level */
	road: boolean;
	/** another full-screen game without a song of its own covers everything (Super Snapa Smash) */
	silent: boolean;
	/** the chapter of the level being played; null = not a mission (Simulation room, Cave, Run Home, Boot Camp, a made level) */
	chapter: number | null;
	/** walking around inside Skeddbar (a trip's place) */
	bar?: boolean;
	/** the level being played is a speedrun level (they all share one song) */
	speedrun?: boolean;
}

/** the song for what is on screen; null = quiet */
export function trackFor(s: Scene): TrackId | null {
	if (s.fight) return 'boss';
	if (s.road) return 'highway';
	if (s.silent) return null;
	if (s.bar) return 'skeddbar';
	if (s.screen === 'menu') return 'hq';
	if (s.screen === 'play' && s.speedrun) return 'speedrun';
	if (s.screen !== 'play' || s.chapter === null) return null;
	const id = `ch${s.chapter}`;
	return id in TRACKS ? (id as TrackId) : null;
}

/** where in a song you are after `elapsed` seconds of playing from `from` (the intro once, then the loop over and over) */
export function trackPos(t: Track, elapsed: number, from = 0): number {
	const at = from + Math.max(0, elapsed);
	if (at < t.loopEnd) return at;
	const len = t.loopEnd - t.loopStart;
	return len > 0 ? t.loopStart + ((at - t.loopEnd) % len) : 0;
}

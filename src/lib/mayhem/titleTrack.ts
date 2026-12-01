/**
 * The title menu's song (2026-12-01, the user: "generera någon hardtekk låt som kan spelas i menyn o så kan du matcha
 * dunkk"): "Motorway Rumble", made in ElevenLabs Music (instrumental, 1:00), assets/mayhem/menu/motorway-rumble.mp3.
 * Measured in headless Edge (ritningar/till-designer/23-meny-musik/LÄS-MIG.txt): 160 BPM, the first kick at 0.328 s,
 * a clean 32-bar loop from 9.328 s to 57.328 s. The car's bass dips (TitleDrive.svelte) follow these kicks.
 * Pure, so the tests can run it (scripts/madness-title-track.test.js).
 */

export const TRACK = {
	bpm: 160,
	/** seconds to the first kick */
	first: 0.328,
	/** the loop: plays from 0, then repeats loopStart → loopEnd (whole bars, so the kicks stay on the grid) */
	loopStart: 9.328,
	loopEnd: 57.328,
	/** cross-fade at the seam (s) */
	xfade: 0.08
} as const;

export const BEAT = 60 / TRACK.bpm;

/** where in the song you are after `elapsed` seconds of playing (the intro once, then the loop over and over) */
export function songPos(elapsed: number): number {
	if (!(elapsed > 0)) return 0;
	if (elapsed < TRACK.loopEnd) return elapsed;
	const len = TRACK.loopEnd - TRACK.loopStart;
	return TRACK.loopStart + ((elapsed - TRACK.loopEnd) % len);
}

/** the beat at song position `pos`: its number (counted from the first kick; -1 before it) and how far into it (0–1) */
export function beatAt(pos: number): { n: number; phase: number } {
	const p = pos - TRACK.first;
	if (p < 0) return { n: -1, phase: (p + BEAT) / BEAT };
	const n = Math.floor(p / BEAT);
	return { n, phase: p / BEAT - n };
}

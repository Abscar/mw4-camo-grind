/**
 * Abscars Madness' save file (2026-11-30, the user: "after finishing a level or a simulation or anything, an
 * autosave, and a manual save button too"). The game already writes every change to its own keys at once; this is a
 * checkpoint on top: one bundle of every Madness key (`SAVE_KEY`, the one before it kept as `PREV_KEY`), written
 * after every finished run, after shopping / customizing, on Save, and when the game closes. If a Madness key
 * can no longer be read, `recover` puts back the copy from the save file (the broken text is kept aside first).
 * Pure apart from the Storage it is handed, so the tests run it with a fake one.
 */

export const SAVE_KEY = 'mw4-camo-grind:madness-save';
export const PREV_KEY = 'mw4-camo-grind:madness-save-prev';

/** every key the game keeps (never rename these: they are what older saves hold) */
export const MADNESS_KEYS = [
	'mw4-camo-grind:mayhem',
	'mw4-camo-grind:madness-outfit',
	'mw4-camo-grind:madness-sim-presets',
	'mw4-camo-grind:holk-quest',
	'mw4-camo-grind:brawl-pin',
	'mw4-camo-grind:brawl-guide',
	'mw4-camo-grind:knock-guide',
	'mw4-camo-grind:knock-setup',
	'mw4-camo-grind:madness-trips',
	// the police's wanted level on the drives (MadnessTrip HEAT_KEY, 2026-12-09)
	'mw4-camo-grind:madness-heat',
	'mw4-camo-grind:madness-op',
	// the Level maker's own levels (levelMaker.ts MADE_KEY, 2026-12-02)
	'mw4-camo-grind:madness-levels',
	// the Posing studio's moves (moves.ts MOVES_KEY, 2026-12-09)
	'mw4-camo-grind:madness-moves',
	// the record button's takes (takes.ts) and the Director's scenes (scenes.ts), 2026-12-09
	'mw4-camo-grind:madness-takes',
	// the feel sliders (feel.ts) and the Textbook (textbook.ts), 2026-12-09
	'mw4-camo-grind:madness-feel',
	'mw4-camo-grind:madness-textbook',
	'mw4-camo-grind:madness-scenes'
] as const;
/** the keys that hold JSON (a broken one is something we can notice and mend) */
const JSON_KEYS = new Set<string>(['mw4-camo-grind:mayhem', 'mw4-camo-grind:madness-outfit', 'mw4-camo-grind:madness-sim-presets', 'mw4-camo-grind:knock-setup', 'mw4-camo-grind:madness-trips', 'mw4-camo-grind:madness-levels', 'mw4-camo-grind:madness-moves', 'mw4-camo-grind:madness-takes', 'mw4-camo-grind:madness-scenes', 'mw4-camo-grind:madness-feel', 'mw4-camo-grind:madness-textbook']);

export type SaveWhy = 'auto' | 'manual';
export interface SaveFile {
	v: 1;
	/** ms since 1970 */
	at: number;
	why: SaveWhy;
	data: Record<string, string>;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const readable = (raw: string) => {
	try {
		JSON.parse(raw);
		return true;
	} catch {
		return false;
	}
};

export function makeSave(store: Store, why: SaveWhy, now: number): SaveFile {
	const data: Record<string, string> = {};
	for (const k of MADNESS_KEYS) {
		const v = store.getItem(k);
		// never bundle a broken key: the last good copy in the save file is worth more
		if (v !== null && (!JSON_KEYS.has(k) || readable(v))) data[k] = v;
	}
	return { v: 1, at: now, why, data };
}

export function parseSave(raw: string | null): SaveFile | null {
	if (!raw) return null;
	try {
		const s = JSON.parse(raw);
		if (!s || typeof s !== 'object' || s.v !== 1 || typeof s.at !== 'number' || !s.data || typeof s.data !== 'object') return null;
		const data: Record<string, string> = {};
		for (const k of MADNESS_KEYS) if (typeof s.data[k] === 'string') data[k] = s.data[k];
		return { v: 1, at: s.at, why: s.why === 'manual' ? 'manual' : 'auto', data };
	} catch {
		return null;
	}
}

/** write a checkpoint (the last one moves to PREV_KEY); the time it was saved, or null when the browser said no */
export function writeSave(store: Store, why: SaveWhy, now = Date.now()): number | null {
	try {
		const old = store.getItem(SAVE_KEY);
		const next = makeSave(store, why, now);
		// keep the previous checkpoint only if it was a good one
		if (old && parseSave(old)) store.setItem(PREV_KEY, old);
		store.setItem(SAVE_KEY, JSON.stringify(next));
		return now;
	} catch {
		return null;
	}
}

export function lastSaved(store: Store): number | null {
	try {
		return parseSave(store.getItem(SAVE_KEY))?.at ?? null;
	} catch {
		return null;
	}
}

/**
 * Mend broken keys from the save file (or the one before it). The broken text is kept under `<key>:broken-<time>`
 * first, so nothing is ever thrown away. Returns the keys put back.
 */
export function recover(store: Store, now = Date.now()): string[] {
	const back: string[] = [];
	try {
		const saves = [parseSave(store.getItem(SAVE_KEY)), parseSave(store.getItem(PREV_KEY))].filter((s): s is SaveFile => !!s);
		for (const k of JSON_KEYS) {
			const raw = store.getItem(k);
			if (raw === null || readable(raw)) continue;
			const good = saves.map((s) => s.data[k]).find((v) => typeof v === 'string' && readable(v));
			if (!good) continue;
			store.setItem(`${k}:broken-${now}`, raw);
			store.setItem(k, good);
			back.push(k);
		}
	} catch {
		/* storage blocked: nothing to mend */
	}
	return back;
}

/** what the local game held before a save file was loaded over it (so a wrong load can be undone by hand) */
export const BEFORE_LOAD_KEY = 'mw4-camo-grind:madness-save-before-load';

/**
 * Load a save file over the game (saveDisk.ts, "Load a save file"): what the game holds now is kept aside first
 * (BEFORE_LOAD_KEY), then every key the file has is put back. Keys the file lacks are left alone. Returns the
 * number of keys written, or 0 when nothing could be done.
 */
export function applySave(store: Store, file: SaveFile, now = Date.now()): number {
	try {
		store.setItem(BEFORE_LOAD_KEY, JSON.stringify(makeSave(store, 'auto', now)));
		let n = 0;
		for (const k of MADNESS_KEYS) {
			const v = file.data[k];
			if (typeof v !== 'string' || (JSON_KEYS.has(k) && !readable(v))) continue;
			store.setItem(k, v);
			n++;
		}
		if (n) store.setItem(SAVE_KEY, JSON.stringify(makeSave(store, file.why, file.at)));
		return n;
	} catch {
		return 0;
	}
}

export const SAVE_TEXT = {
	button: 'Save',
	label: 'Save the game now',
	auto: 'Autosaved',
	manual: 'Game saved',
	failed: 'Could not save (is the browser in private mode?)',
	inLevel: 'Saved · this level starts over if you leave it',
	restored: 'Your save was damaged: restored from the last save',
	pauseBtn: 'Save game',
	diskPick: 'Save to a file on this PC',
	diskAllow: 'Turn file saving back on',
	diskOn: (folder: string) => `Also saved as a file in "${folder}"`,
	diskStarted: (folder: string) => `Saving to a file in "${folder}" from now on`,
	diskFailed: 'Could not write the save file',
	diskLoad: 'Load a save file',
	diskSure: (at: number) => `Sure? Load the save from ${new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`,
	diskBad: 'That is not an Abscars Madness save file',
	last: (at: number | null) => (at ? `Last saved ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not saved yet')
} as const;

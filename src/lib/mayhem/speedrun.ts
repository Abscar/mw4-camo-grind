/*
 * Speedrun times for Abscars Madness (2026-11-30, the user: "a stopwatch on all the maps so people can speedrun, and
 * a leaderboard between everyone"). The clock is the level's own `game.time`: it runs while you're alive and the
 * level isn't done, and stops under the specials and their title cards, so a random special never costs anyone time.
 * Each player's best per level goes into the squad doc as whole hundredths (`madTimes`), merged with min, so two
 * devices simply keep the faster one. Pure: no DOM, no storage (tests in scripts/madness-speedrun.test.js).
 */
import type { LevelRecord } from './levels.ts';

/** Best time per level id, in hundredths of a second. */
export type MadTimes = Record<string, number>;

/** No level is done faster than this; anything quicker is a broken clock (dropped, only that one entry). */
export const MIN_CS = 300;
/** 99:59.99: a slower time is clamped to this, never dropped. */
export const MAX_CS = 599_999;
const MAX_LEVELS = 200;
const ID = /^[a-z0-9]{1,8}$/;

export type Medal = 'gold' | 'silver' | 'bronze';
/** A speedrun level's medal for a time (hundredths), from its par times in seconds [gold, silver, bronze]. */
export function medalOf(par: readonly [number, number, number] | undefined, cs: number | undefined): Medal | null {
	if (!par || !cs) return null;
	if (cs <= par[0] * 100) return 'gold';
	if (cs <= par[1] * 100) return 'silver';
	if (cs <= par[2] * 100) return 'bronze';
	return null;
}

/** game.time (seconds) → the hundredths a record keeps. */
export const toCs = (seconds: number) => Math.round(seconds * 100);

/** 83.456 s → "1:23.46"; 3725 s → "62:05.00". */
export function fmtRun(cs: number): string {
	const c = Math.max(0, Math.round(cs));
	const m = Math.floor(c / 6000);
	const s = Math.floor((c % 6000) / 100);
	return `${m}:${String(s).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
}

/** The difference to a record, signed: "-1.24" ahead, "+0.30" behind. */
export function fmtDiff(cs: number): string {
	const c = Math.round(cs);
	const a = Math.abs(c);
	const m = Math.floor(a / 6000);
	const body = m ? `${m}:${String(Math.floor((a % 6000) / 100)).padStart(2, '0')}` : String(Math.floor(a / 100));
	return `${c < 0 ? '−' : '+'}${body}.${String(a % 100).padStart(2, '0')}`;
}

/** This device's level records → times. `best` was whole seconds before 2026-11-30, hundredths-precise since. */
export function timesFrom(done: Record<string, LevelRecord> | undefined): MadTimes | undefined {
	const out: MadTimes = {};
	for (const [id, r] of Object.entries(done ?? {})) {
		const b = r?.best;
		if (!r?.clear || typeof b !== 'number' || !Number.isFinite(b) || !ID.test(id)) continue;
		const cs = Math.min(MAX_CS, toCs(b));
		if (cs >= MIN_CS) out[id] = cs;
	}
	return Object.keys(out).length ? out : undefined;
}

/** Read from the squad doc / storage: level-looking ids, whole hundredths, slow ones clamped. */
export function cleanTimes(raw: unknown): MadTimes | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const out: MadTimes = {};
	let n = 0;
	for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
		if (n >= MAX_LEVELS || !ID.test(id)) continue;
		if (typeof v !== 'number' || !Number.isFinite(v) || v < MIN_CS) continue;
		out[id] = Math.min(MAX_CS, Math.round(v));
		n++;
	}
	return n ? out : undefined;
}

/** Two copies (two devices): the faster time per level. */
export function mergeTimes(a: MadTimes | undefined, b: MadTimes | undefined): MadTimes | undefined {
	if (!a) return b;
	if (!b) return a;
	const out: MadTimes = { ...a };
	for (const [id, v] of Object.entries(b)) out[id] = out[id] === undefined ? v : Math.min(out[id], v);
	return out;
}

export interface Runner {
	id: string;
	name: string;
	op?: string;
	mine: boolean;
	times?: MadTimes;
}

export interface BoardRow {
	id: string;
	name: string;
	op?: string;
	mine: boolean;
	cs: number;
	/** 1 = squad record; equal times share a place */
	place: number;
	/** behind the record, in hundredths (0 for the record) */
	gap: number;
}

/** Everyone's time on one level, fastest first. Ties keep their order by name so the list doesn't jump around. */
export function boardFor(levelId: string, runners: readonly Runner[]): BoardRow[] {
	const rows = runners
		.filter((r) => typeof r.times?.[levelId] === 'number')
		.map((r) => ({ id: r.id, name: r.name, op: r.op, mine: r.mine, cs: r.times![levelId], place: 0, gap: 0 }))
		.sort((a, b) => a.cs - b.cs || a.name.localeCompare(b.name));
	const top = rows[0]?.cs ?? 0;
	rows.forEach((r, i) => {
		r.place = i > 0 && rows[i - 1].cs === r.cs ? rows[i - 1].place : i + 1;
		r.gap = r.cs - top;
	});
	return rows;
}

/** Who holds the most squad records (ties on a level count for everyone sharing it), most first. */
export function recordCount(levelIds: readonly string[], runners: readonly Runner[]): { id: string; name: string; op?: string; mine: boolean; n: number }[] {
	const n = new Map<string, number>();
	for (const id of levelIds) for (const r of boardFor(id, runners)) if (r.place === 1) n.set(r.id, (n.get(r.id) ?? 0) + 1);
	return runners
		.filter((r) => n.has(r.id))
		.map((r) => ({ id: r.id, name: r.name, op: r.op, mine: r.mine, n: n.get(r.id)! }))
		.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

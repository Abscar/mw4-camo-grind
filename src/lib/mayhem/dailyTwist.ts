/**
 * "Dagens snedtändning" (Idébank, Claudes förslag, built 2026-12-09): every day one speedrun level gets a silly rule.
 * The same level + rule for the whole squad that day (picked from the date alone). A twisted run never touches the
 * level's normal times, medals, ghost or squad board: it keeps its own best for the day (`camp.twist`).
 *
 * Only rules that keep every level finishable: lower gravity (higher jumps) and a faster clock for everything.
 */

export type TwistKind = 'moon' | 'turbo' | 'moonturbo';
export const TWISTS: readonly TwistKind[] = ['moon', 'turbo', 'moonturbo'];

/** how a rule changes the run: the player's gravity and the game's pace (multiplied on the speed setting) */
export const TWIST_FX: Record<TwistKind, { grav: number; pace: number }> = {
	moon: { grav: 0.6, pace: 1 },
	turbo: { grav: 1, pace: 1.45 },
	moonturbo: { grav: 0.6, pace: 1.45 }
};

export const TWIST_NAME: Record<TwistKind, string> = {
	moon: 'Moon gravity',
	turbo: 'Turbo: everything 1.45× faster',
	moonturbo: 'Moon gravity + turbo'
};

/** the local calendar day, YYYY-MM-DD (midnight = a new twist) */
export function dayKey(d: Date): string {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** a small steady hash of the day (FNV-1a) */
function hash(s: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h >>> 0;
}

/** today's level (one of `levelIds`) and rule */
export function twistOf(day: string, levelIds: readonly string[]): { day: string; level: string; kind: TwistKind } | null {
	if (!levelIds.length) return null;
	const h = hash('snedtandning:' + day);
	return { day, level: levelIds[h % levelIds.length], kind: TWISTS[Math.floor(h / levelIds.length) % TWISTS.length] };
}

/** the saved best for a day: `{ day, level, kind, best }` (best in hundredths); anything else or another day = none */
export type TwistSave = { day: string; level: string; kind: TwistKind; best: number };
export function cleanTwist(v: unknown, day: string): TwistSave | null {
	if (!v || typeof v !== 'object') return null;
	const o = v as Record<string, unknown>;
	if (o.day !== day || typeof o.level !== 'string' || !TWISTS.includes(o.kind as TwistKind)) return null;
	const best = typeof o.best === 'number' && Number.isFinite(o.best) && o.best > 0 ? Math.min(Math.round(o.best), 360000) : 0;
	return best ? { day, level: o.level, kind: o.kind as TwistKind, best } : null;
}

/** a finished twisted run: the new save (or the old one if it wasn't faster) and whether it beat the day's best */
export function twistDone(saved: TwistSave | null, run: { day: string; level: string; kind: TwistKind }, cs: number): { save: TwistSave; newBest: boolean; before: number } {
	const before = saved && saved.level === run.level && saved.kind === run.kind ? saved.best : 0;
	const newBest = !before || cs < before;
	return { save: newBest ? { ...run, best: cs } : (saved as TwistSave), newBest, before };
}

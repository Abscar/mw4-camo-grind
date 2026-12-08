/*
 * The speedrun ghost (2026-12-08, Idébank "Claudes förslag: ghost i speedrun"): a see-through copy of your best finished
 * run on a speedrun level runs beside you, so you see exactly where you lose time. While you run, `GhostRecorder` takes
 * your spot and stance GHOST_HZ times a second of the level's own clock (`game.time`, the speedrun clock: it stops while
 * you're down, so the ghost waits too). A finished run is packed small (`encodeGhost`: whole px, deltas, base 36) and
 * kept per level id in the save (`camp.ghosts`), replaced only by a faster run. The next run plays it back with
 * `sampleGhost`, smoothly between the samples. Pure: no DOM, no storage (tests in scripts/madness-ghost.test.js).
 */

/** samples per second of run time */
export const GHOST_HZ = 20;
/** the longest run kept (10 min); a slower one isn't worth a ghost */
export const GHOST_MAX_S = 600;
const MAX_FRAMES = GHOST_HZ * GHOST_MAX_S + 1;
/** the stances the painter knows (engine.ts LOW), by index; the order is STORED: only add at the end */
export const GHOST_STANCES = ['stand', 'crouch', 'slide', 'dive', 'prone'] as const;
export type GhostStance = (typeof GHOST_STANCES)[number];
const ID = /^[a-z0-9]{1,8}$/;
const MAX_LEVELS = 60;

/** what the recorder reads off the player (the engine's Fighter has all of it) */
export interface GhostSource {
	x: number;
	y: number;
	facing: 1 | -1;
	onGround: boolean;
	stance: string;
	sprint: boolean;
}
/** one sample: whole px, the rest packed in `f` (bit 0 facing right, bit 1 on the ground, bit 2 sprint, bits 3+ stance) */
export interface GhostFrame {
	x: number;
	y: number;
	f: number;
}
/** a ghost as the save keeps it */
export interface GhostSave {
	v: 1;
	/** the run's time in hundredths (a new run must beat it to replace it) */
	cs: number;
	hz: number;
	/** the samples: x, y deltas and the flags, base 36, comma separated */
	d: string;
}
/** a ghost ready to play */
export interface GhostRun {
	cs: number;
	hz: number;
	frames: GhostFrame[];
	/** ground walked up to each sample (px), for the legs' stride */
	walked: number[];
}
/** where the ghost is at a moment of the run, ready to paint */
export interface GhostPose {
	x: number;
	y: number;
	vx: number;
	facing: 1 | -1;
	onGround: boolean;
	sprint: boolean;
	stance: GhostStance;
	/** the stride (the engine's `walk`: ground px × 0.05) */
	walk: number;
	/** the run is over: the ghost stands at the finish */
	done: boolean;
}

export const flagsOf = (s: GhostSource) => {
	const st = Math.max(0, GHOST_STANCES.indexOf(s.stance as GhostStance));
	return (s.facing > 0 ? 1 : 0) | (s.onGround ? 2 : 0) | (s.sprint ? 4 : 0) | (st << 3);
};

/** records one run: call `tick` after every game step with the clock and the player */
export class GhostRecorder {
	frames: GhostFrame[] = [];
	/** too long: stops recording, nothing to keep */
	full = false;
	tick(time: number, s: GhostSource) {
		if (this.full || !Number.isFinite(time) || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
		// one sample per tick of the 1/GHOST_HZ grid the clock passed (a slow frame repeats the spot, the clock decides)
		while (this.frames.length <= time * GHOST_HZ) {
			if (this.frames.length >= MAX_FRAMES) {
				this.full = true;
				this.frames = [];
				return;
			}
			this.frames.push({ x: Math.round(s.x), y: Math.round(s.y), f: flagsOf(s) });
		}
	}
}

/** a finished run → what the save keeps (null: nothing worth keeping) */
export function encodeGhost(frames: readonly GhostFrame[], cs: number): GhostSave | null {
	if (frames.length < 2 || frames.length > MAX_FRAMES || !(cs > 0)) return null;
	const out: string[] = [];
	let px = 0,
		py = 0;
	for (const fr of frames) {
		out.push((fr.x - px).toString(36), (fr.y - py).toString(36), fr.f.toString(36));
		px = fr.x;
		py = fr.y;
	}
	return { v: 1, cs: Math.round(cs), hz: GHOST_HZ, d: out.join(',') };
}

const NUM = /^-?[0-9a-z]{1,7}$/;
/** read back from the save; anything broken = no ghost (never an error) */
export function decodeGhost(raw: unknown): GhostRun | null {
	if (!raw || typeof raw !== 'object') return null;
	const g = raw as Partial<GhostSave>;
	if (g.v !== 1 || typeof g.d !== 'string' || typeof g.cs !== 'number' || !(g.cs > 0) || g.hz !== GHOST_HZ) return null;
	const parts = g.d.split(',');
	if (parts.length % 3 || parts.length < 6 || parts.length > MAX_FRAMES * 3) return null;
	const frames: GhostFrame[] = [];
	const walked: number[] = [];
	let x = 0,
		y = 0,
		w = 0;
	for (let i = 0; i < parts.length; i += 3) {
		if (!NUM.test(parts[i]) || !NUM.test(parts[i + 1]) || !NUM.test(parts[i + 2])) return null;
		const dx = parseInt(parts[i], 36);
		x += dx;
		y += parseInt(parts[i + 1], 36);
		const f = parseInt(parts[i + 2], 36);
		if (Math.abs(x) > 1e6 || Math.abs(y) > 1e6 || f < 0 || f >= GHOST_STANCES.length << 3) return null;
		// the stride only grows on the ground, like the engine's
		if (i && f & 2) w += Math.abs(dx);
		frames.push({ x, y, f });
		walked.push(w);
	}
	return { cs: g.cs, hz: g.hz, frames, walked };
}

/** the ghost at run time `time` (seconds), between the two samples around it */
export function sampleGhost(run: GhostRun, time: number): GhostPose | null {
	const n = run.frames.length;
	if (!n || !Number.isFinite(time)) return null;
	const at = Math.max(0, time) * run.hz;
	const i = Math.min(n - 1, Math.floor(at));
	const j = Math.min(n - 1, i + 1);
	const k = j > i ? at - i : 0;
	const a = run.frames[i],
		b = run.frames[j];
	// flags come from the nearer sample, so a stance change lands on time rather than early
	const f = k < 0.5 ? a.f : b.f;
	return {
		x: a.x + (b.x - a.x) * k,
		y: a.y + (b.y - a.y) * k,
		vx: j > i ? (b.x - a.x) * run.hz : 0,
		facing: f & 1 ? 1 : -1,
		onGround: !!(f & 2),
		sprint: !!(f & 4),
		stance: GHOST_STANCES[f >> 3] ?? 'stand',
		walk: (run.walked[i] + (run.walked[j] - run.walked[i]) * k) * 0.05,
		done: at >= n - 1
	};
}

/** keep the new run? only when it is faster than the ghost kept (or there is none / it is broken) */
export function beatsGhost(old: unknown, cs: number): boolean {
	if (!(cs > 0)) return false;
	const o = old as Partial<GhostSave> | null | undefined;
	return !o || typeof o !== 'object' || typeof o.cs !== 'number' || !(o.cs > 0) || cs < o.cs;
}

/** the save's ghosts, checked: level-looking ids only, broken ones dropped one by one */
export function cleanGhosts(raw: unknown): Record<string, GhostSave> {
	const out: Record<string, GhostSave> = {};
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
	let n = 0;
	for (const [id, g] of Object.entries(raw as Record<string, unknown>)) {
		if (n >= MAX_LEVELS || !ID.test(id) || !decodeGhost(g)) continue;
		out[id] = g as GhostSave;
		n++;
	}
	return out;
}

/**
 * Abscars Madness: the HQ gym (2026-11-29, the user: "bygga ett gym i headquartersen. Och om man går dit frekvent, ofta,
 * länge, så kommer man se att ens gubbe växer och blir starkare och starkare och får mer liv").
 * You stand at the bench in the basement gym and pump reps; every rep is "gains". Gains raise your Strength level:
 * more HP, harder melee hits and a visibly bigger operator. Frequent beats one long binge: only DAILY_CAP reps count per
 * day, and training on days in a row (the streak) makes every rep worth more. Nothing is ever taken away.
 * Pure: no DOM. MayhemPage saves it in the Madness save (camp.gym), hq.ts runs the workout, gymArt.ts draws it.
 */

/** seconds per rep while you train */
export const REP_T = 1.5;
/** reps that count per day (≈ 4 minutes of training); more still animate but give nothing */
export const DAILY_CAP = 160;
/** the streak bonus: +10 % per day in a row after the first, up to +60 % */
export const STREAK_STEP = 0.1;
export const STREAK_MAX = 6;
/** Strength levels and what each one gives */
export const MAX_LV = 20;
export const HP_PER_LV = 5;
export const MELEE_PER_LV = 0.03;
/** how many gains level n costs (n = 1 … MAX_LV): 40, 60, 80 … 420 (4 600 in all) */
export const lvCost = (n: number) => 20 + 20 * n;

export interface Gym {
	/** all gains ever (a rep is 1 × the streak bonus) */
	gains: number;
	/** the last day you trained (local YYYY-MM-DD) and the reps that counted that day */
	day: string;
	today: number;
	/** days in a row you have trained, up to and including `day` */
	streak: number;
	/** the longest streak, every rep ever (for the panel) */
	best: number;
	reps: number;
	/** fields a newer page added: kept as they are */
	[more: string]: unknown;
}

export const NO_GYM: Gym = { gains: 0, day: '', today: 0, streak: 0, best: 0, reps: 0 };

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);

/** read a saved gym: bad values are clamped (never the whole record dropped), unknown fields kept */
export function cleanGym(raw: unknown): Gym {
	if (!raw || typeof raw !== 'object') return { ...NO_GYM };
	const r = raw as Record<string, unknown>;
	return {
		...r,
		gains: num(r.gains, 1e7),
		day: typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : '',
		today: Math.floor(num(r.today, DAILY_CAP)),
		streak: Math.floor(num(r.streak, 1e5)),
		best: Math.floor(num(r.best, 1e5)),
		reps: Math.floor(num(r.reps, 1e8))
	};
}

/** the local calendar day of a time */
export function dayKey(now: number): string {
	const d = new Date(now);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayBefore(key: string): string {
	const [y, m, d] = key.split('-').map(Number);
	return dayKey(new Date(y, m - 1, d - 1, 12).getTime());
}

/** the streak as it stands today: still alive if you trained today or yesterday, else broken (0) */
export function liveStreak(g: Gym, now: number): number {
	const today = dayKey(now);
	return g.day === today || g.day === dayBefore(today) ? g.streak : 0;
}
/** what a rep is worth for a streak of n days */
export const streakMult = (n: number) => 1 + Math.min(Math.max(0, n - 1), STREAK_MAX) * STREAK_STEP;
/** reps that still count today */
export const repsLeft = (g: Gym, now: number) => (g.day === dayKey(now) ? Math.max(0, DAILY_CAP - g.today) : DAILY_CAP);

/** one rep: the new state, what it gave (0 once today's reps are used up) and whether you went up a level */
export function addRep(g: Gym, now: number): { state: Gym; gained: number; capped: boolean; levelUp: number | null } {
	const today = dayKey(now);
	const fresh = g.day !== today;
	const streak = fresh ? (g.day === dayBefore(today) ? g.streak + 1 : 1) : Math.max(1, g.streak);
	const counted = fresh ? 0 : g.today;
	if (counted >= DAILY_CAP) return { state: { ...g, reps: g.reps + 1 }, gained: 0, capped: true, levelUp: null };
	const gained = Math.round(streakMult(streak) * 10) / 10;
	const before = strength(g.gains).lv;
	const gains = Math.round((g.gains + gained) * 10) / 10;
	const after = strength(gains).lv;
	return {
		state: { ...g, gains, day: today, today: counted + 1, streak, best: Math.max(g.best, streak), reps: g.reps + 1 },
		gained,
		capped: false,
		levelUp: after > before ? after : null
	};
}

/** the Strength level for some gains, how far into the next level, and what that level costs */
export function strength(gains: number): { lv: number; into: number; need: number } {
	let lv = 0;
	let left = Math.max(0, gains);
	while (lv < MAX_LV && left >= lvCost(lv + 1)) left -= lvCost(++lv);
	return { lv, into: lv >= MAX_LV ? 0 : left, need: lv >= MAX_LV ? 0 : lvCost(lv + 1) };
}

export interface GymPerks {
	lv: number;
	/** extra max HP in a run */
	hp: number;
	/** extra melee damage share (0.3 = +30 %) */
	melee: number;
	/** how built you look, 0 … 1 (the painter's bulk and size) */
	grow: number;
}
export function gymPerks(g: Gym): GymPerks {
	const { lv, into, need } = strength(g.gains);
	// the look grows a little within a level too, so every visit shows
	const grow = Math.min(1, (lv + (need ? into / need : 0)) / MAX_LV);
	return { lv, hp: lv * HP_PER_LV, melee: Math.round(lv * MELEE_PER_LV * 100) / 100, grow };
}

/**
 * The painter's bulk, draw size and extra width for a grow share. 2026-12-02 the user turned the visible growth OFF
 * ("det blir fel och det ser fel ut med de andra operatorsna i HQ"; the bigger drawing also put the shots beside the
 * barrel): you stay the same size as everyone else, the gym still gives HP and harder hits. Don't bring it back.
 */
export const growBulk = (_grow: number, base = 1) => base;
export const growSize = (_grow: number) => 1;
export const growWide = (_grow: number) => 1;

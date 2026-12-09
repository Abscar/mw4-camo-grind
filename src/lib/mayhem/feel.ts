/**
 * The feel sliders (2026-12-09, the user approved "Känslo-reglage": tune how the game feels WHILE you play instead of
 * asking for "lite snabbare dash" and waiting for a build). Each knob is a multiplier on one of the engine's own
 * numbers (1 = the game as built); the engine reads FEEL live through `Mayhem.feel`. Speedrun levels ignore it (a fair
 * board: everyone runs the same game). Kept per device; the numbers a knob shows are what to tell Claude to make it the
 * new normal. Pure; scripts/madness-feel.test.js.
 */
export const FEEL_KNOBS = ['run', 'jump', 'grav', 'dash', 'slide', 'cam'] as const;
export type FeelKnob = (typeof FEEL_KNOBS)[number];
export type Feel = Record<FeelKnob, number>;
export const FEEL_MIN = 0.5;
export const FEEL_MAX = 1.6;
export const FEEL_STEP = 0.05;
export const FEEL_KEY = 'mw4-camo-grind:madness-feel';

export const FEEL_BASE: Readonly<Feel> = Object.freeze({ run: 1, jump: 1, grav: 1, dash: 1, slide: 1, cam: 1 });
/** the live values (one object, changed in place so the engine never holds a stale copy) */
export const FEEL: Feel = { ...FEEL_BASE };

export function clampFeel(v: unknown): number {
	const n = typeof v === 'number' && Number.isFinite(v) ? v : 1;
	return Math.round(Math.min(FEEL_MAX, Math.max(FEEL_MIN, n)) / FEEL_STEP) * FEEL_STEP;
}
/** read anything stored into a whole Feel (bad or missing knobs = 1) */
export function parseFeel(raw: unknown): Feel {
	const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const f = { ...FEEL_BASE } as Feel;
	for (const k of FEEL_KNOBS) if (k in o) f[k] = +clampFeel(o[k]).toFixed(2);
	return f;
}
export function setFeel(k: FeelKnob, v: number): void {
	FEEL[k] = +clampFeel(v).toFixed(2);
}
export function resetFeel(): void {
	Object.assign(FEEL, FEEL_BASE);
}
export const feelChanged = (f: Readonly<Feel> = FEEL): boolean => FEEL_KNOBS.some((k) => f[k] !== 1);

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function loadFeel(store: Store | null): void {
	try {
		const raw = store?.getItem(FEEL_KEY);
		Object.assign(FEEL, parseFeel(raw ? JSON.parse(raw) : null));
	} catch {
		resetFeel();
	}
}
export function saveFeel(store: Store | null): boolean {
	try {
		store?.setItem(FEEL_KEY, JSON.stringify(FEEL));
		return !!store;
	} catch {
		return false;
	}
}

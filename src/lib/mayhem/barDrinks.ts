/**
 * Abscars Madness: a seat at Skeddbar's counter and its drink menu (2026-12-09, the user: "Inne i Skeddbar så vill jag
 * att man ska kunna sätta sig vid baren liksom. Beställa någonting att dricka … en liten drinkmeny typ").
 * Pure: no DOM. MadnessBarSeat.svelte shows it (GPT view from the stool + GPT drinks + an empty GPT menu board),
 * MayhemPage books what you pay on `camp.bar`, scripts/madness-bar-drinks.test.js tests it.
 * Drinks cost the game's own cash. A drink gives a "buzz": back on your feet the bar sways a little (barWalk camera),
 * and it wears off by itself. The buzz is not saved (a new visit is sober).
 */

/** drink ids are STORED (camp.bar.n): never rename */
export type DrinkId = 'dr-stark' | 'dr-cider' | 'dr-whisky' | 'dr-klover' | 'dr-avec' | 'dr-vatten';

export interface Drink {
	id: DrinkId;
	/** what it is called on the menu board */
	name: string;
	/** one short line under the name */
	line: string;
	price: number;
	/** how much buzz one gives (0 = none) */
	buzz: number;
	/** the cut-out picture's file: assets/mayhem/skeddbar/drink-<pic>.webp */
	pic: string;
	/** its height in px on the GPT sheet (all drinks share one scale there): keeps them the right size against each other */
	h: number;
}

export const DRINKS: readonly Drink[] = [
	{ id: 'dr-stark', name: 'Stor stark', line: 'A big cold lager. The house classic.', price: 45, buzz: 1, pic: 'stark', h: 456 },
	{ id: 'dr-cider', name: 'Päroncider', line: 'Pear cider on ice. Sweet as Småland.', price: 50, buzz: 1, pic: 'cider', h: 436 },
	{ id: 'dr-whisky', name: 'Whisky on the rocks', line: 'Two big ice cubes. Sip it slow.', price: 90, buzz: 2, pic: 'whisky', h: 308 },
	{ id: 'dr-klover', name: 'Green Clover', line: 'The house special. Don’t ask.', price: 140, buzz: 3, pic: 'klover', h: 448 },
	{ id: 'dr-avec', name: 'Kaffe avec', line: 'Black coffee, a small cognac beside.', price: 70, buzz: 1, pic: 'avec', h: 292 },
	{ id: 'dr-vatten', name: 'Glass of water', line: 'On the house. Smart move.', price: 0, buzz: -1, pic: 'vatten', h: 340 }
];

/** the pint's sheet height: the tallest glass, the one the seat view sizes by */
export const DRINK_H_REF = 456;

export function drinkById(id: string): Drink | undefined {
	return DRINKS.find((d) => d.id === id);
}

/** the most buzz you can carry: more drinks just keep you there */
export const BUZZ_MAX = 6;
/** buzz worn off per second (one beer is gone in about 45 s) */
export const BUZZ_FADE = 1 / 45;

/** the buzz after one more drink (water takes a little off) */
export function addBuzz(buzz: number, d: Drink): number {
	return Math.max(0, Math.min(BUZZ_MAX, (Number.isFinite(buzz) ? buzz : 0) + d.buzz));
}

/** the buzz after dt seconds */
export function fadeBuzz(buzz: number, dt: number): number {
	if (!Number.isFinite(buzz) || buzz <= 0) return 0;
	return Math.max(0, buzz - BUZZ_FADE * Math.max(0, dt));
}

/**
 * How much the bar sways at this buzz, at time t (s): a slow roll (radians) and a sideways drift (units).
 * Nothing at 0, gentle at one beer, clearly tipsy at the top.
 */
export function sway(buzz: number, t: number): { roll: number; dx: number; dy: number } {
	const k = Math.max(0, Math.min(1, buzz / BUZZ_MAX));
	if (k <= 0) return { roll: 0, dx: 0, dy: 0 };
	const a = Math.sqrt(k);
	return {
		roll: a * 0.035 * Math.sin(t * 0.9) + a * 0.012 * Math.sin(t * 2.3 + 1),
		dx: a * 9 * Math.sin(t * 0.6 + 0.5),
		dy: a * 3 * Math.sin(t * 1.3)
	};
}

/** what the bar keeps on the save: cash paid and how many of each drink */
export interface BarSave {
	paid: number;
	n: Partial<Record<DrinkId, number>>;
}

const CAP = 1e9;

/** a saved bar record, cleaned: bad numbers become 0, too big ones are clamped, unknown drinks are kept as they are */
export function cleanBar(raw: unknown): BarSave {
	const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(CAP, Math.floor(v)) : 0);
	const n: Record<string, number> = {};
	const src = o.n && typeof o.n === 'object' ? (o.n as Record<string, unknown>) : {};
	for (const [k, v] of Object.entries(src)) {
		const c = num(v);
		if (c > 0) n[k] = c;
	}
	return { ...o, paid: num(o.paid), n } as BarSave;
}

/** buying a drink: the new save, or null if you can't afford it */
export function buyDrink(save: BarSave, id: string, wallet: number): BarSave | null {
	const d = drinkById(id);
	if (!d || !(wallet >= d.price)) return null;
	return { ...save, paid: Math.min(CAP, save.paid + d.price), n: { ...save.n, [d.id]: Math.min(CAP, (save.n[d.id] ?? 0) + 1) } };
}

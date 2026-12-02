/**
 * Abscars Madness: the Burger Clicker under the Helipad (2026-12-02, the user: "Bygg en cookie clicker type afk grinding
 * game innuti spelet … i mitten av HQ där helikoptern står. Ställ istället den på en stor platform på fötter så att en
 * stor skärm med antal burgers man har klickat fram").
 *
 * An idle game: tap the burger for burgers, spend them on kitchens that grill by themselves, also while you play levels
 * or have the game closed (up to AWAY_CAP of time away). The count is worked out from a time stamp (`at`), never from a
 * timer, so nothing has to run while you are away. These are the CLICKER's own burgers (the big screen under the
 * chopper): they are not the squad's burgers and can't be spent in the shops (that would print money for the casino).
 *
 * Pure: no DOM. Saved per device in `mw4-camo-grind:mayhem` → `camp.clicker`. Item ids never change.
 * Tests: scripts/madness-burger-clicker.test.js.
 */

export interface ClickerItem {
	/** stored id: never rename or reuse */
	id: string;
	name: string;
	what: string;
	/** which picture on the icon sheet (0 … 8, row by row) */
	pic: number;
	/** the first one's price; each next one costs GROWTH times more */
	cost: number;
	/** burgers a second each one grills (0 = the spatula: it makes your own taps stronger instead) */
	rate: number;
}

/** each next one of the same thing costs this much more */
export const GROWTH = 1.15;
/** the spatula doubles your tap every level, so its price climbs faster */
export const TAP_GROWTH = 3;
export const TAP_ID = 'bc-spatula';

export const CLICKER_ITEMS: readonly ClickerItem[] = [
	{ id: TAP_ID, name: 'Bigger spatula', what: 'Every tap flips twice as many burgers.', pic: 0, cost: 100, rate: 0 },
	{ id: 'bc-pan', name: 'Frying pan', what: 'A pan that never stops sizzling.', pic: 1, cost: 15, rate: 0.2 },
	{ id: 'bc-grill', name: 'Backyard grill', what: 'Charcoal, smoke and a full grate.', pic: 2, cost: 100, rate: 1 },
	{ id: 'bc-truck', name: 'Food truck', what: 'Parks outside the base and sells all night.', pic: 3, cost: 1_100, rate: 8 },
	{ id: 'bc-drive', name: 'Drive-through', what: 'Cars queue round the block.', pic: 4, cost: 12_000, rate: 47 },
	{ id: 'bc-factory', name: 'Patty factory', what: 'A conveyor belt of burgers, day and night.', pic: 5, cost: 130_000, rate: 260 },
	{ id: 'bc-drone', name: 'Delivery drones', what: 'A swarm dropping burger boxes over the city.', pic: 6, cost: 1_400_000, rate: 1_400 },
	{ id: 'bc-chopper', name: 'Cargo chopper runs', what: 'The big bird hauls burgers by the crate.', pic: 7, cost: 20_000_000, rate: 7_800 },
	{ id: 'bc-moon', name: 'Moon grill', what: 'Low gravity, perfect flips.', pic: 8, cost: 330_000_000, rate: 44_000 }
];
export const CLICKER_BY_ID = new Map(CLICKER_ITEMS.map((i) => [i.id, i]));

/** the most time away that still grills (the kitchens run out of buns after this) */
export const AWAY_CAP = 12 * 3600;
/** each tap also gives this share of what the kitchens make a second, so tapping stays worth it late on */
export const TAP_SHARE = 0.02;
/** clamps (never drop the record): far above anything reachable, far below where numbers lose their digits */
export const MAX_BURGERS = 1e15;
export const MAX_OWNED = 5000;
export const MAX_TAP_LV = 40;

export interface Clicker {
	/** burgers in the bank */
	n: number;
	/** every burger ever made (the screen's small line) */
	total: number;
	/** taps ever */
	taps: number;
	/** how many of each thing you own (item id → count); unknown ids are kept for a newer page */
	own: Record<string, number>;
	/** when `n` was last worked out (ms); 0 = never started */
	at: number;
}

export const newClicker = (): Clicker => ({ n: 0, total: 0, taps: 0, own: {}, at: 0 });

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);

/** read a saved clicker: anything odd is clamped, never thrown away */
export function cleanClicker(raw: unknown): Clicker {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return newClicker();
	const r = raw as Record<string, unknown>;
	const own: Record<string, number> = {};
	if (r.own && typeof r.own === 'object' && !Array.isArray(r.own)) {
		let k = 0;
		for (const [id, v] of Object.entries(r.own as Record<string, unknown>)) {
			if (k >= 60 || !/^[a-z0-9-]{1,24}$/.test(id)) continue;
			const n = Math.floor(num(v, id === TAP_ID ? MAX_TAP_LV : MAX_OWNED));
			if (n > 0) {
				own[id] = n;
				k++;
			}
		}
	}
	const n = num(r.n, MAX_BURGERS);
	return { n, total: Math.max(n, num(r.total, MAX_BURGERS)), taps: Math.floor(num(r.taps, 1e12)), own, at: num(r.at, 1e14) };
}

export const owned = (c: Clicker, id: string) => c.own[id] ?? 0;

/** burgers a second from everything you own */
export function rateOf(c: Clicker): number {
	let r = 0;
	for (const it of CLICKER_ITEMS) if (it.rate) r += it.rate * owned(c, it.id);
	return r;
}

/** burgers one tap gives */
export function tapOf(c: Clicker): number {
	return Math.max(1, Math.round(2 ** Math.min(MAX_TAP_LV, owned(c, TAP_ID)) + rateOf(c) * TAP_SHARE));
}

/** what the next one of a thing costs */
export function costOf(c: Clicker, id: string): number {
	const it = CLICKER_BY_ID.get(id);
	if (!it) return Infinity;
	return Math.ceil(it.cost * (id === TAP_ID ? TAP_GROWTH : GROWTH) ** owned(c, id));
}

/** whether another one can be bought at all (the caps) */
export const canOwnMore = (c: Clicker, id: string) => owned(c, id) < (id === TAP_ID ? MAX_TAP_LV : MAX_OWNED);

/** burgers in the bank right now (the kitchens' work since `at`, at most AWAY_CAP of it), without changing anything */
export function countAt(c: Clicker, now: number): number {
	if (!c.at) return c.n;
	const dt = Math.max(0, Math.min(AWAY_CAP, (now - c.at) / 1000));
	return Math.min(MAX_BURGERS, c.n + rateOf(c) * dt);
}

/** bank the kitchens' work up to now; `made` = what that added */
export function settle(c: Clicker, now: number): { c: Clicker; made: number } {
	const n = countAt(c, now);
	const made = n - c.n;
	return { c: { ...c, n, total: Math.min(MAX_BURGERS, c.total + made), at: now }, made };
}

/** one tap on the burger */
export function tap(c: Clicker, now: number): { c: Clicker; gain: number } {
	const s = settle(c, now).c;
	const gain = tapOf(s);
	return { c: { ...s, n: Math.min(MAX_BURGERS, s.n + gain), total: Math.min(MAX_BURGERS, s.total + gain), taps: s.taps + 1 }, gain };
}

export type ClickerBuy = 'ok' | 'broke' | 'max' | 'unknown';
/** buy one more of a thing */
export function buy(c: Clicker, id: string, now: number): { result: ClickerBuy; c: Clicker } {
	if (!CLICKER_BY_ID.has(id)) return { result: 'unknown', c };
	const s = settle(c, now).c;
	if (!canOwnMore(s, id)) return { result: 'max', c: s };
	const price = costOf(s, id);
	if (s.n < price) return { result: 'broke', c: s };
	return { result: 'ok', c: { ...s, n: s.n - price, own: { ...s.own, [id]: owned(s, id) + 1 } } };
}

const UNITS = ['', 'K', 'M', 'B', 'T', 'Q'];
/** a short number for the big screen and the prices: 950 · 1.25K · 38.4M · 2.07B (three digits, never rounded up) */
export function shortNum(v: number): string {
	let n = Math.max(0, Math.floor(v));
	if (n < 1000) return String(n);
	let u = 0;
	let x = n;
	while (x >= 1000 && u < UNITS.length - 1) {
		x /= 1000;
		u++;
	}
	const digits = x >= 100 ? 0 : x >= 10 ? 1 : 2;
	const k = 10 ** digits;
	n = Math.floor(x * k + 1e-6) / k;
	return n.toFixed(digits) + UNITS[u];
}

/** burgers a second, with one decimal while it is small */
export const rateText = (r: number) => (r < 100 ? (Math.round(r * 10) / 10).toString() : shortNum(r));

/**
 * Abscars Madness: the Workshop (2026-11-29, the user: "ett rum i headquartersen som är typ edit headquarters, där du
 * kommer kunna köpa upgrades till alla olika sakerna, ändra cosmetics, hur saker ser ut … så att man grindar, att man
 * vill samla mycket pengar", then "Bygg allting … pengarna som man tjänar [i spelet], inte burgare … en flik … burgergrejer
 * som vi köper med våra burgers").
 *
 * Everything here costs the cash you loot in the levels (the wallet), except the Burgi tab, which costs burgers and is
 * kept in your BurgiShop items (squad.shop.own, `mhb-…` ids) so it follows you to your other devices.
 * Pure: no DOM. MadnessWorkshop.svelte shows it, hqRender.ts draws what you own, MayhemPage applies the bonuses.
 *
 * STORED IDS: every id below is saved (camp.ws.lv / eq, squad.shop.own). Never rename or reuse one.
 */

export type WsKind = 'up' | 'press' | 'vault' | 'look' | 'lux' | 'burger';
export type LookSlot = 'paint' | 'floor' | 'neon' | 'light' | 'pet';
export type SetId = 'gangster' | 'party' | 'military' | 'luxury';

export interface WsItem {
	id: string;
	kind: WsKind;
	name: string;
	what: string;
	/** one price per level (one-off things have one) */
	cost: number[];
	/** level names for tiered upgrades */
	tiers?: string[];
	slot?: LookSlot;
	set?: SetId;
	icon: string;
	/** paid with burgers (the Burgi tab) */
	burgers?: true;
}

const up = (id: string, name: string, icon: string, what: string, cost: number[], tiers: string[]): WsItem => ({ id, kind: 'up', name, icon, what, cost, tiers });
const look = (id: string, slot: LookSlot, name: string, icon: string, cost: number, set?: SetId): WsItem => ({ id, kind: 'look', slot, name, icon, what: '', cost: [cost], ...(set ? { set } : {}) });
const lux = (id: string, name: string, icon: string, what: string, cost: number, set?: SetId): WsItem => ({ id, kind: 'lux', name, icon, what, cost: [cost], ...(set ? { set } : {}) });
const burger = (id: string, name: string, icon: string, what: string, cost: number, slot?: LookSlot): WsItem => ({ id, kind: 'burger', name, icon, what, cost: [cost], burgers: true, ...(slot ? { slot } : {}) });

/** per level of each upgrade (index 0 = level 1) */
export const HELI_HP = [15, 30, 50];
export const ARMORY_KNIVES = [1, 2, 3];
export const LAB_CASH = [0.04, 0.08, 0.12];
export const WAR_BONUS = [40, 90, 175];
export const SIM_HP = [25, 50, 100];
export const COMMS_PRESS = [0.25, 0.5, 1];
export const LOCKER_MATES = [2, 4, 7];
/** the money printer: $ an hour and how much it holds, per level */
export const PRESS_RATE = [40, 90, 160, 260, 420];
export const PRESS_CAP = [200, 600, 1500, 3500, 8000];

export const WS_ITEMS: WsItem[] = [
	// ---- room upgrades (3 levels each) ----
	up('up-heli', 'Helipad', '🚁', 'A better ride in: more HP at the start of every level.', [1500, 6000, 20000], ['Armoured chopper', 'Gunship', 'Stealth hawk']),
	up('up-armory', 'Armory', '🔪', 'More throwing knives on your belt at the start (and you carry more).', [1200, 5000, 16000], ['Knife rack', 'Glass wall', 'Black vault']),
	up('up-lab', 'Augment lab', '🧪', 'Cash machines in the lab: more cash from everything you loot.', [2000, 8000, 25000], ['Bubbling flasks', 'Server rack', 'Server hall']),
	up('up-war', 'War room', '🗺', 'A bounty board: extra cash every time you clear a level.', [1500, 6000, 18000], ['Corkboard', 'Holo board', 'Command deck']),
	up('up-comms', 'Satellite dish', '📡', 'A satellite dish feeds the money printer: it prints faster.', [1500, 6000, 18000], ['Rooftop antenna', 'Dish', 'Satellite uplink']),
	up('up-sim', 'Simulation room', '🧟', 'Better holo-emitters: more HP when you start a simulation.', [1000, 4000, 12000], ['Old projectors', 'Holo panels', 'Full holo-deck']),
	up('up-locker', 'Squad bunks', '🛏', 'Beds for the squad: your mates hang out in the HQ and talk to you.', [800, 3500, 12000], ['Two bunks', 'Four bunks', 'The whole squad']),
	// ---- the money printer (5 levels) + the vault ----
	{ id: 'press', kind: 'press', name: 'Money printer', icon: '🖨', what: 'Prints cash while you are away. Empty it before it is full!', cost: [1000, 4000, 12000, 30000, 75000], tiers: ['Rusty press', 'Office printer', 'Double press', 'Cash factory', 'Federal reserve'] },
	{ id: 'vault', kind: 'vault', name: 'The vault', icon: '🏦', what: 'Opens the vault next to the workshop: a pile of gold that grows with your wallet, and a trophy cabinet.', cost: [3000] },
	// ---- looks: one of each worn at a time ----
	look('pt-olive', 'paint', 'Olive drab paint', '🟩', 400, 'military'),
	look('pt-navy', 'paint', 'Navy paint', '🟦', 600),
	look('pt-crimson', 'paint', 'Crimson paint', '🟥', 900),
	look('pt-arctic', 'paint', 'Arctic white paint', '⬜', 900),
	look('pt-gold', 'paint', 'Gold leaf walls', '🟨', 6000, 'gangster'),
	look('fl-check', 'floor', 'Checker floor', '🏁', 700),
	look('fl-carpet', 'floor', 'Red carpet', '🟥', 1200),
	look('fl-gold', 'floor', 'Gold tiles', '🟨', 8000, 'gangster'),
	look('ne-green', 'neon', 'Green neon sign', '💚', 500),
	look('ne-pink', 'neon', 'Pink neon sign', '💗', 800),
	look('ne-gold', 'neon', 'Gold neon sign', '💛', 2500, 'gangster'),
	look('ne-rainbow', 'neon', 'Rainbow neon sign', '🌈', 4000, 'party'),
	look('li-night', 'light', 'Night mode', '🌙', 600),
	look('li-alarm', 'light', 'Red alert', '🚨', 1500, 'military'),
	look('li-disco', 'light', 'Disco lights', '🪩', 3000, 'party'),
	look('pet-dog', 'pet', 'HQ dog', '🐕', 2500),
	look('pet-cat', 'pet', 'HQ cat', '🐈', 2500),
	look('pet-drone', 'pet', 'Buddy drone', '🛸', 6000, 'military'),
	// ---- luxury: one-off showpieces around the HQ ----
	lux('lx-poster', 'Squad posters', '🖼', 'Posters of the squad in the Armory.', 1500, 'military'),
	lux('lx-jukebox', 'Jukebox', '🎵', 'A glowing jukebox in the workshop.', 8000, 'party'),
	lux('lx-arcade', 'Arcade cabinet', '🕹', 'A blinking arcade cabinet in the workshop.', 15000, 'luxury'),
	lux('lx-aquarium', 'Shark tank', '🦈', 'A big tank with sharks in the war room.', 25000, 'luxury'),
	lux('lx-tub', 'Rooftop hot tub', '🛁', 'Bubbles on the helipad under the stars.', 40000, 'party'),
	lux('lx-chandelier', 'Gold chandelier', '💎', 'Hangs over the workshop and sparkles.', 60000, 'gangster'),
	lux('lx-jet', 'Gold-plated chopper', '✨', 'Your helicopter, in solid gold.', 250000, 'luxury'),
	lux('lx-statue', 'Golden Abscar statue', '🗿', 'The big one: a golden statue of Abscar in the vault.', 1000000, 'luxury'),
	// ---- the Burgi tab: paid with burgers ----
	burger('mhb-grill', 'BBQ grill', '🔥', 'A smoking grill on the helipad.', 25000),
	burger('mhb-sign', 'Spinning burger sign', '🍔', 'A giant burger turning on the helipad roof.', 60000),
	burger('mhb-truck', 'Burger counter', '🍟', 'A burger counter in the workshop.', 40000),
	burger('mhb-fountain', 'Soda fountain', '🥤', 'A soda fountain in the lab.', 35000),
	burger('mhb-neon', 'Burger neon sign', '🍔', 'A neon burger over the workshop bench.', 20000, 'neon'),
	burger('mhb-paint', 'Ketchup & mustard walls', '🌭', 'Red and yellow stripes on every wall.', 30000, 'paint'),
	burger('mhb-pet', 'Burger buddy', '🍔', 'A little walking burger that follows you around.', 80000, 'pet'),
	burger('mhb-throne', 'Golden burger throne', '👑', 'A throne of golden burgers in the vault.', 500000)
];
export const WS_BY_ID: ReadonlyMap<string, WsItem> = new Map(WS_ITEMS.map((i) => [i.id, i]));
export const LOOK_SLOTS: LookSlot[] = ['paint', 'floor', 'neon', 'light', 'pet'];

/** complete a set (own every piece): more cash from loot */
export const SETS: { id: SetId; name: string; bonus: number }[] = [
	{ id: 'gangster', name: 'Gangster set', bonus: 0.03 },
	{ id: 'party', name: 'Party set', bonus: 0.03 },
	{ id: 'military', name: 'Military set', bonus: 0.03 },
	{ id: 'luxury', name: 'Luxury set', bonus: 0.05 }
];
export const setItems = (s: SetId) => WS_ITEMS.filter((i) => i.set === s);

/** HQ ranks by what the workshop has cost you */
export const RANKS: { at: number; name: string }[] = [
	{ at: 0, name: 'Bunker rat' },
	{ at: 5000, name: 'Squad leader' },
	{ at: 25000, name: 'Commander' },
	{ at: 100000, name: 'Warlord' },
	{ at: 400000, name: 'Kingpin' },
	{ at: 1500000, name: 'Madness mogul' }
];

// ---------------------------------------------------------------------------------------------------------------------
// the save (camp.ws in mw4-camo-grind:mayhem)

export interface Workshop {
	/** item id → level owned (1 for one-off things) */
	lv: Record<string, number>;
	/** worn looks, per slot (cash or burger items you own) */
	eq: Partial<Record<LookSlot, string>>;
	/** cash spent here (the wallet = looted − attachments − this) */
	spent: number;
	/** when the money printer was last emptied (ms) */
	pressAt: number;
}
export const NO_WORKSHOP: Workshop = { lv: {}, eq: {}, spent: 0, pressAt: 0 };

const MAX_CASH = 1e12;
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);

/** read a saved workshop: bad values are clamped, unknown ids (a newer page's) are kept */
export function cleanWorkshop(raw: unknown): Workshop {
	if (!raw || typeof raw !== 'object') return { ...NO_WORKSHOP, lv: {}, eq: {} };
	const r = raw as Record<string, unknown>;
	const lv: Record<string, number> = {};
	if (r.lv && typeof r.lv === 'object')
		for (const [id, v] of Object.entries(r.lv as Record<string, unknown>)) {
			if (!/^[a-z0-9-]{2,24}$/.test(id)) continue;
			const it = WS_BY_ID.get(id);
			const n = num(v, it ? it.cost.length : 9);
			if (n > 0) lv[id] = n;
		}
	const eq: Partial<Record<LookSlot, string>> = {};
	if (r.eq && typeof r.eq === 'object')
		for (const s of LOOK_SLOTS) {
			const v = (r.eq as Record<string, unknown>)[s];
			if (typeof v === 'string' && /^[a-z0-9-]{2,24}$/.test(v)) eq[s] = v;
		}
	return { lv, eq, spent: num(r.spent, MAX_CASH), pressAt: num(r.pressAt, 9e15) };
}

export const levelOf = (w: Workshop, id: string) => w.lv[id] ?? 0;
/** the price of the next level (null = maxed) */
export function nextCost(w: Workshop, id: string): number | null {
	const it = WS_BY_ID.get(id);
	if (!it) return null;
	const n = levelOf(w, id);
	return n < it.cost.length ? it.cost[n] : null;
}

export type WsBuy = 'ok' | 'broke' | 'max' | 'unknown';
/** buy an item (or its next level) with looted cash */
export function buyWs(w: Workshop, id: string, wallet: number, now: number): { result: 'ok'; state: Workshop; price: number } | { result: Exclude<WsBuy, 'ok'> } {
	const it = WS_BY_ID.get(id);
	if (!it || it.burgers) return { result: 'unknown' };
	const price = nextCost(w, id);
	if (price === null) return { result: 'max' };
	if (wallet < price) return { result: 'broke' };
	const n = levelOf(w, id) + 1;
	const next: Workshop = { ...w, lv: { ...w.lv, [id]: n }, eq: { ...w.eq }, spent: w.spent + price };
	// a new look goes on at once; a fresh printer starts printing now
	if (it.slot) next.eq[it.slot] = id;
	if (it.kind === 'press' && n === 1) next.pressAt = now;
	return { result: 'ok', state: next, price };
}

/** wear a look you own (cash item in lv, burger item in `burgersOwned`), or take the slot off (null) */
export function wear(w: Workshop, slot: LookSlot, id: string | null, burgersOwned: ReadonlySet<string>): Workshop | null {
	const eq = { ...w.eq };
	if (id === null) delete eq[slot];
	else {
		const it = WS_BY_ID.get(id);
		if (!it || it.slot !== slot || !owns(w, id, burgersOwned)) return null;
		eq[slot] = id;
	}
	return { ...w, eq };
}

export const owns = (w: Workshop, id: string, burgersOwned: ReadonlySet<string>) => (WS_BY_ID.get(id)?.burgers ? burgersOwned.has(id) : levelOf(w, id) > 0);
/** the worn look in a slot, if you still own it */
export function worn(w: Workshop, slot: LookSlot, burgersOwned: ReadonlySet<string>): string | null {
	const id = w.eq[slot];
	return id && WS_BY_ID.get(id)?.slot === slot && owns(w, id, burgersOwned) ? id : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// the burger items (paid with burgers, kept in the BurgiShop's `own` map so they sync)

export type BurgerBuy = 'ok' | 'broke' | 'owned' | 'unknown';
/** buy a burger item: returns the new `own` map (item id → burgers paid) */
export function buyBurgerItem(own: Record<string, number>, id: string, balance: number): { result: 'ok'; own: Record<string, number>; price: number } | { result: Exclude<BurgerBuy, 'ok'> } {
	const it = WS_BY_ID.get(id);
	if (!it?.burgers) return { result: 'unknown' };
	if (own[id] !== undefined) return { result: 'owned' };
	const price = it.cost[0];
	if (balance < price) return { result: 'broke' };
	return { result: 'ok', own: { ...own, [id]: price }, price };
}
export const burgerIdsIn = (own: Record<string, number> | undefined) => new Set(Object.keys(own ?? {}).filter((id) => WS_BY_ID.get(id)?.burgers));

// ---------------------------------------------------------------------------------------------------------------------
// what it all does

export interface WsPerks {
	hp: number;
	knives: number;
	/** extra share of looted cash (0.12 = +12 %) */
	cash: number;
	warBonus: number;
	simHp: number;
	mates: number;
	pressRate: number;
	pressCap: number;
	sets: SetId[];
}
const at = (arr: number[], n: number) => (n > 0 ? arr[Math.min(n, arr.length) - 1] : 0);
export function setDone(w: Workshop, s: SetId) {
	const items = setItems(s);
	return items.length > 0 && items.every((i) => levelOf(w, i.id) > 0);
}
export function perksOf(w: Workshop): WsPerks {
	const sets = SETS.filter((s) => setDone(w, s.id));
	const press = levelOf(w, 'press');
	return {
		hp: at(HELI_HP, levelOf(w, 'up-heli')),
		knives: at(ARMORY_KNIVES, levelOf(w, 'up-armory')),
		cash: at(LAB_CASH, levelOf(w, 'up-lab')) + sets.reduce((n, s) => n + s.bonus, 0),
		warBonus: at(WAR_BONUS, levelOf(w, 'up-war')),
		simHp: at(SIM_HP, levelOf(w, 'up-sim')),
		mates: at(LOCKER_MATES, levelOf(w, 'up-locker')),
		pressRate: press ? Math.round(at(PRESS_RATE, press) * (1 + at(COMMS_PRESS, levelOf(w, 'up-comms')))) : 0,
		pressCap: press ? at(PRESS_CAP, press) : 0,
		sets: sets.map((s) => s.id)
	};
}

/** what the money printer holds now (a clock set back never takes cash away; it stops at its cap) */
export function pressHolds(w: Workshop, now: number): number {
	const p = perksOf(w);
	if (!p.pressRate || !w.pressAt) return 0;
	const hours = Math.max(0, now - w.pressAt) / 3_600_000;
	return Math.min(p.pressCap, Math.floor(hours * p.pressRate));
}
/** empty the printer: the cash and the new state */
export function emptyPress(w: Workshop, now: number): { cash: number; state: Workshop } {
	const cash = pressHolds(w, now);
	if (cash <= 0) return { cash: 0, state: w };
	// keep the part-dollar it was printing (the time it took to print `cash` is used up, not more)
	const used = (cash / perksOf(w).pressRate) * 3_600_000;
	const full = cash >= perksOf(w).pressCap;
	return { cash, state: { ...w, pressAt: full ? now : Math.min(now, Math.round(w.pressAt + used)) } };
}

export const rankOf = (spent: number) => {
	let i = 0;
	RANKS.forEach((r, j) => {
		if (spent >= r.at) i = j;
	});
	return i;
};

/** the vault's gold pile: 0 (nothing) … 1 (a mountain), on a log scale of the wallet */
export const pileOf = (wallet: number) => (wallet < 100 ? 0 : Math.min(1, Math.log10(wallet / 100) / 4));

/**
 * The Workshop things drawn in the HQ (paint, floors, neon, light modes, pets, the printer, the showpieces, the burger
 * items, the upgrades' looks) were drawn by Claude, not GPT. The user (2026-12-09): "Ta bort alla upgrades till
 * headquartersen som är ritade av dig själv … lägg dem åt sidan tills de blir omritade" + "bara det visuella".
 * false = the HQ draws none of them; buying, the save and every bonus (HP, knives, cash, printer) still work.
 * Bring back = true (or draw them anew from GPT pictures first).
 */
export const WS_ART_ON = false;

/** the HQ drawing's view of the workshop: what to draw where (hqRender.ts) */
export interface WsDeco {
	lv: Record<string, number>;
	paint: string | null;
	floor: string | null;
	neon: string | null;
	light: string | null;
	pet: string | null;
	/** burger items owned */
	burgers: string[];
	/** 0–1, the gold pile in the vault */
	pile: number;
	trophies: { cleared: number; total: number; secrets: number; sim: number };
	mates: number;
	rank: number;
	press: number;
}
export function decoOf(w: Workshop, burgersOwned: ReadonlySet<string>, wallet: number, trophies: WsDeco['trophies'], now: number): WsDeco {
	return {
		// the vault stays CLOSED in the HQ (user 2026-12-03: "ta bort pengarhögen och trofeerna, stäng valvet"): no open
		// door, no gold pile, no trophy cabinet, you can't walk in. Its level stays saved; only the HQ treats it as shut.
		lv: { ...w.lv, vault: 0 },
		paint: worn(w, 'paint', burgersOwned),
		floor: worn(w, 'floor', burgersOwned),
		neon: worn(w, 'neon', burgersOwned),
		light: worn(w, 'light', burgersOwned),
		pet: worn(w, 'pet', burgersOwned),
		burgers: [...burgersOwned].sort(),
		pile: 0,
		trophies,
		mates: perksOf(w).mates,
		rank: rankOf(w.spent),
		press: pressHolds(w, now)
	};
}
/** a key that changes when the still picture of the HQ must be redrawn (the cache in hqRender.ts) */
export const decoKey = (d: WsDeco | null) =>
	d ? JSON.stringify([d.lv, d.paint, d.floor, d.neon, d.light, d.burgers, d.mates, Math.round(d.pile * 20), d.trophies]) : '';

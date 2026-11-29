/**
 * Abscars Madness: Customize your character (2026-11-29, the user: "Lägg till en customize your character-sida också,
 * där man kan ändra allting på sin gubbe visuellt … upp, ner, vänster, höger, färger … ta lite inspiration från alla
 * olika burgershopsen och burger swag … lägga in lite cosmetics"; then "Strunta i att ändra storlek på grejer").
 * Opened from the Locker in the HQ. Per operator you pick colours for the body parts and wear one piece of gear in each
 * of four slots (hat, face, neck, back); every piece can be nudged up / down / left / right and recoloured.
 * The gear is our own, drawn in outfitArt.ts after the BurgiShop / BurgiDrip vibe (burgers, fries, gold, leaves),
 * no brand names or logos.
 * 2026-11-29 later: moved into its own Barbershop room in the HQ (the user: "en liten barbershop i headquartersen …
 * köpa till saker och cosmetics"), with a Hair slot and pieces you buy with looted cash (`price`). What you bought is
 * kept in the Madness save (`camp.barber`, see cleanBarber) because the wallet lives there.
 *
 * Saved per device under `mw4-camo-grind:madness-outfit` as `{ v: 1, by: { <op>: Outfit } }` (not synced).
 * Gear ids start with "o-" and are never renamed or reused. Pure (type-only imports): scripts/madness-outfit.test.js.
 */
import type { Look } from './painter.ts';

export const OUTFIT_KEY = 'mw4-camo-grind:madness-outfit';

export const GEAR_SLOTS = ['hair', 'hat', 'face', 'neck', 'back'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export interface GearItem {
	id: string;
	slot: GearSlot;
	name: string;
	/** the colour it comes in (the part you can recolour) */
	col: string;
	/** looted cash it costs in the Barbershop (omitted = free) */
	price?: number;
}

const g = (id: string, slot: GearSlot, name: string, col: string, price?: number): GearItem => ({ id, slot, name, col, ...(price ? { price } : {}) });

export const GEAR: GearItem[] = [
	// hair (the Barbershop's cuts; drawn over the operator's own head, under a hat)
	g('o-hair-buzz', 'hair', 'Buzz Cut', '#2a1c12'),
	g('o-hair-fade', 'hair', 'Fresh Fade', '#1a1410'),
	g('o-hair-slick', 'hair', 'Slick Back', '#20160e', 900),
	g('o-hair-mohawk', 'hair', 'Mohawk', '#d8322b', 1500),
	g('o-hair-spikes', 'hair', 'Spikes', '#f2c02a', 1800),
	g('o-hair-bun', 'hair', 'Top Knot', '#3a2414', 2000),
	g('o-hair-afro', 'hair', 'Afro', '#2a1a10', 2500),
	g('o-hair-mullet', 'hair', 'Mullet', '#8a5a2a', 3000),
	g('o-hair-dreads', 'hair', 'Dreads', '#2e2014', 3500),
	g('o-hair-gold', 'hair', 'Golden Flat-top', '#f2c02a', 7500),
	// hats
	g('o-hat-burger', 'hat', 'Burger Bun Cap', '#d08a3a'),
	g('o-hat-snap', 'hat', 'BURGI Snapback', '#d8322b'),
	g('o-hat-beanie', 'hat', 'Skedd Beanie', '#3a8a3a'),
	g('o-hat-chef', 'hat', 'Grill Master Toque', '#f4f1ea'),
	g('o-hat-crown', 'hat', 'Kush Crown', '#f2c02a'),
	g('o-hat-fries', 'hat', 'Fry Box Hat', '#d8322b'),
	g('o-hat-bucket', 'hat', 'Bucket Hat', '#c9b48a'),
	g('o-hat-ranch', 'hat', 'Ranch Hat', '#7a4e2a'),
	g('o-hat-halo', 'hat', 'Halo', '#ffe680'),
	g('o-hat-top', 'hat', 'Burger Baron Top Hat', '#1a1a1e', 4000),
	// face
	g('o-face-shades', 'face', 'Night Shades', '#141418'),
	g('o-face-pixel', 'face', 'Pixel Shades', '#0c0c0e'),
	g('o-face-visor', 'face', 'Neon Visor', '#39ff9a'),
	g('o-face-bandana', 'face', 'Bandana', '#c42a2a'),
	g('o-face-mask', 'face', 'Gas Mask', '#3a3f36'),
	g('o-face-clown', 'face', 'Clown Nose', '#ff2a2a'),
	g('o-face-stache', 'face', 'Grill Stache', '#4a2e1a'),
	g('o-face-monocle', 'face', 'Gold Monocle', '#f2c02a', 3000),
	g('o-face-beard', 'face', 'Big Beard', '#3a2414', 2500),
	// neck
	g('o-neck-burger', 'neck', 'Burger Chain', '#f2c02a'),
	g('o-neck-cuban', 'neck', 'Thick Gold Chain', '#f2c02a'),
	g('o-neck-leaf', 'neck', 'Leaf Pendant', '#5ad23a'),
	g('o-neck-kicks', 'neck', 'Hung Kicks', '#f4f4f4'),
	g('o-neck-scarf', 'neck', 'Scarf', '#e8b030'),
	g('o-neck-ice', 'neck', 'Iced-out Chain', '#dff4ff', 8000),
	// back
	g('o-back-cape', 'back', 'Cape', '#8a1e2a'),
	g('o-back-pack', 'back', 'Burger Backpack', '#d08a3a'),
	g('o-back-jet', 'back', 'Soda Jetpack', '#d8322b'),
	g('o-back-wings', 'back', 'Wings', '#f4f4f8'),
	g('o-back-sword', 'back', 'Sheathed Blade', '#2a2a30'),
	g('o-back-quiver', 'back', 'Fry Quiver', '#d8322b'),
	g('o-back-grill', 'back', 'Backyard Grill', '#b8261a', 6000)
];
export const GEAR_BY_ID = new Map(GEAR.map((x) => [x.id, x]));

/** the body colours you can change; which ones a look has depends on its kind (see colourKeys) */
export const COLOUR_KEYS = ['skin', 'top', 'vest', 'pouch', 'pants', 'boot', 'glove', 'accent', 'coat', 'cape', 'metal'] as const;
export type ColourKey = (typeof COLOUR_KEYS)[number];

/** how far a piece can be nudged each way (world units; the figure is ~91 tall) */
export const NUDGE_MAX = 14;

export interface Worn {
	id: string;
	/** recoloured (omitted = the piece's own colour) */
	col?: string;
	x?: number;
	y?: number;
}

export interface Outfit {
	col: Partial<Record<ColourKey, string>>;
	gear: Partial<Record<GearSlot, Worn>>;
}

export interface OutfitSave {
	v: 1;
	by: Record<string, Outfit>;
}

export const emptyOutfit = (): Outfit => ({ col: {}, gear: {} });

const HEX = /^#[0-9a-f]{6}$/i;
const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);
const clampN = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-NUDGE_MAX, Math.min(NUDGE_MAX, Math.round(v))) : 0);

/** read one outfit: bad colours and unknown gear are left out, nudges are clamped (never drops the whole outfit) */
export function cleanOutfit(raw: unknown): Outfit {
	const o = emptyOutfit();
	if (!raw || typeof raw !== 'object') return o;
	const r = raw as { col?: unknown; gear?: unknown };
	if (r.col && typeof r.col === 'object') {
		for (const k of COLOUR_KEYS) {
			const v = (r.col as Record<string, unknown>)[k];
			if (isHex(v)) o.col[k] = v.toLowerCase();
		}
	}
	if (r.gear && typeof r.gear === 'object') {
		for (const s of GEAR_SLOTS) {
			const w = (r.gear as Record<string, unknown>)[s] as Worn | undefined;
			if (!w || typeof w !== 'object' || typeof w.id !== 'string') continue;
			const item = GEAR_BY_ID.get(w.id);
			if (!item || item.slot !== s) continue;
			const out: Worn = { id: w.id };
			if (isHex(w.col)) out.col = w.col.toLowerCase();
			const x = clampN(w.x), y = clampN(w.y);
			if (x) out.x = x;
			if (y) out.y = y;
			o.gear[s] = out;
		}
	}
	return o;
}

export function cleanSave(raw: unknown): OutfitSave {
	const save: OutfitSave = { v: 1, by: {} };
	const by = raw && typeof raw === 'object' ? (raw as { by?: unknown }).by : null;
	if (by && typeof by === 'object') {
		for (const [op, o] of Object.entries(by as Record<string, unknown>)) {
			if (!/^[a-z]{1,20}$/.test(op)) continue;
			save.by[op] = cleanOutfit(o);
		}
	}
	return save;
}

/** the colour keys that actually show on this look */
export function colourKeys(base: Look): ColourKey[] {
	if (base.endo) return ['metal', 'accent'];
	const keys: ColourKey[] = ['skin', 'top', 'vest', 'pouch', 'pants', 'boot', 'glove', 'accent'];
	if (base.coat) keys.push('coat');
	if (base.cape) keys.push('cape');
	return keys;
}

/** what a colour key is on the look right now (the base's own colour when not changed) */
export function colourOf(base: Look, o: Outfit, k: ColourKey): string {
	const v = o.col[k];
	if (v) return v;
	if (k === 'metal') return base.metal ?? '#aab2bc';
	if (k === 'coat') return base.coat?.col ?? '#333333';
	if (k === 'cape') return base.cape ?? '#333333';
	return (base[k] as string | undefined) ?? '#333333';
}

/** an outfit is "nothing changed" (the plain look) */
export const isPlain = (o: Outfit) => !Object.keys(o.col).length && !Object.keys(o.gear).length;

/** the base look with the outfit's colours and gear on it */
export function applyOutfit(base: Look, o: Outfit): Look {
	if (isPlain(o)) return base;
	const L: Look = { ...base };
	const c = o.col;
	for (const k of ['skin', 'top', 'vest', 'pouch', 'pants', 'boot', 'glove', 'accent'] as const) if (c[k]) L[k] = c[k]!;
	// knee pads follow the trousers when those change (a darker shade), so they don't stick out
	if (c.pants && !base.endo) L.knee = darker(c.pants);
	if (c.top && base.camo) L.camo = undefined;
	if (c.coat && base.coat) L.coat = { ...base.coat, col: c.coat };
	if (c.cape && base.cape) L.cape = c.cape;
	if (c.metal && base.endo) L.metal = c.metal;
	const gear: NonNullable<Look['gear']> = {};
	for (const s of GEAR_SLOTS) {
		const w = o.gear[s];
		const item = w && GEAR_BY_ID.get(w.id);
		if (!w || !item) continue;
		gear[s] = { id: w.id, col: w.col ?? item.col, x: w.x ?? 0, y: w.y ?? 0 };
	}
	if (Object.keys(gear).length) L.gear = gear;
	return L;
}

function darker(h: string) {
	const n = parseInt(h.slice(1), 16);
	const f = (v: number) => Math.round(v * 0.7).toString(16).padStart(2, '0');
	return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

/** wear / take off / change a piece (returns a new outfit) */
export function wearGear(o: Outfit, slot: GearSlot, id: string | null): Outfit {
	const gear = { ...o.gear };
	if (!id) delete gear[slot];
	else {
		const item = GEAR_BY_ID.get(id);
		if (!item || item.slot !== slot) return o;
		const keep = gear[slot];
		// a new piece keeps the nudge you gave the old one (the head is the same size), but its own colour
		gear[slot] = { id, ...(keep?.x ? { x: keep.x } : {}), ...(keep?.y ? { y: keep.y } : {}) };
	}
	return { ...o, gear };
}

export function nudgeGear(o: Outfit, slot: GearSlot, dx: number, dy: number): Outfit {
	const w = o.gear[slot];
	if (!w) return o;
	const x = clampN((w.x ?? 0) + dx), y = clampN((w.y ?? 0) + dy);
	const next: Worn = { id: w.id, ...(w.col ? { col: w.col } : {}), ...(x ? { x } : {}), ...(y ? { y } : {}) };
	return { ...o, gear: { ...o.gear, [slot]: next } };
}

export function recolourGear(o: Outfit, slot: GearSlot, col: string | null): Outfit {
	const w = o.gear[slot];
	if (!w) return o;
	const next: Worn = { ...w };
	if (col && isHex(col)) next.col = col.toLowerCase();
	else delete next.col;
	return { ...o, gear: { ...o.gear, [slot]: next } };
}

export function setColour(o: Outfit, k: ColourKey, col: string | null): Outfit {
	const c = { ...o.col };
	if (col && isHex(col)) c[k] = col.toLowerCase();
	else delete c[k];
	return { ...o, col: c };
}

/** swatches offered next to the colour picker: the burger joint's own colours first, then the usual kit */
export const SWATCHES = [
	'#d8322b', // ketchup
	'#f2c02a', // mustard / gold
	'#5ad23a', // lettuce
	'#d08a3a', // bun
	'#5a3418', // patty
	'#ff8a1e', // cheese
	'#f4f1ea', // mayo
	'#1a1a1e', // black
	'#aab2bc', // chrome
	'#3a78ac', // blue
	'#7a2ab8', // purple
	'#ff4fa8', // pink
	'#1aa79a', // teal
	'#5d6136', // olive
	'#e0a420', // amber
	'#c8936a' // tan
];

// ---------- the Barbershop: buying pieces with looted cash ----------

/** what you bought in the Barbershop: piece ids + the cash it cost (kept in the Madness save as camp.barber) */
export interface Barber {
	own: string[];
	spent: number;
}
/** read the saved Barbershop: unknown ids are left out, the spend is clamped (never the whole record dropped) */
export function cleanBarber(raw: unknown): Barber {
	const r = raw && typeof raw === 'object' ? (raw as { own?: unknown; spent?: unknown }) : {};
	const own = Array.isArray(r.own) ? [...new Set(r.own.filter((id): id is string => typeof id === 'string' && !!GEAR_BY_ID.get(id)?.price))] : [];
	const sp = typeof r.spent === 'number' && Number.isFinite(r.spent) ? Math.max(0, Math.min(1e9, Math.round(r.spent))) : 0;
	return { own, spent: sp };
}
/** you may wear it: free, or bought */
export const owns = (b: Barber, id: string) => !GEAR_BY_ID.get(id)?.price || b.own.includes(id);
/** buy a piece: the new Barbershop record, or why not */
export function buyGear(b: Barber, id: string, wallet: number): { ok: true; barber: Barber } | { ok: false; why: 'unknown' | 'owned' | 'cash' } {
	const item = GEAR_BY_ID.get(id);
	if (!item?.price) return { ok: false, why: item ? 'owned' : 'unknown' };
	if (b.own.includes(id)) return { ok: false, why: 'owned' };
	if (wallet < item.price) return { ok: false, why: 'cash' };
	return { ok: true, barber: { own: [...b.own, id], spent: b.spent + item.price } };
}

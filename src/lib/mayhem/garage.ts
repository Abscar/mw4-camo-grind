/**
 * Abscars Madness: the car dealer + the garage (2026-11-30, the user: "bygger en bilhandlare … samla ihop pengar till
 * att köpa sig en bil … de bilarna man köper kan man byta i inställningar så att du kan använda dem i alla framtida
 * bilrelaterade minigames … ett garage där vi skruvar och donar på bilen och stylar och lackar", the old street-racing
 * games as inspiration). Pure: no DOM. The drawings are carModelsArt.ts; the panels MadnessCarDealer / MadnessGarage.
 *
 * Saved in the Madness save as `camp.garage` (MayhemPage). Cars cost looted cash (the wallet), so does every part.
 * Parts are bought once and then fit every car you own; colours are free. Each car keeps its own styling.
 *
 * STORED IDS: car ids (carModelsArt `CAR_MODELS[].id`) and part ids. Never rename or reuse one.
 */
import { CAR_MODELS, STOCK_TUNE, type CarModel, type CarTune, type Finish, type HoodKind, type KitKind, type VinylKind, type WheelStyle, type WingKind } from './carModelsArt.ts';

export interface CarOffer {
	id: string;
	/** our own nickname, shown in the game (no maker names on the page) */
	nick: string;
	/** what it is, a few words */
	kind: string;
	price: number;
	/** 1 … 10, just for the showroom bars */
	speed: number;
	grip: number;
	style: number;
}

/** the showroom, cheapest first */
export const CAR_OFFERS: CarOffer[] = [
	{ id: 'v244', nick: 'Tjugofyran', kind: 'Swedish brick saloon · 70s–90s', price: 6000, speed: 3, grip: 4, style: 5 },
	{ id: 'v245', nick: 'Herrgårdsvagnen', kind: 'The long estate · 70s–90s', price: 7500, speed: 3, grip: 4, style: 6 },
	{ id: 'v744', nick: 'Tegelstenen', kind: 'Dead-straight 80s saloon', price: 11000, speed: 4, grip: 4, style: 5 },
	{ id: 'v745', nick: 'Tegelkombin', kind: 'The brick, as an estate', price: 13000, speed: 4, grip: 4, style: 6 },
	{ id: 'v940', nick: 'Niofyran', kind: 'Soft-edged 90s saloon', price: 18000, speed: 5, grip: 5, style: 5 },
	{ id: 'v945', nick: 'Niofemman', kind: 'The 90s family hauler', price: 21000, speed: 5, grip: 5, style: 6 },
	{ id: 'v70p2', nick: 'Familjeraketen', kind: 'Late-2000s family estate', price: 30000, speed: 6, grip: 6, style: 6 },
	{ id: 'ae86', nick: 'Hachiroku', kind: 'Light 80s hatch, rear drive', price: 38000, speed: 5, grip: 8, style: 8 },
	{ id: 's13', nick: 'Kaze 13', kind: 'Late-80s drift coupé', price: 48000, speed: 7, grip: 7, style: 8 },
	{ id: 'impreza-bugeye', nick: 'Bug-Eye', kind: 'Rally saloon, round lamps', price: 65000, speed: 8, grip: 9, style: 8 },
	{ id: 's15', nick: 'Kaze 15', kind: 'The last of the drift coupés', price: 85000, speed: 9, grip: 8, style: 9 }
];
export const OFFER_BY_ID = new Map(CAR_OFFERS.map((o) => [o.id, o]));
export const MODEL_BY_ID = new Map<string, CarModel>(CAR_MODELS.map((m) => [m.id, m]));

// ---------- parts ----------

export type PartGroup = 'finish' | 'rim' | 'drop' | 'wing' | 'kit' | 'hood' | 'tint' | 'neon' | 'vinyl';
export interface Part {
	id: string;
	group: PartGroup;
	name: string;
	price: number;
}
const p = (id: string, group: PartGroup, name: string, price: number): Part => ({ id, group, name, price });

export const PARTS: Part[] = [
	p('fin-metallic', 'finish', 'Metallic flake', 1500),
	p('fin-matte', 'finish', 'Matte', 3500),
	p('fin-pearl', 'finish', 'Pearl shift', 5000),
	p('fin-chrome', 'finish', 'Chrome wrap', 15000),
	p('rim-hubcap', 'rim', 'Dish caps', 500),
	p('rim-slots', 'rim', 'Turbine', 1200),
	p('rim-star', 'rim', 'Star 8', 2000),
	p('rim-spoke5', 'rim', 'Five spoke', 3000),
	p('rim-mesh', 'rim', 'Mesh', 4500),
	p('rim-spoke8', 'rim', 'Deep dish', 6000),
	p('drop-1', 'drop', 'Lowered', 1000),
	p('drop-2', 'drop', 'Slammed', 2500),
	p('drop-3', 'drop', 'On the floor', 5000),
	p('wing-duck', 'wing', 'Ducktail', 1500),
	p('wing-gt', 'wing', 'GT wing', 4000),
	p('wing-tall', 'wing', 'Sky-high wing', 8000),
	p('kit-street', 'kit', 'Street kit', 3000),
	p('kit-race', 'kit', 'Wide race kit', 9000),
	p('hood-vents', 'hood', 'Vented bonnet', 1500),
	p('hood-scoop', 'hood', 'Scoop bonnet', 2500),
	p('hood-carbon', 'hood', 'Carbon bonnet', 6000),
	p('tint-2', 'tint', 'Dark tint', 800),
	p('tint-3', 'tint', 'Limo tint', 2000),
	p('neon', 'neon', 'Underglow', 5000),
	p('vinyl-stripes', 'vinyl', 'Side stripes', 1000),
	p('vinyl-checker', 'vinyl', 'Checker band', 1500),
	p('vinyl-twotone', 'vinyl', 'Two-tone', 1500),
	p('vinyl-slash', 'vinyl', 'Slash', 2000),
	p('vinyl-number', 'vinyl', 'Race number', 2000),
	p('vinyl-flames', 'vinyl', 'Flames', 4000)
];
export const PART_BY_ID = new Map(PARTS.map((x) => [x.id, x]));

/** the choices each styling field offers, in menu order */
export const FINISHES: Finish[] = ['gloss', 'metallic', 'matte', 'pearl', 'chrome'];
export const RIMS: (WheelStyle | 'stock')[] = ['stock', 'hubcap', 'slots', 'star', 'spoke5', 'mesh', 'spoke8'];
export const WINGS: WingKind[] = ['stock', 'none', 'duck', 'gt', 'tall'];
export const KITS: KitKind[] = ['stock', 'street', 'race'];
export const HOODS: HoodKind[] = ['stock', 'vents', 'scoop', 'carbon'];
export const VINYLS: VinylKind[] = ['none', 'stripes', 'checker', 'twotone', 'slash', 'number', 'flames'];
export const DROPS = [0, 1, 2, 3];
export const TINTS = [0, 1, 2, 3];

/** free colours: paint, rims, vinyls, underglow */
export const PAINTS = ['#e9e6dc', '#c0c4c9', '#6f7f8e', '#2c3036', '#111214', '#7a1b22', '#c8141e', '#ff6a1a', '#efbe17', '#9be03a', '#2b4a3a', '#1aa6a0', '#5ab8f0', '#1d3c9c', '#1d2a40', '#5b2bd6', '#ff2a8a', '#5e1f2a'];
export const RIM_COLORS = ['#cfd3d8', '#f4f4f4', '#2a2c30', '#c9a34a', '#b58a3a', '#d8473a', '#5ab8f0', '#9be03a'];
export const NEONS = ['#26e0ff', '#ff2aa8', '#9be03a', '#ffd23a', '#8a5cff', '#ff3a3a', '#ffffff'];
export const VINYL_COLORS = ['#f4f4f4', '#111214', '#ff2a8a', '#ff3a1a', '#efbe17', '#26e0ff', '#9be03a', '#c9a34a'];

/** the part a styling choice needs (null = free) */
export function partFor<K extends keyof CarTune>(field: K, value: CarTune[K]): string | null {
	switch (field) {
		case 'finish':
			return value === 'gloss' ? null : `fin-${value}`;
		case 'rim':
			return value === 'stock' ? null : `rim-${value}`;
		case 'drop':
			return (value as number) > 0 ? `drop-${value}` : null;
		case 'wing':
			return value === 'stock' || value === 'none' ? null : `wing-${value}`;
		case 'kit':
			return value === 'stock' ? null : `kit-${value}`;
		case 'hood':
			return value === 'stock' ? null : `hood-${value}`;
		case 'tint':
			return (value as number) >= 2 ? `tint-${value}` : null;
		case 'neon':
			return value ? 'neon' : null;
		case 'vinyl':
			return value === 'none' ? null : `vinyl-${value}`;
		default:
			return null;
	}
}

// ---------- the saved state ----------

export interface Garage {
	/** cars bought, in buying order */
	own: string[];
	/** the car the minigames use (null = the game's own car) */
	active: string | null;
	/** each car's styling */
	tunes: Record<string, CarTune>;
	/** parts bought (fit every car) */
	parts: string[];
	/** everything spent here (the page subtracts it from the wallet) */
	spent: number;
}
export const NO_GARAGE: Garage = { own: [], active: null, tunes: {}, parts: [], spent: 0 };

const HEX = /^#[0-9a-f]{6}$/i;
const pick = <T>(list: readonly T[], v: unknown, fb: T): T => (list.includes(v as T) ? (v as T) : fb);
const step = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : fb);

/** a stored styling, every field checked (unknown → stock) */
export function cleanTune(raw: unknown): CarTune {
	const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const S = STOCK_TUNE;
	return {
		paint: typeof r.paint === 'string' && HEX.test(r.paint) ? r.paint : null,
		finish: pick(FINISHES, r.finish, S.finish),
		rim: pick(RIMS, r.rim, S.rim),
		rimColor: typeof r.rimColor === 'string' && HEX.test(r.rimColor) ? r.rimColor : S.rimColor,
		drop: step(r.drop, S.drop),
		wing: pick(WINGS, r.wing, S.wing),
		kit: pick(KITS, r.kit, S.kit),
		hood: pick(HOODS, r.hood, S.hood),
		tint: step(r.tint, S.tint),
		neon: typeof r.neon === 'string' && HEX.test(r.neon) ? r.neon : null,
		vinyl: pick(VINYLS, r.vinyl, S.vinyl),
		vinylColor: typeof r.vinylColor === 'string' && HEX.test(r.vinylColor) ? r.vinylColor : S.vinylColor
	};
}

/** the stored garage, cleaned (unknown cars/parts dropped one by one, never the whole thing) */
export function cleanGarage(raw: unknown): Garage {
	if (!raw || typeof raw !== 'object') return { ...NO_GARAGE, own: [], tunes: {}, parts: [] };
	const r = raw as Record<string, unknown>;
	const own = Array.isArray(r.own) ? [...new Set(r.own.filter((x): x is string => typeof x === 'string' && OFFER_BY_ID.has(x)))] : [];
	const parts = Array.isArray(r.parts) ? [...new Set(r.parts.filter((x): x is string => typeof x === 'string' && PART_BY_ID.has(x)))] : [];
	const tunes: Record<string, CarTune> = {};
	const rt = r.tunes && typeof r.tunes === 'object' ? (r.tunes as Record<string, unknown>) : {};
	for (const id of own) if (rt[id]) tunes[id] = cleanTune(rt[id]);
	const active = typeof r.active === 'string' && own.includes(r.active) ? r.active : null;
	// clamp, never drop: a broken number must not wipe the garage
	const spent = typeof r.spent === 'number' && Number.isFinite(r.spent) ? Math.max(0, Math.min(1e12, Math.round(r.spent))) : 0;
	return { own, active, tunes, parts, spent };
}

export const owns = (g: Garage, carId: string) => g.own.includes(carId);
export const hasPart = (g: Garage, partId: string | null) => partId === null || g.parts.includes(partId);
export const tuneOf = (g: Garage, carId: string): CarTune => g.tunes[carId] ?? { ...STOCK_TUNE };

export type CarBuy = 'ok' | 'owned' | 'broke' | 'unknown';

/** buy a car; your first car becomes the active one */
export function buyCar(g: Garage, carId: string, wallet: number): { result: 'ok'; state: Garage; price: number } | { result: Exclude<CarBuy, 'ok'> } {
	const o = OFFER_BY_ID.get(carId);
	if (!o) return { result: 'unknown' };
	if (owns(g, carId)) return { result: 'owned' };
	if (wallet < o.price) return { result: 'broke' };
	return {
		result: 'ok',
		price: o.price,
		state: { ...g, own: [...g.own, carId], active: g.active ?? carId, tunes: { ...g.tunes, [carId]: { ...STOCK_TUNE } }, spent: g.spent + o.price }
	};
}

/** buy a part once (it then fits every car) */
export function buyPart(g: Garage, partId: string, wallet: number): { result: 'ok'; state: Garage; price: number } | { result: Exclude<CarBuy, 'ok'> } {
	const part = PART_BY_ID.get(partId);
	if (!part) return { result: 'unknown' };
	if (g.parts.includes(partId)) return { result: 'owned' };
	if (wallet < part.price) return { result: 'broke' };
	return { result: 'ok', price: part.price, state: { ...g, parts: [...g.parts, partId], spent: g.spent + part.price } };
}

/** change one styling field on a car you own (only with parts you own); null = not allowed */
export function setTune<K extends keyof CarTune>(g: Garage, carId: string, field: K, value: CarTune[K]): Garage | null {
	if (!owns(g, carId)) return null;
	if (!hasPart(g, partFor(field, value))) return null;
	const next = cleanTune({ ...tuneOf(g, carId), [field]: value });
	if (next[field] !== value) return null;
	return { ...g, tunes: { ...g.tunes, [carId]: next } };
}

/** pick the car the minigames use (null = the game's own car) */
export function setActive(g: Garage, carId: string | null): Garage | null {
	if (carId !== null && !owns(g, carId)) return null;
	return { ...g, active: carId };
}

/** what the minigames draw: the active car and its styling, or null for the game's own car */
export interface RideDraw {
	model: CarModel;
	tune: CarTune;
}
export function rideOf(g: Garage): RideDraw | null {
	if (!g.active) return null;
	const model = MODEL_BY_ID.get(g.active);
	return model ? { model, tune: tuneOf(g, g.active) } : null;
}

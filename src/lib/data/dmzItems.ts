/**
 * DMZ items for Modern Warfare 4 (2026), for the DMZ item lookup page (/dmz/, 2026-12-03, the user: "an app I can
 * keep open on the PC while playing DMZ: I find an item, type it quickly and see what it's for, what you can
 * craft with it, what it's worth").
 *
 * Collected from the DMZ databases listed in DMZ_SOURCES (read 2026-12-03). The sites often disagree on sell
 * values, so every value keeps its source (`v`), and the page shows the spread. What an item is for and the
 * keep advice come from the sites too; anything only one shaky source says is `verified: false`.
 * Never copy values from ggranked (every recipe at exactly $5,000, items no other site has): left out on purpose.
 *
 * Pure, so the tests can run it (scripts/dmz-items.test.js). Item ids (`slug(name)`) are STORED by the
 * keep list (lib/dmzKeep.ts, 2026-12-03): never rename an item without keeping its old id.
 */

export type DmzSourceId = 'c' | 'w' | 'm' | 'x' | 'i';

export interface DmzSource {
	id: DmzSourceId;
	name: string;
	url: string;
	/** the date the site itself shows (updated / checked) */
	date: string;
}

export const DMZ_SOURCES: readonly DmzSource[] = [
	{ id: 'w', name: 'wzstats.gg', url: 'https://wzstats.gg/mw4/dmz/loot', date: '2026-12-03' },
	{ id: 'x', name: 'DMZ Codex', url: 'https://dmzcodex.com/items/', date: '2026-12-03' },
	{ id: 'i', name: 'DMZ Interactive Map', url: 'https://dmzinteractivemap.com/items', date: '2026-11-17' },
	{ id: 'm', name: 'MetaRadar', url: 'https://metaradar.gg/modernwarfare4/dmz/keep-or-sell', date: '2026-10-28' },
	{ id: 'c', name: 'CODMunity', url: 'https://codmunity.gg/dmz/items', date: '2026-10-26' }
];

/** where the key doors, routes and key drops come from (read 2026-12-03, the user: "keys too, where they go, the easiest way there") */
export const KEY_SOURCES: readonly Omit<DmzSource, 'id'>[] = [
	{ name: 'MetaRadar keys', url: 'https://metaradar.gg/modernwarfare4/dmz/keys', date: '2026-11-23' },
	{ name: 'DMZ Interactive Map keys', url: 'https://dmzinteractivemap.com/keys', date: '2026-11-16' },
	{ name: 'Hajin DMZ Keys', url: 'https://hajindmzkeys.com/keys/', date: '2026-11-10' },
	{ name: 'AllThingsHow', url: 'https://allthings.how/modern-warfare-4-dmz-key-locations-which-door-each-key-opens/', date: '2026-10-21' }
];

/** the day this list was put together from the sources */
export const DMZ_CHECKED = '2026-12-03';

export type DmzCategory =
	| 'consumable'
	| 'armor'
	| 'backpack'
	| 'tactical'
	| 'lethal'
	| 'field'
	| 'fire'
	| 'gear'
	| 'ingredient'
	| 'resource'
	| 'valuable'
	| 'dogtag'
	| 'key'
	| 'manual'
	| 'kit'
	| 'mission';

export type DmzRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'ultra';

export const DMZ_CATEGORIES: Record<DmzCategory, { name: string; about: string }> = {
	consumable: { name: 'Consumable', about: 'Used up when you use it in a match.' },
	armor: { name: 'Plate carrier', about: 'Armor vest: more plate slots = more armor.' },
	backpack: { name: 'Backpack', about: 'More loot slots. Items in secure slots are kept even if you fail to exfil.' },
	tactical: { name: 'Tactical', about: 'Tactical equipment slot.' },
	lethal: { name: 'Lethal', about: 'Lethal equipment slot.' },
	field: { name: 'Field upgrade', about: 'Field upgrade slot.' },
	fire: { name: 'Fire support', about: 'Call-in item (killstreak-style) you carry in your bag.' },
	gear: { name: 'Gear', about: 'Worn gear for special areas (night, radiation, high drops).' },
	ingredient: {
		name: 'Ingredient',
		about: 'Crafting ingredient. Commanders drop the rare ones.'
	},
	resource: { name: 'Resource', about: 'Basic 3D printer material.' },
	valuable: { name: 'Valuable', about: 'Intel, a trophy or a cash item that you carry out.' },
	dogtag: { name: 'Dog tag', about: 'Dog tag: progression item, not a cash item.' },
	key: {
		name: 'Key',
		about:
			'Opens a locked room on Hajin. Locked rooms have better loot and a higher chance of weapon manuals. Keep it in a secure slot until you use it: keys only sell for $100.'
	},
	manual: {
		name: 'Weapon manual',
		about:
			'Extract it to unlock the gun at the FOB Gunsmith (the Gunsmith opens at DMZ level 10). Pays 5,000 DMZ cash on extract, even for a duplicate. 37 manuals in all.'
	},
	kit: { name: 'Kit', about: 'Unpack it at the FOB Survival Kits station to move its supplies to your stash.' },
	mission: { name: 'Mission item', about: 'Needed for a mission, an order or a repair. Not a cash item.' }
};

export type DmzAdvice = 'keep' | 'sell' | 'use' | 'extract';
export type DmzThreat = 'low' | 'medium' | 'high' | 'critical' | 'extreme';

export interface DmzItem {
	id: string;
	name: string;
	cat: DmzCategory;
	rarity?: DmzRarity;
	/** sell value in DMZ cash per source */
	v?: Partial<Record<DmzSourceId, number>>;
	/** what it's for, in a sentence */
	use?: string;
	advice?: DmzAdvice;
	/** why to keep / sell / use it, when the general rule (verdictOf) doesn't fit */
	why?: string;
	/** how to 3D print it: ingredient names + counts */
	recipe?: { ing: readonly (readonly [string, number])[]; unlock?: string };
	/** printable at the 3D printer once you have the recipe (exact ingredients not published) */
	printable?: boolean;
	/** map grid square (keys: the door's square) */
	grid?: string;
	/** keys: the place (POI · building) */
	area?: string;
	/** keys: the door itself (floor, colour, signs) */
	spot?: string;
	/** keys: the easiest way to the door, nearby exfils, gear to bring */
	route?: string;
	/** keys: what the room holds */
	inside?: string;
	/** keys: where you find the key */
	drop?: string;
	/** keys: how dangerous the area is (the game's threat level) */
	threat?: DmzThreat;
	/** keys: used up after one door, or opens again */
	uses?: 'single' | 'multi';
	/** keys that open doors in several places: every square */
	grids?: readonly string[];
	/** other names / shorthands people type */
	aka?: readonly string[];
	/** false = only one shaky source, or the sources disagree */
	verified?: boolean;
	note?: string;
}

type V = DmzItem['v'];
type Extra = Omit<DmzItem, 'id' | 'name' | 'cat' | 'rarity' | 'v'>;

export function slug(name: string): string {
	return name
		.toLowerCase()
		.replace(/['’.]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

function it(name: string, cat: DmzCategory, rarity: DmzRarity | undefined, v: V, extra: Extra = {}): DmzItem {
	return { id: slug(name), name, cat, ...(rarity ? { rarity } : {}), ...(v ? { v } : {}), ...extra };
}

const r = (unlock: string | undefined, ...ing: [string, number][]) => ({ ing, ...(unlock ? { unlock } : {}) });

const KEY_V: V = { c: 100, x: 100 };
function key(name: string, rarity: DmzRarity | undefined, grid?: string, extra: Extra = {}): DmzItem {
	return it(name, 'key', rarity, KEY_V, { advice: 'use', ...(grid ? { grid } : {}), ...extra });
}

const MANUAL_GUNS = [
	'.50 GS', 'APOC-338', 'Astaroth .57', 'Axion', 'Cronen Osprey', 'Cronen Squall', 'CSG-35', 'FiNN LMG',
	'FSS Carbon Edge 1095', 'Han 86', 'Hyeon Burst', 'ISO Nightshade', 'JAK 12', 'JOKR', 'Kastov 762', 'KG-7 Vulcan',
	'Krait P68', 'M4', 'MAR-9', 'Mojave .357', 'Mosin-Nagant', 'Oden', 'Oris 8.6', 'Patriot XMR', 'PILA',
	'PM-40 Anvil', 'PPSh-41', 'Rezi 12', 'RPG-8', 'Sang 9mm', 'Signal 50', 'Type 73', 'VEL 46', 'Warlord',
	'Wz.55 Striga', 'X-58 Nyx', 'ZLR Talonhawk'
] as const;

const BASE = 'Base resource: always keep it (MetaRadar). Loot it from containers or scrap items at the FOB.';

const RAW_ITEMS: DmzItem[] = [
	// ── consumables ──
	it('Energy Drink', 'consumable', 'common', { c: 200, w: 200, m: 200 }, { use: 'Unlimited stamina for 60 s.', recipe: r(undefined, ['Chemicals', 10], ['Metals', 10]) }),
	it('Bandage', 'consumable', 'uncommon', { c: 200, w: 100, m: 100, x: 200 }, { use: 'Temporarily restores max health when you are wounded.', advice: 'sell', recipe: r('DMZ level 2', ['Synthetics', 15], ['Chemicals', 15]) }),
	it('Pain Killers', 'consumable', 'uncommon', { c: 250, w: 250, m: 250 }, { use: 'Temporary max health and health regen.', recipe: r(undefined, ['Electronics', 15], ['Chemicals', 15]) }),
	it('Sedative Inhaler', 'consumable', 'uncommon', { c: 100, w: 250 }, { recipe: r(undefined, ['Synthetics', 15], ['Chemicals', 15]) }),
	it('Radiation Blockers', 'consumable', 'rare', { c: 300, w: 300, m: 300, x: 100 }, { use: 'Cuts the radiation penalties for 60 s.', recipe: r(undefined, ['Electronics', 15], ['Chemicals', 15]), aka: ['rad blockers'] }),
	it('Smelling Salts', 'consumable', 'rare', { c: 500, w: 500, m: 500 }, { use: 'Faster reloads and a buff for about a minute.' }),
	it('Medkit', 'consumable', 'epic', { c: 2000, w: 2000, m: 2000, x: 2000 }, { use: 'Repairs a wound and restores your max health; also works as a tourniquet.', recipe: r('DMZ level 2', ['Chemicals', 30], ['Binding Catalyst', 1], ['Biomaterials', 5]), aka: ['med kit'] }),
	it('Triage Kit', 'consumable', 'epic', undefined),
	it('Tourniquet', 'consumable', undefined, undefined, { use: 'Stops a wound from getting worse.', verified: false }),
	it('Self-Revive Kit', 'consumable', 'legendary', { c: 4000, w: 4000, m: 4000 }, { use: 'Get yourself back up when you are downed.', recipe: r('recipe at DMZ level 48', ['Biomaterials', 5], ['Binding Catalyst', 3]), aka: ['srk', 'self revive'] }),
	it('Door Breacher Charge', 'consumable', 'ultra', { c: 600, w: 600, m: 600 }, { use: 'Opens a locked door without its key. Used up when you use it.', recipe: r('reward at DMZ level 62', ['Stock Rod', 1]), aka: ['breacher'] }),

	// ── plate carriers ──
	it('Armor Plate', 'armor', 'common', { c: 150, m: 150 }, { use: 'One armor plate for your vest.', advice: 'sell', why: 'No recipe or FOB upgrade needs it: keep enough to refill your vest and sell the spares.', aka: ['plate'] }),
	it('1-Plate Armor Vest', 'armor', 'uncommon', { c: 500, w: 500, m: 500, x: 500, i: 500 }, { use: 'Plate carrier with 1 plate slot.', advice: 'sell', recipe: r(undefined, ['Synthetics', 25], ['Metals', 25]), aka: ['1 plate'] }),
	it('2-Plate Armor Vest', 'armor', 'rare', { c: 1000, w: 1000, m: 1000, x: 1000, i: 1000 }, { use: 'A more durable plate carrier with 2 plate slots.', advice: 'sell', recipe: r('DMZ level 2', ['Synthetics', 50], ['Reactive Metals', 5]), aka: ['2 plate'] }),
	it('2-Plate Ballistic Gel Vest', 'armor', 'epic', { i: 2500 }, { use: '2 plate slots; armor regen is reported.', printable: true, verified: false }),
	it('2-Plate Helmet Armor Vest', 'armor', 'epic', { i: 2500 }, { use: '2 plate slots plus headshot protection.', printable: true }),
	it('3-Plate Armor Vest', 'armor', 'epic', { c: 5000, w: 6000, m: 7500, x: 5000 }, { use: 'Plate carrier with 3 plate slots. Keep one for your own runs, sell the rest.', advice: 'keep', printable: true, aka: ['3 plate'], note: 'Some sites call it Legendary.' }),
	it('3-Plate Ballistic Gel Vest', 'armor', 'ultra', { i: 15000 }, { use: '3 plate slots; armor regen is reported.', printable: true, verified: false }),
	it('3-Plate Helmet Armor Vest', 'armor', 'ultra', { i: 15000 }, { use: '3 plate slots plus headshot protection.', printable: true }),
	it('3.5-Plate Armor Vest', 'armor', 'ultra', { i: 15000, x: 15000 }, { printable: true }),
	it('Tempered Armor Vest', 'armor', 'ultra', { i: 15000 }, { use: 'Top plate carrier. Wear it or sell the spares.', recipe: r(undefined, ['Military Composites', 2], ['Ballistic Fabric', 4], ['Rigid Synthetics', 10]) }),

	// ── backpacks ──
	it('Basic Pack', 'backpack', undefined, undefined, { use: 'The starting bag.' }),
	it('Small Backpack', 'backpack', 'uncommon', { c: 500, w: 500, m: 1000 }, { advice: 'sell', recipe: r(undefined, ['Synthetics', 25], ['Metals', 25]) }),
	it('Medium Backpack', 'backpack', 'rare', { c: 1000, w: 5000, m: 5000, x: 1000 }, { use: 'Extra item slots and secure slots: items there are kept if you fail to exfil.', recipe: r('DMZ level 2', ['Synthetics', 50], ['Rigid Synthetics', 5]) }),
	it('Medium Scavenger Backpack', 'backpack', 'epic', { c: 2500, x: 2500 }, { printable: true }),
	it('Medium Weapon Backpack', 'backpack', 'epic', { x: 2500 }, { use: 'Holds one extra weapon plus one secure slot.', printable: true }),
	it('Medium Secure Backpack', 'backpack', undefined, undefined, { use: 'Four secure slots.', printable: true }),
	it('Small Secure Backpack', 'backpack', 'epic', undefined, { recipe: r(undefined, ['Metals', 50], ['Rigid Synthetics', 10], ['Structural Alloy', 3]) }),
	it('Large Backpack', 'backpack', 'epic', { c: 8000, w: 8000, m: 8000 }, { use: 'Lots of slots, one weapon slot and two secure slots.', printable: true, note: 'Some sites call it Legendary.' }),
	it('Large Scavenger Backpack', 'backpack', 'legendary', undefined, { use: 'Three secure slots.', printable: true }),
	it('Large Secure Backpack', 'backpack', 'ultra', { i: 15000 }, { use: 'One weapon slot and four secure slots.', printable: true }),
	it('Secure Scavenger Backpack', 'backpack', 'ultra', { i: 15000 }, { recipe: r(undefined, ['Military Composites', 2], ['Nylon Laminate', 4], ['Reactive Metals', 10]) }),

	// ── tacticals ──
	it('Smoke Grenade', 'tactical', 'common', { c: 200, w: 200 }, { use: 'Smoke screen.' }),
	it('Flash Grenade', 'tactical', 'common', { c: 100, x: 100 }, { use: 'Blinds and deafens.', printable: true, aka: ['flash', 'flashbang'] }),
	it('Concussion Grenade', 'tactical', undefined, undefined, { aka: ['stun'] }),
	it('Snapshot Grenade', 'tactical', 'common', undefined, { use: 'Shows enemies near where it lands.' }),
	it('Decoy Grenade', 'tactical', 'common', { x: 50 }, { use: 'Fakes gunfire and movement.', printable: true }),
	it('Screamer Mine', 'tactical', 'common', undefined, { printable: true }),
	it('Heartbeat Sensor', 'tactical', 'uncommon', undefined, { use: 'Battery-powered scanner that shows enemies near you.', printable: true, aka: ['hbs'] }),
	it('Stim', 'tactical', 'uncommon', { c: 200, w: 400, m: 400 }, { printable: true }),
	it('Spotter Scope', 'tactical', 'rare', { c: 100 }),

	// ── lethals ──
	it('Frag Grenade', 'lethal', 'common', { c: 100, w: 250, m: 250, x: 100 }, { use: 'Grenade you can cook.', printable: true, aka: ['frag'] }),
	it('Semtex', 'lethal', 'uncommon', { w: 350 }, { use: 'Sticky grenade.' }),
	it('Sticky Grenade', 'lethal', undefined, undefined),
	it('Molotov Cocktail', 'lethal', 'common', undefined, { use: 'Fire bomb.', printable: true, aka: ['molly'] }),
	it('Thermite', 'lethal', 'common', undefined),
	it('C4', 'lethal', 'common', { i: 50 }, { use: 'Sticky explosive you set off by remote.', printable: true }),
	it('Claymore', 'lethal', 'common', { i: 50 }, { use: 'Explodes when someone walks past.', printable: true }),
	it('Proximity Mine', 'lethal', 'common', undefined, { use: 'Mine that works well against vehicles.', printable: true }),
	it('Trip Wire', 'lethal', 'uncommon', undefined, { printable: true }),
	it('Zip Gun', 'lethal', 'common', undefined, { printable: true }),
	it('Throwing Knife', 'lethal', 'uncommon', { c: 100, w: 100 }),
	it('Drill Charge', 'lethal', 'uncommon', { c: 100, x: 100 }, { use: 'Drills through a wall before it blows.', printable: true }),

	// ── field upgrades ──
	it('Ammo Box', 'field', 'uncommon', { c: 100, w: 300, m: 300, x: 100 }, { use: 'Ammo for the whole squad.', printable: true, aka: ['munitions box'] }),
	it('Armor Box', 'field', 'rare', { c: 300, w: 300, m: 300, x: 300 }, { use: 'Armor plates for the whole squad.', recipe: r(undefined, ['Reactive Metals', 1]) }),
	it('Defibrillator', 'field', 'rare', { x: 300 }, { use: 'Instantly revives a downed operator.', printable: true, aka: ['defib'] }),
	it('Revive Pistol', 'field', 'legendary', { c: 2500 }, { use: 'Revives a downed teammate from a distance.', recipe: r('reward at DMZ level 64', ['Power Regulator', 2], ['Binding Catalyst', 3], ['Detonators', 5]), verified: false }),
	it('Trophy System', 'field', 'rare', { w: 900, m: 900 }, { use: 'Shoots down incoming grenades and launchers.', printable: true }),
	it('Portable Radar', 'field', 'uncommon', undefined, { use: 'Scans for enemy positions.', printable: true }),
	it('Recon Drone', 'field', 'rare', undefined, { use: 'Drone that marks enemies.' }),
	it('Inflatable Decoy', 'field', 'uncommon', undefined, { use: 'Pops up a fake target.', printable: true }),
	it('DDOS', 'field', 'rare', undefined, { use: 'Knocks out electronics near you.', printable: true }),
	it('SAM Airburst Turret', 'field', 'rare', undefined, { printable: true }),
	it('Razor Wire Trap', 'field', 'uncommon', undefined, { use: 'Wire that slows and hurts enemies.', printable: true }),
	it('Shock Stick', 'field', 'common', undefined),
	it('Fulton Drop Marker', 'field', 'ultra', { c: 2500, x: 2500 }, { use: 'Marks a Fulton extraction point for your loot.', printable: true, aka: ['fulton'] }),
	it('Consumable Box', 'field', 'epic', undefined, { printable: true, verified: false, note: 'What is inside is not known yet.' }),
	it('Medical Box', 'field', 'legendary', { x: 2500 }, { use: 'Medical refills for the squad.', printable: true }),
	it('Hazmat Box', 'field', 'legendary', undefined, { use: 'Radiation supplies for the squad.', printable: true, verified: false }),
	it('Survivor Box', 'field', 'ultra', undefined, { printable: true }),
	it('Utility Box', 'field', 'ultra', undefined, { printable: true }),

	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it('Rebreather', 'field', 'uncommon', { i: 100 }, { advice: 'use', use: 'Lets you breathe underwater for longer. Printable at the FOB once you have the recipe.' }),
	it('Riot Shield', 'field', 'uncommon', { x: 100, i: 100 }, { advice: 'use', use: 'A shield you set down for cover; it breaks under fire. Printable once you have the recipe.' }),
	it('Seeker Drone', 'field', 'uncommon', { i: 100 }, { advice: 'use', use: 'A drone that hunts and marks nearby enemies. Printable, also in the Recon Equipment Kit.' }),
	it('Smoke Wall', 'field', 'uncommon', { i: 100 }, { advice: 'use', use: 'A rocket that leaves a wall of smoke along its path. Printable once you have the recipe.' }),

	// ── fire support ──
	it('Care Package', 'fire', 'rare', { i: 300 }, { use: 'Calls in a supply drop.', printable: true }),
	it('UAV', 'fire', 'epic', { c: 2500, w: 2500, m: 2500 }, { use: 'Shows enemies on the minimap for a while.' }),
	it('Advanced UAV', 'fire', 'legendary', { i: 2500, x: 2500 }, { use: 'Shows enemy positions and the way they face.', printable: true, aka: ['auav'] }),
	it('Combat Drone', 'fire', 'epic', { i: 1000 }, { use: 'Attack drone you fly yourself.', printable: true }),
	it('Bombing Run', 'fire', 'epic', { w: 4500, i: 1000 }, { use: 'Bombs a marked area.', printable: true }),
	it('Bomb Glider', 'fire', 'epic', { i: 1000 }, { use: 'Hand-launched glider with a bomb.', recipe: r(undefined, ['Stock Rod', 1]) }),
	it('Artillery Beacon', 'fire', 'legendary', { i: 2500 }, { use: 'Calls in shells on the beacon.', printable: true }),
	it('Impact Warhead', 'fire', 'legendary', undefined, { use: 'Punches through floors before it blows.', printable: true }),
	it('Railgun Sentry', 'fire', 'legendary', undefined, { use: 'Automatic cannon turret.', printable: true }),
	it('Crossfire', 'fire', 'ultra', undefined, { use: 'Airstrikes from two directions.', printable: true }),
	it('Argonaut Armor', 'fire', undefined, { x: 7500 }, { use: 'Heavy armor suit; recipe from the X01 printer.', printable: true, verified: false }),

	// ── gear ──
	it('Weak Night Vision Goggles', 'gear', 'uncommon', undefined, { printable: true, aka: ['weak nvg'] }),
	it('Night Vision Goggles', 'gear', 'rare', { c: 3000, w: 3000, m: 3000 }, { use: 'Night vision.', aka: ['nvg', 'nvgs', 'night vision'] }),
	it('Elite Night Vision Goggles', 'gear', 'legendary', undefined, { use: 'Night vision you can switch on and off.', printable: true, aka: ['elite nvg'] }),
	it('Gas Mask', 'gear', 'rare', { c: 1200, w: 1200, m: 1200, x: 300 }, { use: 'Gas protection. With Radiation Gear it gets you into the Haneul Nuclear Reactor.', printable: true }),
	it('Durable Gas Mask', 'gear', 'epic', { x: 1000 }, { use: 'Gas mask that lasts longer; radiation protection.', printable: true }),
	it('Radiation Gear', 'gear', undefined, undefined, { use: 'Radiation protection; needed with a gas mask for the Haneul Nuclear Reactor. Dropped when you exfil.', aka: ['rad gear'] }),
	it('Hazmat Suit', 'gear', 'legendary', undefined, { use: 'Radiation protection. Dropped when you exfil.' }),
	it('Disposable Parachute', 'gear', 'rare', { w: 500 }, { use: 'Parachute with 3 uses.', recipe: r(undefined, ['Rigid Synthetics', 1]) }),
	it('Parachute', 'gear', 'legendary', { c: 5000, x: 5000 }, { use: 'Reusable parachute.', printable: true }),

	// ── ingredients ──
	it('Rigid Synthetics', 'ingredient', 'uncommon', { c: 200, w: 200 }, { advice: 'keep' }),
	it('Reactive Metals', 'ingredient', 'uncommon', { c: 200, w: 400, m: 400, x: 200 }, { advice: 'keep' }),
	it('Biomaterials', 'ingredient', 'uncommon', { c: 800, w: 300, m: 300, x: 200 }, { advice: 'keep' }),
	it('Detonators', 'ingredient', 'uncommon', { c: 900, w: 900, m: 900, x: 200 }, { advice: 'keep' }),
	it('Control Units', 'ingredient', 'uncommon', { c: 400, w: 400, m: 400, x: 200 }, { advice: 'keep', aka: ['control unit'] }),
	it('Electronic Sensors', 'ingredient', 'uncommon', { c: 600, x: 600 }, { advice: 'keep' }),
	it('Stock Rod', 'ingredient', 'rare', { c: 500 }, { advice: 'keep' }),
	it('Binding Catalyst', 'ingredient', 'rare', { c: 1200, w: 1200, m: 1200, x: 500 }, { advice: 'keep' }),
	it('Structural Alloy', 'ingredient', 'rare', undefined, { advice: 'keep' }),
	it('CPU', 'ingredient', 'rare', { c: 500, x: 500 }, { advice: 'keep' }),
	it('Nitro Compounds', 'ingredient', 'rare', { x: 500 }, { advice: 'keep' }),
	it('High-Tenacity Fibers', 'ingredient', 'rare', { x: 500 }, { advice: 'keep' }),
	it('Printed Circuit Board', 'ingredient', 'rare', { x: 500 }, { advice: 'keep', aka: ['pcb'] }),
	it('Nylon Cloth', 'ingredient', 'rare', { x: 500 }, { advice: 'keep' }),
	it('Alloyed Plating', 'ingredient', 'epic', { c: 2500, w: 2500, m: 2500, x: 1500 }, { advice: 'keep' }),
	it('Ballistic Fabric', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep' }),
	it('Nylon Laminate', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep' }),
	it('Power Regulator', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep' }),
	it('Comms Module', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep' }),
	it('Stabilized Reagents', 'ingredient', 'epic', undefined, { advice: 'keep' }),
	it('Volatile Explosives', 'ingredient', 'epic', undefined, { advice: 'keep' }),
	it('Turned Components', 'ingredient', 'epic', undefined, { advice: 'keep' }),
	it('Military Composites', 'ingredient', 'legendary', { c: 3500, x: 3500 }, { advice: 'keep', use: 'Boss-level ingredient.' }),
	it('Experimental Compounds', 'ingredient', 'legendary', { x: 3500 }, { advice: 'keep', use: 'Boss-level ingredient.' }),
	it('Nano-Structured Alloy', 'ingredient', 'legendary', undefined, { advice: 'keep', use: 'Boss-level ingredient.' }),
	it('Prototype RF Module', 'ingredient', 'legendary', undefined, { advice: 'keep', use: 'Boss-level ingredient.' }),

	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it('SR-16 Bio Agent Sample', 'ingredient', 'legendary', { x: 4500, i: 4500 }, { advice: 'keep', use: 'X01 ingredient: the lab table in Deep Vault room 406 (not every time), or a one-time reward from the X01 order Racing the Hour.', why: 'Keep 2: both Survivor Box recipes (X01 and FOB) need one (DMZ Codex).' }),
	it('Specter Fabric Sample', 'ingredient', 'legendary', undefined, { advice: 'keep', use: 'X01 ingredient: the Captain boss can drop it, also a one-time X01 order reward.', why: 'Keep 2: the X01 Argonaut Armor and the X01 3.5-Plate Armor Vest recipes take one each (DMZ Codex). Its sell value is not published.', aka: ['spectre fabric sample', 'spectre fiber sample'] }),

	// ── resources ──
	it('Synthetics', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Electronics', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Chemicals', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Metals', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),

	// ── valuables ──
	it('Gold Bar', 'valuable', 'ultra', { c: 25000, x: 25000, m: 25000, i: 25000 }, { advice: 'keep' }),
	it('Gold Skull', 'valuable', 'ultra', { x: 25000, i: 25000 }, { note: 'MetaRadar (28 Oct) said nothing needs it; DMZ Codex (3 Dec) lists 5 for Stash Item Upgrade IV.' }),
	it('Gilded Medal of Absolute Loyalty', 'valuable', 'legendary', { x: 15000, i: 15000 }, { advice: 'sell', use: 'Found in the X01 Executive Room. Extract and sell at the FOB.' }),
	it('Weapons Grade Isotope', 'valuable', 'legendary', { i: 12000 }, { advice: 'sell' }),
	it('Sanctioned Assassination List', 'valuable', 'legendary', undefined, { advice: 'keep' }),
	it('Human Trial Records: R-18', 'valuable', 'epic', { x: 8000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Gilded Maritime Relic', 'valuable', 'epic', { x: 7000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Ceramic Pup of Loyalty', 'valuable', 'epic', { x: 6000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Animal Trial Records: R-4', 'valuable', 'rare', { x: 3000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.', aka: ['r-4 bio-compound'] }),
	it('Cipher Code Ledger', 'valuable', 'epic', { c: 5000, x: 5000, i: 5000 }),
	it('Foreign Intelligence Targets', 'valuable', 'epic', { x: 5000 }, { advice: 'keep' }),
	it('W.M.D Manifest', 'valuable', 'epic', { c: 5000 }, { advice: 'keep', aka: ['wmd manifest'] }),
	it('Medal of Unquestioning Service', 'valuable', 'rare', { x: 2500 }, { advice: 'sell' }),
	it('Encrypted Archive', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep' }),
	it('Nuclear Program Files', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep' }),
	it('Degraded Execution Footage', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep' }),
	it('Cash Bag', 'valuable', 'rare', { x: 1500, i: 1500 }, { advice: 'extract', use: 'A bag of DMZ cash.', why: 'Its cash only counts once you exfil with it: carry it out, do not drop it for loot.' }),
	it('Ballistic Flight Logs', 'valuable', 'uncommon', { c: 1000, x: 1000, m: 1000, i: 1000 }, { advice: 'keep' }),
	it('Infantry Invasion Plans', 'valuable', 'uncommon', { x: 1000, m: 1000, i: 1000 }, { advice: 'keep' }),
	it('Regional Combat Notes', 'valuable', 'uncommon', { x: 1000, m: 1000, i: 1000 }, { advice: 'keep' }),
	it('North Korean Bayonet', 'valuable', 'uncommon', { x: 1000 }, { advice: 'sell' }),

	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it('Gilded Guardian of Allegiance', 'valuable', undefined, undefined, { use: 'New X01 valuable, a reward of the X01 Resupply Run event (15 Dec to 5 Jan).', note: 'Only DMZ Codex lists it so far, with no value, rarity or way to get it yet. Check back after the event starts.', verified: false }),
	it('R-18 Grade 3 Bio-Toxin', 'valuable', undefined, undefined, { use: 'Reported in the end room of the X01 Deep Vault.', note: 'Only DMZ Codex lists it, with no value yet.', verified: false }),
	it("Rex's Goggles", 'valuable', undefined, undefined, { grid: 'B6', area: 'Hajin', use: 'Collectible reported near the Hajin campaign site (B6).', note: 'No source gives a value or a use yet.', verified: false }),

	// ── dog tags ──
	it('Steel Dog Tag', 'dogtag', 'common', undefined, { advice: 'extract', use: 'Taken from a player you killed: it shows their bounty, who killed them and when.', why: 'Extract it: you only get the bounty cash if you get out with the tag (most tags carry none, Wanted players carry big ones). Extracted tags go in your Dog Tag Case.' }),
	it("Scavenger's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Lieutenant tag from that boss.', why: 'Extract it for Boss Board progress. Its sell value is not published.' }),
	it("Bale's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', why: 'Extract it: it moves your intel forward. Not a cash item.', use: 'Carrying it draws rival squads to you. Extract it to move your intel forward.' }),
	it("Roze's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Lieutenant tag from that boss.', why: 'Extract it for Boss Board progress. Its sell value is not published.' }),
	it("Gorani's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Iskra's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Jin-Tae's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Chemist's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Lieutenant tag from that boss.', why: 'Extract it for Boss Board progress. Its sell value is not published.' }),
	it('Lieutenant Dog Tag Case', 'dogtag', undefined, undefined, { advice: 'extract', use: 'Extract it to move the Boss Board forward. Carrying it gives your position away.' }),

	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it("The Doctor's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Boss tag from the Doctor: extract it for Boss Board progress.' }),
	it("Kang's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Boss tag from Kang: extract it for Boss Board progress.', verified: false }),
	it("Chol-Min's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Boss tag from Lt. Chol-Min: extract it for Boss Board progress.', verified: false }),
	it("Tae-Hyun's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Boss tag: extract it for Boss Board progress.', verified: false }),

	// ── keys: where the door is and how to get there (KEY_SOURCES, read 2026-12-03); value $100 per CODMunity / DMZ Codex ──
	// Hajin
	key('Counting Room Vault', 'epic', 'F4', {
		area: 'Cheongun Village · Heavenly Luck Casino',
		spot: 'Main floor, the staff area behind the gaming floor: dark wooden door with a keypad and a fingerprint reader.',
		route: 'From the front entrance go right through the double doors, follow the corridor to the next double doors on the left; the vault is at the end of the next hallway. Nearest exfils: Cheongun Village Eastern Residential (1 square east) and Cheongun Village (1 square south-west).',
		inside: 'Weapons locker (can hold the Zip Gun recipe), safe-deposit boxes, caches and a safe: Nuclear Program Files, Encrypted Archive, even a Gold Skull.',
		drop: 'Operation Silent Ledger reward; also the Rice Mill industrial locker and the military locker in Haksan School Armory.',
		threat: 'high'
	}),
	key('Vault Armory', 'epic', 'F4', {
		area: 'Cheongun Village · Heavenly Luck Casino underground parking',
		spot: 'Generator level of the car park: grey door by a yellow RESTRICTED AREA sign, a caged room with a counter window.',
		route: 'From the casino floor take the white side door and the stairwell down. The parking can also be reached through the casino sewers.',
		inside: '2 weapons lockers (a weapon manual, e.g. PPSh-41), 2 rifle cases, 2 armor boxes, military bags (Nuclear Program Files), a Cipher Code Ledger.',
		drop: 'Duffel bags (one reported at Songdo Wharf), the casino carpet, and decontaminated Irradiated Containers.',
		threat: 'high'
	}),
	key("Jin-Tae's Private Lounge", 'legendary', 'F4', {
		area: 'Cheongun Village · Heavenly Luck Casino penthouse',
		spot: "Lieutenant Jin-Tae's lounge at the top of the casino.",
		route: 'Take the basement elevator up to the penthouse, then go upstairs to the east.',
		drop: 'Chance from Lieutenant Jin-Tae.',
		threat: 'high'
	}),
	key('Heavenly Luck Casino Ground Floor', 'uncommon', 'F4', { area: 'Cheongun Village · Heavenly Luck Casino', spot: 'The casino ground floor.', threat: 'high' }),
	key("Mechanic's Shack", 'rare', 'F5', {
		area: 'Cheongun Village',
		spot: 'Small hut with one door, south of the Cheongun clinic.',
		inside: 'Footlockers, rifle case, armor box, tool chest, military lockers, bags. KG-7 Vulcan and Power Regulator can drop.',
		threat: 'low'
	}),
	key('Train Depot Storage Room', 'rare', 'E5', {
		area: 'Cheongun Village · train station',
		spot: 'Basement storeroom of the train station.',
		route: 'The station is next to the fire station: head for the fire station and go down into the station basement.',
		aka: ['rail depot storage']
	}),
	key('Fire Station Storage', 'rare', 'E4', {
		area: 'Fire stations: Cheongun Village, Imjin Farmland, NuriGO Mall',
		spot: 'The storage room in the fire station.',
		uses: 'multi',
		grids: ['E4', 'D8', 'H6']
	}),
	key('Gun Store Weapons Locker Key', 'rare', 'E4', {
		area: 'Gun stores: west Cheongun Village and north Songdo Wharf',
		spot: 'Tall green locker "GUN STORE WEAPONS LOCKER" in the back room.',
		route: 'Cheongun (E4): the shop with a counter and a cartoon mascot poster, stairs down to the back room. Songdo Wharf (H6/I6): low building with glass doors beside the yellow-canopy fuel station, through the INFORMATION lobby and down to the green back room.',
		inside: 'KG-7 Vulcan sniper, Cipher Code Ledger, Control Unit, Zip Gun, a rifle, small items.',
		drop: 'Explosives Equipment Kit (DMZ level 16), Trap Equipment Kit (DMZ level 42), or loot.',
		threat: 'low',
		uses: 'single',
		grids: ['E4', 'I6'],
		note: 'One key opens ONE locker and is used up.'
	}),
	key('Black Market Weapons Locker Key', 'rare', 'C5', {
		area: 'Black markets: Hanrim Village, Deadtown, Pyeonghwa Village',
		spot: 'The weapons locker in the stockroom behind the sales counter (Hanrim: through the green double doors).',
		drop: 'Recon Equipment Kit (DMZ level 46), or loot.',
		uses: 'multi',
		grids: ['C5', 'B7', 'C2'],
		aka: ['blackmarket weapons locker']
	}),
	key('Police Station Armory', 'uncommon', 'C5', {
		area: 'Police stations: Pyeonghwa Village, Revolution Dam, Cheongun Village, Wolves Stadium, NuriGO Mall',
		spot: 'Basement corridor by the holding cells, beside the caged armory window.',
		route: 'Main stairs down to the basement. Confirmed at Pyeonghwa Village and Revolution Dam.',
		inside: 'Basic weapons locker and a military bag. A good place for weapon manuals.',
		drop: 'Police Station Key: Recon Equipment Kit (DMZ level 19), or loot.',
		uses: 'multi',
		grids: ['C5', 'D3', 'F4', 'G7', 'H6'],
		aka: ['police station key']
	}),
	key('Bank Branch Vault Access', 'rare', undefined, {
		area: 'Bank branches: Songdo Wharf and Wolves Stadium',
		spot: 'The cash vault in the bank branch.',
		drop: 'Loot at the banks in Songdo Wharf and Wolves Stadium.'
	}),
	key('Hanex Bank Vault', 'rare', 'G6', {
		area: 'Hanex Bank branches: The Grid, Wolves Stadium, Songdo Wharf',
		spot: 'The Hanex Bank vault doors.',
		route: 'Vault puzzle: the two six-digit codes are notes behind the Design Center Director\'s Office and Netshin Security Office doors.',
		uses: 'multi',
		grids: ['G6', 'F8', 'G7', 'I7'],
		verified: false
	}),
	key('Mirae Electrical Room', 'rare', 'F5', {
		area: 'Mirae General Hospital',
		spot: 'North-west basement parking, level B2: grey double door in the purple-walled section under "Danger".',
		inside: 'Tool chest, footlocker, bags: Electronic Sensors, Encrypted Archive, armor plates, Electronics.',
		drop: 'Operation Critical Extraction reward.',
		threat: 'low'
	}),
	key("The Doctor's Command Office", 'legendary', 'F5', {
		area: 'Mirae General Hospital',
		spot: 'Upper-floor offices: a converted conference room behind pale wooden double doors.',
		route: 'Take the hospital stairwell up to the office floor.',
		inside: 'Lieutenant crate with the Tempered Armor Vest recipe.',
		drop: 'Lieutenant The Doctor.'
	}),
	key('Hospital Chemical Lab Key', 'rare', 'F5', { area: 'Mirae General Hospital', spot: 'The hospital chemical lab.' }),
	key('Hospital Chemical Lockers', 'rare', 'F5', { area: 'Mirae General Hospital', spot: 'The chemical lockers in the hospital.' }),
	key("Iskra's Control Room", 'legendary', 'F7', {
		area: 'Cheonwang Peak Array',
		spot: 'Upstairs in the long, narrow broadcast building (the southern building between E6 and F6).',
		route: 'Climb to the 4th (top) floor, turn right off the stairs, the door is straight ahead. Exfils: Daesong Ridge (1 square south), Mujin Pass (1 square north), Imjin Farmland Northern (1 square west).',
		inside: '2 Legendary and 3 Rare weapons, Rare equipment, rare resources, up to $12,500 cash.',
		drop: "Lieutenant Iskra (near F6), together with Iskra's Dog Tag.",
		threat: 'high'
	}),
	key('Haejeok Radio Station', 'rare', 'D6', { area: 'Imjin Suburb, north-west of Cheonwang Peak Array', spot: 'Locked room at the radio station.' }),
	key('Shop Records Room', 'rare', 'F7', {
		area: 'Wolves Stadium',
		spot: 'Above the Goh24 supermarket south of the clinic: frosted-glass door in a narrow hallway, next to an apartment-sale poster.',
		route: 'Go in through the grey glass double doors in the red-brick wall and up. Close to Iskra\'s Control Room.',
		threat: 'medium'
	}),
	key('Police Weapon Depository', 'epic', 'G7', { area: 'Wolves Stadium', spot: 'Auxiliary police armory just north of the police station.' }),
	key('Militia Arms Depot', 'rare', 'G7', {
		area: 'Hajin River Heights · Compound Echo',
		spot: 'Armory on the lower floor of Gangbyeon Apartment B.',
		drop: 'Can turn up in a duffel bag in The Citadel East Wing.'
	}),
	key('Gangbyeon Apartment A', 'rare', 'G7', { area: 'Hajin River Heights · Compound Echo', spot: 'The glass double doors of Gangbyeon Apartment A.' }),
	key('Gangbyeon Apartment B', 'uncommon', 'G7', { area: 'Hajin River Heights · Compound Echo', spot: 'Gangbyeon Apartment B.', drop: 'Often on a shelf in the same compound.' }),
	key('Executive Arms Auction', 'epic', 'G6', {
		area: 'The Grid · DBN Headquarters',
		spot: 'The arms-auction room at the top of DBN HQ: dark teal door on a carpeted office floor.',
		threat: 'extreme'
	}),
	key('Hanex Guard Station', 'epic', 'G6', { area: 'The Grid · Hanex Bank tower', spot: 'Guard station on an upper floor near the Hanex Bank vault.' }),
	key('Netshin IT Room', 'epic', 'G6', {
		area: 'The Grid · Netshin Tech Complex',
		spot: 'High-security server room on the upper floors.',
		drop: 'Found in an apartment locker.',
		threat: 'extreme'
	}),
	key('Netshin Security Office', 'rare', 'G6', {
		area: 'The Grid · Netshin Tech Complex',
		spot: 'The security office, in a green-lit hallway.',
		route: 'Take the elevator, cross the hall and go down one floor.',
		inside: 'A six-digit note for one of the Hanex Bank vaults.',
		drop: 'Reported in Hotel Lucera room 703 (on the bed or the kitchen table).',
		verified: false
	}),
	key("Roze's High-Rise Armory", 'legendary', 'G6', {
		area: 'The Grid · Netshin high-rise',
		spot: 'The armory in the Netshin high-rise (exact door not published yet).',
		drop: 'Operation Grid Assault (story mission) reward.',
		threat: 'extreme'
	}),
	key("Design Center Director's Office", 'rare', 'G7', {
		area: 'The Grid · Hanwoori Design Complex',
		spot: 'Named office on the top floor (not the Art Records Room).',
		route: 'Take the elevator to the top floor.',
		inside: 'A desk note with a six-digit code for one Hanex Bank vault.',
		drop: 'Desks and toolboxes on the roof and the floor below at Minsok Art School.',
		verified: false
	}),
	key('Hanwoori Art Records Room', 'rare', 'G7', { area: 'The Grid · Hanwoori Design Complex', spot: 'The art records room.' }),
	key('Lucera Suite 703 Bedroom', 'epic', 'H7', { area: 'The Grid · Hotel Lucera', spot: 'Executive suite on an upper floor.' }),
	key('Hotel Lucera Lobby', 'rare', 'H7', { area: 'The Grid · Hotel Lucera', spot: 'The glass street door into the lobby.' }),
	key('Downtown Branch Lobby Main', 'uncommon', 'G6', { area: 'The Grid' }),
	key('The Grid Side Access', 'uncommon', 'G6', { area: 'The Grid' }),
	key('Gas Station Electrical Room', 'rare', 'H6', {
		area: 'The Grid · Construction Zone gas station',
		spot: 'Grey metal door next to a noticeboard.',
		note: 'One map puts it at Songdo Wharf (H7) instead.'
	}),
	key('Coin Mining Den', 'rare', 'G6', {
		area: 'NuriGO West',
		spot: 'Grey door under the "OFFICE" sign on the stairwell landing marked 3.',
		route: 'The multi-storey building with the red-railed stairwell: climb to landing 3.',
		drop: 'Operation Shopping Hacks reward.'
	}),
	key("Jang-ui's Converted Power Room", 'legendary', 'H6', {
		area: 'NuriGO Mall',
		spot: 'Enclosed generator room on the bottom floor, next to the robot dog agility course.',
		drop: 'Chance from Lieutenant Jang-ui.'
	}),
	key('Shopping DRC Locker', 'ultra', 'H6', {
		area: 'NuriGO Mall · DRC Labs',
		spot: 'DRC locker in the DRC Labs, deep in the high-security lower parking garage under the mall.'
	}),
	key("The Warden's Key", 'rare', undefined, {
		area: 'NuriGO Mall · underground shopping district',
		spot: "The Warden's sealed loot room under NuriGO Mall.",
		inside: 'A high-value plate carrier recipe, rare components, a weapon manual.',
		drop: 'Lieutenant The Warden.',
		verified: false
	}),
	key('Old Barber Shop', 'rare', 'I7', { area: 'Songdo Wharf', spot: 'The barber shop next to the crab shack, south side.' }),
	key('Reactor DRC Locker', 'ultra', 'H4', {
		area: 'Haneul Nuclear Reactor · Reactor 02',
		spot: 'A locker (not a door) under water in the round reactor pool; its spot changes, look for the red outline.',
		route: 'Go into the damaged (western) containment building, climb to the top, work down to the ground floor and through the double doors into the core. Radiation Red Zone: wear a gas mask + radiation gear or a hazmat suit. Exfils: Cheongun Village Eastern Residential (G4), NuriGO Mall (H5).',
		inside: '2 Ultra weapons, Ultra equipment, a weapon manual and more.',
		drop: 'Operation Fallen Ember reward.',
		threat: 'extreme'
	}),
	key("The Chemist's Secure Armory", 'legendary', 'I4', {
		area: 'Haneul Nuclear Reactor',
		spot: 'White double doors near the boathouse on the far north-east shore, on the edge of the Red Zone.',
		route: 'Find the boathouse, then turn away from it: the white double doors are the armory. Bring a gas mask or a hazmat suit.',
		drop: 'Lieutenant The Chemist (spawns in the radiation zone near H4).',
		threat: 'high'
	}),
	key('Reactor 02 Control Room', 'rare', 'I4', { area: 'Haneul Nuclear Reactor · Reactor 02', spot: 'The control room inside the Reactor 02 building.', route: 'Bring radiation gear. Close to the Reactor DRC Locker.', note: 'One map says grid H4.' }),
	key('Utility Maintenance Storage', 'rare', 'H4', { area: 'Haneul Nuclear Reactor', spot: 'Maintenance room under the transformer area next to Reactor 01.', route: 'Bring radiation gear.' }),
	key('Hazard Storehouse', 'rare', 'I4', {
		area: 'Haneul Nuclear Reactor · south shore',
		spot: 'White corrugated shed marked STORAGE: the light-blue door with blue barrels beside it.',
		threat: 'high'
	}),
	key('Boathouse Key', undefined, 'I4', { area: 'Haneul Nuclear Reactor · boathouse', verified: false, note: 'Probably the Haneul Boat House door, next to the Chemist\'s Secure Armory.' }),
	key('Imjin Mill Foreman\'s Office', 'rare', 'D8', { area: 'Imjin Farmland · Rice Mill', spot: 'First-floor foreman\'s office, near the Rice Mill Bunker.' }),
	key('Rice Mill Bunker', 'rare', 'D8', { area: 'Imjin Farmland · Rice Mill', spot: 'Green metal door with a round handle.', threat: 'low' }),
	key('Hoesik Supply Room', 'epic', 'D8', { area: 'Imjin Farmland · Rice Mill', spot: 'Military supply closet in the southernmost office building at the rice mill.' }),
	key('Mill Explosives Lab', 'uncommon', 'D8', { area: 'Imjin Farmland · Rice Mill', spot: 'The explosives lab in the rice mill.' }),
	key("Gorani's Scout Overlook", 'legendary', 'D8', {
		area: 'Imjin Farmland · Rice Mill',
		spot: "Grey steel door with a red hazard sign at the very top of the main rice mill building: Gorani's loot room.",
		route: 'Climb up through the rice mill (some parkour); it is the last door at the top.',
		inside: 'Lieutenant crate, 2 weapons lockers, a rifle case, 5 military lockers, ammo boxes.',
		drop: "Lieutenant Gorani's backpack (Paid Intel \"Kill Gorani\" at Mujin Pass; he hides in the woods south of Cheonwang Peak Array)."
	}),
	key('Re-Education Center Annex', 'epic', 'B7', { area: 'Deadtown · Re-Education Center', spot: 'Ground floor of the main building: wooden door near "NO PUBLIC ACCESS".', threat: 'medium' }),
	key('Underground Propaganda Store Room', 'rare', 'B6', { area: 'Deadtown · under the Re-Education Center', spot: 'Off a dark corridor in the utility tunnels under the Re-Education Center.', threat: 'medium' }),
	key('Underground Equipment Storage', 'rare', 'B7', { area: 'Deadtown · underground', verified: false }),
	key('Haksan School Armory', 'rare', 'B7', {
		area: 'Deadtown · Haksan School',
		spot: 'Makeshift armory upstairs: red wooden door with a glass panel, in the school with teal-and-white tiles.',
		route: 'The school is north-east of the Re-Education Center; take the outdoor walkway with red railings.',
		inside: 'Weapons, a Medium Backpack, a Defibrillator, 3D printer materials.',
		threat: 'low'
	}),
	key('Field Depot', 'rare', 'B5', { area: 'Chang-san Air Base', spot: 'Corrugated-metal hangar: white door with a red panel.', threat: 'critical' }),
	key('Weapons Mod Workshop', 'rare', 'B5', { area: 'Chang-san Air Base', spot: 'Second floor of the military repair garage, west of the clinic.' }),
	key('Commandant Office', 'epic', 'B5', { area: 'Chang-san Air Base · Admin Complex No. 2', spot: 'Off the hallway with the red curtains and flags.', threat: 'extreme' }),
	key('Air Base Access Card', 'epic', 'B5', {
		area: 'Chang-san Air Base',
		spot: 'Locked doors around the air base.',
		drop: 'Containers during Operation Iron Citadel.',
		uses: 'multi',
		threat: 'extreme'
	}),
	key('Air Base Armory Keycard', 'legendary', 'B5', {
		area: 'Chang-san Air Base · bunker',
		spot: 'The bunker armory.',
		drop: 'Not a drop: upgrade the Air Base Access Card at the Admin Complex No. 2 terminal during Operation Iron Citadel.',
		uses: 'single',
		threat: 'extreme'
	}),
	key("Supreme Leader's Bunker Access Card", 'legendary', 'B6', {
		area: 'Chang-san Air Base · bunker under Admin Complex No. 2',
		spot: 'Blast doors painted with red star crests; the card reader is on the red brick wall to their right.',
		route: 'From Admin Complex No. 2 take the stairwell marked 02 down to the basement, follow the corridor and the metal stairs. Exfils: Chang-san Air Base Southern (right next to it), Chang-san Eastern (1 square east), Deadtown Northern (C6).',
		drop: 'Operation Iron Citadel reward; also Lieutenant Bale (Re-Education Center, Deadtown).',
		uses: 'single',
		threat: 'extreme'
	}),
	key('Air Base DRC Weapons Locker', 'ultra', 'B6', { area: 'Chang-san Air Base · bunker', spot: 'The secure armory deep in the air base bunker (south hillside).', threat: 'extreme' }),
	key("Kang's Arms Incinerator", 'legendary', 'B3', { area: '14th Political Prison · the Citadel', spot: 'Fortified incinerator room in the north-west wing of the Citadel.' }),
	key('The Citadel South Wing', 'uncommon', 'B3', { area: '14th Political Prison · the Citadel', spot: 'The south wing of the Citadel.' }),
	key('The Citadel Main Control Room', 'rare', 'B3', { area: '14th Political Prison · the Citadel', spot: 'Door next to the "Officers Only" sign.' }),
	key('The Citadel Secondary Control Room', 'rare', 'B3', { area: '14th Political Prison · the Citadel' }),
	key('The Citadel East Wing Office', 'uncommon', 'C3', { area: '14th Political Prison · the Citadel east wing' }),
	key('South Block Armory', 'rare', 'B3', { area: '14th Political Prison · the Citadel', drop: 'Seen on the counter in the Citadel main control room.' }),
	key('Prison Encampment Storage', 'rare', 'C3', { area: '14th Political Prison', spot: 'Ordnance storage on the south-east side of the prison camp.' }),
	key('Silo Control Room', undefined, 'A6', {
		area: 'Underground Silo Complex (entrances around the west of the map)',
		spot: 'Locked control room; the way passes a stairway near silo 42.',
		uses: 'multi',
		verified: false
	}),
	key('Black Keycard', undefined, undefined, { note: 'Its door has not been found yet.', verified: false }),
	key('Helicopter Key', undefined, undefined, { use: 'Mission key.' }),
	// X01 (the black site)
	key('Deep Vault 301', 'legendary', 'C2', {
		area: 'X01 · Deep Vault (first floor)',
		spot: 'Through the Deep Vault gate, then room 301 inside the vault.',
		route: 'Behind the Core Room objective. Opening the gate does not use the key up: keep it in a secure slot. Leave by forcing the south-east lift and climbing the shaft before the power is cut.',
		inside: 'Armory floor with weapon lockers, Argonaut Armor in the middle, a Weapons Grade Isotope.',
		drop: 'Usually the commander The Captain (Juggernaut).',
		uses: 'multi'
	}),
	key('Deep Vault 406', 'legendary', 'C2', {
		area: 'X01 · Deep Vault',
		spot: 'Room 406 inside the Deep Vault.',
		drop: 'Reported on a desk in the Executive Room (encode a blank keycard as Executive Access to get in). Not guaranteed.'
	}),
	key('Deep Vault 106', 'legendary', 'D2', {
		area: 'X01 · Deep Vault lab level',
		spot: 'Room 106 (number painted next to the door).',
		route: 'Take the elevator behind the Deep Vault gate down to the lab level.',
		inside: 'Medical lab: lieutenant crate, supply crate, 2 weapons lockers, a rifle case.'
	}),
	key('X01 Vault DRC Locker Key', 'ultra', 'C2', { area: 'X01 · Deep Vault Core Room', spot: 'DRC weapons locker in the Core Room armory.', drop: 'Extremely rare.' }),
	key('Executive Room', 'legendary', 'C5', {
		area: 'X01 · Admin Offices (second floor)',
		spot: 'Near the statue in the Admin Offices.',
		inside: 'Valuables like the Gilded Medal of Absolute Loyalty; a desk that can hold the Deep Vault 406 key.',
		aka: ['executive access']
	}),
	key('Audit Room', 'epic', 'G5', {
		area: 'X01 · Main Warehouse floor',
		spot: 'Office at the end of a dark corridor: red no-entry sign, card reader on the left.',
		route: 'Up the east stairwell of the Main Warehouse hall, then turn the corner at the end of the dark corridor.',
		inside: '2 weapons lockers, a floor safe, a cache. One run had a Legendary medal ($15,000) in the safe.',
		drop: 'Jackets and lockers around X01 (Supply Depot, Bio Lab, Admin Offices); or encode a blank keycard as Audit Officer Access.',
		aka: ['audit officer access']
	}),
	key('Maintenance Room', 'epic', 'E5', {
		area: 'X01 · Production Assembly',
		spot: 'Top (3rd) floor, south-west corner by the fenced pipework: plain metal door, card reader on the right.',
		inside: '14 containers: military lockers, server blades, filing cabinets, a supply crate.',
		drop: 'Encode a blank keycard as Maintenance Access at the Supply Depot encoder (F2).',
		aka: ['maintenance access']
	}),
	key('Archive Closet', 'epic', 'H5', { area: 'X01 · Data Center (first floor)' }),
	key('Small Test Chamber', 'epic', 'F4', { area: 'X01 · Tech Lab', spot: 'In front of the security checkpoints in the Tech Lab.' }),
	key("Superintendent's Office", 'epic', 'E4', { area: 'X01 · Main Warehouse (second floor)' }),
	key("Lt. Chol-Min's Stash Room", 'legendary', 'E7', { area: 'X01 · Motor Pool (second floor)' }),
	key('Staff Emergency Exfil Keycard', 'rare', undefined, {
		area: 'X01',
		spot: 'Emergency Egress shafts near the Cargo Bay and in the Medical Wing: an instant squad exfil.',
		drop: 'Found in X01, or printed at the X01 3D printer (2 CPU, 4 Printed Circuit Boards, 8 Control Units).'
	}),
	key('Super User Data Access Keycard', 'rare', undefined, { area: 'X01', spot: 'Flooded barracks under the Supply Depot, reached after the power is cut.' }),
	key('Encodable Blank Keycard', 'epic', undefined, {
		area: 'X01',
		use: 'Not a key by itself: encode it at a Keycard Encoder. Supply Depot = Maintenance or Executive Access, Data Center = Engineering or Audit Officer Access.',
		drop: 'Loot in X01, or print it at the Production Assembly 3D printer (6 Printed Circuit Boards + 8 Control Units).',
		recipe: r(undefined, ['Printed Circuit Board', 6], ['Control Units', 8])
	}),

	// ── weapon manuals ──
	...MANUAL_GUNS.map((gun) =>
		it(`Weapon Manual: ${gun}`, 'manual', 'rare', gun === 'Sang 9mm' ? { m: 5000, x: 900 } : { m: 5000 }, {
			advice: 'extract',
			use: `Extract it to unlock the ${gun} at the FOB Gunsmith.`,
			aka: [`${gun} manual`],
			...(gun === 'Sang 9mm' ? { note: 'DMZ Codex says 900; the pistol may already be in the Gunsmith.' } : {})
		})
	),

	// ── kits ──
	it('Basic Armor Kit', 'kit', 'uncommon', undefined, { use: 'Unpack it to move 2-plate carriers and an Armor Box to your stash.' }),
	it('Basic Triage Kit', 'kit', 'uncommon', undefined),
	it('Advanced Triage Kit', 'kit', undefined, undefined),
	it('Advanced SERE Kit', 'kit', 'legendary', undefined),
	it('Ballistic Gel Armor Kit', 'kit', 'epic', undefined, { note: 'Reported as the DMZ level 54 Survival Kit reward.', verified: false }),
	it('Explosives Equipment Kit', 'kit', 'uncommon', undefined, { use: 'Reported to hold the Gun Store Weapons Locker key (DMZ level 16).', verified: false }),
	it('Recon Equipment Kit', 'kit', 'uncommon', undefined),
	it('Trap Equipment Kit', 'kit', 'uncommon', undefined),
	it('Restock Kit', 'kit', 'uncommon', undefined),
	it('Operator Rescue Beacon', 'kit', 'legendary', undefined, { advice: 'keep', use: 'Protection item: keep it for the runs where you bring your best gear.' }),
	it('Weapon Insurance Contract', 'kit', 'legendary', undefined, { advice: 'keep', use: 'Protection item for your weapon: keep it.' }),

	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it('Secure Restock Kit', 'kit', 'epic', undefined, { use: 'Paid Battle Pass tier 78: 2 Medium Secure Backpacks, 2 Armor Boxes and 2 Ammo Boxes, unpacked at the FOB.' }),
	it('Vault Edition Deployment Kit', 'kit', undefined, undefined, { use: 'Vault Edition reward: 2 each of insurance contract, rescue beacon, Fulton marker, medium backpack and 2-plate vest.' }),

	// ── mission / repair / other ──
	it('Gas Can', 'mission', 'common', undefined, { use: 'Refuels vehicles.' }),
	it('Car Battery', 'mission', 'uncommon', { i: 200, x: 200 }, { use: 'Repair part for the radar truck.' }),
	it('Spark Plug', 'mission', 'uncommon', undefined, { use: 'Vehicle repair part.', verified: false }),
	it('Alternator', 'mission', undefined, { x: 100, i: 100 }, { use: 'Fits a vehicle repair slot.' }),
	it('Tank Alternator', 'mission', 'legendary', undefined, { use: 'Tank repair part.', verified: false }),
	it('Tank Water Pump', 'mission', 'legendary', undefined, { use: 'Tank repair part.', verified: false }),
	it('Reactive Armor Fragment', 'mission', undefined, undefined, { use: 'Part for the Battle Tank Threat Briefing.' }),
	it('Irradiated Container', 'mission', 'ultra', undefined, { advice: 'extract', use: 'Open it by decontaminating it at the Haneul Reactor. Players report manuals and gear inside.' }),
	it('Encrypted Drive', 'mission', undefined, undefined, { use: "Objective item for Dead Man's Cache." }),
	it('Counterfeit Cash', 'mission', undefined, undefined, { use: 'Pickup for the Execute Intel mission.' }),
	it('Drone Motherboard', 'mission', undefined, undefined, { use: 'For the Death From Above mission.' }),
	it('Encrypted Voice Logs', 'mission', undefined, undefined, { use: 'For the Ears Everywhere mission.' }),
	it('K9 Battery Core', 'mission', undefined, undefined, { use: "For the Shopping Hacks mission. Destroyed cores don't count.", aka: ['pristine k9 battery core'] }),
	// added 2026-12-03 from the gap check (the user: "items are missing, e.g. Gilded Guardian of Allegiance")
	it('Agentic Targeting Core', 'mission', undefined, undefined, { advice: 'extract', use: 'December Threat Briefing item: the Deathstalker in Hajin drops it. Extract it to move the event forward.', verified: false }),
	it('Prototype K9-Core V2', 'mission', 'epic', undefined, { use: 'Reported in a NuriGO Mall shop (not the same as the K9 Battery Core).', note: 'Its use is not confirmed and the reported values disagree ($5,000 or $10,000), so none is shown.', verified: false }),
	it('Remote Module', 'mission', undefined, undefined, { advice: 'use', use: 'Picked up after the Wheelson fight in the X01 Logistics Tunnel; used at a console for the X01 order Door Opener.' }),
	it('Tank Battery', 'mission', 'legendary', { x: 100, i: 100 }, { use: 'Repair part for the heavy tanks (Chang-san Air Base).' }),
	it('Dog Tag Case', 'mission', undefined, undefined)
];


/**
 * What is behind 30 more key doors (read 2026-12-03 from DMZ Codex "observed room loot", the DMZ Interactive Map loot
 * tables, Hajin DMZ Keys reports and MetaRadar threat ratings). Each is a reported opening: loot is random, so the page
 * labels it "reported". Only fills a key that had no `inside` yet; threat only where none was set.
 */
const KEY_LOOT: readonly [string, string, DmzThreat?][] = [
	["Jin-Tae's Private Lounge", "A Lieutenant room with an LT crate, two weapons lockers, another locker, an armor box, a rifle case and a supply crate; the table lists legendary weapons and up to $7,500 cash, and a Signal 50 and High Roller's Fortune have come out of the LT crate. Armored guards and reinforcements keep arriving while you loot.", "high"],
	["Train Depot Storage Room", "Five lockers, supply crates, footlockers, a rifle case and luggage; one opening had a Finn LMG Weapon Manual on the floor and four Armor Plates in the luggage. Other players may wait at the stairs on the way out.", "low"],
	["Black Market Weapons Locker Key", "A single weapons locker with one epic and two rare weapons plus a couple of resources. Bring two keys if you want both lockers in the same cage.", "low"],
	["Hanex Guard Station", "Steel lockers, a wheeled tool chest and a gaming computer; the table lists an ultra weapon and up to $12,500 cash, and the computer once gave a Power Regulator recipe and Degraded Execution Footage.", "high"],
	["Lucera Suite 703 Bedroom", "Two epic weapons and an uncommon one, some rare and common equipment, resources and up to $7,500 cash.", "high"],
	["Militia Arms Depot", "Random weapons, equipment and resources plus up to $7,500 cash (amounts not listed). You need the Gangbyeon Apartment B key to reach the door.", "medium"],
	["Netshin IT Room", "A server room with a weapons locker and server blades; one opening had a Rezi 12 Weapon Manual and a drone, and the table adds random gear and up to $7,500 cash. A Lieutenant can be waiting at the server doors; the stairs are the quieter way in.", "high"],
	["Police Weapon Depository", "Steel weapon lockers, a server rack and filing cabinets with weapons, equipment and up to $5,000 cash; Degraded Execution Footage has been found.", "medium"],
	["Shopping DRC Locker", "One DRC locker with two ultra weapons, an ultra piece of equipment and an approved manual; an APOC-338 Weapon Manual has been found in it."],
	["Coin Mining Den", "A big room of about 22 containers (seven server blades, three computers, three armor boxes, two MINA MS41 crates) with lots of rare resources; a .50 GS Weapon Manual came out of a crate once.", "high"],
	["Commandant Office", "Two epic and two uncommon weapons, epic and rare equipment and uncommon resources. The building is a fortress with armored guards on the way up.", "high"],
	["Weapons Mod Workshop", "Four uncommon weapons, some rare equipment and a pile of resources.", "high"],
	["Air Base DRC Weapons Locker", "A DRC weapons locker with two ultra weapons, an ultra piece of equipment and an approved manual. The locker moves between matches; you also need the Armory keycard and the code.", "high"],
	["Air Base Armory Keycard", "The bunker armory holds an ultra weapon, two legendary and four rare weapons, epic equipment and an approved manual. The door also needs a code from three notes, and a Colossus can spawn inside.", "high"],
	["Hazard Storehouse", "Shelves, loose items on a table and an equipment case; nothing high-value is confirmed. Radiation zone: bring a gas mask.", "high"],
	["Hoesik Supply Room", "A safe that has held Infantry Invasion Plans, plus weapons, materials and cash.", "medium"],
	["Re-Education Center Annex", "A weapons locker that has given a 2-Plate Ballistic Gel Vest 3D Printer recipe, and a Legendary Oden has been reported.", "medium"],
	["Reactor 02 Control Room", "A chemical storage box that has held a Smelling Salts recipe and Chemicals. Inside the radiation zone.", "high"],
	["The Chemist's Secure Armory", "Two weapons lockers, a rifle case, a crate and chemical storage; a Vulcan and a durable gas mask have been found. Red radiation zone and The Chemist nearby.", "high"],
	["Imjin Mill Foreman's Office", "Weapon caches, bags and other containers giving weapons, backpacks, tacticals, lethals and valuables. The Rice Mill has traps.", "medium"],
	["Executive Arms Auction", "About 14 containers (five military lockers, two weapons lockers, two rifle cases and a safe); a Cipher Code Ledger and a W.M.D. Manifest were among the finds. Extreme area: go as a full squad with full plates.", "high"],
	["South Block Armory", "Weapon and equipment containers; a recipe turned up in one opening.", "high"],
	["Utility Maintenance Storage", "Bags, shelves, loose tacticals and lethals and a yellow chemical storage box. Can be sparse: don't count on it paying for the trip.", "high"],
	["Superintendent's Office", "About 14 containers (filing cabinets, IT bags, military and weapons lockers, a rifle case and more); one opening topped $60,000 with a Legendary Weapons Grade Isotope on the desk and Human Trial Records: R-18 on the shelves. Strong reported haul."],
	["Small Test Chamber", "Six containers (two weapons lockers, a supply crate, a footlocker, a tool chest and a small safe); the safe gave a $25,000 Gold Bar or Gold Skull both reported times. Two openings were worth about $65,000 and $81,000."],
	["Lt. Chol-Min's Stash Room", "Five containers including an LT crate; one opening had a Legendary Swaegolja LMG, a Cipher Code Ledger and a Medium Scavenger Backpack recipe (about $29,000). A Lieutenant and three tanks can be in the Motor Pool."],
	["X01 Vault DRC Locker Key", "An elite DRC weapons locker in the Deep Vault Core Room; exact contents not confirmed. The Lieutenant Blix can spawn in the Core Room."],
	["The Citadel Main Control Room", "The South Block Armory key lies on the long counter. First step to the South Block Armory.", "high"],
	["The Citadel East Wing Office", "The Citadel Main Control Room key lies on the desk. Robot dogs spawn right next to the office.", "high"],
	["The Citadel Secondary Control Room", "Its security cameras open two fences to the loot cells upstairs (only one cell can be picked), and a green key sits on a desk in the side room.", "high"],
];
const LOOT_BY_NAME = new Map(KEY_LOOT.map((r) => [r[0], r]));

export const DMZ_ITEMS: readonly DmzItem[] = RAW_ITEMS.map((i) => {
	const l = i.cat === 'key' && !i.inside ? LOOT_BY_NAME.get(i.name) : undefined;
	return l ? { ...i, inside: l[1], ...(l[2] && !i.threat ? { threat: l[2] } : {}) } : i;
});

// ── keep or sell, and why (2026-12-03, the user: "'unless an upgrade needs it' is vague: I want to know what things
// are for, whether to sell or not and why") ──

export interface FobUpgrade {
	id: string;
	name: string;
	/** what it gives you, in plain words */
	does: string;
	/** DMZ cash it costs (undefined = not published) */
	cash?: number;
	cost: readonly (readonly [string, number])[];
	/** true = two sources agree; false = one site, "community reported" */
	sure: boolean;
	note?: string;
}

/** where the FOB upgrade costs come from (read 2026-12-03) */
export const FOB_SOURCES: readonly Omit<DmzSource, 'id'>[] = [
	{ name: 'DMZ Codex FOB upgrades', url: 'https://dmzcodex.com/fob-upgrade-tracker/', date: '2026-12-03' },
	{ name: 'GamerFuzion upgrade order', url: 'https://www.gamerfuzion.com/modern-warfare-4-dmz-what-to-upgrade-first-3d-printer-upgrade-order-valuables-not-to-sell/', date: '2026-12-01' }
];

const MIA = 'Getting an operator back after they go missing in action (you died) costs 5% less.';
const SHARED = 'The sites disagree whether this cost belongs to Stash Item II or Dog Tag Case II.';

/** every FOB upgrade (bought at the 3D printer, DMZ level 2+), one tier each */
export const FOB_UPGRADES: readonly FobUpgrade[] = [
	{ id: 'bank1', name: 'Bank Upgrade I', does: 'Your bank holds up to $250,000 DMZ cash (from $100,000).', cash: 20000, cost: [], sure: true },
	{ id: 'bank2', name: 'Bank Upgrade II', does: 'Your bank holds up to $500,000.', cash: 50000, cost: [], sure: true },
	{ id: 'bank3', name: 'Bank Upgrade III', does: 'Your bank holds up to $1,000,000.', cash: 100000, cost: [['Infantry Invasion Plans', 5]], sure: true, note: 'One site says 1 plan, two say 5.' },
	{ id: 'bank4', name: 'Bank Upgrade IV', does: 'Your bank holds up to $2,000,000.', cash: 200000, cost: [['Ballistic Flight Logs', 5], ['Regional Combat Notes', 5]], sure: false },
	{ id: 'bank5', name: 'Bank Upgrade V', does: 'Your bank holds up to $5,000,000.', cash: 500000, cost: [['Degraded Execution Footage', 10]], sure: false },
	{ id: 'bank6', name: 'Bank Upgrade VI', does: 'Your bank holds up to $10,000,000.', cash: 500000, cost: [['Nuclear Program Files', 10], ['Encrypted Archive', 10]], sure: false },
	{ id: 'bank7', name: 'Bank Upgrade VII', does: 'Your bank holds up to $25,000,000.', cash: 500000, cost: [['W.M.D Manifest', 10]], sure: false },
	{ id: 'bank8', name: 'Bank Upgrade VIII', does: 'Your bank holds up to $50,000,000.', cash: 500000, cost: [['Foreign Intelligence Targets', 10], ['Cipher Code Ledger', 10]], sure: false },
	{ id: 'bank9', name: 'Bank Upgrade IX', does: 'Your bank holds up to $100,000,000.', cash: 500000, cost: [['Sanctioned Assassination List', 10]], sure: false },
	{ id: 'stashItem1', name: 'Stash Item Upgrade I', does: '+18 item slots in your stash.', cash: 10000, cost: [['Rigid Synthetics', 10], ['Electronic Sensors', 10]], sure: true },
	{ id: 'stashItem2', name: 'Stash Item Upgrade II', does: 'More item slots in your stash (how many is not confirmed).', cash: 50000, cost: [['Detonators', 20], ['Nylon Cloth', 10], ['Power Regulator', 5]], sure: false, note: SHARED },
	{ id: 'stashItem3', name: 'Stash Item Upgrade III', does: '+18 item slots in your stash.', cash: 100000, cost: [['Binding Catalyst', 20], ['Stock Rod', 20], ['Alloyed Plating', 10]], sure: false },
	{ id: 'stashItem4', name: 'Stash Item Upgrade IV', does: '+18 item slots in your stash.', cost: [['Gold Skull', 5], ['Alloyed Plating', 30], ['Experimental Compounds', 10], ['Turned Components', 30]], sure: false },
	{ id: 'stashWeapon1', name: 'Stash Weapon Upgrade I', does: '+6 weapon slots in your stash.', cash: 50000, cost: [['Reactive Metals', 20], ['Stock Rod', 10], ['Comms Module', 5]], sure: true },
	{ id: 'stashWeapon2', name: 'Stash Weapon Upgrade II', does: '+6 weapon slots in your stash.', cash: 100000, cost: [['Structural Alloy', 20], ['High-Tenacity Fibers', 20], ['Turned Components', 10]], sure: false },
	{ id: 'stashWeapon3', name: 'Stash Weapon Upgrade III', does: '+6 weapon slots in your stash.', cost: [['Gold Bar', 5], ['Stabilized Reagents', 30], ['Volatile Explosives', 30], ['Nano-Structured Alloy', 10]], sure: false },
	{ id: 'mia1', name: 'MIA Recovery Discount I', does: MIA, cash: 0, cost: [['Regional Combat Notes', 5], ['Control Units', 10], ['Rigid Synthetics', 10]], sure: true },
	{ id: 'mia2', name: 'MIA Recovery Discount II', does: MIA, cost: [['Nuclear Program Files', 5], ['Degraded Execution Footage', 5], ['Binding Catalyst', 10], ['Nitro Compounds', 10]], sure: true },
	{ id: 'mia3', name: 'MIA Recovery Discount III', does: MIA, cost: [['W.M.D Manifest', 5], ['Foreign Intelligence Targets', 5], ['Power Regulator', 10], ['Comms Module', 10]], sure: false },
	{ id: 'mia4', name: 'MIA Recovery Discount IV', does: MIA, cost: [['Sanctioned Assassination List', 5], ['Ballistic Fabric', 30], ['Nylon Laminate', 30], ['Prototype RF Module', 10]], sure: false },
	{ id: 'gunsmith1', name: 'Gunsmith Discount I', does: 'Everything at the Gunsmith costs 5% less.', cash: 50000, cost: [['Reactive Metals', 20], ['CPU', 10], ['Power Regulator', 5]], sure: true },
	{ id: 'gunsmith2', name: 'Gunsmith Discount II', does: 'Another 5% off at the Gunsmith.', cash: 100000, cost: [['Nitro Compounds', 20], ['Comms Module', 10], ['Military Composites', 10]], sure: false },
	{ id: 'vendor1', name: 'Vendor Item Slots I', does: 'The Vendor sells more items.', cost: [['Electronic Sensors', 20], ['CPU', 10], ['Printed Circuit Board', 10], ['Prototype RF Module', 2]], sure: true },
	{ id: 'vendor2', name: 'Vendor Item Slots II', does: 'The Vendor sells even more items.', cost: [['Control Units', 20], ['High-Tenacity Fibers', 10], ['Nylon Cloth', 10], ['Nano-Structured Alloy', 2]], sure: false },
	{ id: 'dogtag1', name: 'Dog Tag Case Storage I', does: '+20 slots in the case for the dog tags you take from players.', cash: 10000, cost: [['Rigid Synthetics', 10], ['Biomaterials', 10]], sure: false },
	{ id: 'dogtag2', name: 'Dog Tag Case Storage II', does: 'Another +20 dog tag slots.', cash: 50000, cost: [['Detonators', 20], ['Nylon Cloth', 10], ['Power Regulator', 5]], sure: false, note: SHARED },
	{ id: 'uncPrint1', name: 'Uncommon Ingredient Printing I', does: 'The 3D printer can make Uncommon ingredients.', cash: 50000, cost: [['Biomaterials', 20], ['High-Tenacity Fibers', 10], ['Comms Module', 5]], sure: false },
	{ id: 'epicPrint1', name: 'Epic Ingredient Printing I', does: 'The 3D printer can make Epic ingredients.', cash: 100000, cost: [['Binding Catalyst', 10], ['Printed Circuit Board', 10], ['Military Composites', 5]], sure: true }
];

/** how many 3D printer recipes use an ingredient (MetaRadar keep-or-sell, 28 Oct 2026) */
const RECIPE_COUNT: Record<string, number> = {
	Biomaterials: 5, 'Control Units': 10, Detonators: 6, 'Electronic Sensors': 5, 'Reactive Metals': 8, 'Rigid Synthetics': 12,
	'Binding Catalyst': 5, CPU: 3, 'High-Tenacity Fibers': 4, 'Nitro Compounds': 6, 'Nylon Cloth': 5, 'Printed Circuit Board': 2,
	'Stock Rod': 3, 'Structural Alloy': 5, 'Alloyed Plating': 3, 'Ballistic Fabric': 2, 'Comms Module': 2, 'Nylon Laminate': 3,
	'Power Regulator': 3, 'Stabilized Reagents': 2, 'Turned Components': 2, 'Volatile Explosives': 3, 'Experimental Compounds': 2,
	'Military Composites': 2, 'Nano-Structured Alloy': 1, 'Prototype RF Module': 3,
	Chemicals: 39, Electronics: 17, Metals: 28, Synthetics: 30
};

/** the FOB upgrades that use this item, with how many each takes */
export function upgradesFor(item: DmzItem): { upgrade: FobUpgrade; count: number }[] {
	const n = item.name.toLowerCase();
	const out: { upgrade: FobUpgrade; count: number }[] = [];
	for (const u of FOB_UPGRADES) {
		const hit = u.cost.find(([name]) => name.toLowerCase() === n);
		if (hit) out.push({ upgrade: u, count: hit[1] });
	}
	return out;
}

export interface DmzVerdict {
	advice: DmzAdvice;
	/** how many to keep for upgrades, when there is a number */
	keep?: number;
	/** the reasons, one short sentence each */
	why: string[];
	upgrades: { upgrade: FobUpgrade; count: number }[];
}

const USE_CATS = new Set<DmzCategory>(['consumable', 'armor', 'backpack', 'tactical', 'lethal', 'field', 'fire', 'gear']);
const cash = (n: number) => '$' + n.toLocaleString('en-US');

/** keep, sell, use or extract, with the reasons spelled out (no "unless" left for the player to work out) */
export function verdictOf(item: DmzItem): DmzVerdict {
	const upgrades = upgradesFor(item);
	const val = valueOf(item);
	const sells = val ? `It sells for ${cash(val.typical)}.` : '';
	const recipes = RECIPE_COUNT[item.name] ?? 0;
	const recipeLine = recipes ? `It also goes into ${recipes} 3D printer recipe${recipes === 1 ? '' : 's'}.` : '';

	if (upgrades.length) {
		const keep = upgrades.reduce((n, u) => n + u.count, 0);
		const list = upgrades.map((u) => `${u.upgrade.name} (${u.count})`).join(', ');
		const many = upgrades.length > 1;
		return {
			advice: 'keep',
			keep,
			upgrades,
			why: [
				`Keep ${keep} in your stash: ${many ? 'these FOB upgrades need' : 'this FOB upgrade needs'} it: ${list}.`,
				recipeLine,
				`Sell anything above ${keep}, and all of it once you have built ${many ? 'those upgrades' : 'that upgrade'}.${sells ? ' ' + sells : ''}`
			].filter(Boolean)
		};
	}
	if (item.why) return { advice: item.advice ?? 'sell', upgrades, why: [item.why, sells].filter(Boolean) };
	switch (item.cat) {
		case 'resource':
			return { advice: 'keep', upgrades, why: [`The base material of ${recipes} 3D printer recipes: always pick it up and keep it. It has no sell value.`] };
		case 'ingredient':
			return recipes
				? { advice: 'keep', upgrades, why: [`No FOB upgrade needs it, but ${recipes} 3D printer recipes do: keep a few for printing, sell a big stack.`, sells].filter(Boolean) }
				: { advice: 'keep', upgrades, why: ['No upgrade or recipe is known to use it yet: keep a few in case one does.', sells].filter(Boolean) };
		case 'key':
			return { advice: 'use', upgrades, why: ['Open its room: key rooms hold better loot than normal containers. Keep the key in a secure slot until you do; it only sells for $100.'] };
		case 'manual':
			return { advice: 'extract', upgrades, why: ['Get it out: it unlocks the gun at the Gunsmith and pays 5,000 DMZ cash every time, even for a duplicate.'] };
		case 'valuable':
			return { advice: 'sell', upgrades, why: ['No FOB upgrade or recipe needs it, so it is only worth cash: extract it and sell it at the FOB.', sells].filter(Boolean) };
		default:
			if (USE_CATS.has(item.cat))
				return {
					advice: item.advice === 'keep' ? 'keep' : 'use',
					upgrades,
					why: ['No FOB upgrade or recipe needs it: take it on your next run, and sell the spares you will not use.', sells].filter(Boolean)
				};
			return { advice: item.advice ?? 'use', upgrades, why: [item.use ?? aboutFor(item)] };
	}
}

// ── lookups ──

const BY_NAME = new Map(DMZ_ITEMS.map((i) => [i.name.toLowerCase(), i]));

export function itemByName(name: string): DmzItem | undefined {
	return BY_NAME.get(name.toLowerCase());
}

/**
 * The category line under "What it is", made true for THIS item (2026-12-03, the user: "if the item can NOT be used for FOB
 * upgrades, why does it say so?"): upgrades and recipes are only named when one really takes the item.
 */
export function aboutFor(item: DmzItem): string {
	const base = DMZ_CATEGORIES[item.cat].about;
	if (item.cat !== 'valuable' && item.cat !== 'ingredient') return base;
	const ups = upgradesFor(item).length;
	const recipes = usedIn(item).length;
	const uses = [recipes ? '3D printer recipes' : '', ups ? 'FOB upgrades' : ''].filter(Boolean);
	if (uses.length) return `${base} ${uses.join(' and ')} use it, so keep what they need.`;
	return item.cat === 'valuable'
		? `${base} No FOB upgrade or recipe uses it: extract it and sell it.`
		: `${base} No recipe or upgrade we know of uses it yet.`;
}

/** the items whose recipe uses this one */
export function usedIn(item: DmzItem): DmzItem[] {
	const n = item.name.toLowerCase();
	return DMZ_ITEMS.filter((o) => o.recipe?.ing.some(([ing]) => ing.toLowerCase() === n));
}

/** the sell value to show: the most common figure, or the middle one; plus the spread */
export function valueOf(item: DmzItem): { typical: number; low: number; high: number; count: number } | undefined {
	const vals = Object.values(item.v ?? {}).filter((n): n is number => typeof n === 'number' && n > 0);
	if (!vals.length) return undefined;
	const counts = new Map<number, number>();
	for (const n of vals) counts.set(n, (counts.get(n) ?? 0) + 1);
	const best = Math.max(...counts.values());
	const sorted = [...vals].sort((a, b) => a - b);
	const typical =
		best > 1
			? Math.max(...[...counts].filter(([, c]) => c === best).map(([n]) => n))
			: sorted[Math.floor((sorted.length - 1) / 2)];
	return { typical, low: sorted[0], high: sorted[sorted.length - 1], count: vals.length };
}

// ── search ──

const norm = (s: string) => s.toLowerCase().replace(/['’.:]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const INDEX = DMZ_ITEMS.map((item) => {
	const names = [item.name, ...(item.aka ?? [])].map(norm);
	const words = names.flatMap((n) => n.split(' '));
	const initials = names.map((n) => n.split(' ').map((w) => w[0]).join(''));
	const place = norm([item.area ?? '', item.grid ?? '', ...(item.grids ?? [])].join(' '));
	return { item, names, words, initials, joined: names.map((n) => n.replace(/ /g, '')), place: place.split(' ').filter(Boolean) };
});

/** edit distance, capped (fast enough for 300 items x a few words) */
function near(a: string, b: string, max: number): boolean {
	if (Math.abs(a.length - b.length) > max) return false;
	let pp: number[] = [];
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		let best = i;
		for (let j = 1; j <= b.length; j++) {
			cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			// two letters swapped ("sefl" for "self") is one slip
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
			best = Math.min(best, cur[j]);
		}
		if (best > max) return false;
		pp = prev;
		prev = cur;
	}
	return prev[b.length] <= max;
}

/** a typed word matches a name word with a typo or two (2026-12-03, the user types fast while playing: "specter facric") */
function typoHit(t: string, w: string): boolean {
	if (t.length < 3) return false;
	const max = t.length >= 6 ? 2 : 1;
	return near(t, w, max) || (w.length > t.length && near(t, w.slice(0, t.length), max));
}

/** Quick search as you type: prefix of words, part of the name, initials ("srk"), squashed ("selfrev"). */
export function searchItems(query: string, limit = 30): DmzItem[] {
	const q = norm(query);
	if (!q) return [];
	const toks = q.split(' ');
	const squashed = q.replace(/ /g, '');
	let hits: { item: DmzItem; score: number }[] = [];
	for (const e of INDEX) {
		let score = 0;
		if (e.names.some((n) => n === q)) score = 100;
		else if (e.names.some((n) => n.startsWith(q))) score = 80;
		else if (toks.every((t) => e.words.some((w) => w.startsWith(t)))) score = 60;
		else if (e.joined.some((j) => j.startsWith(squashed))) score = 50;
		else if (e.initials.some((ini) => ini === squashed)) score = 45;
		else if (e.names.some((n) => n.includes(q)) || e.joined.some((j) => j.includes(squashed))) score = 30;
		else if (squashed.length >= 2 && e.initials.some((ini) => ini.startsWith(squashed))) score = 20;
		// places: "casino", "reactor", "b5" list the keys there
		else if (e.place.length && toks.every((t) => e.place.some((w) => w.startsWith(t)))) score = 15;
		// typos: every typed word is close to a word of the name (only shown when real hits are few, below)
		else if (toks.every((t) => e.words.some((w) => w.startsWith(t) || typoHit(t, w)))) score = 10;
		if (!score) continue;
		// manuals and keys crowd the list: keep them below plain items on equal scores
		if (e.item.cat === 'manual') score -= 2;
		hits.push({ item: e.item, score });
	}
	// typo guesses only help when the plain search found little
	if (hits.filter((h) => h.score > 10).length >= 3) hits = hits.filter((h) => h.score > 10);
	hits.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name));
	return hits.slice(0, limit).map((h) => h.item);
}

// ── is a key worth the trip? (2026-12-03, the user: "searching a key shows ... whether the loot behind it is worth the trip") ──

export type KeyWorthLevel = 'yes' | 'maybe' | 'low' | 'unknown';

export interface KeyWorth {
	level: KeyWorthLevel;
	/** the best known items the room can hold, most valuable first (only items in our list with a value) */
	best: { item: DmzItem; value: number }[];
	/** one plain sentence */
	says: string;
}

/**
 * Judged only from what the key sources say is inside (`inside`): the items we know by name and their sell value,
 * plus the threat. Nothing is made up: a key with no loot description says "unknown".
 */
export function keyWorth(key: DmzItem): KeyWorth {
	const text = (key.inside ?? '').toLowerCase();
	const best: { item: DmzItem; value: number }[] = [];
	if (text) {
		for (const it of DMZ_ITEMS) {
			if (it.cat === 'key' || it.id === key.id) continue;
			if (!text.includes(it.name.toLowerCase())) continue;
			const v = valueOf(it)?.typical ?? 0;
			if (v > 0) best.push({ item: it, value: v });
		}
		best.sort((a, b) => b.value - a.value);
	}
	const top = best[0]?.value ?? 0;
	const danger = key.threat === 'high' ? ' Expect a fight: go with your squad.' : '';
	const money = (n: number) => '$' + n.toLocaleString('en-US');
	if (!text) return { level: 'unknown', best, says: 'The sources do not say what is behind this door yet.' };
	const gear = /\bultra\b|approved manual|weapon manual/.test(text) ? 'big' : /\blegendary\b/.test(text) ? 'good' : '';
	if (top < 10000 && gear === 'big') return { level: 'yes', best, says: `Yes: ultra weapons or a weapon manual have come out of it.${danger}` };
	if (top < 3000 && gear === 'good') return { level: 'maybe', best, says: `Worth it if you are close: legendary gear has come out of it.${danger}` };
	if (top >= 10000) return { level: 'yes', best, says: `Yes: it can hold ${best[0].item.name} (${money(top)}).${danger}` };
	if (top >= 3000) return { level: 'maybe', best, says: `Worth it if you are close: the best known loot is ${best[0].item.name} (${money(top)}).${danger}` };
	if (best.length) return { level: 'low', best, says: `Only on your way past: the known loot is worth ${money(top)} at most.${danger}` };
	return { level: 'maybe', best, says: `Mostly crafting parts and gear (no priced valuables named).${danger}` };
}

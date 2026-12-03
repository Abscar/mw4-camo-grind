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
 * Pure, so the tests can run it (scripts/dmz-items.test.js). Item ids are not stored anywhere (safe to change).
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
		about: 'Crafting ingredient for the 3D printer and the FOB upgrades. Commanders drop the rare ones.'
	},
	resource: { name: 'Resource', about: 'Basic 3D printer material.' },
	valuable: { name: 'Valuable', about: 'Extract it and sell it at the FOB, unless an upgrade needs it.' },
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
	/** what to keep it for (FOB upgrades, MetaRadar's counts) */
	keep?: string;
	/** how to 3D print it: ingredient names + counts */
	recipe?: { ing: readonly (readonly [string, number])[]; unlock?: string };
	/** printable at the 3D printer once you have the recipe (exact ingredients not published) */
	printable?: boolean;
	/** map grid square (keys) */
	grid?: string;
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

export const DMZ_ITEMS: readonly DmzItem[] = [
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
	it('Armor Plate', 'armor', 'common', { c: 150, m: 150 }, { use: 'One armor plate for your vest. No recipe needs it: sell the spares.', advice: 'sell', aka: ['plate'] }),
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
	it('Rigid Synthetics', 'ingredient', 'uncommon', { c: 200, w: 200 }, { advice: 'keep', keep: 'Keep 30: Stash Item I (10), Dog Tag Case I (10), MIA I (10). Used in 12 recipes.' }),
	it('Reactive Metals', 'ingredient', 'uncommon', { c: 200, w: 400, m: 400, x: 200 }, { advice: 'keep', keep: 'Keep 40: Stash Weapon I (20), Gunsmith I (20). Used in 8 recipes.' }),
	it('Biomaterials', 'ingredient', 'uncommon', { c: 800, w: 300, m: 300, x: 200 }, { advice: 'keep', keep: 'Keep 30: Dog Tag Case I (10), Uncommon Ingredient Print I (20).' }),
	it('Detonators', 'ingredient', 'uncommon', { c: 900, w: 900, m: 900, x: 200 }, { advice: 'keep', keep: 'Keep 20: Dog Tag Case II.' }),
	it('Control Units', 'ingredient', 'uncommon', { c: 400, w: 400, m: 400, x: 200 }, { advice: 'keep', keep: 'Keep 30: Vendor Item II (20), MIA I (10). Used in 10+ recipes.', aka: ['control unit'] }),
	it('Electronic Sensors', 'ingredient', 'uncommon', { c: 600, x: 600 }, { advice: 'keep', keep: 'Keep 30: Stash Item I (10), Vendor Item I (20).' }),
	it('Stock Rod', 'ingredient', 'rare', { c: 500 }, { advice: 'keep', keep: 'Keep 10: Stash Weapon I.' }),
	it('Binding Catalyst', 'ingredient', 'rare', { c: 1200, w: 1200, m: 1200, x: 500 }, { advice: 'keep', keep: 'Keep 20: MIA II (10), Epic Ingredient Print I (10).' }),
	it('Structural Alloy', 'ingredient', 'rare', undefined, { advice: 'keep', keep: 'Keep 20: Stash Weapon II.' }),
	it('CPU', 'ingredient', 'rare', { c: 500, x: 500 }, { advice: 'keep', keep: 'Keep 20: Gunsmith I (10), Vendor Item I (10).' }),
	it('Nitro Compounds', 'ingredient', 'rare', { x: 500 }, { advice: 'keep', keep: 'Keep 30: Gunsmith II (20), MIA II (10).' }),
	it('High-Tenacity Fibers', 'ingredient', 'rare', { x: 500 }, { advice: 'keep', keep: 'Keep 40: Stash Weapon II (20), Vendor II (10), Uncommon Ingredient Print I (10).' }),
	it('Printed Circuit Board', 'ingredient', 'rare', { x: 500 }, { advice: 'keep', keep: 'Keep 20: Vendor I (10), Epic Ingredient Print I (10).', aka: ['pcb'] }),
	it('Nylon Cloth', 'ingredient', 'rare', { x: 500 }, { advice: 'keep', keep: 'Keep 20: Dog Tag Case II (10), Vendor II (10).' }),
	it('Alloyed Plating', 'ingredient', 'epic', { c: 2500, w: 2500, m: 2500, x: 1500 }, { advice: 'keep', keep: 'Keep a few unless you have a big stack.' }),
	it('Ballistic Fabric', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep', keep: 'Keep 30: MIA Recovery Discount IV.' }),
	it('Nylon Laminate', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep', keep: 'Keep 30: MIA IV.' }),
	it('Power Regulator', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep', keep: 'Keep 20: Dog Tag Case II (5), Gunsmith I (5), MIA III (10).' }),
	it('Comms Module', 'ingredient', 'epic', { x: 1500 }, { advice: 'keep', keep: 'Keep 30 for the FOB upgrades.' }),
	it('Stabilized Reagents', 'ingredient', 'epic', undefined, { advice: 'keep', keep: 'Keep 30: Stash Weapon III.' }),
	it('Volatile Explosives', 'ingredient', 'epic', undefined, { advice: 'keep', keep: 'Keep 30: Stash Weapon III.' }),
	it('Turned Components', 'ingredient', 'epic', undefined, { advice: 'keep', keep: 'Keep 10: Stash Weapon II.' }),
	it('Military Composites', 'ingredient', 'legendary', { c: 3500, x: 3500 }, { advice: 'keep', keep: 'Keep 15: Gunsmith II (10), Epic Ingredient Print I (5).', use: 'Boss-level ingredient.' }),
	it('Experimental Compounds', 'ingredient', 'legendary', { x: 3500 }, { advice: 'keep', keep: 'Keep a few.', use: 'Boss-level ingredient.' }),
	it('Nano-Structured Alloy', 'ingredient', 'legendary', undefined, { advice: 'keep', keep: 'Keep 12: Stash Weapon III (10), Vendor II (2).', use: 'Boss-level ingredient.' }),
	it('Prototype RF Module', 'ingredient', 'legendary', undefined, { advice: 'keep', keep: 'Keep 12: Vendor I (2), MIA IV (10).', use: 'Boss-level ingredient.' }),

	// ── resources ──
	it('Synthetics', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Electronics', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Chemicals', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),
	it('Metals', 'resource', 'common', undefined, { advice: 'keep', use: BASE }),

	// ── valuables ──
	it('Gold Bar', 'valuable', 'ultra', { c: 25000, x: 25000, m: 25000, i: 25000 }, { advice: 'keep', keep: 'Keep 5: Stash Weapon III. Sell the rest.' }),
	it('Gold Skull', 'valuable', 'ultra', { x: 25000, i: 25000 }, { advice: 'sell', note: 'MetaRadar: no upgrade needs it. DMZ Codex: players report Stash tier IV costs five.', verified: false }),
	it('Gilded Medal of Absolute Loyalty', 'valuable', 'legendary', { x: 15000, i: 15000 }, { advice: 'sell', use: 'Found in the X01 Executive Room. Extract and sell at the FOB.' }),
	it('Weapons Grade Isotope', 'valuable', 'legendary', { i: 12000 }, { advice: 'sell' }),
	it('Sanctioned Assassination List', 'valuable', 'legendary', undefined, { advice: 'keep', keep: 'Keep 5: MIA Recovery Discount IV.' }),
	it('Human Trial Records: R-18', 'valuable', 'epic', { x: 8000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Gilded Maritime Relic', 'valuable', 'epic', { x: 7000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Ceramic Pup of Loyalty', 'valuable', 'epic', { x: 6000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.' }),
	it('Animal Trial Records: R-4', 'valuable', 'rare', { x: 3000 }, { advice: 'sell', use: 'X01 valuable. Extract and sell at the FOB.', aka: ['r-4 bio-compound'] }),
	it('Cipher Code Ledger', 'valuable', 'epic', { c: 5000, x: 5000, i: 5000 }, { advice: 'sell' }),
	it('Foreign Intelligence Targets', 'valuable', 'epic', { x: 5000 }, { advice: 'keep', keep: 'Keep 5: MIA Recovery Discount III.' }),
	it('W.M.D Manifest', 'valuable', 'epic', { c: 5000 }, { advice: 'keep', keep: 'Keep 5: MIA Recovery Discount III.', aka: ['wmd manifest'] }),
	it('Medal of Unquestioning Service', 'valuable', 'rare', { x: 2500 }, { advice: 'sell' }),
	it('Encrypted Archive', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep', keep: 'Keep 10: Bank Upgrade VI.' }),
	it('Nuclear Program Files', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep', keep: 'Keep 15: Bank VI (10), MIA II (5).' }),
	it('Degraded Execution Footage', 'valuable', 'rare', { x: 2000, m: 2000 }, { advice: 'keep', keep: 'Keep 15: Bank V (10), MIA II (5).' }),
	it('Cash Bag', 'valuable', 'rare', { x: 1500, i: 1500 }, { advice: 'extract', use: 'Its cash only counts once you exfil with it.' }),
	it('Ballistic Flight Logs', 'valuable', 'uncommon', { c: 1000, x: 1000, m: 1000, i: 1000 }, { advice: 'keep', keep: 'Keep 5: Bank Upgrade IV.' }),
	it('Infantry Invasion Plans', 'valuable', 'uncommon', { x: 1000, m: 1000, i: 1000 }, { advice: 'keep', keep: 'Keep 5: Bank Upgrade III.' }),
	it('Regional Combat Notes', 'valuable', 'uncommon', { x: 1000, m: 1000, i: 1000 }, { advice: 'keep', keep: 'Keep 10: Bank IV (5), MIA I (5).' }),
	it('North Korean Bayonet', 'valuable', 'uncommon', { x: 1000 }, { advice: 'sell' }),

	// ── dog tags ──
	it('Steel Dog Tag', 'dogtag', 'common', undefined),
	it("Scavenger's Dog Tag", 'dogtag', 'legendary', undefined),
	it("Bale's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Carrying it draws rival squads to you. Extract it to move your intel forward.' }),
	it("Roze's Dog Tag", 'dogtag', 'legendary', undefined),
	it("Gorani's Dog Tag", 'dogtag', 'legendary', undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Iskra's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Jin-Tae's Dog Tag", 'dogtag', undefined, undefined, { advice: 'extract', use: 'Lieutenant tag: extract it for Boss Board progress.' }),
	it("Chemist's Dog Tag", 'dogtag', 'legendary', undefined),
	it('Lieutenant Dog Tag Case', 'dogtag', undefined, undefined, { advice: 'extract', use: 'Extract it to move the Boss Board forward. Carrying it gives your position away.' }),

	// ── keys (rarity + grid from MetaRadar; value $100 per CODMunity / DMZ Codex) ──
	key('The Citadel South Wing', 'uncommon', 'B3'),
	key('Gangbyeon Apartment B', 'uncommon', 'G7'),
	key('Mill Explosives Lab', 'uncommon', 'D8'),
	key('Bank Branch Vault Access', 'rare'),
	key('Black Market Weapons Locker Key', 'rare', undefined, { use: 'Opens the lockers behind the contraband shops in Deadtown and Hanrim Village.' }),
	key('Gun Store Weapons Locker Key', 'rare', undefined, { use: 'Comes in the Explosives Equipment Kit (DMZ level 16).', verified: false }),
	key('Coin Mining Den', 'rare', 'G6'),
	key('Field Depot', 'rare', 'B5'),
	key('Fire Station Storage', 'rare'),
	key('Gangbyeon Apartment A', 'rare', 'G7'),
	key('Gas Station Electrical Room', 'rare', 'H6'),
	key('Haejeok Radio Station', 'rare'),
	key('Haksan School Armory', 'rare', 'B7'),
	key('Hanwoori Art Records Room', 'rare'),
	key('Hazard Storehouse', 'rare', 'I4'),
	key('Hotel Lucera Lobby', 'rare', 'H7'),
	key("Imjin Mill Foreman's Office", 'rare', 'D8'),
	key("Jang-ui's Converted Power Room", 'rare', 'H6'),
	key("Jin-Tae's Private Lounge", 'rare', 'F4'),
	key("Mechanic's Shack", 'rare', 'F5'),
	key('Militia Arms Depot', 'rare', 'G7'),
	key('Mirae Electrical Room', 'rare', 'F5'),
	key('Old Barber Shop', 'rare', 'I7'),
	key('Police Station Armory', 'rare'),
	key('Prison Encampment Storage', 'rare', 'C3'),
	key('Reactor 02 Control Room', 'rare', 'I4'),
	key('Rice Mill Bunker', 'rare', 'D8'),
	key('Shop Records Room', 'rare', 'F7'),
	key('South Block Armory', 'rare', 'B3'),
	key('Staff Emergency Exfil Keycard', 'rare'),
	key('Super User Data Access Keycard', 'rare'),
	key('The Citadel Main Control Room', 'rare', 'B3'),
	key('The Citadel Secondary Control Room', 'rare', 'B3'),
	key("The Warden's Key", 'rare'),
	key('Train Depot Storage Room', 'rare', 'E5'),
	key('Underground Propaganda Store Room', 'rare', 'B6'),
	key('Utility Maintenance Storage', 'rare', 'H4'),
	key('Weapons Mod Workshop', 'rare', 'B5'),
	key('Air Base Access Card', 'epic', 'B5', { use: 'Multi-use key card for the air base.' }),
	key('Commandant Office', 'epic', 'B5'),
	key('Counting Room Vault', 'epic', 'F4'),
	key('Executive Arms Auction', 'epic', 'G6'),
	key('Hanex Guard Station', 'epic', 'G6'),
	key('Hoesik Supply Room', 'epic', 'D8'),
	key('Lucera Suite 703 Bedroom', 'epic', 'H7'),
	key('Netshin IT Room', 'epic', 'G6'),
	key('Police Weapon Depository', 'epic', 'G7'),
	key('Re-Education Center Annex', 'epic', 'B7'),
	key('Vault Armory', 'epic', 'F4'),
	key('Air Base Armory Keycard', 'legendary', 'B5', { use: 'Single-use key card for the air base armory.' }),
	key('Deep Vault 301', 'legendary'),
	key('Deep Vault 406', 'legendary'),
	key("Gorani's Scout Overlook", 'legendary', 'D8'),
	key("Iskra's Control Room", 'legendary', 'F7'),
	key("Kang's Arms Incinerator", 'legendary', 'B3'),
	key("Roze's High-Rise Armory", 'legendary', 'G6'),
	key("Supreme Leader's Bunker Access Card", 'legendary', 'B6'),
	key("The Chemist's Secure Armory", 'legendary', 'I4'),
	key("The Doctor's Command Office", 'legendary', 'F5'),
	key('Air Base DRC Weapons Locker', 'ultra', 'B6'),
	key('Reactor DRC Locker', 'ultra', 'H4'),
	key('Shopping DRC Locker', 'ultra', 'H6'),
	key('X01 Vault DRC Locker Key', 'ultra'),
	key('Deep Vault 106', undefined),
	key('Archive Closet', undefined),
	key('Audit Room', undefined),
	key('Executive Room', undefined, undefined, { use: 'X01: holds valuables like the Gilded Medal of Absolute Loyalty.' }),
	key('Hospital Chemical Lab Key', undefined),
	key('Hospital Chemical Lockers', undefined),
	key('Maintenance Room', undefined),
	key('Netshin Security Office', undefined),
	key('Police Station Key', undefined),
	key('Downtown Branch Lobby Main', 'uncommon'),
	key('Black Keycard', undefined),
	key('Boathouse Key', undefined, undefined, { use: 'Mission key.' }),
	key('Helicopter Key', undefined, undefined, { use: 'Mission key.' }),
	key('Encodable Blank Keycard', undefined, undefined, { use: 'Encode it at the Supply Depot (Maintenance or Executive Access) or the Data Center (Engineering or Audit Officer Access).', printable: true }),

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
	it('Dog Tag Case', 'mission', undefined, undefined)
];

// ── lookups ──

const BY_NAME = new Map(DMZ_ITEMS.map((i) => [i.name.toLowerCase(), i]));

export function itemByName(name: string): DmzItem | undefined {
	return BY_NAME.get(name.toLowerCase());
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
	return { item, names, words, initials, joined: names.map((n) => n.replace(/ /g, '')) };
});

/** Quick search as you type: prefix of words, part of the name, initials ("srk"), squashed ("selfrev"). */
export function searchItems(query: string, limit = 30): DmzItem[] {
	const q = norm(query);
	if (!q) return [];
	const toks = q.split(' ');
	const squashed = q.replace(/ /g, '');
	const hits: { item: DmzItem; score: number }[] = [];
	for (const e of INDEX) {
		let score = 0;
		if (e.names.some((n) => n === q)) score = 100;
		else if (e.names.some((n) => n.startsWith(q))) score = 80;
		else if (toks.every((t) => e.words.some((w) => w.startsWith(t)))) score = 60;
		else if (e.joined.some((j) => j.startsWith(squashed))) score = 50;
		else if (e.initials.some((ini) => ini === squashed)) score = 45;
		else if (e.names.some((n) => n.includes(q)) || e.joined.some((j) => j.includes(squashed))) score = 30;
		else if (squashed.length >= 2 && e.initials.some((ini) => ini.startsWith(squashed))) score = 20;
		if (!score) continue;
		// manuals and keys crowd the list: keep them below plain items on equal scores
		if (e.item.cat === 'manual') score -= 2;
		hits.push({ item: e.item, score });
	}
	hits.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name));
	return hits.slice(0, limit).map((h) => h.item);
}

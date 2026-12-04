/**
 * "What's new" billboard (2026-11-23, the user: "a What's new billboard where we tell everything new that's
 * been put on the site, on the front page next to the weed buddy"). Newest first. **Every change that goes
 * live adds an entry at the top** (date = the day it went live, in plain words, no jargon).
 *
 * `id` is stored per device (the newest one seen, for the "NEW" pills): never change or reuse one.
 * `tab` = the page tab the "Open" button jumps to (left out = nowhere to jump); 'madness' = the game's button.
 * Pure, so the tests can run it (scripts/whats-new.test.js).
 */

export type WhatsNewTab = 'grind' | 'ranked' | 'cosmetics' | 'casino' | 'shop' | 'arcade' | 'squad' | 'madness';
export type WhatsNewKind = 'new' | 'update' | 'fix';

export interface WhatsNewEntry {
	id: string;
	/** YYYY-MM-DD, the day it went live */
	date: string;
	kind: WhatsNewKind;
	title: string;
	text: string;
	tab?: WhatsNewTab;
}

export const WHATS_NEW: readonly WhatsNewEntry[] = [
	{
		id: 'dmz-helper-ai',
		date: '2026-12-04',
		kind: 'new',
		title: 'DMZ items: ask the DMZ helper',
		text: 'A free chat helper on the DMZ page that only knows DMZ: upgrades, keys, what to keep, which gun. Squad only, can be wrong.'
	},
	{
		id: 'dmz-keys-tab',
		date: '2026-12-04',
		kind: 'new',
		title: 'DMZ items: a Keys tab',
		text: 'Every key in one list: what it opens, where on the map, and if the loot is worth the trip. Search by place or square.'
	},
	{
		id: 'dmz-short-sell',
		date: '2026-12-04',
		kind: 'update',
		title: 'DMZ items: shorter sell advice',
		text: 'Items that nothing needs now just say: no upgrades or recipes, only valuable, and what they sell for.'
	},
	{
		id: 'dmz-stash-look',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ lookup: a stash-grey look',
		text: 'The DMZ window now matches the game stash menu: smoky grey panels, thin lines and the loot colours on every item.'
	},
	{
		id: 'dmz-honest-uses',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ items: only true uses shown',
		text: 'An item card only mentions FOB upgrades or recipes when one really needs it. The rest just say to extract and sell.'
	},
	{
		id: 'dmz-search-typos',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ search: forgives typos',
		text: 'Tap the DMZ search box and it starts empty, ready to type. Typos like specter facric still find the right item.'
	},
	{
		id: 'dmz-logo',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ lookup: its own logo',
		text: 'The DMZ item lookup now has its own icon in the browser tab: the skull with DMZ written over it.'
	},
	{
		id: 'dmz-upgrade-plan',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ lookup: an upgrade shopping list',
		text: 'Pick the FOB upgrades you are working toward and see every item still missing. Tap how many you have. Needed items go on your keep list.'
	},
	{
		id: 'dmz-manual-checklist',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ lookup: weapon manual checklist',
		text: 'Tick off each weapon manual once you have extracted it and see which guns are still locked. Saved on this device.'
	},
	{
		id: 'dmz-key-worth',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ keys: worth the trip?',
		text: 'Every key now says if the loot behind its door is worth the trip, judged from the valuables the room can hold.'
	},
	{
		id: 'dmz-more-items',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ lookup: 19 more items',
		text: 'Added missing loot like the Gilded Guardian of Allegiance, SR-16 Bio Agent Sample, boss dog tags and four field upgrades.'
	},
	{
		id: 'dmz-keep-list',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ lookup: your keep list',
		text: 'Tap Keep on any DMZ item and it goes on a list with how many to keep, so you never sell it by mistake. Saved on this device.'
	},
	{
		id: 'dmz-keep-or-sell',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ lookup: keep or sell, and why',
		text: 'Every DMZ item now says keep, sell, use or extract and why: how many to keep, which FOB upgrade needs them and what that upgrade gives.'
	},
	{
		id: 'dmz-keys-where',
		date: '2026-12-03',
		kind: 'update',
		title: 'DMZ keys: where the door is',
		text: 'The DMZ item lookup now shows where each key opens, the easiest way there, the danger, what is inside and where the key drops.'
	},
	{
		id: 'dmz-item-lookup',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ item lookup',
		text: 'Found something in DMZ? Type a few letters and see what it is for, what it crafts and what it sells for. Link at the bottom of the page.'
	},
	{
		id: 'meta-dmz-tab',
		date: '2026-12-03',
		kind: 'new',
		title: 'DMZ meta + budget builds',
		text: 'The meta lists got a DMZ button: the best DMZ guns per class, their builds with what they cost, and Budget / Premium tags.',
		tab: 'grind'
	},
	{
		id: 'weekly-check-3-dec-reloaded',
		date: '2026-12-03',
		kind: 'update',
		title: 'Season 1 Reloaded: buffs, nerfs, JAK 12',
		text: '14 guns changed in the 2 Dec patch, JAK 12 + Talonhawk are out with a meta class, new META codes, Axion tops the meta, new dates.',
		tab: 'grind'
	},
	{
		id: 'weekly-check-1-dec',
		date: '2026-12-02',
		kind: 'update',
		title: '6 new store bundles + new stickers',
		text: 'Six new bundles with full contents, 4 stickers, 5 charms, the Forest Dusk and Woodfall event camos, and Reloaded expected 3 Dec.',
		tab: 'cosmetics'
	},
	{
		id: 'madness-off-site',
		date: '2026-12-02',
		kind: 'update',
		title: 'Abscars Madness takes a break',
		text: 'The game is off the site while it is being finished. It comes back when there is a version worth showing.'
	},
	{
		id: 'madness-brawl-styles',
		date: '2026-12-02',
		kind: 'new',
		title: 'Madness Brawl: styles and finishers',
		text: 'Four fighting styles, specials on two buttons at once, combos up to 7 hits and a finisher after the knockout. Pick your style under ⚙.',
		tab: 'madness'
	},
	{
		id: 'madness-smash-feel',
		date: '2026-12-02',
		kind: 'update',
		title: 'Super Snapa Smash: tighter and punchier',
		text: 'Less floaty jumps, faster punches, a 3-hit jab string, running attack, perfect shield, and you can land on your feet.',
		tab: 'madness'
	},
	{
		id: 'madness-hq-new-layout',
		date: '2026-12-02',
		kind: 'update',
		title: 'A smaller HQ on four levels',
		text: 'Nine places instead of fourteen, with stairs and ladders between levels. The gym is in the Brawl Club; settings are on Esc.',
		tab: 'madness'
	},
	{
		id: 'madness-kaka-klicker-screen',
		date: '2026-12-02',
		kind: 'update',
		title: 'Kaka Klicker: a burger on the big screen',
		text: 'The clicker is now called Kaka Klicker, and the screen under the chopper shows a glowing, floating burger with your count under it.',
		tab: 'madness'
	},
	{
		id: 'madness-super-snapa-smash',
		date: '2026-12-02',
		kind: 'update',
		title: 'Knockout is now Super Snapa Smash',
		text: 'The four-way platform fight in the Brawl Club has its real name: Super Snapa Smash. Same game, same saves.',
		tab: 'madness'
	},
	{
		id: 'madness-fresh-up',
		date: '2026-12-02',
		kind: 'update',
		title: 'Madness: a big painted fresh-up',
		text: 'Chapter cards and a picture for every level, painted guns and cosmetics that sit right, prettier minigames and menus, no footstep sound.',
		tab: 'madness'
	},
	{
		id: 'madness-choose-operator',
		date: '2026-12-02',
		kind: 'new',
		title: 'Madness: choose your operator',
		text: 'Desktop game: after PLAY you pick who to play as, in one of three painted scenes: the police lineup, the cargo plane or the burning barrel.',
		tab: 'madness'
	},
	{
		id: 'madness-knockout',
		date: '2026-12-02',
		kind: 'new',
		title: 'Super Snapa Smash: 4-way platform fight',
		text: 'New in the Brawl Club: four on a floating helipad. Hits add percent, high percent = you fly. Knock them off!',
		tab: 'madness'
	},
	{
		id: 'madness-burger-clicker',
		date: '2026-12-02',
		kind: 'new',
		title: 'Madness: Kaka Klicker on the Helipad',
		text: 'Tap the burger under the chopper and buy kitchens that grill while you are away. The big screen under the new platform shows your count.',
		tab: 'madness'
	},
	{
		id: 'madness-bar-card-full-glow',
		date: '2026-12-02',
		kind: 'update',
		title: 'Madness: only FULL glows on the card',
		text: 'On the MADNESS BAR FULL card, MADNESS BAR is now chrome and only the word FULL glows orange.',
		tab: 'madness'
	},
	{
		id: 'madness-bar-card-painted',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: a faster, painted bar-full card',
		text: 'The MADNESS BAR FULL card is repainted in chrome and fire, takes 1.5 s instead of 2, and plays a short jingle.',
		tab: 'madness'
	},
	{
		id: 'madness-zoom-out-2',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: even wider view',
		text: 'The camera in the Abscars Madness levels is pulled back further, so you see much more around you. The HQ looks the same.',
		tab: 'madness'
	},
	{
		id: 'madness-pause-guide',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: how to play in the pause',
		text: 'Pause in any minigame or level and you see how that game is played, with your own keys, plus the settings that belong to it.',
		tab: 'madness'
	},
	{
		id: 'madness-title-logo',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: a new chrome-and-fire logo',
		text: 'The title menu has a new logo: chrome ABSCARS with a red eye over burning MADNESS. The menu music is also half as loud.',
		tab: 'madness'
	},
	{
		id: 'madness-speedrun-gear',
		date: '2026-12-01',
		kind: 'new',
		title: 'Madness: gear in 4 new speedruns',
		text: 'Grappling hook, ziplines, spring shoes, dash crystals, Holk turbo and a freeze watch, in four new speedrun levels.',
		tab: 'madness'
	},
	{
		id: 'madness-car-run-night',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: night car run with rivals',
		text: 'Night highway, more traffic, a handbrake for drifts, squad rivals to pass close for extra cash, and slow motion on a real squeeze.',
		tab: 'madness'
	},
	{
		id: 'madness-drift-gas-pedal',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: drift gas pedal + more power',
		text: 'W/▲ is the gas, Space the handbrake. More power so gas in a turn kicks the tail out, a wider view, and a painted car on the Madness card.',
		tab: 'madness'
	},
	{
		id: 'madness-roof-city-painted',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: the city from the roof',
		text: 'The view from the HQ roof is a painted war-torn city now, moon and fires and all. The desktop and phone wallpapers get it too.',
		tab: 'madness'
	},
	{
		id: 'madness-touge-drift',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: touge drift down a mountain',
		text: 'Hairpins, JDM cars, handbrake, nitro, a rival to tandem behind, clip zones, wall taps and checkpoints that add time.',
		tab: 'madness'
	},
	{
		id: 'madness-car-run-traffic',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: the car run is a traffic weave',
		text: 'Five lanes of highway traffic to zigzag through, cars that blink and change lanes, NEAR MISS combos for cash, and the menu music on.',
		tab: 'madness'
	},
	{
		id: 'madness-speedrun-levels',
		date: '2026-12-01',
		kind: 'new',
		title: 'Madness: 10 speedrun levels',
		text: 'Ten short courses under Speedrun in the War room. Same moves for everyone, no specials: race the squad for gold medals and records.',
		tab: 'madness'
	},
	{
		id: 'madness-zoom-out',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: wider view',
		text: 'The camera in Abscars Madness is pulled back a little, so you see more of the level around you.',
		tab: 'madness'
	},
	{
		id: 'madness-dash-snappy',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: snappier dash',
		text: 'The dash is quicker, its afterimages are sharp instead of a blur, and you can dash again after just 0.3 seconds.',
		tab: 'madness'
	},
	{
		id: 'madness-less-floaty',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: less moon gravity',
		text: 'Jumps and falls are snappier now: a bit more gravity, but you still reach just as high as before.',
		tab: 'madness'
	},
	{
		id: 'madness-esc-menu',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: Esc opens a small menu',
		text: 'In HQ, Esc now opens a small menu (resume, settings, save, full screen, main menu) instead of closing the game. Full screen stays on.',
		tab: 'madness'
	},
	{
		id: 'madness-title-music-hq',
		date: '2026-12-01',
		kind: 'fix',
		title: 'Madness: the menu music really plays',
		text: 'The hardtekk track no longer cuts out when you press PLAY: it keeps going in the HQ and goes quiet when you deploy into a level.',
		tab: 'madness'
	},
	{
		id: 'madness-title-drive',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: the menu takes a night drive',
		text: 'Desktop game title: Abscar cruises his slammed V70 down the motorway to a hardtekk track, the car bouncing on every kick. M = music.',
		tab: 'madness'
	},
	{
		id: 'madness-sim-holograms',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: real holograms in the Sim room',
		text: 'No more stick figures in the Simulation room: the cat cuddler and the pod cats are painted holograms now that glow and flicker.',
		tab: 'madness'
	},
	{
		id: 'madness-hq-painted',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: the whole HQ is painted',
		text: 'Every room in the headquarters is now a painted picture in the Brawl Club style: same rooms, same things, all redrawn. The chopper too.',
		tab: 'madness'
	},
	{
		id: 'madness-boot-camp',
		date: '2026-12-01',
		kind: 'new',
		title: 'Madness: Boot Camp tutorial',
		text: 'New to Madness? Boot Camp (War room) teaches every move step by step: jump, slide, dash, shoot, grab, throw… and you can’t die there.',
		tab: 'madness'
	},
	{
		id: 'madness-slot-free-spins',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness Slot: 10 free spins',
		text: 'A full Madness bar can spin a wheel that picks one of the BurgiCasino slots. You get 10 free spins on it, and wins are paid as cash.',
		tab: 'madness'
	},
	{
		id: 'madness-painted-squad-enemies',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: the whole cast repainted',
		text: 'All seven squad mates and all six enemy types are now painted figures in the war-film style. They still walk, aim and ragdoll.',
		tab: 'madness'
	},
	{
		id: 'madness-cars-painted',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: every car is painted now',
		text: 'All 11 cars at Burgi Motors and in your garage are painted pictures now, with their own wheels. Paint, rims, wings and kits still work.',
		tab: 'madness'
	},
	{
		id: 'madness-recorded-sounds',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: real recorded sounds',
		text: 'The beeps are gone: 93 recorded sounds for the drift car, the specials, the Slot, Run Home, the Cave, the gym and the HQ rooms.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-club',
		date: '2026-12-01',
		kind: 'new',
		title: 'Madness: the Brawl Club + story mode',
		text: 'A boxing ring at the end of the HQ basement. Fight 5 tougher and tougher rivals for the Madness Belt. Fight practice lives here now.',
		tab: 'madness'
	},
	{
		id: 'madness-enemy-guns-painted',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: enemies get real guns',
		text: 'Enemies and squad mates now hold painted guns (pistol, SMG, rifle, shotgun, LMG, DMR, sniper, rocket) instead of grey boxes.',
		tab: 'madness'
	},
	{
		id: 'madness-comms-gear',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: settings room gets a gear',
		text: 'The HQ map now shows a gear for the Comms room (where the settings are) instead of the satellite dish.',
		tab: 'madness'
	},
	{
		id: 'madness-hold-e-carry',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: hold E to carry things',
		text: 'Bodies and melee weapons from the floor stay in your hand only while you hold E. Let go and you drop them; your gun comes back.',
		tab: 'madness'
	},
	{
		id: 'madness-shots-from-barrel',
		date: '2026-12-01',
		kind: 'fix',
		title: 'Madness: shots leave the barrel',
		text: 'Bullets now come out of the tip of the gun you see in your hands, for every gun, and the enemies fire from their barrels too.',
		tab: 'madness'
	},
	{
		id: 'madness-spin-depth',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: a 360 with some depth',
		text: 'The Rebirth Demon landing spin no longer looks like a flat card: your back goes into shade, a little hop, and a whirl wraps round you.',
		tab: 'madness'
	},
	{
		id: 'madness-melee-mouse-swing',
		date: '2026-12-01',
		kind: 'update',
		title: 'Madness: swing melee with the mouse',
		text: 'Melee weapons follow the mouse: sweep it fast to hit, faster hits harder. No click needed. Two-handed weapons get both hands on them.',
		tab: 'madness'
	},
	{
		id: 'madness-hold-e-throw',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: hold E, swing, let go',
		text: 'Throwing is all on E now: hold it, swing the mouse and let go. It flies where you point, no timing. A tap puts a body down. Q is gone.',
		tab: 'madness'
	},
	{
		id: 'madness-abscar-parts',
		date: '2026-11-30',
		kind: 'update',
		title: "Madness: Abscar's new body, done right",
		text: "Abscar is now built from his own new parts drawings, so he looks right when he walks, jumps and aims. Barbershop colours work on him too.",
		tab: 'madness'
	},
	{
		id: 'madness-abscar-new-model',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: Abscar gets a new body',
		text: 'Abscar is now a lean, battle-worn chrome robot skeleton in Abscars Madness, with glowing red eyes and core. He still walks, jumps and aims.',
		tab: 'madness'
	},
	{
		id: 'madness-respec-fee',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: respec costs cash',
		text: 'Picking skills is still free, but taking one back or swapping it costs $100 of looted cash (Refund all: $300 max).',
		tab: 'madness'
	},
	{
		id: 'madness-car-run-v70',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: the car run is a V70',
		text: 'The car special now always picks you up in Abscar’s own V70, and you drive it in the road dash too.',
		tab: 'madness'
	},
	{
		id: 'madness-quick-restart',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: quick restart for speedruns',
		text: 'Press Backspace (or the ↻ button up in the corner) to start the level over at once. Works on the result screen too.',
		tab: 'madness'
	},
	{
		id: 'madness-abscar-only',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: you play as Abscar',
		text: 'Abscars Madness now always puts you in Abscar\'s boots. The operator picker is gone; your look is still yours in the Barbershop.',
		tab: 'madness'
	},
	{
		id: 'madness-speedrun',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: speedrun every level',
		text: 'A stopwatch to the hundredth on every level, your best beside it, and a squad speedrun board in the War room. Who holds the most records?',
		tab: 'madness'
	},
	{
		id: 'madness-warfilm-world',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: the whole world redrawn',
		text: 'Levels, the HQ, menus and specials now share the war-film look: low sun, smoke and fire, and the HUD sits in film bars.',
		tab: 'madness'
	},
	{
		id: 'madness-private-garage',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: your own private garage',
		text: 'A small, worn garage next to the Workshop in the HQ with your V70 inside. Climb the ladder up from the gym.',
		tab: 'madness'
	},
	{
		id: 'madness-swing-throw',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: throw with a real swing',
		text: 'Hold Q, swing the mouse back over your head and let go. Time the release. Thrown hard enough, a rifle skewers them.',
		tab: 'madness'
	},
	{
		id: 'madness-radar',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: a radar in the corner',
		text: 'A small radar top left: enemies close by show as red dots that slide toward the middle as you get nearer. Squad mates are green.',
		tab: 'madness'
	},
	{
		id: 'madness-v70-rear',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: the estate’s real tail',
		text: 'Familjeraketen got its real tail and sits low on coilovers: in the car run it scrapes sparks under the rear tyre in hard turns.',
		tab: 'madness'
	},
	{
		id: 'madness-v70-facelift',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: Familjeraketen redrawn',
		text: 'The family estate at the car dealer is now the 2008–2012 model: smoother body, chrome window trim, rear lamps up to the roof.',
		tab: 'madness'
	},
	{
		id: 'madness-war-film-look',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: new war-film look',
		text: 'Everyone is lit by a low sun from the left with cool shadows, Abscar shines in chrome that catches the fire, and film colours and grain.',
		tab: 'madness'
	},
	{
		id: 'madness-car-dealer',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: car dealer + garage',
		text: 'New HQ rooms: buy one of 11 classic cars with looted cash, paint it, fit rims, wings, kits and neon. It drives in the car minigames.',
		tab: 'madness'
	},
	{
		id: 'madness-skill-paths',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: pick your path',
		text: 'New skill tree: Rebirth Demon, Burgi Bulldozer or CDL Sweat, one of two skills per tier, 6 picks + Speedrunner. New moves too.',
		tab: 'madness'
	},
	{
		id: 'madness-boxy-sedan',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: a boxy 80s sedan',
		text: 'The Madness car run now picks you up in a big boxy red 80s sedan, built to your size. Hit the gym and it grows with you.',
		tab: 'madness'
	},
	{
		id: 'madness-hq-pose',
		date: '2026-11-30',
		kind: 'new',
		title: 'Strike a pose in the HQ',
		text: 'Press Y in the HQ (or tap POSE) and Abscar stands up straight with the gun pointing down. Move to snap out of it. Rebind it in Settings.',
		tab: 'madness'
	},
	{
		id: 'madness-desktop-rage-quit',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness desktop: full screen + rage quit',
		text: 'The desktop game goes full screen on your first click, and the title menu has a Rage quit button that closes the game.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-taunt',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness Brawl: a cocky taunt',
		text: 'Press T in a brawl to take a quick drag on a holk (hold = longer). Get hit and it’s a counter; finish it and your next hit does +20 %.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-keys',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness Brawl: your own keys',
		text: 'Settings now have a Madness Brawl tab, also in every pause menu. Attacks sit on H U J K by default and you can change them.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-ground-hit',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: kick them while they are down',
		text: 'In a brawl, a low kick or sweep right after you knock someone over still hits (once per fall) and keeps your combo going.',
		tab: 'madness'
	},
	{
		id: 'madness-secret-family',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: a little family secret',
		text: 'Somewhere in Abscars Madness a secret is hiding. Ask about a cousin, type it in a level and see what Abscar does.',
		tab: 'madness'
	},
	{
		id: 'madness-chopper-stays',
		date: '2026-11-30',
		kind: 'fix',
		title: 'Madness: the cargo chopper stays',
		text: 'The Helipad upgrade no longer repaints the big cargo chopper. It keeps its green look at every level and still gives you more HP.',
		tab: 'madness'
	},
	{
		id: 'madness-sprint-hop-fix',
		date: '2026-11-30',
		kind: 'fix',
		title: 'Madness: sprint hop never skips',
		text: 'Double-tap to sprint now always gives the little hop first, even when you flip left, right, left fast or tap mid-air.',
		tab: 'madness'
	},
	{
		id: 'madness-clean-header',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: cleaner title bar',
		text: 'The small line of text above the ABSCARS MADNESS logo in the game is gone, so the logo stands on its own.',
		tab: 'madness'
	},
	{
		id: 'madness-title-screen',
		date: '2026-11-30',
		kind: 'new',
		title: 'Desktop game: a real title screen',
		text: 'The downloaded Abscars Madness file opens on a title screen: Abscar with a smoking holk in front of a nuke, then PLAY.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-crowd',
		date: '2026-11-30',
		kind: 'update',
		title: 'Brawl: bell, crowd and hit effects',
		text: 'Madness Brawl has a ring bell, a murmuring crowd that oohs, cheers and claps, flashier hits, and a moves list you can pin in the corner.',
		tab: 'madness'
	},
	{
		id: 'madness-smith-chopper',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: a bigger smith and chopper',
		text: 'The gunsmith in the Armory is a huge, beefy old man with a sledgehammer now. The Helipad has a fat cargo chopper with two rotors.',
		tab: 'madness'
	},
	{
		id: 'madness-download',
		date: '2026-11-30',
		kind: 'new',
		title: 'Download Abscars Madness',
		text: 'Squad members can get the game as one file for the computer. Double-click to play, no internet needed. Grab it again for new levels.',
		tab: 'madness'
	},
	{
		id: 'madness-autosave',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: autosave + a Save button',
		text: 'The game saves by itself after every level, simulation, cave run, fight and shop visit. Or press Save, next to Close and in the pause menu.',
		tab: 'madness'
	},
	{
		id: 'madness-run-home-calmer',
		date: '2026-11-30',
		kind: 'fix',
		title: 'Run Home: lower jumps, no washing lines',
		text: 'Jumps are lower, the washing lines are gone and a hit no longer knocks the bag out of your hand. Two dogs now roam their gardens.',
		tab: 'madness'
	},
	{
		id: 'madness-rooftop',
		date: '2026-11-30',
		kind: 'new',
		title: 'Madness: a secret way up',
		text: 'Somewhere in the HQ a stairway leads to the roof. Stand watch over the city at night, then save the view as a wallpaper or print it.',
		tab: 'madness'
	},
	{
		id: 'madness-hq-detail',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness HQ: sharper rooms',
		text: 'Real tools on the Workshop board, a new bench and vault door, detailed guns in the Armory, and a new dumbbell rack and water cooler.',
		tab: 'madness'
	},
	{
		id: 'madness-specials-redraw',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: four specials redrawn',
		text: 'Who Mekkar Fastest?, the Smoke-off, the Breach (and its Loot Rush) and the Drift run got all-new, detailed pictures.',
		tab: 'madness'
	},
	{
		id: 'madness-menus-polish',
		date: '2026-11-30',
		kind: 'update',
		title: 'Madness: every menu redone',
		text: 'All game menus float over the HQ with depth, glow and real switches. Finishing a level with rooms behind gates no longer gets stuck.',
		tab: 'madness'
	},
	{
		id: 'madness-holk-quest',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: a secret side quest',
		text: 'Something small is hidden somewhere in the HQ. Find it and the squad gets a side quest. What could possibly go wrong?',
		tab: 'madness'
	},
	{
		id: 'madness-cat-cuddle-sim',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: cat cuddle simulation',
		text: 'The Simulation room hologram is now a guy covered in cats, loving life. Hearts included. Holo cats in the pods, Purr level: MAX.',
		tab: 'madness'
	},
	{
		id: 'madness-grind-board',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: Eat, Sleep, Grind, Repeat',
		text: 'A new board on the locker room wall in the HQ: Eat. Sleep. Grind. Repeat. With an angle grinder throwing sparks.',
		tab: 'madness'
	},
	{
		id: 'madness-new-art',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: new weapon art + Laser Blade',
		text: 'Fresh art for every melee weapon, the Showdown revolver, the enemy SMG and gadget crates. The katana is now a glowing Laser Blade.',
		tab: 'madness'
	},
	{
		id: 'madness-game-mode',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness runs on its own',
		text: 'While the game is open the rest of the site sleeps, and the game only loads when you start it. Smoother play, a lighter site.',
		tab: 'madness'
	},
	{
		id: 'madness-barbershop',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: the HQ Barbershop',
		text: 'A Barbershop past the Gym: 10 haircuts and new bling to buy with your loot. New players start there to make their operator theirs.',
		tab: 'madness'
	},
	{
		id: 'madness-fight-practice',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: Fight practice + Madness Bar',
		text: 'Sim room: practise Brawl combos on a dummy that never hits back or blocks, and play any Madness-bar minigame on its own with one tap.',
		tab: 'madness'
	},
	{
		id: 'madness-drift-polish',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness drift: camera, sound, tyre marks',
		text: 'The drift camera looks ahead and pulls back at speed. The car has an engine and squealing tyres, and leaves real rubber trails and smoke.',
		tab: 'madness'
	},
	{
		id: 'madness-slot-redraw',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness Slot: a real casino machine',
		text: 'The Madness Slot is redrawn: chasing bulbs, curved reels, a lever that swings, an LED screen, a paytable and a coin shower on a jackpot.',
		tab: 'madness'
	},
	{
		id: 'madness-drive-burger-gone',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: two specials removed',
		text: 'The Drive-Thru Rush and the burger rain are gone from the Madness bar.',
		tab: 'madness'
	},
	{
		id: 'madness-bar-cards',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: a new card for every special',
		text: 'Every special now gets its own full-bar card: a six-shooter in the dust, burgers, smoke, parachutes, slot reels, a chopper. New lines too.',
		tab: 'madness'
	},
	{
		id: 'madness-arcade-specials',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: 5 more crazy specials',
		text: 'A full bar can now also set off a chopper gunner, burger rain, a quick draw, a holk trip or a hack. Each one has its own reward.',
		tab: 'madness'
	},
	{
		id: 'madness-gym',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: the HQ gym',
		text: 'A gym past the Simulation room. Train there often and your operator grows: more HP, harder melee hits. Days in a row give bonus gains.',
		tab: 'madness'
	},
	{
		id: 'madness-run-home-fix',
		date: '2026-11-29',
		kind: 'fix',
		title: 'Run Home: fair traps, better dogs',
		text: 'Washing lines, rakes, toys and dogs only get you where they really are: jump over them and you are safe. The dogs got redrawn too.',
		tab: 'madness'
	},
	{
		id: 'madness-sim-lab',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: the Simulation room lab',
		text: 'Madness Lab plays any Madness special on repeat; Run Home and Zombie Waves get knobs (no clock, god mode…). Save presets, start in one tap.',
		tab: 'madness'
	},
	{
		id: 'madness-customize',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: Customize your character',
		text: 'In the HQ Locker: recolour your operator and put on burger caps, crowns, shades, gold chains, wings or a soda jetpack. Move every piece.',
		tab: 'madness'
	},
	{
		id: 'madness-squad-call',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: call the squad',
		text: 'Press B: a random squad mate drops in and fights on your side for 10 seconds with their own gun. One call per level, again at checkpoints.',
		tab: 'madness'
	},
	{
		id: 'madness-haze',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Holk Haze',
		text: 'Enemies sometimes drop a holk. Grab it: the world goes green and wobbly, enemies slow down and get so confused they shoot each other.',
		tab: 'madness'
	},
	{
		id: 'madness-munchies',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Munchies',
		text: 'Munchies: burgers rain for 15 s, each one makes you bigger, and your gun turns into a giant Holk Cannon firing smoke balls. Then: food coma.',
		tab: 'madness'
	},
	{
		id: 'madness-run-home',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Run Home',
		text: 'New side job in the War room: run home from Becknish’s through the gardens before mum wakes up. Fences, dogs, rakes, flips. Keep the bag.',
		tab: 'madness'
	},
	{
		id: 'madness-specials-4',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: 4 new Madness specials',
		text: 'A full bar can now drop your squad in by parachute, open a Burgi Drive-Thru rush, spin the Madness Slot or start Who Mekkar Fastest?',
		tab: 'madness'
	},
	{
		id: 'madness-smoke-off',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: smoke-off + drift cars',
		text: 'A full Madness bar can drop you on a couch for a smoke-off. The car chase has drift cars now, and the bar rests 45 s after a special.',
		tab: 'madness'
	},
	{
		id: 'madness-rooms',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: rooms behind the gates',
		text: 'The barricades are gone: glowing doorways lead into random rooms. Drop down shafts, climb out, fight back the other way. New every run.',
		tab: 'madness'
	},
	{
		id: 'madness-breach',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: breach + portals',
		text: 'A full Madness bar can blow a door: first person, shoot them all, then Loot Rush or a car chase. Doors sit in walls, portals hide loot.',
		tab: 'madness'
	},
	{
		id: 'madness-drift',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: drift run',
		text: 'A full Madness bar can now take you to a little night drift track: slide with the handbrake, climb the multiplier, hit the goal.',
		tab: 'madness'
	},
	{
		id: 'madness-showdown',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Showdown + slower bar',
		text: 'The Madness bar fills half as fast and ends in a full-screen card. Sometimes a Showdown follows: time stops, one click drops them all.',
		tab: 'madness'
	},
	{
		id: 'madness-cave',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: The Cave',
		text: 'A crack in the Armory floor leads to one huge cave. Find a pickaxe and a headlamp, mine ore, cook at camps, craft gear, take the crystal.',
		tab: 'madness'
	},
	{
		id: 'madness-workshop',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: the Workshop',
		text: 'A new HQ room past the helipad: spend your loot on upgrades, looks, pets, a money printer, a gold vault and a $1M statue. Burger stuff too.',
		tab: 'madness'
	},
	{
		id: 'widgets-button',
		date: '2026-11-29',
		kind: 'update',
		title: 'Widgets got their own button',
		text: 'On a computer, “Widgets” sits next to Compact at the top. Tap it to move, resize and add widgets; tap again (or Done) when you’re finished.'
	},
	{
		id: 'madness-ladder-climb',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: real ladder climbing',
		text: 'In the base your operator now climbs the ladders hand over hand, gun on the back, hands and feet on the rungs.',
		tab: 'madness'
	},
	{
		id: 'compact-gun-pictures',
		date: '2026-11-29',
		kind: 'fix',
		title: 'Gun pictures back in Compact mode',
		text: 'The small gun pictures in the camo list now show in Compact mode too, with the skin you picked in Choose skins.',
		tab: 'grind'
	},
	{
		id: 'madness-double-tap-sprint',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: double-tap to sprint',
		text: 'Tap left or right twice and hold: a hop forward in a puff of dust, then a low, leaning sprint. Jump and dash without losing it.',
		tab: 'madness'
	},
	{
		id: 'madness-lucky-coin',
		date: '2026-11-29',
		kind: 'new',
		title: 'Lucky Coins from Abscars Madness',
		text: 'Clearing a level can drop a Lucky Coin 🍀. Use it in BurgiCasino and your next 10 rounds pay double when you win.',
		tab: 'casino'
	},
	{
		id: 'madness-full-base',
		date: '2026-11-29',
		kind: 'fix',
		title: 'Madness: a bigger headquarters',
		text: 'In full screen on a big monitor the headquarters was a small box in the middle. Now it grows with the screen.',
		tab: 'madness'
	},
	{
		id: 'madness-kill-points',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness: skill points from kills',
		text: 'Every 5 kills gives a skill point now, so the tree takes a while. Everyone’s levels and skills start over. Burgers you earned stay.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-settings',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness Brawl: 4 attacks + settings',
		text: 'Light and heavy punch, light and heavy kick (U I / J K, like the real fighting games), throw breaks, and ⚙: difficulty and round time.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl-guide',
		date: '2026-11-29',
		kind: 'update',
		title: 'Madness Brawl: how to fight',
		text: 'A MOVES button at the top right of every brawl lists every move, combo and special with its keys. It shows before your first fight too.',
		tab: 'madness'
	},
	{
		id: 'kpi-camo-pictures',
		date: '2026-11-29',
		kind: 'update',
		title: 'New camo counter backgrounds',
		text: 'The Gold, Platinum, Harmonic Break and Divergence boxes at the top got new pictures in the Abscar look. Divergence is crystal now.',
		tab: 'grind'
	},
	{
		id: 'header-widgets-15',
		date: '2026-11-29',
		kind: 'new',
		title: '15 widgets for the top of the page',
		text: 'Arranging the top has “+ Add widget”: 4:20 clock, squad radar, burger wallet, lava lamp and more. Drag to any edge, resize any corner.'
	},
	{
		id: 'madness-wind-up-throw',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: wind up your throws',
		text: 'Hold Q (or THROW) to pull the gun or body back behind you, let go to throw. Hold longer for a harder throw.',
		tab: 'madness'
	},
	{
		id: 'madness-melee',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: a katana + 10 melee weapons',
		text: 'Hold click with the Ninja Katana to send bullets back. Plus Ban Hammer, Chainsaw, Bat, Pan, Whip, Pitchfork, Scythe, Gloves, Plunger…',
		tab: 'madness'
	},
	{
		id: 'madness-chapter-3',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Chapter 3',
		text: '12 new levels in a burger factory and at the docks: conveyor belts, rotten planks, hydraulic presses and blinking lasers. Two new bosses.',
		tab: 'madness'
	},
	{
		id: 'madness-strut-swing',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: more swagger',
		text: 'The operators walk with more swing: the upper body sways and the shoulders roll with every step, free arms swing big.',
		tab: 'madness'
	},
	{
		id: 'madness-barricades',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: barricades',
		text: 'No more jump-dashing through the flat levels: scrap barricades block the way. Shoot, blow up or punch them down, or hide behind them.',
		tab: 'madness'
	},
	{
		id: 'madness-brawl',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Madness Brawl',
		text: 'Out of ammo? Throw the gun and walk into an enemy: a one-round fighting game starts. Combos, blocks, throws, juggles and a Holk Rage.',
		tab: 'madness'
	},
	{
		id: 'madness-skill-tree-32',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: earn your moves',
		text: '32 skills (was 12). Double jump, dash and wall jump are unlocked in the tree now, moves chain, secret vents need a Triple Jump.',
		tab: 'madness'
	},
	{
		id: 'madness-sim-room',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: Simulation room',
		text: 'A big holo-deck in the HQ basement, past the comms room. First simulation: Zombie Waves. One life, how many waves can you survive?',
		tab: 'madness'
	},
	{
		id: 'madness-armory-look',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: a tidier Armory',
		text: 'One gun list (tap = your starting gun, no more jumping back), pictures on every attachment, and an old gunsmith hammering a red-hot AK.',
		tab: 'madness'
	},
	{
		id: 'madness-car',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: a full bar = a car chase',
		text: 'A full Madness bar brings a car: drive a road dash seen from behind. Reach the finish without crashing for super speed + fire bullets.',
		tab: 'madness'
	},
	{
		id: 'madness-strut',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: the alpha walk',
		text: 'The squad operators now walk with pondus: chest out, heavy steps, big arm swings. Enemies keep the old walk.',
		tab: 'madness'
	},
	{
		id: 'madness-footsteps',
		date: '2026-11-29',
		kind: 'update',
		title: 'Abscars Madness: deeper footsteps',
		text: 'Footsteps in the game are now a small, deep thump instead of a bright tick.',
		tab: 'madness'
	},
	{
		id: 'header-widgets',
		date: '2026-11-29',
		kind: 'new',
		title: 'Arrange the top of the page',
		text: 'On a computer: theme menu → “Move & resize the top…”. Drag the squad, the TV, the buddy and What’s new where you want them, any size.'
	},
	{
		id: 'madness-bar',
		date: '2026-11-29',
		kind: 'new',
		title: 'Abscars Madness: the Madness bar',
		text: 'Every kill fills the new pink bar (headshots, silent kills and juggernauts fill more). Full = MADNESS FULL. What it unleashes comes next.',
		tab: 'madness'
	},
	{
		id: 'tv-size',
		date: '2026-11-29',
		kind: 'new',
		title: 'Pick your TV size',
		text: 'On a computer, the theme menu now lets you make the old TV Small, Medium, Large or Huge. Each device remembers its own pick.'
	},
	{
		id: 'madness-gadgets',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: 9 crazy gadgets',
		text: 'Glowing crates in every level: Rocket Boots, Tesla Glove, Disco Bomb, Black Hole, Burger Bazooka, a Rubber Chicken and more. T uses them.',
		tab: 'madness'
	},
	{
		id: 'choose-skins',
		date: '2026-11-29',
		kind: 'new',
		title: 'Choose skins for your guns',
		text: 'Tap “Choose skins” under a class name: give each gun’s picture a camo you’ve unlocked or a Counter-Strike skin. The class buttons are gone.',
		tab: 'grind'
	},
	{
		id: 'madness-secret-guns',
		date: '2026-11-29',
		kind: 'new',
		title: 'Madness: 10 guns with secrets',
		text: 'Ten guns in Abscars Madness now do something crazy in your hands. Look for ✦ Secret and find out what by playing. ✦',
		tab: 'madness'
	},
	{
		id: 'madness-gamble',
		date: '2026-11-29',
		kind: 'new',
		title: 'Gamble your Madness burgers',
		text: 'After clearing a level you can gamble its burgers on a card, like Book Of Skedd: colour ×2, suit ×4, wrong card and they’re gone. 🃏',
		tab: 'madness'
	},
	{
		id: 'weapon-checkpoints',
		date: '2026-11-29',
		kind: 'new',
		title: 'Checkpoint dots by every weapon',
		text: 'Small dots by the name show what a gun has done: maxed, Divergence, Prestige Master. All three turn into a green check.',
		tab: 'grind'
	},
	{
		id: 'prestige-done-hide',
		date: '2026-11-28',
		kind: 'update',
		title: 'Prestige boxes go once Cascade is done',
		text: 'A weapon with all three Prestige camos drops its TER / SCA / CAS boxes. With everything done, only the gun and its META button are left.',
		tab: 'grind'
	},
	{
		id: 'card-looks',
		date: '2026-11-28',
		kind: 'new',
		title: 'Pick your weapon-card look',
		text: 'Theme menu (top right) → Weapon cards: Gunmetal, Ghillie moss, Terminator vision or Ammo crate. Abscar theme only.',
		tab: 'grind'
	},
	{
		id: 'madness-hq-look',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness: a better-looking HQ',
		text: 'Every HQ room is redrawn: lamps, a hologram mission table, a night city by the helicopter, a radar. The map now remembers rooms.',
		tab: 'madness'
	},
	{
		id: 'compact-squad',
		date: '2026-11-28',
		kind: 'update',
		title: 'Squad box in Compact mode',
		text: 'Compact mode now keeps a small SQUAD box at the top with every operator and who’s online. Tap it to open the Squad tab.',
		tab: 'squad'
	},
	{
		id: 'madness-burgers',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness levels pay burgers',
		text: 'Clearing an Abscars Madness level pays burgers once: 10k for the easiest up to 250k for the hardest, +25 % each for ☠ and ♥. 🍔',
		tab: 'madness'
	},
	{
		id: 'madness-slide-key',
		date: '2026-11-28',
		kind: 'fix',
		title: 'Madness: slide on its own key',
		text: 'Slide has its own key (R) in Settings, and S while running now slides too, no sprint needed. Standing still, S still crouches.',
		tab: 'madness'
	},
	{
		id: 'casino-map',
		date: '2026-11-28',
		kind: 'update',
		title: 'Casino floor map',
		text: 'The lobby is a top-down map with everyone at their machine, and the squad’s machines now show up beside yours while you spin.',
		tab: 'casino'
	},
	{
		id: 'madness-grab-bodies',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness: grab and throw bodies',
		text: 'Press E by a body to drag it along as a shield, then Q (or click with empty hands) to throw it and bowl enemies over. 🎳',
		tab: 'madness'
	},
	{
		id: 'madness-ragdolls',
		date: '2026-11-28',
		kind: 'update',
		title: 'Abscars Madness: real ragdolls',
		text: 'Enemies now crumple when they die: knees buckle, arms flop, bodies slide off ledges, and blasts and bullets throw them around.',
		tab: 'madness'
	},
	{
		id: 'madness-armory-cash',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness: attachments cost cash',
		text: 'Spend the cash you loot from enemies on attachments in your Armory. Headshots and takedowns pay more. 💵',
		tab: 'madness'
	},
	{
		id: 'madness-hq',
		date: '2026-11-28',
		kind: 'new',
		title: 'Madness: walk your own HQ',
		text: 'No more menu: walk around your headquarters to pick missions, gun and skills. Two secret vents hide bonus levels. Jump twice. 🕵️',
		tab: 'madness'
	},
	{
		id: 'madness-cash',
		date: '2026-11-28',
		kind: 'new',
		title: 'Madness: loot cash',
		text: 'Enemies you kill in Abscars Madness drop cash. Walk over it to grab it: headshots and takedowns pay more. 💵',
		tab: 'madness'
	},
	{
		id: 'madness-dive-stamina',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness: dives, takedowns, stamina',
		text: 'Press Z to dive in slow motion and shoot as you fly, backwards too. Dive into an enemy for a wrestling takedown. Sprinting uses stamina.',
		tab: 'madness'
	},
	{
		id: 'madness-sprint-slide',
		date: '2026-11-28',
		kind: 'update',
		title: 'Madness: sprint, slide and crouch',
		text: 'Hold Shift to sprint, S while sprinting to slide under bullets, hold S to crouch and sneak. Holk Time moved to V.',
		tab: 'madness'
	},
	{
		id: 'madness-armory',
		date: '2026-11-28',
		kind: 'new',
		title: 'Abscars Madness: your own Armory',
		text: 'Finish a level holding a gun and it goes in your Armory. Earn gun parts, bolt on attachments and start levels with it.',
		tab: 'madness'
	},
	{
		id: 'hideouts-lobby',
		date: '2026-11-28',
		kind: 'new',
		title: 'Casino lobby, collab spins + hideouts',
		text: 'See who’s in the casino and what they play, chip in on collab spins, and buy a hideout to hang out, play cards and bet with the squad.',
		tab: 'casino'
	},
	{
		id: 'meili-joins',
		date: '2026-11-28',
		kind: 'new',
		title: 'Meili joins the squad',
		text: 'Meili is the eighth operator in the squad frame, with his own pick in the squad link. Welcome to the grind! 🛡️',
		tab: 'squad'
	},
	{
		id: 'prestige-only',
		date: '2026-11-28',
		kind: 'update',
		title: 'Only Prestige boxes after Divergence',
		text: 'Weapons with G, P and HB done now show just the Prestige boxes once Divergence is unlocked. Gun pictures are plain again.',
		tab: 'grind'
	},
	{
		id: 'city-gone',
		date: '2026-11-28',
		kind: 'update',
		title: 'Burgi City has left town',
		text: 'The town map is gone from the front page. Holk Park is still open… if you can find it. 🌿'
	},
	{
		id: 'case-battles-look',
		date: '2026-11-24',
		kind: 'update',
		title: 'Case Battles got a makeover',
		text: 'New cases with a glass window, a lit stage, CS2-style reel and item cards, and tidier battles and lobbies.',
		tab: 'casino'
	},
	{
		id: 'case-battles',
		date: '2026-11-24',
		kind: 'new',
		title: 'Case Battles in BurgiCasino',
		text: '47 CS2 cases: open them, or open a lobby the squad can join (1v1 up to 2v2). All cases open at once; the best total takes it all.',
		tab: 'casino'
	},
	{
		id: 'madness-speed',
		date: '2026-11-24',
		kind: 'update',
		title: 'Madness: calmer pace + game speed',
		text: 'Abscars Madness runs about a third slower now. Pick Slow, Calm or Fast under Settings; jumps reach just as far.',
		tab: 'madness'
	},
	{
		id: 'title-removed',
		date: '2026-11-24',
		kind: 'update',
		title: 'Even cleaner header',
		text: 'The big MW4 // CAMO GRIND title is gone too, so the squad, the TV and the news sit closer together.',
		tab: 'grind'
	},
	{
		id: 'hud-box-removed',
		date: '2026-11-24',
		kind: 'update',
		title: 'Tidier header',
		text: 'The little red “Status: Grinding” box above the title is gone, so the header is cleaner.',
		tab: 'grind'
	},
	{
		id: 'madness-death-sounds',
		date: '2026-11-24',
		kind: 'update',
		title: 'Madness: oof and wasted',
		text: 'Enemies go “oof” when they drop, and you get the classic “wasted” sting when you die yourself.',
		tab: 'madness'
	},
	{
		id: 'madness-hitmarkers',
		date: '2026-11-24',
		kind: 'update',
		title: 'Hitmarkers in Abscars Madness',
		text: 'An X flashes on your crosshair with a crisp tick every time a shot lands, and turns red on a kill.',
		tab: 'madness'
	},
	{
		id: 'madness-stealth',
		date: '2026-11-24',
		kind: 'update',
		title: 'Madness: slower, sneakier, knives',
		text: 'Calmer pace and a closer camera. Sneak up behind enemies for silent takedowns, or throw knives (F) and pick them back up.',
		tab: 'madness'
	},
	{
		id: 'madness-chapter-2',
		date: '2026-11-24',
		kind: 'new',
		title: 'Abscars Madness: Chapter 2',
		text: '8 new levels: climb a skyscraper, fall into the depths, wall-jump up shafts, ride lifts, outrun rising sludge. Open now.',
		tab: 'madness'
	},
	{
		id: 'casino-stats-reset',
		date: '2026-11-24',
		kind: 'update',
		title: 'Casino leaderboard can start over',
		text: 'Abscar can now put everyone’s casino stats back at 0 for a fresh race. Nobody loses a single burger.',
		tab: 'casino'
	},
	{
		id: 'madness-real-guns',
		date: '2026-11-24',
		kind: 'update',
		title: 'Real gunshots in Abscars Madness',
		text: 'Pistols, SMGs, rifles, shotguns, LMGs and snipers now sound like real recorded guns, each kind its own.',
		tab: 'madness'
	},
	{
		id: 'madness-settings',
		date: '2026-11-24',
		kind: 'update',
		title: 'Abscars Madness settings',
		text: 'Pick your own keys for jump, dash and the rest, plus volume, screen shake and short hops, in the game’s Settings tab.',
		tab: 'madness'
	},
	{
		id: 'abscars-madness',
		date: '2026-11-23',
		kind: 'new',
		title: 'Abscars Madness',
		text: 'Squad Mayhem grew up: 12 levels with puzzles and bosses, a skill tree, double jump + dash, new gun sounds, a big button up top.',
		tab: 'madness'
	},
	{
		id: 'drip-abscar-drop',
		date: '2026-11-23',
		kind: 'new',
		title: 'BurgiDrip: the Abscar drop',
		text: '38 new pieces: cyborg skull chain, Divergence diamond, nuke pendant, chain on fire, Abscar hoodies and kicks.',
		tab: 'shop'
	},
	{
		id: 'whats-new',
		date: '2026-11-23',
		kind: 'new',
		title: 'This billboard',
		text: 'Everything new on the site shows up here first, newest at the top.'
	},
	{
		id: 'squad-mayhem',
		date: '2026-11-23',
		kind: 'new',
		title: 'Squad Mayhem',
		text: 'A new tab: a side-view brawler where you play as your own operator with your camo guns, wave after wave.',
		tab: 'madness'
	},
	{
		id: 'pinball',
		date: '2026-11-23',
		kind: 'new',
		title: "Abscar's Pinball",
		text: 'Game 11 in BurgiArcade: an old-school pinball table with camo lanes, a nuke ramp, multiball and tickets to win.',
		tab: 'arcade'
	},
	{
		id: 'refresh-button',
		date: '2026-11-22',
		kind: 'new',
		title: 'Refresh button',
		text: 'A round arrow at the top of the page reloads it in one tap.'
	},
	{
		id: 'big-tv',
		date: '2026-11-22',
		kind: 'update',
		title: 'Bigger TV on PC',
		text: 'The old TV with the montages and its PlayStation corner grow with big screens.'
	},
	{
		id: 'tabs-merged',
		date: '2026-11-22',
		kind: 'update',
		title: 'Cosmetics & camos in one tab',
		text: 'Cosmetics and Extra camos share a tab with a switch. The Squad tab moved last and glows green.',
		tab: 'cosmetics'
	},
	{
		id: 'steel-matrix',
		date: '2026-11-22',
		kind: 'new',
		title: 'Steel and Matrix themes',
		text: 'Two new looks in the theme menu: clean metal grey, and green Matrix with falling code.'
	},
	{
		id: 'arcade',
		date: '2026-11-22',
		kind: 'new',
		title: 'BurgiArcade',
		text: '10 arcade games to battle the squad for high scores, win tickets and spend them on pets, plushies and mounts.',
		tab: 'arcade'
	},
	{
		id: 'drip',
		date: '2026-11-22',
		kind: 'new',
		title: 'BurgiDrip clothing store',
		text: '109 pieces: hoodies, chains, kicks, hats and fantasy raid armour sets your operator can wear.',
		tab: 'shop'
	},
	{
		id: 'cs2-armory',
		date: '2026-11-22',
		kind: 'new',
		title: 'CS2 skins in Camo Armory',
		text: '57 iconic Counter-Strike skins for the guns that have a CS2 twin. The pricey ones.',
		tab: 'shop'
	},
	{
		id: 'absolute-meta',
		date: '2026-11-22',
		kind: 'new',
		title: 'Absolute meta + Sights',
		text: 'The 3 best guns right now with full classes, a tidier Meta top 5, and which sights kick the least.',
		tab: 'grind'
	},
	{
		id: 'challenge-help',
		date: '2026-11-22',
		kind: 'update',
		title: 'Challenges behind a "?"',
		text: 'Each class box has a small "?" with its camo challenges. Hover G, P or HB to see what to do.',
		tab: 'grind'
	},
	{
		id: 'gallery',
		date: '2026-11-22',
		kind: 'update',
		title: 'Photo gallery',
		text: 'The pictures at the bottom of the page are one gallery now: swipe or use the arrows.'
	},
	{
		id: 'karma-hearts',
		date: '2026-11-22',
		kind: 'fix',
		title: 'Karma gifts are hearts',
		text: "Hearts sent from Abscar's karma bank can now be spent in KarmaShop.",
		tab: 'shop'
	},
	{
		id: 'big-money',
		date: '2026-11-22',
		kind: 'update',
		title: 'Bigger loans, endless donations',
		text: 'BurgiBank lends up to 100M, and you can donate as much as you have.',
		tab: 'casino'
	},
	{
		id: 'camo-armory',
		date: '2026-11-21',
		kind: 'new',
		title: 'Camo Armory',
		text: 'Buy Gold, Platinum, Divergence and Mastery guns for your operator to hold, unlocked class by class like the game.',
		tab: 'shop'
	},
	{
		id: 'aw-joker',
		date: '2026-11-21',
		kind: 'new',
		title: 'AW and TheJoker_BPL join the squad',
		text: 'Two new operators in the squad frame and the squad link.',
		tab: 'squad'
	},
	{
		id: 'autospin-1000',
		date: '2026-11-21',
		kind: 'update',
		title: 'Auto spin up to 1,000',
		text: 'Every slot machine can auto spin 10, 25, 50, 100 or 1,000 times.',
		tab: 'casino'
	},
	{
		id: 'karma-luck',
		date: '2026-11-21',
		kind: 'new',
		title: 'Karma luck',
		text: 'The more burgers you donate, the more luck you get on the slots.',
		tab: 'casino'
	},
	{
		id: 'roulette-anim',
		date: '2026-11-21',
		kind: 'update',
		title: 'New roulette wheel',
		text: 'A real spinning wheel with a bouncing ball, and no table limit on bets.',
		tab: 'casino'
	},
	{
		id: 'battery-saver',
		date: '2026-11-20',
		kind: 'new',
		title: 'Battery saver',
		text: 'A battery button stops all the moving decoration. The page also uses far less power than before.'
	},
	{
		id: 'hide-buttons',
		date: '2026-11-20',
		kind: 'new',
		title: 'Hide anything',
		text: 'Every part of the page has a "Hide" button. "Only camos & metas" in the list keeps just the grind.'
	},
	{
		id: 'four-slots',
		date: '2026-11-20',
		kind: 'new',
		title: 'Four new slot machines',
		text: 'Book Of Skedd, Kushburst, Abscar’s Stash and Skeddwood, each with its own bonus games.',
		tab: 'casino'
	},
	{
		id: 'karmashop',
		date: '2026-11-20',
		kind: 'new',
		title: 'BurgiGives + KarmaShop',
		text: 'Donate burgers to 11 joke causes, earn hearts and spend them in a shop of their own.',
		tab: 'casino'
	}
];

/**
 * Entries newer than the one last seen. Nothing seen yet (a first visit, or an id we no longer have): the
 * newest `first` entries, if they are from the last two weeks.
 */
export function newSince(seen: string | null, now: Date, first = 3, list: readonly WhatsNewEntry[] = WHATS_NEW): Set<string> {
	if (seen !== null) {
		const at = list.findIndex((e) => e.id === seen);
		if (at >= 0) return new Set(list.slice(0, at).map((e) => e.id));
	}
	const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
	return new Set(list.slice(0, first).filter((e) => dayOf(e.date) >= from).map((e) => e.id));
}

/** "2026-11-23" → local midnight that day */
export function dayOf(date: string): Date {
	const [y, m, d] = date.split('-').map(Number);
	return new Date(y, m - 1, d);
}

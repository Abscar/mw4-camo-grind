/**
 * The pause screen's "how to play" (2026-12-01, the user: "när man pausar i något minigame eller vad som helst
 * egentligen, så visar inställningarna för just det minigamet O HUR MAN SPELAR DE"). Whatever is on screen when you
 * pause (a Madness special, a speedrun, the cave, the holo-deck, Run Home or a normal level) gets its own card: what
 * the goal is, the controls with YOUR keys (the page renders `keys` from the settings), what winning gives you, and
 * which key bindings + options belong to it (the page shows only those in the pause screen's settings).
 * Pure: no DOM, no storage (tests in scripts/madness-pause-guide.test.js).
 */
import type { Action } from './controls.ts';

/** what one control row shows as keys: bound actions (the player's own keys) or a fixed mouse / arrow thing */
export type GuideKey = Action | 'mouse' | 'click' | 'holdClick' | 'arrows' | 'gas' | 'space';
export interface GuideStep {
	keys: readonly GuideKey[];
	text: string;
}
/** the options in the pause settings that matter for a guide */
export type GuideOpt = 'speed' | 'shortHop' | 'shake' | 'hints' | 'car' | 'ghost';
export interface Guide {
	/** the card's heading */
	title: string;
	/** one line: what you are trying to do */
	goal: string;
	steps: readonly GuideStep[];
	/** what winning gives you (left out = nothing special) */
	win?: string;
	/** the key bindings shown in the pause settings (in this order) */
	binds: readonly Action[];
	/** what a bound key does in this game, when it isn't its normal job ("Jump" is the handbrake in the drift) */
	names?: Partial<Record<Action, string>>;
	opts: readonly GuideOpt[];
}

export type GuideId =
	| 'level'
	| 'speedrun'
	| 'cave'
	| 'zombies'
	| 'home'
	| 'tutorial'
	| 'car'
	| 'drift'
	| 'showdown'
	| 'breach'
	| 'loot'
	| 'smoke'
	| 'squad'
	| 'munchies'
	| 'slot'
	| 'roll'
	| 'heli'
	| 'duel'
	| 'trip'
	| 'hack'
	| 'sneak'
	| 'climb'
	| 'hq';

const MOVE: readonly Action[] = ['left', 'right', 'jump', 'down', 'slide', 'sprint', 'dive', 'dash', 'pick', 'knife', 'nade', 'gadget', 'holk', 'call', 'slot1', 'slot2', 'slot3'];
const LEVEL_OPTS: readonly GuideOpt[] = ['speed', 'shortHop', 'shake', 'hints'];
const SIDE_STEER: readonly Action[] = ['left', 'right'];

export const GUIDES: Record<GuideId, Guide> = {
	level: {
		title: 'Level',
		goal: 'Fight your way to the EXIT. Kills fill the Madness bar; full bar = a random Madness special.',
		steps: [
			{ keys: ['left', 'right'], text: 'run · double-tap and hold to sprint' },
			{ keys: ['jump'], text: 'jump (hold = higher, again in the air with Double Jump)' },
			{ keys: ['down'], text: 'crouch and sneak · while running: slide · tap in the air with speed: land in a slide · hold high up: ground slam' },
			{ keys: ['mouse', 'click'], text: 'aim and shoot · behind an unaware enemy: silent takedown' },
			{ keys: ['dive'], text: 'dive in slow motion, shooting as you fly' },
			{ keys: ['pick'], text: 'pick up what the mouse points at · tap = hold a melee weapon, hold + let go = throw it · grab a body as a shield' },
			{ keys: ['slot1', 'slot2', 'slot3'], text: 'primary · pistol · knife (guns on your back, you run faster)' },
			{ keys: ['knife'], text: 'throwing knife (silent)' },
			{ keys: ['holk', 'call'], text: 'Holk Time: slow motion · call a squad mate to fight with you for 10 s' }
		],
		win: 'Medals: ★★ clear it · ☠ kill everyone · ♥ no deaths. Burgers the first time.',
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	speedrun: {
		title: 'Speedrun',
		goal: 'Reach the EXIT as fast as you can. Everyone has the same moves, so the board is fair.',
		steps: [
			{ keys: ['left', 'right'], text: 'run · double-tap and hold to sprint' },
			{ keys: ['jump'], text: 'jump · off walls with Wall Jump' },
			{ keys: ['dash'], text: 'dash (once in the air too)' },
			{ keys: ['slide'], text: 'slide under things, jump out of it for a hop · press it (or ▼) just before landing for a faster slide' },
			{ keys: ['dive'], text: 'dive' },
			{ keys: ['slot3'], text: 'knife out, guns on your back: you run a little faster (1 / 2 = guns again)' }
		],
		win: 'Gold, silver or bronze by time. The clock stops while you are down. Backspace restarts at once. The see-through runner is your best run.',
		binds: ['left', 'right', 'jump', 'down', 'slide', 'sprint', 'dive', 'dash', 'slot3'],
		opts: ['ghost', 'speed', 'shortHop', 'shake']
	},
	cave: {
		title: 'The cave',
		goal: 'One huge cave: find the pickaxe and the headlamp, mine ore, craft gear and reach the crystal at the bottom right.',
		steps: [
			{ keys: ['left', 'right', 'jump'], text: 'move and jump' },
			{ keys: ['mouse', 'click'], text: 'aim and shoot' },
			{ keys: ['pick'], text: 'swing the pickaxe · pick a mushroom · rest at a camp' },
			{ keys: [], text: 'H: eat · M: the map' }
		],
		win: 'Your run is kept: leave and come back where you were.',
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	zombies: {
		title: 'Holo-deck',
		goal: 'Survive the zombie waves as long as you can. Nothing in here is real: no cash, no records lost.',
		steps: [
			{ keys: ['left', 'right', 'jump'], text: 'move and jump' },
			{ keys: ['mouse', 'click'], text: 'aim and shoot' },
			{ keys: ['pick'], text: 'pick up a gun from the floor' },
			{ keys: ['holk'], text: 'Holk Time: slow motion' }
		],
		win: 'Your best wave is your record.',
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	home: {
		title: 'Run Home',
		goal: 'From Becknish\'s door to home through the back gardens before mum wakes up. No gun: you carry the bag.',
		steps: [
			{ keys: ['left', 'right'], text: 'run · double-tap and hold to sprint' },
			{ keys: ['jump'], text: 'jump fences, hedges and shed roofs · at full speed it is a flip' },
			{ keys: ['slide'], text: 'slide · press it (or ▼) just before landing for a faster slide' },
			{ keys: [], text: 'dodge the dogs, rakes, Lego and sprinklers: a hit stuns you' }
		],
		win: 'Make it home in time. Flips give style points; your best time is kept.',
		binds: ['left', 'right', 'jump', 'down', 'slide', 'sprint'],
		opts: ['speed', 'shortHop', 'shake']
	},
	climb: {
		title: 'Test room: climbing',
		goal: 'Try the new moves: drainpipes, fences, ladders, ropes and ledges. Then tell Claude how it feels.',
		steps: [
			{ keys: ['gas'], text: 'at a pipe, fence, ladder or rope: grab it (on the ground or mid-jump) · hold to climb up' },
			{ keys: ['down'], text: 'climb down · at the foot you step off · hanging from a ledge: let go' },
			{ keys: ['left', 'right'], text: 'along a fence · round to the other side of a pipe' },
			{ keys: ['jump'], text: 'with ← / → (or Space alone): kick off sideways, your air jump and dash come back' },
			{ keys: [], text: 'jump at a wall and fall just short: you catch the edge and hang · W / ↑ or jump pulls you up · jump away from the wall kicks off it' },
			{ keys: ['dash', 'slide'], text: 'dash, slide and wall jump work as always: hold W / ↑ through a jump to catch a pipe on the way' }
		],
		win: 'Nothing to win here. The EXIT takes you back to the War room.',
		binds: ['left', 'right', 'jump', 'down', 'slide', 'sprint', 'dash'],
		opts: ['speed', 'shortHop', 'shake']
	},
	tutorial: {
		title: 'Clocking In',
		goal: 'The training course: do what the signs say to learn the moves.',
		steps: [
			{ keys: ['left', 'right', 'jump'], text: 'move and jump' },
			{ keys: ['mouse', 'click'], text: 'aim and shoot' }
		],
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	car: {
		title: 'Car run',
		goal: 'Weave through the night traffic all the way to the finish. Touching a traffic car = crash.',
		steps: [
			{ keys: SIDE_STEER, text: 'steer left / right (the car speeds up by itself)' },
			{ keys: ['jump'], text: 'handbrake: slide, let go for drift cash + a kick of speed' },
			{ keys: [], text: 'pass cars close by for NEAR MISS cash, quick ones in a row = combo' },
			{ keys: [], text: 'squeeze past really close = double pay' },
			{ keys: [], text: 'your squad races too: touching one is just a bump (speed + combo lost), passing one close pays extra' },
			{ keys: [], text: 'blinking cars are about to change lanes' }
		],
		win: 'No crash = super speed + fire bullets for a while.',
		binds: ['left', 'right', 'jump'],
		names: { left: 'Steer left', right: 'Steer right', jump: 'Handbrake' },
		opts: ['car', 'shake']
	},
	drift: {
		title: 'Touge drift',
		goal: 'Drift down the mountain pass and bank enough points before the clock runs out.',
		steps: [
			{ keys: SIDE_STEER, text: 'steer' },
			{ keys: ['gas'], text: 'gas (hold) · gas in a turn kicks the tail out' },
			{ keys: ['space', 'pick'], text: 'handbrake: lock the rear and throw it sideways' },
			{ keys: ['down'], text: 'brake' },
			{ keys: ['click', 'sprint'], text: 'nitro (drifting fills it)' },
			{ keys: [], text: 'straighten out to bank the points · a hard hit loses them' },
			{ keys: [], text: 'extras: clip zones on hairpins, wall taps, tandem behind the rival · checkpoints add time' }
		],
		win: 'Enough points = super speed + fire bullets.',
		binds: ['left', 'right', 'down', 'pick', 'sprint'],
		names: { left: 'Steer left', right: 'Steer right', down: 'Brake', pick: 'Handbrake (Space always works too)', sprint: 'Nitro (click works too)' },
		opts: ['car', 'shake']
	},
	showdown: {
		title: 'Showdown',
		goal: 'Time freezes and you lock on to everyone on screen. The longer you wait, the harder each shot hits.',
		steps: [
			{ keys: ['click'], text: 'fire: one shot at every locked target, fast as a fanned hammer' },
			{ keys: [], text: 'after 6 seconds it fires by itself' }
		],
		win: 'Every target you locked on gets a bullet.',
		binds: [],
		opts: ['shake']
	},
	breach: {
		title: 'Breach',
		goal: 'The door blows in, first person: shoot every gunman before they shoot you. Don\'t hit the hostage!',
		steps: [
			{ keys: ['mouse'], text: 'aim' },
			{ keys: ['holdClick'], text: 'fire (full auto, endless ammo) · headshots pay more' },
			{ keys: [], text: 'the first seconds are in slow motion' }
		],
		win: 'Room cleared = cash per kill, then a bonus round (the loot rush or the car run).',
		binds: [],
		opts: ['shake']
	},
	loot: {
		title: 'Loot rush',
		goal: 'The vault\'s loot rains down: catch the cash and gold bars, dodge the alarm bombs.',
		steps: [
			{ keys: SIDE_STEER, text: 'slide the bag left / right' },
			{ keys: [], text: '3 alarm bombs = busted' }
		],
		win: 'Everything you catch is yours.',
		binds: SIDE_STEER,
		names: { left: 'Bag left', right: 'Bag right' },
		opts: ['shake']
	},
	smoke: {
		title: 'Smoke-off',
		goal: 'Three rounds on the couch against Big Haze and Lil Ember: blow bigger clouds than both of them.',
		steps: [
			{ keys: ['holdClick', 'jump'], text: 'hold to breathe in: the lung meter climbs faster and faster' },
			{ keys: [], text: 'let go in the green band for a big cloud · past the top = coughing fit' },
			{ keys: [], text: 'the green band gets smaller every round' }
		],
		win: 'Beat both = super speed + fire bullets + a full Holk bar.',
		binds: ['jump'],
		names: { jump: 'Breathe in (hold, click works too)' },
		opts: []
	},
	squad: {
		title: 'Squad airdrop',
		goal: 'Your squad drops in and fights with you. Keep going: their kills count as yours.',
		steps: [{ keys: ['mouse', 'click'], text: 'keep shooting, they have your back' }],
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	munchies: {
		title: 'Munchies',
		goal: 'Burgers rain from the sky for 15 seconds: eat as many as you can.',
		steps: [
			{ keys: ['left', 'right', 'jump'], text: 'run and jump into the burgers' },
			{ keys: ['mouse', 'click'], text: 'your gun is a big holk cannon now: aim and fire' },
			{ keys: [], text: 'every burger makes you bigger and your hits harder' }
		],
		win: 'Cash for every burger when the food coma hits.',
		binds: ['left', 'right', 'jump', 'sprint'],
		opts: ['shake']
	},
	slot: {
		title: 'Madness slot',
		goal: 'A wheel picks a BurgiCasino machine, then you get 10 free spins on it.',
		steps: [
			{ keys: [], text: 'Space, Enter or SPIN: spin · a spin starts by itself after 5 s' }
		],
		win: 'The burgers you win are paid as cash.',
		binds: [],
		opts: []
	},
	roll: {
		title: 'Who Mekkar Fastest?',
		goal: 'Roll one faster than your couch buddy, in four steps.',
		steps: [
			{ keys: SIDE_STEER, text: '1 grind: press left and right in turn' },
			{ keys: ['left', 'right', 'click'], text: '2 fill the paper: move and hold click over the thin spots, don\'t spill' },
			{ keys: ['arrows'], text: '3 roll: press the arrows shown on screen' },
			{ keys: ['holdClick'], text: '4 seal: hold and let go in the green' }
		],
		win: 'Finish before the buddy = a win.',
		binds: ['left', 'right', 'jump', 'down'],
		names: { left: 'Left arrow', right: 'Right arrow', jump: 'Up arrow', down: 'Down arrow' },
		opts: []
	},
	heli: {
		title: 'Chopper gunner',
		goal: 'You are on the door gun over the battlefield: take out 14 soldiers before time runs out.',
		steps: [
			{ keys: ['mouse'], text: 'aim the crosshair (the arrow keys work too)' },
			{ keys: ['holdClick'], text: 'fire' }
		],
		win: 'Full health + grenades.',
		binds: ['left', 'right', 'jump', 'down'],
		names: { left: 'Crosshair left', right: 'Crosshair right', jump: 'Crosshair up', down: 'Crosshair down' },
		opts: ['shake']
	},
	duel: {
		title: 'Quick draw',
		goal: 'Three quick draws. Wait for DRAW!, then shoot as fast as you can.',
		steps: [
			{ keys: ['click', 'jump'], text: 'shoot · too early = you lose the round' }
		],
		win: 'The nearest enemies drop dead and the rest are stunned.',
		binds: ['jump'],
		names: { jump: 'Shoot (click works too)' },
		opts: []
	},
	trip: {
		title: 'Holk trip',
		goal: 'Fly through the rainbow smoke for 12 seconds without hitting the red clouds.',
		steps: [{ keys: ['click', 'jump'], text: 'flap up (you fall when you let it be)' }],
		win: 'A full Holk bar + the world in slow motion.',
		binds: ['jump'],
		names: { jump: 'Flap (click works too)' },
		opts: []
	},
	hack: {
		title: 'Hack attack',
		goal: 'Type the arrow codes shown before the timer runs out. Three rounds, longer each time.',
		steps: [{ keys: ['arrows'], text: 'press the arrows in the order shown (A W S D work too)' }],
		win: 'The enemies near you fight on your side for a while.',
		binds: ['left', 'right', 'jump', 'down'],
		names: { left: 'Left arrow', right: 'Right arrow', jump: 'Up arrow', down: 'Down arrow' },
		opts: []
	},
	sneak: {
		title: 'Testrum: smyg',
		goal: 'Sneak to the EXIT. A guard who sees you fills the JAG SER DIG meter; full = the alarm: the doors lock and backup comes in.',
		steps: [
			{ keys: ['down'], text: 'crouch: seen from half as far · crouch in a hiding spot (crates, shelves) = nobody can see you' },
			{ keys: ['left', 'right'], text: 'sneak · running steps are loud' },
			{ keys: [], text: 'stay out of the light: a guard’s flashlight sees you even crouched, a searchlight fills the meter by itself' },
			{ keys: ['click'], text: 'behind a guard who hasn’t seen you: silent takedown' },
			{ keys: ['slot3'], text: 'the knife: quiet, and you run a little faster' },
			{ keys: ['knife'], text: 'throwing knife (silent)' }
		],
		win: 'Alarm going? Take out the backup and the doors open again. Nobody seeing you lets the meter drain.',
		binds: MOVE,
		opts: LEVEL_OPTS
	},
	/** the HQ's Esc menu (2026-12-09, with the quick wheel): walking your headquarters */
	hq: {
		title: 'Headquarters',
		goal: 'Walk your HQ: every room has a station. Hold the quick wheel to land in any room you have found at once.',
		steps: [
			{ keys: ['left', 'right'], text: 'walk' },
			{ keys: ['jump'], text: 'jump (again in the air) · climb a ladder' },
			{ keys: ['down'], text: 'drop down · climb down a ladder' },
			{ keys: ['dash'], text: 'dash' },
			{ keys: ['pick'], text: 'use the station you stand at · talk to a squad mate' },
			{ keys: ['wheel'], text: 'hold: the quick wheel · point at a room (mouse or A / D), let go = land there' },
			{ keys: ['emote'], text: 'stand to attention' },
			{ keys: ['click'], text: 'walk there · the map (top right) takes you to a room too' }
		],
		binds: ['left', 'right', 'jump', 'down', 'dash', 'pick', 'wheel', 'emote'],
		names: { jump: 'Jump · climb up', down: 'Drop down · climb down', pick: 'Use a station · talk' },
		opts: []
	}
};

/** what the pause screen needs to know about the game right now (kept small so the tests don't need an engine) */
export interface GuideState {
	special?: { kind: string; room?: unknown; loot?: unknown; run?: unknown } | null;
	munching?: boolean;
	squadIn?: boolean;
	speedrun?: boolean;
	cave?: boolean;
	sim?: boolean;
	home?: boolean;
	tutorial?: boolean;
	/** a stealth level (stealth.ts) */
	stealth?: boolean;
	/** the climbing test room (climbTest.ts) */
	climb?: boolean;
}

/** which card the pause screen shows: the special that's on (a breach shows the room, then its bonus round), else the mode */
export function guideFor(s: GuideState): GuideId {
	const sp = s.special;
	if (sp) {
		if (sp.kind === 'breach') return sp.loot ? 'loot' : sp.run ? 'car' : 'breach';
		if (sp.kind in GUIDES) return sp.kind as GuideId;
	}
	if (s.munching) return 'munchies';
	if (s.home) return 'home';
	if (s.cave) return 'cave';
	if (s.sim) return 'zombies';
	if (s.speedrun) return 'speedrun';
	if (s.tutorial) return 'tutorial';
	if (s.stealth) return 'sneak';
	if (s.climb) return 'climb';
	if (s.squadIn) return 'squad';
	return 'level';
}

/** the words the pause card uses around the guide */
export const GUIDE_TEXT = {
	how: 'How to play',
	goal: 'Goal',
	win: 'Win',
	setTitle: (name: string) => `Settings for ${name}`,
	keysFor: 'Keys for this game',
	noKeys: 'This one is played with the mouse only: nothing to bind.',
	allSettings: 'All settings',
	key: { mouse: 'Mouse', click: 'Click', holdClick: 'Hold click', arrows: '← ↑ → ↓', gas: 'W / ↑', space: 'Space' } as Record<'mouse' | 'click' | 'holdClick' | 'arrows' | 'gas' | 'space', string>,
	tabs: { how: 'How to play', set: 'Settings' }
};

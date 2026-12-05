/**
 * Boot Camp: Abscars Madness' tutorial (2026-12-01, the user: "en tutorial för någon som inte spelat innan … alla
 * olika grejer gubbarna kan göra som crouch, slide, sprint, dash … simulerar dem på något sätt med en bana").
 * One long training level built from the steps below: each step is a stretch of the course with what you need to try
 * the move, and a shut door at its end that opens the moment you've done it (`TutorialRun`, driven by the page from the
 * engine's events and the player's state). The moves come free here (double jump, dash, wall jump, grenades) and you
 * can't die. Doesn't count as a level: no record, no loot kept, no skill points. Pure + tested
 * (scripts/madness-tutorial.test.js). Never change a step id (the page remembers how far you got by it).
 */
import type { Action } from './controls.ts';
import { FLOOR, type Level, type Block, type Spawn } from './levels.ts';
import type { SkillId } from './skills.ts';
import type { Popup } from './engine.ts';

export const TUTORIAL_ID = 'boot-camp';
/** the moves Boot Camp hands you (the skill tree's basics + nothing else) */
export const TUTORIAL_SKILLS: SkillId[] = ['double', 'dash', 'wall', 'dashjump'];
/** grenades in your pocket for the grenade step (normally they come from the Frag skill) */
export const TUTORIAL_NADES = 3;

/** what a step waits for */
export type Check =
	/** walk past x0 + dx (the wall in the way makes you use the move) */
	| { t: 'pass'; dx: number }
	/** one of the engine's events (`n` = at least that many jumps in a row) */
	| { t: 'event'; ev: 'slide' | 'dash' | 'wall' | 'dive' | 'slam' | 'knife' | 'tackle' | 'grab' | 'pickup'; n?: number }
	| { t: 'jump'; n: number }
	/** keep doing it for `s` seconds */
	| { t: 'hold'; what: 'crouch' | 'sprint' | 'holk'; s: number }
	/** dropped down through a thin ledge */
	| { t: 'drop' }
	/** a grenade left your hand */
	| { t: 'nade' }
	/** a body you carried was thrown (not just dropped) */
	| { t: 'throwBody' }
	/** a door the level opens by itself (an area cleared, a switch, a key card) */
	| { t: 'door'; id: string }
	/** a cracked wall blown away */
	| { t: 'gone'; id: string }
	/** the EXIT */
	| { t: 'exit' };

/** a key to show on the card: an action (drawn with the player's own binding) or the mouse */
export type KeyChip = Action | 'mouse' | 'click';

export interface TutStep {
	id: string;
	/** big word on the card */
	title: string;
	/** one or two plain sentences */
	text: string;
	keys: KeyChip[];
	check: Check;
	/** how long this stretch of the course is (default STEP_W) */
	w?: number;
	/** puts this step's things on the course, starting at x0 (the stretch is [x0, x0 + w)) */
	build?: (x0: number, L: Level) => void;
	/** enemies that come back if they're all gone and the step still needs one (takedown, grab) */
	refill?: Spawn[];
	/** the step tops up your Holk meter when it starts */
	holk?: boolean;
}

export const STEP_W = 460;
/** the shut door at the end of a stretch (tutorial gates open only from TutorialRun) */
export const gateId = (id: string) => `tg-${id}`;
const DOOR_W = 22;

const plain = (L: Level, b: Block) => L.blocks.push(b);
const low = (id: string, x: number, h: number, w = 40): Block => ({ id, x, y: FLOOR - h, w, h, kind: 'wall' });

/**
 * The course, in order. Words are short and plain: someone who's never played reads them while running.
 * Mouse = aim; the keys on the card are the player's own (Settings can change them).
 */
export const STEPS: TutStep[] = [
	{ id: 'move', title: 'Move', text: 'Run left and right. Head right to start the course.', keys: ['left', 'right'], check: { t: 'pass', dx: 300 } },
	{
		id: 'jump',
		title: 'Jump',
		text: 'Jump over the wall. Tap it for a short hop, hold it for a full jump.',
		keys: ['jump'],
		check: { t: 'pass', dx: 290 },
		build: (x, L) => plain(L, low('t-jump', x + 220, 86))
	},
	{
		id: 'double',
		title: 'Double jump',
		text: 'Too high for one jump. Jump, then jump again in mid-air.',
		keys: ['jump', 'jump'],
		check: { t: 'pass', dx: 300 },
		build: (x, L) => plain(L, low('t-double', x + 220, 230, 46))
	},
	{
		id: 'crouch',
		title: 'Crouch',
		text: 'Hold to crouch. Crouched you aim steadier and enemies spot you later.',
		keys: ['down'],
		check: { t: 'hold', what: 'crouch', s: 0.6 }
	},
	{
		id: 'sprint',
		title: 'Sprint',
		text: 'Hold while running to sprint (or double-tap a direction). It uses the stamina bar, and your gun is down while you run.',
		keys: ['sprint'],
		check: { t: 'hold', what: 'sprint', s: 0.7 },
		w: 640
	},
	{
		id: 'slide',
		title: 'Slide',
		text: 'Sprint, then press crouch to slide. The slide key works any time.',
		keys: ['sprint', 'down', 'slide'],
		check: { t: 'event', ev: 'slide' },
		w: 560
	},
	{
		id: 'dash',
		title: 'Dash',
		text: 'A quick burst forward. It works in the air too: jump, jump again, then dash to fly far.',
		keys: ['dash'],
		check: { t: 'event', ev: 'dash' },
		w: 560
	},
	{
		id: 'wall',
		title: 'Wall jump',
		text: 'Jump at the wall, and while you touch it press jump again to kick off it. Climb shafts like that.',
		keys: ['jump'],
		check: { t: 'event', ev: 'wall' },
		build: (x, L) => plain(L, low('t-wall', x + 260, 200, 40))
	},
	{
		id: 'drop',
		title: 'Drop down',
		text: 'Jump up on the ledge, then press crouch to drop through it.',
		keys: ['jump', 'down'],
		check: { t: 'drop' },
		build: (x, L) => L.platforms.push({ x: x + 140, y: FLOOR - 120, w: 240 })
	},
	{
		id: 'slam',
		title: 'Ground slam',
		text: 'Jump, then press crouch in mid-air. You smash down and knock enemies around you flat.',
		keys: ['jump', 'down'],
		check: { t: 'event', ev: 'slam' }
	},
	{
		id: 'dive',
		title: 'Dive',
		text: 'Dive forward. Time slows down while you fly, great for dodging bullets.',
		keys: ['dive'],
		check: { t: 'event', ev: 'dive' },
		w: 560
	},
	{
		id: 'shoot',
		title: 'Shoot',
		text: 'Aim with the mouse and click to shoot. Headshots hit twice as hard. Take out both targets.',
		keys: ['mouse', 'click'],
		check: { t: 'door', id: 'td-shoot' },
		w: 700,
		build: (x, L) => {
			L.enemies.push({ kind: 'random', x: x + 430, zone: 'tz-shoot', gun: 'none' }, { kind: 'random', x: x + 560, zone: 'tz-shoot', gun: 'none' });
			L.blocks.push({ id: 'td-shoot', x: x + 700 - DOOR_W - 8, y: 40, w: DOOR_W, h: FLOOR - 40, kind: 'door', lock: { kill: 'tz-shoot' } });
		}
	},
	{
		id: 'knife',
		title: 'Throwing knife',
		text: 'Throw a knife where you aim. Silent, and most enemies drop from one.',
		keys: ['knife'],
		check: { t: 'event', ev: 'knife' }
	},
	{
		id: 'nade',
		title: 'Grenade',
		text: 'Throw a grenade where you aim. It bounces, then booms. You get them from the skill tree later.',
		keys: ['nade'],
		check: { t: 'nade' }
	},
	{
		id: 'takedown',
		title: 'Takedown',
		text: 'Dive into an enemy to tackle him. Silent, and it pays double cash.',
		keys: ['dive'],
		check: { t: 'event', ev: 'tackle' },
		w: 640,
		build: (x, L) => L.enemies.push({ kind: 'random', x: x + 420, zone: 'tz-td', gun: 'none' }),
		refill: [{ kind: 'random', x: 0, zone: 'tz-td', gun: 'none' }]
	},
	{
		id: 'grab',
		title: 'Grab a body',
		text: 'Stand by a body and hold the use key to pick it up.',
		keys: ['pick'],
		check: { t: 'event', ev: 'grab' },
		refill: [{ kind: 'random', x: 0, zone: 'tz-td', gun: 'none' }]
	},
	{
		id: 'throw',
		title: 'Throw it',
		text: 'Keep holding, swing the mouse, and let go to throw. A flying body knocks enemies over.',
		keys: ['pick', 'mouse'],
		check: { t: 'throwBody' },
		refill: [{ kind: 'random', x: 0, zone: 'tz-td', gun: 'none' }]
	},
	{
		id: 'gun',
		title: 'Swap guns',
		text: 'Walk to the gun on the floor and press the use key to swap. Enemies drop theirs too.',
		keys: ['pick'],
		check: { t: 'event', ev: 'pickup' },
		build: (x, L) => L.guns.push({ kind: 'shotgun', x: x + 240 })
	},
	{
		id: 'switch',
		title: 'Switches',
		text: 'Press the use key at the switch, or shoot it. Switches open doors and turn lasers off.',
		keys: ['pick'],
		check: { t: 'door', id: 'td-switch' },
		w: 520,
		build: (x, L) => {
			L.switches.push({ id: 'ts-1', x: x + 200, y: FLOOR - 60, opens: ['td-switch', 'tl-1'] });
			L.lasers.push({ id: 'tl-1', x: x + 360, top: 40 });
			L.blocks.push({ id: 'td-switch', x: x + 520 - DOOR_W - 8, y: 40, w: DOOR_W, h: FLOOR - 40, kind: 'door', lock: { sw: 'ts-1' } });
		}
	},
	{
		id: 'key',
		title: 'Key cards',
		text: 'A key card opens the door of its colour. This one is up on the ledge: go get it.',
		keys: ['jump'],
		check: { t: 'door', id: 'td-key' },
		w: 520,
		build: (x, L) => {
			L.platforms.push({ x: x + 180, y: FLOOR - 150, w: 140 });
			L.keys.push({ colour: 'red', x: x + 250, y: FLOOR - 190 });
			L.blocks.push({ id: 'td-key', x: x + 520 - DOOR_W - 8, y: 40, w: DOOR_W, h: FLOOR - 40, kind: 'door', lock: { key: 'red' } });
		}
	},
	{
		id: 'barrel',
		title: 'Barrels',
		text: 'Red barrels explode. Shoot this one to blow the cracked wall away. Keep your distance!',
		keys: ['mouse', 'click'],
		check: { t: 'gone', id: 'tc-1' },
		w: 520,
		build: (x, L) => {
			// near enough to the middle that you see it from a safe spot; the wall well inside the blast (110 px)
			L.barrels.push({ x: x + 370 });
			L.blocks.push({ id: 'tc-1', x: x + 440, y: 40, w: 34, h: FLOOR - 40, kind: 'cracked' });
		}
	},
	{
		id: 'holk',
		title: 'Holk Time',
		text: 'Turn on Holk Time: everything slows down while the bar lasts. Press again to stop it.',
		keys: ['holk'],
		check: { t: 'hold', what: 'holk', s: 0.5 },
		holk: true
	},
	{
		id: 'exit',
		title: 'Get out',
		text: 'Burgers heal you. Kills fill the Madness bar: full sets off something crazy. Now run to the EXIT!',
		keys: ['right'],
		check: { t: 'exit' },
		w: 520,
		build: (x, L) => L.burgers.push({ x: x + 160 })
	}
];

/** where each step's stretch starts */
export const STEP_X: number[] = [];
const START = 100;
let cx = 40;
for (const s of STEPS) {
	STEP_X.push(cx);
	cx += s.w ?? STEP_W;
}
const COURSE_W = cx;

/** the steps that wait at their own tutorial gate (the others end at a door the level opens by itself, or the EXIT) */
export const hasGate = (s: TutStep) => s.check.t !== 'door' && s.check.t !== 'gone' && s.check.t !== 'exit';

function build(): Level {
	const L: Level = {
		id: TUTORIAL_ID,
		name: 'Boot Camp',
		theme: 'sim',
		w: COURSE_W + 160,
		hint: 'TUTORIAL: every move in the game, one at a time.',
		ground: [[0, COURSE_W + 160]],
		platforms: [],
		blocks: [],
		crates: [],
		barrels: [],
		lasers: [],
		switches: [],
		keys: [],
		guns: [],
		burgers: [],
		enemies: [],
		checkpoints: [],
		start: START,
		exit: COURSE_W - 120
	};
	STEPS.forEach((s, i) => {
		const x0 = STEP_X[i];
		const w = s.w ?? STEP_W;
		s.build?.(x0, L);
		if (hasGate(s)) L.blocks.push({ id: gateId(s.id), x: x0 + w - DOOR_W - 8, y: 40, w: DOOR_W, h: FLOOR - 40, kind: 'door', lock: { sw: gateId(s.id) } });
		// a checkpoint just past each door, so a respawn never sends you back through the whole course
		if (i > 0) L.checkpoints.push(x0 + 30);
	});
	return L;
}
export const TUTORIAL_LEVEL: Level = build();

// ---------- the run ----------
/** the bits of the engine (Mayhem) the tutorial reads and pokes; structural, so the tests can use a stub */
export interface TutGame {
	player: { x: number; y: number; stance: string; sprint: boolean; drop: number; hp: number; maxHp: number };
	blocks: { id: string; kind: string; open: boolean; gone: boolean }[];
	enemies: { hp: number; zone?: string; x: number }[];
	corpses: unknown[];
	carry: unknown;
	holk: number;
	holkOn: boolean;
	grenades: number;
	madness: number;
	complete: boolean;
	popups: Popup[];
	events: { t: string; n?: number; id?: string | null }[];
	respawnEnemy(s: Spawn): unknown;
}

/** each training zone, and the last step that still needs its dummies */
const ZONE_UNTIL: Record<string, string> = { 'tz-shoot': 'shoot', 'tz-td': 'throw' };

/** seconds the ✔ shows before the next step's card comes up */
export const NEXT_T = 1.1;

export class TutorialRun {
	/** the step on the card */
	i = 0;
	/** > 0 while the "done" tick shows, then the next step comes up */
	doneT = 0;
	/** how long the current hold check has been true */
	#held = 0;
	#nades = -1;
	#carried = false;
	finished = false;

	constructor(from = 0) {
		this.i = Math.max(0, Math.min(STEPS.length - 1, from));
	}
	get step(): TutStep {
		return STEPS[this.i];
	}
	get total() {
		return STEPS.length;
	}

	/** call once, right after the game is made: pockets, moves, the gates already passed when resuming */
	setup(g: TutGame) {
		g.grenades = TUTORIAL_NADES;
		for (let j = 0; j < this.i; j++) this.#openFor(g, j, true);
		if (this.i > 0) g.player.x = STEP_X[this.i] + 40;
		this.#begin(g);
	}

	/** every frame after the engine's step (its events are still in g.events) */
	tick(g: TutGame, dt: number): boolean {
		// training: you can't die, the Madness specials stay away, pockets don't run dry
		if (g.player.hp < g.player.maxHp * 0.5) g.player.hp = g.player.maxHp;
		g.madness = 0;
		if (this.finished) return false;
		if (this.doneT > 0) {
			this.doneT -= dt;
			if (this.doneT <= 0) {
				if (this.i < STEPS.length - 1) {
					this.i++;
					this.#begin(g);
				}
			}
			return false;
		}
		const s = this.step;
		this.#refill(g, s);
		if (this.#met(g, s, dt)) {
			this.pass(g);
			return true;
		}
		return false;
	}

	/** the step is done (or skipped): its gate opens, a tick shows, then the next card */
	pass(g: TutGame) {
		if (this.doneT > 0 || this.finished) return;
		this.#openFor(g, this.i, false);
		if (this.step.check.t === 'exit' || this.i === STEPS.length - 1) {
			this.finished = true;
			return;
		}
		g.popups.push({ x: 0, y: 0, text: '✔ ' + this.step.title.toUpperCase(), t: 0, tone: 'madness', screen: true });
		this.doneT = NEXT_T;
	}

	#begin(g: TutGame) {
		// training dummies from steps you're done with don't follow you down the course
		for (let k = g.enemies.length - 1; k >= 0; k--) {
			const last = ZONE_UNTIL[g.enemies[k].zone ?? ''];
			if (last && STEPS.findIndex((x) => x.id === last) < this.i) g.enemies.splice(k, 1);
		}
		this.#held = 0;
		this.#nades = g.grenades;
		this.#carried = !!g.carry;
		if (this.step.holk) g.holk = 100;
		if (this.step.check.t === 'nade' && g.grenades < 1) (g.grenades = TUTORIAL_NADES), (this.#nades = g.grenades);
	}

	#openFor(g: TutGame, j: number, quiet: boolean) {
		const s = STEPS[j];
		const ids = hasGate(s) ? [gateId(s.id)] : s.check.t === 'door' || s.check.t === 'gone' ? [s.check.id] : [];
		for (const b of g.blocks)
			if (ids.includes(b.id)) {
				if (b.kind === 'cracked') b.gone = true;
				else b.open = true;
			}
		if (!quiet && hasGate(s)) g.events.push({ t: 'door' });
	}

	#met(g: TutGame, s: TutStep, dt: number): boolean {
		const c = s.check;
		const p = g.player;
		const evs = g.events;
		switch (c.t) {
			case 'pass':
				return p.x > STEP_X[this.i] + c.dx;
			case 'jump':
				return evs.some((e) => e.t === 'jump' && (e.n ?? 1) >= c.n);
			case 'event':
				return evs.some((e) => e.t === c.ev);
			case 'hold': {
				const on = c.what === 'crouch' ? p.stance === 'crouch' : c.what === 'sprint' ? p.sprint : g.holkOn;
				this.#held = on ? this.#held + dt : 0;
				return this.#held >= c.s;
			}
			case 'drop':
				return p.drop > 0;
			case 'nade': {
				const thrown = g.grenades < this.#nades;
				this.#nades = g.grenades;
				return thrown;
			}
			case 'throwBody': {
				const threw = this.#carried && evs.some((e) => e.t === 'throw');
				this.#carried = !!g.carry;
				return threw;
			}
			case 'door':
				return g.blocks.some((b) => b.id === c.id && b.open);
			case 'gone':
				return g.blocks.some((b) => b.id === c.id && b.gone);
			case 'exit':
				return g.complete;
		}
	}

	/** a step that needs an enemy (or a body) and has none left in its stretch gets a fresh one */
	#refill(g: TutGame, s: TutStep) {
		if (!s.refill) return;
		const zone = s.refill[0].zone;
		const alive = g.enemies.some((e) => e.zone === zone && e.hp > 0);
		const body = g.corpses.length > 0 || !!g.carry;
		const needBody = s.check.t !== 'event' || s.check.ev !== 'tackle';
		if (alive || (needBody && body)) return;
		const ti = STEPS.findIndex((x) => x.id === 'takedown');
		for (const r of s.refill) g.respawnEnemy({ ...r, x: STEP_X[ti] + 420 });
	}
}

/** the page's words for Boot Camp (kept here, not in i18n/mayhem.ts, so sessions editing that file don't collide) */
export const TUT_TEXT = {
	kicker: 'Boot Camp',
	hud: (n: number, total: number) => `Step ${n} / ${total}`,
	step: (n: number, total: number) => `${n} / ${total}`,
	skip: 'Skip',
	done: 'Done',
	mouse: 'Mouse = aim',
	click: 'Left click',
	touchAim: 'Aim pad',
	touchFire: 'FIRE',
	unbound: '(no key)',
	touch: { left: '◀', right: '▶', jump: 'JUMP', down: 'CROUCH', slide: 'SLIDE', sprint: 'SPRINT', dive: 'DIVE', dash: 'DASH', pick: 'USE', knife: 'KNIFE', nade: 'NADE', gadget: 'GADGET', holk: 'HOLK', call: 'SQUAD' } as Partial<Record<Action, string>>,
	card: (n: number) => `New here? ${n} short steps teach you every move: jump, slide, dash, shoot, grab, throw…`,
	cardNew: 'Tutorial',
	cardDone: '✔ Done',
	nudgeTitle: 'New to Madness?',
	nudgeText: 'Boot Camp teaches every move in a few minutes. You can’t die there.',
	overTitle: 'Training complete',
	overText: 'You know every move now. Level 1 is next: fight your way to the EXIT.',
	overMore: 'In the campaign, double jump, dash and wall jump unlock as you clear the first levels. Kills give skill points for the skill tree, loot buys gear in the Armory. Settings let you change every key.',
	toLevel1: 'Play a speedrun',
	again: 'Again'
};

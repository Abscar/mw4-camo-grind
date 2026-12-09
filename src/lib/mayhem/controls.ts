/**
 * Abscars Madness' own settings (2026-11-24, the user: "let me change the game's settings myself, which key I have
 * on jump and all that"): key bindings (two keys per action), volume, screen shake, the level hints and a short hop.
 * Kept per device inside the game's own storage (`mw4-camo-grind:mayhem` → `settings`). Pure, tested in
 * scripts/madness-controls.test.js. Esc always pauses (it also leaves full screen), so it can't be bound.
 */
import type { Input } from './engine.ts';
import { BRAWL_DIFFS, ROUND_TIMES, type BrawlDiff, type RoundTime } from './fight.ts';
import { STYLE_PICKS, type StylePick } from './fightStyles.ts';

export type Action = 'left' | 'right' | 'jump' | 'down' | 'slide' | 'sprint' | 'dive' | 'pick' | 'knife' | 'gadget' | 'dash' | 'nade' | 'holk' | 'call' | 'slot1' | 'slot2' | 'slot3' | 'emote' | 'wheel' | 'pause';
export const ACTIONS: { a: Action; name: string }[] = [
	{ a: 'left', name: 'Run left' },
	{ a: 'right', name: 'Run right' },
	{ a: 'jump', name: 'Jump' },
	{ a: 'down', name: 'Crouch (hold) · drop down · ground slam' },
	{ a: 'slide', name: 'Slide (S while running slides too)' },
	{ a: 'sprint', name: 'Sprint (hold) · or double-tap a direction and hold it' },
	{ a: 'dive', name: 'Dive (slow motion) · into an enemy = takedown' },
	{ a: 'dash', name: 'Dash' },
	{ a: 'pick', name: 'Pick up · grab body · use · hold + swing the mouse, let go = throw' },
	{ a: 'knife', name: 'Throwing knife' },
	{ a: 'nade', name: 'Grenade' },
	{ a: 'gadget', name: 'Gadget (the crazy stuff in the glowing crates)' },
	{ a: 'holk', name: 'Holk Time' },
	{ a: 'call', name: 'Call the squad (a mate fights with you for 10 s)' },
	{ a: 'slot1', name: 'Primary weapon' },
	{ a: 'slot2', name: 'Pistol' },
	{ a: 'slot3', name: 'Knife (guns on your back, you run faster)' },
	{ a: 'emote', name: 'Pose in the HQ (stand straight, gun down)' },
	{ a: 'wheel', name: 'HQ quick wheel (hold, point at a room, let go = land there)' },
	{ a: 'pause', name: 'Pause' }
];
export type Keys = Record<Action, [string, string]>;
export const DEFAULT_KEYS: Keys = {
	left: ['KeyA', 'ArrowLeft'],
	right: ['KeyD', 'ArrowRight'],
	jump: ['Space', 'KeyW'],
	down: ['KeyS', 'ArrowDown'],
	slide: ['KeyR', ''],
	sprint: ['ShiftLeft', 'ShiftRight'],
	dive: ['KeyZ', ''],
	dash: ['KeyC', ''],
	pick: ['KeyE', ''],
	knife: ['KeyF', ''],
	nade: ['KeyG', ''],
	gadget: ['KeyT', ''],
	holk: ['KeyV', 'KeyX'],
	call: ['KeyB', ''],
	/** weapon slots (2026-12-08) */
	slot1: ['Digit1', ''],
	slot2: ['Digit2', ''],
	slot3: ['Digit3', ''],
	/** 2026-11-30, the user: a button in the HQ that makes you stand straight with the gun down (an emote wheel may come later) */
	emote: ['KeyY', ''],
	/** 2026-12-09, Idébank "snabbhjul i HQ": hold for the room wheel (Q was free everywhere) */
	wheel: ['KeyQ', ''],
	pause: ['KeyP', '']
};
/** Holk Time sat on Shift until sprint arrived (2026-11-28) */
const OLD_HOLK = ['ShiftLeft', 'ShiftRight'];

export interface Settings {
	keys: Keys;
	/** 0 … 1 */
	volume: number;
	/** the background music, 0 … 1 (1 = each song's own level; 2026-12-09, the user: "höja och sänka musiken") */
	music: number;
	shake: boolean;
	hints: boolean;
	/** let go of jump early for a short hop (off = every jump is a full jump) */
	shortHop: boolean;
	/** game speed: everything (you, enemies, bullets, timers) runs at this pace; jumps reach just as far */
	speed: Speed;
	/** speedruns: a see-through copy of your best run on the level runs beside you (ghost.ts) */
	ghost: boolean;
	/** Madness Brawl (fight.ts): on / off, difficulty, round clock (0 = none), the key strip at the bottom */
	brawl: BrawlSettings;
}
export interface BrawlSettings {
	on: boolean;
	diff: BrawlDiff;
	secs: RoundTime;
	strip: boolean;
	/** the four attack keys (2026-11-30, the user: "precis som WASD … likadant 2 steg bort, H U J K som attackknappar") */
	atk: BrawlKeys;
	/** your fighting style (fightStyles.ts): 'auto' = your operator's own */
	style: StylePick;
}
/** p light punch · h heavy punch · k light kick · x heavy kick (fight.ts FBtn) */
/** p h k x = the four attacks, t = the taunt (2026-11-30: a quick drag on a holk) */
export type BrawlBtn = 'p' | 'h' | 'k' | 'x' | 't';
export type BrawlKeys = Record<BrawlBtn, string>;
export const BRAWL_BTNS: readonly BrawlBtn[] = ['p', 'h', 'k', 'x', 't'];
/** the WASD shape moved over to the right hand: U on top, H J K below */
export const DEFAULT_ATK: BrawlKeys = { p: 'KeyH', h: 'KeyU', k: 'KeyJ', x: 'KeyK', t: 'KeyT' };
/** keys an attack can't take: Esc and P pause the brawl, the arrows move */
export const ATK_RESERVED = new Set(['Escape', 'KeyP', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
export const DEFAULT_BRAWL: BrawlSettings = { on: true, diff: 'normal', secs: 60, strip: true, atk: DEFAULT_ATK, style: 'auto' };
/** puts `code` on attack `b`; the attack that had it gets `b`'s old key (a swap, never two on one key) */
export function bindAtk(atk: BrawlKeys, b: BrawlBtn, code: string): BrawlKeys {
	if (ATK_RESERVED.has(code) || !CODE.test(code)) return atk;
	const out = { ...atk };
	const other = BRAWL_BTNS.find((o) => o !== b && atk[o] === code);
	if (other) out[other] = atk[b];
	out[b] = code;
	return out;
}
function cleanAtk(v: unknown): BrawlKeys {
	const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
	const out = { ...DEFAULT_ATK };
	const used = new Set<string>();
	// a saved key goes first; a default that clashes with one bound by hand is left empty
	for (const b of BRAWL_BTNS) {
		const k = o[b];
		if (typeof k === 'string' && CODE.test(k) && !ATK_RESERVED.has(k) && !used.has(k)) {
			out[b] = k;
			used.add(k);
		} else out[b] = '';
	}
	for (const b of BRAWL_BTNS) if (!out[b] && !used.has(DEFAULT_ATK[b])) used.add((out[b] = DEFAULT_ATK[b]));
	return out;
}
export function cleanBrawl(v: unknown): BrawlSettings {
	const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof BrawlSettings, unknown>>;
	return {
		on: typeof o.on === 'boolean' ? o.on : DEFAULT_BRAWL.on,
		diff: BRAWL_DIFFS.includes(o.diff as BrawlDiff) ? (o.diff as BrawlDiff) : DEFAULT_BRAWL.diff,
		secs: (ROUND_TIMES as readonly number[]).includes(o.secs as number) ? (o.secs as RoundTime) : DEFAULT_BRAWL.secs,
		strip: typeof o.strip === 'boolean' ? o.strip : DEFAULT_BRAWL.strip,
		atk: cleanAtk(o.atk),
		style: STYLE_PICKS.includes(o.style as StylePick) ? (o.style as StylePick) : DEFAULT_BRAWL.style
	};
}
export type Speed = 'slow' | 'calm' | 'fast';
export const SPEEDS: readonly Speed[] = ['slow', 'calm', 'fast'];
/** 'fast' = the speed before 2026-11-24's second "too fast" (1 ×) */
export const PACE: Record<Speed, number> = { slow: 0.55, calm: 0.7, fast: 1 };
export const DEFAULT_SETTINGS: Settings = { keys: DEFAULT_KEYS, volume: 0.8, music: 1, shake: true, hints: true, shortHop: true, speed: 'calm', ghost: true, brawl: DEFAULT_BRAWL };

const CODE = /^[A-Za-z0-9]{1,24}$/;
/** a saved copy, checked: unknown bits fall back to the defaults, a key used twice keeps its first place */
export function cleanSettings(v: unknown): Settings {
	const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof Settings, unknown>>;
	const raw = { ...(o.keys && typeof o.keys === 'object' ? o.keys : {}) } as Record<string, unknown>;
	// a save from before sprint with Holk Time still on its old Shift keys: Shift becomes sprint, Holk Time moves to V / X
	if (!Array.isArray(raw.sprint) && Array.isArray(raw.holk) && OLD_HOLK.every((k, i) => (raw.holk as unknown[])[i] === k)) delete raw.holk;
	const keys = {} as Keys;
	const used = new Set<string>(['Escape']);
	// the actions the save has go first, so a new action's default key never takes a key someone bound by hand
	const order = [...ACTIONS.filter(({ a }) => Array.isArray(raw[a])), ...ACTIONS.filter(({ a }) => !Array.isArray(raw[a]))];
	for (const { a } of order) {
		const pair = Array.isArray(raw[a]) ? (raw[a] as unknown[]) : DEFAULT_KEYS[a];
		const two = [0, 1].map((i) => {
			const k = typeof pair[i] === 'string' && CODE.test(pair[i] as string) ? (pair[i] as string) : '';
			if (!k || used.has(k)) return '';
			used.add(k);
			return k;
		});
		keys[a] = [two[0], two[1]];
	}
	const vol = typeof o.volume === 'number' && Number.isFinite(o.volume) ? Math.min(1, Math.max(0, o.volume)) : DEFAULT_SETTINGS.volume;
	const music = typeof o.music === 'number' && Number.isFinite(o.music) ? Math.min(1, Math.max(0, o.music)) : DEFAULT_SETTINGS.music;
	const flag = (k: 'shake' | 'hints' | 'shortHop' | 'ghost') => (typeof o[k] === 'boolean' ? (o[k] as boolean) : DEFAULT_SETTINGS[k]);
	const speed = SPEEDS.includes(o.speed as Speed) ? (o.speed as Speed) : DEFAULT_SETTINGS.speed;
	return { keys, volume: vol, music, shake: flag('shake'), hints: flag('hints'), shortHop: flag('shortHop'), speed, ghost: flag('ghost'), brawl: cleanBrawl(o.brawl) };
}

/** put `code` on an action's slot; the key leaves any other place it had */
export function bind(keys: Keys, a: Action, slot: 0 | 1, code: string): Keys {
	const out = {} as Keys;
	for (const { a: b } of ACTIONS) out[b] = keys[b].map((k) => (k === code ? '' : k)) as [string, string];
	if (code === 'Escape' || !CODE.test(code)) return out;
	out[a][slot] = code;
	return out;
}

export function unbind(keys: Keys, a: Action, slot: 0 | 1): Keys {
	const out = { ...keys, [a]: [...keys[a]] as [string, string] };
	out[a][slot] = '';
	return out;
}

/** key code → what it does in the game */
export function keyMap(keys: Keys): Map<string, Action> {
	const m = new Map<string, Action>();
	for (const { a } of ACTIONS) for (const k of keys[a]) if (k) m.set(k, a);
	return m;
}

/** the actions that are Input fields (pause, the HQ pose and the HQ wheel aren't) */
export const inputOf = (a: Action): keyof Input | null => (a === 'pause' || a === 'emote' || a === 'wheel' ? null : a);

const NAMES: Record<string, string> = {
	Space: 'Space',
	ArrowLeft: '←',
	ArrowRight: '→',
	ArrowUp: '↑',
	ArrowDown: '↓',
	ShiftLeft: 'Left Shift',
	ShiftRight: 'Right Shift',
	ControlLeft: 'Left Ctrl',
	ControlRight: 'Right Ctrl',
	AltLeft: 'Left Alt',
	AltRight: 'Right Alt',
	Enter: 'Enter',
	Tab: 'Tab',
	Backspace: 'Backspace',
	CapsLock: 'Caps Lock',
	Backquote: '§ / `',
	Minus: '-',
	Equal: '=',
	BracketLeft: '[',
	BracketRight: ']',
	Semicolon: ';',
	Quote: "'",
	Backslash: '\\',
	Comma: ',',
	Period: '.',
	Slash: '/',
	IntlBackslash: '<'
};
/** how a key code reads on the screen */
export function keyLabel(code: string): string {
	if (!code) return '–';
	if (NAMES[code]) return NAMES[code];
	if (/^Key[A-Z]$/.test(code)) return code.slice(3);
	if (/^Digit\d$/.test(code)) return code.slice(5);
	if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
	return code;
}

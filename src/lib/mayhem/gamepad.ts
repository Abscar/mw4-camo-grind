/**
 * A PlayStation controller in the two fighting games (2026-12-02, the user: "Fightingspel i abscars madness kontroller
 * support?" … "Playstation"): Braddah (MadnessFight) and Super Snapa Smash (MadnessKnockout). The browser's own
 * Gamepad API, polled once a frame; no pairing code, nothing to install. The "standard" layout is the same on a
 * DualShock 4 / DualSense / Xbox pad, only the names on the buttons differ (we show the PlayStation ones).
 *
 * Pure but for `firstPad` / `menuStep` (which touch the browser); tested in scripts/madness-gamepad.test.js.
 */
export type PadBtn = 'cross' | 'circle' | 'square' | 'triangle' | 'l1' | 'r1' | 'l2' | 'r2' | 'share' | 'options' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right';
/** where each button sits in the standard layout's `buttons` list */
const INDEX: Record<PadBtn, number> = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, options: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
export const PAD_BTNS = Object.keys(INDEX) as PadBtn[];
/** what stands on the button (PlayStation) */
export const PAD_LABEL: Record<PadBtn, string> = { cross: '✕', circle: '○', square: '□', triangle: '△', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', share: 'SHARE', options: 'OPTIONS', l3: 'L3', r3: 'R3', up: '▲', down: '▼', left: '◀', right: '▶' };

export interface PadLike {
	buttons: readonly { pressed: boolean; value?: number }[];
	axes: readonly number[];
}
/** how far the left stick has to lean to count as a direction */
export const STICK = 0.5;

/** which buttons are down right now; the left stick counts as the d-pad */
export function readPad(p: PadLike): Record<PadBtn, boolean> {
	const out = {} as Record<PadBtn, boolean>;
	for (const b of PAD_BTNS) {
		const v = p.buttons[INDEX[b]];
		out[b] = !!v && (v.pressed || (v.value ?? 0) > 0.5);
	}
	const x = p.axes[0] ?? 0;
	const y = p.axes[1] ?? 0;
	if (x < -STICK) out.left = true;
	if (x > STICK) out.right = true;
	if (y < -STICK) out.up = true;
	if (y > STICK) out.down = true;
	return out;
}

/** a game's layout: what each pad button holds down in the game (a shoulder button can hold two at once) */
export type PadMap<K extends string> = Partial<Record<PadBtn, readonly K[]>>;

// ---------- which button does what (2026-12-02, the user: "även inställningar för knapptryck") ----------
/** the buttons you can put an action on (the d-pad / stick always move, OPTIONS always pauses) */
export const BINDABLE: readonly PadBtn[] = ['square', 'triangle', 'cross', 'circle', 'l1', 'r1', 'l2', 'r2', 'l3', 'r3', 'share'];
export type FightKey = 'left' | 'right' | 'up' | 'down' | 'p' | 'h' | 'k' | 'x' | 't';
export type KnockKey = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 's' | 'g' | 't' | 'd';
/** Braddah's actions: the four attacks, the two-button moves on one finger, the taunt */
export type FightAct = 'p' | 'h' | 'k' | 'x' | 'ph' | 'kx' | 'hx' | 'pk' | 't';
/** Super Snapa Smash's actions (g2 = a second shield button) */
export type KnockAct = 'a' | 'b' | 's' | 'up' | 'g' | 'g2' | 'd' | 'ga' | 't';
export const FIGHT_ACTS: readonly FightAct[] = ['p', 'h', 'k', 'x', 'ph', 'kx', 'hx', 'pk', 't'];
export const KNOCK_ACTS: readonly KnockAct[] = ['a', 'b', 's', 'up', 'g', 'g2', 'd', 'ga', 't'];
/** what an action holds down in the game */
export const FIGHT_KEYS: Record<FightAct, readonly FightKey[]> = { p: ['p'], h: ['h'], k: ['k'], x: ['x'], ph: ['p', 'h'], kx: ['k', 'x'], hx: ['h', 'x'], pk: ['p', 'k'], t: ['t'] };
export const KNOCK_KEYS: Record<KnockAct, readonly KnockKey[]> = { a: ['a'], b: ['b'], s: ['s'], up: ['up'], g: ['g'], g2: ['g'], d: ['d'], ga: ['g', 'a'], t: ['t'] };
/** an action's button ('' = on no button). STORED in the settings: never rename an action or a button */
export type PadBinds<A extends string> = Record<A, PadBtn | ''>;
/**
 * Braddah: the face buttons are the four attacks in the same diamond as the touch buttons (punches left, kicks
 * right, heavy on top). The shoulders are the two-button moves with one finger: R1 both punches, R2 both kicks,
 * L1 both heavies (= RAGE when it glows), L2 the throw. R3 (press the right stick) taunts.
 */
export const DEFAULT_FIGHT_BINDS: PadBinds<FightAct> = { p: 'square', h: 'triangle', k: 'cross', x: 'circle', ph: 'r1', kx: 'r2', hx: 'l1', pk: 'l2', t: 'r3' };
/** Super Snapa Smash: ✕ jumps (up does too), □ attack, △ smash, ○ special, L1 / R1 shield, L2 dash, R2 grab, R3 taunt */
export const DEFAULT_KNOCK_BINDS: PadBinds<KnockAct> = { a: 'square', b: 'triangle', s: 'circle', up: 'cross', g: 'r1', g2: 'l1', d: 'l2', ga: 'r2', t: 'r3' };
export interface PadSettings {
	fight: PadBinds<FightAct>;
	knock: PadBinds<KnockAct>;
}
export const DEFAULT_PAD: PadSettings = { fight: DEFAULT_FIGHT_BINDS, knock: DEFAULT_KNOCK_BINDS };

/** puts `btn` on `act`; the action that had it gets `act`'s old button (a swap, never two on one button) */
export function bindPad<A extends string>(binds: PadBinds<A>, act: A, btn: PadBtn): PadBinds<A> {
	if (!BINDABLE.includes(btn)) return binds;
	const out = { ...binds };
	const other = (Object.keys(binds) as A[]).find((o) => o !== act && binds[o] === btn);
	if (other) out[other] = binds[act];
	out[act] = btn;
	return out;
}
/** a saved layout, checked: a junk or doubled button falls back to the default (or to nothing if that is taken) */
export function cleanBinds<A extends string>(raw: unknown, def: PadBinds<A>): PadBinds<A> {
	const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const acts = Object.keys(def) as A[];
	const out = {} as PadBinds<A>;
	const used = new Set<string>();
	for (const a of acts) {
		const b = o[a];
		if (typeof b === 'string' && (BINDABLE as readonly string[]).includes(b) && !used.has(b)) {
			out[a] = b as PadBtn;
			used.add(b);
		} else out[a] = '';
	}
	// an action the save left empty on purpose stays empty; one it never had (or had junk on) gets its default
	for (const a of acts) if (!out[a] && o[a] !== '' && def[a] && !used.has(def[a])) used.add((out[a] = def[a]));
	return out;
}
export function cleanPad(raw: unknown): PadSettings {
	const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	return { fight: cleanBinds(o.fight, DEFAULT_FIGHT_BINDS), knock: cleanBinds(o.knock, DEFAULT_KNOCK_BINDS) };
}
/** a layout as the reader wants it: the d-pad / stick move, each bound button holds its action's keys */
export function padMap<A extends string, K extends string>(binds: PadBinds<A>, keys: Record<A, readonly K[]>): PadMap<K | 'left' | 'right' | 'up' | 'down'> {
	const m: PadMap<K | 'left' | 'right' | 'up' | 'down'> = { left: ['left'], right: ['right'], up: ['up'], down: ['down'] };
	for (const a of Object.keys(binds) as A[]) {
		const b: PadBtn | '' = binds[a];
		if (b) m[b] = [...(m[b] ?? []), ...keys[a]];
	}
	return m;
}
/** what to show for an action: its button's label, or a dash */
export const padLabel = (b: PadBtn | '') => (b ? PAD_LABEL[b] : '–');
export const FIGHT_PAD: PadMap<FightKey> = padMap(DEFAULT_FIGHT_BINDS, FIGHT_KEYS);
export const KNOCK_PAD: PadMap<KnockKey> = padMap(DEFAULT_KNOCK_BINDS, KNOCK_KEYS);

export interface PadPoll<K extends string> {
	/** game keys that went down / came up since the last poll */
	changes: [K, boolean][];
	/** pad buttons that went down since the last poll (for pause and the menus) */
	hit: PadBtn[];
}

/** turns a pad's state into "this game key went down / came up", one poll a frame */
export class PadReader<K extends string> {
	private was = new Map<K, boolean>();
	private wasBtn = {} as Partial<Record<PadBtn, boolean>>;
	private keys: K[];
	private map: PadMap<K>;
	private get: () => PadLike | null;
	constructor(map: PadMap<K>, get: () => PadLike | null = firstPad) {
		this.map = map;
		this.get = get;
		this.keys = [...new Set(PAD_BTNS.flatMap((b) => map[b] ?? []))];
	}
	/** a new layout from the settings counts from the next poll */
	setMap(map: PadMap<K>) {
		this.map = map;
		this.keys = [...new Set([...this.keys, ...PAD_BTNS.flatMap((b) => map[b] ?? [])])];
	}
	/** null = no controller */
	poll(): PadPoll<K> | null {
		const pad = this.get();
		if (!pad) return null;
		const now = readPad(pad);
		const hit = PAD_BTNS.filter((b) => now[b] && !this.wasBtn[b]);
		this.wasBtn = now;
		const changes: [K, boolean][] = [];
		for (const k of this.keys) {
			const on = PAD_BTNS.some((b) => now[b] && this.map[b]?.includes(k));
			if (on !== (this.was.get(k) ?? false)) changes.push([k, on]);
			this.was.set(k, on);
		}
		return { changes, hit };
	}
	/** after a pause: these keys count as let go, so one still held (a direction) is felt again on the next poll */
	forget(keys: readonly K[]) {
		for (const k of keys) this.was.set(k, false);
	}
}

/** the first controller the browser knows (it only shows one after a button on it was pressed) */
export function firstPad(): (PadLike & { id?: string }) | null {
	try {
		const all = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
		for (const p of all) if (p && p.connected && p.buttons.length >= 16) return p;
	} catch {
		/* a page without the permission: no controller */
	}
	return null;
}

/** a controller's name as the browser gives it, without the "(STANDARD GAMEPAD Vendor: … Product: …)" tail */
export const padName = (id: string | undefined) => (id ?? '').replace(/\s*\(.*$/, '').trim().slice(0, 48);

/** where a menu's focus goes: one step back (-1) or on (+1), stopping at the ends */
export const menuNext = (at: number, n: number, step: -1 | 1) => (n <= 0 ? -1 : at < 0 ? 0 : Math.min(n - 1, Math.max(0, at + step)));

/**
 * A menu under the thumb: d-pad / stick moves between the menu's buttons (in reading order), ✕ presses the one in
 * focus. The focused one gets `pad-focus` (madness-ui.css) since a controller is no keyboard to the browser.
 */
export function menuStep(root: ParentNode | null | undefined, hit: readonly PadBtn[]) {
	if (!root || !hit.length) return;
	const all = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')].filter((e) => e.offsetParent !== null);
	if (!all.length) return;
	const cur = all.indexOf(document.activeElement as HTMLElement);
	const mark = (i: number) => {
		const el = all[i];
		if (!el) return;
		el.focus();
		el.classList.add('pad-focus');
		el.addEventListener('blur', () => el.classList.remove('pad-focus'), { once: true });
		el.scrollIntoView?.({ block: 'nearest' });
	};
	let at = cur;
	for (const b of hit) {
		if (b === 'left' || b === 'up') mark((at = menuNext(at, all.length, -1)));
		else if (b === 'right' || b === 'down') mark((at = menuNext(at, all.length, 1)));
		else if (b === 'cross' && at >= 0) all[at].click();
	}
}

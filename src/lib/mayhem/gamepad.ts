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

/**
 * Braddah: the face buttons are the four attacks in the same diamond as the touch buttons (punches left, kicks
 * right, heavy on top). The shoulders are the two-button moves with one finger: R1 both punches, R2 both kicks,
 * L1 both heavies (= RAGE when it glows), L2 the throw. R3 (press the right stick) taunts.
 */
export const FIGHT_PAD: PadMap<'left' | 'right' | 'up' | 'down' | 'p' | 'h' | 'k' | 'x' | 't'> = {
	left: ['left'],
	right: ['right'],
	up: ['up'],
	down: ['down'],
	square: ['p'],
	triangle: ['h'],
	cross: ['k'],
	circle: ['x'],
	r1: ['p', 'h'],
	r2: ['k', 'x'],
	l1: ['h', 'x'],
	l2: ['p', 'k'],
	r3: ['t']
};
/** Super Snapa Smash: ✕ jumps (up does too), □ attack, △ smash, ○ special, L1 / R1 shield, L2 dash, R2 grab, R3 taunt */
export const KNOCK_PAD: PadMap<'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 's' | 'g' | 't' | 'd'> = {
	left: ['left'],
	right: ['right'],
	up: ['up'],
	down: ['down'],
	cross: ['up'],
	square: ['a'],
	triangle: ['b'],
	circle: ['s'],
	l1: ['g'],
	r1: ['g'],
	l2: ['d'],
	r2: ['g', 'a'],
	r3: ['t']
};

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
export function firstPad(): PadLike | null {
	try {
		const all = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
		for (const p of all) if (p && p.connected && p.buttons.length >= 16) return p;
	} catch {
		/* a page without the permission: no controller */
	}
	return null;
}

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

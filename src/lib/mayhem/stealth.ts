/**
 * Stealth (2026-12-09, Banplan step 1, "Testrum: smyg"): the sneaking half of the new free-feeling levels.
 *  - One "JAG SER DIG" meter for the whole level. A guard who can see you fills it (the engine's own vision rates:
 *    close = fast, crouching = slower); a guard who is already awake and has you in sight fills it too.
 *  - Full meter = the ALARM: the level's alarm doors slam shut, every guard wakes and backup comes in. The level stays
 *    finishable: the doors open again once the backup is down (or after ALARM.max seconds), and the meter starts over.
 *  - Hiding spots (shelves, crate stacks): crouch inside one and no guard or light can see you (a low one needs you
 *    crouched, a tall one hides you standing too). A guard walking right into you still finds you.
 *  - Light cones: every guard carries a flashlight pointing where they look, and searchlights sweep back and forth.
 *    Standing in a guard's light fills the meter faster (crouching doesn't help in it); a searchlight on you fills the
 *    meter by itself.
 *
 * Engine hooks (small, engine.ts): `Mayhem.stealth` (made when the level has `stealth`), `step` every frame, `watch`
 * from the unaware-guard vision instead of the guard's own wake-up meter. Pure (no browser): the host is anything with
 * the few engine fields below. Tested in scripts/madness-stealth.test.js. Drawn by stealthArt.ts.
 */
import type { Fighter } from './engine.ts';
import type { Spawn } from './levels.ts';

export interface HideSpot {
	/** left edge and width; it stands on y (default the floor) */
	x: number;
	w: number;
	h: number;
	y?: number;
	look: 'shelf' | 'crates';
	/** tall enough to hide you standing up */
	tall?: boolean;
}
export interface Searchlight {
	/** the lamp */
	x: number;
	y: number;
	/** beam length and full width (radians) */
	len: number;
	spread: number;
	/** sweeps between these angles (radians, 0 = right, π/2 = straight down) every `period` seconds */
	from: number;
	to: number;
	period: number;
	phase?: number;
}
export interface StealthDef {
	hides: HideSpot[];
	lights: Searchlight[];
	/** block ids (doors) that stand open until the alarm slams them shut */
	doors: string[];
	/** who comes in on the first alarm (their x is ignored: they come in at the two ends of the room you're in) */
	backup: Spawn[];
}

export const STEALTH = {
	/** the guard's vision rate (engine: 0.8 – 2.4 / s) is scaled by this for the shared meter */
	sight: 0.35,
	/** a guard's flashlight on you: the rate × this, and never less than `torchMin` */
	torchMul: 1.4,
	torchMin: 0.45,
	torchLen: 300,
	torchSpread: 0.5,
	/** a searchlight on you, per second */
	search: 0.75,
	/** an awake guard who sees you, per second (they call it in; only before the first alarm, after it they just fight) */
	awake: 1.2,
	awakeRange: 520,
	/** the meter drains this fast once nobody has seen you for `rest` seconds */
	drain: 0.15,
	rest: 1.2,
	/** a guard this close finds you even in a hiding spot */
	bump: 36
} as const;
export const ALARM = {
	/** the doors open again after this many seconds even if backup is still up */
	max: 40,
	/** a later alarm (no backup this time) keeps the doors shut this long */
	again: 15,
	/** backup comes in one at a time, this far apart */
	every: 1.2
} as const;

/** the bits of the engine stealth needs (the real Mayhem has all of them) */
export interface StealthHost {
	t: number;
	/** the level's width */
	w: number;
	player: Pick<Fighter, 'x' | 'y' | 'hp' | 'stance'>;
	enemies: Pick<Fighter, 'x' | 'y' | 'hp' | 'asleep' | 'facing' | 'scale' | 'spot' | 'zone'>[];
	blocks: { id: string; x: number; w: number; open: boolean; openT: number }[];
	clearLine(x0: number, y0: number, x1: number, y1: number): boolean;
	noise(x: number, y: number, r: number): void;
	respawnEnemy(s: Spawn): unknown;
	popups: {
		push(p: { x: number; y: number; text: string; t: number; tone: 'alert' | 'info' | 'stealth'; screen?: boolean }): unknown;
	};
	events: { push(e: { t: 'sfx'; k: 'loot-larm' }): unknown };
}
type Guard = StealthHost['enemies'][number];

/** where a guard's flashlight starts and which way it points */
export function torchOf(e: Pick<Guard, 'x' | 'y' | 'facing' | 'scale'>) {
	return {
		x: e.x + e.facing * 10 * e.scale,
		y: e.y - 74 * e.scale,
		ang: e.facing > 0 ? 0.12 : Math.PI - 0.12
	};
}
/** a searchlight's angle at time t (eases at the ends of its sweep) */
export function beamAngle(l: Searchlight, t: number) {
	const k = 0.5 - 0.5 * Math.cos(Math.PI * 2 * (t / l.period + (l.phase ?? 0)));
	return l.from + (l.to - l.from) * k;
}
/** is (px, py) inside a cone from (x, y) pointing at `ang`, `len` long and `spread` wide? */
export function inCone(x: number, y: number, ang: number, len: number, spread: number, px: number, py: number) {
	const dx = px - x,
		dy = py - y;
	const d = Math.hypot(dx, dy);
	if (d > len || d < 1) return d < 1;
	let a = Math.atan2(dy, dx) - ang;
	a = Math.atan2(Math.sin(a), Math.cos(a));
	return Math.abs(a) <= spread / 2;
}
/** the hiding spot the player is standing in (x only: they all stand on the floor or the y given) */
export function hideAt(hides: readonly HideSpot[], x: number, y: number): HideSpot | null {
	for (const h of hides) if (x > h.x + 8 && x < h.x + h.w - 8 && Math.abs(y - (h.y ?? 500)) < 12) return h;
	return null;
}

export class StealthRun {
	readonly def: StealthDef;
	/** the shared "JAG SER DIG" meter, 0 – 1 */
	meter = 0;
	/** the alarm going on: seconds since it went off, null = quiet */
	alarm: number | null = null;
	/** how many alarms went off this run */
	alarms = 0;
	/** the player is hidden right now (drawn: the shelf goes see-through, HIDDEN) */
	hidden = false;
	/** something is seeing the player right now (the HUD meter pulses) */
	seen = false;
	#host: StealthHost;
	#rate = 0;
	#quiet = 0;
	#queue: Spawn[] = [];
	#next = 0;
	#backupDone = false;
	#side = 0;
	#hold: number = ALARM.max;

	constructor(host: StealthHost, def: StealthDef) {
		this.#host = host;
		this.def = def;
		// the alarm doors stand open until the alarm
		for (const b of host.blocks)
			if (def.doors.includes(b.id)) {
				b.open = true;
				b.openT = 1;
			}
	}

	/** the player's chest, where eyes and lights look */
	#aim() {
		const p = this.#host.player;
		return { x: p.x, y: p.y - (p.stance === 'stand' ? 70 : 40) };
	}

	/** is the player hidden from this guard? (in a hiding spot and not bumped into) */
	#hiddenFrom(e: Pick<Guard, 'x' | 'y'>) {
		if (!this.hidden) return false;
		const p = this.#host.player;
		return Math.abs(e.x - p.x) > STEALTH.bump || Math.abs(e.y - p.y) > 60;
	}

	/** an unaware guard's look (the engine's vision `rate` this frame, 0 = can't see you): fills the shared meter */
	watch(e: Guard, rate: number, dt: number) {
		const h = this.#host;
		const p = h.player;
		let r = this.#hiddenFrom(e) ? 0 : rate;
		if (!this.#hiddenFrom(e) && p.hp > 0) {
			const tc = torchOf(e);
			const a = this.#aim();
			if (inCone(tc.x, tc.y, tc.ang, STEALTH.torchLen, STEALTH.torchSpread, a.x, a.y) && h.clearLine(tc.x, tc.y, a.x, a.y))
				r = Math.max(r * STEALTH.torchMul, STEALTH.torchMin / STEALTH.sight);
		}
		const add = r * STEALTH.sight;
		this.#rate = Math.max(this.#rate, add);
		// the guard's own ? shows the shared meter while they're the one looking
		e.spot = add > 0 ? Math.max(0.05, this.meter) : Math.max(0, e.spot - 0.35 * dt);
	}

	step(dt: number) {
		const h = this.#host;
		const p = h.player;
		const alive = p.hp > 0;
		const a = this.#aim();
		const spot = alive ? hideAt(this.def.hides, p.x, p.y) : null;
		// (hiding only works while it's quiet: once the alarm is on they're hunting you)
		this.hidden = this.alarm === null && !!spot && (spot.tall || p.stance !== 'stand');
		if (alive && this.alarm === null) {
			// searchlights
			if (!this.hidden)
				for (const l of this.def.lights)
					if (inCone(l.x, l.y, beamAngle(l, h.t), l.len, l.spread, a.x, a.y) && h.clearLine(l.x, l.y, a.x, a.y))
						this.#rate = Math.max(this.#rate, STEALTH.search);
			// guards already awake who have you in sight call it in (after an alarm they already know: they just fight)
			if (this.alarms === 0)
				for (const e of h.enemies) {
					if (e.asleep || e.hp <= 0 || this.#hiddenFrom(e)) continue;
					if (Math.hypot(e.x - p.x, e.y - p.y) < STEALTH.awakeRange && h.clearLine(e.x, e.y - 70 * e.scale, a.x, a.y))
						this.#rate = Math.max(this.#rate, STEALTH.awake);
				}
		}
		this.seen = this.#rate > 0;
		if (this.alarm === null) {
			if (this.#rate > 0) {
				this.meter = Math.min(1, this.meter + this.#rate * dt);
				this.#quiet = 0;
			} else {
				this.#quiet += dt;
				if (this.#quiet > STEALTH.rest) this.meter = Math.max(0, this.meter - STEALTH.drain * dt);
			}
			if (this.meter >= 1 && alive) this.#raise();
		} else this.#ringing(dt);
		this.#rate = 0;
	}

	#raise() {
		const h = this.#host;
		const p = h.player;
		this.alarm = 0;
		this.alarms++;
		this.meter = 1;
		this.#doors(false);
		h.noise(p.x, p.y, 1e6);
		h.events.push({ t: 'sfx', k: 'loot-larm' });
		h.popups.push({
			x: 0,
			y: 0,
			text: 'ALARM!',
			t: 0,
			tone: 'alert',
			screen: true
		});
		if (!this.#backupDone) {
			this.#queue = this.def.backup.map((s) => ({ ...s, zone: 'alarm' }));
			this.#backupDone = true;
			this.#next = 0.6;
			this.#hold = ALARM.max;
		} else this.#hold = ALARM.again;
	}

	#ringing(dt: number) {
		const h = this.#host;
		this.alarm! += dt;
		if (this.#queue.length) {
			this.#next -= dt;
			if (this.#next <= 0) {
				const s = { ...this.#queue.shift()!, x: this.#entry() };
				h.respawnEnemy(s);
				h.noise(s.x, s.y ?? 500, 1e6);
				this.#next = ALARM.every;
			}
			return;
		}
		const backupUp = h.enemies.some((e) => e.zone === 'alarm' && e.hp > 0);
		const over = this.#hold === ALARM.max ? !backupUp || this.alarm! >= ALARM.max : this.alarm! >= this.#hold;
		if (!over) return;
		this.alarm = null;
		this.meter = 0;
		this.#quiet = 0;
		this.#doors(true);
		h.popups.push({
			x: 0,
			y: 0,
			text: 'ALARM OFF · DOORS OPEN',
			t: 0,
			tone: 'info',
			screen: true
		});
	}

	#doors(open: boolean) {
		const h = this.#host;
		const p = h.player;
		for (const b of h.blocks)
			if (this.def.doors.includes(b.id)) {
				// never slam a door on the player standing in the doorway (it stays open this time)
				if (!open && p.x > b.x - 16 && p.x < b.x + b.w + 16) continue;
				b.open = open;
				if (!open) {
					b.openT = 0;
					// a guard in the doorway steps out to the side they were on (a few in a row, never on each other)
					const mid = b.x + b.w / 2;
					let l = 0,
						r = 0;
					for (const e of h.enemies) if (e.hp > 0 && e.x > b.x - 16 && e.x < b.x + b.w + 16) e.x = e.x < mid ? b.x - 18 - 34 * l++ : b.x + b.w + 18 + 34 * r++;
				}
			}
	}

	/** where the next backup comes in: the far ends of the room you're in (between the alarm doors), taking turns */
	#entry() {
		const h = this.#host;
		const p = h.player;
		let lo = Math.max(40, p.x - 520),
			hi = Math.min(h.w - 40, p.x + 520);
		for (const b of h.blocks)
			if (this.def.doors.includes(b.id)) {
				if (b.x + b.w < p.x - 16) lo = Math.max(lo, b.x + b.w + 40);
				else if (b.x > p.x + 16) hi = Math.min(hi, b.x - 40);
			}
		// never right on top of you
		const left = this.#side++ % 2 === 0;
		const x = left ? lo : hi;
		return Math.abs(x - p.x) < 160 ? (left ? hi : lo) : x;
	}

	/** is this one of the alarm doors? (drawn with an ALARM sign while shut) */
	isAlarmDoor(id: string) {
		return this.def.doors.includes(id);
	}

	/** seconds the doors stay shut at most (the HUD's countdown) */
	get doorsLeft() {
		return this.alarm === null ? 0 : Math.max(0, Math.ceil(this.#hold - this.alarm));
	}
}

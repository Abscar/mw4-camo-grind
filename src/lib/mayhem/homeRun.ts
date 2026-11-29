/**
 * Run Home (2026-11-29, the user: "springa hem snabbt som fan efter man har varit hos Becknish och handlat grejer …
 * hoppa staket och grejer … vissa trädgårdar finns det en hund, och vissa … fällor och leksaker … typ ett parkourspel
 * … hoppa och göra lite volter"). A side job, not a campaign level: from Becknish's door on the left, through a row of
 * back gardens, home on the right before mum wakes up. No gun: your hands carry the bag. Fences, hedges and shed
 * roofs to jump; dogs that chase you inside their garden; rakes, Lego, skateboards, sprinklers and washing lines.
 * Getting bitten, raked or clotheslined knocks the bag out of your hand: go back for it, you can't get in without it.
 * A jump at full speed is a flip (style points; a sloppy landing scores nothing). The best time is kept per device.
 * Engine hooks: `Mayhem.home` (step / fit / ready), homeArt.ts draws it. Pure; scripts/madness-homerun.test.js.
 */
import type { Mayhem } from './engine.ts';
import { FLOOR, type Block, type Level } from './levels.ts';

export const HOME_LIMIT = 75;
/** your body for the traps: half its width and its height (like the engine's BODY.half / BODY.top) */
const HALF_W = 11;
const BODY_H = 91;
/** a trap's box as homeArt.ts draws it: [left, right, height] */
export function trapBox(t: Trap): [number, number, number] {
	switch (t.kind) {
		case 'rake':
			return [t.x + 2, t.x + 18, 8]; // the head and its tines (stepping on the handle is fine)
		case 'lego':
			return [t.x - 10, t.x + 11, 6];
		case 'skate':
			return [t.x - 14, t.x + 14, 8];
		case 'line':
			return [t.x - (t.w ?? 120) / 2, t.x + (t.w ?? 120) / 2, t.h ?? 60];
		case 'sprinkler':
			return [t.x - (t.w ?? 60), t.x + (t.w ?? 60), 70];
		case 'gnome':
			return [t.x - 6, t.x + 6, 32];
	}
}
/** a dog's box as homeArt.ts draws it: [left, right, height] */
export function dogBox(d: { x: number; big?: boolean }): [number, number, number] {
	const s = d.big ? 1.45 : 1;
	return [d.x - 22 * s, d.x + 24 * s, 34 * s];
}
const FLIP_T = 0.62;
const FLIP_SPEED = 300;

export type TrapKind = 'rake' | 'lego' | 'skate' | 'sprinkler' | 'line' | 'gnome';
export interface Trap {
	kind: TrapKind;
	x: number;
	/** sprinkler: how far it sprays; line: its height above the ground */
	w?: number;
	h?: number;
}
export interface Dog {
	x0: number;
	x1: number;
	/** its kennel (where it sleeps) */
	home: number;
	big?: boolean;
}
export interface HomeDef {
	limit: number;
	shop: number;
	house: number;
	traps: Trap[];
	dogs: Dog[];
	/** lawns (x0, x1) drawn green; the rest is pavement */
	lawns: [number, number][];
}

// ---------- the level ----------
const fence = (id: string, x: number, h: number): Block => ({ id, x, y: FLOOR - h, w: 14, h, kind: 'wall' });
const hedge = (id: string, x: number, h: number, w = 44): Block => ({ id, x, y: FLOOR - h, w, h, kind: 'wall' });
/** a shed is a wall you can stand on: its roof is the top */
const shed = (id: string, x: number, w: number, h: number): Block => ({ id, x, y: FLOOR - h, w, h, kind: 'wall' });

const def: HomeDef = {
	limit: HOME_LIMIT,
	shop: 110,
	house: 6020,
	lawns: [
		[300, 900],
		[914, 1600],
		[1644, 2300],
		[2620, 3300],
		[3314, 4000],
		[4014, 4700],
		[5314, 5960]
	],
	traps: [
		{ kind: 'skate', x: 470 },
		{ kind: 'gnome', x: 640 },
		{ kind: 'lego', x: 760 },
		{ kind: 'line', x: 1180, w: 120, h: 50 },
		{ kind: 'rake', x: 1740 },
		{ kind: 'gnome', x: 2060 },
		{ kind: 'rake', x: 2160 },
		{ kind: 'sprinkler', x: 2820, w: 70 },
		{ kind: 'sprinkler', x: 3060, w: 70 },
		{ kind: 'lego', x: 3420 },
		{ kind: 'skate', x: 3520 },
		{ kind: 'line', x: 4200, w: 120, h: 50 },
		{ kind: 'line', x: 4460, w: 120, h: 50 },
		{ kind: 'rake', x: 4900 },
		{ kind: 'rake', x: 5130 },
		{ kind: 'lego', x: 5500 },
		{ kind: 'gnome', x: 5620 },
		{ kind: 'sprinkler', x: 5760, w: 60 }
	],
	dogs: [
		{ x0: 914, x1: 1550, home: 1000 },
		{ x0: 2620, x1: 3300, home: 3220 },
		{ x0: 4014, x1: 4700, home: 4620, big: true }
	]
};

export const HOME_LEVEL: Level = {
	id: 'run-home',
	name: 'Run Home',
	theme: 'office',
	w: 6200,
	hint: 'RUN HOME: through the gardens before mum wakes up. Don’t drop the bag. Jump at full speed for a flip.',
	ground: [[0, 6200]],
	platforms: [
		{ x: 1960, y: FLOOR - 70, w: 100 }, // a garden table
		{ x: 3150, y: FLOOR - 66, w: 90 },
		{ x: 5420, y: FLOOR - 70, w: 90 }
	],
	blocks: [
		fence('f1', 290, 70),
		fence('f2', 900, 84),
		hedge('h1', 1550, 108),
		fence('f3', 1630, 76),
		shed('s1', 1840, 110, 112),
		fence('f4', 2300, 92),
		fence('f5', 2606, 80),
		fence('f6', 3300, 88),
		hedge('h2', 3700, 168, 50),
		fence('f7', 4000, 84),
		fence('f8', 4700, 96),
		shed('s2', 4800, 90, 118),
		shed('s3', 4990, 80, 130),
		shed('s4', 5180, 90, 118),
		fence('f9', 5300, 86)
	],
	crates: [],
	barrels: [],
	lasers: [],
	switches: [],
	keys: [],
	guns: [],
	burgers: [],
	enemies: [],
	checkpoints: [2400, 4010, 5310],
	pads: [{ x: 1430 }, { x: 3600 }],
	start: 190,
	exit: def.house,
	home: def
};

// ---------- the run ----------
export type HomeEvent = { t: 'drop'; why: string } | { t: 'bag' } | { t: 'flip'; n: number } | { t: 'late' } | { t: 'dog' };
interface DogState extends Dog {
	x: number;
	vx: number;
	awake: boolean;
	bite: number;
	run: number;
}

export class HomeRun {
	m: Mayhem;
	def: HomeDef;
	bag = true;
	/** the dropped bag (world), when it's not in your hand */
	loose: { x: number; y: number; vx: number; vy: number; onGround: boolean } | null = null;
	dogs: DogState[];
	/** traps that just went off (for the art: a rake flipping up, a sprinkler spraying) */
	sprung = new Map<number, number>();
	flips = 0;
	drops = 0;
	/** the flip going on: its angle 0 … 2π (0 = none) and how many in this jump */
	flipA = 0;
	#flipT = -1;
	#chain = 0;
	#wasGround = true;
	#jumps = 0;
	#skate = 0;
	#trapCool = new Map<number, number>();
	#noBagMsg = 0;
	late = false;
	events: HomeEvent[] = [];

	constructor(m: Mayhem) {
		this.m = m;
		this.def = m.level.home!;
		this.dogs = this.def.dogs.map((d) => ({ ...d, x: d.home, vx: 0, awake: false, bite: 0, run: 0 }));
		// no gadget crates on this job: just you and the bag
		m.pickups = m.pickups.filter((k) => !k.gadget);
		this.fit();
	}

	/** no gun on this job: your hands carry the bag (after a respawn too) */
	fit() {
		this.m.player.held = null;
	}

	/** the house lets you in only with the bag */
	ready() {
		if (this.bag) return true;
		if (this.#noBagMsg <= 0) {
			this.#noBagMsg = 2;
			this.m.popups.push({ x: this.m.player.x, y: this.m.player.y - 110, text: 'YOU FORGOT THE BAG!', t: 0, tone: 'alert' });
		}
		return false;
	}

	get timeLeft() {
		return Math.max(0, this.def.limit - this.m.time);
	}

	/** knock the bag out of your hand */
	#drop(why: string, back: number) {
		const p = this.m.player;
		p.stun = Math.max(p.stun, 0.45);
		p.vx = back * 260;
		p.vy = Math.min(p.vy, -220);
		p.onGround = false;
		this.m.shake = Math.max(this.m.shake, 6);
		this.m.events.push({ t: 'hurt' });
		this.m.popups.push({ x: p.x, y: p.y - 110, text: why, t: 0, tone: 'alert' });
		if (!this.bag) return;
		this.bag = false;
		this.drops++;
		this.loose = { x: p.x, y: p.y - 50, vx: back * 180, vy: -320, onGround: false };
		this.events.push({ t: 'drop', why });
	}

	step(dt: number, inp: { jump: boolean }) {
		const m = this.m;
		const p = m.player;
		this.events = [];
		// nothing to pick up on this job (the melee kit and the gadget crates place things in every level): just the bag
		if (m.pickups.some((k) => k.gun || k.gadget)) m.pickups = m.pickups.filter((k) => !k.gun && !k.gadget);
		if (p.held) p.held = null;
		this.#noBagMsg -= dt;
		for (const [i, t] of this.#trapCool) this.#trapCool.set(i, t - dt);
		for (const [i, t] of this.sprung) if (t - dt <= 0) this.sprung.delete(i);
		else this.sprung.set(i, t - dt);
		// the clock: mum wakes up
		if (!m.complete && !this.late && m.time >= this.def.limit) {
			this.late = true;
			m.over = true;
			p.vx = 0;
			this.events.push({ t: 'late' });
			m.popups.push({ x: 0, y: 0, text: 'MUM WOKE UP!', t: 0, tone: 'wave', screen: true });
			return;
		}
		if (p.hp <= 0 || m.complete) return;
		// the loose bag falls, lands, and comes back when you touch it
		const L = this.loose;
		if (L) {
			if (!L.onGround) {
				L.vy += 1700 * dt;
				L.x += L.vx * dt;
				const py = L.y;
				L.y += L.vy * dt;
				let land = FLOOR;
				for (const pl of m.plats) if (py <= pl.y && L.y >= pl.y && L.x > pl.x && L.x < pl.x + pl.w) land = Math.min(land, pl.y);
				for (const s of m.solids()) if (py <= s.y && L.y >= s.y && L.x > s.x && L.x < s.x + s.w) land = Math.min(land, s.y);
				if (L.y >= land) {
					L.y = land;
					L.onGround = true;
				}
				for (const s of m.solids()) if (L.x > s.x && L.x < s.x + s.w && L.y > s.y + 4) (L.x -= L.vx * dt * 1.5), (L.vx = -L.vx * 0.3);
			}
			if (Math.abs(p.x - L.x) < 26 && L.y > p.y - 100 && L.y < p.y + 16 && p.stun <= 0) {
				this.bag = true;
				this.loose = null;
				this.events.push({ t: 'bag' });
				m.events.push({ t: 'pickup', id: null });
				m.popups.push({ x: p.x, y: p.y - 110, text: 'GOT THE BAG', t: 0, tone: 'cash' });
			}
		}
		// flips: a jump at full speed spins you once; another air jump spins again; land it or it doesn't count
		const ground = p.onGround;
		if (this.#wasGround && !ground && p.vy < -200 && Math.abs(p.vx) >= FLIP_SPEED) {
			this.#flipT = 0;
			this.#chain = 0;
		} else if (!ground && this.#flipT < 0 && this.#chain > 0 && p.jumps > this.#jumps) this.#flipT = 0;
		this.#jumps = p.jumps;
		if (!ground && this.#flipT >= 0) {
			this.#flipT += dt;
			this.flipA = Math.min(1, this.#flipT / FLIP_T) * Math.PI * 2;
			if (this.#flipT >= FLIP_T) {
				this.#chain++;
				this.#flipT = -1;
				this.flipA = 0;
				// air jump left: a press of jump starts the next one (handled above)
			}
		}
		if (ground && !this.#wasGround) {
			if (this.#flipT >= 0) m.popups.push({ x: p.x, y: p.y - 110, text: 'SLOPPY', t: 0, tone: 'info' });
			else if (this.#chain > 0) {
				this.flips += this.#chain;
				const n = this.#chain;
				const pts = n === 1 ? 100 : n === 2 ? 300 : 600;
				m.score += pts;
				m.events.push({ t: 'jump', n: 3 });
				m.popups.push({ x: p.x, y: p.y - 115, text: `${n === 1 ? 'FLIP' : n === 2 ? 'DOUBLE FLIP' : 'TRIPLE FLIP'} +${pts}`, t: 0, tone: 'combo' });
				this.events.push({ t: 'flip', n });
			}
			this.#flipT = -1;
			this.#chain = 0;
			this.flipA = 0;
		}
		this.#wasGround = ground;
		void inp;
		// the skateboard ride
		if (this.#skate > 0) {
			this.#skate -= dt;
			p.vx = p.facing * 560;
		}
		// traps (2026-11-29, the user: "kolla över alla hitboxes … i luften i linje med den så blir man fortfarande
		// stoppad"): every trap is a box the size it's drawn, tested against your body's box; floor traps only count with
		// your feet on the real ground (not on a shed roof or a fence above them, not in the air)
		const hw = HALF_W * p.scale;
		const feet = p.y;
		const head = p.y - BODY_H * p.scale * (p.slideT > 0 ? 0.42 : p.stance === 'crouch' ? 0.64 : p.stance === 'dive' || p.stance === 'prone' ? 0.35 : 1);
		const onFloor = ground && p.y >= FLOOR - 1;
		const overlaps = (x0: number, x1: number) => p.x + hw > x0 && p.x - hw < x1;
		this.def.traps.forEach((t, i) => {
			if ((this.#trapCool.get(i) ?? 0) > 0) return;
			const [x0, x1, height] = trapBox(t);
			if (!overlaps(x0, x1)) return;
			const cool = (sec: number) => this.#trapCool.set(i, sec);
			if (t.kind === 'rake' && onFloor) {
				this.sprung.set(i, 0.6);
				cool(1.5);
				m.events.push({ t: 'punch' });
				this.#drop('RAKE TO THE FACE!', -Math.sign(p.vx || p.facing));
			} else if (t.kind === 'lego' && onFloor) {
				cool(1.2);
				p.stun = Math.max(p.stun, 0.3);
				p.vy = -260;
				p.onGround = false;
				m.events.push({ t: 'hurt' });
				m.popups.push({ x: p.x, y: p.y - 110, text: 'LEGO! OWWW', t: 0, tone: 'alert' });
			} else if (t.kind === 'skate' && onFloor) {
				cool(2);
				this.#skate = 0.9;
				this.sprung.set(i, 0.9);
				m.popups.push({ x: p.x, y: p.y - 110, text: 'WHEEE!', t: 0, tone: 'combo' });
			} else if (t.kind === 'line') {
				// the rope itself: your body has to be across its height (jump over it or slide under it)
				const ly = FLOOR - (t.h ?? 60);
				if (feet > ly + 3 && head < ly - 2) {
					cool(1.2);
					this.sprung.set(i, 0.5);
					this.#drop('CLOTHESLINED!', -Math.sign(p.vx || p.facing));
				}
			} else if (t.kind === 'sprinkler') {
				// it sprays half the time; the water only reaches `height` up, so jumping over it is dry
				if (Math.sin(m.t * 2.2 + t.x) > 0 && feet > FLOOR - height) p.vx -= Math.sign(p.vx || p.facing) * 900 * dt;
			} else if (t.kind === 'gnome' && feet > FLOOR - height && Math.abs(p.vx) > 200) {
				cool(3);
				this.sprung.set(i, 3);
				m.popups.push({ x: t.x, y: FLOOR - 50, text: 'SORRY GNOME', t: 0, tone: 'info' });
			}
		});
		// dogs: asleep until you're in their garden, then they run you down; they can't jump the fences
		for (const d of this.dogs) {
			d.bite -= dt;
			const inGarden = p.x > d.x0 && p.x < d.x1 && p.y > FLOOR - 140;
			if (inGarden && !d.awake) {
				d.awake = true;
				this.events.push({ t: 'dog' });
				m.popups.push({ x: d.x, y: FLOOR - 60, text: 'WOOF!', t: 0, tone: 'alert' });
			}
			if (!inGarden && d.awake && Math.abs(p.x - d.x) > 320) d.awake = false;
			// after a bite it sits there proud of itself for a moment: time to grab the bag and run
			const want = d.bite > 0.4 ? 0 : d.awake ? (p.x > d.x ? 1 : -1) * (d.big ? 340 : 380) : Math.sign(d.home - d.x) * 90 * (Math.abs(d.home - d.x) > 6 ? 1 : 0);
			d.vx += Math.max(-1800 * dt, Math.min(1800 * dt, want - d.vx));
			d.x = Math.max(d.x0 + 20, Math.min(d.x1 - 20, d.x + d.vx * dt));
			if (Math.abs(d.vx) > 20) d.run += Math.abs(d.vx) * dt * 0.06;
			// the dog's box (as drawn): jump higher than its back and it can't reach you
			const [dx0, dx1, dh] = dogBox(d);
			if (d.awake && d.bite <= 0 && overlaps(dx0, dx1) && feet > FLOOR - dh + 4) {
				d.bite = 2.6;
				m.events.push({ t: 'punch' });
				this.#drop(d.big ? 'THE BIG ONE GOT YOU!' : 'BITTEN!', p.x > d.x ? 1 : -1);
			}
		}
	}

	/** what the run pays when you get home ($) */
	cash(time: number) {
		return Math.max(20, Math.round(40 + this.flips * 10 + Math.max(0, this.def.limit - time) * 3 - this.drops * 10));
	}
}

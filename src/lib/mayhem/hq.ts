/**
 * Abscars Madness: the headquarters (2026-11-28, the user: "remove the main menu, you walk around your own
 * headquarters, and picking things on the menu takes you to different places in the HQ", "a bit Metroidvania").
 * The menu is now a small side-view base you walk through: two floors of three rooms, joined by ladders, each room
 * with one station (locker = operator, war room = levels, helipad = deploy, armory = starting gun, lab = skill tree,
 * comms = settings). Pure: no DOM; MadnessHQ.svelte runs it, hqRender.ts draws it, scripts/madness-hq.test.js tests it.
 */

/** the HQ is 3 rooms wide and 2 floors tall; the camera shows one floor (VIEW_H tall) */
export const HQ_W = 1440;
/**
 * The basement goes on past the comms room into the big Simulation room (2026-11-29, the user: "lägg till simulation
 * room … se till att det är ett stort simulationsrum"): two rooms wide. FLOOR_W = how far each floor reaches.
 */
export const SIM_W = 960;
/**
 * The top floor goes on past the helipad into the Workshop (2026-11-29, the user: "ett rum … edit headquarters, där du
 * kommer kunna köpa upgrades"): as wide as the Simulation room under it, the workbench on the left, the vault on the right.
 */
export const FLOOR_W = [HQ_W + SIM_W + 480, HQ_W + SIM_W + 960 + 960 + 480] as const;
/**
 * Your own private garage (2026-11-30, the user: "höger om workshopen … ett litet slitigt garage … vägg i vägg med
 * workshopen", later upgradable): one room past the Workshop's vault. The vault has no back door, so a solid wall stands
 * between them and a ladder comes up through the floor from the gym below. Where it starts.
 */
export const PGARAGE_X = HQ_W + SIM_W;
/** the basement gym past the Simulation room (2026-11-29, gym.ts): where it starts */
export const GYM_X = HQ_W + SIM_W;
/** the Barbershop past the gym, at the far end of the basement (2026-11-29, barberArt.ts / outfit.ts): where it starts */
export const BARBER_X = GYM_X + 480;
/**
 * The car hall past the Barbershop (2026-11-30, garage.ts): the dealer's showroom, then the garage where you style your
 * cars (carModelsArt.ts). Two rooms with no wall between them. Where it starts.
 */
export const CARS_X = BARBER_X + 480;
/**
 * The Brawl Club past the car hall, at the very end of the basement (2026-12-01, the user: "en boxningsring, ett gym eller
 * någonting där man hänger för att göra allt som har med Madness Brawl att göra"): the ring is its station (story mode,
 * fight practice, the brawl settings; brawlStory.ts, brawlClubArt.ts). Where it starts.
 */
export const CLUB_X = CARS_X + 960;
/** the vault's door in the Workshop: you can't walk past it until the vault is bought (workshop.ts) */
export const VAULT_X = 2040;
/** the gold pile in the vault you can jump onto: its middle and width (its height comes from your wallet) */
export const PILE_X = 2300;
export const PILE_W = 120;
export const ROOM_W = 480;
/** feet height of the two floors, and their ceilings */
export const FLOORS = [250, 500] as const;
export const CEILS = [20, 282] as const;
export const VIEW_H = 270;

export type Station = 'operator' | 'levels' | 'deploy' | 'gun' | 'skills' | 'settings' | 'sim' | 'workshop' | 'cave' | 'gym' | 'barber' | 'dealer' | 'garage' | 'brawl' | 'clicker';
export type RoomId = 'locker' | 'war' | 'heli' | 'armory' | 'lab' | 'comms' | 'sim' | 'workshop' | 'gym' | 'barber' | 'dealer' | 'garage' | 'pgarage' | 'club';

export interface Room {
	id: RoomId;
	floor: 0 | 1;
	x0: number;
	x1: number;
	station: Station | null;
	/** where the station stands (its middle) */
	sx: number;
}

/**
 * The Helipad's landing platform (2026-12-02, the user: "Ställ istället den [helikoptern] på en stor platform på fötter
 * så att en stor skärm med antal burgers man har klickat fram"): the chopper stands up on a steel deck on legs, the
 * Burger Clicker's big screen hangs under it. x0 … x1 = the deck, h = how high its top is over the floor (a double jump
 * gets you up there, PAD_LEDGE). You deploy at the foot of its stairs; the clicker's burger button is its own station.
 */
export const PAD = { x0: 1030, x1: 1365, h: 123 } as const;
export const DEPLOY_X = 1396;
export const ROOMS: Room[] = [
	{ id: 'locker', floor: 0, x0: 0, x1: 480, station: 'operator', sx: 190 },
	{ id: 'war', floor: 0, x0: 480, x1: 960, station: 'levels', sx: 735 },
	{ id: 'heli', floor: 0, x0: 960, x1: 1440, station: 'deploy', sx: DEPLOY_X },
	{ id: 'workshop', floor: 0, x0: 1440, x1: 2400, station: 'workshop', sx: 1660 },
	{ id: 'pgarage', floor: 0, x0: PGARAGE_X, x1: PGARAGE_X + 480, station: null, sx: 2600 },
	{ id: 'armory', floor: 1, x0: 0, x1: 480, station: 'gun', sx: 230 },
	{ id: 'lab', floor: 1, x0: 480, x1: 960, station: 'skills', sx: 735 },
	{ id: 'comms', floor: 1, x0: 960, x1: 1440, station: 'settings', sx: 1220 },
	{ id: 'sim', floor: 1, x0: 1440, x1: 2400, station: 'sim', sx: 1920 },
	{ id: 'gym', floor: 1, x0: 2400, x1: 2880, station: 'gym', sx: 2650 },
	{ id: 'barber', floor: 1, x0: 2880, x1: 3360, station: 'barber', sx: 3150 },
	{ id: 'dealer', floor: 1, x0: 3360, x1: 3840, station: 'dealer', sx: 3470 },
	{ id: 'garage', floor: 1, x0: 3840, x1: 4320, station: 'garage', sx: 3960 },
	{ id: 'club', floor: 1, x0: CLUB_X, x1: CLUB_X + 480, station: 'brawl', sx: CLUB_X + 250 }
];
export const roomW = (r: Room) => r.x1 - r.x0;
/** The Cave's way in (2026-11-29): a crack blown open in the Armory floor, a second station in that room */
export const CAVE_DOOR = { station: 'cave' as Station, floor: 1 as const, sx: 84 };
/** The Burger Clicker (burgerClicker.ts): the burger button under the Helipad's platform, a second station in that room */
export const CLICKER_SPOT = { station: 'clicker' as Station, floor: 0 as const, sx: 1092 };
/** every station and where it stands (a room's own + the cave's crack + the clicker) */
export const SPOTS: { station: Station; floor: 0 | 1; sx: number; id: RoomId }[] = [
	...ROOMS.filter((r) => r.station).map((r) => ({ station: r.station!, floor: r.floor, sx: r.sx, id: r.id })),
	{ ...CAVE_DOOR, id: 'armory' },
	{ ...CLICKER_SPOT, id: 'heli' }
];
export const ROOM_BY_ID = new Map(ROOMS.map((r) => [r.id, r]));

/** ladders between the floors (x of the middle) */
export const LADDERS = [400, 1020, PGARAGE_X + 448] as const;
/**
 * The top floor is two walkable stretches: the HQ + Workshop (up to its wall), and the private garage behind it.
 * Which one an x is on (the basement is all one).
 */
export const segOf = (x: number, f: 0 | 1) => (f === 0 && x >= PGARAGE_X ? 1 : 0);
/** one-way ledges you can jump onto (and drop through with down) */
export interface Ledge {
	x: number;
	y: number;
	w: number;
}
export const LEDGES: Ledge[] = [
	{ x: 34, y: 179, w: 92 }, // the top bunk (the painted bunk's mattress, 2026-12-01)
	{ x: 560, y: 186, w: 104 }, // the war room catwalk
	{ x: 880, y: 140, w: 64 }, // a high vent ledge only a double jump reaches (the secret stash)
	{ x: 290, y: 447, w: 74 }, // ammo crates (the painted AMMO crate's lid)
	{ x: 842, y: 432, w: 96 }, // the lab catwalk
	{ x: 1330, y: 444, w: 70 }, // the comms server rack (the painted rack's top)
	{ x: 1534, y: 401, w: 130 }, // the simulation room's observation walkways (the painted ones, 2026-12-01)
	{ x: 2220, y: 392, w: 123 },
	{ x: 1768, y: 162, w: 110 }, // the workshop's tool loft (the painted loft shelf)
	{ x: PAD.x0, y: FLOORS[0] - PAD.h, w: PAD.x1 - PAD.x0 } // the Helipad's landing platform (2026-12-02): up beside the chopper
];
/** the landing platform's ledge: no station can be used from up there */
export const PAD_LEDGE = LEDGES.length - 1;
/** the secret: standing on the vent ledge opens the hidden stash (an easter egg, nothing to win) */
export const SECRET_LEDGE = 2;

const GRAV = 1500;
const WALK = 150;
const JUMP = 520;
const JUMP2 = 470;
const CLIMB = 120;
const DASH_V = 420;
const DASH_T = 0.16;
/** how near a station you must stand to use it */
export const NEAR = 46;
/** body height (head top above the feet), like the game's BODY.top */
const BODY_TOP = 92;

export interface HqInput {
	left: boolean;
	right: boolean;
	jump: boolean;
	down: boolean;
	dash: boolean;
}
export const HQ_NO_INPUT: HqInput = { left: false, right: false, jump: false, down: false, dash: false };

export type HqEvent = { t: 'jump'; n: number } | { t: 'land' } | { t: 'step' } | { t: 'room'; id: RoomId } | { t: 'arrive'; station: Station } | { t: 'secret' } | { t: 'dash' } | { t: 'rep'; n: number } | { t: 'liftEnd' };

export interface Walker {
	x: number;
	y: number;
	vx: number;
	vy: number;
	facing: 1 | -1;
	onGround: boolean;
	/** standing on ledge i (-1 = a floor) */
	ledge: number;
	climbing: number | null;
	jumps: number;
	drop: number;
	dashT: number;
	dashCool: number;
	walk: number;
	stepAt: number;
}

export const floorOf = (y: number): 0 | 1 => (y > FLOORS[0] + 10 ? 1 : 0);
export function roomAt(x: number, y: number): Room {
	const f = floorOf(y);
	return ROOMS.find((r) => r.floor === f && x >= r.x0 && x < r.x1) ?? ROOMS.find((r) => r.floor === f)!;
}

export class Hq {
	p: Walker;
	events: HqEvent[] = [];
	t = 0;
	room: RoomId;
	/** walking somewhere by itself (a tap on a station) */
	target: { x: number; floor: 0 | 1; station: Station | null } | null = null;
	secretFound = false;
	/** the vault is bought: its door is open (workshop.ts) */
	vaultOpen = false;
	/** the gold pile in the vault, 0 (none) … 1 (a mountain): a ledge you can jump onto */
	pile = 0;
	/** training at the gym bench (gym.ts): seconds in, reps done; null = not training */
	lift: { t: number; n: number } | null = null;
	/** seconds per rep (gym.ts REP_T; set by the page) */
	repT = 1.5;
	/**
	 * Posing (2026-11-30, the user: "en knapp i headquartersen som gör att jag … ställer mig raklång … med vapnet neråt"):
	 * `posing` = you asked for it, `pose` eases 0 … 1 so the body glides into it and back. Any move key or a tap to walk ends it.
	 */
	posing = false;
	pose = 0;
	#prev: HqInput = { ...HQ_NO_INPUT };

	constructor(at: RoomId = 'locker') {
		const r = ROOM_BY_ID.get(at) ?? ROOMS[0];
		this.p = { x: r.sx - 60, y: FLOORS[r.floor], vx: 0, vy: 0, facing: 1, onGround: true, ledge: -1, climbing: null, jumps: 0, drop: 0, dashT: 0, dashCool: 0, walk: 0, stepAt: 0 };
		this.room = r.id;
	}

	/** the station you stand at, if any */
	near(): Room | null {
		const p = this.p;
		if (p.climbing !== null || !p.onGround || p.ledge === PAD_LEDGE) return null;
		const f = floorOf(p.y);
		for (const r of ROOMS) if (r.station && r.floor === f && Math.abs(p.x - r.sx) < NEAR) return r;
		if (f === CAVE_DOOR.floor && Math.abs(p.x - CAVE_DOOR.sx) < NEAR) return { ...ROOM_BY_ID.get('armory')!, station: 'cave', sx: CAVE_DOOR.sx };
		if (f === CLICKER_SPOT.floor && Math.abs(p.x - CLICKER_SPOT.sx) < NEAR) return { ...ROOM_BY_ID.get('heli')!, station: 'clicker', sx: CLICKER_SPOT.sx };
		return null;
	}

	/** ledge i: the fixed ones, then the gold pile (index LEDGES.length) while there is one */
	ledgeAt(i: number): Ledge | null {
		if (i < LEDGES.length) return LEDGES[i] ?? null;
		if (i === LEDGES.length && this.vaultOpen && this.pile > 0.12) return { x: PILE_X - PILE_W / 2, y: Math.round(FLOORS[0] - 12 - this.pile * 78), w: PILE_W };
		return null;
	}

	/** walk to a station by yourself (up or down a ladder if needed) */
	goTo(station: Station) {
		this.lift = null;
		const r = SPOTS.find((x) => x.station === station);
		if (r) this.target = { x: r.sx, floor: r.floor, station };
	}
	/** fast travel (the map): stand in front of a room's station at once */
	teleport(id: RoomId) {
		const r = ROOM_BY_ID.get(id);
		if (!r) return;
		this.lift = null;
		const p = this.p;
		p.x = r.sx - 34;
		p.y = FLOORS[r.floor];
		p.vx = p.vy = 0;
		p.onGround = true;
		p.ledge = -1;
		p.climbing = null;
		p.facing = 1;
		this.target = null;
		// the room change shows on the next step (step() starts a fresh event list)
		const before = this.events.length;
		this.#roomCheck();
		this.#later.push(...this.events.splice(before));
	}
	#later: HqEvent[] = [];

	/** start training at the gym bench (only while standing at it) */
	startLift(): boolean {
		const n = this.near();
		if (n?.station !== 'gym' || this.lift) return false;
		const p = this.p;
		p.x = n.sx;
		p.vx = 0;
		p.facing = 1;
		this.target = null;
		this.lift = { t: 0, n: 0 };
		return true;
	}
	/** start / stop posing (only standing on the ground, not training or on a ladder) */
	togglePose(): boolean {
		const p = this.p;
		if (this.posing) this.posing = false;
		else if (p.onGround && p.climbing === null && !this.lift) {
			this.posing = true;
			this.target = null;
			p.dashT = 0;
		}
		return this.posing;
	}
	stopLift() {
		if (!this.lift) return;
		this.lift = null;
		this.events.push({ t: 'liftEnd' });
	}

	step(dt: number, inp: HqInput) {
		dt = Math.min(dt, 0.05);
		this.events = this.#later.splice(0);
		this.t += dt;
		const p = this.p;
		const press = (k: keyof HqInput) => inp[k] && !this.#prev[k];
		const manual = inp.left || inp.right || inp.jump || inp.down || inp.dash;
		if (manual) this.target = null;
		if (this.posing && (manual || this.target || this.lift || !p.onGround)) this.posing = false;
		this.pose = this.posing ? Math.min(1, this.pose + dt * 4) : Math.max(0, this.pose - dt * 6);
		// training: any move key puts the bar down, else a rep every repT seconds
		if (this.lift) {
			if (press('left') || press('right') || press('jump') || press('down') || press('dash')) this.stopLift();
			else {
				p.vx = 0;
				this.lift.t += dt;
				if (this.lift.t >= this.repT * (this.lift.n + 1)) this.events.push({ t: 'rep', n: ++this.lift.n });
				this.#prev = { ...inp };
				return;
			}
		}
		let want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		let up = inp.jump;
		let downHeld = inp.down;

		// walking by itself: to the ladder first when the station is on the other floor
		if (this.target) {
			const tg = this.target;
			const f = floorOf(p.y);
			if (p.climbing !== null) {
				// up only if this ladder's top is on the stretch you're going to
				up = tg.floor === 0 && segOf(p.climbing, 0) === segOf(tg.x, 0);
				downHeld = !up;
			} else if (f !== tg.floor || segOf(p.x, f) !== segOf(tg.x, tg.floor)) {
				// down a ladder on your stretch, or (in the basement) up one whose top is on the target's stretch
				const ok = LADDERS.filter((l) => segOf(l, 0) === (f === 0 ? segOf(p.x, 0) : segOf(tg.x, 0)));
				const lx = ok.reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a), ok[0] as number);
				if (Math.abs(lx - p.x) > 6) want = Math.sign(lx - p.x);
				else this.#climb(lx, f === 0 ? 1 : -1);
			} else if (Math.abs(tg.x - p.x) > 5) want = Math.sign(tg.x - p.x);
			else {
				this.target = null;
				p.vx = 0;
				if (tg.station) this.events.push({ t: 'arrive', station: tg.station });
			}
		}

		p.dashCool -= dt;
		p.drop -= dt;

		if (p.climbing !== null) {
			p.vx = 0;
			p.vy = up ? -CLIMB : downHeld ? CLIMB : 0;
			p.y += p.vy * dt;
			p.walk += Math.abs(p.vy) * dt * 0.05;
			if (p.y <= FLOORS[0] && p.vy < 0) this.#standOn(FLOORS[0]);
			else if (p.y >= FLOORS[1]) this.#standOn(FLOORS[1]);
			else if (want && p.y > CEILS[1] + BODY_TOP) {
				// let go in the bottom room: drop to its floor
				p.climbing = null;
				p.onGround = false;
				p.facing = want > 0 ? 1 : -1;
			}
			this.#roomCheck();
			this.#prev = { ...inp };
			return;
		}

		// start climbing: down at a ladder's top, up at its foot
		const lad = LADDERS.find((lx) => Math.abs(lx - p.x) < 16);
		if (lad !== undefined && p.onGround && p.ledge < 0) {
			const f = floorOf(p.y);
			if (f === 0 && press('down')) {
				this.#climb(lad, 1);
				this.#prev = { ...inp };
				return;
			}
			if (f === 1 && press('jump') && !manualJumpWanted(inp)) {
				this.#climb(lad, -1);
				this.#prev = { ...inp };
				return;
			}
		}

		if (want) p.facing = want > 0 ? 1 : -1;
		if (p.dashT > 0) {
			p.dashT -= dt;
			p.vx = p.facing * DASH_V;
		} else {
			const acc = p.onGround ? 1400 : 900;
			p.vx += Math.max(-acc * dt, Math.min(acc * dt, want * WALK - p.vx));
		}
		if (press('dash') && p.dashCool <= 0) {
			p.dashT = DASH_T;
			p.dashCool = 0.55;
			this.events.push({ t: 'dash' });
		}

		if (press('jump')) {
			if (p.onGround) {
				p.vy = -JUMP;
				p.onGround = false;
				p.jumps = 1;
				this.events.push({ t: 'jump', n: 1 });
			} else if (p.jumps < 2) {
				p.vy = -JUMP2;
				p.jumps = 2;
				this.events.push({ t: 'jump', n: 2 });
			}
		}
		if (press('down') && p.onGround && p.ledge >= 0) {
			p.drop = 0.2;
			p.onGround = false;
			p.ledge = -1;
		}

		// move + land
		const py = p.y;
		if (!p.onGround) p.vy = Math.min(900, p.vy + GRAV * (p.vy < 0 && !inp.jump && !this.target ? 1.8 : 1) * dt);
		p.x = this.clampX(floorOf(p.y), p.x + p.vx * dt, p.x);
		if (!p.onGround) {
			p.y += p.vy * dt;
			const f = floorOf(py);
			// head against the ceiling
			if (p.y - BODY_TOP < CEILS[f] && p.vy < 0) {
				p.y = CEILS[f] + BODY_TOP;
				p.vy = 0;
			}
			let land: number | null = null;
			let li = -1;
			if (p.vy >= 0) {
				if (p.drop <= 0)
					for (let i = 0; i <= LEDGES.length; i++) {
						const l = this.ledgeAt(i);
						if (l && py <= l.y && p.y >= l.y && p.x > l.x && p.x < l.x + l.w && (land === null || l.y < land)) {
							land = l.y;
							li = i;
						}
					}
				const fl = FLOORS[f];
				if (land === null && py <= fl && p.y >= fl) land = fl;
			}
			if (land !== null) {
				const hard = p.vy > 380;
				this.#standOn(land, li);
				if (hard) this.events.push({ t: 'land' });
				if (li === SECRET_LEDGE && !this.secretFound) {
					this.secretFound = true;
					this.events.push({ t: 'secret' });
				}
			}
		} else if (p.ledge >= 0) {
			const l = this.ledgeAt(p.ledge);
			if (!l) {
				p.onGround = false;
				p.ledge = -1;
			} else if (p.y !== l.y) {
				// the gold pile grew or shrank under you
				p.y = l.y;
			}
			if (l && (p.x < l.x || p.x > l.x + l.w)) {
				p.onGround = false;
				p.ledge = -1;
			}
		}
		if (p.onGround && Math.abs(p.vx) > 40) {
			p.walk += Math.abs(p.vx) * dt * 0.05;
			if (p.walk - p.stepAt > 1.45) {
				p.stepAt = p.walk;
				this.events.push({ t: 'step' });
			}
		}
		this.#roomCheck();
		this.#prev = { ...inp };
	}

	/** how far right you can walk on a floor (the vault door stops you until it's bought, the garage wall after it) */
	rightEdge(f: 0 | 1) {
		return f === 0 ? (this.vaultOpen ? PGARAGE_X - 14 : VAULT_X - 16) : FLOOR_W[f] - 14;
	}
	/** keep x on the stretch of floor `from` is on (the private garage is walled off from the Workshop) */
	clampX(f: 0 | 1, x: number, from = x) {
		if (segOf(from, f) === 1) return Math.max(PGARAGE_X + 14, Math.min(FLOOR_W[0] - 14, x));
		return Math.max(14, Math.min(this.rightEdge(f), x));
	}

	#climb(lx: number, dir: 1 | -1) {
		const p = this.p;
		p.climbing = lx;
		p.x = lx;
		p.vx = 0;
		p.vy = dir * CLIMB;
		p.onGround = false;
		p.ledge = -1;
		p.y += dir * 2;
	}
	#standOn(y: number, ledge = -1) {
		const p = this.p;
		p.y = y;
		p.vy = 0;
		p.onGround = true;
		p.climbing = null;
		p.jumps = 0;
		p.ledge = ledge;
	}
	#roomCheck() {
		const r = roomAt(this.p.x, this.p.y);
		if (r.id !== this.room) {
			this.room = r.id;
			this.events.push({ t: 'room', id: r.id });
		}
	}
}

/** at a ladder's foot, jump climbs instead of jumping, unless you also steer sideways */
function manualJumpWanted(inp: HqInput) {
	return inp.left || inp.right;
}

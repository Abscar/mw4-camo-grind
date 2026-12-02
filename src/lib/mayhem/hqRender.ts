/**
 * Draws the Abscars Madness headquarters (hq.ts) on a canvas. Our own drawings: a two-floor base, three rooms a floor,
 * ladders, catwalks, one station per room and your operator painted like in the game.
 *
 * 2026-11-28, the user: "snygga till allt, lobbyn o de olika rummen kan du bättre". Every room got its own wall material,
 * props, lamps and moving bits (screens, LEDs, rotors, bubbles, radar …). Everything that never moves is drawn once per
 * room into a cache canvas (`roomCache`), so a frame only blits those and draws the moving parts, the player and the light.
 */
import { BARBER_X, CARS_X, CLUB_X, CEILS, FLOORS, FLOOR_W, GYM_X, HQ_W, LADDERS, LEDGES, ROOMS, ROOM_W, SECRET_LEDGE, roomW, type Hq, type Room, type RoomId } from './hq.ts';
import type { GunKind } from './guns.ts';
import { CLIMB_REACH, paintFigure, LOOKS, type GunPic, type Look } from './painter.ts';
import { decoKey, type WsDeco } from './workshop.ts';
import { drawPlate, liftPose, liveGym, paintBuilt, stillGym, type GymDraw } from './gymArt.ts';
import { growSize, growWide } from './gym.ts';
import { liveBarber, stillBarber } from './barberArt.ts';
import { liveCarHall, stillCarHall } from './carHallArt.ts';
import { liveClub, stillClub, type ClubDraw } from './brawlClubArt.ts';
import type { RideDraw } from './garage.ts';
import { drawMates, drawPet, goldLookOf, heliPaint, lightMode, liveRoomExtras, liveWorkshop, stillFloor, stillPaint, stillRoomExtras, stillWorkshopProps, stillWorkshopWall, type HqMate } from './hqWorkshopArt.ts';
import { filmGrade, filmGrain } from './render.ts';
import { livePgarage, stillPgarageDivider, stillPgarageProps, stillPgarageWall } from './hqPrivateGarageArt.ts';
import { HELI_K, HELI_X, deploySign, landingPad, type PadInfo } from './hqPadArt.ts';
import { PAD as HELIPAD } from './hq.ts';
import { CHROME_EDGE, WF, WF_FONT, baked, chromeGrad, hotEdge, litCol, memoGrad, shadeCol, sideGrad } from './warfilm.ts';
import { hasRoomPic, onRoomPic, roomPic } from './roomPics.ts';
import { livePainted } from './hqPaintedLive.ts';
import { drumFire, duskWindow, heliSkyLive, heliSkyStill, oilDrum, roomGrade, sandbags, warSign } from './hqWarArt.ts';

type Ctx = CanvasRenderingContext2D;

export interface HqDrawOpts {
	/** canvas pixels per world unit */
	scale: number;
	pw: number;
	ph: number;
	cam: { x: number; y: number };
	look: Look;
	gun: GunPic | null;
	gunKind: GunKind | null;
	near: Room | null;
	/** rooms seen (unseen ones are drawn darker, like a Metroidvania map) */
	seen: Set<RoomId>;
	stats: { cleared: number; total: number; free: number; secret: boolean };
	reduce: boolean;
	/** room names for the signs over the doors */
	names?: Partial<Record<RoomId, string>>;
	/** what the Workshop has bought (workshop.ts decoOf): upgrades, looks, showpieces */
	deco?: WsDeco | null;
	/** squad mates hanging out in the HQ (the Workshop's bunks) */
	mates?: HqMate[];
	/** the gym's chalkboard (gym.ts) and how built up your operator is drawn (0 … 1, gym.ts) */
	gym?: GymDraw | null;
	grow?: number;
	/** extra drawing in world units (Operation Holk, holkQuestArt.ts): under = before the squad, over = after you */
	under?: (c: Ctx, t: number, hq: Hq) => void;
	over?: (c: Ctx, t: number, hq: Hq) => void;
	/** the car hall (garage.ts): your active car on the lift, the cars you own (SOLD on the podium) */
	ride?: RideDraw | null;
	carsOwned?: string[];
	/** the Brawl Club's story ladder on the chalkboard + the belt case (brawlStory.ts) */
	club?: ClubDraw | null;
	/** the Burger Clicker's big screen under the Helipad's platform (burgerClicker.ts): burgers now, burgers a second */
	clicker?: PadInfo | null;
}

/** the deco the cached room pictures are drawn with (set before they are drawn) */
let deco: WsDeco | null = null;
const GOLD_ABSCAR = goldLookOf(LOOKS.abscar);

/**
 * each room's wall colours (top, bottom) and its light colour. 2026-11-30 war-film look: muted concrete / steel walls,
 * the accents that tell rooms apart kept but dulled (STILGUIDE: strong colour only on fire, the eye, coins, meters)
 */
const TONE: Record<RoomId, [string, string, string]> = {
	locker: ['#3d3c31', '#22221b', '#e8c890'],
	war: ['#30332c', '#181b17', '#a8cf86'],
	heli: ['#1c262b', '#a07a52', '#ffc46a'],
	armory: ['#3e352b', '#1f1b16', '#f0a860'],
	lab: ['#2a3330', '#151c1b', '#86cfc0'],
	comms: ['#2e2d33', '#17171b', '#b0b6d6'],
	sim: ['#1b252b', '#0d1316', '#82cde0'],
	workshop: ['#2a2622', '#16130f', '#ecc07a'],
	gym: ['#2b2224', '#151012', '#e8907e'],
	barber: ['#14302e', '#0b1a19', '#ecd2a0'],
	dealer: ['#121826', '#070910', '#b0d0e6'],
	garage: ['#3a2a24', '#1a1210', '#ecb46a'],
	pgarage: ['#2a201a', '#14100c', '#e8dcc0'],
	club: ['#2c1e1a', '#140d0e', '#ffb070']
};
/** the rooms this file draws itself (the rest have their own art modules); they get the war-film light pass */
const OWN: ReadonlySet<RoomId> = new Set(['locker', 'war', 'heli', 'armory', 'lab', 'comms', 'sim']);

/** ceiling lamps: x, which floor, colour, cone half-width at the floor (warm tungsten, a hint of each room's accent) */
const LAMPS: { x: number; f: 0 | 1; col: string; w: number; room: RoomId }[] = [
	{ x: 120, f: 0, col: '#ffd9a0', w: 110, room: 'locker' },
	{ x: 318, f: 0, col: '#ffd9a0', w: 120, room: 'locker' },
	{ x: 735, f: 0, col: '#dfe3a4', w: 170, room: 'war' },
	{ x: 560, f: 0, col: '#ffe0b0', w: 90, room: 'war' },
	{ x: 120, f: 1, col: '#ffb868', w: 110, room: 'armory' },
	{ x: 300, f: 1, col: '#ffb868', w: 110, room: 'armory' },
	{ x: 735, f: 1, col: '#bfe4d4', w: 150, room: 'lab' },
	{ x: 892, f: 1, col: '#ffe4c0', w: 70, room: 'lab' },
	{ x: 1220, f: 1, col: '#d6d4e4', w: 140, room: 'comms' },
	{ x: 1090, f: 1, col: '#ffdcb0', w: 90, room: 'comms' },
	{ x: 1620, f: 1, col: '#a8d8e4', w: 120, room: 'sim' },
	{ x: 1920, f: 1, col: '#c8e6ea', w: 170, room: 'sim' },
	{ x: 2220, f: 1, col: '#a8d8e4', w: 120, room: 'sim' },
	{ x: 1560, f: 0, col: '#ffcf86', w: 110, room: 'workshop' },
	{ x: 1760, f: 0, col: '#ffd99c', w: 130, room: 'workshop' },
	{ x: 2230, f: 0, col: '#ffe09a', w: 150, room: 'workshop' },
	{ x: 2520, f: 1, col: '#ffdcc8', w: 110, room: 'gym' },
	{ x: 2700, f: 1, col: '#f4b0a0', w: 130, room: 'gym' },
	{ x: 3010, f: 1, col: '#ffe2b8', w: 110, room: 'barber' },
	{ x: 3150, f: 1, col: '#ffd99c', w: 120, room: 'barber' },
	{ x: 3500, f: 1, col: '#e8ecf0', w: 110, room: 'dealer' },
	{ x: 3760, f: 1, col: '#e8ecf0', w: 110, room: 'dealer' },
	{ x: 3990, f: 1, col: '#ffd9a8', w: 110, room: 'garage' },
	{ x: 4180, f: 1, col: '#ffd9a8', w: 130, room: 'garage' },
	{ x: CLUB_X + 321, f: 1, col: '#ffd6a0', w: 160, room: 'club' },
	{ x: 2636, f: 0, col: '#e6ecd6', w: 150, room: 'pgarage' }
];

/** the walls with a door between rooms, per floor (the basement goes on into the simulation room) */
const WALLS_AT: Record<0 | 1, number[]> = { 0: [ROOM_W, ROOM_W * 2, HQ_W], 1: [ROOM_W, ROOM_W * 2, HQ_W, GYM_X, BARBER_X, CARS_X, CLUB_X] };

const rnd = (i: number) => {
	const r = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
	return r - Math.floor(r);
};

/** dusk: only the first few stars, high up where the sky is darkest */
const STARS = Array.from({ length: 16 }, (_, i) => ({ x: 962 + rnd(i) * 476, y: -36 + rnd(i + 99) * 60, k: rnd(i + 7), s: 0.6 + rnd(i + 3) * 0.7 }));
const MOTES = Array.from({ length: 60 }, (_, i) => ({ x: rnd(i + 300), y: rnd(i + 400), v: 0.2 + rnd(i + 500) * 0.6, k: rnd(i + 600) }));

// ---------------------------------------------------------------------------------------------------------------------
// the frame

/** you are training at the gym bench this frame (the bar leaves its hooks) */
let liftingNow = false;
export function drawHq(c: Ctx, hq: Hq, o: HqDrawOpts) {
	const t = o.reduce ? 0 : hq.t;
	liftingNow = !!hq.lift;
	deco = o.deco ?? null;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#040504';
	c.fillRect(0, 0, o.pw, o.ph);
	c.setTransform(o.scale, 0, 0, o.scale, -o.cam.x * o.scale, -o.cam.y * o.scale);

	const vw = o.pw / o.scale;
	const vh = o.ph / o.scale;
	const vis = (x0: number, x1: number, y0: number, y1: number) => x1 > o.cam.x && x0 < o.cam.x + vw && y1 > o.cam.y && y0 < o.cam.y + vh;

	// the still parts, one cached picture per room
	for (const r of ROOMS) {
		const [y0, y1] = BAND[r.floor];
		if (vis(r.x0, r.x1, y0, y1)) blitRoom(c, r, o);
	}

	// moving parts
	if (vis(960, 1440, -40, 282)) sky(c, t, !o.reduce);
	for (const r of ROOMS) {
		const [y0, y1] = BAND[r.floor];
		if (vis(r.x0, r.x1, y0, y1)) live(c, r, t, o);
	}

	o.under?.(c, t, hq);
	// the squad on their bunks, your pet
	if (o.mates?.length) drawMates(c, hq, o.mates, t, vis);
	drawPet(c, hq, hq.t, deco);

	// you
	const p = hq.p;
	if (p.climbing === null) {
		// a soft contact shadow, nudged right (away from the light on the left)
		c.fillStyle = memoGrad(c, 'hq-shadow', () => {
			const sh = c.createRadialGradient(0, 0, 0, 0, 0, 20);
			sh.addColorStop(0, 'rgba(10,12,10,0.55)');
			sh.addColorStop(1, 'rgba(10,12,10,0)');
			return sh;
		});
		c.save();
		c.translate(p.x + 3, p.y);
		c.scale(1, 0.25);
		c.beginPath();
		c.arc(0, 0, 20, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	if (p.climbing !== null) {
		// on a ladder: the climbing pose, hands and feet on the real rungs (ladder() draws them from FLOORS[0] - 28)
		const rung = FLOORS[0] - 28;
		paintFigure(
			c,
			o.look,
			p.climbing - 7 * p.facing,
			p.y,
			1,
			{ facing: p.facing, aim: p.facing > 0 ? -1.2 : Math.PI + 1.2, walk: p.walk, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: hq.t, climb: rung + CLIMB_REACH - p.y },
			7
		);
	} else if (hq.lift) {
		// training: pressing a plate overhead (gym.ts)
		const g = o.grow ?? 0;
		const { pose, hand } = liftPose(hq.lift, hq.repT, hq.t, p.facing);
		paintBuilt(c, o.look, p.x, p.y, 1, pose, 7, null, g);
		const hx = p.x + p.facing * hand[0] * growSize(g) * growWide(g);
		const hy = p.y + hand[1] * growSize(g);
		c.fillStyle = '#9aa0a8';
		c.fillRect(hx - 1.5, hy - 5, 3, 10);
		drawPlate(c, hx, hy, 12 + 3 * g);
	} else {
		const aim = 0.55;
		paintBuilt(
			c,
			o.look,
			p.x,
			p.y,
			1,
			{ facing: p.facing, aim: p.facing > 0 ? aim : Math.PI - aim, walk: p.walk, onGround: p.onGround, vx: p.vx, recoil: 0, gun: o.gunKind, punch: 0, t: hq.t, pose: hq.pose || undefined },
			7,
			o.gun,
			o.grow ?? 0
		);
	}

	o.over?.(c, t, hq);
	// light over everything, then the rooms you haven't found yet
	light(c, t, vis);
	lightMode(c, t, deco, { x: o.cam.x, y: o.cam.y, w: vw, h: vh });
	for (const r of ROOMS) {
		if (o.seen.has(r.id)) continue;
		const rw = roomW(r);
		const top = CEILS[r.floor];
		const bot = FLOORS[r.floor];
		if (!vis(r.x0, r.x1, top, bot)) continue;
		c.fillStyle = 'rgba(6,7,6,0.8)';
		c.fillRect(r.x0 + 9, r.id === 'heli' ? -40 : top, rw - 18, bot - (r.id === 'heli' ? -40 : top));
		c.fillStyle = 'rgba(216,210,196,0.13)';
		c.font = `700 90px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillText('?', r.x0 + rw / 2, (top + bot) / 2 + 32);
		c.textAlign = 'left';
	}
	// the war film's colour grade and grain over the whole picture, like over the levels (render.ts)
	c.setTransform(1, 0, 0, 1, 0, 0);
	filmGrade(c, o.pw, o.ph);
	filmGrain(c, o.pw, o.ph, !o.reduce);
}

// ---------------------------------------------------------------------------------------------------------------------
// the cache: each room's still parts drawn once (the whole scene, clipped to the room's band)

/** the world band each floor's cache covers */
const BAND: Record<0 | 1, [number, number]> = { 0: [-40, 284], 1: [248, 580] };
const PAD = 3;
let cacheK = 0;
let cacheNames = '';
const rooms = new Map<RoomId, HTMLCanvasElement>();
// a painted room picture that arrives late: redraw that room's cached picture
onRoomPic((id) => rooms.delete(id));

function blitRoom(c: Ctx, r: Room, o: HqDrawOpts) {
	const rw = roomW(r);
	const k = Math.min(3, Math.max(1, Math.ceil(o.scale * 2) / 2));
	const nk = JSON.stringify(o.names ?? {}) + decoKey(deco);
	if (k !== cacheK || nk !== cacheNames) {
		rooms.clear();
		cacheK = k;
		cacheNames = nk;
	}
	const [y0, y1] = BAND[r.floor];
	let cv = rooms.get(r.id);
	if (!cv) {
		cv = document.createElement('canvas');
		cv.width = Math.ceil((rw + PAD * 2) * k);
		cv.height = Math.ceil((y1 - y0) * k);
		const g = cv.getContext('2d');
		if (g) {
			g.setTransform(k, 0, 0, k, -(r.x0 - PAD) * k, -y0 * k);
			g.beginPath();
			g.rect(r.x0 - PAD, y0, rw + PAD * 2, y1 - y0);
			g.clip();
			still(g, o.names ?? {});
		}
		rooms.set(r.id, cv);
	}
	c.drawImage(cv, r.x0 - PAD, y0, rw + PAD * 2, y1 - y0);
}

function still(c: Ctx, names: Partial<Record<RoomId, string>>) {
	// rock / earth round the base
	c.fillStyle = '#0d0e0c';
	c.fillRect(-60, -60, FLOOR_W[1] + 120, 700);
	for (const r of ROOMS) wall(c, r);
	for (const r of ROOMS) props(c, r);
	structure(c);
	stillPgarageDivider(c);
	for (const lx of LADDERS) ladder(c, lx);
	LEDGES.forEach((l, i) => ledge(c, i, l.x, l.y, l.w));
	for (const r of ROOMS) if (!hasRoomPic(r.id)) vignette(c, r);
	// the war-film light pass over this file's own rooms, then what must stay bright: the hot edges, the door signs
	for (const r of ROOMS) if (OWN.has(r.id) && !hasRoomPic(r.id)) roomGrade(c, r.x0, r.x1, r.id === 'heli' ? -40 : CEILS[r.floor], FLOORS[r.floor], r.id === 'heli' ? 0.12 : 0.32);
	for (const r of ROOMS) hotEdge(c, r.x0, r.x1, FLOORS[r.floor], 0.55);
	doorSigns(c, names);
	for (const r of ROOMS) if (!hasRoomPic(r.id)) lampFixtures(c, r);
}

// ---------------------------------------------------------------------------------------------------------------------
// small drawing helpers

function grad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function hgrad(c: Ctx, x0: number, x1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function box(c: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, edge?: string) {
	c.fillStyle = fill;
	c.fillRect(x, y, w, h);
	if (edge) {
		c.strokeStyle = edge;
		c.lineWidth = 1;
		c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
	}
}
/** light from the left over a boxy prop already drawn: a warm left side, the teal shadow on the right */
function sideLight(c: Ctx, x: number, y: number, w: number, h: number) {
	const g = c.createLinearGradient(x, 0, x + w, 0);
	g.addColorStop(0, 'rgba(255,207,150,0.16)');
	g.addColorStop(0.45, 'rgba(255,207,150,0)');
	g.addColorStop(0.6, 'rgba(29,58,66,0)');
	g.addColorStop(1, 'rgba(29,58,66,0.34)');
	c.fillStyle = g;
	c.fillRect(x, y, w, h);
}
function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}
/** a horizontal pipe with a round look */
function pipe(c: Ctx, x0: number, x1: number, y: number, d: number, base: string) {
	c.fillStyle = grad(c, y, y + d, [
		[0, shade(base, -0.45)],
		[0.25, shade(base, 0.35)],
		[0.55, base],
		[1, shade(base, -0.55)]
	]);
	c.fillRect(x0, y, x1 - x0, d);
	c.fillStyle = shade(base, -0.5);
	for (let x = x0 + 30; x < x1; x += 96) {
		c.fillRect(x, y - 1, 5, d + 2);
		c.fillRect(x + 1, y - 6, 3, 6);
	}
}
function rivets(c: Ctx, x0: number, x1: number, y: number, step: number) {
	for (let x = x0; x <= x1; x += step) {
		c.fillStyle = 'rgba(0,0,0,0.45)';
		c.fillRect(x, y + 0.6, 2, 2);
		c.fillStyle = 'rgba(255,255,255,0.14)';
		c.fillRect(x, y, 1.4, 1.4);
	}
}
function hazard(c: Ctx, x: number, y: number, w: number, h: number) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	c.fillStyle = '#c49a36';
	c.fillRect(x, y, w, h);
	c.fillStyle = '#1e1c16';
	for (let i = -h; i < w + h; i += 10) {
		c.beginPath();
		c.moveTo(x + i, y + h);
		c.lineTo(x + i + 5, y + h);
		c.lineTo(x + i + 5 + h, y);
		c.lineTo(x + i + h, y);
		c.fill();
	}
	c.restore();
}
function bezel(c: Ctx, x: number, y: number, w: number, h: number, glass = '#050a08') {
	round(c, x - 3, y - 3, w + 6, h + 6, 3);
	c.fillStyle = '#1a1d1c';
	c.fill();
	c.strokeStyle = '#2f3534';
	c.lineWidth = 1;
	c.stroke();
	c.fillStyle = glass;
	c.fillRect(x, y, w, h);
}
function glow(c: Ctx, x: number, y: number, r: number, col: string, a: number) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, hexA(col, a));
	g.addColorStop(1, hexA(col, 0));
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}
function stencil(c: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left') {
	c.font = `700 ${size}px ${WF_FONT}`;
	c.textAlign = align;
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}
function hexA(hex: string, a: number) {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** lighter (+) or darker (−) version of a #rrggbb colour */
function shade(hex: string, k: number) {
	const n = parseInt(hex.slice(1), 16);
	const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
	const r = f((n >> 16) & 255);
	const g = f((n >> 8) & 255);
	const b = f(n & 255);
	return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// walls

function wall(c: Ctx, r: Room) {
	const top = r.id === 'heli' ? -40 : CEILS[r.floor];
	if (hasRoomPic(r.id)) {
		// the room's painted picture (roomPics.ts): until it has loaded, a dark wall. The workshop has a second one with
		// the vault door swung open (bought in the Workshop); the cache is redrawn when the deco changes.
		const open = r.id === 'workshop' && (deco?.lv.vault ?? 0) > 0 && hasRoomPic('workshop-open' as RoomId);
		const img = roomPic(open ? 'workshop-open' : r.id);
		c.fillStyle = TONE[r.id][1];
		c.fillRect(r.x0, top, roomW(r), FLOORS[r.floor] - top);
		if (img) c.drawImage(img, r.x0, top, roomW(r), FLOORS[r.floor] - top);
	} else wallBase(c, r);
	stillPaint(c, r, top, FLOORS[r.floor], deco);
}
function wallBase(c: Ctx, r: Room) {
	const rw = roomW(r);
	const top = r.id === 'heli' ? -40 : CEILS[r.floor];
	const bot = FLOORS[r.floor];
	if (r.id === 'workshop') {
		stillWorkshopWall(c, r);
		return;
	}
	if (r.id === 'gym') {
		stillGym(c);
		return;
	}
	if (r.id === 'pgarage') {
		stillPgarageWall(c);
		return;
	}
	if (r.id === 'barber') {
		stillBarber(c);
		return;
	}
	if (r.id === 'dealer' || r.id === 'garage') {
		stillCarHall(c, r.id);
		return;
	}
	if (r.id === 'club') {
		stillClub(c);
		return;
	}
	const [a, b] = TONE[r.id];
	c.fillStyle = grad(c, top, bot, [
		[0, a],
		[1, b]
	]);
	c.fillRect(r.x0, top, rw, bot - top);
	const x0 = r.x0;
	const x1 = r.x1;
	c.lineWidth = 1;
	switch (r.id) {
		case 'locker': {
			// cinder blocks above, olive paint below
			for (let y = top, row = 0; y < bot - 58; y += 13, row++) {
				c.fillStyle = 'rgba(0,0,0,0.28)';
				c.fillRect(x0, y, rw, 1);
				c.fillStyle = 'rgba(255,255,255,0.035)';
				c.fillRect(x0, y + 1, rw, 1);
				for (let x = x0 + (row % 2 ? 17 : 0); x < x1; x += 34) {
					c.fillStyle = 'rgba(0,0,0,0.25)';
					c.fillRect(x, y, 1, 13);
					if (rnd(x * 3 + y) > 0.82) {
						c.fillStyle = 'rgba(255,255,255,0.03)';
						c.fillRect(x + 1, y + 1, 33, 12);
					}
				}
			}
			c.fillStyle = grad(c, bot - 58, bot, [
				[0, '#40432f'],
				[1, '#23251b']
			]);
			c.fillRect(x0, bot - 58, rw, 58);
			c.fillStyle = '#585a44';
			c.fillRect(x0, bot - 60, rw, 3);
			c.fillStyle = 'rgba(0,0,0,0.3)';
			c.fillRect(x0, bot - 57, rw, 2);
			break;
		}
		case 'war': {
			// riveted steel plates
			for (let y = top + 4; y < bot; y += 44)
				for (let x = x0; x < x1; x += 64) {
					c.fillStyle = rnd(x + y * 7) > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
					c.fillRect(x + 1, y + 1, 62, 42);
					c.strokeStyle = 'rgba(0,0,0,0.45)';
					c.strokeRect(x + 0.5, y + 0.5, 64, 44);
					rivets(c, x + 4, x + 58, y + 4, 54);
					rivets(c, x + 4, x + 58, y + 38, 54);
				}
			c.fillStyle = grad(c, bot - 30, bot, [
				[0, 'rgba(0,0,0,0)'],
				[1, 'rgba(0,0,0,0.45)']
			]);
			c.fillRect(x0, bot - 30, rw, 30);
			break;
		}
		case 'heli': {
			// the dusk sky over a war-torn city: low sun on the left, far ruins, smoke (hqWarArt.ts; fires are live)
			heliSkyStill(c, top, bot);
			// the parapet at the roof's edge: concrete, lit on top, the rail
			c.fillStyle = sideGrad(c, 1418, 1440, WF.concrete);
			c.fillRect(1418, bot - 22, 22, 22);
			c.fillStyle = litCol(WF.concrete);
			c.fillRect(1418, bot - 22, 22, 3);
			c.fillStyle = 'rgba(255,196,60,0.5)';
			c.fillRect(1418, bot - 22.3, 22, 0.6);
			c.fillStyle = '#26282a';
			c.fillRect(960, bot - 14, 480, 2);
			c.fillStyle = 'rgba(255,200,140,0.3)';
			c.fillRect(960, bot - 14, 480, 0.6);
			c.fillStyle = '#26282a';
			for (let x = 1100; x < 1418; x += 40) c.fillRect(x, bot - 14, 2, 14);
			break;
		}
		case 'armory': {
			// rough concrete with form-tie holes
			for (let y = top + 22; y < bot; y += 46)
				for (let x = x0 + 24; x < x1; x += 60) {
					c.fillStyle = 'rgba(0,0,0,0.4)';
					c.beginPath();
					c.arc(x, y, 2, 0, Math.PI * 2);
					c.fill();
				}
			for (let i = 0; i < 80; i++) {
				c.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '0,0,0'},0.05)`;
				c.fillRect(x0 + rnd(i * 3) * rw, top + rnd(i * 7) * (bot - top), 2 + rnd(i) * 10, 1 + rnd(i * 2) * 3);
			}
			c.fillStyle = 'rgba(0,0,0,0.3)';
			for (let x = x0 + 120; x < x1; x += 120) c.fillRect(x, top, 1, bot - top);
			// a painted orange stripe
			c.fillStyle = '#5a3c22';
			c.fillRect(x0, bot - 40, rw, 6);
			c.fillStyle = 'rgba(255,160,80,0.25)';
			c.fillRect(x0, bot - 40, rw, 1);
			break;
		}
		case 'lab': {
			// clean tiles
			for (let y = top + 2; y < bot; y += 16) {
				c.fillStyle = 'rgba(0,0,0,0.35)';
				c.fillRect(x0, y, rw, 1);
			}
			for (let x = x0; x < x1; x += 16) {
				c.fillStyle = 'rgba(0,0,0,0.3)';
				c.fillRect(x, top, 1, bot - top);
			}
			for (let y = top + 2, i = 0; y < bot; y += 16)
				for (let x = x0; x < x1; x += 16, i++)
					if (rnd(i) > 0.9) {
						c.fillStyle = 'rgba(160,255,240,0.04)';
						c.fillRect(x + 1, y + 1, 15, 15);
					}
			c.fillStyle = '#171d1c';
			c.fillRect(x0, bot - 22, rw, 22);
			c.fillStyle = 'rgba(134,207,192,0.35)';
			c.fillRect(x0, bot - 23, rw, 1.5);
			break;
		}
		case 'comms': {
			// acoustic foam wedges
			for (let y = top + 30, row = 0; y < bot - 20; y += 18, row++)
				for (let x = x0; x < x1; x += 18) {
					const flip = (row + Math.floor((x - x0) / 18)) % 2;
					c.fillStyle = 'rgba(255,255,255,0.035)';
					c.beginPath();
					if (flip) (c.moveTo(x, y), c.lineTo(x + 18, y), c.lineTo(x + 9, y + 18));
					else (c.moveTo(x, y), c.lineTo(x, y + 18), c.lineTo(x + 18, y + 9));
					c.fill();
					c.fillStyle = 'rgba(0,0,0,0.22)';
					c.beginPath();
					if (flip) (c.moveTo(x, y + 18), c.lineTo(x + 18, y + 18), c.lineTo(x + 9, y));
					else (c.moveTo(x + 18, y), c.lineTo(x + 18, y + 18), c.lineTo(x, y + 9));
					c.fill();
				}
			c.fillStyle = '#19191d';
			c.fillRect(x0, bot - 20, rw, 20);
			break;
		}
		case 'sim': {
			// hard-light panels: a fine cyan grid, bigger panel seams, a dark skirting
			c.strokeStyle = 'rgba(110,200,225,0.07)';
			c.beginPath();
			for (let x = x0; x <= x1; x += 24) (c.moveTo(x + 0.5, top), c.lineTo(x + 0.5, bot - 24));
			for (let y = top + 24; y < bot - 24; y += 24) (c.moveTo(x0, y + 0.5), c.lineTo(x1, y + 0.5));
			c.stroke();
			for (let x = x0 + 96; x < x1; x += 192) {
				c.fillStyle = 'rgba(0,0,0,0.4)';
				c.fillRect(x, top, 2, bot - top - 24);
				c.fillStyle = 'rgba(110,200,225,0.08)';
				c.fillRect(x + 2, top, 1, bot - top - 24);
			}
			c.fillStyle = '#0e1417';
			c.fillRect(x0, bot - 24, rw, 24);
			c.fillStyle = 'rgba(130,205,224,0.38)';
			c.fillRect(x0, bot - 25, rw, 1.5);
			break;
		}
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// still props

/** the "eat, sleep, grind, repeat" board in the locker room, with an angle grinder throwing sparks (the user,
 * 2026-11-29); 72 x 74, top-left at x, y */
function grindBoard(c: Ctx, x: number, y: number) {
	// wooden frame + a dark chalk face
	box(c, x, y, 72, 74, '#4a3220', '#2a1a0e');
	c.fillStyle = grad(c, y + 3, y + 71, [
		[0, '#1c2a24'],
		[1, '#0f1714']
	]);
	c.fillRect(x + 3, y + 3, 66, 68);
	c.fillStyle = 'rgba(255,255,255,0.035)';
	c.fillRect(x + 6, y + 8, 40, 1);
	c.fillRect(x + 20, y + 50, 44, 1);
	// a pin at the top
	c.fillStyle = '#ff3b2f';
	c.beginPath();
	c.arc(x + 36, y + 2, 2.2, 0, Math.PI * 2);
	c.fill();
	// the four words
	stencil(c, 'EAT.', x + 7, y + 13, 8, '#e8e2d0');
	stencil(c, 'SLEEP.', x + 7, y + 22, 8, '#e8e2d0');
	stencil(c, 'GRIND.', x + 7, y + 32, 10, '#ff6a1a');
	stencil(c, 'REPEAT.', x + 7, y + 41, 8, '#e8e2d0');
	// a little loop arrow next to the words
	c.strokeStyle = '#d8b048';
	c.lineWidth = 1.5;
	c.beginPath();
	c.arc(x + 58, y + 22, 6, -0.3, Math.PI * 1.55);
	c.stroke();
	c.fillStyle = '#d8b048';
	c.beginPath();
	c.moveTo(x + 64.5, y + 17);
	c.lineTo(x + 66, y + 23);
	c.lineTo(x + 60.5, y + 21);
	c.fill();
	c.lineWidth = 1;
	// the angle grinder: motor body, grip, side handle, gear head, guard + disc
	const gx = x + 7;
	const gy = y + 55;
	c.fillStyle = '#1e1e1c';
	round(c, gx, gy - 4, 10, 8, 3); // rear grip
	c.fill();
	c.fillStyle = hgrad(c, gx + 8, gx + 34, [
		[0, '#d07a3a'],
		[0.5, '#b8602a'],
		[1, '#7a4426']
	]);
	round(c, gx + 8, gy - 5, 26, 10, 3); // motor body
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let i = 0; i < 4; i++) c.fillRect(gx + 13 + i * 4, gy - 3, 1.5, 6); // vents
	c.fillStyle = '#2a2a28';
	c.fillRect(gx + 2, gy - 1, 6, 2); // switch
	c.fillStyle = '#8a8c88';
	round(c, gx + 33, gy - 6, 9, 12, 2); // gear head
	c.fill();
	c.fillStyle = '#1e1e1c';
	c.fillRect(gx + 36, gy - 14, 3, 9); // side handle
	// disc + guard (guard covers the top half)
	c.fillStyle = '#5a5c58';
	c.beginPath();
	c.arc(gx + 45, gy + 4, 7, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#9a9c96';
	c.beginPath();
	c.arc(gx + 45, gy + 4, 2, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#c4c6c0';
	c.beginPath();
	c.arc(gx + 45, gy + 4, 8.5, Math.PI * 1.05, Math.PI * 1.95);
	c.lineTo(gx + 45, gy + 4);
	c.fill();
	// sparks flying off the bottom of the disc
	for (const [dx, dy, col] of [
		[10, 5, '#ffcf40'],
		[13, 1, '#ff8a2a'],
		[8, 8, '#fff2b0'],
		[12, 9, '#ffcf40'],
		[6, 11, '#ff8a2a']
	] as const) {
		c.strokeStyle = col;
		c.beginPath();
		c.moveTo(gx + 50, gy + 9);
		c.lineTo(gx + 50 + dx, gy + 9 + dy * 0.5);
		c.stroke();
	}
}

function props(c: Ctx, r: Room) {
	const pic = hasRoomPic(r.id);
	if (!pic) {
		propsBase(c, r);
		if (r.id === 'pgarage') stillPgarageProps(c);
	}
	if (r.id === 'workshop') stillWorkshopProps(c, deco, GOLD_ABSCAR, pic);
	// the Workshop's bought upgrades / showpieces stay on top of a painted room too (it skips its own light pass)
	stillRoomExtras(c, r, deco, pic);
}
function propsBase(c: Ctx, r: Room) {
	const bot = FLOORS[r.floor];
	switch (r.id) {
		case 'locker': {
			// poster: a skull with red eyes
			box(c, 46, 58, 58, 76, '#1b1110', '#3a1e18');
			c.fillStyle = grad(c, 60, 134, [
				[0, '#7a1c10'],
				[1, '#2a0a06']
			]);
			c.fillRect(49, 61, 52, 70);
			c.fillStyle = '#d9d2c4';
			c.beginPath();
			c.ellipse(75, 88, 13, 14, 0, 0, Math.PI * 2);
			c.fill();
			c.fillRect(68, 98, 14, 8);
			c.fillStyle = '#1a0806';
			c.beginPath();
			c.ellipse(70, 88, 4, 3.6, 0, 0, Math.PI * 2);
			c.ellipse(80, 88, 4, 3.6, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#ff3b2f';
			c.fillRect(69, 87, 2, 2);
			c.fillRect(79, 87, 2, 2);
			stencil(c, 'ABSCAR', 75, 124, 9, '#e0b878', 'center');
			// GRIND MORE poster
			box(c, 140, 66, 46, 58, '#1d1b13', '#3a3420');
			hazard(c, 143, 69, 40, 6);
			stencil(c, 'GRIND', 163, 92, 11, '#e0662a', 'center');
			stencil(c, 'MORE', 163, 106, 11, '#e0662a', 'center');
			stencil(c, '24/7', 163, 118, 7, '#c9b98a', 'center');
			// bunk bed
			const post = (x: number) => {
				c.fillStyle = hgrad(c, x, x + 5, [
					[0, '#2a2620'],
					[0.4, '#5a5446'],
					[1, '#24201a']
				]);
				c.fillRect(x, 146, 5, bot - 146);
			};
			post(31);
			post(124);
			for (const y of [196, 236]) {
				c.fillStyle = '#3d3a30';
				c.fillRect(31, y + 6, 98, 4);
				c.fillStyle = grad(c, y - 3, y + 7, [
					[0, '#5d6b48'],
					[1, '#3b4630']
				]);
				round(c, 34, y - 3, 92, 10, 3);
				c.fill();
				c.fillStyle = 'rgba(0,0,0,0.25)';
				c.fillRect(84, y - 3, 2, 10);
				c.fillStyle = '#ddd6c2';
				round(c, 37, y - 8, 24, 8, 3);
				c.fill();
				c.fillStyle = 'rgba(0,0,0,0.12)';
				c.fillRect(37, y - 3, 24, 2);
			}
			// the bunk's little ladder
			c.fillStyle = '#4a463a';
			c.fillRect(110, 196, 2, bot - 196);
			for (let y = 204; y < bot; y += 11) c.fillRect(110, y, 14, 2);
			// dog tags on the post
			c.strokeStyle = '#8a8a80';
			c.beginPath();
			c.moveTo(126, 150);
			c.lineTo(129, 166);
			c.stroke();
			c.fillStyle = '#c8c8c0';
			round(c, 126, 165, 6, 9, 2);
			c.fill();
			// four lockers
			for (let i = 0; i < 4; i++) {
				const x = 250 + i * 35;
				c.fillStyle = hgrad(c, x, x + 32, [
					[0, '#6a6c56'],
					[0.15, '#585c48'],
					[0.6, '#454a3a'],
					[1, '#2c3634']
				]);
				c.fillRect(x, 118, 32, bot - 118);
				c.fillStyle = 'rgba(255,215,160,0.18)';
				c.fillRect(x, 118, 32, 0.8);
				c.fillStyle = 'rgba(0,0,0,0.5)';
				c.fillRect(x + 32, 118, 2, bot - 118);
				for (let v = 0; v < 5; v++) {
					c.fillStyle = 'rgba(0,0,0,0.55)';
					c.fillRect(x + 7, 128 + v * 5, 18, 2);
					c.fillStyle = 'rgba(255,255,255,0.08)';
					c.fillRect(x + 7, 130 + v * 5, 18, 1);
				}
				box(c, x + 8, 160, 16, 8, '#c9c4ad');
				stencil(c, `0${i + 1}`, x + 16, 167, 7, '#2a2a20', 'center');
				c.fillStyle = ['#c8642a', '#7aa060', '#7884a8', '#c8a448'][i];
				c.fillRect(x + 8, 172, 16, 3);
				c.fillStyle = '#9aa69c';
				c.fillRect(x + 26, 186, 2, 16);
				for (let v = 0; v < 3; v++) {
					c.fillStyle = 'rgba(0,0,0,0.5)';
					c.fillRect(x + 7, bot - 30 + v * 5, 18, 2);
				}
			}
			// a sticker or two
			c.fillStyle = '#d0aa48';
			c.beginPath();
			c.arc(296, 214, 5, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#1b1b10';
			c.fillRect(294, 212, 1.5, 1.5);
			c.fillRect(297.5, 212, 1.5, 1.5);
			c.fillStyle = '#b83a2a';
			c.save();
			c.translate(361, 140);
			c.rotate(-0.2);
			c.fillRect(-9, -4, 18, 8);
			stencil(c, 'GG', 0, 3, 7, '#fff', 'center');
			c.restore();
			grindBoard(c, 396, 116);
			// bench in front of the lockers
			c.fillStyle = '#5a4630';
			c.fillRect(244, bot - 20, 128, 5);
			c.fillStyle = '#3a2c1c';
			c.fillRect(244, bot - 15, 128, 2);
			c.fillStyle = '#2a2a26';
			c.fillRect(252, bot - 15, 4, 15);
			c.fillRect(362, bot - 15, 4, 15);
			// boots + a towel on the bench
			c.fillStyle = '#1f1a14';
			round(c, 340, bot - 31, 14, 11, 3);
			c.fill();
			round(c, 355, bot - 31, 14, 11, 3);
			c.fill();
			c.fillStyle = '#c8d0c0';
			c.fillRect(270, bot - 25, 24, 5);
			// the plant by the TV
			c.fillStyle = '#5a3a24';
			c.beginPath();
			c.moveTo(434, bot);
			c.lineTo(458, bot);
			c.lineTo(461, bot - 18);
			c.lineTo(431, bot - 18);
			c.fill();
			c.fillStyle = '#6e4a2e';
			c.fillRect(429, bot - 21, 34, 4);
			for (let i = 0; i < 7; i++) {
				const ang = -Math.PI / 2 + (i - 3) * 0.38;
				leaf(c, 446, bot - 22, ang, 18 + (3 - Math.abs(i - 3)) * 5, i % 2 ? '#4a6634' : '#5c7a3e');
			}
			// wall TV (its picture moves)
			c.fillStyle = '#2a2a2a';
			c.fillRect(444, 98, 4, 10);
			bezel(c, 422, 62, 48, 32, '#0b0d10');
			// the low sun coming in through a barred slit window, falling on the lockers
			duskWindow(c, 198, 44, 40, 38, bot);
			break;
		}
		case 'war': {
			// the squad banner by the door
			c.fillStyle = '#3a3a34';
			c.fillRect(498, 46, 40, 3);
			c.fillStyle = grad(c, 49, 132, [
				[0, '#5a1410'],
				[1, '#2a0806']
			]);
			c.beginPath();
			c.moveTo(500, 49);
			c.lineTo(536, 49);
			c.lineTo(536, 132);
			c.lineTo(518, 120);
			c.lineTo(500, 132);
			c.fill();
			c.fillStyle = '#e8d8b0';
			c.beginPath();
			c.arc(518, 78, 9, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#5a1410';
			c.fillRect(514, 76, 3, 3);
			c.fillRect(519, 76, 3, 3);
			stencil(c, 'SQUAD', 518, 104, 7, '#e8d8b0', 'center');
			// the big operations screen
			bezel(c, 588, 40, 284, 84, '#04110a');
			c.strokeStyle = 'rgba(150,215,120,0.1)';
			for (let x = 588; x < 872; x += 20) (c.beginPath(), c.moveTo(x + 0.5, 40), c.lineTo(x + 0.5, 124), c.stroke());
			for (let y = 40; y < 124; y += 14) (c.beginPath(), c.moveTo(588, y + 0.5), c.lineTo(872, y + 0.5), c.stroke());
			c.fillStyle = 'rgba(150,215,120,0.24)';
			for (const pts of LAND) {
				c.beginPath();
				pts.forEach(([x, y], i) => (i ? c.lineTo(588 + x, 40 + y) : c.moveTo(588 + x, 40 + y)));
				c.closePath();
				c.fill();
			}
			c.fillStyle = '#1e2a22';
			c.fillRect(590, 128, 280, 10);
			stencil(c, 'OPERATIONS', 600, 136, 8, '#a8cf86');
			// chairs round the table
			chair(c, 640, bot, 1);
			chair(c, 832, bot, -1);
			// sandbags by the door, war-film style
			sandbags(c, 496, bot, 3, 3);
			// clock
			c.fillStyle = '#0c120e';
			round(c, 892, 50, 60, 18, 3);
			c.fill();
			c.strokeStyle = '#2c3a2c';
			c.stroke();
			break;
		}
		case 'heli': {
			// fuel drums
			drum(c, 1052, bot, '#74402a');
			drum(c, 1076, bot, '#5e5a36');
			drum(c, 1064, bot - 30, '#74402a');
			// an oil drum with a fire in it at the roof's edge (the fire is live)
			oilDrum(c, 1394, bot);
			// the pad
			c.fillStyle = '#34342e';
			c.fillRect(1124, bot - 4, 252, 4);
			c.fillStyle = '#4c4c42';
			c.fillRect(1124, bot - 5, 252, 1.5);
			c.strokeStyle = 'rgba(214,176,70,0.85)';
			c.lineWidth = 1.5;
			c.beginPath();
			c.ellipse(1250, bot - 2, 104, 2.4, 0, 0, Math.PI * 2);
			c.stroke();
			c.lineWidth = 1;
			// floodlight mast
			c.fillStyle = sideGrad(c, 1407, 1411, WF.steel);
			c.fillRect(1407, bot - 92, 4, 92);
			c.fillStyle = sideGrad(c, 1396, 1412, WF.steel);
			round(c, 1396, bot - 100, 16, 9, 2);
			c.fill();
			c.fillStyle = 'rgba(255,236,200,0.8)';
			c.fillRect(1397, bot - 92, 14, 1.2);
			break;
		}
		case 'armory': {
			// pegboard with guns
			c.fillStyle = 'rgba(0,0,0,0.4)';
			round(c, 28, 316, 176, 120, 3);
			c.fill();
			c.fillStyle = grad(c, 314, 434, [
				[0, '#6a5034'],
				[1, '#3a2a18']
			]);
			round(c, 26, 314, 176, 120, 3);
			c.fill();
			c.fillStyle = 'rgba(255,230,190,0.3)';
			c.fillRect(28, 314.6, 172, 0.8);
			c.fillStyle = grad(c, 318, 430, [
				[0, '#5a4630'],
				[1, '#3e3020']
			]);
			c.fillRect(30, 318, 168, 112);
			c.fillStyle = 'rgba(0,0,0,0.45)';
			c.fillRect(30, 318, 168, 1.2);
			c.fillRect(30, 318, 1.2, 112);
			for (let y = 322; y < 428; y += 8)
				for (let x = 34; x < 196; x += 8) {
					c.fillStyle = 'rgba(16,10,4,0.55)';
					c.fillRect(x, y, 1.6, 1.6);
					c.fillStyle = 'rgba(255,230,190,0.1)';
					c.fillRect(x, y + 1.6, 1.6, 0.5);
				}
			// corner bolts
			for (const [bx, by] of [
				[29, 317],
				[199, 317],
				[29, 431],
				[199, 431]
			] as const) {
				c.fillStyle = '#9aa2aa';
				c.beginPath();
				c.arc(bx, by, 1.2, 0, Math.PI * 2);
				c.fill();
			}
			gunShape(c, 38, 330, 'rifle');
			gunShape(c, 38, 358, 'sniper');
			gunShape(c, 38, 388, 'shotgun');
			gunShape(c, 132, 330, 'smg');
			gunShape(c, 140, 362, 'pistol');
			gunShape(c, 170, 362, 'pistol');
			gunShape(c, 132, 392, 'smg');
			stencil(c, 'ARMORY', 114, 428, 9, '#d8a060', 'center');
			// the workbench (your gun lies on it)
			armoryBench(c, bot);
			// work lamp
			// a clamp, two arms with springs, joints, a conical shade with its bulb
			c.fillStyle = metal(c, bot - 46, bot - 42, '#4a5058');
			c.fillRect(182, bot - 46, 9, 4);
			c.strokeStyle = '#5a6068';
			c.lineWidth = 1.8;
			c.beginPath();
			c.moveTo(186, bot - 45);
			c.lineTo(194, bot - 70);
			c.lineTo(211, bot - 77);
			c.stroke();
			c.strokeStyle = '#9aa2aa';
			c.lineWidth = 0.6;
			c.beginPath();
			for (let i = 0; i <= 8; i++) c.lineTo(188 + i * 0.8 + (i % 2 ? 1.2 : -0.6), bot - 48 - i * 2.4);
			c.stroke();
			c.lineWidth = 1;
			for (const [jx, jy] of [
				[186, bot - 45],
				[194, bot - 70],
				[211, bot - 77]
			] as const) {
				c.fillStyle = '#2a2d32';
				c.beginPath();
				c.arc(jx, jy, 2, 0, Math.PI * 2);
				c.fill();
				c.fillStyle = '#c8ced4';
				c.beginPath();
				c.arc(jx, jy, 0.8, 0, Math.PI * 2);
				c.fill();
			}
			c.fillStyle = grad(c, bot - 84, bot - 68, [
				[0, '#f0902e'],
				[1, '#8a3a0a']
			]);
			c.beginPath();
			c.moveTo(208, bot - 81);
			c.lineTo(214, bot - 82);
			c.lineTo(224, bot - 76);
			c.lineTo(217, bot - 67);
			c.closePath();
			c.fill();
			c.fillStyle = 'rgba(255,255,255,0.4)';
			c.beginPath();
			c.moveTo(209, bot - 80.6);
			c.lineTo(214, bot - 81.4);
			c.lineTo(222, bot - 76.4);
			c.lineTo(221, bot - 75.6);
			c.fill();
			c.fillStyle = '#fff4c8';
			c.beginPath();
			c.ellipse(220.5, bot - 71.5, 1.6, 4.6, 0.9, 0, Math.PI * 2);
			c.fill();
			// ammo crates (a ledge)
			crate(c, 290, 452, 74, 48, 'AMMO');
			crate(c, 302, 432, 40, 20, '7.62');
			// gun cabinet + extinguisher by the wall
			box(c, 422, 326, 46, 98, sideGrad(c, 422, 468, '#34383a'));
			c.strokeStyle = 'rgba(10,14,14,0.5)';
			c.lineWidth = 0.5;
			c.strokeRect(422.25, 326.25, 45.5, 97.5);
			c.lineWidth = 1;
			c.strokeStyle = 'rgba(255,255,255,0.08)';
			for (let i = 0; i < 9; i++) (c.beginPath(), c.moveTo(426, 330 + i * 10), c.lineTo(464, 340 + i * 10), c.stroke());
			c.fillStyle = '#ff8a2a';
			c.fillRect(424, 372, 2, 10);
			hazard(c, 418, bot - 6, 56, 6);
			extinguisher(c, 444, bot - 4);
			break;
		}
		case 'lab': {
			// monitor bank (pictures move)
			for (let i = 0; i < 3; i++) bezel(c, 504 + i * 50, 306, 42, 32, '#041214');
			c.fillStyle = '#1a2a2c';
			c.fillRect(500, 344, 150, 4);
			// warning sign
			box(c, 520, 362, 112, 16, '#141c1b', 'rgba(134,207,192,0.6)');
			stencil(c, 'AUGMENT LAB', 576, 374, 9, '#9ad4c6', 'center');
			c.fillStyle = '#d0aa48';
			c.beginPath();
			c.moveTo(800, 312);
			c.lineTo(814, 336);
			c.lineTo(786, 336);
			c.fill();
			stencil(c, '!', 800, 334, 14, '#1a1a10', 'center');
			// cables from the tube to the ceiling
			c.strokeStyle = '#0d1a1b';
			c.lineWidth = 3;
			for (const dx of [-20, 0, 18]) {
				c.beginPath();
				c.moveTo(735 + dx, 352);
				c.quadraticCurveTo(735 + dx * 3, 316, 735 + dx * 2, 282);
				c.stroke();
			}
			c.lineWidth = 1;
			// shelf with jars above the catwalk
			c.fillStyle = '#2a3a3c';
			c.fillRect(846, 392, 92, 3);
			break;
		}
		case 'comms': {
			// big sign
			box(c, 1312, 420, 84, 16, '#16161a', 'rgba(176,182,214,0.6)');
			stencil(c, 'UPLINK', 1354, 432, 9, '#c0c4dc', 'center');
			// radar console
			c.fillStyle = grad(c, 410, 500, [
				[0, '#36363c'],
				[1, '#1a1a1e']
			]);
			c.fillRect(1046, 410, 88, 90);
			sideLight(c, 1046, 410, 88, 90);
			c.fillStyle = '#4a4a50';
			c.fillRect(1046, 410, 88, 3);
			bezel(c, 1052, 328, 76, 76, '#04080c');
			for (let i = 0; i < 8; i++) {
				c.fillStyle = ['#d8703a', '#9ccf7a', '#d8b452', '#a0a8d0'][i % 4];
				c.fillRect(1056 + i * 9, 422, 5, 4);
			}
			c.fillStyle = '#0c0b14';
			c.fillRect(1056, 436, 68, 20);
			// desk
			c.fillStyle = grad(c, bot - 42, bot - 34, [
				[0, '#48474c'],
				[1, '#2a2a2e']
			]);
			c.fillRect(1150, bot - 42, 144, 8);
			c.fillStyle = 'rgba(255,215,160,0.2)';
			c.fillRect(1150, bot - 42, 144, 0.7);
			c.fillStyle = '#242428';
			c.fillRect(1156, bot - 34, 40, 34);
			c.fillRect(1284, bot - 34, 6, 34);
			for (let v = 0; v < 3; v++) (c.fillStyle = '#323236'), c.fillRect(1160, bot - 30 + v * 11, 32, 9), (c.fillStyle = '#6a6a70'), c.fillRect(1173, bot - 26 + v * 11, 6, 2);
			// keyboard, mic, mug
			c.fillStyle = '#121120';
			c.fillRect(1200, bot - 46, 40, 4);
			c.fillStyle = '#2a2944';
			c.fillRect(1262, bot - 58, 2, 16);
			c.fillStyle = '#3a3a50';
			round(c, 1258, bot - 64, 10, 8, 3);
			c.fill();
			c.fillStyle = '#d0d0d8';
			round(c, 1276, bot - 52, 9, 10, 2);
			c.fill();
			// office chair
			chair(c, 1196, bot, 1);
			// server racks
			rack(c, 1330, 448, 70, 52);
			rack(c, 1404, 318, 32, 182);
			// cable bundle hanging from the ceiling
			c.strokeStyle = '#0b0a14';
			c.lineWidth = 2;
			for (let i = 0; i < 4; i++) {
				c.beginPath();
				c.moveTo(1300, 290);
				c.quadraticCurveTo(1350 + i * 4, 330 + i * 6, 1410 + i * 5, 318);
				c.stroke();
			}
			c.lineWidth = 1;
			break;
		}
		case 'sim': {
			// the big sign over the room
			box(c, 1846, 300, 148, 18, '#10181c', 'rgba(130,205,224,0.6)');
			stencil(c, 'SIMULATION ROOM', 1920, 313, 10, '#c8e4ea', 'center');
			// two wall screens
			bezel(c, 1712, 330, 96, 56, '#020a12');
			// cat-themed since 2026-11-29 (the user: "byt den till något kattrelaterat"), was HOSTILES: UNDEAD / MODE: WAVES
			stencil(c, 'PURR LEVEL', 1760, 346, 8, '#82cde0', 'center');
			stencil(c, 'MAX', 1760, 364, 12, '#d8e07a', 'center');
			bezel(c, 2140, 330, 96, 56, '#020a12');
			stencil(c, 'MODE', 2188, 346, 8, '#82cde0', 'center');
			stencil(c, 'CUDDLE', 2188, 364, 12, '#e0a4c8', 'center');
			// catwalks with rails over the pods (their decks are the ledges)
			for (const lx of [1560, 2160]) {
				c.fillStyle = '#26343a';
				c.fillRect(lx, 420, 120, 6);
				c.fillStyle = 'rgba(255,196,60,0.5)';
				c.fillRect(lx, 420, 120, 0.8);
				c.fillStyle = '#34474e';
				c.fillRect(lx, 396, 120, 2);
				for (let x = lx + 4; x <= lx + 116; x += 16) c.fillRect(x, 396, 2, 24);
				c.fillRect(lx + 8, 426, 4, bot - 426);
				c.fillRect(lx + 108, 426, 4, bot - 426);
			}
			// stasis pods under the catwalks (what's inside moves: live())
			for (const px of [1590, 1650, 2190, 2250]) {
				c.fillStyle = grad(c, 432, bot, [
					[0, '#1c2a34'],
					[1, '#0c141a']
				]);
				round(c, px - 18, 432, 36, bot - 432, 8);
				c.fill();
				c.fillStyle = '#04121c';
				round(c, px - 13, 438, 26, bot - 446, 6);
				c.fill();
				c.fillStyle = '#2c3e4a';
				c.fillRect(px - 18, bot - 8, 36, 8);
			}
			// the holo pad (the zombies on it are live())
			c.save();
			c.translate(2050, bot - 2);
			c.scale(1, 0.18);
			c.fillStyle = '#0a2230';
			c.beginPath();
			c.arc(0, 0, 70, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = '#6cbcd4';
			c.lineWidth = 4;
			c.stroke();
			c.lineWidth = 1;
			c.restore();
			// emitter in the ceiling
			c.fillStyle = '#1c2a34';
			c.fillRect(2026, 298, 48, 10);
			c.fillStyle = '#82cde0';
			c.fillRect(2034, 308, 32, 2);
			// the control console (the station)
			c.fillStyle = grad(c, bot - 44, bot, [
				[0, '#2a3a40'],
				[1, '#11191d']
			]);
			c.beginPath();
			c.moveTo(1884, bot);
			c.lineTo(1890, bot - 40);
			c.lineTo(1950, bot - 40);
			c.lineTo(1956, bot);
			c.fill();
			c.fillStyle = 'rgba(130,205,224,0.75)';
			c.fillRect(1890, bot - 41, 60, 1.5);
			bezel(c, 1898, bot - 76, 44, 28, '#02101a');
			c.fillStyle = '#1a3442';
			c.fillRect(1918, bot - 48, 4, 8);
			break;
		}
	}
}

/** rough continents on the war room screen (screen units, 284 × 84) */
const LAND: [number, number][][] = [
	[
		[20, 18],
		[60, 12],
		[86, 24],
		[74, 40],
		[52, 44],
		[40, 60],
		[28, 46]
	],
	[
		[66, 50],
		[84, 52],
		[90, 70],
		[78, 82],
		[70, 66]
	],
	[
		[120, 14],
		[150, 10],
		[160, 26],
		[142, 34],
		[124, 30]
	],
	[
		[134, 38],
		[160, 38],
		[166, 60],
		[150, 76],
		[138, 58]
	],
	[
		[164, 12],
		[240, 10],
		[262, 30],
		[230, 46],
		[196, 40],
		[172, 30]
	],
	[
		[226, 58],
		[258, 56],
		[262, 72],
		[234, 74]
	]
];

function leaf(c: Ctx, x: number, y: number, ang: number, len: number, col: string) {
	c.save();
	c.translate(x, y);
	c.rotate(ang);
	c.fillStyle = col;
	c.beginPath();
	c.moveTo(0, 0);
	c.quadraticCurveTo(len * 0.5, -len * 0.18, len, 0);
	c.quadraticCurveTo(len * 0.5, len * 0.18, 0, 0);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.25)';
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(len * 0.9, 0);
	c.stroke();
	c.restore();
}
function chair(c: Ctx, x: number, bot: number, dir: 1 | -1) {
	c.fillStyle = '#1c2220';
	c.fillRect(x - 10, bot - 28, 20, 4);
	c.fillRect(x - dir * 10 - (dir > 0 ? 3 : 0), bot - 52, 3, 26);
	round(c, x - dir * 12 - 3, bot - 54, 6, 22, 2);
	c.fill();
	c.fillRect(x - 1.5, bot - 24, 3, 18);
	c.fillRect(x - 10, bot - 6, 20, 2);
	c.fillStyle = '#0a0a0a';
	c.beginPath();
	c.arc(x - 9, bot - 2, 2, 0, Math.PI * 2);
	c.arc(x + 9, bot - 2, 2, 0, Math.PI * 2);
	c.fill();
}
function drum(c: Ctx, x: number, bot: number, col: string) {
	c.fillStyle = hgrad(c, x - 11, x + 11, [
		[0, litCol(shade(col, 0.15))],
		[0.35, col],
		[1, shadeCol(shade(col, -0.35))]
	]);
	c.fillRect(x - 11, bot - 30, 22, 30);
	c.fillStyle = shade(col, -0.65);
	c.fillRect(x - 11, bot - 22, 22, 2);
	c.fillRect(x - 11, bot - 10, 22, 2);
	c.fillStyle = shade(col, 0.1);
	c.beginPath();
	c.ellipse(x, bot - 30, 11, 2.5, 0, 0, Math.PI * 2);
	c.fill();
}
/** a military crate (2026-11-30: planks, steel corners, rope handles, a stencilled label and lot number) */
function crate(c: Ctx, x: number, y: number, w: number, h: number, label: string) {
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(x + 2, y + 2, w, h);
	c.fillStyle = grad(c, y, y + h, [
		[0, '#6a6040'],
		[0.5, '#504830'],
		[1, '#36321f']
	]);
	c.fillRect(x, y, w, h);
	// planks with gaps, lit on their top edge, some grain
	const ph = h > 30 ? 8 : 6.5;
	for (let yy = y + ph; yy < y + h - 2; yy += ph) {
		c.fillStyle = 'rgba(20,16,6,0.6)';
		c.fillRect(x, yy - 0.5, w, 1);
		c.fillStyle = 'rgba(255,240,190,0.12)';
		c.fillRect(x, yy + 0.5, w, 0.5);
	}
	c.fillStyle = 'rgba(30,24,10,0.3)';
	for (let i = 0; i < Math.round(w / 2.5); i++) c.fillRect(x + rnd(x + i * 3.3) * (w - 8), y + rnd(y + i * 5.9) * h, 4 + rnd(i + w) * 8, 0.45);
	// a frame of battens and steel corner caps with rivets
	c.fillStyle = grad(c, y, y + h, [
		[0, '#7a6e44'],
		[1, '#443c20']
	]);
	c.fillRect(x, y, w, 3);
	c.fillRect(x, y + h - 3, w, 3);
	c.fillRect(x, y, 3.5, h);
	c.fillRect(x + w - 3.5, y, 3.5, h);
	c.fillStyle = 'rgba(255,240,190,0.3)';
	c.fillRect(x, y, w, 0.7);
	for (const cx of [x, x + w - 6])
		for (const cy of [y, y + h - 6]) {
			c.fillStyle = grad(c, cy, cy + 6, [
				[0, '#9aa0a6'],
				[1, '#4a4e54']
			]);
			c.fillRect(cx, cy, 6, 6);
			c.fillStyle = '#2a2c30';
			c.fillRect(cx + 2.5, cy + 2.5, 1, 1);
		}
	// rope handles on the sides (big crates)
	if (h > 30)
		for (const [rx, d] of [
			[x + 3.5, -1],
			[x + w - 3.5, 1]
		] as const) {
			c.strokeStyle = '#c8b078';
			c.lineWidth = 1.4;
			c.beginPath();
			c.moveTo(rx, y + h / 2 - 5);
			c.quadraticCurveTo(rx + d * 5, y + h / 2, rx, y + h / 2 + 5);
			c.stroke();
			c.lineWidth = 1;
			c.fillStyle = '#2a2c30';
			c.fillRect(rx - 1, y + h / 2 - 6, 2, 2);
			c.fillRect(rx - 1, y + h / 2 + 4, 2, 2);
		}
	// the stencil, slightly worn, and a lot number under it
	const fs = Math.min(10, h * 0.45);
	c.globalAlpha = 0.9;
	stencil(c, label, x + w / 2, y + h / 2 + 3, fs, '#dcc07a', 'center');
	c.globalAlpha = 1;
	c.fillStyle = 'rgba(78,70,40,0.55)';
	for (let i = 0; i < 6; i++) c.fillRect(x + w / 2 - fs + rnd(x + i) * fs * 2, y + h / 2 - fs * 0.4 + rnd(y + i) * fs * 0.6, 1.2, 0.6);
	if (h > 30) stencil(c, 'LOT 04-20  ▲ THIS SIDE UP', x + w / 2, y + h - 7, 4, 'rgba(220,192,122,0.55)', 'center');
	sideLight(c, x, y, w, h);
}
/** the armory workbench: a steel-edged top, a vise, a cleaning mat with tools, an ammo can and a hard gun case under it */
function armoryBench(c: Ctx, bot: number) {
	const x0 = 178;
	const x1 = 282;
	const top = bot - 42;
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.fillRect(x0 + 3, top + 4, x1 - x0, 8);
	for (const lx of [x0 + 4, x1 - 10]) {
		c.fillStyle = hgrad(c, lx, lx + 6, [
			[0, '#5a6068'],
			[0.4, '#3a3e44'],
			[1, '#1e2024']
		]);
		c.fillRect(lx, top + 10, 6, 32);
		c.fillStyle = '#16181b';
		c.fillRect(lx - 1, bot - 2, 8, 2);
	}
	c.fillStyle = grad(c, bot - 15, bot - 11, [
		[0, '#4a4e54'],
		[1, '#22252a']
	]);
	c.fillRect(x0 + 4, bot - 15, x1 - x0 - 8, 3);
	// under it: an olive ammo can (lid, latch, carry handle, stencil) and a hard gun case
	const ax = 194;
	c.fillStyle = grad(c, bot - 14, bot, [
		[0, '#6a7040'],
		[1, '#383c1e']
	]);
	round(c, ax, bot - 13, 24, 13, 1.2);
	c.fill();
	c.fillStyle = grad(c, bot - 15, bot - 11, [
		[0, '#7e8650'],
		[1, '#4a4e2a']
	]);
	round(c, ax - 1, bot - 15, 26, 4, 1);
	c.fill();
	c.fillStyle = '#2a2c1a';
	c.fillRect(ax + 21, bot - 13, 3, 6);
	c.strokeStyle = '#2a2c30';
	c.lineWidth = 1.4;
	c.beginPath();
	c.moveTo(ax + 7, bot - 15);
	c.lineTo(ax + 8, bot - 18);
	c.lineTo(ax + 16, bot - 18);
	c.lineTo(ax + 17, bot - 15);
	c.stroke();
	c.lineWidth = 1;
	stencil(c, '5.56', ax + 11, bot - 4, 5, 'rgba(255,230,140,0.8)', 'center');
	c.fillStyle = 'rgba(255,255,255,0.25)';
	c.fillRect(ax, bot - 14.6, 24, 0.6);
	const gx = 224;
	c.fillStyle = grad(c, bot - 10, bot, [
		[0, '#3a3e44'],
		[1, '#16181b']
	]);
	round(c, gx, bot - 10, 44, 10, 2.5);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(gx + 1, bot - 5.4, 42, 0.8);
	for (const lx of [gx + 6, gx + 34]) {
		c.fillStyle = metal(c, bot - 7, bot - 3, '#8a9098');
		c.fillRect(lx, bot - 7, 4, 3.4);
	}
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(gx + 2.5, bot - 9.6, 39, 0.6);
	for (let i = 0; i < 4; i++) c.fillRect(gx + 14 + i * 4.5, bot - 8.6, 2.6, 2.4);
	// the top: steel-edged wood, a green cleaning mat with a rod, a brush and an oil can on it
	c.fillStyle = grad(c, top, top + 10, [
		[0, '#9a7a4e'],
		[0.25, '#7a5a38'],
		[1, '#3e2a18']
	]);
	round(c, x0, top, x1 - x0, 10, 1.2);
	c.fill();
	c.fillStyle = metal(c, top + 7, top + 10, '#5a6068');
	c.fillRect(x0, top + 7.6, x1 - x0, 2.4);
	c.fillStyle = 'rgba(255,240,210,0.45)';
	c.fillRect(x0 + 1, top + 0.4, x1 - x0 - 2, 0.7);
	c.fillStyle = '#1e4a32';
	c.fillRect(214, top - 1, 46, 1.4);
	c.fillStyle = '#2e6a48';
	c.fillRect(214, top - 1, 46, 0.5);
	c.fillStyle = metal(c, top - 2.4, top - 1, '#b8a060');
	c.fillRect(218, top - 2.4, 22, 1.2);
	c.fillStyle = '#c8261a';
	c.fillRect(216, top - 3, 3, 2.4);
	c.fillStyle = '#e0d0a0';
	c.fillRect(244, top - 2.4, 8, 1.2);
	c.fillStyle = '#2a2c30';
	c.fillRect(250, top - 3, 3, 2);
	const ox = 200;
	c.fillStyle = metal(c, top - 8, top, '#c89a30');
	round(c, ox, top - 7, 6, 7, 1);
	c.fill();
	c.strokeStyle = '#8a6a20';
	c.beginPath();
	c.moveTo(ox + 3, top - 7);
	c.lineTo(ox + 6, top - 12);
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.4)';
	c.fillRect(ox + 1, top - 6, 0.7, 5);
	// the vise on the right end
	const vx = 264;
	c.fillStyle = metal(c, top - 9, top, '#4a5058');
	round(c, vx, top - 9, 16, 9, 1);
	c.fill();
	c.fillStyle = '#2a4a8a';
	round(c, vx + 1, top - 8, 14, 4.4, 0.8);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.fillRect(vx + 7.6, top - 9, 0.8, 9);
	c.fillStyle = metal(c, top - 6, top - 3, '#9aa0a6');
	c.fillRect(vx + 16, top - 6, 6, 2);
	c.fillRect(vx + 21, top - 11, 1.6, 12);
	c.fillStyle = 'rgba(255,255,255,0.4)';
	c.fillRect(vx + 1, top - 8.8, 14, 0.5);
}
/** a fire extinguisher on its wall bracket: red body with a shine, a label, the valve, its hose and nozzle */
function extinguisher(c: Ctx, x: number, bot: number) {
	const top = bot - 32;
	c.fillStyle = '#2a2c30';
	c.fillRect(x - 7, top + 8, 14, 2);
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.ellipse(x + 1.5, bot, 8, 1.4, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = hgrad(c, x - 6, x + 6, [
		[0, '#d0583e'],
		[0.3, '#b03a28'],
		[0.6, '#902c1e'],
		[1, '#3a1a16']
	]);
	round(c, x - 6, top, 12, 32, 4);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.55)';
	c.fillRect(x - 3.6, top + 3, 1, 26);
	c.fillStyle = '#e8e4d8';
	c.fillRect(x - 5, top + 13, 10, 9);
	c.fillStyle = '#c8261a';
	c.fillRect(x - 3.6, top + 14.6, 7, 1.2);
	c.fillStyle = 'rgba(40,40,40,0.7)';
	c.fillRect(x - 3.6, top + 17, 6, 0.6);
	c.fillRect(x - 3.6, top + 18.6, 4, 0.6);
	c.fillRect(x - 3.6, top + 20, 5, 0.6);
	// valve, gauge, handle
	c.fillStyle = metal(c, top - 6, top, '#5a5e64');
	c.fillRect(x - 2.5, top - 5, 5, 5);
	c.fillStyle = '#e8e4d8';
	c.beginPath();
	c.arc(x - 4.5, top - 2.5, 2, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#3ac860';
	c.fillRect(x - 4.6, top - 3.6, 0.6, 1.4);
	c.fillStyle = '#1e2024';
	c.fillRect(x - 2, top - 8, 9, 1.6);
	c.fillRect(x - 1, top - 6.6, 7, 1.2);
	// the hose curling round to the nozzle clipped on the side
	c.strokeStyle = '#1a1c1f';
	c.lineWidth = 1.8;
	c.beginPath();
	c.moveTo(x + 2.5, top - 3);
	c.quadraticCurveTo(x + 10, top - 2, x + 9, top + 10);
	c.lineTo(x + 8.4, top + 20);
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = '#2a2c30';
	c.beginPath();
	c.moveTo(x + 7, top + 19);
	c.lineTo(x + 10, top + 19);
	c.lineTo(x + 10.6, top + 25);
	c.lineTo(x + 6.4, top + 25);
	c.fill();
}
function rack(c: Ctx, x: number, y: number, w: number, h: number) {
	c.fillStyle = sideGrad(c, x, x + w, '#28282e');
	c.fillRect(x, y, w, h);
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
	c.fillStyle = 'rgba(255,215,160,0.18)';
	c.fillRect(x, y, w, 0.8);
	for (let yy = y + 5; yy < y + h - 4; yy += 8) {
		c.fillStyle = '#0a0a12';
		c.fillRect(x + 3, yy, w - 6, 6);
		c.fillStyle = 'rgba(255,255,255,0.06)';
		c.fillRect(x + 3, yy, w - 6, 1);
	}
}
// the guns on the armory wall (2026-11-30: redrawn from flat silhouettes into shaded guns with real parts; our own designs)
type GunPart = [number, number][];
function gunPoly(c: Ctx, pts: GunPart, fill: string | CanvasGradient, dx = 0, dy = 0) {
	c.fillStyle = fill;
	c.beginPath();
	for (const [px, py] of pts) c.lineTo(px + dx, py + dy);
	c.closePath();
	c.fill();
}
function metal(c: Ctx, y0: number, y1: number, base = '#3a3f46') {
	return grad(c, y0, y1, [
		[0, shade(base, 0.45)],
		[0.3, base],
		[1, shade(base, -0.6)]
	]);
}
function gunHook(c: Ctx, x: number, y: number) {
	// a peg-board J hook: its stem goes into the board behind the gun, the tip curls up just under the gun
	c.fillStyle = 'rgba(10,6,2,0.45)';
	c.fillRect(x + 0.8, y - 3, 1.6, 6);
	c.strokeStyle = '#9aa2aa';
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(x, y - 4);
	c.lineTo(x, y + 1.6);
	c.quadraticCurveTo(x, y + 3.2, x + 2.2, y + 2.2);
	c.lineTo(x + 2.4, y + 0.8);
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = 'rgba(255,255,255,0.6)';
	c.fillRect(x - 0.5, y - 1, 0.5, 2.4);
}
function gunShape(c: Ctx, x: number, y: number, kind: 'rifle' | 'sniper' | 'shotgun' | 'smg' | 'pistol') {
	const P = (pts: GunPart): GunPart => pts.map(([a, b]) => [x + a, y + b]);
	const parts: [GunPart, string | CanvasGradient][] = [];
	const R = (a: number, b: number, w: number, h: number): GunPart => P([
		[a, b],
		[a + w, b],
		[a + w, b + h],
		[a, b + h]
	]);
	const tan = (y0: number, y1: number) => metal(c, y + y0, y + y1, '#a88a5a');
	const wood = (y0: number, y1: number) =>
		grad(c, y + y0, y + y1, [
			[0, '#c07a40'],
			[0.4, '#8a4a20'],
			[1, '#4a220c']
		]);
	const gm = (y0: number, y1: number, base?: string) => metal(c, y + y0, y + y1, base);
	const details: (() => void)[] = [];
	const hooks: [number, number][] = [];
	if (kind === 'pistol') {
		parts.push([R(0, 0, 18, 5.5), gm(0, 5.5, '#4a4f56')]); // slide
		parts.push([P([[1, 5], [17, 5], [17, 7.5], [8, 7.5], [7.5, 8], [2.5, 8]]), gm(5, 8, '#22252a')]); // frame
		parts.push([P([[2.5, 7.5], [7.5, 7.5], [6.5, 16], [1, 16], [0.5, 15]]), gm(7, 16, '#1e2024')]); // grip
		parts.push([R(18, 1.6, 1.4, 2.4), gm(1, 4, '#2a2d32')]); // muzzle
		details.push(() => {
			c.fillStyle = 'rgba(0,0,0,0.6)';
			for (let i = 0; i < 4; i++) c.fillRect(x + 1.5 + i * 1.2, y + 1, 0.5, 3.6);
			c.fillRect(x + 9, y + 1.4, 4, 1.4);
			c.fillStyle = 'rgba(255,255,255,0.08)';
			for (let i = 0; i < 4; i++) c.fillRect(x + 1.5, y + 9 + i * 1.6, 4.5, 0.5);
			c.strokeStyle = '#1a1c1f';
			c.beginPath();
			c.moveTo(x + 8, y + 7.5);
			c.quadraticCurveTo(x + 8.5, y + 11, x + 12, y + 10.5);
			c.lineTo(x + 13, y + 7.5);
			c.stroke();
			c.fillStyle = '#ffcf40';
			c.fillRect(x + 16.5, y - 0.8, 1, 0.9);
		});
		hooks.push([12, 7.5]);
	} else if (kind === 'rifle') {
		parts.push([P([[0, 2], [18, 1.5], [18, 7.5], [7, 8.5], [0, 12]]), tan(1, 12)]); // stock
		parts.push([R(0, 2, 1.6, 10), gm(2, 12, '#1e2024')]); // butt pad
		parts.push([R(16, 2.2, 4, 4), gm(2, 6)]); // buffer tube
		parts.push([R(18, 0, 26, 7), gm(0, 7)]); // upper
		parts.push([R(23, 6, 19, 3.5), gm(6, 10, '#2e3238')]); // lower
		parts.push([P([[27, 9], [32, 9], [30.5, 18], [25.5, 18]]), tan(9, 18)]); // grip
		parts.push([P([[38.5, 9], [44.5, 9], [47, 20], [41, 21]]), gm(9, 21, '#26292e')]); // mag
		parts.push([R(44, 0.4, 22, 6.4), tan(0, 7)]); // handguard
		parts.push([R(66, 2.4, 9, 2), gm(2, 4.5)]); // barrel
		parts.push([R(73, 1.6, 4.6, 3.6), gm(1, 5.5, '#2a2d32')]); // muzzle brake
		parts.push([R(19, -1.6, 46, 1.6), gm(-1.6, 0, '#2a2d32')]); // top rail
		parts.push([P([[61, -1.6], [63, -1.6], [63, -5], [62, -5]]), gm(-5, -1, '#2a2d32')]); // front sight
		parts.push([R(21, -4.6, 5, 3), gm(-5, -1, '#2a2d32')]); // rear sight
		details.push(() => {
			c.fillStyle = 'rgba(0,0,0,0.55)';
			c.fillRect(x + 30, y + 2, 6, 2.4);
			for (let i = 0; i < 4; i++) c.fillRect(x + 47 + i * 4.6, y + 2.4, 2.6, 1.6);
			for (let i = 0; i < 12; i++) c.fillRect(x + 20 + i * 3.8, y - 1.6, 1.4, 0.7);
			for (let i = 0; i < 3; i++) c.fillRect(x + 74 + i * 1.3, y + 2.4, 0.5, 2);
			c.fillStyle = 'rgba(255,255,255,0.12)';
			for (let i = 0; i < 4; i++) c.fillRect(x + 40 + i * 0.4, y + 11 + i * 2.4, 5, 0.5);
			c.strokeStyle = '#1a1c1f';
			c.beginPath();
			c.moveTo(x + 32, y + 9.5);
			c.quadraticCurveTo(x + 32.5, y + 13, x + 36, y + 12.6);
			c.lineTo(x + 38.5, y + 10);
			c.stroke();
			c.fillStyle = '#c8261a';
			c.fillRect(x + 25, y + 7, 1.2, 1.2);
		});
		hooks.push([21, 6.2], [56, 6.8]);
	} else if (kind === 'sniper') {
		const od = '#5a6038';
		parts.push([P([[0, 1], [6, 0.5], [26, 2], [26, 8], [16, 8.6], [10, 12], [3, 12], [0, 11]]), gm(0, 12, od)]); // stock with a thumbhole
		parts.push([R(0, 1, 1.8, 11), gm(1, 12, '#1e2024')]); // pad
		parts.push([R(26, 1, 24, 7), gm(1, 8, '#33373d')]); // action
		parts.push([P([[30, 8], [35, 8], [33.5, 15], [29, 15]]), gm(8, 15, od)]); // grip
		parts.push([R(39, 8, 6, 5), gm(8, 13, '#26292e')]); // box mag
		parts.push([R(50, 1.4, 22, 6), gm(1, 8, od)]); // forend
		parts.push([R(72, 3, 18, 1.8), gm(3, 5)]); // long barrel
		parts.push([R(88, 2.2, 5, 3.4), gm(2, 6, '#2a2d32')]); // muzzle
		parts.push([P([[58, 7.4], [76, 9.5], [76, 10.5], [58, 8.6]]), gm(7, 10, '#2a2d32')]); // folded bipod
		// scope: rings, tube, bells
		parts.push([R(38, -2, 2.2, 3), gm(-2, 1, '#2a2d32')]);
		parts.push([R(56, -2, 2.2, 3), gm(-2, 1, '#2a2d32')]);
		parts.push([P([[34, -7.5], [38, -6.5], [56, -6.5], [61, -8], [63, -8], [63, -1.4], [61, -1.4], [56, -3], [38, -3], [34, -2]]), gm(-8, -1, '#2e3238')]);
		parts.push([R(45.5, -9, 3.4, 2.6), gm(-9, -6, '#2a2d32')]); // turret
		details.push(() => {
			c.fillStyle = '#3a8ad0';
			c.fillRect(x + 62, y - 7.2, 1, 5);
			c.fillStyle = 'rgba(255,255,255,0.75)';
			c.fillRect(x + 62.2, y - 6.6, 0.6, 1.2);
			c.fillStyle = 'rgba(0,0,0,0.55)';
			round(c, x + 11, y + 6.2, 6, 3.2, 1.5);
			c.fill();
			c.fillRect(x + 32, y + 2.4, 7, 2);
			for (let i = 0; i < 3; i++) c.fillRect(x + 89 + i * 1.3, y + 2.6, 0.5, 2.4);
			// the bolt handle with its knob
			c.strokeStyle = '#4a4f56';
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(x + 34, y + 3);
			c.lineTo(x + 31, y + 7.5);
			c.stroke();
			c.fillStyle = '#5a5f66';
			c.beginPath();
			c.arc(x + 30.6, y + 8, 1.3, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = '#1a1c1f';
			c.beginPath();
			c.moveTo(x + 35, y + 8.5);
			c.quadraticCurveTo(x + 35.5, y + 11.5, x + 38.5, y + 11);
			c.stroke();
		});
		hooks.push([47, 8], [64, 7.4]);
	} else if (kind === 'shotgun') {
		parts.push([P([[0, 3], [20, 1], [24, 2], [24, 7], [18, 8], [8, 10.5], [0, 13]]), wood(1, 13)]); // wooden stock
		parts.push([R(0, 3, 1.8, 10), gm(3, 13, '#1e2024')]);
		parts.push([R(24, 0.5, 20, 7.5), gm(0, 8)]); // receiver
		parts.push([P([[27, 7.5], [33, 7.5], [32, 10], [28, 10]]), gm(7, 10)]);
		parts.push([R(44, 1, 40, 2.4), gm(1, 3.5)]); // barrel
		parts.push([R(44, 3.8, 34, 2.4), gm(3.8, 6.2, '#2e3238')]); // tube magazine
		parts.push([R(52, 3, 18, 5.4), wood(3, 8.4)]); // pump
		parts.push([R(78, 3.6, 3, 2.8), gm(3, 6.5, '#2a2d32')]); // tube cap
		details.push(() => {
			c.fillStyle = 'rgba(0,0,0,0.45)';
			for (let i = 0; i < 6; i++) c.fillRect(x + 54 + i * 2.6, y + 3.4, 0.7, 4.6);
			c.fillRect(x + 30, y + 2, 8, 2.4);
			c.fillStyle = '#ffd23b';
			c.fillRect(x + 82.5, y + 0.2, 1, 0.8);
			c.fillStyle = 'rgba(255,220,180,0.25)';
			c.fillRect(x + 4, y + 4.5, 16, 0.6);
			c.strokeStyle = '#1a1c1f';
			c.beginPath();
			c.moveTo(x + 33, y + 8);
			c.quadraticCurveTo(x + 34, y + 11.5, x + 37.5, y + 11);
			c.lineTo(x + 39, y + 8);
			c.stroke();
			// shells in the side saddle
			for (let i = 0; i < 4; i++) {
				c.fillStyle = '#c8261a';
				c.fillRect(x + 25 + i * 3.4, y + 1.2, 2.4, 3.2);
				c.fillStyle = '#e0b040';
				c.fillRect(x + 25 + i * 3.4, y + 4.4, 2.4, 1);
			}
		});
		hooks.push([47, 6.2], [74, 6.2]);
	} else {
		// smg: a wire stock, a compact body, a long straight mag, a can on the muzzle
		parts.push([R(12, 0, 22, 7), gm(0, 7)]); // receiver
		parts.push([P([[17, 6.5], [22, 6.5], [20.5, 15], [16, 15]]), gm(6, 15, '#26292e')]); // grip
		parts.push([P([[25.5, 6.5], [29.5, 6.5], [30.5, 20], [26.5, 20]]), gm(6, 20, '#22252a')]); // mag
		parts.push([R(34, 1, 6, 4.6), gm(1, 6)]); // barrel shroud
		parts.push([R(40, 0.4, 13, 5.8), gm(0, 6.2, '#2a2d32')]); // suppressor
		parts.push([R(14, -1.6, 18, 1.6), gm(-1.6, 0, '#2a2d32')]); // rail
		parts.push([R(18, -5, 8, 3.6), gm(-5, -1.4, '#22252a')]); // red dot
		details.push(() => {
			c.strokeStyle = '#4a4f56';
			c.lineWidth = 1.2;
			c.beginPath();
			c.moveTo(x + 12, y + 1.5);
			c.lineTo(x + 1, y + 2);
			c.lineTo(x + 1, y + 10);
			c.lineTo(x + 12, y + 5.5);
			c.stroke();
			c.lineWidth = 1;
			c.fillStyle = '#1e2024';
			c.fillRect(x, y + 1.4, 2, 9.4);
			c.fillStyle = 'rgba(0,0,0,0.55)';
			c.fillRect(x + 22, y + 1.6, 5, 2);
			for (let i = 0; i < 3; i++) c.fillRect(x + 43 + i * 3.4, y + 0.4, 0.6, 5.8);
			for (let i = 0; i < 5; i++) c.fillRect(x + 15 + i * 3.6, y - 1.6, 1.4, 0.7);
			c.fillStyle = '#ff3b2f';
			c.fillRect(x + 24.6, y - 4, 1, 1.4);
			c.strokeStyle = '#1a1c1f';
			c.beginPath();
			c.moveTo(x + 22, y + 7);
			c.quadraticCurveTo(x + 22.5, y + 10, x + 25.5, y + 9.5);
			c.stroke();
		});
		hooks.push([14, 7], [37, 5.6]);
	}
	// shadow on the board, then the parts, a lit top edge on each, then the small details and the hooks over them
	for (const [hx, hy] of hooks) gunHook(c, x + hx, y + hy);
	for (const [pts] of parts) gunPoly(c, pts, 'rgba(10,6,2,0.45)', 1.6, 2);
	for (const [pts, fill] of parts) gunPoly(c, pts, fill);
	c.fillStyle = 'rgba(255,255,255,0.22)';
	for (const [pts] of parts) {
		const ys = pts.map((p) => p[1]);
		const top = Math.min(...ys);
		const xs = pts.filter((p) => p[1] - top < 0.6).map((p) => p[0]);
		if (xs.length >= 2) c.fillRect(Math.min(...xs) + 0.3, top, Math.max(...xs) - Math.min(...xs) - 0.6, 0.5);
	}
	for (const d of details) d();
}

// ---------------------------------------------------------------------------------------------------------------------
// the building: slabs, ceilings, pipes, walls with doors

function structure(c: Ctx) {
	// roof over the top floor (the helipad is open sky)
	c.fillStyle = grad(c, -40, CEILS[0], [
		[0, '#1c1d19'],
		[1, '#3a3b33']
	]);
	c.fillRect(0, -40, 960, CEILS[0] + 40);
	c.fillRect(HQ_W, -40, FLOOR_W[0] - HQ_W, CEILS[0] + 40);
	c.fillStyle = '#4c4c42';
	c.fillRect(0, CEILS[0] - 2, 960, 2);
	c.fillRect(HQ_W, CEILS[0] - 2, FLOOR_W[0] - HQ_W, 2);
	slab(FLOORS[0], CEILS[1], c);
	slab(FLOORS[1], FLOORS[1] + 80, c);
	// pipes and cable trays under the ceilings
	pipe(c, 0, 960, CEILS[0] + 4, 7, '#5c5d52');
	pipe(c, 0, 960, CEILS[0] + 13, 5, '#6a3826');
	pipe(c, HQ_W, FLOOR_W[0], CEILS[0] + 4, 7, '#5c5d52');
	pipe(c, 0, FLOOR_W[1], CEILS[1] + 3, 7, '#5c5d52');
	pipe(c, 0, FLOOR_W[1], CEILS[1] + 12, 4, '#3c5258');
	valve(c, 290, CEILS[0] + 7);
	valve(c, 640, CEILS[1] + 6);
	valve(c, 1180, CEILS[1] + 6);
	// floor surfaces (a strip seen from just above)
	for (const r of ROOMS) floorTop(c, r);
	// walls between rooms, each with a door and a sign naming the room behind it
	for (const f of [0, 1] as const)
		for (const wx of WALLS_AT[f]) {
			const top = f === 0 && (wx === 960 || wx === HQ_W) ? -40 : CEILS[f];
			const bot = FLOORS[f];
			const doorTop = bot - 124;
			// a concrete pillar, lit on its left face, teal on its right
			c.fillStyle = sideGrad(c, wx - 10, wx + 10, '#34352e');
			c.fillRect(wx - 10, top, 20, doorTop - top);
			c.fillStyle = 'rgba(10,14,14,0.35)';
			for (let y = top + 30; y < doorTop - 8; y += 46) c.fillRect(wx - 10, y, 20, 1);
			// the doorway: a dark gap, a steel frame, hazard edges
			c.fillStyle = 'rgba(8,10,10,0.4)';
			c.fillRect(wx - 10, doorTop, 20, bot - doorTop);
			c.fillStyle = sideGrad(c, wx - 13, wx + 13, WF.steel);
			c.fillRect(wx - 13, doorTop - 6, 26, 6);
			c.fillStyle = litCol(WF.steelDark);
			c.fillRect(wx - 13, doorTop, 4, bot - doorTop);
			c.fillStyle = shadeCol(WF.steelDark);
			c.fillRect(wx + 9, doorTop, 4, bot - doorTop);
			c.fillStyle = 'rgba(255,215,160,0.2)';
			c.fillRect(wx - 13, doorTop, 0.8, bot - doorTop);
			hazard(c, wx - 13, doorTop - 6, 26, 3);
		}
	// the outer walls
	c.fillStyle = hgrad(c, -60, 10, [
		[0, '#0d0e0c'],
		[1, '#22241f']
	]);
	c.fillRect(-60, -40, 70, 640);
	c.fillRect(FLOOR_W[1] - 6, CEILS[1] - 34, 66, 420);
	c.fillRect(FLOOR_W[0] - 6, -40, 66, FLOORS[0] + 44);
}
/** the signs naming the room behind each door, one each side, and a small amber lamp over the door */
function doorSigns(c: Ctx, names: Partial<Record<RoomId, string>>) {
	for (const f of [0, 1] as const)
		for (const wx of WALLS_AT[f]) {
			const doorTop = FLOORS[f] - 124;
			const left = ROOMS.find((r) => r.floor === f && r.x1 === wx);
			const right = ROOMS.find((r) => r.floor === f && r.x0 === wx);
			const sy = doorTop - 22;
			if (left && right) {
				doorSign(c, wx - 16, sy, (names[right.id] ?? '').toUpperCase(), 'right', f);
				doorSign(c, wx + 16, sy, (names[left.id] ?? '').toUpperCase(), 'left', f);
			}
			c.fillStyle = WF.steelDark;
			c.fillRect(wx - 4, doorTop - 13, 8, 2);
			c.fillStyle = '#ffb44a';
			c.beginPath();
			c.arc(wx, doorTop - 11, 2.6, Math.PI, 0);
			c.fill();
			glow(c, wx, doorTop - 11, 12, '#ff9a3a', 0.28);
		}
}
function doorSign(c: Ctx, x: number, y: number, text: string, align: 'left' | 'right', f: 0 | 1) {
	if (!text.trim()) return;
	c.font = `700 8px ${WF_FONT}`;
	// the arrow is drawn as a little triangle: Bahnschrift has no ◀ ▶, and the fallback font's glyph ran into the
	// first letter ("◀ V/AR ROOM")
	const AR = 9;
	const w = c.measureText(text).width + 10 + AR;
	// in the basement the ladders run past the signs: step round them
	const lad = f === 1 ? LADDERS.find((lx) => (align === 'left' ? lx + 22 > x && lx - 22 < x + w : lx - 22 < x && lx + 22 > x - w)) : undefined;
	if (lad !== undefined) x = align === 'left' ? lad + 24 : lad - 24;
	const bx = align === 'left' ? x : x - w;
	warSign(c, bx, y, w, text, align === 'left' ? x + 5 + AR : x - 5 - AR, align);
	const ax = align === 'left' ? x + 5 : x - 5;
	const d = align === 'left' ? 1 : -1;
	c.fillStyle = '#ffc43c';
	c.beginPath();
	c.moveTo(ax, y - 2.6);
	c.lineTo(ax + d * 5.5, y - 5.6);
	c.lineTo(ax + d * 5.5, y + 0.4);
	c.closePath();
	c.fill();
}
function valve(c: Ctx, x: number, y: number) {
	c.strokeStyle = '#8a3020';
	c.lineWidth = 2;
	c.beginPath();
	c.arc(x, y + 10, 6, 0, Math.PI * 2);
	c.moveTo(x - 6, y + 10);
	c.lineTo(x + 6, y + 10);
	c.moveTo(x, y + 4);
	c.lineTo(x, y + 16);
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = '#444';
	c.fillRect(x - 1, y, 2, 5);
}
function slab(y0: number, y1: number, c: Ctx) {
	c.fillStyle = grad(c, y0, y1, [
		[0, '#4a4a40'],
		[0.25, '#2f302a'],
		[1, '#1a1b17']
	]);
	const sw = FLOOR_W[1];
	c.fillRect(0, y0, sw, y1 - y0);
	for (let i = 0; i < 420; i++) {
		c.fillStyle = rnd(i + y0) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)';
		c.fillRect(rnd(i * 3 + y0) * sw, y0 + 8 + rnd(i * 5 + y0) * (y1 - y0 - 10), 1.5, 1.5);
	}
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let x = 0; x < sw; x += 120) c.fillRect(x, y0 + 8, 1, y1 - y0 - 8);
}
function floorTop(c: Ctx, r: Room) {
	const rw = roomW(r);
	const y = FLOORS[r.floor];
	const col: Record<RoomId, [string, string]> = {
		locker: ['#4a4a3c', '#2a2b22'],
		war: ['#4c4e46', '#2c2e28'],
		heli: ['#4c4b42', '#2a2a24'],
		armory: ['#4e473c', '#2e2a22'],
		lab: ['#5e6662', '#323a38'],
		comms: ['#3a3940', '#202024'],
		sim: ['#1e2c32', '#0e171b'],
		workshop: ['#4a4038', '#2a241e'],
		gym: ['#2a2a2e', '#18181b'],
		barber: ['#3a3634', '#1c1a19'],
		dealer: ['#4a5262', '#1a1d24'],
		garage: ['#4a4844', '#1e1c1a'],
		pgarage: ['#46443e', '#201e1a'],
		club: ['#4a3e36', '#221a16']
	};
	const [a, b] = col[r.id];
	c.fillStyle = grad(c, y, y + 8, [
		[0, a],
		[1, b]
	]);
	c.fillRect(r.x0, y, rw, 8);
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.fillRect(r.x0, y, rw, 1);
	if (r.id === 'war') {
		// diamond plate
		c.fillStyle = 'rgba(255,255,255,0.08)';
		for (let x = r.x0 + 2; x < r.x1; x += 8) c.fillRect(x, y + 2 + ((x / 8) % 2) * 3, 4, 1);
	} else if (r.id === 'lab') {
		c.fillStyle = 'rgba(0,0,0,0.25)';
		for (let x = r.x0; x < r.x1; x += 24) c.fillRect(x, y, 1, 8);
		c.fillStyle = '#1a2224';
		c.fillRect(r.x0 + 300, y + 2, 30, 4);
	} else if (r.id === 'heli') {
		c.fillStyle = 'rgba(214,176,70,0.75)';
		for (let x = r.x0 + 10; x < r.x1; x += 30) c.fillRect(x, y + 3, 14, 1.5);
	} else if (r.id === 'armory') {
		c.fillStyle = 'rgba(196,154,54,0.7)';
		c.fillRect(r.x0, y + 5, rw, 1.5);
	} else if (r.id === 'locker') {
		c.fillStyle = 'rgba(0,0,0,0.2)';
		for (let x = r.x0; x < r.x1; x += 32) c.fillRect(x, y, 1, 8);
	} else if (r.id === 'sim') {
		c.fillStyle = 'rgba(110,200,225,0.22)';
		for (let x = r.x0; x < r.x1; x += 24) c.fillRect(x, y, 1, 8);
		c.fillRect(r.x0, y + 4, rw, 1);
	} else if (r.id === 'workshop') {
		// oil stains in the workshop, steel in the vault
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.beginPath();
		c.ellipse(1690, y + 4, 26, 2, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#3a3e44';
		c.fillRect(2040, y, r.x1 - 2040, 8);
		c.fillStyle = 'rgba(255,255,255,0.14)';
		c.fillRect(2040, y, r.x1 - 2040, 1);
	}
	stillFloor(c, r, deco);
}
function vignette(c: Ctx, r: Room) {
	const rw = roomW(r);
	const top = r.id === 'heli' ? -40 : CEILS[r.floor];
	const bot = FLOORS[r.floor];
	const cx = r.x0 + rw / 2;
	const cy = (top + bot) / 2;
	const g = c.createRadialGradient(cx, cy, 60, cx, cy, Math.max(rw * 0.62, (bot - top) * 0.9));
	g.addColorStop(0, 'rgba(0,0,0,0)');
	g.addColorStop(1, r.id === 'heli' ? 'rgba(10,4,2,0.2)' : (OWN.has(r.id) ? 'rgba(10,4,2,0.36)' : 'rgba(10,4,2,0.5)'));
	c.fillStyle = g;
	c.fillRect(r.x0, top, rw, bot - top);
}
/** the lamps in a room's ceiling: a steel hood (lit on the left), its rod, the glowing tube */
function lampFixtures(c: Ctx, r: Room) {
	for (const l of LAMPS)
		if (l.room === r.id && l.room !== 'pgarage') {
			// (the private garage hangs its own tube light)
			const y = CEILS[l.f];
			c.fillStyle = WF.steelDark;
			c.fillRect(l.x - 1, y + 2, 2, 16);
			c.beginPath();
			c.moveTo(l.x - 14, y + 17);
			c.lineTo(l.x + 14, y + 17);
			c.lineTo(l.x + 21, y + 24);
			c.lineTo(l.x - 21, y + 24);
			c.closePath();
			c.fillStyle = sideGrad(c, l.x - 21, l.x + 21, WF.steel);
			c.fill();
			c.fillStyle = 'rgba(255,215,160,0.25)';
			c.fillRect(l.x - 14, y + 17, 28, 0.6);
			c.fillStyle = l.col;
			c.fillRect(l.x - 16, y + 24, 32, 2);
			c.fillStyle = 'rgba(255,250,235,0.7)';
			c.fillRect(l.x - 12, y + 24.4, 24, 0.8);
		}
}

/**
 * A GPT-painted hologram (roomPics.ts 'sim-…': glow on black turned into alpha), feet at (x, y), h units tall:
 * added as light, breathing a touch, a soft flicker and now and then a sideways glitch, a scan band sweeping up.
 */
function holoSprite(c: Ctx, img: HTMLImageElement, x: number, y: number, h: number, a: number, t: number, face: 1 | -1, tilt: number) {
	const w = (h * img.naturalWidth) / img.naturalHeight;
	const breathe = 1 + Math.sin(t * 1.6) * 0.012;
	const glitch = Math.sin(t * 7.3) > 0.985 ? Math.sin(t * 91) * 1.5 : 0;
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.translate(x + glitch, y);
	c.rotate(tilt);
	c.scale(face, breathe);
	c.globalAlpha = Math.max(0, Math.min(1, a * (0.86 + 0.14 * Math.sin(t * 23) * Math.sin(t * 5))));
	c.drawImage(img, -w / 2, -h, w, h);
	// a brighter scan band sweeping up through it
	const band = -((t * 0.45) % 1) * h * 1.3 + h * 0.15;
	c.beginPath();
	c.rect(-w / 2, band - 3, w, 3);
	c.clip();
	c.globalAlpha *= 0.45;
	c.drawImage(img, -w / 2, -h, w, h);
	c.restore();
}

/**
 * A see-through cyan hologram cat, origin at its feet, facing right (2026-11-29, the user: the simulation room's
 * holograms should be "en liten simulation på hur det är att mysa med en katt"). tuck = lying down (no legs);
 * blink = eyes shut (purring).
 */
function holoCat(c: Ctx, x: number, y: number, k: number, face: 1 | -1, t: number, a: number, tuck = false, blink = false) {
	c.save();
	c.translate(x, y);
	c.scale(k * face, k);
	c.strokeStyle = `rgba(150,222,236,${0.8 * a})`;
	c.fillStyle = `rgba(96,192,214,${0.32 * a})`;
	c.lineWidth = 2;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	const lift = tuck ? 0 : 5;
	// tail, swishing
	c.beginPath();
	c.moveTo(-10, -4 - lift);
	c.quadraticCurveTo(-21, -6 - lift, -17 + Math.sin(t * 2.6) * 4, -20 - lift);
	c.stroke();
	// legs
	if (!tuck) {
		c.beginPath();
		c.moveTo(-6, -4);
		c.lineTo(-6, 0);
		c.moveTo(6, -4);
		c.lineTo(6, 0);
		c.stroke();
	}
	// body, breathing
	c.beginPath();
	c.ellipse(0, -5 - lift, 11, 5.5 + Math.sin(t * 1.6) * 0.5, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	// head with ears
	c.beginPath();
	c.moveTo(6, -14 - lift);
	c.lineTo(7, -22 - lift);
	c.lineTo(10.5, -17.5 - lift);
	c.lineTo(13.5, -17.5 - lift);
	c.lineTo(17, -22 - lift);
	c.lineTo(17, -13 - lift);
	c.arc(11.5, -11.5 - lift, 6, -0.3, Math.PI + 0.3);
	c.closePath();
	c.fill();
	c.stroke();
	// eyes: glowing dots, or shut little arcs while purring
	if (blink) {
		c.lineWidth = 1.2;
		c.beginPath();
		c.arc(9.5, -13 - lift, 1.4, Math.PI, 0);
		c.moveTo(15, -13 - lift);
		c.arc(13.6, -13 - lift, 1.4, Math.PI, 0);
		c.stroke();
	} else {
		c.fillStyle = `rgba(220,228,120,${0.9 * a})`;
		c.fillRect(8.6, -14 - lift, 2, 2);
		c.fillRect(12.8, -14 - lift, 2, 2);
	}
	c.restore();
}

/** a little hologram heart (the cat guy's bliss) */
function holoHeart(c: Ctx, x: number, y: number, s: number, a: number) {
	c.fillStyle = `rgba(230,150,200,${a})`;
	c.beginPath();
	c.moveTo(x, y + s * 0.9);
	c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
	c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
	c.fill();
}

/**
 * The simulation room's hologram: a guy standing there covered in cats, having the time of his life. A cat in his
 * arms, one on his head, one over his shoulder, a kitten climbing his leg, two rubbing his ankles, hearts rising.
 */
function holoCatGuy(c: Ctx, x: number, y: number, t: number, a: number) {
	c.save();
	c.translate(x, y);
	c.scale(1.2, 1.2);
	const ink = `rgba(150,222,236,${0.8 * a})`;
	const glass = `rgba(96,192,214,${0.32 * a})`;
	// rocking gently from side to side, content
	const rock = Math.sin(t * 1.1) * 0.035;
	// the ankle cats stay on the floor
	holoCat(c, -19 + Math.sin(t * 0.9) * 3, 0, 0.72, 1, t + 0.4, a);
	holoCat(c, 19 + Math.sin(t * 1.3 + 1) * 3, 0, 0.78, -1, t + 1.7, a, false, Math.sin(t * 0.7) > 0.3);
	c.rotate(rock);
	c.strokeStyle = ink;
	c.fillStyle = glass;
	c.lineWidth = 3;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	// legs
	c.beginPath();
	c.moveTo(-3, -40);
	c.lineTo(-6, 0);
	c.moveTo(3, -40);
	c.lineTo(6, 0);
	c.stroke();
	// the kitten climbing his leg, wriggling up and slipping back
	c.save();
	c.translate(-7, -10 - (Math.sin(t * 0.8) * 0.5 + 0.5) * 12);
	c.rotate(-1.35);
	holoCat(c, 0, 0, 0.48, 1, t * 1.5, a);
	c.restore();
	// the cat over his shoulder, behind him, lying across it with the tail hanging down his back
	holoCat(c, -7, -66, 0.7, -1, t + 2.3, a, true, true);
	// body
	c.strokeStyle = ink;
	c.fillStyle = glass;
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(-7, -40);
	c.lineTo(-8, -70);
	c.lineTo(8, -70);
	c.lineTo(7, -40);
	c.closePath();
	c.fill();
	c.stroke();
	// the cat in his arms, eyes shut, purring
	holoCat(c, -1, -46, 0.82, 1, t + 0.9, a, true, true);
	// arms wrapped round it, one hand slowly stroking its back
	const pet = Math.sin(t * 1.8) * 5;
	c.strokeStyle = ink;
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(-7, -66);
	c.lineTo(-12, -54);
	c.lineTo(4, -47);
	c.moveTo(7, -66);
	c.lineTo(12, -58);
	c.lineTo(pet - 2, -57);
	c.stroke();
	// head: eyes shut happy, a big smile
	c.fillStyle = glass;
	c.beginPath();
	c.arc(0, -79, 8, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.lineWidth = 1.4;
	c.beginPath();
	c.arc(-3, -79, 1.8, Math.PI * 1.1, Math.PI * 1.9);
	c.moveTo(4.6, -80);
	c.arc(3, -79, 1.8, Math.PI * 1.1, Math.PI * 1.9);
	c.stroke();
	c.beginPath();
	c.arc(0, -77, 4, 0.2, Math.PI - 0.2);
	c.stroke();
	// the cat loafing on his head
	holoCat(c, -1, -86 + Math.sin(t * 1.6) * 0.6, 0.6, Math.sin(t * 0.25) > 0 ? 1 : -1, t + 3.1, a, true, Math.sin(t * 0.5) > -0.2);
	c.restore();
	// hearts drifting up from him
	for (let i = 0; i < 4; i++) {
		const h = (t * 0.32 + i / 4) % 1;
		holoHeart(c, x + Math.sin(t * 1.4 + i * 2.1) * 10 + (i % 2 ? 9 : -9), y - 118 - h * 70, 3 + h * 2, 0.8 * a * (1 - h));
	}
}

function ladder(c: Ctx, lx: number) {
	const top = FLOORS[0] - 34;
	const bot = FLOORS[1];
	// the hole in the floor
	c.fillStyle = '#060706';
	c.fillRect(lx - 16, FLOORS[0], 32, CEILS[1] - FLOORS[0]);
	hazard(c, lx - 22, FLOORS[0], 6, 8);
	hazard(c, lx + 16, FLOORS[0], 6, 8);
	// guard rail at the top
	c.fillStyle = litCol('#a8852e');
	c.fillRect(lx - 20, top - 2, 3, 36);
	c.fillStyle = shadeCol('#a8852e');
	c.fillRect(lx + 17, top - 2, 3, 36);
	c.strokeStyle = '#a8852e';
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(lx - 18.5, top);
	c.quadraticCurveTo(lx, top - 16, lx + 18.5, top);
	c.stroke();
	c.lineWidth = 1;
	// rails + rungs
	const rail = (x: number) => {
		c.fillStyle = hgrad(c, x, x + 3, [
			[0, '#a49c86'],
			[0.45, '#6e6e64'],
			[1, '#3a464a']
		]);
		c.fillRect(x, top, 3, bot - top);
	};
	rail(lx - 12);
	rail(lx + 9);
	for (let y = top + 6; y < bot; y += 13) {
		c.fillStyle = hgrad(c, lx - 10, lx + 10, [
			[0, '#8a8676'],
			[1, '#4a5658']
		]);
		c.fillRect(lx - 10, y, 20, 2.5);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(lx - 10, y + 2.5, 20, 1);
	}
}

function ledge(c: Ctx, i: number, x: number, y: number, w: number) {
	if (i === 0 || i === 3 || i === 5) return; // the bunk, the crates and the server rack draw themselves
	// a painted room has its catwalks in the picture (the secret sill stays: it's a hint)
	const room = ROOMS.find((r) => r.floor === (y < FLOORS[0] ? 0 : 1) && x >= r.x0 && x < r.x1);
	if (i !== SECRET_LEDGE && room && hasRoomPic(room.id)) return;
	if (i === SECRET_LEDGE) {
		// a narrow sill under the vent
		c.fillStyle = '#3a4038';
		c.fillRect(x, y, w, 4);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(x, y + 4, w, 2);
		c.fillStyle = '#2a2e28';
		c.fillRect(x + 6, y + 4, 3, 8);
		c.fillRect(x + w - 9, y + 4, 3, 8);
		return;
	}
	// a catwalk: grating, railing, supports
	const col = i === 4 ? '#3e4c4c' : '#45483e';
	c.fillStyle = col;
	c.fillRect(x, y, w, 5);
	c.fillStyle = 'rgba(0,0,0,0.5)';
	for (let xx = x + 3; xx < x + w - 2; xx += 5) c.fillRect(xx, y + 1, 2, 3);
	c.fillStyle = litCol(shade(col, 0.3));
	c.fillRect(x, y, w, 1);
	c.fillStyle = 'rgba(255,196,60,0.4)';
	c.fillRect(x, y - 0.3, w, 0.6);
	c.fillStyle = shade(col, -0.2);
	for (const px of [x + 2, x + w / 2 - 1, x + w - 4]) c.fillRect(px, y - 22, 2, 22);
	c.fillRect(x, y - 23, w, 2);
	c.fillRect(x, y - 12, w, 1.5);
	// supports: diagonal braces to the wall (war room) or posts down (lab)
	c.strokeStyle = shade(col, -0.35);
	c.lineWidth = 2;
	c.beginPath();
	if (i === 4) {
		c.moveTo(x + 6, y + 5);
		c.lineTo(x + 6, FLOORS[1]);
		c.moveTo(x + w - 6, y + 5);
		c.lineTo(x + w - 6, FLOORS[1]);
		c.moveTo(x + 6, y + 30);
		c.lineTo(x + w - 6, y + 60);
	} else {
		c.moveTo(x + 10, y + 5);
		c.lineTo(x + 10, y + 26);
		c.lineTo(x + 40, y + 5);
		c.moveTo(x + w - 10, y + 5);
		c.lineTo(x + w - 10, y + 26);
		c.lineTo(x + w - 40, y + 5);
	}
	c.stroke();
	c.lineWidth = 1;
}

// ---------------------------------------------------------------------------------------------------------------------
// moving parts

function sky(c: Ctx, t: number, moving: boolean) {
	// dusk: a few first stars high up
	for (const s of STARS) {
		c.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * (0.6 + s.k) + s.k * 9));
		c.fillStyle = '#f4e6cc';
		c.fillRect(s.x, s.y, s.s, s.s);
	}
	c.globalAlpha = 1;
	// smoke, the burning ruins, searchlights (hqWarArt.ts); the painted helipad has its own
	if (!hasRoomPic('heli')) heliSkyLive(c, t, moving);
}

function live(c: Ctx, r: Room, t: number, o: HqDrawOpts) {
	// a painted room (roomPics.ts): the live bits minus what the picture already shows, at the picture's spots
	const P = hasRoomPic(r.id) && !!roomPic(r.id);
	liveBase(c, r, t, o, P);
	if (P) livePainted(c, r, t, o);
	if (r.id === 'workshop') liveWorkshop(c, t, deco, o.near?.id === r.id, P);
	if (r.id === 'gym') liveGym(c, t, o.gym ?? null, liftingNow, P);
	if (r.id === 'barber' && !P) liveBarber(c, t);
	if (r.id === 'pgarage') livePgarage(c, t, P);
	if (r.id === 'dealer' || r.id === 'garage') liveCarHall(c, r.id, t, o.ride ?? null, o.carsOwned ?? [], P);
	if (r.id === 'club') liveClub(c, t, o.club ?? null);
	liveRoomExtras(c, r, t, deco);
}
/** P = the room is a painted picture (roomPics.ts): skip what the picture already shows, put the rest at its spots */
function liveBase(c: Ctx, r: Room, t: number, o: HqDrawOpts, P = false) {
	const bot = FLOORS[r.floor];
	const on = o.near?.id === r.id;
	const acc = TONE[r.id][2];
	if (on && r.station) {
		// the station you stand at glows
		c.save();
		c.globalCompositeOperation = 'lighter';
		glow(c, r.sx, bot - 50, 80, acc, 0.12);
		c.restore();
	}
	switch (r.id) {
		case 'locker': {
			// TV: a flickering montage-ish picture
			const ph = Math.floor(t * 2) % 3;
			// (the painted TV's screen is a little narrower)
			const tvW = P ? 41 : 48;
			c.fillStyle = ['#1e2a30', '#2e2016', '#1c261c'][ph];
			c.fillRect(422, 63, tvW, P ? 31 : 32);
			c.fillStyle = 'rgba(255,255,255,0.08)';
			for (let y = 63; y < 94; y += 2) c.fillRect(422, y, tvW, 1);
			c.fillStyle = ['#e0763a', '#e0bc5a', '#a8cf86'][ph];
			c.fillRect(432 + ((t * 30) % (tvW - 20)), 76, 6, 6);
			c.fillStyle = '#fff';
			c.fillRect(424, 65, 8, 2);
			// the painted locker already holds Abscar's kit
			if (P) break;
			// the open locker with your spare kit
			const x = r.sx;
			c.fillStyle = hgrad(c, x - 24, x + 24, [
				[0, '#6a6c56'],
				[0.2, '#585c48'],
				[1, '#2c3634']
			]);
			c.fillRect(x - 24, bot - 122, 48, 122);
			c.fillStyle = '#0b0f0c';
			c.fillRect(x - 20, bot - 116, 40, 112);
			c.fillStyle = '#2a3430';
			c.fillRect(x - 20, bot - 96, 40, 2);
			// helmet on the shelf
			c.fillStyle = o.look.top;
			c.beginPath();
			c.arc(x - 6, bot - 98, 8, Math.PI, 0);
			c.fill();
			c.fillStyle = o.look.accent;
			c.fillRect(x - 14, bot - 99, 16, 2);
			// the hanging top
			c.fillStyle = '#6a6a60';
			c.fillRect(x - 1, bot - 92, 2, 5);
			c.fillStyle = o.look.top;
			c.beginPath();
			c.moveTo(x - 14, bot - 84);
			c.lineTo(x - 4, bot - 88);
			c.lineTo(x + 4, bot - 88);
			c.lineTo(x + 14, bot - 84);
			c.lineTo(x + 11, bot - 46);
			c.lineTo(x - 11, bot - 46);
			c.fill();
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(x - 1, bot - 86, 2, 40);
			c.fillStyle = o.look.accent;
			c.fillRect(x - 8, bot - 78, 6, 4);
			c.fillStyle = o.look.pants ?? o.look.top;
			c.fillRect(x - 8, bot - 40, 16, 4);
			// boots
			c.fillStyle = '#1a1612';
			round(c, x - 14, bot - 14, 12, 10, 3);
			c.fill();
			round(c, x + 2, bot - 14, 12, 10, 3);
			c.fill();
			// the open door, swung out
			c.save();
			c.translate(x + 24, bot - 122);
			c.transform(1, 0.22, 0, 1, 0, 0);
			c.fillStyle = hgrad(c, 0, 16, [
				[0, '#525646'],
				[1, '#2e3634']
			]);
			c.fillRect(0, 0, 16, 122);
			c.fillStyle = 'rgba(0,0,0,0.45)';
			for (let v = 0; v < 4; v++) c.fillRect(3, 10 + v * 5, 10, 2);
			c.fillStyle = '#c8a448';
			c.beginPath();
			c.arc(8, 60, 4, 0, Math.PI * 2);
			c.fill();
			c.restore();
			break;
		}
		case 'war': {
			// mission markers on the big screen + a scan line
			const marks: [number, number][] = [
				[50, 30],
				[150, 24],
				[200, 30],
				[244, 64],
				[80, 66],
				[150, 52]
			];
			const done = o.stats.total ? Math.round((o.stats.cleared / o.stats.total) * marks.length) : 0;
			marks.forEach(([mx, my], i) => {
				const px = 588 + mx;
				const py = 40 + my + (P ? 4 : 0);
				if (i < done) {
					c.fillStyle = '#a8cf86';
					c.fillRect(px - 2, py - 2, 4, 4);
				} else if (i === done) {
					const pr = 3 + ((t * 2) % 1) * 8;
					c.strokeStyle = `rgba(255,59,47,${1 - ((t * 2) % 1)})`;
					c.beginPath();
					c.arc(px, py, pr, 0, Math.PI * 2);
					c.stroke();
					c.fillStyle = '#ff3b2f';
					c.fillRect(px - 2.5, py - 2.5, 5, 5);
				} else {
					c.fillStyle = 'rgba(255,59,47,0.35)';
					c.fillRect(px - 1.5, py - 1.5, 3, 3);
				}
			});
			const sx = 588 + ((t * 60) % 284);
			c.fillStyle = 'rgba(150,215,120,0.1)';
			const sy = P ? 44 : 40;
			c.fillRect(sx - 12, sy, 12, 84);
			c.fillStyle = 'rgba(150,215,120,0.42)';
			c.fillRect(sx, sy, 1, 84);
			c.font = `700 8px ${WF_FONT}`;
			c.fillStyle = '#b4d896';
			c.fillText(`CAMPAIGN ${o.stats.cleared}/${o.stats.total}`, 594, sy + 11);
			// the progress bar (the painted one is the strip under the screen)
			const [bx, by, bw, bh] = P ? [630, 137.2, 229, 4] : [700, 129, 160, 6];
			const done2 = o.stats.total ? o.stats.cleared / o.stats.total : 0;
			if (!P) {
				c.fillStyle = '#121a12';
				c.fillRect(bx, by, bw, bh);
			}
			c.fillStyle = '#a8cf86';
			c.fillRect(bx, by, bw * done2, bh);
			// clock
			const s = Math.floor(t) % 60;
			c.font = `700 10px ${WF_FONT}`;
			c.fillStyle = '#ec4a2e';
			c.fillText(`04:20:${String(s).padStart(2, '0')}`, 897, 63);
			// the vent high on the wall (the secret)
			if (!P || o.stats.secret) vent(c, o.stats.secret, t);
			// alarm beacon over the outer door
			const a = (t * 3) % (Math.PI * 2);
			if (P) {
				// the painted beacon just flashes
				if (Math.cos(a) > 0) {
					c.save();
					c.globalCompositeOperation = 'lighter';
					glow(c, 944, 27, 16, '#ff3b2f', 0.4);
					c.restore();
				}
				holoTable(c, r.sx, bot, t, o, true);
				break;
			}
			c.fillStyle = '#3a1010';
			c.fillRect(938, 26, 12, 6);
			c.fillStyle = Math.cos(a) > 0 ? '#ff3b2f' : '#8a1a12';
			c.beginPath();
			c.arc(944, 26, 5, Math.PI, 0);
			c.fill();
			// the mission table and its hologram
			holoTable(c, r.sx, bot, t, o);
			break;
		}
		case 'heli': {
			// pad lights blink in turn
			for (let i = 0; i < 9; i++) {
				const x = 1130 + i * 30;
				const lit = Math.floor(t * 4) % 9 === i;
				c.fillStyle = i === 0 || i === 8 ? (lit ? '#ff3b2f' : '#4a1e16') : lit ? '#ffc46a' : '#3a3424';
				c.fillRect(x, bot - 7, 3, 2);
				if (lit) glow(c, x + 1.5, bot - 6, 8, i === 0 || i === 8 ? '#ff3b2f' : '#ff9a3a', 0.45);
			}
			// windsock
			const sw = Math.sin(t * 2) * 3;
			c.fillStyle = '#8a8f9a';
			c.fillRect(1428, bot - 78, 2, 56);
			for (let i = 0; i < 4; i++) {
				c.fillStyle = i % 2 ? '#d8d2c4' : '#cc6230';
				c.beginPath();
				c.moveTo(1430 - i * 7, bot - 78 + i * 0.6 + (sw * i) / 4);
				c.lineTo(1430 - (i + 1) * 7, bot - 77 + (i + 1) * 0.6 + (sw * (i + 1)) / 4);
				c.lineTo(1430 - (i + 1) * 7, bot - 70 - (i + 1) * 0.6 + (sw * (i + 1)) / 4);
				c.lineTo(1430 - i * 7, bot - 69 - i * 0.6 + (sw * i) / 4);
				c.fill();
			}
			if (P) {
				// the painted burning drum's glow breathes
				c.save();
				c.globalCompositeOperation = 'lighter';
				glow(c, 1390, bot - 44, 30, '#ff9a3a', 0.16 + 0.08 * Math.sin(t * 9) * Math.sin(t * 3.1));
				c.restore();
			} else drumFire(c, 1394, bot, t, !o.reduce);
			// the landing platform with the Burger Clicker's screen under it, the chopper up on its deck (2026-12-02)
			landingPad(c, t, o.clicker ?? null, o.near?.station === 'clicker', o.reduce);
			c.save();
			c.translate(HELI_X - 10, bot - HELIPAD.h);
			c.scale(HELI_K, HELI_K);
			c.translate(-(HELI_X - 10), -(bot - HELIPAD.h));
			helicopter(c, HELI_X, bot - HELIPAD.h, t, o.near?.station === 'deploy');
			c.restore();
			deploySign(c, r.sx, bot - 104 + Math.sin(t * 3) * 1.5, WF.scoreTop, WF.scoreMid, WF.scoreBot);
			break;
		}
		case 'armory': {
			// The Cave's way in (2026-11-29): a crack blown open in the floor, planks, a rope ladder, a green glow
			{
				const hx = 84;
				c.save();
				c.globalCompositeOperation = 'lighter';
				glow(c, hx, bot - 4, 46, '#6ad8a0', 0.12 + Math.sin(t * 1.7) * 0.035);
				c.restore();
			}
			// (the painted room has the crack and the sign)
			if (!P) {
				const hx = 84;
				c.fillStyle = '#050807';
				c.beginPath();
				c.moveTo(hx - 34, bot);
				c.lineTo(hx - 26, bot - 5);
				c.lineTo(hx - 12, bot - 2);
				c.lineTo(hx - 2, bot - 7);
				c.lineTo(hx + 12, bot - 3);
				c.lineTo(hx + 26, bot - 6);
				c.lineTo(hx + 34, bot);
				c.lineTo(hx + 30, bot + 30);
				c.lineTo(hx - 30, bot + 30);
				c.fill();
				// chunks of broken floor around it
				c.fillStyle = '#5a5246';
				for (const [dx, w, h] of [
					[-44, 9, 5],
					[-38, 6, 4],
					[38, 8, 6],
					[46, 5, 3]
				] as const)
					c.fillRect(hx + dx, bot - h, w, h);
				// the rope ladder going down
				c.strokeStyle = '#a07a48';
				c.lineWidth = 1.5;
				c.beginPath();
				c.moveTo(hx - 7, bot - 6);
				c.lineTo(hx - 7, bot + 30);
				c.moveTo(hx + 7, bot - 6);
				c.lineTo(hx + 7, bot + 30);
				for (let y = bot - 2; y < bot + 30; y += 7) (c.moveTo(hx - 7, y), c.lineTo(hx + 7, y));
				c.stroke();
				// a sign on a post
				c.fillStyle = sideGrad(c, hx + 36, hx + 39, WF.woodDark);
				c.fillRect(hx + 36, bot - 46, 3, 46);
				c.fillStyle = sideGrad(c, hx + 18, hx + 58, '#6e5438');
				c.fillRect(hx + 18, bot - 56, 40, 14);
				c.fillStyle = 'rgba(255,215,160,0.25)';
				c.fillRect(hx + 18, bot - 56, 40, 0.7);
				c.font = `700 7px ${WF_FONT}`;
				c.fillStyle = '#a8e8c0';
				c.textAlign = 'center';
				c.fillText('THE CAVE', hx + 38, bot - 46);
				c.textAlign = 'left';
			}
			// your gun on the bench
			if (o.gun) c.drawImage(o.gun.img, r.sx - o.gun.w / 2, bot - 42 - o.gun.h, o.gun.w, o.gun.h);
			// the work lamp's pool of light
			c.save();
			c.globalCompositeOperation = 'lighter';
			glow(c, 214, bot - 44, 40, '#ffb060', 0.16);
			c.restore();
			// a rotating orange warning light by the cabinet
			const a = (t * 4) % (Math.PI * 2);
			if (P) {
				if (Math.cos(a) > 0.3) {
					c.save();
					c.globalCompositeOperation = 'lighter';
					glow(c, 445, 314, 26, '#ff8a2a', 0.26);
					c.restore();
				}
				break;
			}
			c.fillStyle = '#2a1a0a';
			c.fillRect(440, 314, 10, 5);
			c.fillStyle = Math.cos(a) > 0 ? '#ff8a2a' : '#7a3a10';
			c.beginPath();
			c.arc(445, 314, 4.5, Math.PI, 0);
			c.fill();
			if (Math.cos(a) > 0.6) {
				c.save();
				c.globalCompositeOperation = 'lighter';
				glow(c, 445, 312, 26, '#ff8a2a', 0.22);
				c.restore();
			}
			break;
		}
		case 'lab': {
			// screens: helix, skill points, heartbeat
			c.save();
			c.beginPath();
			c.rect(504, 306, 42, 32);
			c.clip();
			for (let i = 0; i < 12; i++) {
				const yy = 306 + ((i * 3 + t * 10) % 34);
				const a = i * 0.7 + t * 2;
				c.fillStyle = 'rgba(55,230,208,0.85)';
				c.fillRect(525 + Math.sin(a) * 12, yy, 2, 2);
				c.fillStyle = 'rgba(255,90,170,0.85)';
				c.fillRect(525 - Math.sin(a) * 12, yy, 2, 2);
			}
			c.restore();
			c.font = `600 7px ${WF_FONT}`;
			c.fillStyle = '#86cfc0';
			c.fillText('SKILL PTS', 557, 316);
			c.font = `700 15px ${WF_FONT}`;
			c.fillText(String(o.stats.free), 566, 334);
			if (o.stats.free > 0 && Math.floor(t * 2) % 2) {
				c.fillStyle = '#ff6a1a';
				c.fillRect(590, 309, 4, 4);
			}
			c.strokeStyle = '#9ccf7a';
			c.beginPath();
			for (let k = 0; k <= 42; k++) {
				const ph = (k + t * 30) % 42;
				const yy = 322 + (ph > 18 && ph < 22 ? (ph - 20) * -5 : 0);
				if (k) c.lineTo(604 + k, yy);
				else c.moveTo(604, yy);
			}
			c.stroke();
			if (P) {
				// the painted jars glow in turn, bubbles rise in the painted tube
				c.save();
				c.globalCompositeOperation = 'lighter';
				for (let i = 0; i < 4; i++) glow(c, 861 + i * 22, 380, 14, ['#6cc8b4', '#a8c860', '#d07898', '#d8b048'][i], 0.1 + 0.08 * Math.sin(t * 2 + i));
				c.restore();
				const [gx, gy, gw, gh] = [710, 372, 52, 100];
				for (let i = 0; i < 9; i++) {
					const yy = gy + gh - ((t * 26 + i * 17) % gh);
					c.fillStyle = 'rgba(210,255,250,0.55)';
					c.beginPath();
					c.arc(gx + 6 + ((i * 13) % (gw - 12)) + Math.sin(t * 3 + i) * 2, yy, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
					c.fill();
				}
				break;
			}
			// jars on the shelf
			for (let i = 0; i < 4; i++) {
				const x = 854 + i * 22;
				c.fillStyle = 'rgba(160,255,240,0.18)';
				round(c, x, 372, 14, 20, 3);
				c.fill();
				const pulse = 0.4 + 0.3 * Math.sin(t * 2 + i);
				c.fillStyle = hexA(['#6cc8b4', '#a8c860', '#d07898', '#d8b048'][i], pulse);
				c.fillRect(x + 2, 380, 10, 11);
				c.fillStyle = '#2a3a3c';
				c.fillRect(x - 1, 369, 16, 4);
			}
			augmentTube(c, r.sx, bot, t, o);
			break;
		}
		case 'comms': {
			// radar sweep
			const cx = P ? 1087 : 1090;
			const cy = 366;
			c.save();
			c.beginPath();
			c.rect(1052, 328, 76, 76);
			c.clip();
			c.strokeStyle = 'rgba(150,215,120,0.25)';
			if (!P) {
				for (const rr of [12, 24, 36]) (c.beginPath(), c.arc(cx, cy, rr, 0, Math.PI * 2), c.stroke());
				c.beginPath();
				c.moveTo(cx - 38, cy);
				c.lineTo(cx + 38, cy);
				c.moveTo(cx, cy - 38);
				c.lineTo(cx, cy + 38);
				c.stroke();
			}
			const a = t * 1.6;
			for (let k = 0; k < 14; k++) {
				c.fillStyle = `rgba(150,215,120,${0.22 * (1 - k / 14)})`;
				c.beginPath();
				c.moveTo(cx, cy);
				c.arc(cx, cy, 38, a - (k + 1) * 0.06, a - k * 0.06);
				c.fill();
			}
			for (const [bx, by, ph] of [
				[1076, 352, 1.2],
				[1108, 380, 3.9],
				[1100, 346, 5.1]
			] as const) {
				const d = (((a - ph) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
				c.fillStyle = `rgba(255,80,60,${Math.max(0, 1 - d / 2.5)})`;
				c.fillRect(bx - 1.5, by - 1.5, 3, 3);
			}
			c.restore();
			// console's little screen
			c.fillStyle = '#9ea6c8';
			for (let i = 0; i < 6; i++) c.fillRect(1059 + i * 11, 452 - ((i * 7 + Math.floor(t * 4)) % 12), 7, ((i * 7 + Math.floor(t * 4)) % 12) + 2);
			// desk screens with waves
			for (let i = 0; i < 3; i++) {
				// (the painted desk has three bigger monitors)
				const x = P ? 1159 + i * 42.5 : 1166 + i * 40;
				const w = P ? 33 : 32;
				const mid = P ? bot - 72 : bot - 66;
				if (!P) bezel(c, x, bot - 78, 32, 24, '#06061a');
				c.strokeStyle = ['#a8b0d8', '#9ccf7a', '#e09a70'][i];
				c.beginPath();
				for (let k = 0; k <= w; k++) {
					const yy = mid + Math.sin(k * 0.5 + t * (3 + i) + i) * (4 + i * 1.5) * Math.sin(t + k * 0.1);
					if (k) c.lineTo(x + k, yy);
					else c.moveTo(x, yy);
				}
				c.stroke();
			}
			// mug steam
			for (let i = 0; i < 3; i++) {
				const k = (t * 0.6 + i / 3) % 1;
				c.fillStyle = `rgba(220,220,240,${0.3 * (1 - k)})`;
				c.beginPath();
				c.arc(1280 + Math.sin(k * 6 + i) * 2, bot - 54 - k * 18, 2 + k * 3, 0, Math.PI * 2);
				c.fill();
			}
			// rack LEDs
			for (const [x0, y0, w, h] of P
				? ([
						[1326, 446, 66, 44],
						[1398, 324, 32, 168]
					] as const)
				: ([
						[1330, 448, 70, 52],
						[1404, 318, 32, 182]
					] as const))
				for (let yy = y0 + 7, row = 0; yy < y0 + h - 4; yy += 8, row++)
					for (let k = 0; k < (w > 40 ? 4 : 2); k++) {
						const on2 = Math.sin(t * (4 + k) + row * 1.7 + k * 2.3 + x0) > 0.1;
						c.fillStyle = on2 ? (k === 0 ? '#9ccf7a' : k === 1 ? '#a8b0d8' : '#d8b452') : '#1a1a2a';
						c.fillRect(x0 + w - 8 - k * 5, yy, 2.5, 2);
					}
			break;
		}
		case 'sim': {
			c.save();
			c.globalCompositeOperation = 'lighter';
			// a scan line sweeping the wall grid
			const sx = 1440 + ((t * 120) % 960);
			c.fillStyle = hgrad(c, sx - 40, sx, [
				[0, 'rgba(96,192,214,0)'],
				[1, 'rgba(96,192,214,0.16)']
			]);
			c.fillRect(sx - 40, CEILS[1] + 20, 40, bot - CEILS[1] - 44);
			// the projector beam and the cat-cuddle simulation on the pad (2026-11-29, replaced three zombies)
			const flick = 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 7);
			// (the painted room: the lens and the pad sit a little further left, the pad stands on the floor)
			const [px0, lensY, padY] = P ? [2040, 320, bot - 25] : [2050, 310, bot];
			c.fillStyle = grad(c, lensY, padY, [
				[0, `rgba(96,192,214,${0.22 * flick})`],
				[1, `rgba(96,192,214,${0.04 * flick})`]
			]);
			c.beginPath();
			c.moveTo(px0 - 14, lensY);
			c.lineTo(px0 + 14, lensY);
			c.lineTo(px0 + 68, padY);
			c.lineTo(px0 - 68, padY);
			c.fill();
			const guy = P ? roomPic('sim-guy') : null;
			if (guy) {
				// the GPT-painted hologram (2026-12-01): rocking gently on the pad, hearts drifting up as before
				holoSprite(c, guy, px0, padY + 3, 118, flick, t, 1, Math.sin(t * 1.1) * 0.03);
				for (let i = 0; i < 4; i++) {
					const h = (t * 0.32 + i / 4) % 1;
					holoHeart(c, px0 + Math.sin(t * 1.4 + i * 2.1) * 10 + (i % 2 ? 12 : -12), padY - 122 - h * 60, 3 + h * 2, 0.8 * flick * (1 - h));
				}
			} else holoCatGuy(c, px0, P ? padY + 2 : bot - 4, t, flick);
			// pods: a hologram cat in each, glowing eyes, bubbles rising
			// [k, x, glass top, glass bottom]: the painted pods (two pictures joined: the right ones are a little bigger)
			const pods: readonly (readonly [number, number, number, number])[] = P
				? [
						[0, 1573, 411, 468],
						[1, 1626, 411, 468],
						[2, 2256, 402, 462],
						[3, 2307, 402, 462]
					]
				: [
						[0, 1590, 438, bot - 8],
						[1, 1650, 438, bot - 8],
						[2, 2190, 438, bot - 8],
						[3, 2250, 438, bot - 8]
					];
			for (const [k, px, gt, gb] of pods) {
				c.fillStyle = 'rgba(96,192,214,0.10)';
				c.fillRect(px - 13, gt, 26, gb - gt);
				const cat = P ? roomPic(k === 1 ? 'sim-cat-sleep' : 'sim-cat') : null;
				if (cat) holoSprite(c, cat, px, gb - 1, k === 1 ? 10.5 : 20, 0.75, t * 0.6 + k, k % 2 ? -1 : 1, 0);
				else holoCat(c, px - (k % 2 ? -4 : 4), gb - 2, 0.9, k % 2 ? -1 : 1, t * 0.6 + k, 0.6, k === 1, k === 1);
				for (let i = 0; i < 4; i++) {
					const b = (t * 0.5 + i / 4 + k * 0.17) % 1;
					c.fillStyle = `rgba(180,226,236,${0.5 * (1 - b)})`;
					c.beginPath();
					c.arc(px - 8 + ((i * 37 + k * 11) % 16), gb - 4 - b * (gb - gt - 8), 1.2, 0, Math.PI * 2);
					c.fill();
				}
			}
			// console screen: a wave graph
			c.strokeStyle = '#82cde0';
			c.lineWidth = 1;
			c.beginPath();
			for (let x = 0; x <= 40; x += 2) {
				const y = (P ? bot - 72 : bot - 62) + Math.sin(x * 0.4 + t * 4) * 5 * Math.sin(t * 0.7 + x * 0.1);
				if (x === 0) c.moveTo(1900 + x, y);
				else c.lineTo(1900 + x, y);
			}
			c.stroke();
			// wall screens blink
			if (Math.sin(t * 2.4) > 0) glow(c, P ? 1736 : 1760, P ? 352 : 358, 30, '#d8e07a', 0.1);
			glow(c, P ? 2167 : 2188, P ? 350 : 358, 30, '#82cde0', 0.07 + 0.05 * Math.sin(t * 3));
			c.restore();
			break;
		}
	}
	if (on && r.station) {
		// a bouncing chevron over the station
		const y = bot - 136 + Math.sin(t * 5) * 3;
		c.save();
		c.globalCompositeOperation = 'lighter';
		glow(c, r.sx, y + 4, 16, WF.hotGlow, 0.4);
		c.restore();
		c.fillStyle = WF.hotEdge;
		c.beginPath();
		c.moveTo(r.sx - 8, y);
		c.lineTo(r.sx, y + 6);
		c.lineTo(r.sx + 8, y);
		c.lineTo(r.sx + 8, y + 4);
		c.lineTo(r.sx, y + 10);
		c.lineTo(r.sx - 8, y + 4);
		c.fill();
	}
}

function vent(c: Ctx, open: boolean, t: number) {
	const x = 884;
	const y = 96;
	c.fillStyle = memoGrad(c, 'ventFrame', () => sideGrad(c, x - 2, x + 58, '#34362e'));
	c.fillRect(x - 2, y - 2, 60, 44);
	c.fillStyle = 'rgba(255,215,160,0.22)';
	c.fillRect(x - 2, y - 2, 60, 0.7);
	c.fillStyle = '#0c0e0d';
	c.fillRect(x, y, 56, 40);
	if (!open) {
		c.fillStyle = memoGrad(c, 'ventSlat', () => sideGrad(c, x + 3, x + 53, '#4a4c42'));
		for (let v = 0; v < 6; v++) {
			c.fillRect(x + 3, y + 3 + v * 6, 50, 3);
			c.fillStyle = 'rgba(0,0,0,0.5)';
			c.fillRect(x + 3, y + 6 + v * 6, 50, 1);
			c.fillStyle = memoGrad(c, 'ventSlat', () => sideGrad(c, x + 3, x + 53, '#4a4c42'));
		}
		c.fillStyle = '#8a8676';
		for (const [sx, sy] of [
			[x + 2, y + 2],
			[x + 52, y + 2],
			[x + 2, y + 36],
			[x + 52, y + 36]
		])
			c.fillRect(sx, sy, 2, 2);
		// a faint glint every few seconds (there's something up there…)
		if ((t % 6) < 0.4) {
			c.fillStyle = 'rgba(255,214,90,0.5)';
			c.fillRect(x + 24, y + 18, 3, 3);
		}
	} else {
		// the grille hangs open on one screw, the stash glows inside
		c.save();
		c.globalCompositeOperation = 'lighter';
		glow(c, x + 28, y + 26, 30, '#ffcf40', 0.35);
		c.restore();
		c.fillStyle = '#ffcf40';
		c.fillRect(x + 14, y + 26, 26, 8);
		c.fillStyle = '#fff2b0';
		c.fillRect(x + 36, y + 26, 4, 8);
		c.fillStyle = '#c89a20';
		c.fillRect(x + 14, y + 26, 26, 2);
		c.save();
		c.translate(x + 2, y + 38);
		c.rotate(0.5);
		c.fillStyle = '#4a4c42';
		c.fillRect(0, 0, 56, 6);
		c.restore();
	}
}

function holoTable(c: Ctx, x: number, bot: number, t: number, o: HqDrawOpts, painted = false) {
	if (painted) return holoBeam(c, x, bot, t, o);
	// table
	c.fillStyle = memoGrad(c, 'holoTop', () => sideGrad(c, x - 74, x + 74, '#4a4e44'));
	c.fillRect(x - 74, bot - 46, 148, 10);
	c.fillStyle = 'rgba(168,207,134,0.8)';
	c.fillRect(x - 70, bot - 46, 140, 1.5);
	c.fillStyle = memoGrad(c, 'holoBody', () => sideGrad(c, x - 60, x + 60, '#262a24'));
	c.fillRect(x - 60, bot - 36, 120, 24);
	c.fillStyle = litCol('#2a2e28');
	c.fillRect(x - 66, bot - 36, 8, 36);
	c.fillStyle = shadeCol('#2a2e28');
	c.fillRect(x + 58, bot - 36, 8, 36);
	for (let i = 0; i < 5; i++) {
		c.fillStyle = Math.sin(t * 3 + i) > 0 ? '#a8cf86' : '#26321e';
		c.fillRect(x - 50 + i * 8, bot - 28, 4, 2);
	}
	holoBeam(c, x, bot, t, o);
}
/** the mission table's projector beam + the turning wireframe terrain with the next mission's pin */
function holoBeam(c: Ctx, x: number, bot: number, t: number, o: HqDrawOpts) {
	// projector beam
	c.save();
	c.globalCompositeOperation = 'lighter';
	const g = c.createLinearGradient(0, bot - 48, 0, bot - 112);
	g.addColorStop(0, 'rgba(160,220,130,0.22)');
	g.addColorStop(1, 'rgba(160,220,130,0.02)');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x - 14, bot - 47);
	c.lineTo(x + 14, bot - 47);
	c.lineTo(x + 62, bot - 112);
	c.lineTo(x - 62, bot - 112);
	c.fill();
	// wireframe terrain, turning slowly
	c.strokeStyle = 'rgba(184,232,160,0.62)';
	c.lineWidth = 0.8;
	const rows = 6;
	const cols = 12;
	const pt = (i: number, j: number) => {
		const u = i / cols - 0.5;
		const v = j / rows - 0.5;
		const a = t * 0.4;
		const ux = u * Math.cos(a) - v * Math.sin(a);
		const vz = u * Math.sin(a) + v * Math.cos(a);
		const h = Math.sin(i * 0.9 + j * 1.3) * 4 + Math.cos(i * 0.4 - j) * 3;
		return [x + ux * 100, bot - 80 + vz * 22 - h] as const;
	};
	for (let j = 0; j <= rows; j++) {
		c.beginPath();
		for (let i = 0; i <= cols; i++) {
			const [px, py] = pt(i, j);
			if (i) c.lineTo(px, py);
			else c.moveTo(px, py);
		}
		c.stroke();
	}
	for (let i = 0; i <= cols; i += 2) {
		c.beginPath();
		for (let j = 0; j <= rows; j++) {
			const [px, py] = pt(i, j);
			if (j) c.lineTo(px, py);
			else c.moveTo(px, py);
		}
		c.stroke();
	}
	c.lineWidth = 1;
	// the next mission's pin
	const [px, py] = pt(4 + (o.stats.cleared % 5), 3);
	c.fillStyle = '#ff3b2f';
	c.fillRect(px - 1, py - 16, 2, 16);
	c.beginPath();
	c.arc(px, py - 17, 3 + Math.sin(t * 4), 0, Math.PI * 2);
	c.fill();
	c.restore();
}

/**
 * The Helipad's chopper (redrawn 2026-11-30, the user: "en riktigt mycket större, fetare sån här cargo chopper med
 * dubbla rotorblad"): a big tandem-rotor cargo helicopter, nose right. Long boxy body with portholes, fuel sponsons,
 * a tall rear rotor tower + a low front one, four wheels, the rear ramp lowered with warm light from inside.
 * Our own generic drawing. Always this green cargo look; only the gold luxury item repaints it (heliPaint).
 */
function helicopter(c: Ctx, x: number, bot: number, t: number, on: boolean) {
	const hp = heliPaint(deco);
	const cx = x - 10; // the body's middle (the station is a bit right of it)
	const G = bot; // the floor
	const X = (v: number) => cx + v;

	// warm light spilling out of the open rear (behind the ramp)
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, X(-150), G - 26, 46, '#ffb45a', 0.32);
	c.restore();

	// the body never moves: drawn once into a cached picture at this zoom (warfilm baked), only rotors, lights and the sign live
	const k = Math.min(4, Math.max(1, Math.ceil(c.getTransform().a * 2) / 2));
	const bx = X(-192);
	const by = G - 134;
	// the GPT-painted body (roomPics.ts 'heli-body', 2026-12-01; the gold jet paint keeps the drawn one): placed so its
	// rotor hubs and wheels sit where the drawn body has them
	const pic = hp.gold ? null : roomPic('heli-body');
	if (pic) {
		const u = 0.1863 * (2172 / pic.naturalWidth);
		c.drawImage(pic, X(-229.8), G - pic.naturalHeight * u, pic.naturalWidth * u, pic.naturalHeight * u);
	} else {
		const cv = baked(`hq-heli|${hp.body}|${hp.pods}|${hp.gold}|${hp.stripe}|${hp.plates}|${k}`, 340, 142, k, (b) => {
			b.translate(-bx, -by);
			heliBody(b, x, bot, hp);
		});
		if (cv) c.drawImage(cv, bx, by, 340, 142);
		else heliBody(c, x, bot, hp);
	}

	if (hp.gold) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const sx = X(-160) + ((t * 40) % 320);
		c.fillStyle = 'rgba(255,250,210,0.28)';
		c.beginPath();
		c.moveTo(sx, G - 124);
		c.lineTo(sx + 12, G - 124);
		c.lineTo(sx - 6, G - 20);
		c.lineTo(sx - 18, G - 20);
		c.fill();
		c.restore();
	}

	const hubs: [number, number][] = [
		[X(-118), G - 126],
		[X(73), G - 104]
	];
	// the two rotors spin opposite ways: a faint blur disc + two blades flashing by, tips drooping a touch
	const spin = on ? 16 : 5;
	hubs.forEach(([hx, hy], k) => {
		const R = k === 0 ? 116 : 108;
		c.fillStyle = 'rgba(170,180,160,0.16)';
		c.beginPath();
		c.ellipse(hx, hy - 3, R, 4, 0, 0, Math.PI * 2);
		c.fill();
		const a = t * spin * (k === 0 ? 1 : -1) + k * 0.8;
		for (const off of [0, Math.PI / 2]) {
			const w = R * Math.cos(a + off);
			const depth = Math.sin(a + off); // + = blade toward us (drawn darker / lower)
			c.strokeStyle = depth > 0 ? 'rgba(22,26,20,0.95)' : 'rgba(40,46,36,0.75)';
			c.lineWidth = 3.4;
			c.lineCap = 'round';
			c.beginPath();
			c.moveTo(hx - w, hy - 3 + Math.abs(w) * 0.012 + depth * 1.2);
			c.lineTo(hx + w, hy - 3 + Math.abs(w) * 0.012 - depth * 1.2);
			c.stroke();
		}
		c.lineCap = 'butt';
		c.lineWidth = 1;
		c.fillStyle = '#2c3226';
		c.beginPath();
		c.arc(hx, hy - 3, 3.5, 0, Math.PI * 2);
		c.fill();
	});

	// lights: red beacon on the tower, white strobe on the roof, green on the nose
	const blink = Math.floor(t * 2) % 2 === 0;
	// (the painted body has its own lamps: they only glow)
	const [bcx, bcy] = pic ? [X(-159), G - 116] : [X(-152), G - 112];
	if (!pic) {
		c.fillStyle = blink ? '#ff3b2f' : '#4a1210';
		c.beginPath();
		c.arc(bcx, bcy, 2, 0, Math.PI * 2);
		c.fill();
	}
	if (blink) glow(c, bcx, bcy, 10, '#ff3b2f', 0.5);
	const strobe = (t * 1.3) % 1 < 0.08;
	c.fillStyle = '#20241c';
	c.fillRect(X(-12), G - 89, 7, 2);
	c.fillStyle = strobe ? '#ffffff' : '#7a8078';
	c.beginPath();
	c.arc(X(-8.5), G - 89, 2.2, Math.PI, 0);
	c.fill();
	if (strobe) glow(c, X(-8.5), G - 90, 14, '#ffffff', 0.6);
	const [ncx, ncy] = pic ? [X(142), G - 48] : [X(137), G - 44];
	if (!pic) {
		c.fillStyle = '#8ad08a';
		c.beginPath();
		c.arc(ncx, ncy, 1.6, 0, Math.PI * 2);
		c.fill();
	}
	glow(c, ncx, ncy, 6, '#8ad08a', 0.3);

	// (the DEPLOY sign is drawn by the room now, over the stairs: hqPadArt.ts deploySign)
}

/** the chopper's still body (cached by helicopter()): light from the left over army paint, dusk in the glass */
function heliBody(c: Ctx, x: number, bot: number, hp: ReturnType<typeof heliPaint>) {
	const body = hp.body;
	const cx = x - 10; // the body's middle (the station is a bit right of it)
	const G = bot; // the floor
	// no black outline in the war-film look: the guide's soft dark edge only
	const edge = 'rgba(10,14,14,0.5)';
	const X = (v: number) => cx + v;

	// shadow on the pad
	c.save();
	c.fillStyle = 'rgba(10,12,10,0.42)';
	c.beginPath();
	c.ellipse(X(-4), G - 1, 152, 5, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();

	// the lowered rear ramp (hinge at the tail's bottom, lip on the pad)
	c.fillStyle = grad(c, G - 30, G, [
		[0, shade(body, -0.15)],
		[1, shade(body, -0.55)]
	]);
	c.beginPath();
	c.moveTo(X(-128), G - 30);
	c.lineTo(X(-114), G - 22);
	c.lineTo(X(-166), G - 1);
	c.lineTo(X(-180), G - 4);
	c.closePath();
	c.fill();
	c.strokeStyle = edge;
	c.lineWidth = 1;
	c.stroke();
	c.strokeStyle = 'rgba(255,200,130,0.28)';
	for (let i = 1; i < 5; i++) {
		const k = i / 5;
		c.beginPath();
		c.moveTo(X(-128 + (-180 + 128) * k) + 1, G - 30 + 26 * k);
		c.lineTo(X(-114 + (-166 + 114) * k) - 1, G - 22 + 21 * k);
		c.stroke();
	}

	// landing gear: struts + four fat wheels (two seen per side)
	c.fillStyle = '#23261f';
	c.fillRect(X(84), G - 26, 4, 16);
	c.fillRect(X(-66), G - 26, 4, 16);
	c.fillRect(X(-44), G - 26, 4, 16);
	for (const wx of [86, -64, -42]) {
		const wcx = X(wx);
		c.fillStyle = '#111310';
		c.beginPath();
		c.arc(wcx, G - 8, 8, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = grad(c, G - 12, G - 4, [
			[0, '#8a9088'],
			[1, '#3c403a']
		]);
		c.beginPath();
		c.arc(wcx, G - 8, 3.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.12)';
		c.beginPath();
		c.arc(wcx - 2, G - 11, 3, Math.PI, Math.PI * 1.6);
		c.lineTo(wcx - 2, G - 11);
		c.fill();
	}

	// rear rotor tower (tall) and front rotor hump, drawn under the body so the body's top edge stays clean
	const tower = grad(c, G - 124, G - 84, [
		[0, shade(body, 0.22)],
		[1, shade(body, -0.25)]
	]);
	c.fillStyle = tower;
	c.beginPath();
	c.moveTo(X(-158), G - 80);
	c.lineTo(X(-150), G - 116);
	c.quadraticCurveTo(X(-148), G - 124, X(-138), G - 124);
	c.lineTo(X(-98), G - 124);
	c.quadraticCurveTo(X(-90), G - 124, X(-86), G - 116);
	c.lineTo(X(-60), G - 82);
	c.closePath();
	c.fill();
	c.strokeStyle = edge;
	c.stroke();
	c.beginPath();
	c.moveTo(X(26), G - 82);
	c.quadraticCurveTo(X(36), G - 102, X(56), G - 102);
	c.lineTo(X(90), G - 102);
	c.quadraticCurveTo(X(104), G - 100, X(110), G - 84);
	c.closePath();
	c.fill();
	c.stroke();
	// engine pods on both sides of the rear tower, with exhaust
	c.fillStyle = grad(c, G - 112, G - 96, [
		[0, shade(body, 0.1)],
		[1, shade(body, -0.45)]
	]);
	round(c, X(-140), G - 112, 52, 15, 7);
	c.fill();
	c.stroke();
	c.fillStyle = '#16180f';
	round(c, X(-146), G - 109, 9, 9, 3);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.14)';
	c.fillRect(X(-134), G - 110, 38, 2);
	// grille on the front hump
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let i = 0; i < 5; i++) c.fillRect(X(50 + i * 7), G - 98, 3, 9);

	// the body: one long boxy shape, rounded nose, the tail sweeping up to the ramp
	c.fillStyle = grad(c, G - 88, G - 20, [
		[0, shade(body, 0.3)],
		[0.18, shade(body, 0.08)],
		[0.6, body],
		[1, shade(body, -0.5)]
	]);
	c.beginPath();
	c.moveTo(X(-150), G - 88);
	c.lineTo(X(92), G - 88);
	c.quadraticCurveTo(X(118), G - 88, X(132), G - 66);
	c.quadraticCurveTo(X(142), G - 48, X(136), G - 32);
	c.quadraticCurveTo(X(130), G - 20, X(114), G - 20);
	c.lineTo(X(-110), G - 20);
	c.lineTo(X(-128), G - 30);
	c.quadraticCurveTo(X(-150), G - 46, X(-158), G - 70);
	c.quadraticCurveTo(X(-160), G - 88, X(-150), G - 88);
	c.closePath();
	c.fill();
	c.save();
	c.clip();
	const side = c.createLinearGradient(X(-160), 0, X(142), 0);
	side.addColorStop(0, 'rgba(255,207,150,0.2)');
	side.addColorStop(0.4, 'rgba(255,207,150,0)');
	side.addColorStop(0.62, 'rgba(29,58,66,0)');
	side.addColorStop(1, 'rgba(29,58,66,0.36)');
	c.fillStyle = side;
	c.fillRect(X(-160), G - 90, 304, 72);
	c.restore();
	c.strokeStyle = edge;
	c.lineWidth = 0.6;
	c.stroke();
	c.lineWidth = 1;
	// the thin hot edge where the low sun catches the roof
	c.fillStyle = 'rgba(255,196,60,0.45)';
	c.fillRect(X(-146), G - 88.3, 238, 0.6);
	// top shine along the roof
	c.fillStyle = 'rgba(255,255,255,0.16)';
	round(c, X(-146), G - 86, 232, 3, 1.5);
	c.fill();

	// fuel sponsons along the lower side
	c.fillStyle = grad(c, G - 50, G - 22, [
		[0, shade(body, 0.12)],
		[0.45, shade(body, -0.12)],
		[1, shade(body, -0.6)]
	]);
	round(c, X(-92), G - 50, 132, 30, 13);
	c.fill();
	c.strokeStyle = edge;
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.13)';
	round(c, X(-84), G - 47, 116, 3, 1.5);
	c.fill();
	if (hp.plates) {
		// bolted-on armour plates on the sponson
		c.fillStyle = 'rgba(20,24,16,0.55)';
		round(c, X(-80), G - 42, 40, 14, 2);
		c.fill();
		round(c, X(10), G - 42, 40, 14, 2);
		c.fill();
		rivets(c, X(-78), X(-44), G - 40, 6);
		rivets(c, X(12), X(46), G - 40, 6);
	}
	if (hp.pods) {
		// rocket pods hung under the sponson
		c.fillStyle = grad(c, G - 26, G - 16, [
			[0, shade(body, -0.2)],
			[1, shade(body, -0.6)]
		]);
		round(c, X(-30), G - 25, 46, 10, 5);
		c.fill();
		c.fillStyle = '#ff6a1a';
		for (let i = 0; i < 3; i++) {
			c.beginPath();
			c.arc(X(14), G - 22.5 + i * 2.6, 1.1, 0, Math.PI * 2);
			c.fill();
		}
	}

	// a row of round portholes
	for (let i = 0; i < 7; i++) {
		const px = X(-118 + i * 22);
		const py = G - 66;
		c.fillStyle = shade(body, -0.55);
		c.beginPath();
		c.arc(px, py, 6.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = grad(c, py - 5, py + 5, [
			[0, '#c8a47a'],
			[0.45, '#4c5450'],
			[1, '#1a2428']
		]);
		c.beginPath();
		c.arc(px, py, 4.8, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,230,190,0.5)';
		c.beginPath();
		c.arc(px - 1.4, py - 1.6, 1.6, 0, Math.PI * 2);
		c.fill();
	}

	// crew door near the front, with its own window and a handle
	round(c, X(48), G - 80, 26, 54, 4);
	c.strokeStyle = 'rgba(0,0,0,0.42)';
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.07)';
	c.fill();
	c.fillStyle = shade(body, -0.55);
	round(c, X(53), G - 75, 16, 12, 3);
	c.fill();
	c.fillStyle = grad(c, G - 74, G - 64, [
		[0, '#c8a47a'],
		[1, '#1e2a2e']
	]);
	round(c, X(54.5), G - 73.5, 13, 9, 2);
	c.fill();
	c.fillStyle = '#d0d4c8';
	c.fillRect(X(68), G - 54, 3, 6);

	// cockpit glass: a big wrap-around windscreen + a chin window, each with a shine
	c.fillStyle = grad(c, G - 86, G - 48, [
		[0, '#7e8478'],
		[0.4, '#b8926a'],
		[0.7, '#4a4a44'],
		[1, '#1c2629']
	]);
	c.beginPath();
	c.moveTo(X(90), G - 84);
	c.quadraticCurveTo(X(116), G - 84, X(128), G - 64);
	c.lineTo(X(132), G - 54);
	c.lineTo(X(96), G - 54);
	c.closePath();
	c.fill();
	c.strokeStyle = edge;
	c.stroke();
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.fillRect(X(110), G - 82, 2.5, 28);
	c.fillStyle = grad(c, G - 48, G - 30, [
		[0, '#8a7a60'],
		[1, '#1c2629']
	]);
	c.beginPath();
	c.moveTo(X(110), G - 48);
	c.lineTo(X(134), G - 48);
	c.quadraticCurveTo(X(134), G - 38, X(128), G - 32);
	c.lineTo(X(112), G - 34);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,236,200,0.4)';
	c.beginPath();
	c.moveTo(X(96), G - 81);
	c.quadraticCurveTo(X(110), G - 80, X(118), G - 72);
	c.lineTo(X(115), G - 70);
	c.quadraticCurveTo(X(108), G - 77, X(97), G - 78);
	c.closePath();
	c.fill();

	// paint extras
	if (hp.stripe) {
		c.fillStyle = hp.stripe;
		c.fillRect(X(-154), G - 56, 244, 2.5);
		c.fillRect(X(-138), G - 120, 46, 2);
	}
	stencil(c, 'AB-01', X(-116), G - 92, 9, hp.gold ? '#5a3a08' : '#cfc8a8', 'center');
	stencil(c, 'CARGO', X(-30), G - 30, 7, hp.gold ? '#5a3a08' : 'rgba(207,200,168,0.7)', 'center');
	// rotor masts + hubs
	const hubs: [number, number][] = [
		[X(-118), G - 126],
		[X(73), G - 104]
	];
	c.fillStyle = '#20241c';
	for (const [hx, hy] of hubs) {
		c.fillRect(hx - 4, hy, 8, 5);
		round(c, hx - 9, hy - 4, 18, 6, 3);
		c.fill();
	}

}

function augmentTube(c: Ctx, x: number, bot: number, t: number, o: HqDrawOpts) {
	const top = bot - 148;
	// base + cap
	c.fillStyle = memoGrad(c, 'tubeBase', () => chromeGrad(c, bot - 16, bot));
	round(c, x - 36, bot - 16, 72, 16, 3);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.7;
	c.stroke();
	c.fillStyle = memoGrad(c, 'tubeCap', () => chromeGrad(c, top, top + 14));
	round(c, x - 34, top, 68, 14, 3);
	c.fill();
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = 'rgba(255,255,255,0.7)';
	c.fillRect(x - 30, top + 1.5, 14, 1);
	c.fillRect(x - 32, bot - 14.5, 14, 1);
	c.fillStyle = 'rgba(14,8,5,0.75)';
	c.fillRect(x - 28, bot - 10.5, 56, 5);
	for (let i = 0; i < 5; i++) {
		c.fillStyle = Math.sin(t * 3 + i) > 0 ? '#86cfc0' : '#1a302c';
		c.fillRect(x - 24 + i * 11, bot - 9, 6, 2);
	}
	// glass + liquid
	const gx = x - 27;
	const gw = 54;
	const gy = top + 14;
	const gh = bot - 16 - gy;
	c.fillStyle = memoGrad(c, 'tubeGlass', () =>
		grad(c, gy, gy + gh, [
			[0, 'rgba(110,200,180,0.12)'],
			[1, 'rgba(100,190,170,0.34)']
		])
	);
	c.fillRect(gx, gy, gw, gh);
	const lvl = gy + 10 + Math.sin(t * 1.5) * 2;
	c.fillStyle = 'rgba(160,230,210,0.45)';
	c.fillRect(gx, lvl, gw, 1);
	// the figure floating inside: a dark silhouette of you
	c.save();
	c.beginPath();
	c.rect(gx, gy, gw, gh);
	c.clip();
	c.globalAlpha = 0.45;
	const bob = Math.sin(t * 1.2) * 3;
	c.fillStyle = '#062a26';
	c.beginPath();
	c.arc(x, gy + 26 + bob, 8, 0, Math.PI * 2);
	c.fill();
	round(c, x - 10, gy + 36 + bob, 20, 40, 6);
	c.fill();
	c.fillRect(x - 8, gy + 74 + bob, 6, 36);
	c.fillRect(x + 2, gy + 74 + bob, 6, 36);
	c.fillRect(x - 16, gy + 40 + bob, 5, 30);
	c.fillRect(x + 11, gy + 40 + bob, 5, 30);
	c.globalAlpha = 1;
	c.fillStyle = hexA(o.look.accent.length === 7 ? o.look.accent : '#ff3b2f', 0.8);
	c.fillRect(x - 3, gy + 25 + bob, 2, 2);
	c.fillRect(x + 1, gy + 25 + bob, 2, 2);
	// bubbles
	for (let i = 0; i < 9; i++) {
		const yy = gy + gh - ((t * 26 + i * 17) % gh);
		c.fillStyle = 'rgba(210,255,250,0.7)';
		c.beginPath();
		c.arc(gx + 6 + ((i * 13) % (gw - 12)) + Math.sin(t * 3 + i) * 2, yy, 1.2 + (i % 3) * 0.6, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
	// glass shine + edge
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(gx + 6, gy, 4, gh);
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.fillRect(gx + 13, gy, 2, gh);
	c.strokeStyle = 'rgba(210,240,232,0.42)';
	c.strokeRect(gx + 0.5, gy, gw - 1, gh);
	// the warm lab lamp from the left catches the glass's left edge, the teal shadow its right
	c.fillStyle = 'rgba(255,207,150,0.22)';
	c.fillRect(gx, gy, 1.4, gh);
	c.fillStyle = 'rgba(29,58,66,0.3)';
	c.fillRect(gx + gw - 8, gy, 8, gh);
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, x, bot - 70, 70, '#6cc8b4', 0.1);
	c.restore();
}

// ---------------------------------------------------------------------------------------------------------------------
// light: lamp cones and floating dust, added on top

function light(c: Ctx, t: number, vis: (x0: number, x1: number, y0: number, y1: number) => boolean) {
	c.save();
	c.globalCompositeOperation = 'lighter';
	LAMPS.forEach((l, li) => {
		const top = CEILS[l.f] + 26;
		const bot = FLOORS[l.f];
		// the cones lean a little to the right: the light in the world comes from the left (STILGUIDE §2)
		const lean = l.w * 0.16;
		if (!vis(l.x - l.w, l.x + l.w + lean, top, bot)) return;
		// a painted room has its light in the picture
		if (hasRoomPic(l.room)) return;
		const flick = (l.room === 'armory' && Math.sin(t * 23) > 0.97) || (l.room === 'pgarage' && Math.sin(t * 0.9) > 0.985 && Math.sin(t * 41) > 0) ? 0.5 : 1;
		// gradients are made once per lamp (and flicker state) and reused every frame
		c.fillStyle = memoGrad(c, `cone${li}|${flick}`, () => {
			const g = c.createLinearGradient(0, top, 0, bot);
			g.addColorStop(0, hexA(l.col, 0.15 * flick));
			g.addColorStop(1, hexA(l.col, 0.012));
			return g;
		});
		c.beginPath();
		c.moveTo(l.x - 15, top);
		c.lineTo(l.x + 15, top);
		c.lineTo(l.x + l.w + lean, bot);
		c.lineTo(l.x - l.w + lean, bot);
		c.fill();
		// pool on the floor
		c.save();
		c.translate(l.x + lean, bot);
		c.scale(1, 0.12);
		c.fillStyle = memoGrad(c, `pool${li}|${flick}`, () => {
			const pg = c.createRadialGradient(0, 0, 0, 0, 0, l.w);
			pg.addColorStop(0, hexA(l.col, 0.2 * flick));
			pg.addColorStop(1, hexA(l.col, 0));
			return pg;
		});
		c.beginPath();
		c.arc(0, 0, l.w, 0, Math.PI * 2);
		c.fill();
		c.restore();
		c.fillStyle = memoGrad(c, `bulb${li}|${flick}`, () => {
			const g = c.createRadialGradient(l.x, top, 0, l.x, top, 22);
			g.addColorStop(0, hexA(l.col, 0.32 * flick));
			g.addColorStop(1, hexA(l.col, 0));
			return g;
		});
		c.fillRect(l.x - 22, top - 22, 44, 44);
		// dust in the beam
		for (let i = 0; i < 6; i++) {
			const m = MOTES[(i + l.x) % MOTES.length];
			const k = (m.y + t * m.v * 0.08) % 1;
			const yy = top + k * (bot - top);
			const half = 15 + (l.w - 15) * k;
			const xx = l.x + lean * k + (m.x * 2 - 1) * half * 0.8 + Math.sin(t * 0.7 + m.k * 9) * 3;
			c.fillStyle = `rgba(255,220,170,${(0.3 * Math.sin(k * Math.PI)).toFixed(2)})`;
			c.fillRect(xx, yy, 1.1, 1.1);
		}
	});
	c.restore();
}


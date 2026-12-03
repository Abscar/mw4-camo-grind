/**
 * The HQ editor's building pieces in the HQ (2026-12-03, hq.ts RIDES / SECRETS / Area.piece): corridors, the catwalk,
 * the lift shaft and its car, the fireman's pole, the slide and the secret door. Each is a GPT picture
 * (`assets/mayhem/hq/piece-<name>.webp`, orders in ritningar/till-designer/36-hq-bitar) laid out to the piece's size;
 * a missing picture falls back to a plain stand-in so the piece still shows where it is. World space throughout.
 */
import { AREA, RIDES, SECRETS, SLIDE_RUN, STAIR_H, worldBox, type Area, type Hq, type Join, type Ride } from './hq.ts';
import { hasRoomPic, roomPic } from './roomPics.ts';
import { WF } from './warfilm.ts';
import type { RoomId } from './hq.ts';

type Ctx = CanvasRenderingContext2D;
/** how high the catwalk deck is in its painting (from the bottom, share of the height) */
const BRIDGE_DECK = 0.253;
/** where the slide painting's sliding surface is at its top-left and bottom-right ends (share of its height) */
const SLIDE_TOP = 0.107;
const SLIDE_BOT = 0.87;
const pic = (name: string) => (hasRoomPic(`piece-${name}` as RoomId) ? roomPic(`piece-${name}` as RoomId) : null);

/** a picture repeated sideways across x0 … x1, `h` tall with its bottom at `bot`; every other copy mirrored so the edges always meet */
function tileX(c: Ctx, img: HTMLImageElement, x0: number, x1: number, bot: number, h: number) {
	const w = (h * img.naturalWidth) / img.naturalHeight;
	c.save();
	c.beginPath();
	c.rect(x0, bot - h, x1 - x0, h);
	c.clip();
	for (let x = x0, n = 0; x < x1; x += w, n++) {
		if (n % 2 === 0) c.drawImage(img, x, bot - h, w + 0.5, h);
		else {
			c.save();
			c.translate(x + w, 0);
			c.scale(-1, 1);
			c.drawImage(img, -0.5, bot - h, w + 0.5, h);
			c.restore();
		}
	}
	c.restore();
}
/** a picture repeated downwards across y0 … y1, `w` wide round x */
function tileY(c: Ctx, img: HTMLImageElement, x: number, w: number, y0: number, y1: number) {
	const h = (w * img.naturalHeight) / img.naturalWidth;
	c.save();
	c.beginPath();
	c.rect(x - w / 2, y0, w, y1 - y0);
	c.clip();
	for (let y = y0; y < y1; y += h) c.drawImage(img, x - w / 2, y, w, h + 0.5);
	c.restore();
}

/** a corridor or a catwalk: its painting tiled along it (a catwalk hangs in the open, no casing round it) */
export function pieceArea(c: Ctx, a: Area) {
	const b = worldBox(a);
	const img = pic(a.piece === 'bridge' ? 'bridge' : 'hall');
	if (img) {
		// the corridor's floor is its bottom edge; the catwalk's deck sits BRIDGE_DECK up from the bottom of its painting
		if (a.piece !== 'bridge') return tileX(c, img, b.x0, b.x1, b.y0 + 5, STAIR_H + 5);
		const h = STAIR_H / (1 - BRIDGE_DECK);
		return tileX(c, img, b.x0, b.x1, b.y0 + h * BRIDGE_DECK, h);
	}
	if (a.piece === 'bridge') {
		c.fillStyle = WF.steelDark;
		c.fillRect(b.x0, b.y0, b.x1 - b.x0, 8);
		c.fillRect(b.x0, b.y0 - 40, b.x1 - b.x0, 3);
		for (let x = b.x0 + 4; x < b.x1; x += 40) c.fillRect(x, b.y0 - 40, 3, 40);
		return;
	}
	c.fillStyle = '#26271f';
	c.fillRect(b.x0, b.y0 - STAIR_H, b.x1 - b.x0, STAIR_H);
	c.fillStyle = '#4a4a40';
	c.fillRect(b.x0, b.y0, b.x1 - b.x0, 8);
}

/** a catwalk has no casing: true = skip the concrete round it */
export const openPiece = (a: Area) => a.piece === 'bridge';

/** the rides: shafts, poles and slides behind you, the lift's car where it is */
export function rides(c: Ctx, on: Set<string>, hq: Hq) {
	RIDES.forEach((r, i) => {
		if (!r.stops.some((s) => on.has(s.key))) return;
		if (r.kind === 'lift') lift(c, r, hq.cars[i]);
		else if (r.kind === 'pole') pole(c, r);
		else slide(c, r);
	});
}

/** the car is wide enough for you to stand in (its painting: open middle, floor plate at the bottom) */
const LIFT_W = 110;
const CAR_H = 150;
/** how much of the car painting is its floor plate (that part sinks under the floor line) */
const CAR_PLATE = 0.12;
function lift(c: Ctx, r: Ride, carY: number) {
	const top = r.stops[0].wy - CAR_H - 30;
	const bot = r.stops[r.stops.length - 1].wy + 4;
	const shaft = pic('lift-shaft');
	if (shaft) tileY(c, shaft, r.wx, LIFT_W + 12, top, bot);
	else {
		c.fillStyle = '#0c0d0b';
		c.fillRect(r.wx - LIFT_W / 2 - 6, top, LIFT_W + 12, bot - top);
		c.fillStyle = WF.steelDark;
		c.fillRect(r.wx - LIFT_W / 2 - 6, top, 4, bot - top);
		c.fillRect(r.wx + LIFT_W / 2 + 2, top, 4, bot - top);
	}
	// a door frame on every floor it stops at
	const door = pic('lift-door');
	for (const s of r.stops) {
		if (door) c.drawImage(door, r.wx - LIFT_W / 2 - 10, s.wy - CAR_H - 14, LIFT_W + 20, ((LIFT_W + 20) * door.naturalHeight) / door.naturalWidth);
	}
	const car = pic('lift-car');
	if (car) {
		const h = (LIFT_W * car.naturalHeight) / car.naturalWidth;
		c.drawImage(car, r.wx - LIFT_W / 2, carY - h * (1 - CAR_PLATE), LIFT_W, h);
	} else {
		c.fillStyle = 'rgba(160,150,120,0.25)';
		c.fillRect(r.wx - LIFT_W / 2, carY - CAR_H, LIFT_W, CAR_H);
		c.fillStyle = WF.steel;
		c.fillRect(r.wx - LIFT_W / 2, carY - CAR_H, LIFT_W, 5);
		c.fillRect(r.wx - LIFT_W / 2, carY, LIFT_W, 5);
	}
}

function pole(c: Ctx, r: Ride) {
	const top = r.stops[0].wy - STAIR_H;
	const bot = r.stops[1].wy;
	const img = pic('pole');
	const hole = pic('pole-hole');
	if (img) tileY(c, img, r.wx, 18, top, bot);
	else {
		c.fillStyle = '#b8b2a0';
		c.fillRect(r.wx - 3, top, 6, bot - top);
	}
	// the hole in the upper floor
	if (hole) c.drawImage(hole, r.wx - 30, r.stops[0].wy - 6, 60, (60 * hole.naturalHeight) / hole.naturalWidth);
	else {
		c.fillStyle = '#060706';
		c.fillRect(r.wx - 22, r.stops[0].wy, 44, 9);
	}
}

function slide(c: Ctx, r: Ride) {
	const x0 = r.wx;
	const y0 = r.stops[0].wy;
	const x1 = r.wx + r.dir * SLIDE_RUN;
	const y1 = r.stops[1].wy;
	const img = pic('slide');
	if (img) {
		// the painted slide runs from its top left to its bottom right: stretched to the run, mirrored for a left slide
		// (the chute's sliding surface is SLIDE_TOP down from its top at the left end, SLIDE_BOT at the right end)
		const h = (y1 - y0) / (SLIDE_BOT - SLIDE_TOP);
		c.save();
		c.translate(x0, y0 - h * SLIDE_TOP);
		c.scale(r.dir, 1);
		c.drawImage(img, -30, 0, SLIDE_RUN + 60, h);
		c.restore();
		return;
	}
	c.strokeStyle = '#8a5a2a';
	c.lineWidth = 14;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(x0, y0 - 6);
	c.bezierCurveTo(x0 + r.dir * SLIDE_RUN * 0.5, y0, x0 + r.dir * SLIDE_RUN * 0.5, y1, x1, y1 - 6);
	c.stroke();
	c.lineWidth = 1;
}

/** the secret doors: a wall panel standing in the doorway that slides up into the ceiling as it opens (k 0 … 1) */
export function secretDoors(c: Ctx, on: Set<string>, hq: Hq) {
	SECRETS.forEach((j, i) => {
		if (!on.has(j.a) && !on.has(j.b)) return;
		secretDoor(c, j, hq.doors[i] ?? 0);
	});
}
function secretDoor(c: Ctx, j: Join, k: number) {
	const a = worldBox(AREA.get(j.a)!);
	const wx = a.x1;
	const bot = a.y1;
	const top = bot - (AREA.get(j.a)!.room ? 230 : STAIR_H);
	const h = 130;
	const y = bot - h - k * (h - 8);
	c.save();
	c.beginPath();
	c.rect(wx - 20, top, 40, bot - top);
	c.clip();
	const img = pic('secret');
	// the wall above the doorway
	c.fillStyle = '#1d1e1a';
	c.fillRect(wx - 14, top, 28, bot - h - top);
	if (img) c.drawImage(img, wx - 18, y, 36, h);
	else {
		c.fillStyle = '#34352e';
		c.fillRect(wx - 14, y, 28, h);
	}
	c.restore();
}

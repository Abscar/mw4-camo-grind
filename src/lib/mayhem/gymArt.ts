/**
 * Draws the HQ gym (2026-11-29, gym.ts) on the HQ canvas: the basement room past the Simulation room with a squat rack
 * (the station), a mirror wall, dumbbells, kettlebells, a punching bag, a neon sign and a chalkboard with your Strength
 * level, plus the plate you press while you train. Our own drawings.
 * 2026-11-30, war-film look (ritningar/art-style/STILGUIDE.md): a caged work lamp over the mirror is the warm light from
 * the left, the room keeps its red accent but muted (oxide rubber, oxblood leather), steel lit from the upper left,
 * chrome only on the bar, the handles and the hubs. The grade is roomFilm.ts's roomGrade (from hqWorkshopArt's
 * stillRoomExtras); the lamp's bulb glows over it (ROOM_GLOW).
 * hqRender.ts calls stillGym (into its cached room picture), liveGym every frame, and liftPose / drawPlate for you.
 */
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import { paintFigure, type GunPic, type Look, type Pose } from './painter.ts';
import { growBulk, growSize, growWide } from './gym.ts';
import { WF, WF_FONT, chromeGrad, CHROME_EDGE, flame, groundShadow, lightGrad, litBox, memoGrad } from './warfilm.ts';
import { drawSprite } from './miniPics.ts';
import { ROOM_GLOW, cageLamp, chromeBar, liveLampGlow, stencilWF } from './roomFilm.ts';

type Ctx = CanvasRenderingContext2D;

const R = ROOM_BY_ID.get('gym')!;
const X0 = R.x0;
const X1 = R.x1;
const TOP = CEILS[1];
const BOT = FLOORS[1];
/** the squat rack (the station) */
const RACK = R.sx;
/** the caged work lamp over the mirror: the room's warm light */
const LAMP: [number, number] = [X0 + 73, TOP + 26];

/** what the gym drawing needs from the page */
export interface GymDraw {
	lv: number;
	maxLv: number;
	/** reps done today, today's cap */
	today: number;
	cap: number;
	streak: number;
}
/** the gym's numbers for the HQ's training box too */
export interface GymInfo extends GymDraw {
	/** gains into the next level and what it costs (0 = max level) */
	into: number;
	need: number;
	hp: number;
	melee: number;
	/** the streak bonus in % */
	bonus: number;
}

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
/** a rubber bumper plate seen from the side of the bar: lit from the upper left, a raised rim, a muted red ring, a chrome hub */
export function drawPlate(c: Ctx, x: number, y: number, r: number, col = '#26282a') {
	const g = c.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r * 1.05);
	g.addColorStop(0, litPlate(col));
	g.addColorStop(0.55, col);
	g.addColorStop(1, shadePlate(col));
	c.fillStyle = g;
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.55)';
	c.lineWidth = 0.5;
	c.stroke();
	// the rim catches the light on the upper left, falls into shadow on the lower right
	c.lineWidth = 1.1;
	c.strokeStyle = 'rgba(255,220,180,0.28)';
	c.beginPath();
	c.arc(x, y, r - 1.8, Math.PI * 0.95, Math.PI * 1.75);
	c.stroke();
	c.strokeStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.arc(x, y, r - 1.8, Math.PI * 0.05, Math.PI * 0.75);
	c.stroke();
	c.strokeStyle = '#8a3a2a';
	c.lineWidth = 1.1;
	c.beginPath();
	c.arc(x, y, r * 0.55, 0, Math.PI * 2);
	c.stroke();
	const hr = Math.max(1.6, r * 0.18);
	c.fillStyle = chromeGrad(c, y - hr, y + hr);
	c.beginPath();
	c.arc(x, y, hr, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.4;
	c.stroke();
	c.lineWidth = 1;
}
const MIXED = new Map<string, string>();
function mixHex(a: string, b: string, k: number) {
	const key = a + b + k;
	let v = MIXED.get(key);
	if (!v) {
		const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
		const ch = (sh: number) => Math.round(((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * k);
		MIXED.set(key, (v = `rgb(${ch(16)},${ch(8)},${ch(0)})`));
	}
	return v;
}
const litPlate = (col: string) => mixHex(col, WF.warm, 0.22);
const shadePlate = (col: string) => mixHex(col, WF.cool, 0.4);
/** a hex dumbbell seen from the front: rubber hex heads with a number, a chrome knurled handle (2026-11-30 redraw) */
function dumbbell(c: Ctx, x: number, y: number, w: number, r: number, kg: number) {
	// the handle
	c.fillStyle = chromeGrad(c, y - 1.4, y + 1.4);
	c.fillRect(x - w / 2, y - 1.3, w, 2.6);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let i = 1; i < w / 1.4 - 1; i++) c.fillRect(x - w / 2 + i * 1.4, y - 1.3, 0.4, 2.6);
	// the heads: hexagons (a box with clipped corners), lit on top, a little rim of shadow
	const hw = 2.6 + r * 0.22;
	for (const hx of [x - w / 2 - hw, x + w / 2 + hw]) {
		c.fillStyle = grad(c, y - r, y + r, [
			[0, '#54524c'],
			[0.35, '#26272a'],
			[1, '#0e1214']
		]);
		c.beginPath();
		c.moveTo(hx - hw, y - r * 0.5);
		c.lineTo(hx - hw * 0.55, y - r);
		c.lineTo(hx + hw * 0.55, y - r);
		c.lineTo(hx + hw, y - r * 0.5);
		c.lineTo(hx + hw, y + r * 0.5);
		c.lineTo(hx + hw * 0.55, y + r);
		c.lineTo(hx - hw * 0.55, y + r);
		c.lineTo(hx - hw, y + r * 0.5);
		c.closePath();
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.22)';
		c.fillRect(hx - hw * 0.55, y - r, hw * 1.1, 0.6);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(hx - hw, y - r * 0.5, 0.6, r);
	}
	// the weight painted on the right head
	c.font = `700 ${Math.max(2.6, r * 0.62)}px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#c8603e';
	c.fillText(String(kg), x + w / 2 + hw, y + r * 0.3);
	c.textAlign = 'left';
}
/** the two-tier dumbbell rack: steel frame with angled saddles, ten dumbbells getting heavier left to right */
function dumbbellRack(c: Ctx) {
	const x0 = X0 + 20;
	const x1 = X0 + 150;
	groundShadow(c, (x0 + x1) / 2, BOT, (x1 - x0) / 2 + 8, 0.5);
	// uprights (box steel, lit edge) and feet
	for (const ux of [x0 + 2, x1 - 6]) {
		c.fillStyle = hgrad(c, ux, ux + 4, [
			[0, '#6a6a5e'],
			[0.4, '#3a3c38'],
			[1, '#1a1c1c']
		]);
		c.fillRect(ux, BOT - 42, 4, 42);
		c.fillStyle = '#16181b';
		c.fillRect(ux - 3, BOT - 2, 10, 2);
	}
	// the saddles: a tray that tips toward you, with a rubber lip
	for (const ty of [BOT - 40, BOT - 20]) {
		c.fillStyle = grad(c, ty - 1, ty + 4, [
			[0, '#6a6a5e'],
			[1, '#2a2c2a']
		]);
		c.beginPath();
		c.moveTo(x0, ty);
		c.lineTo(x1, ty);
		c.lineTo(x1 - 1, ty + 4);
		c.lineTo(x0 + 1, ty + 4);
		c.closePath();
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.35)';
		c.fillRect(x0, ty, x1 - x0, 0.6);
		c.fillStyle = '#7a3024';
		c.fillRect(x0, ty + 3.2, x1 - x0, 0.8);
	}
	for (let i = 0; i < 5; i++) {
		dumbbell(c, X0 + 38 + i * 24, BOT - 45, 7, 4 + i * 0.6, 4 + i * 2);
		dumbbell(c, X0 + 38 + i * 24, BOT - 25.5, 7, 5 + i * 0.7, 16 + i * 4);
	}
	// a towel hung over the left upright
	c.fillStyle = grad(c, BOT - 42, BOT - 24, [
		[0, '#d8d0bc'],
		[1, '#8a8474']
	]);
	c.beginPath();
	c.moveTo(x0 - 1, BOT - 42);
	c.lineTo(x0 + 7, BOT - 42);
	c.lineTo(x0 + 7.5, BOT - 26);
	c.lineTo(x0 + 3.4, BOT - 24.4);
	c.lineTo(x0 - 1.6, BOT - 27);
	c.closePath();
	c.fill();
	c.fillStyle = '#8a3a2a';
	c.fillRect(x0 - 1.4, BOT - 29.5, 9, 0.8);
	// kettlebells: round iron, a flat base, a handle, a number
	for (let i = 0; i < 3; i++) {
		const kx = X0 + 160 + i * 14;
		const kr = 4.5 + i * 1.2;
		const ky = BOT - kr;
		groundShadow(c, kx, BOT, kr + 3, 0.5);
		c.strokeStyle = '#2a2c2c';
		c.lineWidth = 1.8;
		c.beginPath();
		c.arc(kx, ky - kr * 0.85, kr * 0.62, Math.PI * 1.05, Math.PI * 1.95);
		c.stroke();
		c.strokeStyle = 'rgba(255,255,255,0.25)';
		c.lineWidth = 0.5;
		c.beginPath();
		c.arc(kx, ky - kr * 0.85, kr * 0.7, Math.PI * 1.2, Math.PI * 1.5);
		c.stroke();
		c.lineWidth = 1;
		const g = c.createRadialGradient(kx - kr * 0.4, ky - kr * 0.4, 0.5, kx, ky, kr);
		g.addColorStop(0, '#6a665a');
		g.addColorStop(0.5, '#2a2a28');
		g.addColorStop(1, '#0c1214');
		c.fillStyle = g;
		c.beginPath();
		c.arc(kx, ky, kr, Math.PI * 0.25, Math.PI * 0.75, true);
		c.closePath();
		c.fill();
		c.fillStyle = ['#b8963a', '#5c6a44', '#8a3a2a'][i];
		c.fillRect(kx - 1.6, ky - 0.6, 3.2, 1.6);
	}
}
/** the water cooler: a cabinet with a lit recess, hot and cold taps, a drip tray, a cup holder and the big blue bottle */
function waterCooler(c: Ctx, x: number) {
	const w = 22;
	const x0 = x - w / 2;
	const top = BOT - 54;
	groundShadow(c, x, BOT, w / 2 + 6, 0.55);
	// the bottle: blue water inside clear plastic, ribs, a few bubbles, a shine
	c.fillStyle = grad(c, top - 26, top, [
		[0, 'rgba(130,175,195,0.5)'],
		[1, 'rgba(50,100,130,0.72)']
	]);
	c.beginPath();
	c.moveTo(x0 + 2, top - 4);
	c.lineTo(x0 + 2, top - 22);
	c.quadraticCurveTo(x0 + 2, top - 26, x0 + 6, top - 26);
	c.lineTo(x0 + w - 6, top - 26);
	c.quadraticCurveTo(x0 + w - 2, top - 26, x0 + w - 2, top - 22);
	c.lineTo(x0 + w - 2, top - 4);
	c.lineTo(x + 3, top);
	c.lineTo(x - 3, top);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(170,205,215,0.45)';
	c.fillRect(x0 + 2, top - 20, w - 4, 1);
	c.fillStyle = 'rgba(20,60,90,0.35)';
	for (const ry of [top - 16, top - 10]) c.fillRect(x0 + 2, ry, w - 4, 0.8);
	c.fillStyle = 'rgba(255,255,255,0.7)';
	c.fillRect(x0 + 4, top - 23, 1.2, 17);
	for (const [bx, by, br] of [
		[x + 2, top - 8, 0.9],
		[x + 4, top - 13, 0.6],
		[x - 1, top - 18, 0.7]
	] as const) {
		c.beginPath();
		c.arc(bx, by, br, 0, Math.PI * 2);
		c.fill();
	}
	// the cabinet
	c.fillStyle = hgrad(c, x0, x0 + w, [
		[0, '#d8d2c0'],
		[0.5, '#aaa494'],
		[1, '#5a6460']
	]);
	round(c, x0, top, w, 54, 2);
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.5;
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = '#9a9484';
	c.fillRect(x0, top, w, 3);
	c.fillStyle = 'rgba(255,240,215,0.6)';
	c.fillRect(x0 + 1, top + 0.4, w - 2, 0.6);
	// the recess with two taps and a drip tray
	c.fillStyle = grad(c, top + 8, top + 24, [
		[0, '#1e2228'],
		[1, '#3a4048']
	]);
	round(c, x0 + 3, top + 8, w - 6, 17, 1.5);
	c.fill();
	for (const [tx, col] of [
		[x - 4, '#46708a'],
		[x + 4, '#9a3a2a']
	] as const) {
		c.fillStyle = col;
		round(c, tx - 2, top + 9.5, 4, 4, 1);
		c.fill();
		c.fillStyle = '#c8ced4';
		c.fillRect(tx - 0.7, top + 13.5, 1.4, 2.4);
	}
	c.fillStyle = grad(c, top + 21, top + 24, [
		[0, '#c8ced4'],
		[1, '#5a6068']
	]);
	c.fillRect(x0 + 4, top + 21, w - 8, 3);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let i = 0; i < 5; i++) c.fillRect(x0 + 5.5 + i * 2.6, top + 21.6, 1.2, 0.6);
	// the lower door, a vent and the brand plate
	c.strokeStyle = 'rgba(0,0,0,0.2)';
	c.strokeRect(x0 + 3.5, top + 28.5, w - 7, 23);
	c.fillStyle = 'rgba(0,0,0,0.25)';
	for (let i = 0; i < 4; i++) c.fillRect(x0 + 6, top + 42 + i * 2, w - 12, 0.8);
	c.fillStyle = '#46607a';
	round(c, x - 4, top + 32, 8, 3, 1);
	c.fill();
	// the paper cup holder on the side, a cup at its mouth
	c.fillStyle = hgrad(c, x0 + w, x0 + w + 4, [
		[0, '#c8ced4'],
		[1, '#6a7078']
	]);
	c.fillRect(x0 + w, top + 6, 3.4, 16);
	c.fillStyle = '#d8d2c0';
	c.beginPath();
	c.moveTo(x0 + w + 0.2, top + 22);
	c.lineTo(x0 + w + 3.2, top + 22);
	c.lineTo(x0 + w + 2.6, top + 25);
	c.lineTo(x0 + w + 0.8, top + 25);
	c.fill();
}
/** a chalk bucket with a block of chalk and dust round the rim */
function chalkBucket(c: Ctx, x: number) {
	const w = 16;
	const x0 = x - w / 2;
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.beginPath();
	c.ellipse(x, BOT - 0.5, w / 2 + 6, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = hgrad(c, x0, x0 + w, [
		[0, '#d8d2c0'],
		[0.4, '#b0aa98'],
		[1, '#5a6058']
	]);
	c.beginPath();
	c.moveTo(x0, BOT - 15);
	c.lineTo(x0 + w, BOT - 15);
	c.lineTo(x0 + w - 1.5, BOT);
	c.lineTo(x0 + 1.5, BOT);
	c.closePath();
	c.fill();
	c.fillStyle = '#9a968a';
	c.fillRect(x0 - 0.6, BOT - 16, w + 1.2, 1.6);
	c.fillStyle = 'rgba(0,0,0,0.15)';
	c.fillRect(x0 + 1, BOT - 11, w - 2, 0.6);
	c.fillRect(x0 + 1.2, BOT - 4, w - 2.4, 0.6);
	// the chalk heaped inside, a block on top, dust
	c.fillStyle = '#ffffff';
	c.beginPath();
	c.ellipse(x, BOT - 15.6, w / 2 - 1, 2, 0, Math.PI, 0);
	c.fill();
	c.fillStyle = '#f4f2ec';
	c.fillRect(x - 2, BOT - 20, 6, 4);
	c.fillStyle = 'rgba(0,0,0,0.12)';
	c.fillRect(x + 2.6, BOT - 20, 1.4, 4);
	c.fillStyle = 'rgba(255,255,255,0.7)';
	for (let i = 0; i < 7; i++) c.fillRect(x0 + (i * 2.3) % w, BOT - 14 + ((i * 5) % 9), 0.8, 0.8);
	c.fillStyle = '#8a3a2a';
	c.fillRect(x0 + 2, BOT - 9, w - 4, 2.2);
	c.font = `700 2.4px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#e8e0cc';
	c.fillText('CHALK', x, BOT - 7.2);
	c.textAlign = 'left';
}
function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}

// ---------------------------------------------------------------------------------------------------------------------
// the still room (drawn once into the cached picture)

export function stillGym(c: Ctx) {
	const rw = X1 - X0;
	// walls: old brick, each one lit from the upper left, the mortar dark
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#2a2422'],
		[1, '#141110']
	]);
	c.fillRect(X0, TOP, rw, BOT - TOP);
	for (let y = TOP + 3, row = 0; y < BOT - 60; y += 12, row++)
		for (let x = X0 + (row % 2 ? -14 : 0); x < X1; x += 28) {
			const k = Math.abs(Math.sin(x * 0.37 + y * 1.3)) % 1;
			const base = k > 0.6 ? '#46362e' : k > 0.3 ? '#3e302a' : '#362a25';
			c.fillStyle = grad(c, y + 1, y + 11, [
				[0, litPlate(base)],
				[0.5, base],
				[1, shadePlate(base)]
			]);
			c.fillRect(x + 1, y + 1, 26, 10);
			c.fillStyle = 'rgba(255,210,160,0.08)';
			c.fillRect(x + 1, y + 1, 26, 0.6);
		}
	// the rubber wainscot: oxide red, scuffed, with a rail on top
	c.fillStyle = grad(c, BOT - 60, BOT, [
		[0, '#4a2622'],
		[1, '#1e100e']
	]);
	c.fillRect(X0, BOT - 60, rw, 60);
	c.fillStyle = 'rgba(10,6,6,0.3)';
	for (let i = 0; i < 18; i++) c.fillRect(X0 + Math.abs(Math.sin(i * 7.1)) * rw, BOT - 50 + Math.abs(Math.sin(i * 3.3)) * 40, 5 + (i % 4) * 4, 0.6);
	c.fillStyle = grad(c, BOT - 62, BOT - 58, [
		[0, '#9a4a36'],
		[1, '#4a2018']
	]);
	c.fillRect(X0, BOT - 62, rw, 3);
	c.fillStyle = 'rgba(255,200,150,0.3)';
	c.fillRect(X0, BOT - 62, rw, 0.6);

	// the mirror wall on the left: a steel frame, the room reflected dim and teal, the lamp's warmth on the glass
	const mx = X0 + 24;
	const mw = 98;
	c.fillStyle = 'rgba(6,8,8,0.45)';
	c.fillRect(mx - 1, TOP + 42, mw + 6, 120);
	litBox(c, mx - 3, TOP + 40, mw + 6, 118, 1.5, '#4a4a42');
	c.fillStyle = grad(c, TOP + 43, TOP + 155, [
		[0, '#3a4644'],
		[1, '#161c1c']
	]);
	c.fillRect(mx, TOP + 43, mw, 112);
	const mg = c.createRadialGradient(mx + 49, TOP + 40, 2, mx + 49, TOP + 40, 90);
	mg.addColorStop(0, 'rgba(255,190,120,0.2)');
	mg.addColorStop(1, 'rgba(255,190,120,0)');
	c.fillStyle = mg;
	c.fillRect(mx, TOP + 43, mw, 112);
	c.fillStyle = 'rgba(255,240,220,0.09)';
	for (const k of [0.15, 0.55]) {
		c.beginPath();
		c.moveTo(mx + mw * k, TOP + 43);
		c.lineTo(mx + mw * k + 26, TOP + 43);
		c.lineTo(mx + mw * k - 14, TOP + 155);
		c.lineTo(mx + mw * k - 40, TOP + 155);
		c.closePath();
		c.fill();
	}

	// plates leaning on the wall, bottom right
	groundShadow(c, X0 + 403, BOT, 22, 0.5);
	drawPlate(c, X0 + 396, BOT - 13, 13, '#2a2c2c');
	drawPlate(c, X0 + 410, BOT - 10, 10, '#1e2022');

	// the poster: a flexed arm (our own drawing) and NO DAYS OFF, on dark card
	c.fillStyle = 'rgba(6,8,8,0.4)';
	c.fillRect(X0 + 332, TOP + 37, 64, 84);
	litBox(c, X0 + 330, TOP + 34, 64, 84, 1, '#241c1a');
	c.fillStyle = lightGrad(c, X0 + 342, TOP + 54, 44, 44, '#8a3428');
	c.beginPath();
	c.moveTo(X0 + 342, TOP + 98);
	c.quadraticCurveTo(X0 + 344, TOP + 70, X0 + 362, TOP + 66);
	c.quadraticCurveTo(X0 + 384, TOP + 58, X0 + 380, TOP + 78);
	c.quadraticCurveTo(X0 + 372, TOP + 74, X0 + 366, TOP + 82);
	c.quadraticCurveTo(X0 + 360, TOP + 92, X0 + 362, TOP + 98);
	c.closePath();
	c.fill();
	c.beginPath();
	c.arc(X0 + 380, TOP + 60, 6, 0, Math.PI * 2);
	c.fill();
	// a strip of tape holding it up
	c.fillStyle = 'rgba(200,190,160,0.35)';
	c.fillRect(X0 + 356, TOP + 31, 12, 5);

	// the chalkboard frame (its text is live): wood lit from the upper left, slate with old chalk smudges
	c.fillStyle = 'rgba(6,8,8,0.4)';
	c.fillRect(X0 + 132, TOP + 43, 66, 74);
	litBox(c, X0 + 130, TOP + 40, 66, 74, 2, '#5a4028');
	c.fillStyle = grad(c, TOP + 43, TOP + 111, [
		[0, '#26302a'],
		[1, '#161e1a']
	]);
	c.fillRect(X0 + 133, TOP + 43, 60, 68);
	c.fillStyle = 'rgba(220,225,210,0.05)';
	for (let i = 0; i < 5; i++) c.fillRect(X0 + 136 + i * 11, TOP + 48 + (i % 3) * 18, 14, 6);
	c.fillStyle = grad(c, TOP + 108, TOP + 111, [
		[0, '#6a5034'],
		[1, '#2e2216']
	]);
	c.fillRect(X0 + 133, TOP + 108, 60, 3);
	c.fillStyle = '#d8d2c0';
	c.fillRect(X0 + 140, TOP + 107, 6, 1.4);

	dumbbellRack(c);

	// the squat rack (the station): two uprights, safety arms, a base plate, a rubber mat
	c.fillStyle = 'rgba(8,8,8,0.35)';
	c.fillRect(RACK - 70, BOT - 2, 140, 2);
	groundShadow(c, RACK, BOT, 60, 0.5);
	c.fillStyle = grad(c, BOT - 4, BOT, [
		[0, '#3a3c38'],
		[1, '#161816']
	]);
	c.fillRect(RACK - 48, BOT - 4, 96, 4);
	for (const ux of [RACK - 44, RACK + 38]) {
		c.fillStyle = hgrad(c, ux, ux + 6, [
			[0, '#6a6a5e'],
			[0.4, '#45463e'],
			[1, '#1a1c1a']
		]);
		c.fillRect(ux, BOT - 150, 6, 150);
		c.fillStyle = 'rgba(8,10,10,0.55)';
		for (let y = BOT - 145; y < BOT - 10; y += 8) c.fillRect(ux + 2, y, 2, 2);
		c.fillStyle = 'rgba(255,215,160,0.22)';
		c.fillRect(ux + 0.4, BOT - 150, 0.6, 150);
	}
	for (const ax of [RACK - 52, RACK + 30]) {
		c.fillStyle = grad(c, BOT - 46, BOT - 43, [
			[0, '#a8483a'],
			[1, '#5a2018']
		]);
		c.fillRect(ax, BOT - 46, 22, 3);
		c.fillStyle = 'rgba(255,200,160,0.3)';
		c.fillRect(ax, BOT - 46, 22, 0.5);
	}
	litBox(c, RACK - 46, BOT - 152, 92, 5, 1, '#3a3c38', false);

	waterCooler(c, RACK + 81);
	chalkBucket(c, RACK + 108);
	// the lamp
	cageLamp(c, LAMP[0], LAMP[1]);
}

/** what glows over the grade: the lamp's bulb, the poster's words */
ROOM_GLOW.gym = (c: Ctx) => {
	const g = c.createRadialGradient(LAMP[0], LAMP[1] + 3, 0.5, LAMP[0], LAMP[1] + 3, 5);
	g.addColorStop(0, '#fff6dc');
	g.addColorStop(1, 'rgba(255,200,120,0)');
	c.fillStyle = g;
	c.fillRect(LAMP[0] - 5, LAMP[1] - 2, 10, 10);
	stencilWF(c, 'NO DAYS', X0 + 362, TOP + 108, 8, '#d8c8b0');
	stencilWF(c, 'OFF', X0 + 362, TOP + 116, 7, '#d8c8b0');
};

// ---------------------------------------------------------------------------------------------------------------------
// every frame: the neon, the lamp, the punching bag, the bar on its hooks, the chalkboard

/** painted = the room is its GPT picture (roomPics.ts): the neon, the bag and the rack are in it, the bar rests on its safeties */
export function liveGym(c: Ctx, t: number, g: GymDraw | null, lifting: boolean, painted = false) {
	// the neon sign over the rack: GAINS in a muted red-orange tube, a flicker now and then
	const flick = Math.sin(t * 23) > 0.96 && Math.sin(t * 1.7) > 0.3 ? 0.35 : 1;
	if (painted) {
		// the painted neon dims when it flickers
		if (flick < 1) {
			c.fillStyle = 'rgba(16,8,6,0.55)';
			c.fillRect(RACK - 36, TOP + 18, 72, 24);
		}
		if (!lifting && !drawSprite(c, 'gym-barbell', RACK, BOT - 50, 32, 0.5, 0.5)) {
			chromeBar(c, RACK - 52, BOT - 52, 104, 3, 1);
			drawPlate(c, RACK - 34, BOT - 50, 13);
			drawPlate(c, RACK + 34, BOT - 50, 13);
		}
		chalk(c, t, g);
		return;
	}
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.shadowColor = '#ff4a2a';
	c.shadowBlur = 10;
	c.font = `800 22px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = `rgba(255,120,80,${0.85 * flick})`;
	c.fillText('GAINS', RACK, TOP + 34);
	c.textAlign = 'left';
	c.shadowBlur = 0;
	c.restore();

	// the work lamp over the mirror
	liveLampGlow(c, LAMP[0], LAMP[1], t, 44);

	// the punching bag on the right, swinging gently: oxblood leather lit from the left, a chain, straps
	// (moved in from the corner 2026-11-30: the private garage's ladder comes down there)
	const bx = X1 - 66;
	const sw = Math.sin(t * 1.6) * 0.06;
	c.save();
	c.translate(bx, TOP + 6);
	c.rotate(sw);
	c.strokeStyle = '#6a6a62';
	c.lineWidth = 1.5;
	c.setLineDash([2, 1.2]);
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0, 40);
	c.stroke();
	c.setLineDash([]);
	c.lineWidth = 1;
	c.fillStyle = memoGrad(c, 'gym-bag', () =>
		hgrad(c, -15, 15, [
			[0, '#8a4a3c'],
			[0.35, '#5e2a24'],
			[1, '#22141a']
		])
	);
	c.beginPath();
	c.roundRect(-15, 40, 30, 96, 10);
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(14,8,8,0.45)';
	c.fillRect(-15, 58, 30, 3);
	c.fillRect(-15, 118, 30, 3);
	c.fillStyle = 'rgba(255,210,180,0.18)';
	c.fillRect(-11, 46, 1.4, 84);
	c.restore();

	// the bar resting on the hooks while nobody trains
	if (!lifting) {
		chromeBar(c, RACK - 46, BOT - 112, 92, 3, 1);
		drawPlate(c, RACK - 30, BOT - 110, 13);
		drawPlate(c, RACK + 30, BOT - 110, 13);
	}

	chalk(c, t, g);
}

/** the chalkboard: your Strength level, today's reps, the streak, in chalk */
function chalk(c: Ctx, t: number, g: GymDraw | null) {
	if (g) {
		const cx = X0 + 163;
		c.save();
		c.textAlign = 'center';
		c.fillStyle = '#d8dccc';
		c.font = `700 8px ${WF_FONT}`;
		c.fillText('STRENGTH', cx, TOP + 56);
		c.fillStyle = '#ece8da';
		c.font = `700 15px ${WF_FONT}`;
		c.fillText(`LV ${g.lv}`, cx, TOP + 74);
		const w = 50;
		c.fillStyle = 'rgba(220,225,210,0.22)';
		c.fillRect(cx - w / 2, TOP + 80, w, 3);
		c.fillStyle = g.today >= g.cap ? WF.gold : '#9ab872';
		c.fillRect(cx - w / 2, TOP + 80, (w * Math.min(g.today, g.cap)) / g.cap, 3);
		c.fillStyle = '#c8ccbc';
		c.font = `700 8px ${WF_FONT}`;
		c.fillText(`${Math.min(g.today, g.cap)}/${g.cap}`, cx, TOP + 94);
		c.fillStyle = '#ffb070';
		if (g.streak > 0) {
			// a little drawn flame, then the streak
			flame(c, cx - 6, TOP + 106, 5, 8, t, 3);
			c.fillStyle = '#ffb070';
			c.textAlign = 'left';
			c.fillText(String(g.streak), cx - 1, TOP + 106);
		} else c.fillText('—', cx, TOP + 106);
		c.restore();
	}
}

/** your pose while pressing: a plate from the shoulders to straight overhead and back, one rep every repT seconds; hand = where the plate is (figure units, +x forward) */
export function liftPose(lift: { t: number }, repT: number, hqT: number, facing: 1 | -1): { pose: Pose; hand: [number, number] } {
	const ph = (lift.t % repT) / repT;
	const ease = (k: number) => k * k * (3 - 2 * k);
	const up = ph < 0.45 ? ease(ph / 0.45) : ph < 0.6 ? 1 : 1 - ease((ph - 0.6) / 0.4);
	// within the arm's reach (14 + 13.5 from the shoulder at -68)
	const hand: [number, number] = [9 + 9 * (1 - up), -64 - 28 * up];
	return {
		pose: { facing, aim: 0, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: hqT, strike: { hf: hand, hb: [hand[0] - 3, hand[1] + 1] } },
		hand
	};
}

/** an operator built up by the gym: bulkier limbs, a bit taller and wider (any look, the endoskeleton too) */
export function paintBuilt(c: Ctx, L: Look, x: number, y: number, s: number, pose: Pose, seed: number, pic: GunPic | null, grow: number) {
	// the visible growth is off (gym.ts growSize, 2026-12-02): everyone is drawn at their own size
	if (grow <= 0 || growSize(grow) === 1) return paintFigure(c, L, x, y, s, pose, seed, pic);
	c.save();
	c.translate(x, y);
	c.scale(growWide(grow), 1);
	paintFigure(c, { ...L, bulk: growBulk(grow, L.bulk ?? 1) }, 0, 0, s * growSize(grow), pose, seed, pic);
	c.restore();
}

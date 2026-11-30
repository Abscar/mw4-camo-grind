/**
 * Draws the HQ gym (2026-11-29, gym.ts) on the HQ canvas: the basement room past the Simulation room with a squat rack
 * (the station), a mirror wall, dumbbells, kettlebells, a punching bag, a neon sign and a chalkboard with your Strength
 * level, plus the plate you press while you train. Our own drawings.
 * hqRender.ts calls stillGym (into its cached room picture), liveGym every frame, and liftPose / drawPlate for you.
 */
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import { paintFigure, type GunPic, type Look, type Pose } from './painter.ts';
import { growBulk, growSize, growWide } from './gym.ts';

type Ctx = CanvasRenderingContext2D;

const R = ROOM_BY_ID.get('gym')!;
const X0 = R.x0;
const X1 = R.x1;
const TOP = CEILS[1];
const BOT = FLOORS[1];
/** the squat rack (the station) */
const RACK = R.sx;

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
function box(c: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, edge?: string) {
	c.fillStyle = fill;
	c.fillRect(x, y, w, h);
	if (edge) {
		c.strokeStyle = edge;
		c.lineWidth = 1;
		c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
	}
}
function stencil(c: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left') {
	c.font = `900 ${size}px "Bahnschrift", "Arial Narrow", sans-serif`;
	c.textAlign = align;
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}
/** a weight plate seen from the side of the bar: a disc with a rim and a hole */
export function drawPlate(c: Ctx, x: number, y: number, r: number, col = '#24262b') {
	c.fillStyle = col;
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.18)';
	c.lineWidth = 1.2;
	c.beginPath();
	c.arc(x, y, r - 2, 0, Math.PI * 2);
	c.stroke();
	c.strokeStyle = '#e23a2a';
	c.beginPath();
	c.arc(x, y, r * 0.55, 0, Math.PI * 2);
	c.stroke();
	c.fillStyle = '#c8ccd2';
	c.beginPath();
	c.arc(x, y, Math.max(1.6, r * 0.18), 0, Math.PI * 2);
	c.fill();
	c.lineWidth = 1;
}
/** a hex dumbbell seen from the front: rubber hex heads with a number, a chrome knurled handle (2026-11-30 redraw) */
function dumbbell(c: Ctx, x: number, y: number, w: number, r: number, kg: number) {
	// the handle
	c.fillStyle = grad(c, y - 1.4, y + 1.4, [
		[0, '#f2f5f8'],
		[0.5, '#9aa2aa'],
		[1, '#4a525a']
	]);
	c.fillRect(x - w / 2, y - 1.3, w, 2.6);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let i = 1; i < w / 1.4 - 1; i++) c.fillRect(x - w / 2 + i * 1.4, y - 1.3, 0.4, 2.6);
	// the heads: hexagons (a box with clipped corners), lit on top, a little rim of shadow
	const hw = 2.6 + r * 0.22;
	for (const hx of [x - w / 2 - hw, x + w / 2 + hw]) {
		c.fillStyle = grad(c, y - r, y + r, [
			[0, '#4a4e56'],
			[0.35, '#24262b'],
			[1, '#0e0f11']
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
	c.font = `900 ${Math.max(2.6, r * 0.62)}px "Bahnschrift", "Arial Narrow", sans-serif`;
	c.textAlign = 'center';
	c.fillStyle = '#e8463a';
	c.fillText(String(kg), x + w / 2 + hw, y + r * 0.3);
	c.textAlign = 'left';
}
/** the two-tier dumbbell rack: steel frame with angled saddles, ten dumbbells getting heavier left to right */
function dumbbellRack(c: Ctx) {
	const x0 = X0 + 20;
	const x1 = X0 + 150;
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse((x0 + x1) / 2, BOT, (x1 - x0) / 2 + 6, 2, 0, 0, Math.PI * 2);
	c.fill();
	// uprights (box steel, lit edge) and feet
	for (const ux of [x0 + 2, x1 - 6]) {
		c.fillStyle = hgrad(c, ux, ux + 4, [
			[0, '#5a6068'],
			[0.4, '#33373d'],
			[1, '#1a1c1f']
		]);
		c.fillRect(ux, BOT - 42, 4, 42);
		c.fillStyle = '#16181b';
		c.fillRect(ux - 3, BOT - 2, 10, 2);
	}
	// the saddles: a tray that tips toward you, with a rubber lip
	for (const ty of [BOT - 40, BOT - 20]) {
		c.fillStyle = grad(c, ty - 1, ty + 4, [
			[0, '#6a7078'],
			[1, '#2a2d32']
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
		c.fillStyle = '#c8261a';
		c.fillRect(x0, ty + 3.2, x1 - x0, 0.8);
	}
	for (let i = 0; i < 5; i++) {
		dumbbell(c, X0 + 38 + i * 24, BOT - 45, 7, 4 + i * 0.6, 4 + i * 2);
		dumbbell(c, X0 + 38 + i * 24, BOT - 25.5, 7, 5 + i * 0.7, 16 + i * 4);
	}
	// a towel hung over the left upright
	c.fillStyle = grad(c, BOT - 42, BOT - 24, [
		[0, '#e8e4dc'],
		[1, '#9a968e']
	]);
	c.beginPath();
	c.moveTo(x0 - 1, BOT - 42);
	c.lineTo(x0 + 7, BOT - 42);
	c.lineTo(x0 + 7.5, BOT - 26);
	c.lineTo(x0 + 3.4, BOT - 24.4);
	c.lineTo(x0 - 1.6, BOT - 27);
	c.closePath();
	c.fill();
	c.fillStyle = '#e23a2a';
	c.fillRect(x0 - 1.4, BOT - 29.5, 9, 0.8);
	// kettlebells: round iron, a flat base, a handle, a number
	for (let i = 0; i < 3; i++) {
		const kx = X0 + 160 + i * 14;
		const kr = 4.5 + i * 1.2;
		const ky = BOT - kr;
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.ellipse(kx, BOT, kr + 1, 1, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#2a2c30';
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
		g.addColorStop(0, '#5a5e66');
		g.addColorStop(0.5, '#25272c');
		g.addColorStop(1, '#0c0d0f');
		c.fillStyle = g;
		c.beginPath();
		c.arc(kx, ky, kr, Math.PI * 0.25, Math.PI * 0.75, true);
		c.closePath();
		c.fill();
		c.fillStyle = ['#ffcf40', '#3ac860', '#e8463a'][i];
		c.fillRect(kx - 1.6, ky - 0.6, 3.2, 1.6);
	}
}
/** the water cooler: a cabinet with a lit recess, hot and cold taps, a drip tray, a cup holder and the big blue bottle */
function waterCooler(c: Ctx, x: number) {
	const w = 22;
	const x0 = x - w / 2;
	const top = BOT - 54;
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(x + 1, BOT, w / 2 + 3, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	// the bottle: blue water inside clear plastic, ribs, a few bubbles, a shine
	c.fillStyle = grad(c, top - 26, top, [
		[0, 'rgba(120,190,255,0.55)'],
		[1, 'rgba(40,120,220,0.75)']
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
	c.fillStyle = 'rgba(160,215,255,0.5)';
	c.fillRect(x0 + 2, top - 20, w - 4, 1);
	c.fillStyle = 'rgba(20,70,150,0.35)';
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
		[0, '#f4f6f8'],
		[0.5, '#d4d8de'],
		[1, '#8a9098']
	]);
	round(c, x0, top, w, 54, 2);
	c.fill();
	c.fillStyle = '#b8bec6';
	c.fillRect(x0, top, w, 3);
	c.fillStyle = 'rgba(255,255,255,0.8)';
	c.fillRect(x0 + 1, top + 0.4, w - 2, 0.6);
	// the recess with two taps and a drip tray
	c.fillStyle = grad(c, top + 8, top + 24, [
		[0, '#1e2228'],
		[1, '#3a4048']
	]);
	round(c, x0 + 3, top + 8, w - 6, 17, 1.5);
	c.fill();
	for (const [tx, col] of [
		[x - 4, '#3a8ad0'],
		[x + 4, '#e0362a']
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
	c.fillStyle = '#2a6aa0';
	round(c, x - 4, top + 32, 8, 3, 1);
	c.fill();
	// the paper cup holder on the side, a cup at its mouth
	c.fillStyle = hgrad(c, x0 + w, x0 + w + 4, [
		[0, '#c8ced4'],
		[1, '#6a7078']
	]);
	c.fillRect(x0 + w, top + 6, 3.4, 16);
	c.fillStyle = '#f4f2ea';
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
		[0, '#e8e4d8'],
		[0.4, '#c8c4b8'],
		[1, '#7a766a']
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
	c.fillStyle = '#e23a2a';
	c.fillRect(x0 + 2, BOT - 9, w - 4, 2.2);
	c.font = '900 2.4px "Bahnschrift", "Arial Narrow", sans-serif';
	c.textAlign = 'center';
	c.fillStyle = '#fff';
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
	// walls: dark brick with a red rubber wainscot
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#2b2224'],
		[1, '#151012']
	]);
	c.fillRect(X0, TOP, rw, BOT - TOP);
	c.fillStyle = 'rgba(0,0,0,0.28)';
	for (let y = TOP + 14, row = 0; y < BOT - 60; y += 12, row++) {
		c.fillRect(X0, y, rw, 1);
		for (let x = X0 + (row % 2 ? 0 : 14); x < X1; x += 28) c.fillRect(x, y - 11, 1, 11);
	}
	c.fillStyle = grad(c, BOT - 60, BOT, [
		[0, '#5a1c1a'],
		[1, '#2a0e0d']
	]);
	c.fillRect(X0, BOT - 60, rw, 60);
	c.fillStyle = '#e23a2a';
	c.fillRect(X0, BOT - 61, rw, 2);

	// the mirror wall on the left
	const mx = X0 + 24;
	const mw = 98;
	box(c, mx - 3, TOP + 40, mw + 6, 118, '#4a4e55');
	c.fillStyle = grad(c, TOP + 43, TOP + 155, [
		[0, '#3a4a58'],
		[1, '#1a222a']
	]);
	c.fillRect(mx, TOP + 43, mw, 112);
	c.fillStyle = 'rgba(255,255,255,0.12)';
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
	drawPlate(c, X0 + 396, BOT - 13, 13, '#2a2c32');
	drawPlate(c, X0 + 410, BOT - 10, 10, '#1c1e22');

	// the poster: a flexed arm (our own drawing) and NO DAYS OFF
	box(c, X0 + 330, TOP + 34, 64, 84, '#1a1414', '#4a2a22');
	c.fillStyle = '#e23a2a';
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
	stencil(c, 'NO DAYS', X0 + 362, TOP + 108, 8, '#ffd8c0', 'center');
	stencil(c, 'OFF', X0 + 362, TOP + 116, 7, '#ffd8c0', 'center');

	// the chalkboard frame (its text is live)
	box(c, X0 + 130, TOP + 40, 66, 74, '#5a3c22');
	box(c, X0 + 133, TOP + 43, 60, 68, '#1c2a22');

	dumbbellRack(c);

	// the squat rack (the station): two uprights, safety arms, a base plate
	c.fillStyle = '#1e2024';
	c.fillRect(RACK - 48, BOT - 4, 96, 4);
	for (const ux of [RACK - 44, RACK + 38]) {
		c.fillStyle = hgrad(c, ux, ux + 6, [
			[0, '#2a2d32'],
			[0.5, '#5a6068'],
			[1, '#1e2024']
		]);
		c.fillRect(ux, BOT - 150, 6, 150);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		for (let y = BOT - 145; y < BOT - 10; y += 8) c.fillRect(ux + 2, y, 2, 2);
	}
	c.fillStyle = '#e23a2a';
	c.fillRect(RACK - 52, BOT - 46, 22, 3);
	c.fillRect(RACK + 30, BOT - 46, 22, 3);
	c.fillStyle = '#2a2d32';
	c.fillRect(RACK - 46, BOT - 152, 92, 5);
	// a rubber mat under it
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(RACK - 70, BOT - 2, 140, 2);

	waterCooler(c, RACK + 81);
	chalkBucket(c, RACK + 108);
}

// ---------------------------------------------------------------------------------------------------------------------
// every frame: the neon, the punching bag, the bar on its hooks, the chalkboard

export function liveGym(c: Ctx, t: number, g: GymDraw | null, lifting: boolean) {
	// the neon sign over the rack: GAINS, a flicker now and then
	const flick = Math.sin(t * 23) > 0.96 && Math.sin(t * 1.7) > 0.3 ? 0.35 : 1;
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.shadowColor = '#ff3a6a';
	c.shadowBlur = 12;
	stencil(c, 'GAINS', RACK, TOP + 34, 22, `rgba(255,70,120,${0.9 * flick})`, 'center');
	c.shadowBlur = 0;
	c.restore();

	// the punching bag on the right, swinging gently
	const bx = X1 - 40;
	const sw = Math.sin(t * 1.6) * 0.06;
	c.save();
	c.translate(bx, TOP + 6);
	c.rotate(sw);
	c.strokeStyle = '#8a8e94';
	c.lineWidth = 1.5;
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0, 40);
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = hgrad(c, -15, 15, [
		[0, '#3a0e0c'],
		[0.4, '#a82a1e'],
		[1, '#2a0a08']
	]);
	c.beginPath();
	c.roundRect(-15, 40, 30, 96, 10);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.fillRect(-15, 58, 30, 3);
	c.fillRect(-15, 118, 30, 3);
	c.restore();

	// the bar resting on the hooks while nobody trains
	if (!lifting) {
		c.fillStyle = '#9aa0a8';
		c.fillRect(RACK - 46, BOT - 112, 92, 3);
		drawPlate(c, RACK - 30, BOT - 110, 13);
		drawPlate(c, RACK + 30, BOT - 110, 13);
	}

	// the chalkboard: your Strength level, today's reps, the streak
	if (g) {
		const cx = X0 + 163;
		stencil(c, 'STRENGTH', cx, TOP + 56, 8, '#e8f0e8', 'center');
		stencil(c, `LV ${g.lv}`, cx, TOP + 74, 15, '#ffffff', 'center');
		const w = 50;
		c.fillStyle = 'rgba(255,255,255,0.25)';
		c.fillRect(cx - w / 2, TOP + 80, w, 3);
		c.fillStyle = g.today >= g.cap ? '#ffcf40' : '#9dff6a';
		c.fillRect(cx - w / 2, TOP + 80, (w * Math.min(g.today, g.cap)) / g.cap, 3);
		stencil(c, `${Math.min(g.today, g.cap)}/${g.cap}`, cx, TOP + 94, 8, '#d8e8d8', 'center');
		stencil(c, g.streak > 0 ? `🔥 ${g.streak}` : '—', cx, TOP + 106, 8, '#ffb070', 'center');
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
	if (grow <= 0) return paintFigure(c, L, x, y, s, pose, seed, pic);
	c.save();
	c.translate(x, y);
	c.scale(growWide(grow), 1);
	paintFigure(c, { ...L, bulk: growBulk(grow, L.bulk ?? 1) }, 0, 0, s * growSize(grow), pose, seed, pic);
	c.restore();
}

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
function dumbbell(c: Ctx, x: number, y: number, w: number, r: number, col: string) {
	c.fillStyle = '#9aa0a8';
	c.fillRect(x - w / 2, y - 1, w, 2);
	c.fillStyle = col;
	c.fillRect(x - w / 2 - 2, y - r, 5, r * 2);
	c.fillRect(x + w / 2 - 3, y - r, 5, r * 2);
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

	// the dumbbell rack, bottom left
	box(c, X0 + 20, BOT - 40, 130, 4, '#3a3e44');
	box(c, X0 + 20, BOT - 20, 130, 4, '#3a3e44');
	c.fillStyle = '#2a2d32';
	c.fillRect(X0 + 22, BOT - 40, 4, 40);
	c.fillRect(X0 + 144, BOT - 40, 4, 40);
	for (let i = 0; i < 5; i++) {
		dumbbell(c, X0 + 38 + i * 24, BOT - 45, 14, 4 + i * 0.6, '#1e2024');
		dumbbell(c, X0 + 38 + i * 24, BOT - 25, 14, 5 + i * 0.7, '#2a1a1a');
	}
	// kettlebells
	for (let i = 0; i < 3; i++) {
		const kx = X0 + 160 + i * 14;
		const kr = 4.5 + i * 1.2;
		c.fillStyle = '#18191c';
		c.beginPath();
		c.arc(kx, BOT - kr, kr, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#18191c';
		c.lineWidth = 2;
		c.beginPath();
		c.arc(kx, BOT - kr * 2, kr * 0.6, Math.PI, 0);
		c.stroke();
		c.lineWidth = 1;
	}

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

	// a water cooler and a chalk bucket, right of the rack
	box(c, RACK + 70, BOT - 54, 22, 54, '#d8dce2', '#9aa0a8');
	c.fillStyle = 'rgba(80,170,255,0.55)';
	c.fillRect(RACK + 72, BOT - 76, 18, 22);
	c.fillStyle = '#2a6aa0';
	c.fillRect(RACK + 78, BOT - 34, 6, 3);
	box(c, RACK + 100, BOT - 16, 16, 16, '#e8e4d8', '#9a968a');
	c.fillStyle = '#fff';
	c.fillRect(RACK + 102, BOT - 18, 12, 3);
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

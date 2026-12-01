/**
 * Draws your private garage in the HQ (2026-11-30, the user: "höger om workshopen … private garage … bara ett litet
 * slitigt garage … vägg i vägg med workshopen … i samma stil som workshopen"): the same old brick as the Workshop, a
 * rusty roll-up door, a buzzing tube light, a tyre stack and an oil stain, and the user's own picture of the car
 * (assets/v70-side.webp, cut out of their image; not redrawn, as asked). Later it can be upgraded.
 * hqRender.ts calls `stillPgarage*` for its cached room picture and `livePgarage` every frame.
 */
import { FLOORS, CEILS, PGARAGE_X, ROOM_BY_ID } from './hq.ts';
import { chromeGrad, groundShadow, litBox, lightGrad } from './warfilm.ts';
import { roomGrade, stencilWF, signPlate } from './roomFilm.ts';

type Ctx = CanvasRenderingContext2D;

const R = ROOM_BY_ID.get('pgarage')!;
const X0 = R.x0;
const X1 = R.x1;
const TOP = CEILS[0];
const BOT = FLOORS[0];
/** the car: where it stands (middle) and how wide it's drawn; its height follows the picture */
const CAR = { x: X0 + 238, w: 290 };
const CAR_PIC = { w: 1100, h: 280 };
/** the tube light over the car */
const TUBE = { x: X0 + 236, y: TOP + 30 };
/** the roll-up door in the back wall, behind the car */
const DOOR = { x: X0 + 104, w: 260, top: TOP + 58 };

const rnd = (i: number) => {
	const r = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
	return r - Math.floor(r);
};
function vgrad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function hgrad(c: Ctx, x0: number, x1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}

// ---------------------------------------------------------------------------------------------------------------------
// still parts (cached)

/** the back wall: old brick like the Workshop (a bit more worn), patches of render, damp, a scuffed lower wall */
export function stillPgarageWall(c: Ctx) {
	c.fillStyle = '#2a201a';
	c.fillRect(X0, TOP, X1 - X0, BOT - TOP);
	for (let y = TOP, row = 0; y < BOT - 40; y += 11, row++)
		for (let x = X0 + (row % 2 ? -12 : 0); x < X1; x += 24) {
			const k = rnd(x * 5 + y * 3);
			c.fillStyle = k > 0.7 ? '#46322a' : k > 0.36 ? '#3c2c24' : '#33261e';
			c.fillRect(x + 1, y + 1, 22, 9);
			c.fillStyle = 'rgba(255,210,160,0.09)';
			c.fillRect(x + 1, y + 1, 22, 0.7);
			c.fillStyle = 'rgba(8,6,4,0.38)';
			c.fillRect(x + 1, y + 9.3, 22, 0.7);
			if (k > 0.9) {
				// a chipped corner
				c.fillStyle = 'rgba(10,8,6,0.55)';
				c.fillRect(x + 15, y + 1, 7, 3);
			}
		}
	// old render clinging on in patches (lit edge on top, shadow under)
	for (const [px, py, pw, ph] of [
		[X0 + 330, TOP + 40, 70, 46],
		[X0 + 30, TOP + 138, 40, 26],
		[X0 + 400, TOP + 128, 46, 36]
	]) {
		c.fillStyle = vgrad(c, py, py + ph, [
			[0, '#5a5248'],
			[1, '#3e3830']
		]);
		c.beginPath();
		c.moveTo(px, py + 6);
		c.quadraticCurveTo(px + pw * 0.3, py - 3, px + pw * 0.6, py + 3);
		c.quadraticCurveTo(px + pw, py, px + pw, py + ph * 0.5);
		c.quadraticCurveTo(px + pw * 0.8, py + ph, px + pw * 0.4, py + ph - 4);
		c.quadraticCurveTo(px - 4, py + ph, px, py + 6);
		c.fill();
		c.strokeStyle = 'rgba(255,215,160,0.12)';
		c.lineWidth = 0.6;
		c.stroke();
		// hairline cracks
		c.strokeStyle = 'rgba(14,12,10,0.6)';
		c.beginPath();
		c.moveTo(px + pw * 0.3, py + 8);
		c.lineTo(px + pw * 0.42, py + ph * 0.45);
		c.lineTo(px + pw * 0.36, py + ph * 0.7);
		c.stroke();
	}
	// soot and damp from the ceiling, a rust streak running down from the pipe
	const damp = c.createLinearGradient(0, TOP, 0, TOP + 80);
	damp.addColorStop(0, 'rgba(10,8,6,0.5)');
	damp.addColorStop(1, 'rgba(10,8,6,0)');
	c.fillStyle = damp;
	c.fillRect(X0, TOP, X1 - X0, 80);
	for (const sx of [X0 + 52, X0 + 372]) {
		c.fillStyle = vgrad(c, TOP + 14, TOP + 120, [
			[0, 'rgba(120,58,26,0.4)'],
			[1, 'rgba(120,58,26,0)']
		]);
		c.fillRect(sx, TOP + 14, 4, 106);
	}
	// the lower wall: painted render, scuffed, a timber rail on top (like the Workshop)
	c.fillStyle = vgrad(c, BOT - 40, BOT, [
		[0, '#342e28'],
		[1, '#181410']
	]);
	c.fillRect(X0, BOT - 40, X1 - X0, 40);
	c.fillStyle = 'rgba(10,8,6,0.32)';
	for (let i = 0; i < 14; i++) c.fillRect(X0 + rnd(i * 17 + 3) * (X1 - X0), BOT - 32 + rnd(i * 7) * 26, 6 + rnd(i + 2) * 12, 0.6);
	c.fillStyle = vgrad(c, BOT - 42, BOT - 38, [
		[0, '#6e5a42'],
		[1, '#34281c']
	]);
	c.fillRect(X0, BOT - 42, X1 - X0, 3);
	c.fillStyle = 'rgba(255,215,160,0.26)';
	c.fillRect(X0, BOT - 42, X1 - X0, 0.6);
	rollDoor(c);
}

/** a rusty corrugated roll-up door, shut: the drum box on top, slats lit on their top lip, guide rails, a handle */
function rollDoor(c: Ctx) {
	const { x, w, top } = DOOR;
	const bot = BOT;
	// the opening's deep concrete reveal
	c.fillStyle = 'rgba(6,8,8,0.55)';
	c.fillRect(x - 9, top - 4, w + 20, bot - top + 4);
	c.fillStyle = vgrad(c, top - 6, bot, [
		[0, '#5e5a4e'],
		[0.12, '#3a3830'],
		[1, '#22211c']
	]);
	c.fillRect(x - 8, top - 6, w + 16, bot - top + 6);
	// the slats
	const slat = 9;
	for (let y = top + 16, i = 0; y < bot; y += slat, i++) {
		const h = Math.min(slat, bot - y);
		c.fillStyle = vgrad(c, y, y + h, [
			[0, '#6a6a60'],
			[0.35, '#55564e'],
			[1, '#33342e']
		]);
		c.fillRect(x, y, w, h);
		c.fillStyle = 'rgba(255,220,170,0.18)';
		c.fillRect(x, y + 0.5, w, 0.7);
		c.fillStyle = 'rgba(8,10,10,0.5)';
		c.fillRect(x, y + h - 0.8, w, 0.8);
		// rust along the slat's lower seam, more of it towards the bottom (soft, brown: dirt, not paint)
		const n = 1 + Math.floor(i / 5);
		for (let k = 0; k < n; k++) {
			const rx = x + 8 + rnd(i * 31 + k * 7) * (w - 40);
			const rw = 10 + rnd(i * 11 + k) * 26;
			const rg = c.createLinearGradient(rx, 0, rx + rw, 0);
			const a = (0.1 + rnd(i + k * 3) * 0.14).toFixed(2);
			rg.addColorStop(0, 'rgba(96,52,26,0)');
			rg.addColorStop(0.5, `rgba(96,52,26,${a})`);
			rg.addColorStop(1, 'rgba(96,52,26,0)');
			c.fillStyle = rg;
			c.fillRect(rx, y + h * 0.45, rw, h * 0.55 - 0.8);
		}
	}
	// a dent, lit on its lower edge
	c.fillStyle = 'rgba(8,10,10,0.35)';
	c.beginPath();
	c.ellipse(x + w * 0.7, top + 70, 16, 6, -0.1, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(255,220,170,0.16)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.ellipse(x + w * 0.7, top + 70, 16, 6, -0.1, 0.2, Math.PI - 0.2);
	c.stroke();
	// the drum box over it
	litBox(c, x - 6, top, w + 12, 16, 2, '#3c3d36');
	c.fillStyle = 'rgba(8,10,10,0.35)';
	c.fillRect(x - 6, top + 16, w + 12, 2);
	// guide rails
	for (const gx of [x - 5, x + w + 1]) {
		c.fillStyle = hgrad(c, gx, gx + 4, [
			[0, '#7a786c'],
			[1, '#2e2f2a']
		]);
		c.fillRect(gx, top + 16, 4, bot - top - 16);
	}
	// the bottom bar and its handle
	c.fillStyle = vgrad(c, bot - 7, bot, [
		[0, '#4a4a42'],
		[1, '#1e1f1a']
	]);
	c.fillRect(x, bot - 7, w, 7);
	c.fillStyle = chromeGrad(c, bot - 14, bot - 9);
	c.beginPath();
	c.roundRect(x + w / 2 - 14, bot - 14, 28, 4, 2);
	c.fill();
	// the sign over the door: PRIVATE
	signPlate(c, x + w / 2 - 38, top - 30, 76, 18, 3, true);
	stencilWF(c, 'PRIVATE', x + w / 2, top - 17, 10, '#e8c890');
}

/** the props, the car's contact shadow and the room's war-film grade (ends the room's still picture) */
export function stillPgarageProps(c: Ctx) {
	// an oil stain under the engine, a thinner one under the gearbox
	c.fillStyle = 'rgba(6,6,4,0.5)';
	c.beginPath();
	c.ellipse(CAR.x + CAR.w * 0.3, BOT + 3, 30, 2.6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(6,6,4,0.32)';
	c.beginPath();
	c.ellipse(CAR.x - 20, BOT + 4, 18, 1.8, 0, 0, Math.PI * 2);
	c.fill();
	// the car's long contact shadow (the car itself is the live picture)
	groundShadow(c, CAR.x - CAR.w * 0.22, BOT, CAR.w * 0.42, 0.7);
	groundShadow(c, CAR.x + CAR.w * 0.2, BOT, CAR.w * 0.42, 0.7);

	// a tyre stack in the left corner
	for (let i = 0; i < 4; i++) tyre(c, X0 + 40, BOT - 7 - i * 13);
	groundShadow(c, X0 + 40, BOT, 30, 0.5);
	// a jerry can and an oil can between the car and the ladder
	const jx = X0 + 394;
	litBox(c, jx, BOT - 24, 16, 24, 2.5, '#6a2a1c');
	c.fillStyle = '#3a1810';
	c.fillRect(jx + 4, BOT - 28, 6, 4);
	c.strokeStyle = 'rgba(255,215,160,0.18)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(jx + 2, BOT - 18);
	c.lineTo(jx + 14, BOT - 6);
	c.moveTo(jx + 14, BOT - 18);
	c.lineTo(jx + 2, BOT - 6);
	c.stroke();
	litBox(c, jx + 19, BOT - 13, 9, 13, 1.5, '#8a6a2a');
	groundShadow(c, jx + 12, BOT, 22, 0.45);

	// a shelf on the right wall: a couple of cans, a rag, a torch
	const sy = TOP + 104;
	const sx = X0 + 20;
	c.fillStyle = 'rgba(6,8,8,0.4)';
	c.fillRect(sx + 2, sy + 4, 80, 4);
	c.fillStyle = vgrad(c, sy, sy + 4, [
		[0, '#8a6c48'],
		[1, '#4a3a26']
	]);
	c.fillRect(sx, sy, 80, 4);
	c.fillStyle = '#2a2c28';
	c.fillRect(sx + 8, sy + 4, 3, 9);
	c.fillRect(sx + 68, sy + 4, 3, 9);
	litBox(c, sx + 6, sy - 15, 11, 15, 1.5, '#4a5a3a');
	litBox(c, sx + 20, sy - 11, 10, 11, 1.5, '#7a3020');
	litBox(c, sx + 46, sy - 6, 24, 6, 2, '#5a5248');
	c.fillStyle = lightGrad(c, sx + 34, sy - 8, 9, 8, '#a89a7a');
	c.fillRect(sx + 34, sy - 8, 9, 8);

	// the tube light's fitting (its light flickers live)
	c.fillStyle = '#26271f';
	c.fillRect(TUBE.x - 1, TOP, 2, TUBE.y - TOP - 3);
	c.fillRect(TUBE.x - 44, TOP, 1.5, TUBE.y - TOP - 3);
	c.fillRect(TUBE.x + 42, TOP, 1.5, TUBE.y - TOP - 3);
	litBox(c, TUBE.x - 48, TUBE.y - 4, 96, 5, 2, '#4a4a40');

	roomGrade(c, X0, X1, TOP, BOT, { lights: [{ x: TUBE.x, y: TUBE.y + 6, a: 0.8, r: 300 }], mute: 0.32, cool: 0.85 });
}
function tyre(c: Ctx, x: number, y: number) {
	c.fillStyle = vgrad(c, y - 7, y + 7, [
		[0, '#3a3a36'],
		[0.4, '#1c1c1a'],
		[1, '#0e0e0c']
	]);
	c.beginPath();
	c.roundRect(x - 26, y - 6.5, 52, 13, 5);
	c.fill();
	c.fillStyle = 'rgba(255,220,170,0.14)';
	c.fillRect(x - 22, y - 6, 44, 0.8);
	c.fillStyle = 'rgba(0,0,0,0.5)';
	for (let k = -20; k <= 20; k += 5) c.fillRect(x + k, y - 4, 1.2, 8);
}

/**
 * The solid wall between the Workshop's vault and the garage (no door: the vault has no back door). Drawn over both
 * rooms' pictures after their props, like hqRender's walls between rooms.
 */
export function stillPgarageDivider(c: Ctx) {
	const x = PGARAGE_X;
	c.fillStyle = hgrad(c, x - 11, x + 11, [
		[0, '#141613'],
		[0.35, '#2e302b'],
		[0.6, '#262823'],
		[1, '#121411']
	]);
	c.fillRect(x - 11, TOP - 40, 22, BOT - TOP + 40);
	c.fillStyle = 'rgba(255,215,160,0.12)';
	c.fillRect(x - 11, TOP - 40, 1, BOT - TOP + 40);
	// form-tie holes in the concrete, a hazard band at foot height
	c.fillStyle = 'rgba(6,8,8,0.6)';
	for (let y = TOP + 30; y < BOT - 20; y += 52) {
		c.beginPath();
		c.arc(x, y, 1.6, 0, Math.PI * 2);
		c.fill();
	}
	c.save();
	c.beginPath();
	c.rect(x - 11, BOT - 14, 22, 8);
	c.clip();
	c.fillStyle = '#b8901e';
	c.fillRect(x - 11, BOT - 14, 22, 8);
	c.fillStyle = '#1a1a14';
	for (let k = -24; k < 24; k += 8) {
		c.beginPath();
		c.moveTo(x + k, BOT - 6);
		c.lineTo(x + k + 4, BOT - 6);
		c.lineTo(x + k + 12, BOT - 14);
		c.lineTo(x + k + 8, BOT - 14);
		c.fill();
	}
	c.restore();
}

// ---------------------------------------------------------------------------------------------------------------------
// live parts (every frame)

let pic: HTMLImageElement | null = null;
function carPic(): HTMLImageElement | null {
	if (typeof Image === 'undefined') return null;
	if (!pic) {
		pic = new Image();
		pic.src = new URL('../assets/v70-side.webp', import.meta.url).href;
	}
	return pic.complete && pic.naturalWidth ? pic : null;
}

/** the old tube light (a buzz and now and then a stutter) and the car under it */
/** painted = the room is its GPT picture (roomPics.ts): the tube and the shutter are in it; the tube only stutters */
export function livePgarage(c: Ctx, t: number, painted = false) {
	// the tube: lit glass, a stutter every few seconds
	const stutter = Math.sin(t * 0.9) > 0.985 && Math.sin(t * 41) > 0;
	const k = stutter ? 0.35 : 0.92 + 0.08 * Math.sin(t * 50);
	c.save();
	if (painted) {
		if (stutter) {
			// the painted tube and its pool of light dip
			c.fillStyle = 'rgba(8,6,4,0.45)';
			c.fillRect(TUBE.x - 50, TUBE.y - 8, 100, 12);
		}
		// the car's long contact shadow (the picture has no car)
		const sh = c.createRadialGradient(CAR.x, BOT, 4, CAR.x, BOT, CAR.w * 0.55);
		sh.addColorStop(0, 'rgba(6,6,4,0.55)');
		sh.addColorStop(1, 'rgba(6,6,4,0)');
		c.save();
		c.translate(0, BOT);
		c.scale(1, 0.06);
		c.translate(0, -BOT);
		c.fillStyle = sh;
		c.fillRect(CAR.x - CAR.w * 0.6, BOT - CAR.w * 0.6, CAR.w * 1.2, CAR.w * 1.2);
		c.restore();
	} else {
		c.fillStyle = `rgba(240,236,214,${(0.75 * k).toFixed(3)})`;
		c.beginPath();
		c.roundRect(TUBE.x - 44, TUBE.y + 1, 88, 2.4, 1.2);
		c.fill();
	}
	c.globalCompositeOperation = 'lighter';
	const g = c.createRadialGradient(TUBE.x, TUBE.y + 2, 2, TUBE.x, TUBE.y + 2, 90);
	g.addColorStop(0, `rgba(230,236,210,${(0.18 * k).toFixed(3)})`);
	g.addColorStop(1, 'rgba(230,236,210,0)');
	c.fillStyle = g;
	c.fillRect(TUBE.x - 90, TUBE.y - 88, 180, 180);
	c.restore();

	// the car: the user's own picture, wheels on the floor
	const img = carPic();
	if (!img) return;
	const h = (CAR.w * CAR_PIC.h) / CAR_PIC.w;
	c.drawImage(img, CAR.x - CAR.w / 2, BOT + 2 - h, CAR.w, h);
}

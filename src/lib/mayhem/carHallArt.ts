/**
 * Draws the HQ car hall (2026-11-30, garage.ts) at the far end of the basement, past the Barbershop: two rooms with
 * no wall between them.
 * - The dealer ("BURGI MOTORS"): a showroom with tall windows onto the burning city at dusk, a polished floor, hanging
 *   pennants, the sales desk (the station) and a chrome turntable where the cars for sale take turns in a spotlight.
 * - The garage ("ABSCAR CUSTOMS"): brick walls, a pegboard of tools, tyre stacks, a red tool chest (the station), a
 *   two-post lift with YOUR active car on it, styled the way you built it (or a covered car until you buy one), and a
 *   fire barrel in the corner that lights the place.
 * 2026-11-30, war-film look (ritningar/art-style/STILGUIDE.md): light from the left (the low sun through the showroom
 * windows, the barrel's fire), muted colours, teal shadows, chrome only on the turntable and the trim. The rooms'
 * grade is roomFilm.ts's roomGrade (called from hqWorkshopArt's stillRoomExtras).
 * Our own drawings and names, no maker logos. hqRender.ts calls stillCarHall into its cached room picture and
 * liveCarHall every frame (the cars are drawn live so styling shows at once; carModelsArt.ts draws them).
 */
import { CAR_MODELS, drawCarModel } from './carModelsArt.ts';
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import type { RideDraw } from './garage.ts';
import { WF, WF_FONT, chromeGrad, CHROME_EDGE, groundShadow, lightGrad, litBox, memoGrad } from './warfilm.ts';
import { ROOM_GLOW, chromeBar, duskWindow, fireBarrel, lightShaft, liveFireBarrel, signPlate, wfSign } from './roomFilm.ts';
import { roomPic } from './roomPics.ts';
import { hangTools, clawHammer, comboWrench, pliers, screwdriver, tapeMeasure, cordCoil, toolHook } from './hqWorkshopArt.ts';

type Ctx = CanvasRenderingContext2D;

const D = ROOM_BY_ID.get('dealer')!;
const G = ROOM_BY_ID.get('garage')!;
const TOP = CEILS[1];
const BOT = FLOORS[1];
/** world units per centimetre: a 143 cm tall saloon next to the 91 unit (≈ 1.8 m) operator */
const CAR_SCALE = 0.47;
const PODIUM_X = D.x0 + 300;
const PODIUM_H = 10;
const LIFT_X = G.x0 + 300;
const DESK_X = D.sx;
const CHEST_X = G.sx;
/** the garage's fire barrel (the room's light, left corner, clear of the chest and the pegboard) */
export const BARREL_X = G.x0 + 52;
/** the low sun, seen through the dealer's left window */
const SUN_X = D.x0 + 120;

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
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}
const rnd = (i: number) => {
	const r = Math.sin(i * 127.1 + 311.7) * 43758.5453;
	return r - Math.floor(r);
};

// ---------------------------------------------------------------------------------------------------------------------
// still parts

export function stillCarHall(c: Ctx, id: 'dealer' | 'garage') {
	if (id === 'dealer') stillDealer(c);
	else stillGarage(c);
}

/** the three showroom windows (left edge x, same spots as before) */
const WIN = [0, 1, 2].map((i) => ({ x: D.x0 + 150 + i * 106, y: TOP + 26, w: 92, h: 128 }));

function stillDealer(c: Ctx) {
	const x0 = D.x0;
	const w = D.x1 - D.x0;
	// the showroom wall: warm poured concrete in tall panels
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#3e3c34'],
		[0.6, '#33322b'],
		[1, '#1e1e1a']
	]);
	c.fillRect(x0, TOP, w, BOT - TOP);
	for (let x = x0 + 24; x < x0 + w; x += 53) {
		c.fillStyle = 'rgba(8,10,10,0.38)';
		c.fillRect(x, TOP, 1, BOT - TOP - 48);
		c.fillStyle = 'rgba(255,215,160,0.06)';
		c.fillRect(x + 1, TOP, 1, BOT - TOP - 48);
	}
	// form-tie holes and a few water stains
	c.fillStyle = 'rgba(10,12,10,0.35)';
	for (let x = x0 + 50; x < x0 + w; x += 53) for (const y of [TOP + 40, TOP + 120]) c.fillRect(x, y, 1.6, 1.6);
	for (let i = 0; i < 6; i++) {
		const sx = x0 + 20 + rnd(i * 3) * (w - 40);
		const sg = c.createLinearGradient(0, TOP + 20, 0, TOP + 110);
		sg.addColorStop(0, 'rgba(14,16,14,0.18)');
		sg.addColorStop(1, 'rgba(14,16,14,0)');
		c.fillStyle = sg;
		c.fillRect(sx, TOP + 20, 3 + rnd(i) * 5, 90);
	}

	// three tall windows onto the city at dusk: a deep reveal round each, the low sun in the first one
	for (const W of WIN) {
		c.fillStyle = 'rgba(6,8,8,0.55)';
		rr(c, W.x - 7, W.y - 7, W.w + 14, W.h + 16, 2);
		c.fill();
		const rv = hgrad(c, W.x - 7, W.x + W.w + 7, [
			[0, '#5a5648'],
			[0.08, '#2e2d27'],
			[0.92, '#24231f'],
			[1, '#16171a']
		]);
		c.fillStyle = rv;
		c.fillRect(W.x - 6, W.y - 6, W.w + 12, W.h + 12);
	}

	// lower wall: gunmetal panels under a warm strip light
	const lw = BOT - 48;
	c.fillStyle = grad(c, lw, BOT, [
		[0, '#3a3a34'],
		[1, '#1a1b18']
	]);
	c.fillRect(x0, lw, w, BOT - lw);
	for (let x = x0 + 40; x < x0 + w; x += 60) {
		c.fillStyle = 'rgba(8,10,10,0.4)';
		c.fillRect(x, lw, 1, BOT - lw);
		c.fillStyle = 'rgba(255,215,160,0.07)';
		c.fillRect(x + 1, lw, 1, BOT - lw);
		c.fillStyle = 'rgba(10,12,10,0.4)';
		c.fillRect(x + 8, lw + 6, 1.4, 1.4);
	}
	const strip = c.createLinearGradient(0, lw - 10, 0, lw + 12);
	strip.addColorStop(0, 'rgba(255,170,80,0)');
	strip.addColorStop(0.45, 'rgba(255,170,80,0.18)');
	strip.addColorStop(1, 'rgba(255,170,80,0)');
	c.fillStyle = strip;
	c.fillRect(x0, lw - 10, w, 22);

	// the shop sign (the top middle of the screen is the HQ's room title, so it hangs lower, over the desk)
	const sy = TOP + 100;
	signPlate(c, x0 + 22, sy, 118, 38, 5);

	// a string of faded canvas pennants along the ceiling
	c.strokeStyle = 'rgba(30,28,24,0.8)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(x0, TOP + 10);
	c.quadraticCurveTo(x0 + w / 2, TOP + 24, x0 + w, TOP + 10);
	c.stroke();
	const flagCols = ['#8a3a26', '#a8925e', '#5c6a44', '#46605e'];
	for (let i = 0; i < 16; i++) {
		const t = (i + 0.5) / 16;
		const fx = x0 + w * t;
		const fy = TOP + 10 + 14 * 4 * t * (1 - t);
		const col = flagCols[i % 4];
		const fg = c.createLinearGradient(fx - 4, fy, fx + 4, fy + 6);
		fg.addColorStop(0, lit(col));
		fg.addColorStop(1, shade(col));
		c.fillStyle = fg;
		c.beginPath();
		c.moveTo(fx - 4, fy);
		c.lineTo(fx + 4, fy);
		c.lineTo(fx + 0.6, fy + 8);
		c.closePath();
		c.fill();
	}

	// the sales desk (the station): a steel counter with a chrome edge, an amber trim strip and a monitor
	const dx = DESK_X;
	groundShadow(c, dx, BOT, 52, 0.5);
	litBox(c, dx - 40, BOT - 34, 80, 34, 3, '#4e4c42');
	// recessed front panels
	for (const px of [dx - 34, dx + 2]) {
		rr(c, px, BOT - 27, 32, 22, 1.5);
		c.fillStyle = grad(c, BOT - 27, BOT - 5, [
			[0, 'rgba(8,10,10,0.35)'],
			[1, 'rgba(255,215,160,0.05)']
		]);
		c.fill();
	}
	chromeBar(c, dx - 44, BOT - 37, 88, 4, 1.2);
	c.fillStyle = 'rgba(255,170,70,0.75)';
	c.fillRect(dx - 36, BOT - 31, 72, 1.2);
	// monitor on a stand
	c.fillStyle = grad(c, BOT - 46, BOT - 37, [
		[0, '#3a3c38'],
		[1, '#1a1b18']
	]);
	c.fillRect(dx - 3, BOT - 46, 6, 9);
	c.fillRect(dx - 8, BOT - 38, 16, 1.6);
	litBox(c, dx - 20, BOT - 66, 40, 22, 2, '#2a2c28');
	c.fillStyle = '#0e1614';
	c.fillRect(dx - 17, BOT - 63, 34, 16);
	// a key bowl and a stack of brochures on the counter
	c.fillStyle = grad(c, BOT - 40, BOT - 37, [
		[0, '#8a7a5a'],
		[1, '#4a3e2a']
	]);
	c.beginPath();
	c.ellipse(dx + 28, BOT - 38, 6, 2.2, 0, 0, Math.PI);
	c.fill();
	c.fillStyle = WF.gold;
	c.fillRect(dx + 25, BOT - 40, 2, 1.4);
	for (let i = 0; i < 3; i++) {
		c.fillStyle = i % 2 ? '#c8bea4' : '#a89a7a';
		c.fillRect(dx - 36 + i * 0.6, BOT - 38.6 - i * 0.9, 12, 0.9);
	}

	// the polished floor band (the live reflection lands here)
	c.fillStyle = grad(c, BOT, BOT + 10, [
		[0, '#3a3a32'],
		[1, '#16170f']
	]);
	c.fillRect(x0, BOT, w, 10);
	// the turntable
	podium(c, PODIUM_X);
}
/** what glows in the showroom, over the grade: the windows, the sun's shafts, the sign's letters, the strip light */
function glowDealer(c: Ctx) {
	WIN.forEach((W, i) => duskWindow(c, W.x, W.y, W.w, W.h, 31 + i * 13, (SUN_X - W.x) / W.w, 1, '#24261f'));
	for (const W of WIN) lightShaft(c, W.x + 6, W.y + W.h * 0.3, W.w - 12, W.h * 0.7, BOT, 60, W.x < SUN_X + 60 ? 0.1 : 0.06);
	const sy = TOP + 100;
	wfSign(c, 'BURGI', D.x0 + 81, sy + 19, 15, '#ffd890', '#ff8a2a', 'center', 800);
	wfSign(c, 'MOTORS', D.x0 + 81, sy + 33, 10, WF.hudText, null, 'center', 700, 0.3);
	c.fillStyle = 'rgba(255,196,110,0.8)';
	c.fillRect(D.x0, BOT - 50, D.x1 - D.x0, 1.4);
}
/** what glows in the garage: the neon letters, the barrel's hot holes */
function glowGarage(c: Ctx) {
	wfSign(c, 'ABSCAR CUSTOMS', G.x0 + 275, TOP + 89, 15, '#ffd0a0', '#ff5a1a', 'center', 800, 0.06);
	wfSign(c, 'ABSCAR CUSTOMS', G.x0 + 275, TOP + 89, 15, '#ffc890', '#ff4a10', 'center', 800, 0.06);
}
ROOM_GLOW.dealer = glowDealer;
ROOM_GLOW.garage = glowGarage;
function lit(col: string) {
	return mixHex(col, WF.warm, 0.3);
}
function shade(col: string) {
	return mixHex(col, WF.cool, 0.42);
}
function mixHex(a: string, b: string, k: number) {
	const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
	const ch = (s: number) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * k);
	return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** the chrome turntable: a polished drum, a dark rubber top, a warm rim light */
function podium(c: Ctx, x: number) {
	const rw = 136;
	groundShadow(c, x, BOT, rw + 10, 0.55);
	// the drum's side: chrome, the fire / sun reflected at the bottom
	c.fillStyle = chromeGrad(c, BOT - PODIUM_H - 2, BOT + 4);
	c.beginPath();
	c.ellipse(x, BOT - 1, rw, 6, 0, 0, Math.PI);
	c.lineTo(x - rw, BOT - PODIUM_H);
	c.ellipse(x, BOT - PODIUM_H, rw, 6, 0, Math.PI, 0, true);
	c.closePath();
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	// the side dims towards the right (away from the light)
	c.fillStyle = hgrad(c, x - rw, x + rw, [
		[0, 'rgba(255,200,140,0.12)'],
		[0.5, 'rgba(0,0,0,0)'],
		[1, 'rgba(14,34,40,0.45)']
	]);
	c.beginPath();
	c.ellipse(x, BOT - 1, rw, 6, 0, 0, Math.PI);
	c.lineTo(x - rw, BOT - PODIUM_H);
	c.ellipse(x, BOT - PODIUM_H, rw, 6, 0, Math.PI, 0, true);
	c.closePath();
	c.fill();
	// the top
	c.fillStyle = grad(c, BOT - PODIUM_H - 6, BOT - PODIUM_H + 6, [
		[0, '#4a4a42'],
		[1, '#1e1f1b']
	]);
	c.beginPath();
	c.ellipse(x, BOT - PODIUM_H, rw, 6, 0, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(10,12,10,0.5)';
	c.lineWidth = 0.4;
	for (const k of [0.4, 0.7]) {
		c.beginPath();
		c.ellipse(x, BOT - PODIUM_H, rw * k, 6 * k, 0, 0, Math.PI * 2);
		c.stroke();
	}
	// the warm rim light and a little highlight on the left
	c.strokeStyle = 'rgba(255,190,110,0.55)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.ellipse(x, BOT - PODIUM_H / 2, rw - 1, 5, 0, Math.PI * 0.05, Math.PI * 0.95);
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.75)';
	c.fillRect(x - rw + 8, BOT - PODIUM_H + 1, 22, 0.7);
}

function stillGarage(c: Ctx) {
	const x0 = G.x0;
	const w = G.x1 - G.x0;
	// old brick, each one lit from the upper left, the mortar dark
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#2e221c'],
		[1, '#16100d']
	]);
	c.fillRect(x0, TOP, w, BOT - TOP);
	for (let y = TOP, row = 0; y < BOT - 60; y += 9, row++)
		for (let x = x0 - (row % 2) * 11; x < x0 + w; x += 22) {
			const k = rnd(x * 0.7 + y * 3);
			const base = k > 0.66 ? '#6a3e2c' : k > 0.33 ? '#5c3626' : '#4e3024';
			c.fillStyle = grad(c, y + 1, y + 8, [
				[0, lit(base)],
				[0.5, base],
				[1, shade(base)]
			]);
			c.fillRect(x + 1, y + 1, 20, 7);
			c.fillStyle = 'rgba(255,210,160,0.12)';
			c.fillRect(x + 1, y + 1, 20, 0.6);
			if (k > 0.9) {
				// a chipped corner
				c.fillStyle = 'rgba(14,10,8,0.5)';
				c.fillRect(x + 16, y + 1, 4, 2);
			}
		}
	// soot rising over the barrel corner
	const soot = c.createRadialGradient(BARREL_X, BOT - 60, 4, BARREL_X, BOT - 110, 90);
	soot.addColorStop(0, 'rgba(12,10,8,0.45)');
	soot.addColorStop(1, 'rgba(12,10,8,0)');
	c.fillStyle = soot;
	c.fillRect(BARREL_X - 90, BOT - 200, 180, 160);

	// lower wall: painted concrete, scuffed, with a hazard band
	c.fillStyle = grad(c, BOT - 60, BOT, [
		[0, '#45463c'],
		[1, '#22231d']
	]);
	c.fillRect(x0, BOT - 60, w, 60);
	c.fillStyle = 'rgba(10,12,10,0.25)';
	for (let i = 0; i < 14; i++) c.fillRect(x0 + rnd(i * 7) * w, BOT - 40 + rnd(i * 5) * 30, 6 + rnd(i) * 14, 0.6);
	hazardBand(c, x0, BOT - 63, w, 3.4);

	// the neon shop sign: dark plate, fire-orange letters
	signPlate(c, x0 + 190, TOP + 66, 170, 34, 6);

	// the pegboard with real tools (the workshop's tools: hqWorkshopArt.ts)
	const px = x0 + 22;
	const py = TOP + 62;
	c.fillStyle = 'rgba(8,8,6,0.4)';
	rr(c, px + 2, py + 3, 96, 70, 3);
	c.fill();
	litBox(c, px, py, 96, 70, 3, '#6a5034');
	c.fillStyle = grad(c, py + 4, py + 66, [
		[0, '#74603f'],
		[1, '#56442c']
	]);
	c.fillRect(px + 4, py + 4, 88, 62);
	for (let y = py + 7; y < py + 64; y += 6)
		for (let x = px + 7; x < px + 90; x += 6) {
			c.fillStyle = 'rgba(20,12,4,0.55)';
			c.fillRect(x, y, 1.4, 1.4);
			c.fillStyle = 'rgba(255,230,190,0.1)';
			c.fillRect(x, y + 1.4, 1.4, 0.5);
		}
	hangTools(c, () => {
		comboWrench(c, px + 12, py + 9, 40, 0.95);
		comboWrench(c, px + 21, py + 12, 32, 0.78);
		clawHammer(c, px + 38, py + 10);
		for (let i = 0; i < 3; i++) screwdriver(c, px + 56 + i * 7, py + 8, ['#8a3a26', '#5c6a44', '#a8865a'][i], i === 1, 10 + i * 2);
		pliers(c, px + 82, py + 9);
		tapeMeasure(c, px + 62, py + 50);
		cordCoil(c, px + 80, py + 40);
	});
	for (const [hx, hy] of [
		[px + 12, py + 5.5],
		[px + 21, py + 8.5],
		[px + 38, py + 7.5],
		[px + 82, py + 7],
		[px + 80, py + 38.5]
	] as const)
		toolHook(c, hx, hy);

	// the tyre stack in the corner
	for (let i = 0; i < 4; i++) tyre(c, x0 + 442, BOT - 12 - i * 13);

	// the oxblood tool chest (the station): five drawers with chrome pulls, a rubber mat on the lid
	const cx = CHEST_X;
	groundShadow(c, cx, BOT, 36, 0.55);
	litBox(c, cx - 28, BOT - 64, 56, 64, 3, '#7a2a20');
	for (let i = 0; i < 5; i++) {
		const dy = BOT - 58 + i * 11;
		c.fillStyle = 'rgba(8,6,6,0.45)';
		c.fillRect(cx - 25, dy + 9, 50, 1);
		c.fillStyle = 'rgba(255,200,160,0.14)';
		c.fillRect(cx - 25, dy + 10, 50, 0.5);
		chromeBar(c, cx - 10, dy + 3.6, 20, 2.4, 1.2);
	}
	c.fillStyle = 'rgba(255,215,160,0.18)';
	c.fillRect(cx - 27, BOT - 63, 1, 62);
	c.fillStyle = grad(c, BOT - 68, BOT - 63, [
		[0, '#3a3a34'],
		[1, '#141512']
	]);
	rr(c, cx - 30, BOT - 68, 60, 5, 1.5);
	c.fill();
	c.fillStyle = 'rgba(255,196,60,0.5)';
	c.fillRect(cx - 29, BOT - 68, 58, 0.6);
	// a socket set and an oil can on the lid
	litBox(c, cx - 22, BOT - 73, 18, 5, 1, '#3a3c38');
	c.fillStyle = 'rgba(200,205,210,0.6)';
	for (let i = 0; i < 6; i++) c.fillRect(cx - 20 + i * 2.6, BOT - 72.4, 1.4, 1.4);
	c.fillStyle = grad(c, BOT - 80, BOT - 68, [
		[0, '#a8925e'],
		[1, '#5a4a2a']
	]);
	rr(c, cx + 10, BOT - 79, 9, 11, 1.5);
	c.fill();
	c.strokeStyle = '#5a4a2a';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(cx + 14.5, BOT - 79);
	c.lineTo(cx + 20, BOT - 86);
	c.stroke();

	// oil stains on the floor
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(LIFT_X - 30, BOT + 3, 26, 2.5, 0, 0, Math.PI * 2);
	c.ellipse(LIFT_X + 50, BOT + 4, 16, 2, 0, 0, Math.PI * 2);
	c.fill();
	// the two lift posts: box steel lit on the left, a hydraulic line, a hazard foot
	for (const lx of [LIFT_X - 128, LIFT_X + 128]) {
		groundShadow(c, lx, BOT, 16, 0.5);
		c.fillStyle = hgrad(c, lx - 6, lx + 6, [
			[0, '#6a6a5e'],
			[0.35, '#45463e'],
			[1, '#1c1e1c']
		]);
		c.fillRect(lx - 6, TOP + 70, 12, BOT - TOP - 70);
		c.fillStyle = 'rgba(8,10,10,0.5)';
		for (let y = TOP + 80; y < BOT - 20; y += 9) c.fillRect(lx - 1, y, 2, 3);
		c.fillStyle = 'rgba(255,215,160,0.25)';
		c.fillRect(lx - 5.5, TOP + 70, 0.8, BOT - TOP - 70);
		c.fillStyle = grad(c, TOP + 66, TOP + 72, [
			[0, '#5a5a50'],
			[1, '#22231e']
		]);
		c.fillRect(lx - 8, TOP + 66, 16, 5);
		hazardBand(c, lx - 6, BOT - 16, 12, 6);
		// the hydraulic hose
		c.strokeStyle = '#1a1a18';
		c.lineWidth = 1.4;
		c.beginPath();
		c.moveTo(lx + (lx < LIFT_X ? 7 : -7), TOP + 76);
		c.quadraticCurveTo(lx + (lx < LIFT_X ? 10 : -10), (TOP + BOT) / 2, lx + (lx < LIFT_X ? 7 : -7), BOT - 20);
		c.stroke();
	}
	// the barrel itself (its fire is live)
	fireBarrel(c, BARREL_X, BOT);
}

/** muted yellow/black hazard stripes in a strip */
function hazardBand(c: Ctx, x: number, y: number, w: number, h: number) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	c.fillStyle = '#b8963a';
	c.fillRect(x, y, w, h);
	c.fillStyle = '#1c1a14';
	for (let i = -h; i < w + h; i += 8) {
		c.beginPath();
		c.moveTo(x + i, y + h);
		c.lineTo(x + i + 4, y + h);
		c.lineTo(x + i + 4 + h, y);
		c.lineTo(x + i + h, y);
		c.fill();
	}
	c.fillStyle = 'rgba(255,220,160,0.25)';
	c.fillRect(x, y, w, 0.6);
	c.restore();
}

/** one tyre lying in the stack: rubber lit on the left, tread grooves, the sidewall's lettering band */
function tyre(c: Ctx, x: number, y: number) {
	const w = 48;
	const h = 13;
	c.fillStyle = hgrad(c, x - w / 2, x + w / 2, [
		[0, '#4a4844'],
		[0.3, '#26262a'],
		[1, '#0c0c0e']
	]);
	rr(c, x - w / 2, y - 6, w, h, 5);
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.55)';
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let i = 0; i < 9; i++) c.fillRect(x - w / 2 + 4 + i * 5, y - 6, 1, h);
	c.fillStyle = 'rgba(255,220,180,0.12)';
	c.fillRect(x - w / 2 + 3, y - 5.2, w - 6, 0.8);
	c.fillStyle = 'rgba(200,190,170,0.18)';
	c.fillRect(x - 8, y - 0.5, 16, 0.6);
}

// ---------------------------------------------------------------------------------------------------------------------
// live parts

const SHOW_EVERY = 5;

/** painted = the room is its GPT picture (roomPics.ts): the podium / lift, the desk, the barrel are in it */
export function liveCarHall(c: Ctx, id: 'dealer' | 'garage', t: number, ride: RideDraw | null, own: string[], painted = false) {
	if (id === 'dealer') liveDealer(c, t, own, painted);
	else liveGarage(c, t, ride, painted);
}

function liveDealer(c: Ctx, t: number, own: string[], painted = false) {
	// the painted podium is a little wider and taller (its top at the turntable's middle)
	const PX = painted ? D.x0 + 309 : PODIUM_X;
	const PH = painted ? 31 : PODIUM_H;
	const n = CAR_MODELS.length;
	const k = t / SHOW_EVERY;
	const i = Math.floor(k) % n;
	const f = k - Math.floor(k);
	// fade between cars
	const a = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
	const m = CAR_MODELS[i];
	const y = BOT - PH;
	// a warm spotlight cone from the ceiling
	c.fillStyle = memoGrad(c, 'dealer-cone', () => {
		const g = c.createLinearGradient(0, TOP, 0, y);
		g.addColorStop(0, 'rgba(255,226,180,0.2)');
		g.addColorStop(1, 'rgba(255,214,160,0.035)');
		return g;
	});
	c.beginPath();
	c.moveTo(PX - 24, TOP + 4);
	c.lineTo(PX + 24, TOP + 4);
	c.lineTo(PX + 140, y);
	c.lineTo(PX - 140, y);
	c.closePath();
	c.fill();
	c.save();
	c.globalAlpha = a;
	// reflection in the polished floor
	c.save();
	c.globalAlpha = a * 0.16;
	c.translate(0, BOT * 2 + 2);
	c.scale(1, -1);
	drawCarModel(c, m, PX, BOT, { scale: CAR_SCALE, shadow: false });
	c.restore();
	drawCarModel(c, m, PX, y, { scale: CAR_SCALE, dir: Math.floor(k) % 2 ? -1 : 1 });
	// a price board, or YOURS on the ones you own
	if (own.includes(m.id)) {
		c.save();
		c.translate(PX + 90, y - 92);
		c.rotate(-0.12);
		c.fillStyle = 'rgba(6,8,8,0.45)';
		rr(c, -27, -8, 56, 20, 3);
		c.fill();
		c.fillStyle = memoGrad(c, 'dealer-yours', () => {
			const g = c.createLinearGradient(-28, -10, 28, 10);
			g.addColorStop(0, '#a8402c');
			g.addColorStop(0.5, '#7a2a1e');
			g.addColorStop(1, '#4a1c18');
			return g;
		});
		rr(c, -28, -10, 56, 20, 3);
		c.fill();
		c.strokeStyle = 'rgba(255,196,60,0.75)';
		c.lineWidth = 0.7;
		c.stroke();
		c.font = `700 12px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = '#f2e6d0';
		c.fillText('YOURS', 0, 4.6);
		c.textAlign = 'left';
		c.restore();
	}
	c.restore();
	// the desk monitor flickers through listings (a teal phosphor glow)
	const [mx, my, mw] = painted ? [DESK_X - 16, BOT - 82, 30] : [DESK_X - 17, BOT - 63, 34];
	c.fillStyle = `rgba(80,170,150,${(0.22 + 0.12 * Math.sin(t * 3)).toFixed(3)})`;
	c.fillRect(mx, my, mw, 16);
	c.fillStyle = 'rgba(220,240,225,0.5)';
	for (let r = 0; r < 3; r++) c.fillRect(mx + 3, my + 3 + r * 5, 12 + ((r * 7 + Math.floor(t * 2)) % 12), 1.4);
}

function liveGarage(c: Ctx, t: number, ride: RideDraw | null, painted = false) {
	if (painted) {
		// the painted lift's pads; until you own a car, the tarp from the second picture (same room, a covered car on the lift)
		const y = BOT - 20;
		if (ride) drawCarModel(c, ride.model, LIFT_X, y, { scale: CAR_SCALE, tune: ride.tune, t, shadow: false });
		else {
			const tarp = roomPic('garage-tarp');
			if (tarp) {
				const s = tarp.naturalWidth / 480;
				// the strip between the posts, from under the sign down to the lift pads (the floor stays the first picture's)
				const [x0, y0, x1, y1] = [178, 118, 414, 203];
				c.drawImage(tarp, x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s, G.x0 + x0, TOP + y0, x1 - x0, y1 - y0);
			}
		}
		// the painted barrel's fire breathes
		c.save();
		c.globalCompositeOperation = 'lighter';
		const k = 0.7 + 0.3 * Math.sin(t * 9) * Math.sin(t * 3.3);
		const g = c.createRadialGradient(BARREL_X, BOT - 58, 2, BARREL_X, BOT - 58, 34);
		g.addColorStop(0, `rgba(255,150,60,${(0.28 * k).toFixed(3)})`);
		g.addColorStop(1, 'rgba(255,120,40,0)');
		c.fillStyle = g;
		c.fillRect(BARREL_X - 34, BOT - 92, 68, 68);
		c.restore();
		return;
	}
	const lift = 16 + Math.sin(t * 0.6) * 1.5;
	const y = BOT - lift;
	// lift arms: steel with a hazard-yellow pad arm
	for (const lx of [LIFT_X - 128, LIFT_X + 128]) {
		litBox(c, lx - 7, y - 4, 14, 6, 1, '#45463e', false);
		const ax = lx + (lx < LIFT_X ? 6 : -40);
		c.fillStyle = '#b8963a';
		c.fillRect(ax, y - 2, 34, 4);
		c.fillStyle = 'rgba(255,220,160,0.35)';
		c.fillRect(ax, y - 2, 34, 0.7);
		c.fillStyle = 'rgba(10,10,8,0.4)';
		c.fillRect(ax, y + 1.3, 34, 0.7);
	}
	if (ride) {
		drawCarModel(c, ride.model, LIFT_X, y, { scale: CAR_SCALE, tune: ride.tune, t, shadow: false });
	} else {
		// a covered car until you buy one: an olive tarp lit from the left, its folds catching the light
		c.fillStyle = memoGrad(c, 'tarp' + Math.round(y * 2), () => lightGrad(c, LIFT_X - 116, y - 72, 232, 72, '#5a5e42'));
		c.beginPath();
		c.moveTo(LIFT_X - 112, y);
		c.quadraticCurveTo(LIFT_X - 116, y - 34, LIFT_X - 70, y - 38);
		c.quadraticCurveTo(LIFT_X - 30, y - 72, LIFT_X + 30, y - 68);
		c.quadraticCurveTo(LIFT_X + 60, y - 40, LIFT_X + 104, y - 34);
		c.quadraticCurveTo(LIFT_X + 118, y - 18, LIFT_X + 112, y);
		c.closePath();
		c.fill();
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.5;
		c.stroke();
		for (let i = -3; i <= 3; i++) {
			c.strokeStyle = 'rgba(14,28,30,0.45)';
			c.lineWidth = 1.2;
			c.beginPath();
			c.moveTo(LIFT_X + i * 26, y - 50 + Math.abs(i) * 4);
			c.quadraticCurveTo(LIFT_X + i * 30 + 6, y - 20, LIFT_X + i * 32, y);
			c.stroke();
			c.strokeStyle = 'rgba(255,215,160,0.16)';
			c.lineWidth = 0.6;
			c.beginPath();
			c.moveTo(LIFT_X + i * 26 - 1.6, y - 50 + Math.abs(i) * 4);
			c.quadraticCurveTo(LIFT_X + i * 30 + 4.4, y - 20, LIFT_X + i * 32 - 1.6, y);
			c.stroke();
		}
		// a tie-down strap
		c.fillStyle = 'rgba(30,26,20,0.75)';
		c.fillRect(LIFT_X - 3, y - 68, 5, 68);
	}
	// the barrel's fire
	liveFireBarrel(c, BARREL_X, BOT, t, t > 0);
	// grinder sparks now and then by the chest: small square embers
	const sp = (t * 0.7) % 4;
	if (sp < 0.8 && t > 0)
		for (let i = 0; i < 10; i++) {
			const k = (sp / 0.8 + i / 10) % 1;
			c.globalAlpha = 1 - k;
			c.fillStyle = k < 0.45 ? WF.sparkNew : WF.sparkOld;
			c.fillRect(CHEST_X + 30 + k * 40 + i, BOT - 70 + k * k * 50 - i, 1.4, 1.4);
		}
	c.globalAlpha = 1;
}

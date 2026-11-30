/**
 * Draws the HQ car hall (2026-11-30, garage.ts) at the far end of the basement, past the Barbershop: two rooms with
 * no wall between them.
 * - The dealer ("BURGI MOTORS"): a night showroom with tall windows onto a city skyline, a polished floor, hanging
 *   price flags, the sales desk (the station) and a turntable podium where the cars for sale take turns in a spotlight.
 * - The garage ("ABSCAR CUSTOMS"): brick walls, a pegboard of tools, tyre stacks, a red tool chest (the station), a
 *   two-post lift with YOUR active car on it, styled the way you built it (or a covered car until you buy one).
 * Our own drawings and names, no maker logos. hqRender.ts calls stillCarHall into its cached room picture and
 * liveCarHall every frame (the cars are drawn live so styling shows at once).
 */
import { CAR_MODELS, drawCarModel } from './carModelsArt.ts';
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import type { RideDraw } from './garage.ts';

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

function grad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}
function sign(c: Ctx, text: string, x: number, y: number, size: number, col: string, glow: string) {
	c.save();
	c.font = `900 ${size}px "Bahnschrift", "Arial Narrow", sans-serif`;
	c.textAlign = 'center';
	c.shadowColor = glow;
	c.shadowBlur = 10;
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.shadowBlur = 0;
	c.restore();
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

function stillDealer(c: Ctx) {
	const x0 = D.x0;
	const w = D.x1 - D.x0;
	// deep blue-black wall
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#121826'],
		[1, '#070910']
	]);
	c.fillRect(x0, TOP, w, BOT - TOP);
	// three tall windows onto a night city
	for (let i = 0; i < 3; i++) {
		const wx = x0 + 150 + i * 106;
		const wy = TOP + 26;
		const ww = 92;
		const wh = 128;
		c.fillStyle = grad(c, wy, wy + wh, [
			[0, '#0b1430'],
			[0.7, '#24204a'],
			[1, '#4a2a52']
		]);
		c.fillRect(wx, wy, ww, wh);
		// skyline
		for (let b = 0; b < 7; b++) {
			const bx = wx + b * 14 - 4;
			const bh = 30 + rnd(i * 10 + b) * 60;
			c.fillStyle = '#0a0d1a';
			c.fillRect(bx, wy + wh - bh, 12, bh);
			for (let ly = wy + wh - bh + 5; ly < wy + wh - 4; ly += 7)
				for (let lx = bx + 2; lx < bx + 11; lx += 4)
					if (rnd(lx * 3 + ly) > 0.62) {
						c.fillStyle = rnd(lx + ly * 7) > 0.5 ? 'rgba(255,214,120,0.75)' : 'rgba(150,210,255,0.6)';
						c.fillRect(lx, ly, 1.6, 2);
					}
		}
		// glass sheen + frame
		const sh = c.createLinearGradient(wx, wy, wx + ww, wy + wh);
		sh.addColorStop(0, 'rgba(255,255,255,0.08)');
		sh.addColorStop(0.4, 'rgba(255,255,255,0)');
		sh.addColorStop(0.55, 'rgba(255,255,255,0.06)');
		sh.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = sh;
		c.fillRect(wx, wy, ww, wh);
		c.strokeStyle = '#2c3446';
		c.lineWidth = 3;
		c.strokeRect(wx, wy, ww, wh);
		c.fillStyle = '#2c3446';
		c.fillRect(wx + ww / 2 - 1, wy, 2, wh);
	}
	// lower wall: brushed steel panels with a light strip
	const lw = BOT - 48;
	c.fillStyle = grad(c, lw, BOT, [
		[0, '#2a303a'],
		[1, '#14171d']
	]);
	c.fillRect(x0, lw, w, BOT - lw);
	c.fillStyle = 'rgba(255,255,255,0.05)';
	for (let x = x0 + 40; x < x0 + w; x += 60) c.fillRect(x, lw, 1, BOT - lw);
	c.fillStyle = 'rgba(140,210,255,0.55)';
	c.fillRect(x0, lw - 2, w, 2);
	// the shop sign
	// (the top middle of the screen is the HQ's room title, so the sign hangs lower, over the desk)
	const sy = TOP + 100;
	rr(c, x0 + 22, sy, 118, 38, 7);
	c.fillStyle = grad(c, sy, sy + 38, [
		[0, '#1c2436'],
		[1, '#0c0f18']
	]);
	c.fill();
	c.strokeStyle = '#3a4a6a';
	c.lineWidth = 1.5;
	c.stroke();
	sign(c, 'BURGI', x0 + 81, sy + 18, 15, '#ffe9a8', '#ffb43a');
	sign(c, 'MOTORS', x0 + 81, sy + 33, 11, '#9fd8ff', '#3cb4ff');
	// bunting of little price flags along the ceiling
	c.strokeStyle = 'rgba(200,210,230,0.5)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(x0, TOP + 10);
	c.quadraticCurveTo(x0 + w / 2, TOP + 24, x0 + w, TOP + 10);
	c.stroke();
	const flagCols = ['#ff3a5a', '#ffd23a', '#3cdcff', '#9be03a'];
	for (let i = 0; i < 16; i++) {
		const t = (i + 0.5) / 16;
		const fx = x0 + w * t;
		const fy = TOP + 10 + 14 * 4 * t * (1 - t);
		c.fillStyle = flagCols[i % 4];
		c.beginPath();
		c.moveTo(fx - 4, fy);
		c.lineTo(fx + 4, fy);
		c.lineTo(fx, fy + 8);
		c.closePath();
		c.fill();
	}
	// the sales desk (the station): glossy front, a monitor, a keyring bowl
	const dx = DESK_X;
	rr(c, dx - 40, BOT - 34, 80, 34, 4);
	c.fillStyle = grad(c, BOT - 34, BOT, [
		[0, '#e9ecf1'],
		[0.15, '#c6ccd6'],
		[1, '#6a7280']
	]);
	c.fill();
	c.fillStyle = '#1a1e26';
	c.fillRect(dx - 44, BOT - 37, 88, 4);
	c.fillStyle = 'rgba(255,180,58,0.85)';
	c.fillRect(dx - 36, BOT - 18, 72, 2);
	// monitor
	c.fillStyle = '#20242c';
	c.fillRect(dx - 3, BOT - 46, 6, 10);
	rr(c, dx - 20, BOT - 66, 40, 22, 2);
	c.fillStyle = '#0e1118';
	c.fill();
	c.fillStyle = '#163a5a';
	c.fillRect(dx - 17, BOT - 63, 34, 16);
	// floor: a polished band (the live reflection lands here)
	c.fillStyle = grad(c, BOT, BOT + 10, [
		[0, '#3a4252'],
		[1, '#161a22']
	]);
	c.fillRect(x0, BOT, w, 10);
	// the podium
	podium(c, PODIUM_X);
}

function podium(c: Ctx, x: number) {
	const rw = 136;
	c.fillStyle = grad(c, BOT - PODIUM_H, BOT, [
		[0, '#d8dde6'],
		[0.3, '#8f97a6'],
		[1, '#3a404c']
	]);
	c.beginPath();
	c.ellipse(x, BOT - 1, rw, 6, 0, 0, Math.PI);
	c.lineTo(x - rw, BOT - PODIUM_H);
	c.ellipse(x, BOT - PODIUM_H, rw, 6, 0, Math.PI, 0, true);
	c.closePath();
	c.fill();
	c.fillStyle = grad(c, BOT - PODIUM_H - 6, BOT - PODIUM_H + 6, [
		[0, '#5a6272'],
		[1, '#2a2f3a']
	]);
	c.beginPath();
	c.ellipse(x, BOT - PODIUM_H, rw, 6, 0, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(140,210,255,0.6)';
	c.lineWidth = 1;
	c.beginPath();
	c.ellipse(x, BOT - PODIUM_H / 2, rw - 1, 5, 0, 0, Math.PI);
	c.stroke();
}

function stillGarage(c: Ctx) {
	const x0 = G.x0;
	const w = G.x1 - G.x0;
	// brick wall, warm
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#3a2a24'],
		[1, '#1a1210']
	]);
	c.fillRect(x0, TOP, w, BOT - TOP);
	for (let y = TOP, row = 0; y < BOT - 60; y += 9, row++)
		for (let x = x0 - (row % 2) * 11; x < x0 + w; x += 22) {
			const k = rnd(x * 0.7 + y * 3);
			c.fillStyle = `rgba(${120 + k * 40},${60 + k * 20},${44 + k * 10},0.35)`;
			c.fillRect(x + 1, y + 1, 20, 7);
		}
	// lower wall painted grey with a yellow line
	c.fillStyle = grad(c, BOT - 60, BOT, [
		[0, '#3c3f44'],
		[1, '#202226']
	]);
	c.fillRect(x0, BOT - 60, w, 60);
	c.fillStyle = '#e8b81e';
	c.fillRect(x0, BOT - 62, w, 3);
	// the neon shop sign
	rr(c, x0 + 190, TOP + 66, 170, 34, 8);
	c.fillStyle = 'rgba(10,8,8,0.8)';
	c.fill();
	sign(c, 'ABSCAR CUSTOMS', x0 + 275, TOP + 89, 15, '#ff7a3a', '#ff3a1a');
	// pegboard with tools
	const px = x0 + 22;
	const py = TOP + 62;
	rr(c, px, py, 96, 70, 3);
	c.fillStyle = '#8a6a44';
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (let y = py + 5; y < py + 68; y += 7) for (let x = px + 5; x < px + 94; x += 7) c.fillRect(x, y, 1.3, 1.3);
	const tool = (x: number, y: number, h: number, col: string, head: number) => {
		c.fillStyle = col;
		c.fillRect(x - 1.2, y, 2.4, h);
		c.fillStyle = '#c9cdd2';
		c.fillRect(x - head / 2, y - 3, head, 4);
	};
	tool(px + 14, py + 10, 30, '#d23a2a', 8);
	tool(px + 26, py + 12, 26, '#2a6ad2', 6);
	tool(px + 38, py + 10, 34, '#1a1a1a', 10);
	tool(px + 50, py + 14, 22, '#e8b81e', 7);
	c.strokeStyle = '#c9cdd2';
	c.lineWidth = 3;
	c.beginPath();
	c.arc(px + 72, py + 26, 10, 0, Math.PI * 2);
	c.stroke();
	tool(px + 86, py + 12, 28, '#d23a2a', 6);
	// tyre stack in the corner
	for (let i = 0; i < 4; i++) {
		const ty = BOT - 12 - i * 13;
		c.fillStyle = grad(c, ty - 6, ty + 6, [
			[0, '#2a2c30'],
			[0.5, '#101113'],
			[1, '#050506']
		]);
		rr(c, x0 + 418, ty - 6, 48, 13, 5);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.fillRect(x0 + 422, ty - 4, 40, 1);
	}
	// the red tool chest (the station)
	const cx = CHEST_X;
	rr(c, cx - 28, BOT - 64, 56, 64, 4);
	c.fillStyle = grad(c, BOT - 64, BOT, [
		[0, '#ff5a4a'],
		[0.2, '#d42a1e'],
		[1, '#7a1410']
	]);
	c.fill();
	for (let i = 0; i < 5; i++) {
		const dy = BOT - 58 + i * 11;
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.fillRect(cx - 24, dy + 9, 48, 1);
		c.fillStyle = '#d8dbe0';
		c.fillRect(cx - 10, dy + 4, 20, 2);
	}
	c.fillStyle = '#1a1a1c';
	c.fillRect(cx - 30, BOT - 68, 60, 5);
	// oil stains on the floor
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(LIFT_X - 30, BOT + 3, 26, 2.5, 0, 0, Math.PI * 2);
	c.ellipse(LIFT_X + 50, BOT + 4, 16, 2, 0, 0, Math.PI * 2);
	c.fill();
	// the two lift posts
	for (const lx of [LIFT_X - 128, LIFT_X + 128]) {
		c.fillStyle = grad(c, TOP + 70, BOT, [
			[0, '#4a5058'],
			[1, '#22262c']
		]);
		c.fillRect(lx - 6, TOP + 70, 12, BOT - TOP - 70);
		c.fillStyle = '#e8b81e';
		c.fillRect(lx - 6, BOT - 16, 12, 6);
		c.fillStyle = 'rgba(255,255,255,0.12)';
		c.fillRect(lx - 5, TOP + 70, 2, BOT - TOP - 70);
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// live parts

const SHOW_EVERY = 5;

export function liveCarHall(c: Ctx, id: 'dealer' | 'garage', t: number, ride: RideDraw | null, own: string[]) {
	if (id === 'dealer') liveDealer(c, t, own);
	else liveGarage(c, t, ride);
}

function liveDealer(c: Ctx, t: number, own: string[]) {
	const n = CAR_MODELS.length;
	const k = t / SHOW_EVERY;
	const i = Math.floor(k) % n;
	const f = k - Math.floor(k);
	// fade between cars
	const a = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
	const m = CAR_MODELS[i];
	const y = BOT - PODIUM_H;
	// spotlight cone
	const cone = c.createLinearGradient(0, TOP, 0, y);
	cone.addColorStop(0, 'rgba(200,230,255,0.22)');
	cone.addColorStop(1, 'rgba(200,230,255,0.04)');
	c.fillStyle = cone;
	c.beginPath();
	c.moveTo(PODIUM_X - 24, TOP + 4);
	c.lineTo(PODIUM_X + 24, TOP + 4);
	c.lineTo(PODIUM_X + 140, y);
	c.lineTo(PODIUM_X - 140, y);
	c.closePath();
	c.fill();
	c.save();
	c.globalAlpha = a;
	// reflection in the polished floor
	c.save();
	c.globalAlpha = a * 0.16;
	c.translate(0, BOT * 2 + 2);
	c.scale(1, -1);
	drawCarModel(c, m, PODIUM_X, BOT, { scale: CAR_SCALE, shadow: false });
	c.restore();
	drawCarModel(c, m, PODIUM_X, y, { scale: CAR_SCALE, dir: Math.floor(k) % 2 ? -1 : 1 });
	// a price board, or SOLD on the ones you own
	if (own.includes(m.id)) {
		c.save();
		c.translate(PODIUM_X + 90, y - 92);
		c.rotate(-0.12);
		rr(c, -28, -10, 56, 20, 4);
		c.fillStyle = '#d42a1e';
		c.fill();
		c.font = '900 13px "Bahnschrift", sans-serif';
		c.textAlign = 'center';
		c.fillStyle = '#fff';
		c.fillText('YOURS', 0, 5);
		c.restore();
	}
	c.restore();
	// the desk monitor flickers through listings
	c.fillStyle = `rgba(90,200,255,${0.25 + 0.15 * Math.sin(t * 3)})`;
	c.fillRect(DESK_X - 17, BOT - 63, 34, 16);
	c.fillStyle = 'rgba(255,255,255,0.55)';
	for (let r = 0; r < 3; r++) c.fillRect(DESK_X - 14, BOT - 60 + r * 5, 12 + ((r * 7 + Math.floor(t * 2)) % 14), 1.5);
}

function liveGarage(c: Ctx, t: number, ride: RideDraw | null) {
	const lift = 16 + Math.sin(t * 0.6) * 1.5;
	const y = BOT - lift;
	// lift arms
	c.fillStyle = '#2a2e34';
	for (const lx of [LIFT_X - 128, LIFT_X + 128]) {
		c.fillRect(lx - 7, y - 4, 14, 6);
		c.fillStyle = '#e8b81e';
		c.fillRect(lx + (lx < LIFT_X ? 6 : -40), y - 2, 34, 4);
		c.fillStyle = '#2a2e34';
	}
	if (ride) {
		drawCarModel(c, ride.model, LIFT_X, y, { scale: CAR_SCALE, tune: ride.tune, t, shadow: false });
	} else {
		// a covered car until you buy one
		c.fillStyle = grad(c, y - 70, y, [
			[0, '#5a6a5a'],
			[1, '#2a322a']
		]);
		c.beginPath();
		c.moveTo(LIFT_X - 112, y);
		c.quadraticCurveTo(LIFT_X - 116, y - 34, LIFT_X - 70, y - 38);
		c.quadraticCurveTo(LIFT_X - 30, y - 72, LIFT_X + 30, y - 68);
		c.quadraticCurveTo(LIFT_X + 60, y - 40, LIFT_X + 104, y - 34);
		c.quadraticCurveTo(LIFT_X + 118, y - 18, LIFT_X + 112, y);
		c.closePath();
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.4)';
		c.lineWidth = 1;
		for (let i = -3; i <= 3; i++) {
			c.beginPath();
			c.moveTo(LIFT_X + i * 26, y - 50 + Math.abs(i) * 4);
			c.quadraticCurveTo(LIFT_X + i * 30 + 6, y - 20, LIFT_X + i * 32, y);
			c.stroke();
		}
	}
	// grinder sparks now and then by the chest
	const sp = (t * 0.7) % 4;
	if (sp < 0.8)
		for (let i = 0; i < 10; i++) {
			const k = (sp / 0.8 + i / 10) % 1;
			c.fillStyle = `rgba(255,${180 + i * 6},80,${1 - k})`;
			c.fillRect(CHEST_X + 30 + k * 40 + i, BOT - 70 + k * k * 50 - i, 1.6, 1.6);
		}
}

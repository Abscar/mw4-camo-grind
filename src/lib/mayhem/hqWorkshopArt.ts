/**
 * Draws the Workshop (2026-11-29) and everything bought there (workshop.ts) on the HQ canvas: the workbench, the money
 * printer, the vault with its gold pile, trophies and statue, plus the upgrades, looks and showpieces in the other rooms,
 * the pet that follows you, the squad mates on their bunks and the light modes. Our own drawings.
 * hqRender.ts calls these: the `still*` ones go into its cached room pictures, the `live*` ones every frame.
 */
import { CEILS, FLOORS, PILE_X, VAULT_X, type Hq, type Room } from './hq.ts';
import { paintFigure, type Look } from './painter.ts';
import type { WsDeco } from './workshop.ts';
import { WF, WF_FONT, chromeGrad, CHROME_EDGE, groundShadow, lightGrad, litBox, smokeBall } from './warfilm.ts';
import { ROOM_GLOW, duskWindow, lightShaft, roomGrade, signPlate, stencilWF, wfSign, type Grade } from './roomFilm.ts';

/** the workshop's bunker slit window, high on the left wall (its light grades the room) */
const WS_WIN = { x: 1452, y: 54, w: 40, h: 30 };

type Ctx = CanvasRenderingContext2D;

export interface HqMate {
	look: Look;
	name: string;
	line: string;
}

const lv = (d: WsDeco | null, id: string) => d?.lv[id] ?? 0;
const has = (d: WsDeco | null, id: string) => (id.startsWith('mhb-') ? !!d?.burgers.includes(id) : lv(d, id) > 0);

// ---------------------------------------------------------------------------------------------------------------------
// helpers (the same little ones hqRender.ts has)

const rnd = (i: number) => {
	const r = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
	return r - Math.floor(r);
};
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
function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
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
function hexA(hex: string, a: number) {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function glow(c: Ctx, x: number, y: number, r: number, col: string, a: number) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, hexA(col, a));
	g.addColorStop(1, hexA(col, 0));
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}
function burgerIcon(c: Ctx, x: number, y: number, s: number) {
	// bun, lettuce, cheese, patty, bun: lit from the upper left, the colours a little toasted so it sits in the dim HQ
	c.fillStyle = grad(c, y - 10 * s, y - 4 * s, [
		[0, '#e6b066'],
		[1, '#a8642a']
	]);
	c.beginPath();
	c.ellipse(x, y - 4 * s, 10 * s, 6 * s, 0, Math.PI, 0);
	c.fill();
	c.fillStyle = '#6a9a3a';
	c.fillRect(x - 10 * s, y - 4 * s, 20 * s, 2 * s);
	c.fillStyle = '#e0b040';
	c.fillRect(x - 9 * s, y - 2 * s, 18 * s, 1.5 * s);
	c.fillStyle = grad(c, y - 0.5 * s, y + 3.5 * s, [
		[0, '#7a4424'],
		[1, '#3a1e10']
	]);
	round(c, x - 10 * s, y - 0.5 * s, 20 * s, 4 * s, 2 * s);
	c.fill();
	c.fillStyle = grad(c, y + 3.5 * s, y + 7 * s, [
		[0, '#c8843a'],
		[1, '#7a4a1e']
	]);
	round(c, x - 9.5 * s, y + 3.5 * s, 19 * s, 3.5 * s, 2 * s);
	c.fill();
	c.fillStyle = '#f2e2b8';
	for (let i = 0; i < 4; i++) c.fillRect(x - 6 * s + i * 4 * s, y - 7 * s + (i % 2) * s, 1.2 * s, 0.8 * s);
	c.fillStyle = 'rgba(255,240,210,0.35)';
	c.fillRect(x - 6 * s, y - 9 * s, 5 * s, 0.7 * s);
}

// ---------------------------------------------------------------------------------------------------------------------
// looks that touch every room

const PAINT: Record<string, { col: string; op: GlobalCompositeOperation; a: number }> = {
	'pt-olive': { col: '#6a7a30', op: 'color', a: 0.6 },
	'pt-navy': { col: '#2a4a9a', op: 'color', a: 0.65 },
	'pt-crimson': { col: '#a01c1c', op: 'color', a: 0.6 },
	'pt-arctic': { col: '#c8d8e4', op: 'screen', a: 0.22 },
	'pt-gold': { col: '#d4a52a', op: 'color', a: 0.7 }
};
/** the wall paint over a room's wall (the helipad's sky and the holo room stay as they are) */
export function stillPaint(c: Ctx, r: Room, top: number, bot: number, d: WsDeco | null) {
	if (!d?.paint || r.id === 'heli' || r.id === 'sim') return;
	const x0 = r.x0;
	const w = r.x1 - r.x0;
	c.save();
	if (d.paint === 'mhb-paint') {
		// ketchup + mustard stripes
		c.globalAlpha = 0.22;
		for (let x = x0, i = 0; x < r.x1; x += 18, i++) {
			c.fillStyle = i % 2 ? '#ffd23b' : '#d8261a';
			c.fillRect(x, top, 18, bot - top);
		}
	} else {
		const p = PAINT[d.paint];
		if (p) {
			c.globalCompositeOperation = p.op;
			c.globalAlpha = p.a;
			c.fillStyle = p.col;
			c.fillRect(x0, top, w, bot - top);
		}
	}
	c.restore();
}

/** the floor strip's look */
export function stillFloor(c: Ctx, r: Room, d: WsDeco | null) {
	if (!d?.floor || r.id === 'heli' || r.id === 'sim') return;
	const y = FLOORS[r.floor];
	const w = r.x1 - r.x0;
	if (d.floor === 'fl-check') {
		for (let x = r.x0, i = 0; x < r.x1; x += 8, i++)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = (i + j) % 2 ? '#a89e88' : '#1a1a16';
				c.fillRect(x, y + j * 4, 8, 4);
			}
	} else if (d.floor === 'fl-carpet') {
		c.fillStyle = grad(c, y, y + 8, [
			[0, '#7a2a22'],
			[1, '#3a1210']
		]);
		c.fillRect(r.x0, y, w, 8);
		c.fillStyle = '#b8923a';
		c.fillRect(r.x0, y + 1, w, 1);
		c.fillRect(r.x0, y + 6, w, 1);
	} else if (d.floor === 'fl-gold') {
		c.fillStyle = grad(c, y, y + 8, [
			[0, '#e8c46a'],
			[1, '#7a5418']
		]);
		c.fillRect(r.x0, y, w, 8);
		c.fillStyle = 'rgba(80,50,0,0.45)';
		for (let x = r.x0; x < r.x1; x += 16) c.fillRect(x, y, 1, 8);
		c.fillStyle = 'rgba(255,240,200,0.45)';
		c.fillRect(r.x0, y, w, 1);
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// the Workshop room itself (top floor, x 1440–2400: the bench on the left, the vault behind its door on the right)

export function stillWorkshopWall(c: Ctx, r: Room) {
	const top = CEILS[0];
	const bot = FLOORS[0];
	// old brick in the workshop: each one a little different, a lit lip on top, a dark one under (light from the left)
	for (let y = top, row = 0; y < bot - 40; y += 11, row++)
		for (let x = r.x0 + (row % 2 ? -12 : 0); x < VAULT_X; x += 24) {
			const k = rnd(x * 7 + y);
			c.fillStyle = k > 0.66 ? '#48342a' : k > 0.33 ? '#3e2e25' : '#36281f';
			c.fillRect(x + 1, y + 1, 22, 9);
			c.fillStyle = 'rgba(255,210,160,0.1)';
			c.fillRect(x + 1, y + 1, 22, 0.7);
			c.fillStyle = 'rgba(8,6,4,0.35)';
			c.fillRect(x + 1, y + 9.3, 22, 0.7);
			if (k > 0.92) {
				c.fillStyle = 'rgba(10,8,6,0.5)';
				c.fillRect(x + 17, y + 1, 5, 2.4);
			}
		}
	// soot and damp creeping down from the ceiling
	const damp = c.createLinearGradient(0, top, 0, top + 70);
	damp.addColorStop(0, 'rgba(10,8,6,0.45)');
	damp.addColorStop(1, 'rgba(10,8,6,0)');
	c.fillStyle = damp;
	c.fillRect(r.x0, top, VAULT_X - r.x0, 70);
	// the lower wall: painted render, scuffed, a timber rail on top
	c.fillStyle = grad(c, bot - 40, bot, [
		[0, '#36302a'],
		[1, '#1a1612']
	]);
	c.fillRect(r.x0, bot - 40, VAULT_X - r.x0, 40);
	c.fillStyle = 'rgba(10,8,6,0.3)';
	for (let i = 0; i < 16; i++) c.fillRect(r.x0 + rnd(i * 13) * (VAULT_X - r.x0), bot - 30 + rnd(i * 5) * 24, 6 + rnd(i) * 12, 0.6);
	c.fillStyle = grad(c, bot - 42, bot - 38, [
		[0, '#7a6448'],
		[1, '#3a2c1e']
	]);
	c.fillRect(r.x0, bot - 42, VAULT_X - r.x0, 3);
	c.fillStyle = 'rgba(255,215,160,0.3)';
	c.fillRect(r.x0, bot - 42, VAULT_X - r.x0, 0.6);
	// the slit window's deep concrete reveal (the glass and its light are drawn over the grade: ROOM_GLOW)
	const W = WS_WIN;
	c.fillStyle = 'rgba(6,8,8,0.55)';
	c.fillRect(W.x - 6, W.y - 5, W.w + 13, W.h + 13);
	c.fillStyle = grad(c, W.y - 6, W.y + W.h + 6, [
		[0, '#6a665a'],
		[0.15, '#3e3c34'],
		[1, '#24231e']
	]);
	c.fillRect(W.x - 6, W.y - 6, W.w + 12, W.h + 12);
	// steel plates in the vault: each plate lit on its upper left edge, rivets with a lit side
	c.fillStyle = grad(c, top, bot, [
		[0, '#34363a'],
		[1, '#15171a']
	]);
	c.fillRect(VAULT_X, top, r.x1 - VAULT_X, bot - top);
	for (let x = VAULT_X; x < r.x1; x += 48)
		for (let y = top; y < bot; y += 46) {
			c.fillStyle = 'rgba(8,10,10,0.55)';
			c.fillRect(x, y, 48, 1);
			c.fillRect(x, y, 1, 46);
			c.fillStyle = 'rgba(255,215,160,0.07)';
			c.fillRect(x + 1, y + 1, 47, 0.7);
			c.fillRect(x + 1, y + 1, 0.7, 45);
			const pg = c.createLinearGradient(x, y, x + 48, y + 46);
			pg.addColorStop(0, 'rgba(255,215,160,0.04)');
			pg.addColorStop(1, 'rgba(14,34,40,0.14)');
			c.fillStyle = pg;
			c.fillRect(x + 1, y + 1, 47, 45);
			for (const [rx, ry] of [
				[x + 6, y + 6],
				[x + 42, y + 6],
				[x + 6, y + 40],
				[x + 42, y + 40]
			]) {
				c.fillStyle = 'rgba(8,10,10,0.6)';
				c.fillRect(rx, ry + 0.6, 2, 2);
				c.fillStyle = 'rgba(255,230,200,0.22)';
				c.fillRect(rx - 0.2, ry - 0.2, 1.4, 1.4);
			}
		}
}

/** the workshop's glow over the grade: the slit window onto the burning city, its shaft of evening light, the signs */
function glowWorkshop(c: Ctx, d: WsDeco | null) {
	const W = WS_WIN;
	duskWindow(c, W.x, W.y, W.w, W.h, 57, 0.15, 2, '#26271f');
	lightShaft(c, W.x + 2, W.y + 4, W.w - 4, W.h, FLOORS[0], 120, 0.12);
	wfSign(c, 'WORKSHOP', 1516, 42.4, 10, '#ffd08a', '#ff8a2a', 'center', 700, 0.14);
	if (!lv(d, 'vault')) wfSign(c, 'LOCKED', VAULT_X, FLOORS[0] - 139.4, 9, '#ff8a6a', '#ff3a1a', 'center', 700, 0.14);
}
ROOM_GLOW.workshop = glowWorkshop;

// ---------------------------------------------------------------------------------------------------------------------
// the tool board over the bench (2026-11-30: redrawn with real tools: a framed pegboard with painted outlines, hooks,
// combination wrenches, a claw hammer, a hand saw, screwdrivers in a holder, pliers and a tape measure)

/** drawing a tool twice: first as its painted outline / shadow on the board, then for real */
let ghost: string | null = null;
const ink = (c: Ctx, col: string | CanvasGradient) => (c.fillStyle = ghost ?? col);
function steelV(c: Ctx, x0: number, x1: number) {
	return hgrad(c, x0, x1, [
		[0, '#f2f5f8'],
		[0.35, '#b8c0c8'],
		[0.7, '#7a848e'],
		[1, '#4a525a']
	]);
}
function steelH(c: Ctx, y0: number, y1: number) {
	return grad(c, y0, y1, [
		[0, '#f2f5f8'],
		[0.4, '#aab2ba'],
		[1, '#4a525a']
	]);
}
function shadeW(hex: string, k: number) {
	const n = parseInt(hex.slice(1), 16);
	const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
	return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** a pegboard hook (the garage's pegboard uses it too) */
export function toolHook(c: Ctx, x: number, y: number) {
	c.strokeStyle = '#8a929a';
	c.lineWidth = 1.1;
	c.beginPath();
	c.moveTo(x, y - 2);
	c.lineTo(x, y + 1);
	c.quadraticCurveTo(x, y + 2.6, x + 1.8, y + 2.2);
	c.stroke();
	c.lineWidth = 1;
	c.fillStyle = '#c8ced4';
	c.fillRect(x - 0.6, y - 2.4, 1.2, 1);
}
export function comboWrench(c: Ctx, x: number, y: number, len: number, s: number) {
	const w = 3.2 * s;
	ink(c, steelV(c, x - w / 2, x + w / 2));
	round(c, x - w / 2, y + 3 * s, w, len - 6 * s, 1);
	c.fill();
	// the ring end (top) and the open end (bottom)
	ink(c, steelV(c, x - 4.4 * s, x + 4.4 * s));
	c.beginPath();
	c.arc(x, y + 1.5 * s, 4.4 * s, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.arc(x, y + len - 2 * s, 4.2 * s, 0, Math.PI * 2);
	c.fill();
	if (ghost) return;
	// the twelve-point hole in the ring, the jaw cut as a notch
	c.fillStyle = '#2a2016';
	c.beginPath();
	for (let i = 0; i < 12; i++) {
		const a = (i * Math.PI) / 6;
		const rr = (i % 2 ? 2.1 : 2.5) * s;
		c.lineTo(x + Math.cos(a) * rr, y + 1.5 * s + Math.sin(a) * rr);
	}
	c.fill();
	c.fillStyle = '#5c4830';
	c.beginPath();
	c.moveTo(x - 1.9 * s, y + len + 2.4 * s);
	c.lineTo(x - 1.5 * s, y + len - 2.4 * s);
	c.lineTo(x + 1.5 * s, y + len - 2.4 * s);
	c.lineTo(x + 1.9 * s, y + len + 2.4 * s);
	c.fill();
	// a groove down the shaft and a shine
	c.fillStyle = 'rgba(30,36,42,0.45)';
	c.fillRect(x - 0.35, y + 7 * s, 0.7, len - 14 * s);
	c.fillStyle = 'rgba(255,255,255,0.7)';
	c.fillRect(x - w / 2 + 0.3, y + 4 * s, 0.6, len - 8 * s);
	c.fillStyle = 'rgba(255,255,255,0.5)';
	c.beginPath();
	c.arc(x, y + 1.5 * s, 3.9 * s, Math.PI * 1.05, Math.PI * 1.55);
	c.arc(x, y + 1.5 * s, 2.7 * s, Math.PI * 1.55, Math.PI * 1.05, true);
	c.fill();
}
export function clawHammer(c: Ctx, x: number, y: number) {
	// the handle: hickory with its grain, a rubber grip at the end
	ink(
		c,
		hgrad(c, x - 2, x + 2, [
			[0, '#d8a066'],
			[0.45, '#a8703a'],
			[1, '#5a3818']
		])
	);
	round(c, x - 1.9, y + 4, 3.8, 34, 1.4);
	c.fill();
	ink(
		c,
		hgrad(c, x - 2.3, x + 2.3, [
			[0, '#5a5e64'],
			[0.4, '#2a2c30'],
			[1, '#0e0f11']
		])
	);
	round(c, x - 2.3, y + 27, 4.6, 13, 2);
	c.fill();
	// the head: a striking face on the left, the split claw curling back on the right
	ink(c, steelH(c, y - 1, y + 6));
	round(c, x - 9, y, 13, 5.2, 1);
	c.fill();
	round(c, x - 11, y - 0.8, 3.4, 6.8, 1.2);
	c.fill();
	c.beginPath();
	c.moveTo(x + 3, y);
	c.quadraticCurveTo(x + 9, y - 0.5, x + 12.5, y + 5.5);
	c.lineTo(x + 10.5, y + 6);
	c.quadraticCurveTo(x + 7.5, y + 3.6, x + 3, y + 5.2);
	c.closePath();
	c.fill();
	if (ghost) return;
	c.strokeStyle = 'rgba(70,40,14,0.55)';
	c.lineWidth = 0.4;
	for (let i = 0; i < 3; i++) {
		c.beginPath();
		c.moveTo(x - 1 + i * 0.9, y + 6);
		c.quadraticCurveTo(x - 0.4 + i * 0.9 + (i % 2 ? 0.6 : -0.6), y + 16, x - 1 + i * 0.9, y + 26);
		c.stroke();
	}
	c.lineWidth = 1;
	c.fillStyle = 'rgba(0,0,0,0.55)';
	for (let yy = y + 29; yy < y + 39; yy += 2) c.fillRect(x - 2.3, yy, 4.6, 0.6);
	c.fillStyle = '#b8261a';
	c.fillRect(x - 2.3, y + 27, 4.6, 1);
	// the claw's split, the wedge in the eye, the shine
	c.fillStyle = '#5c4830';
	c.beginPath();
	c.moveTo(x + 6, y + 2.2);
	c.quadraticCurveTo(x + 9.5, y + 2.4, x + 11.6, y + 5.8);
	c.lineTo(x + 11, y + 5.9);
	c.quadraticCurveTo(x + 9, y + 3.2, x + 6, y + 2.8);
	c.fill();
	c.fillStyle = '#7a4a24';
	c.fillRect(x - 1.4, y + 0.6, 2.8, 1.2);
	c.fillStyle = 'rgba(255,255,255,0.75)';
	c.fillRect(x - 10.6, y - 0.2, 12, 0.8);
}
export function handSaw(c: Ctx, x: number, y: number) {
	// blade from the handle (x) to the tip (x + 30): straight back, toothed edge
	const tip = x + 30;
	ink(
		c,
		grad(c, y, y + 16, [
			[0, '#f4f6f8'],
			[0.5, '#c4ccd4'],
			[1, '#8a949e']
		])
	);
	c.beginPath();
	c.moveTo(x, y + 1);
	c.lineTo(tip, y + 4);
	c.lineTo(tip, y + 9);
	c.lineTo(x, y + 17);
	c.closePath();
	c.fill();
	if (!ghost) {
		// the teeth
		c.fillStyle = '#5a646e';
		c.beginPath();
		c.moveTo(x, y + 15.6);
		for (let i = 0; i <= 15; i++) {
			const k = i / 15;
			const ex = x + k * 30;
			const ey = y + 17 - k * 8;
			c.lineTo(ex, ey);
			if (i < 15) c.lineTo(ex + 1, ey + 1.3);
		}
		c.lineTo(tip, y + 7.8);
		c.closePath();
		c.fill();
		// a sheen across the steel, the maker's etch, the hanging hole
		c.fillStyle = 'rgba(255,255,255,0.45)';
		c.beginPath();
		c.moveTo(x + 9, y + 1.4);
		c.lineTo(x + 14, y + 1.9);
		c.lineTo(x + 8, y + 15.2);
		c.lineTo(x + 4, y + 15.9);
		c.fill();
		c.fillStyle = 'rgba(40,50,60,0.35)';
		c.fillRect(x + 16, y + 7, 8, 0.6);
		c.fillRect(x + 16, y + 8.2, 5, 0.6);
		c.fillStyle = '#2a2016';
		c.beginPath();
		c.arc(tip - 3, y + 5.6, 0.9, 0, Math.PI * 2);
		c.fill();
	}
	// the wooden pistol handle with its hand hole and two brass bolts
	ink(
		c,
		grad(c, y - 2, y + 20, [
			[0, '#c8783a'],
			[0.5, '#9a4a1e'],
			[1, '#5a2410']
		])
	);
	c.beginPath();
	c.moveTo(x + 2, y - 1);
	c.quadraticCurveTo(x - 12, y - 3, x - 13, y + 8);
	c.quadraticCurveTo(x - 13, y + 19, x - 3, y + 20);
	c.lineTo(x + 2, y + 18);
	c.closePath();
	c.fill();
	if (ghost) return;
	c.fillStyle = '#4e3c28';
	round(c, x - 9, y + 3, 6, 11, 3);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.35)';
	round(c, x - 9, y + 3, 6, 2, 1);
	c.fill();
	c.strokeStyle = 'rgba(255,220,180,0.35)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(x - 1, y - 1.6);
	c.quadraticCurveTo(x - 11, y - 2, x - 12, y + 8);
	c.stroke();
	c.lineWidth = 1;
	for (const by of [y + 3, y + 13]) {
		c.fillStyle = '#e0b040';
		c.beginPath();
		c.arc(x - 0.6, by, 1.1, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.7)';
		c.fillRect(x - 1.1, by - 0.8, 0.6, 0.5);
	}
}
export function screwdriver(c: Ctx, x: number, y: number, col: string, phillips: boolean, len: number) {
	// shaft + tip under the holder
	ink(c, steelV(c, x - 0.8, x + 0.8));
	c.fillRect(x - 0.8, y + 12, 1.6, len);
	c.beginPath();
	if (phillips) {
		c.moveTo(x - 0.8, y + 12 + len);
		c.lineTo(x, y + 14.5 + len);
		c.lineTo(x + 0.8, y + 12 + len);
	} else {
		c.moveTo(x - 0.8, y + 12 + len);
		c.lineTo(x - 1.3, y + 14 + len);
		c.lineTo(x + 1.3, y + 14 + len);
		c.lineTo(x + 0.8, y + 12 + len);
	}
	c.fill();
	// the handle: fluted plastic, rounded top, a metal ferrule
	ink(
		c,
		hgrad(c, x - 2.6, x + 2.6, [
			[0, shadeW(col, 0.45)],
			[0.4, col],
			[1, shadeW(col, -0.55)]
		])
	);
	round(c, x - 2.6, y, 5.2, 11, 2);
	c.fill();
	if (ghost) return;
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (const fx of [-1.3, 0, 1.3]) c.fillRect(x + fx - 0.25, y + 2.5, 0.5, 6);
	c.fillStyle = 'rgba(255,255,255,0.45)';
	c.fillRect(x - 1.9, y + 1.5, 0.7, 7);
	c.fillStyle = '#20232a';
	c.fillRect(x - 2.6, y + 8.8, 5.2, 0.8);
	c.fillStyle = steelV(c, x - 1.6, x + 1.6);
	c.fillRect(x - 1.6, y + 11, 3.2, 1.6);
}
export function pliers(c: Ctx, x: number, y: number) {
	// jaws up top, the pivot, two handles with red dipped grips spreading down
	ink(c, steelV(c, x - 2.6, x + 2.6));
	c.beginPath();
	c.moveTo(x - 0.4, y);
	c.lineTo(x + 0.4, y);
	c.lineTo(x + 2.2, y + 8);
	c.lineTo(x - 2.2, y + 8);
	c.closePath();
	c.fill();
	c.beginPath();
	c.arc(x, y + 9, 2.6, 0, Math.PI * 2);
	c.fill();
	for (const d of [-1, 1]) {
		ink(c, steelV(c, x - 3, x + 3));
		c.beginPath();
		c.moveTo(x + d * 0.6, y + 10);
		c.lineTo(x + d * 2.6, y + 15);
		c.lineTo(x + d * 1.2, y + 15);
		c.closePath();
		c.fill();
		ink(
			c,
			hgrad(c, x + d * 4.6, x, [
				[0, '#6a0e0a'],
				[0.5, '#e0362a'],
				[1, '#8a140e']
			])
		);
		c.beginPath();
		c.moveTo(x + d * 1.2, y + 14.5);
		c.lineTo(x + d * 3, y + 14.5);
		c.lineTo(x + d * 4.6, y + 27);
		c.quadraticCurveTo(x + d * 3.4, y + 28.4, x + d * 2.6, y + 27);
		c.closePath();
		c.fill();
	}
	if (ghost) return;
	c.fillStyle = '#2a2e34';
	c.beginPath();
	c.arc(x, y + 9, 1, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let i = 0; i < 4; i++) c.fillRect(x - 1, y + 1.5 + i * 1.6, 2, 0.45);
	c.fillStyle = 'rgba(255,255,255,0.4)';
	c.fillRect(x - 3.3, y + 16.5, 0.6, 8);
}
export function tapeMeasure(c: Ctx, x: number, y: number) {
	ink(
		c,
		grad(c, y, y + 10, [
			[0, '#ffe066'],
			[1, '#c8901a']
		])
	);
	round(c, x - 5, y, 10, 10, 3);
	c.fill();
	if (ghost) return;
	c.fillStyle = '#1a1c1f';
	c.beginPath();
	c.arc(x, y + 5, 3, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#3a3e44';
	c.beginPath();
	c.arc(x, y + 5, 1.4, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#e8d070';
	c.fillRect(x + 5, y + 7.6, 3, 1.6);
	c.fillStyle = '#5a5e64';
	c.fillRect(x + 7.4, y + 7, 0.8, 2.8);
	c.fillStyle = 'rgba(255,255,255,0.6)';
	c.fillRect(x - 3.8, y + 0.8, 6, 0.7);
	c.fillStyle = '#2a2e34';
	c.fillRect(x - 5, y + 3, 0.8, 4);
}
/** the closed round vault door (2026-11-30 redraw): a heavy steel ring with bolts, hinges, a dial and a spoked wheel */
function vaultDoor(c: Ctx, x: number, y: number) {
	const disc = (r: number, fill: string | CanvasGradient) => {
		c.fillStyle = fill;
		c.beginPath();
		c.arc(x, y, r, 0, Math.PI * 2);
		c.fill();
	};
	const lit = (r: number, a: number, b: number, col: string, w: number) => {
		c.strokeStyle = col;
		c.lineWidth = w;
		c.beginPath();
		c.arc(x, y, r, a, b);
		c.stroke();
		c.lineWidth = 1;
	};
	// shadow, the frame set into the wall, the hinges on the left
	disc(62, 'rgba(0,0,0,0.45)');
	disc(60, grad(c, y - 60, y + 60, [[0, '#4a4e56'], [1, '#16181b']]));
	for (const hy of [y - 30, y + 22]) {
		c.fillStyle = grad(c, hy, hy + 10, [
			[0, '#8a9098'],
			[1, '#33373d']
		]);
		round(c, x - 66, hy, 14, 10, 2);
		c.fill();
		c.fillStyle = '#1a1c1f';
		c.fillRect(x - 61, hy - 2, 4, 14);
		c.fillStyle = 'rgba(255,255,255,0.4)';
		c.fillRect(x - 65, hy + 0.6, 12, 0.7);
	}
	// the door: brushed steel lit from the top left, a stepped inner ring
	const g = c.createRadialGradient(x - 22, y - 26, 4, x, y, 58);
	g.addColorStop(0, '#a8aeb6');
	g.addColorStop(0.55, '#6a7078');
	g.addColorStop(1, '#30343a');
	disc(55, g);
	lit(54.4, Math.PI * 0.95, Math.PI * 1.7, 'rgba(255,255,255,0.45)', 1);
	lit(54.4, Math.PI * 0.05, Math.PI * 0.7, 'rgba(0,0,0,0.5)', 1.4);
	c.strokeStyle = 'rgba(255,255,255,0.05)';
	for (let r = 8; r < 54; r += 2.2) {
		c.beginPath();
		c.arc(x, y, r, 0, Math.PI * 2);
		c.stroke();
	}
	// the locking bolts round the edge
	for (let i = 0; i < 16; i++) {
		const a = (i * Math.PI) / 8;
		const bx = x + Math.cos(a) * 48.5;
		const by = y + Math.sin(a) * 48.5;
		const bg = c.createRadialGradient(bx - 0.8, by - 0.8, 0.2, bx, by, 2.6);
		bg.addColorStop(0, '#e4e8ec');
		bg.addColorStop(1, '#3a3e44');
		c.fillStyle = bg;
		c.beginPath();
		c.arc(bx, by, 2.4, 0, Math.PI * 2);
		c.fill();
	}
	// the inner plate, sunk in
	disc(40, grad(c, y - 40, y + 40, [[0, '#2e3238'], [1, '#5a6068']]));
	disc(37.5, grad(c, y - 38, y + 38, [[0, '#7a8088'], [1, '#3a3e44']]));
	lit(37.5, Math.PI * 1.0, Math.PI * 1.6, 'rgba(255,255,255,0.35)', 0.8);
	// the dial above the wheel: numbers round a black face, a red mark
	const dy = y - 28;
	c.fillStyle = grad(c, dy - 7, dy + 7, [
		[0, '#c8ced4'],
		[1, '#4a4e56']
	]);
	c.beginPath();
	c.arc(x, dy, 7, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#16181b';
	c.beginPath();
	c.arc(x, dy, 5.4, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#e8e4d8';
	for (let i = 0; i < 20; i++) {
		const a = (i * Math.PI) / 10;
		const r0 = i % 5 ? 4.2 : 3.4;
		c.fillRect(x + Math.cos(a) * r0 - 0.25, dy + Math.sin(a) * r0 - 0.25, 0.5, 0.5);
	}
	c.fillStyle = '#ff3b2f';
	c.fillRect(x - 0.4, dy - 8.4, 0.8, 1.8);
	// the wheel: a rim, six spokes ending in knobs, a big hub
	c.strokeStyle = '#1a1c1f';
	c.lineWidth = 4.2;
	c.beginPath();
	c.arc(x, y + 4, 19, 0, Math.PI * 2);
	c.stroke();
	c.strokeStyle = '#c8ced4';
	c.lineWidth = 2.6;
	c.beginPath();
	c.arc(x, y + 4, 19, 0, Math.PI * 2);
	c.stroke();
	c.lineWidth = 1;
	lit(19, Math.PI * 1.05, Math.PI * 1.6, 'rgba(255,255,255,0.8)', 0.8);
	for (let i = 0; i < 6; i++) {
		const a = (i * Math.PI) / 3 + Math.PI / 6;
		const ex = x + Math.cos(a) * 23;
		const ey = y + 4 + Math.sin(a) * 23;
		c.strokeStyle = '#1a1c1f';
		c.lineWidth = 3.4;
		c.beginPath();
		c.moveTo(x, y + 4);
		c.lineTo(ex, ey);
		c.stroke();
		c.strokeStyle = '#b8bec6';
		c.lineWidth = 2;
		c.stroke();
		c.lineWidth = 1;
		const kg = c.createRadialGradient(ex - 1, ey - 1, 0.3, ex, ey, 3.4);
		kg.addColorStop(0, '#ffffff');
		kg.addColorStop(1, '#5a6068');
		c.fillStyle = kg;
		c.beginPath();
		c.arc(ex, ey, 3.2, 0, Math.PI * 2);
		c.fill();
	}
	const hg = c.createRadialGradient(x - 2, y + 2, 0.5, x, y + 4, 8);
	hg.addColorStop(0, '#f0f2f4');
	hg.addColorStop(0.6, '#8a9098');
	hg.addColorStop(1, '#3a3e44');
	c.fillStyle = hg;
	c.beginPath();
	c.arc(x, y + 4, 7.5, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#2a2d32';
	c.beginPath();
	c.arc(x, y + 4, 2.2, 0, Math.PI * 2);
	c.fill();
	// a stamped maker's plate under the wheel
	c.fillStyle = grad(c, y + 30, y + 36, [
		[0, '#d8b860'],
		[1, '#7a5a18']
	]);
	round(c, x - 14, y + 30, 28, 6, 1);
	c.fill();
	stencil(c, 'BURGI SAFE CO.', x, y + 34.6, 3.4, '#3a2208', 'center');
}
/** a wooden crate: planks with gaps, corner battens, nail heads, a stencilled label */
function woodCrate(c: Ctx, x: number, y: number, w: number, h: number, label: string) {
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(x + 1.5, y + 1.5, w, h);
	c.fillStyle = grad(c, y, y + h, [
		[0, '#8a6a44'],
		[1, '#5a4228']
	]);
	c.fillRect(x, y, w, h);
	const planks = Math.max(2, Math.round(h / 7));
	for (let i = 1; i < planks; i++) {
		const py = y + (h * i) / planks;
		c.fillStyle = 'rgba(30,18,8,0.6)';
		c.fillRect(x, py - 0.4, w, 0.8);
		c.fillStyle = 'rgba(255,230,190,0.18)';
		c.fillRect(x, py + 0.4, w, 0.5);
	}
	// grain streaks
	c.fillStyle = 'rgba(60,36,16,0.3)';
	for (let i = 0; i < Math.round(w / 3); i++) c.fillRect(x + rnd(x + i * 3.1) * w, y + rnd(y + i * 7.7) * h, 3 + rnd(i + w) * 6, 0.4);
	// battens on the corners and a diagonal brace
	c.fillStyle = grad(c, y, y + h, [
		[0, '#a07a4c'],
		[1, '#6a4c2c']
	]);
	c.fillRect(x, y, 3, h);
	c.fillRect(x + w - 3, y, 3, h);
	c.fillRect(x, y, w, 2.2);
	c.fillRect(x, y + h - 2.2, w, 2.2);
	c.fillStyle = 'rgba(255,240,210,0.3)';
	c.fillRect(x, y, w, 0.6);
	c.fillStyle = '#2a2a2c';
	for (const nx of [x + 1.5, x + w - 1.5]) for (const ny of [y + 1.1, y + h - 1.1]) c.fillRect(nx - 0.5, ny - 0.5, 1, 1);
	if (label) {
		c.globalAlpha = 0.85;
		stencil(c, label, x + w / 2, y + h / 2 + 2.5, 7, '#1e140a', 'center');
		c.globalAlpha = 1;
	} else {
		// a FRAGILE glass mark
		c.strokeStyle = 'rgba(30,20,10,0.75)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(x + w / 2 - 2.5, y + 5);
		c.quadraticCurveTo(x + w / 2, y + 11, x + w / 2 + 2.5, y + 5);
		c.moveTo(x + w / 2, y + 9.5);
		c.lineTo(x + w / 2, y + 13);
		c.moveTo(x + w / 2 - 2, y + 13);
		c.lineTo(x + w / 2 + 2, y + 13);
		c.stroke();
		c.lineWidth = 1;
	}
}
/** the workbench (the Workshop's station): a thick oak top, a vise, drawers, a shelf with paint tins, a red toolbox */
function workbench(c: Ctx, bot: number) {
	const x0 = 1600;
	const x1 = 1724;
	const top = bot - 48;
	// shadow on the wall behind it
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.fillRect(x0 + 3, top + 4, x1 - x0, 10);
	// legs (square posts, lit on the left) and the lower stretcher + shelf
	for (const lx of [x0 + 4, x1 - 11]) {
		c.fillStyle = hgrad(c, lx, lx + 7, [
			[0, '#6a4c2c'],
			[0.4, '#4a3420'],
			[1, '#2a1c10']
		]);
		c.fillRect(lx, top + 10, 7, 38);
	}
	c.fillStyle = grad(c, bot - 17, bot - 13, [
		[0, '#6a4c2c'],
		[1, '#3a2814']
	]);
	c.fillRect(x0 + 4, bot - 17, x1 - x0 - 8, 4);
	c.fillStyle = 'rgba(255,230,190,0.25)';
	c.fillRect(x0 + 4, bot - 17, x1 - x0 - 8, 0.6);
	// paint tins on the shelf, right of the toolbox
	for (const [px, col, ph] of [
		[1680, '#3a7ad0', 9],
		[1691, '#e0a020', 7],
		[1700, '#d03a2a', 9]
	] as const) {
		c.fillStyle = hgrad(c, px, px + 8, [
			[0, '#e4e8ec'],
			[0.4, '#a8b0b8'],
			[1, '#5a626a']
		]);
		c.fillRect(px, bot - 17 - ph, 8, ph);
		c.fillStyle = col;
		c.fillRect(px, bot - 15 - ph + ph * 0.3, 8, ph * 0.5);
		c.fillStyle = 'rgba(0,0,0,0.25)';
		c.fillRect(px + 6, bot - 17 - ph, 2, ph);
		c.fillStyle = col;
		c.fillRect(px + 1, bot - 17 - ph, 4, 1);
		c.fillStyle = '#c8ced4';
		c.fillRect(px - 0.4, bot - 17.6 - ph, 8.8, 1);
	}
	// the red toolbox on the floor: lid, latches, a handle, a highlight
	const tx = 1628;
	const tw = 34;
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.ellipse(tx + tw / 2, bot, tw / 2 + 3, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = grad(c, bot - 13, bot, [
		[0, '#e8402e'],
		[0.5, '#b8261a'],
		[1, '#6a1008']
	]);
	round(c, tx, bot - 13, tw, 13, 2);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(tx, bot - 9, tw, 0.8);
	c.fillStyle = 'rgba(255,255,255,0.4)';
	c.fillRect(tx + 2, bot - 12.4, tw - 4, 0.7);
	for (const lx of [tx + 4, tx + tw - 8]) {
		c.fillStyle = steelV(c, lx, lx + 4);
		c.fillRect(lx, bot - 10, 4, 3);
	}
	c.strokeStyle = '#2a2c30';
	c.lineWidth = 1.6;
	c.beginPath();
	c.moveTo(tx + tw / 2 - 6, bot - 13);
	c.lineTo(tx + tw / 2 - 6, bot - 16);
	c.lineTo(tx + tw / 2 + 6, bot - 16);
	c.lineTo(tx + tw / 2 + 6, bot - 13);
	c.stroke();
	c.lineWidth = 1;
	// drawers under the top: panels with a lit edge, brass pulls, a label card
	for (let i = 0; i < 2; i++) {
		const dx = 1618 + i * 48;
		c.fillStyle = grad(c, top + 11, top + 25, [
			[0, '#5a4430'],
			[1, '#3a2a1a']
		]);
		round(c, dx, top + 11, 42, 14, 1.2);
		c.fill();
		c.fillStyle = 'rgba(255,230,190,0.22)';
		c.fillRect(dx + 1, top + 11.4, 40, 0.6);
		c.fillStyle = 'rgba(0,0,0,0.45)';
		c.fillRect(dx + 1, top + 24, 40, 1);
		c.fillStyle = '#e8e0c8';
		c.fillRect(dx + 5, top + 15, 9, 5);
		c.fillStyle = 'rgba(40,30,20,0.6)';
		c.fillRect(dx + 6, top + 16.6, 7, 0.5);
		c.fillRect(dx + 6, top + 18, 5, 0.5);
		c.fillStyle = grad(c, top + 16, top + 20, [
			[0, '#ffe08a'],
			[1, '#8a5a18']
		]);
		round(c, dx + 22, top + 16.5, 12, 3, 1.5);
		c.fill();
	}
	// the top: a thick oak slab with its end grain, edge highlight and a few dents
	c.fillStyle = grad(c, top, top + 10, [
		[0, '#b08a58'],
		[0.25, '#8a6a42'],
		[1, '#4a3420']
	]);
	round(c, x0, top, x1 - x0, 10, 1.5);
	c.fill();
	c.fillStyle = 'rgba(255,240,210,0.5)';
	c.fillRect(x0 + 1, top + 0.4, x1 - x0 - 2, 0.8);
	c.strokeStyle = 'rgba(60,36,16,0.45)';
	c.lineWidth = 0.5;
	for (let i = 0; i < 3; i++) {
		c.beginPath();
		c.moveTo(x0 + 2, top + 3 + i * 2.2);
		for (let x = x0 + 2; x < x1 - 2; x += 10) c.lineTo(x, top + 3 + i * 2.2 + Math.sin(x * 0.11 + i) * 0.5);
		c.stroke();
	}
	c.lineWidth = 1;
	c.fillStyle = 'rgba(30,18,8,0.5)';
	for (const kx of [1640, 1688, 1708]) {
		c.beginPath();
		c.ellipse(kx, top + 5.5, 1.6, 1, 0, 0, Math.PI * 2);
		c.fill();
	}
	// the vise on the left end: jaws, the screw and its tommy bar
	const vx = x0 - 2;
	c.fillStyle = steelH(c, top - 7, top + 1);
	round(c, vx, top - 7, 16, 7, 1);
	c.fill();
	c.fillStyle = '#2a4a8a';
	round(c, vx + 1, top - 6, 14, 4, 0.8);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(vx + 7.6, top - 7, 0.8, 7);
	c.fillStyle = steelV(c, vx - 6, vx);
	c.fillRect(vx - 5, top - 4.6, 5, 2);
	c.fillStyle = steelV(c, vx - 7, vx - 5);
	c.fillRect(vx - 6.6, top - 9, 1.6, 11);
	c.fillStyle = '#c8ced4';
	c.beginPath();
	c.arc(vx - 5.8, top - 9, 1.2, 0, Math.PI * 2);
	c.arc(vx - 5.8, top + 2, 1.2, 0, Math.PI * 2);
	c.fill();
	// a mug and a few screws on the top
	const mx = 1712;
	c.fillStyle = hgrad(c, mx, mx + 6, [
		[0, '#f0ece4'],
		[1, '#9a968e']
	]);
	round(c, mx, top - 7, 6, 7, 1.2);
	c.fill();
	c.strokeStyle = '#b8b4ac';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(mx + 6.5, top - 3.6, 1.8, -Math.PI / 2, Math.PI / 2);
	c.stroke();
	c.fillStyle = '#3a2010';
	c.fillRect(mx + 0.6, top - 6.6, 4.8, 0.8);
	c.fillStyle = '#9aa2aa';
	for (const [sx, sy] of [
		[1626, -1],
		[1629, -0.8],
		[1697, -1]
	] as const)
		c.fillRect(sx, top + sy, 2, 0.8);
}
export function cordCoil(c: Ctx, x: number, y: number) {
	// an orange extension cord wound in loops, its plug hanging below
	c.lineWidth = 1.7;
	for (let i = 0; i < 4; i++) {
		c.strokeStyle = ghost ?? (i % 2 ? '#e8701a' : '#c85a12');
		c.beginPath();
		c.ellipse(x + (i - 1.5) * 0.6, y + 8, 5.6 - i * 0.2, 7, (i - 1.5) * 0.08, 0, Math.PI * 2);
		c.stroke();
	}
	c.strokeStyle = ghost ?? '#c85a12';
	c.beginPath();
	c.moveTo(x + 4, y + 14);
	c.quadraticCurveTo(x + 6, y + 17, x + 5, y + 19);
	c.stroke();
	c.lineWidth = 1;
	ink(c, '#2a2c30');
	round(c, x + 3, y + 18.5, 4, 3.5, 0.8);
	c.fill();
	if (ghost) return;
	c.fillStyle = '#d8dce0';
	c.fillRect(x + 3.8, y + 22, 0.7, 1.6);
	c.fillRect(x + 5.6, y + 22, 0.7, 1.6);
	c.strokeStyle = 'rgba(255,230,180,0.5)';
	c.lineWidth = 0.5;
	c.beginPath();
	c.ellipse(x, y + 8, 5, 6.4, 0, Math.PI * 1.1, Math.PI * 1.5);
	c.stroke();
	c.lineWidth = 1;
}
function boxCutter(c: Ctx, x: number, y: number) {
	// the blade poking out on the left, a yellow body with a black grip and a slider
	ink(c, steelH(c, y, y + 3));
	c.beginPath();
	c.moveTo(x, y + 1.6);
	c.lineTo(x + 3, y + 0.4);
	c.lineTo(x + 3, y + 3);
	c.closePath();
	c.fill();
	ink(
		c,
		grad(c, y - 0.5, y + 4, [
			[0, '#ffe066'],
			[1, '#c8901a']
		])
	);
	round(c, x + 3, y - 0.4, 16, 4, 1.2);
	c.fill();
	if (ghost) return;
	c.fillStyle = '#1e2024';
	round(c, x + 9, y + 0.2, 9, 2.8, 1);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.18)';
	for (let i = 0; i < 4; i++) c.fillRect(x + 10 + i * 2, y + 0.5, 0.5, 2.2);
	c.fillStyle = '#5a5e64';
	c.fillRect(x + 5.4, y - 1, 2, 1.2);
	c.fillStyle = 'rgba(255,255,255,0.6)';
	c.fillRect(x + 3.6, y - 0.1, 5, 0.5);
}
/** hang a set of tools on a board: first their painted outlines (every tool has its spot), then soft drop shadows down to
 *  the right (away from the light), then the tools themselves */
export function hangTools(c: Ctx, tools: () => void) {
	c.save();
	ghost = 'rgba(232,220,190,0.2)';
	c.translate(-0.8, -0.8);
	tools();
	c.translate(2.2, 2.4);
	ghost = 'rgba(16,10,4,0.5)';
	tools();
	c.restore();
	ghost = null;
	tools();
}
function toolBoard(c: Ctx) {
	const x0 = 1498;
	const y0 = 56;
	const w = 96;
	const h = 80;
	// a soft shadow on the brick, the frame (wood, bevelled), the masonite face
	c.fillStyle = 'rgba(0,0,0,0.35)';
	round(c, x0 + 2, y0 + 3, w, h, 3);
	c.fill();
	c.fillStyle = grad(c, y0, y0 + h, [
		[0, '#8a6a44'],
		[1, '#4a3420']
	]);
	round(c, x0, y0, w, h, 3);
	c.fill();
	c.fillStyle = 'rgba(255,230,190,0.35)';
	c.fillRect(x0 + 2, y0 + 0.6, w - 4, 0.8);
	const fx = x0 + 4;
	const fy = y0 + 4;
	const fw = w - 8;
	const fh = h - 8;
	c.fillStyle = grad(c, fy, fy + fh, [
		[0, '#7a6244'],
		[1, '#5a4630']
	]);
	c.fillRect(fx, fy, fw, fh);
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.fillRect(fx, fy, fw, 1.2);
	c.fillRect(fx, fy, 1.2, fh);
	// the holes: dark, each with a lit lip under it
	for (let y = fy + 4; y < fy + fh - 2; y += 6)
		for (let x = fx + 4; x < fx + fw - 2; x += 6) {
			c.fillStyle = 'rgba(20,12,4,0.55)';
			c.fillRect(x, y, 1.5, 1.5);
			c.fillStyle = 'rgba(255,230,190,0.12)';
			c.fillRect(x, y + 1.5, 1.5, 0.5);
		}
	const tools = () => {
		comboWrench(c, 1509, 66, 44, 1);
		comboWrench(c, 1518, 70, 34, 0.8);
		clawHammer(c, 1534.5, 66);
		handSaw(c, 1560, 63);
		for (let i = 0; i < 4; i++) screwdriver(c, 1552 + i * 7.5, 89, ['#e8501a', '#3ac860', '#f0c030', '#5a78f0'][i], i % 2 === 1, 8 + (i % 3) * 2);
		pliers(c, 1585, 92);
		tapeMeasure(c, 1527, 116);
		cordCoil(c, 1553, 112);
		boxCutter(c, 1564, 125);
	};
	hangTools(c, tools);
	// the hooks they hang on, and the screwdriver holder
	for (const [hx, hy] of [
		[1509, 62],
		[1518, 66.5],
		[1534.5, 63.5],
		[1575, 65],
		[1585, 90],
		[1527, 114],
		[1553, 110.5]
	] as const)
		toolHook(c, hx, hy);
	c.fillStyle = grad(c, 100, 103, [
		[0, '#9aa2aa'],
		[1, '#3a4048']
	]);
	round(c, 1547, 100, 32, 3, 1);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.6)';
	c.fillRect(1548, 100.2, 30, 0.5);
	for (const sx of [1548.5, 1577.5]) {
		c.fillStyle = '#c8ced4';
		c.beginPath();
		c.arc(sx, 101.5, 0.7, 0, Math.PI * 2);
		c.fill();
	}
	// the brass name plate on the frame
	c.fillStyle = grad(c, y0 + h - 6, y0 + h + 2, [
		[0, '#f0c870'],
		[1, '#8a5a18']
	]);
	round(c, 1530, y0 + h - 6, 32, 8, 1.5);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.55)';
	c.fillRect(1531, y0 + h - 5.6, 30, 0.6);
	stencil(c, 'TOOLS', 1546, y0 + h, 6, '#3a2208', 'center');
}

/** painted = the workshop is its GPT picture (roomPics.ts): only what you've bought is drawn (printer, showpieces, the open vault's insides) */
export function stillWorkshopProps(c: Ctx, d: WsDeco | null, goldLook: Look, painted = false) {
	const bot = FLOORS[0];
	if (!painted) {
		toolBoard(c);
		// the workbench with the blueprint (the station)
		workbench(c, bot);
		// blueprint on the bench (it glows: live)
		c.save();
		c.translate(1662, bot - 50);
		c.transform(1, 0, -0.5, 0.3, 0, 0);
		c.fillStyle = 'rgba(8,10,10,0.45)';
		c.fillRect(-38, -38, 80, 40);
		c.fillStyle = grad(c, -40, 0, [
			[0, '#2a4a62'],
			[1, '#18303e']
		]);
		c.fillRect(-40, -40, 80, 40);
		c.restore();
		// the tool loft (a ledge) with crates: a timber shelf on steel brackets
		c.fillStyle = 'rgba(8,8,6,0.4)';
		c.fillRect(1822, 174, 110, 3);
		c.fillStyle = grad(c, 168, 174, [
			[0, '#6a5438'],
			[1, '#2e2216']
		]);
		c.fillRect(1820, 168, 110, 6);
		c.fillStyle = 'rgba(255,215,160,0.32)';
		c.fillRect(1820, 168, 110, 0.6);
		for (const px of [1826, 1920]) {
			c.fillStyle = hgrad(c, px, px + 4, [
				[0, '#5a5a50'],
				[1, '#1e1f1c']
			]);
			c.fillRect(px, 174, 4, bot - 174);
		}
		woodCrate(c, 1836, 140, 34, 28, 'PARTS');
		woodCrate(c, 1876, 150, 26, 18, '');
		// the room sign (its letters glow over the grade: ROOM_GLOW)
		signPlate(c, 1446, 30, 140, 16, 2);
	}
	// the money printer (owned: a press with a counter; not yet: an empty spot)
	const press = lv(d, 'press');
	if (press) {
		const big = press >= 3;
		const w = big ? 66 : 54;
		const x = 1508;
		const body = press >= 5 ? '#7a6430' : '#4a4c46';
		groundShadow(c, x + w / 2, bot, w * 0.7, 0.55);
		if (big) {
			// the exhaust stack
			c.fillStyle = hgrad(c, x + w - 6, x + w, [
				[0, '#6a6a5e'],
				[1, '#1e1f1c']
			]);
			c.fillRect(x + w - 6, bot - 90, 6, 20);
			c.fillStyle = '#1a1b18';
			c.fillRect(x + w - 7, bot - 91, 8, 2);
		}
		litBox(c, x, bot - 70, w, 70, 4, body);
		// panel seams, bolts
		c.fillStyle = 'rgba(8,10,10,0.35)';
		c.fillRect(x + 3, bot - 44, w - 6, 0.7);
		c.fillRect(x + 3, bot - 28, w - 6, 0.7);
		for (const bx of [x + 4, x + w - 5]) for (const by of [bot - 66, bot - 5]) {
			c.fillStyle = 'rgba(8,10,10,0.5)';
			c.fillRect(bx, by + 0.5, 1.6, 1.6);
			c.fillStyle = 'rgba(255,230,200,0.3)';
			c.fillRect(bx - 0.2, by - 0.2, 1.1, 1.1);
		}
		// the output slot and the counter's screen, sunk in
		c.fillStyle = grad(c, bot - 40, bot - 30, [
			[0, '#0c0e0e'],
			[1, '#22241f']
		]);
		c.fillRect(x + 6, bot - 40, w - 12, 10);
		c.fillStyle = '#0a0d0b';
		c.fillRect(x + 8, bot - 64, w - 16, 16);
		c.strokeStyle = 'rgba(255,215,160,0.18)';
		c.lineWidth = 0.6;
		c.strokeRect(x + 7.5, bot - 64.5, w - 15, 17);
		// the crank wheel: a chrome rim round a dark hub
		c.fillStyle = '#1c1e1c';
		c.beginPath();
		c.arc(x + w / 2, bot - 18, 9, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = chromeGrad(c, bot - 27, bot - 9);
		c.lineWidth = 1.6;
		c.stroke();
		c.lineWidth = 1;
		stencilWF(c, '$$$', x + w / 2, bot - 3.4, 7, '#a8b878');
	} else if (!painted) {
		c.strokeStyle = 'rgba(232,184,74,0.35)';
		c.setLineDash([4, 3]);
		c.strokeRect(1508.5, bot - 60.5, 54, 60);
		c.setLineDash([]);
		stencilWF(c, 'PRINTER?', 1535, bot - 26, 7, 'rgba(232,184,74,0.55)');
	}
	// showpieces in the workshop
	if (has(d, 'lx-arcade')) {
		const x = 1742;
		groundShadow(c, x + 20, bot, 30, 0.55);
		c.fillStyle = lightGrad(c, x, bot - 92, 40, 92, '#3a2c3a');
		c.beginPath();
		c.moveTo(x, bot);
		c.lineTo(x, bot - 80);
		c.lineTo(x + 8, bot - 92);
		c.lineTo(x + 40, bot - 92);
		c.lineTo(x + 40, bot);
		c.closePath();
		c.fill();
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.5;
		c.stroke();
		c.fillStyle = 'rgba(255,215,160,0.2)';
		c.fillRect(x + 0.4, bot - 80, 0.8, 80);
		// the marquee, the screen's bezel, the control deck, two buttons
		c.fillStyle = grad(c, bot - 90, bot - 84, [
			[0, '#c88a5a'],
			[1, '#7a4a3a']
		]);
		c.fillRect(x + 4, bot - 90, 34, 6);
		c.fillStyle = '#0a0b0c';
		c.fillRect(x + 6, bot - 78, 30, 24);
		c.strokeStyle = 'rgba(255,215,160,0.15)';
		c.strokeRect(x + 5.5, bot - 78.5, 31, 25);
		litBox(c, x, bot - 50, 40, 8, 1, '#2a2230', false);
		for (const [bx, col] of [
			[x + 12, '#9a3a2a'],
			[x + 24, '#b8963a']
		] as const) {
			c.fillStyle = col;
			c.beginPath();
			c.arc(bx, bot - 46, 2.5, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = 'rgba(255,240,210,0.45)';
			c.fillRect(bx - 1.2, bot - 47.6, 1.2, 0.8);
		}
		c.fillStyle = '#1a1b1c';
		c.fillRect(x + 31, bot - 52, 1.4, 4);
		c.beginPath();
		c.arc(x + 31.7, bot - 52, 1.6, 0, Math.PI * 2);
		c.fill();
	}
	if (has(d, 'lx-jukebox')) {
		const x = 1792;
		groundShadow(c, x + 20, bot, 30, 0.55);
		round(c, x, bot - 70, 40, 70, 18);
		c.fillStyle = lightGrad(c, x, bot - 70, 40, 70, '#6a3a1e');
		c.fill();
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.5;
		c.stroke();
		// a brass trim following the arch
		c.strokeStyle = 'rgba(200,160,80,0.55)';
		c.lineWidth = 1;
		c.beginPath();
		c.roundRect(x + 3, bot - 67, 34, 64, 15);
		c.stroke();
		round(c, x + 7, bot - 60, 26, 24, 10);
		c.fillStyle = '#140c08';
		c.fill();
		c.fillStyle = grad(c, bot - 31, bot - 29, [
			[0, '#d8b060'],
			[1, '#7a5a1e']
		]);
		c.fillRect(x + 6, bot - 30, 28, 2);
		for (let i = 0; i < 4; i++) {
			c.fillStyle = hgrad(c, x + 9 + i * 6, x + 12 + i * 6, [
				[0, '#d8b060'],
				[1, '#6a4a1a']
			]);
			c.fillRect(x + 9 + i * 6, bot - 24, 3, 18);
		}
	}
	if (has(d, 'mhb-truck')) {
		const x = 1940;
		groundShadow(c, x + 46, bot, 60, 0.55);
		// the posts
		for (const px of [x, x + 89]) {
			c.fillStyle = hgrad(c, px, px + 3, [
				[0, '#6a6a5e'],
				[1, '#1e1f1c']
			]);
			c.fillRect(px, bot - 100, 3, 50);
		}
		litBox(c, x, bot - 46, 92, 46, 2, '#7a2a20');
		c.fillStyle = grad(c, bot - 46, bot - 41, [
			[0, '#c8a04a'],
			[1, '#7a5a1e']
		]);
		c.fillRect(x, bot - 46, 92, 5);
		c.fillStyle = grad(c, bot - 50, bot - 45, [
			[0, '#e0d6c0'],
			[1, '#8a8270']
		]);
		c.fillRect(x - 4, bot - 50, 100, 5);
		c.fillStyle = 'rgba(255,240,210,0.5)';
		c.fillRect(x - 4, bot - 50, 100, 0.6);
		// the awning: faded canvas stripes, each scallop lit on top, a teal shadow under
		for (let i = 0; i < 6; i++) {
			const sx = x - 4 + i * 16.6;
			c.fillStyle = grad(c, bot - 100, bot - 84, [
				[0, i % 2 ? '#e0d6c0' : '#9a3424'],
				[1, i % 2 ? '#8a8270' : '#5a1e16']
			]);
			c.beginPath();
			c.moveTo(sx, bot - 100);
			c.lineTo(sx + 16.6, bot - 100);
			c.lineTo(sx + 16.6, bot - 90);
			c.quadraticCurveTo(sx + 8.3, bot - 84, sx, bot - 90);
			c.closePath();
			c.fill();
		}
		c.fillStyle = 'rgba(255,240,210,0.35)';
		c.fillRect(x - 4, bot - 100, 100, 0.7);
		c.fillStyle = 'rgba(10,20,22,0.35)';
		c.fillRect(x - 4, bot - 84, 100, 3);
		burgerIcon(c, x + 20, bot - 60, 0.9);
		stencilWF(c, 'BURGI', x + 58, bot - 24, 11, '#e8c070');
		stencilWF(c, 'BAR', x + 58, bot - 12, 8, '#e0d6c0');
	}
	// the vault door in its wall
	const open = lv(d, 'vault') > 0;
	const doorTop = bot - 124;
	if (!painted) {
		c.fillStyle = hgrad(c, VAULT_X - 12, VAULT_X + 12, [
			[0, '#4a4a42'],
			[0.35, '#34363a'],
			[1, '#141618']
		]);
		c.fillRect(VAULT_X - 12, CEILS[0], 24, doorTop - CEILS[0]);
		litBox(c, VAULT_X - 14, doorTop - 6, 28, 6, 1, '#45463e', false);
		if (open) {
			c.fillStyle = 'rgba(0,0,0,0.35)';
			c.fillRect(VAULT_X - 12, doorTop, 24, bot - doorTop);
			// the round door swung open against the vault wall: its thick steel edge, lit on the left
			c.fillStyle = hgrad(c, VAULT_X + 13, VAULT_X + 31, [
				[0, '#a8aeb0'],
				[0.4, '#6a7070'],
				[1, '#22262a']
			]);
			c.beginPath();
			c.ellipse(VAULT_X + 22, bot - 60, 9, 58, 0, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = CHROME_EDGE;
			c.lineWidth = 0.6;
			c.stroke();
			c.fillStyle = 'rgba(255,255,255,0.55)';
			c.fillRect(VAULT_X + 15, bot - 100, 0.8, 70);
			for (let i = 0; i < 7; i++) {
				c.fillStyle = 'rgba(8,10,10,0.5)';
				c.fillRect(VAULT_X + 27, bot - 102 + i * 14, 3, 4);
			}
			stencilWF(c, 'VAULT', VAULT_X, doorTop - 12, 8, WF.gold);
		} else {
			vaultDoor(c, VAULT_X, bot - 60);
			signPlate(c, VAULT_X - 34, doorTop - 26, 68, 14, 2, false);
		}
	}
	// inside the vault
	if (open) {
		// trophy cabinet: a dark wood case with a glass front, shelves, the cups lit from the upper left
		const tx = 2060;
		c.fillStyle = 'rgba(6,8,8,0.45)';
		c.fillRect(tx + 2, 53, 96, 112);
		litBox(c, tx, 50, 96, 112, 2, '#3a2a1c');
		c.fillStyle = grad(c, 54, 158, [
			[0, '#1a1612'],
			[1, '#0e0c0a']
		]);
		c.fillRect(tx + 4, 54, 88, 104);
		for (let s = 0; s < 3; s++) {
			c.fillStyle = grad(c, 86 + s * 34, 89 + s * 34, [
				[0, '#6a5034'],
				[1, '#2e2216']
			]);
			c.fillRect(tx + 4, 86 + s * 34, 88, 3);
		}
		const tr = d?.trophies;
		if (tr) {
			// one cup per cleared level (up to 15), one medal per secret, the sim's best wave on a plate
			const cups = Math.min(15, tr.cleared);
			for (let i = 0; i < cups; i++) {
				const cx = tx + 12 + (i % 5) * 17;
				const cy = 84 + Math.floor(i / 5) * 34;
				const col = i === tr.total - 1 ? '#c8d0d8' : '#c89a38';
				c.fillStyle = lightGrad(c, cx - 5, cy - 16, 10, 16, col);
				c.beginPath();
				c.moveTo(cx - 5, cy - 16);
				c.lineTo(cx + 5, cy - 16);
				c.quadraticCurveTo(cx + 4.4, cy - 9, cx + 1, cy - 8);
				c.lineTo(cx - 1, cy - 8);
				c.quadraticCurveTo(cx - 4.4, cy - 9, cx - 5, cy - 16);
				c.fill();
				c.fillRect(cx - 1, cy - 8, 2, 5);
				c.fillRect(cx - 4, cy - 3, 8, 3);
				c.fillStyle = 'rgba(255,245,220,0.55)';
				c.fillRect(cx - 3.6, cy - 15, 0.8, 4);
				// the handles
				c.strokeStyle = col;
				c.lineWidth = 0.8;
				c.beginPath();
				c.arc(cx - 5, cy - 13, 1.6, Math.PI * 0.5, Math.PI * 1.5);
				c.moveTo(cx + 5, cy - 14.6);
				c.arc(cx + 5, cy - 13, 1.6, -Math.PI * 0.5, Math.PI * 0.5);
				c.stroke();
				c.lineWidth = 1;
			}
			for (let i = 0; i < Math.min(5, tr.secrets); i++) {
				const cx = tx + 12 + i * 17;
				c.fillStyle = '#7a2a22';
				c.fillRect(cx - 1, 128, 2, 6);
				c.fillStyle = chromeGrad(c, 133, 141);
				c.beginPath();
				c.arc(cx, 137, 4, 0, Math.PI * 2);
				c.fill();
				c.strokeStyle = CHROME_EDGE;
				c.lineWidth = 0.5;
				c.stroke();
			}
			if (tr.sim > 0) {
				litBox(c, tx + 18, 146, 60, 10, 1, '#a8822e');
				stencilWF(c, `SIM WAVE ${tr.sim}`, tx + 48, 153.6, 7, '#2a1e08');
			}
		}
		// the glass front: a cool reflection band
		c.fillStyle = 'rgba(200,220,215,0.05)';
		c.beginPath();
		c.moveTo(tx + 14, 54);
		c.lineTo(tx + 30, 54);
		c.lineTo(tx + 10, 158);
		c.lineTo(tx + 4, 158);
		c.lineTo(tx + 4, 80);
		c.closePath();
		c.fill();
		stencilWF(c, 'TROPHIES', tx + 48, 47, 8, WF.gold);
		if (has(d, 'mhb-throne')) {
			const x = 2100;
			groundShadow(c, x, bot, 34, 0.55);
			// solid gold: bright on the upper left, a dark gold band, the warm floor reflected low (like chrome, but gold)
			const gold = (y0: number, y1: number) => {
				const g = c.createLinearGradient(x - 22, y0, x + 22, y1);
				g.addColorStop(0, '#f6e0a0');
				g.addColorStop(0.3, '#d8a840');
				g.addColorStop(0.6, '#8a6418');
				g.addColorStop(1, '#c08a3a');
				return g;
			};
			round(c, x - 22, bot - 86, 44, 52, 3);
			c.fillStyle = gold(bot - 86, bot - 34);
			c.fill();
			c.strokeStyle = 'rgba(40,24,6,0.6)';
			c.lineWidth = 0.6;
			c.stroke();
			// a carved panel in the back
			c.strokeStyle = 'rgba(60,36,8,0.45)';
			round(c, x - 16, bot - 76, 32, 36, 2);
			c.stroke();
			for (let i = 0; i < 3; i++) burgerIcon(c, x - 13 + i * 13, bot - 86, 0.6);
			round(c, x - 22, bot - 34, 44, 34, 2);
			c.fillStyle = gold(bot - 34, bot);
			c.fill();
			c.stroke();
			c.fillStyle = 'rgba(255,248,220,0.7)';
			c.fillRect(x - 20, bot - 33.4, 16, 0.7);
			// the oxblood cushion
			round(c, x - 18, bot - 40, 36, 8, 3);
			c.fillStyle = lightGrad(c, x - 18, bot - 40, 36, 8, '#7a2a22');
			c.fill();
			c.fillStyle = 'rgba(255,240,200,0.5)';
			c.fillRect(x - 20, bot - 82, 40, 0.8);
		}
		if (has(d, 'lx-statue')) {
			const x = 2185;
			// the stone pedestal, lit from the upper left, the name cut into it in gold
			groundShadow(c, x, bot, 40, 0.6);
			litBox(c, x - 26, bot - 40, 52, 40, 1, '#5a544a');
			litBox(c, x - 30, bot - 44, 60, 5, 1, '#7a7264');
			c.fillStyle = 'rgba(8,10,10,0.3)';
			c.fillRect(x - 22, bot - 28, 44, 14);
			stencilWF(c, 'ABSCAR', x, bot - 18, 8, WF.gold);
			goldFigure(c, goldLook, x, bot - 44, 1.15);
		}
	}
}

/** a figure in solid gold (the statue): painted on its own little canvas, then gilded there, so only the figure turns gold */
function goldFigure(c: Ctx, look: Look, x: number, feet: number, s: number) {
	const k = 3;
	const w = 90;
	const h = 130;
	const cv = document.createElement('canvas');
	cv.width = w * k;
	cv.height = h * k;
	const g = cv.getContext('2d');
	if (!g) return;
	g.scale(k, k);
	paintFigure(g, look, w / 2, h - 4, s, { facing: 1, aim: 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: 0 }, 3, null);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.globalCompositeOperation = 'source-atop';
	g.globalAlpha = 0.62;
	g.fillStyle = grad(g, 0, h * k, [
		[0, '#fff0a0'],
		[0.45, '#e0b030'],
		[1, '#8a5a08']
	]);
	g.fillRect(0, 0, w * k, h * k);
	c.drawImage(cv, x - w / 2, feet - h + 4, w, h);
}

/** the gold pile in the vault: as big as your wallet (drawn every frame: it follows the ledge you stand on) */
function goldPile(c: Ctx, pile: number, t: number) {
	if (pile <= 0.02) return;
	const bot = FLOORS[0];
	const h = 12 + pile * 78;
	const half = 50 + pile * 30;
	// the heap: lit on its upper left flank, falling into a warm-brown shadow on the right
	const g = c.createLinearGradient(PILE_X - half, bot - h, PILE_X + half * 0.8, bot);
	g.addColorStop(0, '#f0d27a');
	g.addColorStop(0.35, '#c8962e');
	g.addColorStop(0.75, '#8a6418');
	g.addColorStop(1, '#4a3a1a');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(PILE_X - half, bot);
	c.quadraticCurveTo(PILE_X - half * 0.85, bot - h, PILE_X - 40, bot - h);
	c.lineTo(PILE_X + 40, bot - h);
	c.quadraticCurveTo(PILE_X + half * 0.85, bot - h, PILE_X + half, bot);
	c.closePath();
	c.fill();
	// the hot yellow edge along its top (the Abscar detail) and a dark foot
	c.strokeStyle = 'rgba(255,214,120,0.6)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(PILE_X - half * 0.8, bot - h * 0.7);
	c.quadraticCurveTo(PILE_X - half * 0.6, bot - h, PILE_X - 40, bot - h);
	c.lineTo(PILE_X + 30, bot - h);
	c.stroke();
	c.lineWidth = 1;
	// coins and bars on it
	const n = Math.round(14 + pile * 40);
	for (let i = 0; i < n; i++) {
		const u = rnd(i * 3 + 1) * 2 - 1;
		const v = rnd(i * 5 + 2);
		const edge = 1 - Math.abs(u) ** 2;
		const x = PILE_X + u * half * 0.9;
		const y = bot - v * h * edge;
		const shade = u > 0.3 ? 0.75 : 1;
		if (i % 7 === 0) {
			c.fillStyle = shade < 1 ? '#a8822e' : '#d8a840';
			c.fillRect(x - 6, y - 3, 12, 5);
			c.fillStyle = shade < 1 ? '#c89a40' : '#f6dc90';
			c.fillRect(x - 5, y - 3, 10, 1);
			c.fillStyle = 'rgba(40,24,8,0.4)';
			c.fillRect(x - 6, y + 1.4, 12, 0.6);
		} else {
			c.fillStyle = shade < 1 ? (i % 2 ? '#b08a30' : '#9a7428') : i % 2 ? '#e8bc4a' : '#d4a238';
			c.beginPath();
			c.ellipse(x, y, 3.5, 1.6, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = 'rgba(255,240,190,0.5)';
			c.fillRect(x - 2.4, y - 1, 2.2, 0.5);
		}
	}
	// glints
	for (let i = 0; i < 5; i++) {
		const k = (t * 0.7 + i * 0.37) % 1;
		const a = Math.sin(k * Math.PI);
		const x = PILE_X + (rnd(i + Math.floor(t * 0.7 + i * 0.37) * 9) * 2 - 1) * half * 0.6;
		const y = bot - h * (0.3 + rnd(i * 11) * 0.65);
		c.fillStyle = `rgba(255,246,214,${(a * 0.9).toFixed(2)})`;
		c.fillRect(x - 0.4, y - 3.5, 0.8, 7);
		c.fillRect(x - 3.5, y - 0.4, 7, 0.8);
	}
}

/** painted = the workshop is its GPT picture (roomPics.ts): the blueprint is painted, only its glow is drawn */
export function liveWorkshop(c: Ctx, t: number, d: WsDeco | null, near: boolean, painted = false) {
	const bot = FLOORS[0];
	// the blueprint glows a soft cool blue; brighter when you stand there
	c.save();
	c.globalCompositeOperation = 'lighter';
	if (painted) glow(c, 1641, bot - 92, near ? 56 : 36, '#4a8aaa', (near ? 0.22 : 0.1) + 0.04 * Math.sin(t * 2));
	else glow(c, 1662, bot - 58, near ? 60 : 40, '#4a8aaa', near ? 0.26 : 0.13);
	c.restore();
	if (!painted) {
	c.save();
	c.translate(1662, bot - 50);
	c.transform(1, 0, -0.5, 0.3, 0, 0);
	c.strokeStyle = `rgba(190,220,230,${(0.5 + 0.22 * Math.sin(t * 2)).toFixed(3)})`;
	c.strokeRect(-36, -36, 72, 32);
	c.beginPath();
	c.moveTo(-30, -20);
	c.lineTo(10, -20);
	c.lineTo(10, -30);
	c.moveTo(-10, -36);
	c.lineTo(-10, -4);
	c.stroke();
	c.restore();
	}
	// the printer: a sheet of cash rolls out, the counter shows what it holds
	const press = lv(d, 'press');
	if (press) {
		const w = press >= 3 ? 66 : 54;
		const x = 1508;
		const k = (t * 0.8) % 1;
		c.fillStyle = '#8aa070';
		c.fillRect(x + 10, bot - 40 + k * 12, w - 20, 4);
		c.fillStyle = '#4a5a34';
		c.fillRect(x + w / 2 - 3, bot - 39 + k * 12, 6, 2);
		c.font = `700 10px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = '#a8e09a';
		c.fillText(`$${(d?.press ?? 0).toLocaleString('en-US')}`, x + w / 2, bot - 52);
		c.textAlign = 'left';
		const sa = t * 3;
		c.strokeStyle = '#a9b2bc';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(x + w / 2, bot - 18);
		c.lineTo(x + w / 2 + Math.cos(sa) * 7, bot - 18 + Math.sin(sa) * 7);
		c.stroke();
		c.lineWidth = 1;
		if ((d?.press ?? 0) > 0) glow(c, x + w / 2, bot - 55, 20, '#8ad07a', 0.12 + 0.08 * Math.sin(t * 4));
	}
	// the neon sign over the bench
	if (d?.neon) neonSign(c, 1662, 60, t, d.neon);
	if (has(d, 'lx-arcade')) {
		const x = 1742;
		const ph = Math.floor(t * 3) % 4;
		c.fillStyle = ['#12202a', '#1e1622', '#14221a', '#241c12'][ph];
		c.fillRect(x + 6, bot - 78, 30, 24);
		c.fillStyle = '#e8b84a';
		c.fillRect(x + 8 + ((t * 20) % 24), bot - 64, 4, 4);
		c.fillStyle = '#d07a6a';
		c.fillRect(x + 26 - ((t * 14) % 18), bot - 72, 3, 3);
		c.fillStyle = 'rgba(200,220,210,0.05)';
		for (let y = bot - 78; y < bot - 54; y += 2) c.fillRect(x + 6, y, 30, 0.6);
		glow(c, x + 21, bot - 66, 22, '#c87a6a', 0.1);
	}
	if (has(d, 'lx-jukebox')) {
		const x = 1812;
		const hue = (t * 60) % 360;
		c.fillStyle = `hsla(${hue},45%,55%,0.5)`;
		round(c, x - 13, bot - 60, 26, 24, 10);
		c.fill();
		for (let i = 0; i < 3; i++) {
			const k = (t * 0.5 + i / 3) % 1;
			c.fillStyle = `hsla(${(hue + i * 90) % 360},40%,72%,${(1 - k).toFixed(2)})`;
			c.font = '12px sans-serif';
			c.fillText('♪', x + 10 + k * 18 + Math.sin(t * 3 + i) * 4, bot - 74 - k * 40);
		}
	}
	if (has(d, 'mhb-truck')) {
		// steam off the griddle: soft, never sharp
		for (let i = 0; i < 3; i++) {
			const k = (t * 0.4 + i / 3) % 1;
			smokeBall(c, 1960 + i * 8 + Math.sin(t + i) * 3, bot - 64 - k * 30, 4 + k * 7, 0.22 * (1 - k), [190, 186, 176]);
		}
	}
	if (has(d, 'lx-chandelier')) chandelier(c, 1880, t);
	if (lv(d, 'vault')) {
		goldPile(c, d?.pile ?? 0, t);
		if (has(d, 'lx-statue')) {
			c.save();
			c.globalCompositeOperation = 'lighter';
			glow(c, 2185, bot - 90, 60, '#e8b84a', 0.12 + 0.04 * Math.sin(t * 1.5));
			c.restore();
		}
	}
}

function neonSign(c: Ctx, x: number, y: number, t: number, id: string) {
	const flick = Math.sin(t * 17) > 0.96 ? 0.4 : 1;
	// the tube colours, a little muted so they sit in the dim workshop (the rainbow keeps cycling, softer)
	const col = id === 'ne-pink' ? '#f08aa8' : id === 'ne-gold' ? '#f2c860' : id === 'ne-green' ? '#8ad89a' : id === 'mhb-neon' ? '#ffb45a' : `hsl(${(t * 90) % 360},70%,64%)`;
	c.save();
	c.globalAlpha = flick;
	if (id === 'mhb-neon') {
		c.shadowColor = '#ff8a1a';
		c.shadowBlur = 10;
		c.strokeStyle = '#ffb45a';
		c.lineWidth = 2.5;
		c.beginPath();
		c.ellipse(x, y - 4, 26, 12, 0, Math.PI, 0);
		c.stroke();
		c.strokeStyle = '#9ad08a';
		c.beginPath();
		c.moveTo(x - 26, y + 1);
		c.lineTo(x + 26, y + 1);
		c.stroke();
		c.strokeStyle = '#ff7a4a';
		c.beginPath();
		c.moveTo(x - 24, y + 6);
		c.lineTo(x + 24, y + 6);
		c.stroke();
		c.strokeStyle = '#ffb45a';
		c.beginPath();
		c.moveTo(x - 24, y + 11);
		c.quadraticCurveTo(x, y + 16, x + 24, y + 11);
		c.stroke();
	} else {
		c.font = `800 20px ${WF_FONT}`;
		c.textAlign = 'center';
		c.shadowColor = col;
		c.shadowBlur = 9;
		c.strokeStyle = col;
		c.lineWidth = 1.4;
		c.globalAlpha = flick * 0.85;
		c.strokeText('ABSCAR HQ', x, y + 8);
		c.fillStyle = 'rgba(255,240,215,0.7)';
		c.fillText('ABSCAR HQ', x, y + 8);
		c.textAlign = 'left';
	}
	c.restore();
}

function chandelier(c: Ctx, x: number, t: number) {
	const top = CEILS[0];
	c.strokeStyle = '#5a4a24';
	c.beginPath();
	c.moveTo(x, top);
	c.lineTo(x, top + 22);
	c.stroke();
	// the brass ring: lit on its upper left, a hot rim of reflected candle light
	c.fillStyle = memoGradW(c, 'chand-ring', () => {
		const g = c.createLinearGradient(x - 34, top + 23, x + 34, top + 37);
		g.addColorStop(0, '#f0d080');
		g.addColorStop(0.45, '#b08a30');
		g.addColorStop(1, '#4a3a1a');
		return g;
	});
	c.beginPath();
	c.ellipse(x, top + 30, 34, 7, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(255,230,160,0.7)';
	c.fillRect(x - 32, top + 28.6, 40, 1);
	for (let i = 0; i < 7; i++) {
		const dx = -30 + i * 10;
		c.fillStyle = i < 3 ? 'rgba(236,230,214,0.85)' : 'rgba(170,190,190,0.8)';
		c.beginPath();
		c.moveTo(x + dx, top + 34);
		c.lineTo(x + dx + 3, top + 44);
		c.lineTo(x + dx, top + 50);
		c.lineTo(x + dx - 3, top + 44);
		c.fill();
		const a = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
		c.fillStyle = `rgba(255,246,220,${a.toFixed(2)})`;
		c.fillRect(x + dx - 0.5, top + 42, 1, 3);
	}
	for (const dx of [-24, 0, 24]) {
		c.fillStyle = '#e8dcc0';
		c.fillRect(x + dx - 1.5, top + 18, 3, 6);
		flameTip(c, x + dx, top + 18, t + dx);
		glow(c, x + dx, top + 16, 14, '#ffb45a', 0.3);
	}
}
/** a tiny candle flame */
function flameTip(c: Ctx, x: number, y: number, t: number) {
	const h = 3.6 + Math.sin(t * 9) * 0.5;
	c.fillStyle = '#ff8a1a';
	c.beginPath();
	c.moveTo(x - 1.2, y);
	c.quadraticCurveTo(x - 1, y - h * 0.6, x, y - h);
	c.quadraticCurveTo(x + 1, y - h * 0.6, x + 1.2, y);
	c.fill();
	c.fillStyle = '#ffd85a';
	c.beginPath();
	c.ellipse(x, y - 0.8, 0.6, 1.2, 0, 0, Math.PI * 2);
	c.fill();
}
const WGRADS = new WeakMap<Ctx, Map<string, CanvasGradient>>();
function memoGradW(c: Ctx, key: string, make: () => CanvasGradient) {
	let m = WGRADS.get(c);
	if (!m) WGRADS.set(c, (m = new Map()));
	let g = m.get(key);
	if (!g) m.set(key, (g = make()));
	return g;
}

// ---------------------------------------------------------------------------------------------------------------------
// the upgrades + showpieces in the other rooms

/**
 * Where each of the five special rooms gets its warm light (roomFilm.ts's grade, the last thing in the room's still
 * picture): the workshop's slit window, the gym's and barbershop's caged lamps, the low sun in the showroom windows and
 * the garage's fire barrel (the car hall shares one falloff so there's no seam between the two halves).
 */
const HALL: [number, number] = [3360, 4320];
const HALL_LIGHTS = [
	{ x: 3480, y: 402, a: 1 },
	{ x: 3892, y: 462, a: 0.9, r: 260 }
];
const GRADES: Partial<Record<Room['id'], Grade>> = {
	workshop: { lights: [{ x: WS_WIN.x + WS_WIN.w / 2, y: WS_WIN.y + WS_WIN.h, a: 0.9 }, { x: 2230, y: 120, a: 0.35, r: 260 }], mute: 0.3, cool: 0.7 },
	gym: { lights: [{ x: 2473, y: 316, a: 0.9 }], mute: 0.34 },
	barber: { lights: [{ x: 2902, y: 318, a: 0.9 }], mute: 0.3 },
	dealer: { lights: HALL_LIGHTS, span: HALL, mute: 0.3, cool: 0.8 },
	garage: { lights: HALL_LIGHTS, span: HALL, mute: 0.3, cool: 0.8 },
	club: { lights: [{ x: 4342, y: 318, a: 0.9 }, { x: 4460, y: 440, a: 0.5, r: 160 }], mute: 0.3, cool: 0.8 }
};

export function stillRoomExtras(c: Ctx, r: Room, d: WsDeco | null, painted = false) {
	extras(c, r, d);
	const g = GRADES[r.id];
	if (!g || painted) return;
	roomGrade(c, r.x0, r.x1, CEILS[r.floor], FLOORS[r.floor], g);
	ROOM_GLOW[r.id]?.(c, d);
}
function extras(c: Ctx, r: Room, d: WsDeco | null) {
	if (!d) return;
	const bot = FLOORS[r.floor];
	switch (r.id) {
		case 'war': {
			const n = lv(d, 'up-war');
			if (n) {
				// the bounty board under the clock: cork (or a dim green screen once upgraded) with pinned notes
				const x = 884;
				const lit2 = n >= 2;
				c.fillStyle = 'rgba(6,8,8,0.45)';
				c.fillRect(x + 2, 76, 70, 56);
				litBox(c, x, 74, 70, 56, 1.5, lit2 ? '#0e1a14' : '#6a4e30');
				stencilWF(c, 'BOUNTY', x + 35, 84, 8, lit2 ? '#9ad89a' : '#e8d4a8');
				for (let i = 0; i < 2 + n; i++) {
					const px = x + 6 + (i % 3) * 21;
					const py = 90 + Math.floor(i / 3) * 18;
					c.fillStyle = lit2 ? 'rgba(140,210,140,0.22)' : '#d8cca8';
					c.fillRect(px, py, 17, 14);
					c.fillStyle = lit2 ? '#9ad89a' : '#8a3a26';
					c.fillRect(px + 7, py + 1, 3, 3);
					c.fillStyle = 'rgba(0,0,0,0.35)';
					c.fillRect(px + 3, py + 8, 11, 1);
					c.fillRect(px + 3, py + 10.4, 8, 0.8);
				}
			}
			if (has(d, 'lx-aquarium')) {
				const x = 860;
				litBox(c, x - 3, 150, 96, bot - 150, 1, '#2a2c2a', false);
				c.fillStyle = grad(c, 156, bot - 18, [
					[0, '#2a5a6a'],
					[1, '#0a2028']
				]);
				c.fillRect(x, 156, 90, bot - 174);
				c.fillStyle = grad(c, bot - 26, bot - 18, [
					[0, '#a89a6a'],
					[1, '#5a5038']
				]);
				c.fillRect(x, bot - 26, 90, 8);
				for (let i = 0; i < 4; i++) {
					c.fillStyle = '#3e6a3a';
					c.fillRect(x + 10 + i * 22, bot - 46 + (i % 2) * 8, 3, 20 - (i % 2) * 8);
				}
				// the glass: a light band on the left
				c.fillStyle = 'rgba(220,240,240,0.08)';
				c.fillRect(x + 4, 158, 4, bot - 180);
				litBox(c, x - 3, bot - 18, 96, 18, 1, '#34363a');
			}
			break;
		}
		case 'armory': {
			if (has(d, 'lx-poster')) {
				// two squad posters on the Armory's bare wall (they hung in the Locker room until it went, 2026-12-02):
				// printed card, a little faded, lit from the upper left
				c.save();
				c.translate(0, 268);
				for (const [x, col, txt] of [
					[296, '#34465a', 'SQUAD'],
					[346, '#5a2e34', 'NO.1']
				] as const) {
					c.fillStyle = 'rgba(6,8,8,0.45)';
					c.fillRect(x + 2, 64, 40, 50);
					litBox(c, x, 62, 40, 50, 1, '#2a2218');
					c.fillStyle = grad(c, 64, 110, [
						[0, col],
						[1, '#100e0c']
					]);
					c.fillRect(x + 3, 65, 34, 44);
					c.fillStyle = lightGrad(c, x + 12, 72, 16, 28, '#c8bea8');
					c.beginPath();
					c.arc(x + 20, 80, 7, 0, Math.PI * 2);
					c.fill();
					c.fillRect(x + 12, 88, 16, 12);
					stencilWF(c, txt, x + 20, 107, 7, '#e8c88a');
				}
				c.restore();
			}
			const n = lv(d, 'up-armory');
			if (n) {
				// a knife wall over the ammo crates
				const x = 300;
				const glass = n >= 2;
				c.fillStyle = 'rgba(6,8,8,0.45)';
				c.fillRect(x + 2, 332, 106, 80);
				litBox(c, x, 330, 106, 80, 1.5, n >= 3 ? '#16161a' : glass ? '#1a2226' : '#4e3e2a');
				const k = 3 + n * 3;
				for (let i = 0; i < k; i++) {
					const kx = x + 10 + (i % 6) * 16;
					const ky = 340 + Math.floor(i / 6) * 22;
					c.fillStyle = chromeGrad(c, ky, ky + 12);
					c.beginPath();
					c.moveTo(kx, ky);
					c.lineTo(kx + 3, ky);
					c.lineTo(kx + 1.5, ky + 12);
					c.fill();
					c.fillStyle = '#3a2a1a';
					c.fillRect(kx, ky - 6, 3, 6);
				}
				if (glass) {
					c.fillStyle = 'rgba(180,210,210,0.07)';
					c.fillRect(x + 2, 332, 102, 76);
				}
				if (n >= 3) {
					c.strokeStyle = 'rgba(255,90,50,0.55)';
					c.lineWidth = 0.8;
					c.strokeRect(x + 1, 331, 104, 78);
				}
				stencilWF(c, 'KNIVES', x + 53, 406, 7, n >= 3 ? '#ff8a6a' : '#e8b070');
			}
			break;
		}
		case 'lab': {
			const n = lv(d, 'up-lab');
			for (let i = 0; i < n; i++) {
				// server racks with cash counters
				const x = 500 + i * 30;
				groundShadow(c, x + 13, bot, 18, 0.5);
				litBox(c, x, 392, 26, bot - 392, 1.5, '#1a2224');
				for (let y = 398; y < bot - 6; y += 8) {
					c.fillStyle = '#0e1416';
					c.fillRect(x + 3, y, 20, 5);
					c.fillStyle = 'rgba(255,215,160,0.06)';
					c.fillRect(x + 3, y, 20, 0.6);
				}
			}
			if (has(d, 'mhb-fountain')) {
				const x = 620;
				groundShadow(c, x + 18, bot, 26, 0.5);
				litBox(c, x, bot - 60, 36, 60, 2, '#7a2a20');
				c.fillStyle = grad(c, bot - 56, bot - 42, [
					[0, '#e0d6c0'],
					[1, '#9a927e']
				]);
				c.fillRect(x + 3, bot - 56, 30, 14);
				stencilWF(c, 'SODA', x + 18, bot - 46, 8, '#7a2a20');
				for (let i = 0; i < 3; i++) {
					c.fillStyle = chromeGrad(c, bot - 38, bot - 32);
					c.fillRect(x + 7 + i * 9, bot - 38, 4, 6);
				}
				c.fillStyle = '#140c0a';
				c.fillRect(x + 3, bot - 24, 30, 12);
			}
			break;
		}
		case 'sim': {
			const n = lv(d, 'up-sim');
			for (let i = 0; i < n; i++) {
				const x = i === 0 ? 1462 : i === 1 ? 2300 : 1820;
				const y = i === 2 ? 330 : 322;
				litBox(c, x - 2, y - 2, 74, 50, 2, '#2a2e2e', false);
				c.fillStyle = '#06100f';
				c.fillRect(x, y, 70, 46);
				c.strokeStyle = 'rgba(90,190,190,0.6)';
				c.strokeRect(x + 0.5, y + 0.5, 69, 45);
				c.fillStyle = 'rgba(90,200,200,0.28)';
				for (let k = 0; k < 4; k++) c.fillRect(x + 6, y + 8 + k * 9, 30 + rnd(i * 9 + k) * 30, 3);
			}
			break;
		}
		case 'heli': {
			// the comms upgrade: a dish on a bracket by the helipad door, bigger every level
			const n = lv(d, 'up-comms');
			if (n) {
				const x = 984;
				const y = 96;
				const s = 0.6 + n * 0.25;
				c.fillStyle = '#3a3c38';
				c.fillRect(960, y + 4, x - 960, 4);
				c.fillRect(x - 2, y - 10 * s, 4, 12 * s + 4);
				c.fillStyle = 'rgba(255,215,160,0.25)';
				c.fillRect(960, y + 4, x - 960, 0.6);
				c.fillStyle = lightGrad(c, x - 16 * s, y - 30 * s, 40 * s, 30 * s, '#b8b8ae');
				c.beginPath();
				c.ellipse(x + 4, y - 14 * s, 20 * s, 9 * s, -0.6, 0, Math.PI);
				c.fill();
				c.strokeStyle = 'rgba(10,14,14,0.5)';
				c.lineWidth = 0.5;
				c.stroke();
				c.strokeStyle = '#5a5a52';
				c.lineWidth = 1;
				c.beginPath();
				c.moveTo(x + 4, y - 14 * s);
				c.lineTo(x + 16 * s, y - 30 * s);
				c.stroke();
			}
			if (has(d, 'mhb-sign')) {
				c.fillStyle = '#3a3c38';
				c.fillRect(1398, 66, 42, 4);
				c.fillRect(1398, 66, 3, 12);
			}
			break;
		}
	}
}

export function liveRoomExtras(c: Ctx, r: Room, t: number, d: WsDeco | null) {
	if (!d) return;
	const bot = FLOORS[r.floor];
	switch (r.id) {
		case 'war': {
			if (has(d, 'lx-aquarium')) {
				const x = 860;
				// two sharks swim back and forth, bubbles rise
				for (let i = 0; i < 2; i++) {
					const k = (Math.sin(t * (0.35 + i * 0.12) + i * 2) + 1) / 2;
					const dir = Math.cos(t * (0.35 + i * 0.12) + i * 2) > 0 ? 1 : -1;
					const sx = x + 14 + k * 62;
					const sy = 178 + i * 22 + Math.sin(t * 1.3 + i) * 3;
					c.save();
					c.translate(sx, sy);
					c.scale(dir, 1);
					c.fillStyle = '#6a7a80';
					c.beginPath();
					c.ellipse(0, 0, 13, 4, 0, 0, Math.PI * 2);
					c.fill();
					c.beginPath();
					c.moveTo(-2, -3);
					c.lineTo(2, -9);
					c.lineTo(5, -3);
					c.fill();
					c.beginPath();
					c.moveTo(-12, 0);
					c.lineTo(-18, -5 + Math.sin(t * 8) * 1.5);
					c.lineTo(-18, 5 + Math.sin(t * 8) * 1.5);
					c.fill();
					c.fillStyle = '#c8ccc4';
					c.fillRect(2, 1, 9, 1.5);
					c.fillStyle = '#0a0c0c';
					c.fillRect(8, -1.5, 1.5, 1.5);
					c.restore();
				}
				for (let i = 0; i < 6; i++) {
					const k = (t * 0.3 + i / 6) % 1;
					c.fillStyle = 'rgba(200,230,230,0.45)';
					c.beginPath();
					c.arc(x + 12 + i * 13, bot - 30 - k * 60, 1.5, 0, Math.PI * 2);
					c.fill();
				}
			}
			break;
		}
		case 'heli': {
			if (has(d, 'lx-tub')) {
				const x = 1000;
				round(c, x - 32, bot - 28, 64, 28, 6);
				c.fillStyle = lightGrad(c, x - 32, bot - 28, 64, 28, '#5a3a24');
				c.fill();
				c.fillStyle = '#4a8a90';
				c.beginPath();
				c.ellipse(x, bot - 26, 28, 4, 0, 0, Math.PI * 2);
				c.fill();
				for (let i = 0; i < 6; i++) {
					const k = (t * 0.8 + i / 6) % 1;
					c.fillStyle = `rgba(220,240,240,${(0.6 * (1 - k)).toFixed(2)})`;
					c.beginPath();
					c.arc(x - 20 + i * 8, bot - 28 - k * 10, 1.5 + k * 1.5, 0, Math.PI * 2);
					c.fill();
				}
				for (let i = 0; i < 3; i++) {
					const k = (t * 0.25 + i / 3) % 1;
					smokeBall(c, x - 10 + i * 10 + Math.sin(t + i) * 4, bot - 36 - k * 34, 6 + k * 7, 0.16 * (1 - k), [220, 224, 222]);
				}
			}
			if (has(d, 'mhb-sign')) {
				// a burger turning on its bracket off the workshop wall
				const s = Math.cos(t * 1.6);
				c.save();
				c.translate(1399, 92);
				c.scale(Math.max(0.12, Math.abs(s)), 1);
				burgerIcon(c, 0, 0, 1.5);
				c.restore();
				glow(c, 1399, 92, 30, '#ffb45a', 0.12);
			}
			if (has(d, 'mhb-grill')) {
				// (2026-12-02: moved from x 1102, where the Burger Clicker's button stands now)
				const x = 1300;
				c.fillStyle = grad(c, bot - 31, bot - 21, [
					[0, '#3a3a36'],
					[1, '#121210']
				]);
				c.beginPath();
				c.ellipse(x, bot - 30, 14, 9, 0, 0, Math.PI);
				c.fill();
				c.fillStyle = '#3a3a36';
				c.fillRect(x - 15, bot - 31, 30, 2);
				c.fillRect(x - 10, bot - 22, 2, 22);
				c.fillRect(x + 8, bot - 22, 2, 22);
				c.fillStyle = '#6a3a1e';
				for (let i = 0; i < 3; i++) {
					round(c, x - 11 + i * 8, bot - 35, 7, 3, 1);
					c.fill();
				}
				glow(c, x, bot - 31, 14, '#ff6a1a', 0.26 + 0.12 * Math.sin(t * 9));
				for (let i = 0; i < 4; i++) {
					const k = (t * 0.5 + i / 4) % 1;
					smokeBall(c, x - 6 + i * 4 + Math.sin(t * 2 + i) * 4, bot - 40 - k * 40, 4 + k * 9, 0.32 * (1 - k));
				}
			}
			break;
		}
		case 'lab': {
			const n = lv(d, 'up-lab');
			for (let i = 0; i < n; i++)
				for (let y = 400, j = 0; y < bot - 6; y += 8, j++) {
					const on = Math.sin(t * (3 + j) + i * 2 + j) > 0.2;
					c.fillStyle = on ? (j % 3 ? '#8ad08a' : WF.gold) : '#14241a';
					c.fillRect(500 + i * 30 + 20, y + 1, 2, 2);
				}
			break;
		}
		case 'sim': {
			if (lv(d, 'up-sim') >= 3) {
				c.save();
				c.globalCompositeOperation = 'lighter';
				const a = 0.08 + 0.05 * Math.sin(t * 2);
				c.strokeStyle = `rgba(90,200,200,${(a * 3.4).toFixed(3)})`;
				for (let i = 0; i < 3; i++) {
					c.beginPath();
					c.ellipse(2050, 300 + i * 4, 120 + i * 30 + Math.sin(t + i) * 6, 6, 0, 0, Math.PI * 2);
					c.stroke();
				}
				c.restore();
			}
			break;
		}
	}
}

/**
 * the helicopter's paint: always the green cargo chopper, or solid gold (the luxury item).
 * 2026-11-30, the user: "sätt så att helikoptern alltid är där oavsett vilken upgrade man har": the Helipad upgrade
 * (`up-heli`) only gives HP now, it no longer repaints the chopper (it used to turn grey / black with a red stripe).
 */
export function heliPaint(d: WsDeco | null): { body: string; pods: boolean; gold: boolean; stripe: string | null; plates: boolean } {
	if (has(d, 'lx-jet')) return { body: '#c09a36', pods: true, gold: true, stripe: '#f2e2b8', plates: false };
	return { body: '#454b33', pods: false, gold: false, stripe: null, plates: false };
}

// ---------------------------------------------------------------------------------------------------------------------
// the squad mates on their bunks, the pet, the light modes

/** where mates stand (feet x, floor) */
export const MATE_SPOTS: { x: number; f: 0 | 1 }[] = [
	{ x: 3300, f: 1 },
	{ x: 644, f: 0 },
	{ x: 445, f: 1 },
	{ x: 2130, f: 1 },
	{ x: 615, f: 1 },
	{ x: 1160, f: 0 },
	{ x: 1890, f: 0 }
];

export function drawMates(c: Ctx, hq: Hq, mates: HqMate[], t: number, vis: (x0: number, x1: number, y0: number, y1: number) => boolean) {
	const p = hq.p;
	const pf = hq.floor;
	mates.slice(0, MATE_SPOTS.length).forEach((m, i) => {
		const s = MATE_SPOTS[i];
		const y = FLOORS[s.f];
		if (!vis(s.x - 40, s.x + 40, y - 140, y + 4)) return;
		const near = pf === s.f && Math.abs(p.x - s.x) < 80;
		const facing: 1 | -1 = p.x >= s.x || pf !== s.f ? 1 : -1;
		// idle: a small bob and now and then a look round
		const look = pf === s.f ? facing : Math.sin(t * 0.4 + i * 3) > 0 ? 1 : -1;
		// a soft contact shadow, nudged right (away from the light)
		groundShadow(c, s.x, y, 20, 0.5);
		paintFigure(c, m.look, s.x, y, 0.92, { facing: look, aim: look > 0 ? 0.9 + Math.sin(t + i) * 0.05 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: t + i * 1.7 }, 11 + i, null);
		// the name over the head (the HUD's beige, a soft dark shadow), a line when you come near
		c.font = `700 8px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = 'rgba(6,8,8,0.6)';
		c.fillText(m.name.toUpperCase(), s.x + 0.5, y - 98.4);
		c.fillStyle = WF.hudText;
		c.fillText(m.name.toUpperCase(), s.x, y - 99);
		if (near) {
			c.font = `600 9px ${WF_FONT}`;
			const w = Math.min(190, c.measureText(m.line).width + 14);
			const bx = Math.max(s.x - w / 2, 4);
			// a dark war-film panel with depth and the thin yellow hot edge, its tail pointing at the speaker
			c.fillStyle = 'rgba(4,6,6,0.45)';
			round(c, bx + 1, y - 126, w, 18, 4);
			c.fill();
			c.fillStyle = memoGradW(c, 'mate-bubble', () => {
				const g = c.createLinearGradient(0, y - 128, 0, y - 110);
				g.addColorStop(0, '#3e3e32');
				g.addColorStop(1, '#1a1b15');
				return g;
			});
			round(c, bx, y - 128, w, 18, 4);
			c.fill();
			c.beginPath();
			c.moveTo(s.x - 4, y - 110.5);
			c.lineTo(s.x + 4, y - 110.5);
			c.lineTo(s.x, y - 104.5);
			c.fill();
			c.strokeStyle = 'rgba(255,196,60,0.7)';
			c.lineWidth = 0.6;
			round(c, bx, y - 128, w, 18, 4);
			c.stroke();
			c.fillStyle = 'rgba(255,215,160,0.16)';
			c.fillRect(bx + 3, y - 127.2, w - 6, 0.6);
			c.fillStyle = WF.hudText;
			c.fillText(m.line, bx + w / 2, y - 116, w - 10);
		}
		c.textAlign = 'left';
	});
}

let petX = 0;
let petAt = 0;
export function drawPet(c: Ctx, hq: Hq, t: number, d: WsDeco | null) {
	const id = d?.pet;
	if (!id) return;
	const p = hq.p;
	const fy = FLOORS[hq.floor];
	const want = p.x - p.facing * 34;
	const dt = petAt ? Math.min(0.05, Math.max(0, t - petAt)) : 0;
	petAt = t;
	if (!petX || Math.abs(want - petX) > 400) petX = want;
	petX += (want - petX) * Math.min(1, dt * 4);
	const moving = Math.abs(want - petX) > 3;
	const dir = want > petX ? 1 : p.facing;
	const hop = moving ? Math.abs(Math.sin(t * 12)) * 3 : 0;
	c.save();
	if (id === 'pet-drone') {
		// a little chrome buddy drone with a red eye (the Abscar spice), rotors blurred
		const y = p.y - 112 + Math.sin(t * 3) * 4;
		c.translate(petX, y);
		c.fillStyle = 'rgba(255,60,30,0.12)';
		c.beginPath();
		c.ellipse(0, 12, 8, 3, 0, 0, Math.PI * 2);
		c.fill();
		round(c, -10, -4, 20, 8, 3);
		c.fillStyle = chromeGrad(c, -4, 4);
		c.fill();
		c.strokeStyle = CHROME_EDGE;
		c.lineWidth = 0.6;
		c.stroke();
		c.fillStyle = 'rgba(255,255,255,0.8)';
		c.fillRect(-8, -3.2, 6, 0.6);
		const ex = dir > 0 ? 6 : -6;
		const eg = c.createRadialGradient(ex, 0, 0, ex, 0, 5);
		eg.addColorStop(0, 'rgba(255,70,40,0.9)');
		eg.addColorStop(1, 'rgba(255,40,20,0)');
		c.fillStyle = eg;
		c.fillRect(ex - 5, -5, 10, 10);
		c.fillStyle = '#ffe2d6';
		c.beginPath();
		c.arc(ex, 0, 0.9, 0, Math.PI * 2);
		c.fill();
		const w = 8 * Math.abs(Math.cos(t * 30));
		c.fillStyle = 'rgba(190,195,190,0.5)';
		c.fillRect(-14 - w, -7, w * 2, 1.4);
		c.fillRect(14 - w, -7, w * 2, 1.4);
		c.fillStyle = '#2a2c2a';
		c.fillRect(-15, -7, 2, 4);
		c.fillRect(13, -7, 2, 4);
	} else {
		c.translate(petX, fy - hop);
		c.scale(dir, 1);
		// a soft contact shadow (it stays on the floor while the pet hops)
		const sg = c.createRadialGradient(dir > 0 ? 1.5 : -1.5, hop, 0, dir > 0 ? 1.5 : -1.5, hop, 13);
		sg.addColorStop(0, 'rgba(10,12,10,0.45)');
		sg.addColorStop(1, 'rgba(10,12,10,0)');
		c.fillStyle = sg;
		c.save();
		c.translate(0, hop);
		c.scale(1, 0.22);
		c.fillRect(-14, -14, 28, 28);
		c.restore();
		// the pets are drawn facing right in their own frame; the light stays on the world's left, so flip its side
		const L = dir > 0 ? 0 : 1;
		if (id === 'mhb-pet') {
			burgerIcon(c, 0, -12, 1);
			c.fillStyle = '#ece4d2';
			c.beginPath();
			c.arc(3, -16, 2.2, 0, Math.PI * 2);
			c.arc(-3, -16, 2.2, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#141414';
			c.fillRect(3.5, -16.5, 1.2, 1.2);
			c.fillRect(-2.5, -16.5, 1.2, 1.2);
			c.fillStyle = '#8a5a2a';
			const st = moving ? Math.sin(t * 12) * 2 : 0;
			c.fillRect(-5 + st, -4, 2, 4);
			c.fillRect(3 - st, -4, 2, 4);
		} else {
			const cat = id === 'pet-cat';
			const fur = cat ? '#3a3a3c' : '#8a6038';
			const st = moving ? Math.sin(t * 12) * 2 : 0;
			const furG = petFur(c, fur, L);
			// the far legs a shade darker, then tail, body, head
			c.fillStyle = shadeFur(fur);
			c.fillRect(-6 - st, -6, 2.3, 6);
			c.fillRect(7 + st, -6, 2.3, 6);
			if (cat) {
				c.strokeStyle = fur;
				c.lineWidth = 2;
				c.lineCap = 'round';
				c.beginPath();
				c.moveTo(-10, -11);
				c.quadraticCurveTo(-18, -14, -16, -24 + Math.sin(t * 3) * 2);
				c.stroke();
			} else {
				c.strokeStyle = fur;
				c.lineWidth = 2;
				c.lineCap = 'round';
				c.beginPath();
				c.moveTo(-10, -12);
				c.lineTo(-15, -17 + Math.sin(t * 14) * 3);
				c.stroke();
			}
			c.lineCap = 'butt';
			c.fillStyle = furG;
			c.fillRect(-8 + st, -6, 2.5, 6);
			c.fillRect(5 - st, -6, 2.5, 6);
			round(c, -10, -14, 20, 9, 4);
			c.fill();
			c.strokeStyle = 'rgba(10,14,14,0.45)';
			c.lineWidth = 0.5;
			c.stroke();
			c.beginPath();
			c.arc(11, -16, 5.5, 0, Math.PI * 2);
			c.fill();
			c.stroke();
			// the back catches the light
			c.fillStyle = L ? 'rgba(20,40,46,0.3)' : 'rgba(255,215,160,0.22)';
			c.fillRect(-7, -13.6, 12, 1);
			if (cat) {
				c.fillStyle = fur;
				c.beginPath();
				c.moveTo(8, -20);
				c.lineTo(9, -25);
				c.lineTo(12, -21);
				c.moveTo(12, -21);
				c.lineTo(15, -25);
				c.lineTo(15, -19);
				c.fill();
				c.fillStyle = '#e8b84a';
				c.fillRect(12, -17.5, 1.5, 1.5);
				c.fillStyle = '#0a0a0a';
				c.fillRect(12.6, -17.5, 0.5, 1.5);
			} else {
				c.fillStyle = '#5a3c20';
				c.beginPath();
				c.ellipse(9, -17, 2.2, 5, 0.3, 0, Math.PI * 2);
				c.fill();
				// the muzzle, the nose, the eye with a glint
				c.fillStyle = '#a07a50';
				c.beginPath();
				c.ellipse(15, -15, 2.6, 2, 0, 0, Math.PI * 2);
				c.fill();
				c.fillStyle = '#1a120a';
				c.fillRect(15.5, -16, 2, 2);
				c.fillRect(12, -18, 1.5, 1.5);
				c.fillStyle = 'rgba(255,240,220,0.7)';
				c.fillRect(12.2, -18, 0.5, 0.5);
			}
			c.lineWidth = 1;
		}
	}
	c.restore();
}
/** the pet's fur, lit from the world's left (L = 1 when the pet faces left: its own frame is mirrored) */
function petFur(c: Ctx, fur: string, L: number) {
	return memoGradW(c, 'pet' + fur + L, () => {
		const g = c.createLinearGradient(L ? 16 : -10, -22, L ? -10 : 16, -2);
		g.addColorStop(0, mixHexW(fur, '#ffcf96', 0.3));
		g.addColorStop(0.5, fur);
		g.addColorStop(1, mixHexW(fur, '#1d3a42', 0.42));
		return g;
	});
}
const shadeFur = (fur: string) => mixHexW(fur, '#1d3a42', 0.5);
function mixHexW(a: string, b: string, k: number) {
	const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
	const ch = (sh: number) => Math.round(((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * k);
	return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** night / red alert / disco over the whole view */
export function lightMode(c: Ctx, t: number, d: WsDeco | null, view: { x: number; y: number; w: number; h: number }) {
	const id = d?.light;
	if (!id) return;
	c.save();
	if (id === 'li-night') {
		// night: a deep blue-teal dusk over everything, a little light left on the warm side
		c.fillStyle = 'rgba(6,14,26,0.44)';
		c.fillRect(view.x, view.y, view.w, view.h);
		c.globalCompositeOperation = 'soft-light';
		c.fillStyle = 'rgba(30,70,100,0.3)';
		c.fillRect(view.x, view.y, view.w, view.h);
	} else if (id === 'li-alarm') {
		const a = 0.09 + 0.09 * Math.max(0, Math.sin(t * 5));
		c.fillStyle = `rgba(200,24,12,${a.toFixed(3)})`;
		c.fillRect(view.x, view.y, view.w, view.h);
		c.globalCompositeOperation = 'lighter';
		for (let x = 240; x < 2400; x += 480)
			for (const f of [0, 1] as const) {
				const y = CEILS[f] + 8;
				if (x < view.x - 120 || x > view.x + view.w + 120) continue;
				const ang = t * 4 + x;
				const g = c.createRadialGradient(x, y, 0, x, y, 140);
				g.addColorStop(0, 'rgba(255,50,24,0.28)');
				g.addColorStop(1, 'rgba(255,40,20,0)');
				c.fillStyle = g;
				c.beginPath();
				c.moveTo(x, y);
				c.arc(x, y, 140, ang - 0.3, ang + 0.3);
				c.fill();
				c.fillStyle = '#ff4a2a';
				c.fillRect(x - 4, y - 4, 8, 6);
			}
	} else if (id === 'li-disco') {
		c.fillStyle = 'rgba(10,4,16,0.25)';
		c.fillRect(view.x, view.y, view.w, view.h);
		c.globalCompositeOperation = 'lighter';
		for (let i = 0; i < 9; i++) {
			const x = view.x + ((Math.sin(t * (0.5 + i * 0.13) + i * 2) + 1) / 2) * view.w;
			const y = view.y + ((Math.cos(t * (0.4 + i * 0.11) + i) + 1) / 2) * view.h;
			const g = c.createRadialGradient(x, y, 0, x, y, 46);
			g.addColorStop(0, `hsla(${(i * 40 + t * 80) % 360},70%,60%,0.26)`);
			g.addColorStop(1, `hsla(${(i * 40 + t * 80) % 360},70%,60%,0)`);
			c.fillStyle = g;
			c.fillRect(x - 46, y - 46, 92, 92);
		}
	}
	c.restore();
}

/** Abscar in solid gold, for the statue */
export function goldLookOf(base: Look): Look {
	const g = '#d4a52a';
	return { ...base, skin: '#e0b440', top: g, vest: '#b8881a', pouch: '#9a7010', accent: '#fff0a0', pants: g, knee: '#e8c050', boot: '#a87a14', glove: '#c8981e', forearm: base.forearm ? '#e8c050' : undefined, camo: undefined, cape: base.cape ? '#c8981e' : undefined };
}


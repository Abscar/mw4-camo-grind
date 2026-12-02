/**
 * Abscars Madness: the smoke-off's picture (smokeOff.ts), our own drawing. Redrawn 2026-11-30 in the war-film look
 * (ritningar/art-style/STILGUIDE.md): a safehouse back room at dusk. The window behind the couch shows the low sun
 * over a ruined skyline with a smoke column; a little iron stove burns on the left (the warm light, and the one fire
 * on screen); worn olive wallpaper, a framed gold leaf, amber string lights, a potted plant on a side table, a wood
 * floor and a faded rug. A big tufted olive couch with Big Haze and Lil Ember (buddyArt.ts) either side of Abscar
 * (the chrome skeleton with red eyes), a coffee table with snacks in front. The point is the smoke: thick, soft
 * clouds lit warm on the left and teal on the right, and a haze that fills the room as the rounds go by. Score
 * plates, your lung meter with its green band, war-film banners for the start and the end. Drawn on a 480 × 270
 * picture stretched to the canvas, like the breach; the still room is baked once per canvas size.
 */
import { drawBackdrop, miniPic } from './miniPics.ts';
import { LEAF_PATHS } from '../leaf.ts';
import { BH, BW } from './breach.ts';
import { BUDDY_LOOK, buddyHead, buddySitting } from './buddyArt.ts';
import { SMOKE_ROUNDS, ZONE_HALF, ZONE_MID, type SmokeOff, type Who } from './smokeOff.ts';
import { CHROME_EDGE, WF, WF_FONT, baked, chromeGrad, fireGlow, flame, lightGrad, memoGrad, mix, sideGrad, smokeColumn, sparks } from './warfilm.ts';
import { fireText, hintPlate, hudPlate, hudText, motionOK, roomGrade, roomGrain, wfBanner } from './roomFx.ts';

type Ctx = CanvasRenderingContext2D;
const EDGE = 'rgba(10,14,14,0.5)';
/** where each one sits (x of their middle) */
const SEAT: Record<Who, number> = { haze: 150, you: 240, ember: 330 };
const NAME: Record<Who, string> = { haze: 'BIG HAZE', you: 'YOU', ember: 'LIL EMBER' };
const TAG: Record<Who, string> = { haze: BUDDY_LOOK.haze.tag, you: '#ff6a3a', ember: BUDDY_LOOK.ember.tag };
const SEAT_Y = 186;
/** on the painted room's sofa (smoke-room.webp, 480 × 270 units): the three cushions, and the coffee table in front */
const PAINTED_SEAT: Record<Who, number> = { haze: 188, you: 250, ember: 336 };
const PAINTED_SEAT_Y = 166;
const PAINTED_TABLE = [126, 184, 236, 86] as const;
/** the stove on the left (its fire is drawn every frame) */
const STOVE = { x: 36, foot: 200 };
let leafPaths: Path2D[] | null = null;

const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
function rg(c: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}

// ---------- soft smoke: two ready-made puffs (lit and shaded), drawn as images so a cloud costs a few blits ----------
const PUFFS: Partial<Record<'lit' | 'shade' | 'dark', HTMLCanvasElement | null>> = {};
function puff(kind: 'lit' | 'shade' | 'dark'): HTMLCanvasElement | null {
	if (kind in PUFFS) return PUFFS[kind] ?? null;
	PUFFS[kind] = null;
	if (typeof document === 'undefined') return null;
	const cv = document.createElement('canvas');
	cv.width = cv.height = 96;
	const d = cv.getContext('2d');
	if (!d) return null;
	const col = kind === 'lit' ? '240,230,214' : kind === 'shade' ? '136,156,160' : '44,44,40';
	const g = d.createRadialGradient(48, 48, 0, 48, 48, 48);
	g.addColorStop(0, `rgba(${col},1)`);
	g.addColorStop(0.35, `rgba(${col},0.72)`);
	g.addColorStop(0.7, `rgba(${col},0.25)`);
	g.addColorStop(1, `rgba(${col},0)`);
	d.fillStyle = g;
	d.fillRect(0, 0, 96, 96);
	PUFFS[kind] = cv;
	return cv;
}
function blot(c: Ctx, kind: 'lit' | 'shade' | 'dark', x: number, y: number, r: number, a: number) {
	const p = puff(kind);
	if (!p || a <= 0.004) return;
	c.globalAlpha = Math.min(1, a);
	c.drawImage(p, x - r, y - r, r * 2, r * 2);
	c.globalAlpha = 1;
}

// ---------- the room (baked) ----------
function roomBack(c: Ctx) {
	// worn olive wallpaper with faint stripes, warm from the left, teal on the right
	c.fillStyle = lg(c, 0, 0, BW, 0, [[0, '#5a5236'], [0.5, '#46442f'], [1, '#2e3634']]);
	c.fillRect(0, 0, BW, 200);
	c.fillStyle = 'rgba(255,230,180,0.03)';
	for (let x = 0; x < BW; x += 16) c.fillRect(x, 0, 6, 200);
	c.fillStyle = lg(c, 0, 0, 0, 200, [[0, 'rgba(10,10,8,0.35)'], [0.35, 'rgba(10,10,8,0)'], [1, 'rgba(10,10,8,0.2)']]);
	c.fillRect(0, 0, BW, 200);
	for (let i = 0; i < 8; i++) {
		const sx = hash(i + 4) * BW, sy = 20 + hash(i + 9) * 120, sr = 14 + hash(i + 13) * 26;
		c.fillStyle = rg(c, sx, sy, sr, [[0, 'rgba(26,22,14,0.2)'], [1, 'rgba(26,22,14,0)']]);
		c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
	}
	// the window behind the couch: the low sun over ruins
	c.fillStyle = lg(c, 0, 34, 0, 118, [[0, WF.skyTop], [0.5, WF.skyMid], [0.85, WF.skyLow], [1, WF.skyHorizon]]);
	c.fillRect(196, 34, 88, 84);
	c.fillStyle = rg(c, 214, 112, 70, [[0, 'rgba(255,226,170,0.85)'], [0.25, 'rgba(255,190,120,0.35)'], [1, 'rgba(255,170,100,0)']]);
	c.fillRect(196, 34, 88, 84);
	for (const [col, base, amp, seed] of [[WF.ruinFar, 96, 18, 1], [WF.ruinNear, 108, 22, 5]] as const) {
		c.fillStyle = col;
		c.beginPath();
		c.moveTo(196, 118);
		let x = 196, i = 0;
		while (x < 284) {
			const bw = 5 + hash(seed + i * 3.3) * 10;
			const top = base - hash(seed + i * 5.1) * amp;
			c.lineTo(x, top + 2);
			c.lineTo(x + bw * 0.5, top);
			c.lineTo(x + bw, top + hash(seed + i) * 4);
			x += bw + 1;
			i++;
		}
		c.lineTo(284, 118);
		c.closePath();
		c.fill();
	}
	for (let i = 0; i < 4; i++) {
		c.fillStyle = 'rgba(255,140,60,0.6)';
		c.fillRect(204 + i * 19 + hash(i) * 8, 106 + hash(i + 3) * 6, 1.6, 2);
	}
	// the frame + cross, lit on the left edges
	c.strokeStyle = '#2e241a';
	c.lineWidth = 4;
	c.strokeRect(196, 34, 88, 84);
	c.lineWidth = 2;
	c.beginPath();
	c.moveTo(240, 34);
	c.lineTo(240, 118);
	c.moveTo(196, 76);
	c.lineTo(284, 76);
	c.stroke();
	c.fillStyle = 'rgba(255,196,60,0.45)';
	c.fillRect(194, 118.5, 92, 0.8);
	// heavy curtains (muted oxblood), lit from the window's side
	for (const [x, dir] of [[188, 1], [292, -1]] as const) {
		c.fillStyle = lg(c, x - 12, 0, x + 12, 0, dir > 0 ? [[0, '#4a2224'], [0.6, '#6e3430'], [1, '#562a28']] : [[0, '#5a2c2a'], [0.4, '#4a2626'], [1, '#2e2224']]);
		c.beginPath();
		c.moveTo(x - 10, 28);
		c.lineTo(x + 10, 28);
		c.quadraticCurveTo(x + 4 * dir, 80, x + 12 * dir, 128);
		c.lineTo(x - 8 * dir, 128);
		c.quadraticCurveTo(x - 4 * dir, 80, x - 10, 28);
		c.fill();
		c.strokeStyle = 'rgba(10,8,6,0.3)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(x - 3, 32);
		c.quadraticCurveTo(x + 2 * dir, 80, x + 4 * dir, 126);
		c.stroke();
	}
	c.fillStyle = lightGrad(c, 170, 25, 140, 5, WF.woodDark);
	c.fillRect(170, 25, 140, 5);
	// the framed gold leaf (the stove lights it from below)
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(37, 49, 64, 74);
	c.fillStyle = lightGrad(c, 34, 46, 64, 74, '#a8843a');
	c.fillRect(34, 46, 64, 74);
	c.fillStyle = 'rgba(255,230,160,0.3)';
	c.fillRect(34, 46, 64, 1);
	c.fillStyle = lg(c, 39, 51, 93, 115, [[0, '#24301e'], [1, '#141c14']]);
	c.fillRect(39, 51, 54, 64);
	leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
	c.save();
	c.translate(66, 84);
	c.scale(1.9, 1.9);
	c.translate(-12, -15);
	c.fillStyle = lg(c, 4, 2, 20, 22, [[0, '#9ab86a'], [0.5, '#5e8a40'], [1, '#2e4e26']]);
	for (const p of leafPaths) c.fill(p);
	c.restore();
	c.fillStyle = 'rgba(255,170,90,0.12)';
	c.fillRect(39, 95, 54, 20);
	// amber string lights along the top (a couple dead)
	c.strokeStyle = '#141210';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(0, 10);
	for (let x = 0; x <= BW; x += 40) c.quadraticCurveTo(x + 20, 20, x + 40, 10);
	c.stroke();
	for (let i = 0; i < 24; i++) {
		const x = 10 + i * 20, y = 10 + Math.sin(((x % 40) / 40) * Math.PI) * 7.5;
		const dead = i % 7 === 3;
		if (!dead) {
			c.fillStyle = rg(c, x, y + 3, 10, [[0, 'rgba(255,190,90,0.3)'], [1, 'rgba(255,170,80,0)']]);
			c.fillRect(x - 10, y - 7, 20, 20);
		}
		c.fillStyle = dead ? '#4a3a22' : '#ffd27a';
		c.beginPath();
		c.ellipse(x, y + 3, 1.6, 2.4, 0, 0, Math.PI * 2);
		c.fill();
	}
	// wainscot + floor + a faded rug
	c.fillStyle = lg(c, 0, 0, BW, 0, [[0, '#4a3826'], [1, '#2a2620']]);
	c.fillRect(0, 150, BW, 50);
	c.fillStyle = 'rgba(255,205,150,0.12)';
	c.fillRect(0, 150, BW, 1.5);
	c.fillStyle = 'rgba(10,8,6,0.25)';
	for (let x = 30; x < BW; x += 60) c.fillRect(x, 152, 1, 48);
	c.fillStyle = lg(c, 0, 200, BW, BH, [[0, '#5a4430'], [0.6, '#3e3022'], [1, '#262420']]);
	c.fillRect(0, 200, BW, BH - 200);
	c.strokeStyle = 'rgba(10,8,6,0.32)';
	c.lineWidth = 0.8;
	c.beginPath();
	for (let y = 210; y < BH; y += 12) (c.moveTo(0, y), c.lineTo(BW, y));
	c.stroke();
	c.fillStyle = 'rgba(255,205,150,0.06)';
	for (let y = 210; y < BH; y += 12) c.fillRect(0, y + 0.8, BW * 0.5, 0.6);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(244, 248, 182, 26, 0, 0, Math.PI * 2);
	c.fill();
	for (const [rx, ry, col] of [[176, 23, '#4e2a26'], [164, 20, '#64362e'], [140, 16, '#4e2a26'], [110, 12, '#7a5a36']] as const) {
		c.fillStyle = lg(c, 240 - rx, 0, 240 + rx, 0, [[0, mix(col, WF.warm, 0.18)], [0.5, col], [1, mix(col, WF.cool, 0.35)]]);
		c.beginPath();
		c.ellipse(240, 242, rx, ry, 0, 0, Math.PI * 2);
		c.fill();
	}
	// a side table on the right with a potted plant
	c.fillStyle = sideGrad(c, 420, 464, WF.woodDark);
	c.fillRect(420, 150, 44, 6);
	c.fillRect(424, 156, 4, 44);
	c.fillRect(456, 156, 4, 44);
	c.fillStyle = sideGrad(c, 430, 454, '#7a4a2a');
	c.beginPath();
	c.moveTo(430, 150);
	c.lineTo(454, 150);
	c.lineTo(451, 132);
	c.lineTo(433, 132);
	c.closePath();
	c.fill();
	c.lineCap = 'round';
	for (let i = 0; i < 9; i++) {
		const a = -Math.PI / 2 + (i - 4) * 0.32;
		c.strokeStyle = i % 2 ? '#3e5a30' : '#2c4424';
		c.lineWidth = 3.2;
		c.beginPath();
		c.moveTo(442, 132);
		c.quadraticCurveTo(442 + Math.cos(a) * 14, 132 + Math.sin(a) * 24, 442 + Math.cos(a) * 24, 132 + Math.sin(a) * 34);
		c.stroke();
	}
	c.lineCap = 'butt';
	// the iron stove on the left: legs, body, a grate where the fire shows, a pipe up the wall
	const { x, foot } = STOVE;
	c.fillStyle = rg(c, x + 8, foot, 34, [[0, 'rgba(10,12,10,0.55)'], [1, 'rgba(10,12,10,0)']]);
	c.save();
	c.translate(x + 8, foot);
	c.scale(1, 0.2);
	c.translate(-(x + 8), -foot);
	c.fillRect(x - 26, foot - 34, 68, 68);
	c.restore();
	c.fillStyle = WF.gunDark;
	c.fillRect(x - 15, foot - 6, 3, 6);
	c.fillRect(x + 12, foot - 6, 3, 6);
	c.fillStyle = sideGrad(c, x - 17, x + 17, '#3a3a34');
	c.beginPath();
	c.roundRect(x - 17, foot - 38, 34, 33, 3);
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	c.fillStyle = 'rgba(255,205,150,0.25)';
	c.fillRect(x - 15, foot - 38, 30, 0.9);
	c.fillStyle = '#120c08';
	c.beginPath();
	c.roundRect(x - 10, foot - 28, 20, 14, 2);
	c.fill();
	c.fillStyle = sideGrad(c, x - 5, x + 5, '#2e2e2a');
	c.fillRect(x - 4, 0, 8, foot - 38);
	c.fillStyle = 'rgba(255,205,150,0.18)';
	c.fillRect(x - 4, 0, 1.2, foot - 38);
}

function couchBack(c: Ctx) {
	const CLOTH = '#4e5634';
	c.fillStyle = 'rgba(0,0,0,0.42)';
	c.beginPath();
	c.ellipse(246, 222, 180, 10, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, 76, 0, 404, 0, [[0, mix(CLOTH, WF.warm, 0.18)], [0.5, mix(CLOTH, '#000000', 0.15)], [1, mix(CLOTH, WF.cool, 0.5)]]);
	c.beginPath();
	c.roundRect(76, 112, 328, 84, 18);
	c.fill();
	// three back cushions with tufting, each lit from the left
	for (let i = 0; i < 3; i++) {
		const x = 92 + i * 100;
		const col = mix(CLOTH, WF.cool, i * 0.12);
		c.fillStyle = lightGrad(c, x, 120, 96, 62, col);
		c.beginPath();
		c.roundRect(x, 120, 96, 62, 12);
		c.fill();
		c.strokeStyle = EDGE;
		c.lineWidth = 0.6;
		c.stroke();
		c.fillStyle = 'rgba(10,12,8,0.32)';
		for (const [bx, by] of [[x + 24, 140], [x + 48, 140], [x + 72, 140], [x + 36, 160], [x + 60, 160]]) {
			c.beginPath();
			c.arc(bx, by, 1.6, 0, Math.PI * 2);
			c.fill();
		}
		c.fillStyle = 'rgba(255,214,160,0.1)';
		c.beginPath();
		c.roundRect(x + 6, 124, 60, 9, 4.5);
		c.fill();
	}
	// seat cushions
	for (let i = 0; i < 3; i++) {
		const x = 90 + i * 100;
		const col = mix(mix(CLOTH, '#ffffff', 0.06), WF.cool, i * 0.12);
		c.fillStyle = lightGrad(c, x, 182, 100, 30, col);
		c.beginPath();
		c.roundRect(x, 182, 100, 30, 9);
		c.fill();
		c.strokeStyle = EDGE;
		c.lineWidth = 0.6;
		c.stroke();
		c.fillStyle = 'rgba(255,214,160,0.12)';
		c.beginPath();
		c.roundRect(x + 5, 184, 64, 5, 2.5);
		c.fill();
	}
}

function couchFront(c: Ctx) {
	const CLOTH = '#4e5634';
	// arms
	for (const x of [58, 388]) {
		c.fillStyle = sideGrad(c, x, x + 34, mix(CLOTH, WF.cool, x > 200 ? 0.25 : 0));
		c.beginPath();
		c.roundRect(x, 138, 34, 80, 14);
		c.fill();
		c.strokeStyle = EDGE;
		c.lineWidth = 0.6;
		c.stroke();
		c.fillStyle = lg(c, x - 2, 132, x + 36, 150, [[0, mix(CLOTH, WF.warm, 0.3)], [1, mix(CLOTH, WF.cool, 0.3)]]);
		c.beginPath();
		c.ellipse(x + 17, 142, 19, 8, 0, 0, Math.PI * 2);
		c.fill();
		c.stroke();
	}
	c.fillStyle = '#1e160e';
	for (const x of [70, 120, 356, 406]) c.fillRect(x, 216, 6, 9);
	// the coffee table in front with snacks
	c.fillStyle = 'rgba(0,0,0,0.42)';
	c.beginPath();
	c.ellipse(246, 266, 120, 8, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lightGrad(c, 130, 238, 220, 12, WF.wood);
	c.beginPath();
	c.roundRect(130, 238, 220, 12, 4);
	c.fill();
	c.fillStyle = 'rgba(255,205,140,0.3)';
	c.fillRect(134, 238.6, 140, 0.8);
	c.fillStyle = WF.woodDark;
	c.fillRect(130, 250, 220, 3);
	c.fillRect(140, 253, 6, 14);
	c.fillRect(334, 253, 6, 14);
	// a bowl of chips, a burger box, a can
	c.fillStyle = sideGrad(c, 154, 186, '#8a3a26');
	c.beginPath();
	c.ellipse(170, 238, 16, 5, 0, 0, Math.PI);
	c.fill();
	for (let i = 0; i < 7; i++) {
		c.fillStyle = i < 3 ? '#e0b45a' : '#c89a44';
		c.beginPath();
		c.ellipse(158 + i * 4, 236 - (i % 2) * 2, 3, 1.8, i, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = lightGrad(c, 292, 226, 30, 12, '#c8963a');
	c.beginPath();
	c.roundRect(292, 226, 30, 12, 2);
	c.fill();
	c.fillStyle = '#8a2a1e';
	c.font = `800 6px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('BURGI', 307, 234.5);
	c.fillStyle = sideGrad(c, 250, 260, '#6a7a7e');
	c.fillRect(250, 226, 10, 13);
	c.fillStyle = 'rgba(255,214,160,0.35)';
	c.fillRect(250.8, 227, 1.4, 11);
	c.fillStyle = '#a8aaa4';
	c.fillRect(250, 225, 10, 2);
}

/** Abscar sitting: the chrome skeleton (thin dark contour, white highlight left, fire reflex right), red eyes */
function abscarSitting(c: Ctx, x: number, y: number, pull: number, cough: boolean, t: number) {
	const shake = cough ? Math.sin(t * 40) * 2 : 0;
	c.save();
	c.translate(x + shake, y + Math.sin(t * 2 + 3) * 0.8);
	c.rotate(-pull * 0.08);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	/** a chrome bone: dark base, white highlight on the lit side, a thin orange fire line on the shadow side */
	const bone = (path: () => void, w: number) => {
		c.strokeStyle = CHROME_EDGE;
		c.lineWidth = w + 1.2;
		path();
		c.stroke();
		c.strokeStyle = '#6a717b';
		c.lineWidth = w;
		path();
		c.stroke();
		c.save();
		c.translate(w * 0.24, w * 0.16);
		c.strokeStyle = 'rgba(255,138,58,0.7)';
		c.lineWidth = w * 0.16;
		path();
		c.stroke();
		c.restore();
		c.save();
		c.translate(-w * 0.22, -w * 0.18);
		c.strokeStyle = '#f2f5f8';
		c.lineWidth = w * 0.32;
		path();
		c.stroke();
		c.restore();
	};
	const plate = (px: number, py: number, w: number, h: number, r: number) => {
		c.fillStyle = chromeGrad(c, py, py + h);
		c.beginPath();
		c.roundRect(px, py, w, h, r);
		c.fill();
		c.strokeStyle = CHROME_EDGE;
		c.lineWidth = 0.7;
		c.stroke();
		if (w > 5) {
			c.fillStyle = 'rgba(255,255,255,0.85)';
			c.fillRect(px + 1.2, py + 1, w * 0.4, 0.6);
		}
	};
	// legs: chrome thighs + shins, dark feet
	for (const lx of [-8, 8]) {
		bone(() => (c.beginPath(), c.moveTo(lx, -2), c.lineTo(lx, 4)), 6);
		bone(() => (c.beginPath(), c.moveTo(lx, 7), c.lineTo(lx, 19)), 5);
		c.fillStyle = sideGrad(c, lx - 5, lx + 5, '#2a2c30');
		c.beginPath();
		c.roundRect(lx - 5, 19, 10, 5, 2);
		c.fill();
	}
	// pelvis + spine + ribcage
	plate(-11, -8, 22, 7, 3);
	bone(() => (c.beginPath(), c.moveTo(0, -34), c.lineTo(0, -8)), 2.6);
	for (let i = 0; i < 5; i++) {
		const ry = -32 + i * 5;
		bone(() => {
			c.beginPath();
			c.moveTo(-1, ry);
			c.quadraticCurveTo(-12 + i * 0.6, ry - 1, -11 + i, ry + 4);
			c.moveTo(1, ry);
			c.quadraticCurveTo(12 - i * 0.6, ry - 1, 11 - i, ry + 4);
		}, 1.8);
	}
	// the red core
	c.fillStyle = rg(c, 0, -20, 6, [[0, 'rgba(255,90,60,0.9)'], [0.5, 'rgba(255,42,20,0.35)'], [1, 'rgba(255,30,10,0)']]);
	c.fillRect(-6, -26, 12, 12);
	c.fillStyle = '#ffe2d6';
	c.beginPath();
	c.arc(0, -20, 1.3, 0, Math.PI * 2);
	c.fill();
	// shoulders + arms
	plate(-16, -40, 32, 6, 3);
	bone(() => (c.beginPath(), c.moveTo(-14, -36), c.lineTo(-17, -20), c.lineTo(-15, -6)), 2.2);
	const hx = pull > 0 ? 5 : 15, hy = pull > 0 ? -50 : -6;
	bone(() => {
		c.beginPath();
		c.moveTo(14, -36);
		if (pull > 0) c.quadraticCurveTo(22, -40, hx + 2, hy + 2);
		else (c.lineTo(17, -20), c.lineTo(hx, hy));
	}, 2.2);
	if (pull > 0) {
		c.fillStyle = sideGrad(c, hx, hx + 13, '#e8dcc0');
		c.strokeStyle = EDGE;
		c.lineWidth = 0.5;
		c.beginPath();
		c.moveTo(hx + 1, hy - 1);
		c.lineTo(hx + 13, hy - 4);
		c.lineTo(hx + 13, hy - 1.4);
		c.lineTo(hx + 1, hy + 1);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = rg(c, hx + 13.5, hy - 2.7, 5 + pull * 3, [[0, 'rgba(255,150,60,0.7)'], [1, 'rgba(255,90,20,0)']]);
		c.fillRect(hx + 5, hy - 11, 17, 17);
		c.fillStyle = pull > 0.5 ? WF.fire3 : WF.fire2;
		c.beginPath();
		c.arc(hx + 13.5, hy - 2.7, 1.5 + pull * 1.2, 0, Math.PI * 2);
		c.fill();
	}
	// the skull: chrome from the top, the fire in its bottom edge, small hot red eyes
	const sy = -54;
	c.fillStyle = chromeGrad(c, sy - 12, sy + 11);
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-10, sy + 2);
	c.bezierCurveTo(-13, sy - 15, 13, sy - 15, 10, sy + 2);
	c.lineTo(7, sy + 5);
	c.lineTo(7, sy + 11);
	c.lineTo(-7, sy + 11);
	c.lineTo(-7, sy + 5);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.8)';
	c.fillRect(-7, sy - 9, 5, 0.7);
	c.fillStyle = '#120808';
	c.beginPath();
	c.ellipse(-4.5, sy - 1.5, 3.4, 3.8, 0.15, 0, Math.PI * 2);
	c.ellipse(4.5, sy - 1.5, 3.4, 3.8, -0.15, 0, Math.PI * 2);
	c.fill();
	for (const ex of [-4.5, 4.5]) {
		c.fillStyle = rg(c, ex, sy - 1, 4.4, [[0, 'rgba(255,60,30,0.95)'], [0.4, 'rgba(255,40,20,0.35)'], [1, 'rgba(255,30,10,0)']]);
		c.fillRect(ex - 4.4, sy - 5.4, 8.8, 8.8);
		c.fillStyle = '#ffe2d6';
		c.beginPath();
		c.arc(ex, sy - 1, 1.1, 0, Math.PI * 2);
		c.fill();
	}
	c.strokeStyle = '#2a2a30';
	c.lineWidth = 0.7;
	c.beginPath();
	for (const tx of [-3.5, 0, 3.5]) (c.moveTo(tx, sy + 6.5), c.lineTo(tx, sy + 11));
	c.moveTo(-7, sy + 8.5);
	c.lineTo(7, sy + 8.5);
	c.stroke();
	c.restore();
}

/** a thick soft cloud: lit on the left, teal on the right; it grows over `t`, drifts up and thins out */
function cloud(c: Ctx, who: Who, n: number, t: number) {
	const x = (miniPic('smoke-room') ? PAINTED_SEAT : SEAT)[who], y = 96 - t * 10;
	const grow = Math.min(1, t / 0.7);
	const size = (12 + n * 0.66) * grow;
	const fade = Math.max(0, 1 - t / 1.8);
	for (let i = 0; i < 13; i++) {
		const a = (i / 13) * Math.PI * 2 + t * 0.4;
		const px = x + Math.cos(a) * size * (0.55 + hash(i) * 0.3), py = y + Math.sin(a) * size * 0.32;
		const r = size * (0.62 + hash(i + 9) * 0.3);
		blot(c, 'shade', px + r * 0.16, py + r * 0.14, r * 1.05, 0.85 * fade);
	}
	for (let i = 0; i < 13; i++) {
		const a = (i / 13) * Math.PI * 2 + t * 0.4;
		const px = x + Math.cos(a) * size * (0.55 + hash(i) * 0.3), py = y + Math.sin(a) * size * 0.32;
		const r = size * (0.55 + hash(i + 9) * 0.28);
		blot(c, 'lit', px - r * 0.12, py - r * 0.12, r, 0.95 * fade);
	}
	blot(c, 'lit', x - size * 0.1, y - size * 0.05, size * 0.8, 0.8 * fade);
	const label = n === 0 ? '*COUGH*' : n >= 90 ? `${n}! MASSIVE` : String(n);
	const ly = y - size * 0.45 - 4;
	c.save();
	c.textBaseline = 'alphabetic';
	if (n === 0) {
		c.font = `800 14px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = 'rgba(10,8,6,0.6)';
		c.fillText(label, x + 1, ly + 1.5);
		c.fillStyle = '#ff7a4a';
		c.fillText(label, x, ly);
	} else {
		c.font = `800 ${n >= 90 ? 17 : 14}px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = 'rgba(10,8,6,0.6)';
		c.fillText(label, x + 1, ly + 1.5);
		c.translate(x, ly);
		fireText(c, label, 0, 0, n >= 90 ? 17 : 14, 'center');
	}
	c.restore();
}

/** the room filling with smoke as the rounds go by: big soft banks drifting under the ceiling */
function roomHaze(c: Ctx, k: number, t: number) {
	for (let i = 0; i < 7; i++) {
		const span = BW + 220;
		const px = ((hash(i + 30) * span + t * (4 + i)) % span) - 110;
		const py = 40 + hash(i + 40) * 90;
		const r = 70 + hash(i + 50) * 50;
		blot(c, 'shade', px + 10, py + 8, r, 0.06 + 0.16 * k);
		blot(c, 'lit', px, py, r * 0.85, 0.05 + 0.14 * k);
	}
}

function scoreCards(c: Ctx, s: SmokeOff, t: number) {
	const lead = Math.max(s.total('haze'), s.total('you'), s.total('ember'));
	(['haze', 'you', 'ember'] as Who[]).forEach((w, i) => {
		const x = 134 + i * 78, y = 6;
		const now = s.who === w && (s.phase === 'buddy' || s.phase === 'wait' || s.phase === 'hold' || s.phase === 'blow');
		hudPlate(c, x - 37, y, 74, 32, 6, now ? 0.95 : 0);
		if (!now) {
			c.strokeStyle = 'rgba(216,210,196,0.14)';
			c.lineWidth = 0.6;
			c.beginPath();
			c.moveTo(x - 31, y);
			c.lineTo(x + 37, y);
			c.lineTo(x + 31, y + 32);
			c.lineTo(x - 37, y + 32);
			c.closePath();
			c.stroke();
		}
		if (w === 'you') {
			c.save();
			c.translate(x - 24, y + 17);
			c.scale(0.5, 0.5);
			abscarHead(c);
			c.restore();
		} else buddyHead(c, w, x - 24, y + 18, 7.5, 'ok', t);
		c.textBaseline = 'alphabetic';
		hudText(c, NAME[w], x - 13, y + 11, 6.5, TAG[w], 'left', 800);
		fireText(c, String(s.total(w)), x - 13, y + 26, 13, 'left', now);
		// a dot per round
		for (let r = 0; r < SMOKE_ROUNDS; r++) {
			const v = s.scores[w][r];
			c.fillStyle = v === undefined ? 'rgba(216,210,196,0.16)' : v === 0 ? '#ff5a3a' : v >= 90 ? WF.fire3 : TAG[w];
			c.beginPath();
			c.arc(x + 14 + r * 6.5, y + 23, 2.2, 0, Math.PI * 2);
			c.fill();
		}
		if (lead > 0 && s.total(w) === lead) {
			c.fillStyle = memoGrad(c, `crown-${x}`, () => lg(c, 0, y + 4, 0, y + 13, [[0, WF.scoreTop], [0.5, WF.gold], [1, '#a8741a']]));
			c.strokeStyle = 'rgba(70,40,6,0.6)';
			c.lineWidth = 0.6;
			c.beginPath();
			c.moveTo(x + 16, y + 13);
			c.lineTo(x + 16, y + 6);
			c.lineTo(x + 20, y + 9.5);
			c.lineTo(x + 23, y + 4.5);
			c.lineTo(x + 26, y + 9.5);
			c.lineTo(x + 30, y + 6);
			c.lineTo(x + 30, y + 13);
			c.closePath();
			c.fill();
			c.stroke();
		}
	});
}

/** just Abscar's chrome skull (for the score plate) */
function abscarHead(c: Ctx) {
	c.fillStyle = chromeGrad(c, -12, 11);
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(-10, 2);
	c.bezierCurveTo(-13, -15, 13, -15, 10, 2);
	c.lineTo(7, 5);
	c.lineTo(7, 11);
	c.lineTo(-7, 11);
	c.lineTo(-7, 5);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#120808';
	c.beginPath();
	c.ellipse(-4.5, -1.5, 3.6, 4, 0.15, 0, Math.PI * 2);
	c.ellipse(4.5, -1.5, 3.6, 4, -0.15, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ff3a20';
	c.beginPath();
	c.arc(-4.5, -1, 1.7, 0, Math.PI * 2);
	c.arc(4.5, -1, 1.7, 0, Math.PI * 2);
	c.fill();
}

function lungMeter(c: Ctx, s: SmokeOff) {
	const r = Math.min(SMOKE_ROUNDS - 1, s.round);
	const x = 452, y0 = 52, hh = 150;
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.roundRect(x - 13, y0 - 6, 28, hh + 16, 14);
	c.fill();
	c.fillStyle = memoGrad(c, 'lung-case', () => lg(c, x - 14, 0, x + 14, 0, [[0, '#3e3a2e'], [0.5, '#24231c'], [1, '#141614']]));
	c.beginPath();
	c.roundRect(x - 14, y0 - 8, 28, hh + 16, 14);
	c.fill();
	c.strokeStyle = 'rgba(255,196,60,0.7)';
	c.lineWidth = 0.7;
	c.stroke();
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.roundRect(x - 8, y0, 16, hh, 8);
	c.fill();
	// the green band stays green: it's where you let go
	c.fillStyle = 'rgba(94,196,106,0.85)';
	c.fillRect(x - 8, y0 + hh * (1 - ZONE_MID[r] - ZONE_HALF[r]), 16, hh * ZONE_HALF[r] * 2);
	c.fillStyle = 'rgba(200,255,200,0.35)';
	c.fillRect(x - 8, y0 + hh * (1 - ZONE_MID[r] - ZONE_HALF[r]), 16, 0.8);
	c.fillStyle = WF.red;
	c.beginPath();
	c.roundRect(x - 8, y0, 16, 6, [8, 8, 0, 0]);
	c.fill();
	const l = Math.min(1, s.lung);
	if (l > 0) {
		c.fillStyle = l >= 1 ? lg(c, 0, y0 + hh, 0, y0, [[0, WF.redHot], [1, WF.red]]) : memoGrad(c, 'lung-fill', () => lg(c, x - 5, 0, x + 5, 0, [[0, '#f4ecdc'], [0.6, '#cfcabc'], [1, '#8a9a9c']]));
		c.beginPath();
		c.roundRect(x - 5, y0 + hh * (1 - l), 10, hh * l, 5);
		c.fill();
		c.fillStyle = WF.hotEdge;
		c.fillRect(x - 12, y0 + hh * (1 - l) - 1, 24, 2);
	}
	c.textBaseline = 'alphabetic';
	hudText(c, 'LUNGS', x, y0 + hh + 20, 7.5, WF.hudText, 'center', 800);
}

export function drawSmokeOff(c: Ctx, s: SmokeOff, pw: number, ph: number) {
	const moving = motionOK();
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	const t = s.t;
	const tt = moving ? t : 0;
	const backSc = Math.max(pw / BW, ph / BH);
	const key = Math.round(backSc * 100);
	const painted = drawBackdrop(c, 'smoke-room', BW, BH);
	const back = painted ? null : baked(`smoke-back-${key}`, BW, BH, backSc, (d) => (roomBack(d), couchBack(d)));
	if (back) c.drawImage(back, 0, 0, BW, BH);
	else if (!painted) (roomBack(c), couchBack(c));
	// the painted room has its own stove fire, window and sofa: the seats move onto its cushions
	const seat = painted ? PAINTED_SEAT : SEAT;
	const seatY = painted ? PAINTED_SEAT_Y : SEAT_Y;
	if (!painted) {
	// the stove's fire and its warm light, a smoke column outside the window
	const { x, foot } = STOVE;
	fireGlow(c, x, foot - 22, 110, 0.32 + 0.06 * Math.sin(tt * 9));
	c.save();
	c.beginPath();
	c.roundRect(x - 10, foot - 28, 20, 14, 2);
	c.clip();
	flame(c, x, foot - 14, 18, 14, tt, 4);
	c.restore();
	sparks(c, x - 10, 90, 20, 70, t, 5, 9, moving);
	c.save();
	c.beginPath();
	c.rect(196, 34, 88, 84);
	c.clip();
	smokeColumn(c, 262, 112, 80, t, 2, moving, 5);
	c.restore();
	} else {
		// the painted stove's fire flickers a little
		fireGlow(c, 52, 160, 90, 0.18 + 0.06 * Math.sin(tt * 9));
	}

	const pullOf = (w: Who) => {
		if (s.who !== w || s.phase === 'intro' || s.phase === 'result') return 0;
		if (w === 'you') return s.phase === 'hold' ? s.lung : 0;
		return s.cloud ? 0 : Math.min(1, s.turnT / 0.9);
	};
	const moodOf = (w: 'haze' | 'ember') => {
		if (s.phase === 'result') return s.won ? 'sad' : s.total(w) >= Math.max(s.total('haze'), s.total('ember')) ? 'smug' : 'ok';
		if (s.cloud?.who === w) return s.cloud.n >= 80 ? 'smug' : 'blow';
		return 'ok';
	};
	for (const w of ['haze', 'ember'] as const) {
		const p = pullOf(w);
		buddySitting(c, w, seat[w], seatY + Math.sin(t * 2 + seat[w]) * 0.8, 1.15, { mood: moodOf(w), hold: p > 0, lean: -p * 0.06, t });
	}
	abscarSitting(c, seat.you, seatY, pullOf('you'), s.coughing, t);
	// the painted coffee table goes in front of their legs again
	const room = painted ? miniPic('smoke-room') : null;
	if (room) {
		const k = room.naturalWidth / BW;
		const [tx, ty, tw, th] = PAINTED_TABLE;
		c.drawImage(room, tx * k, ty * k, tw * k, th * k, tx, ty, tw, th);
	}
	const front = painted ? null : baked(`smoke-front-${key}`, BW, BH, backSc, couchFront);
	if (front) c.drawImage(front, 0, 0, BW, BH);
	else if (!painted) couchFront(c);
	// the haze thickens round by round
	const done = s.scores.haze.length + s.scores.ember.length + s.scores.you.length;
	roomHaze(c, Math.min(1, done / (SMOKE_ROUNDS * 3)), tt);
	if (s.cloud) cloud(c, s.cloud.who, s.cloud.n, s.cloud.t);
	roomGrade(c, BW, BH);
	roomGrain(c, pw, ph, moving);

	// HUD
	scoreCards(c, s, t);
	c.textBaseline = 'alphabetic';
	fireText(c, 'SMOKE-OFF', 12, 21, 12, 'left');
	hudText(c, `ROUND ${Math.min(SMOKE_ROUNDS, s.round + 1)} / ${SMOKE_ROUNDS}`, 12, 34, 7.5, WF.hudText, 'left', 800);
	if (s.phase === 'wait' || s.phase === 'hold' || (s.phase === 'blow' && s.cloud?.who === 'you')) lungMeter(c, s);

	const pill = (text: string, a = 1) => {
		c.font = `800 9px ${WF_FONT}`;
		const tw = c.measureText(text).width + 22;
		c.globalAlpha = a;
		hintPlate(c, 240 - tw / 2, 251, tw, 16);
		hudText(c, text, 240, 262.5, 9, '#f2e6c8', 'center', 800);
		c.globalAlpha = 1;
	};
	if (s.phase === 'intro') wfBanner(c, 240, 92, 'SMOKE-OFF!', 'BIGGEST CLOUDS WIN · 3 ROUNDS', 'gold', Math.min(1, s.t * 4), 20, 150);
	else if (s.phase === 'wait') pill('YOUR HIT: HOLD TO BREATHE IN · LET GO IN THE GREEN', 0.75 + Math.sin(t * 6) * 0.25);
	else if (s.phase === 'hold') pill('…HOLD IT… LET GO IN THE GREEN');
	else if (s.phase === 'result') wfBanner(c, 240, 100, s.won ? 'CLOUD KING!' : 'OUT-SMOKED!', s.won ? 'SUPER SPEED + FIRE BULLETS + FULL HOLK' : '', s.won ? 'gold' : 'fail', Math.min(1, s.turnT * 4), 20, 150);
}

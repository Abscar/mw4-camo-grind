/**
 * The drawings for Customize your character's gear (outfit.ts), painted on the Madness figures by painter.ts in the
 * figure's own frame: feet at (0, 0), y up is negative, +x = the way they face; the head's middle is (1.2, -82), the
 * collar about y -71. Our own drawings after the BurgiShop / BurgiDrip vibe; no logos.
 * `part`: 'back' is painted behind the body, 'neck' over the chest (before the head), 'head' = hair, face, hat over the head.
 * 2026-11-30, war-film look (ritningar/art-style/STILGUIDE.md), to match the figures (painter.ts): every piece is lit from
 * the upper LEFT of the world (the warm side mixed towards the low sun, the far side into a teal shadow), whichever way
 * the figure faces; a soft dark edge instead of a black outline; the gold, chains and blade get a chrome-like shine.
 */
import type { Look, Pose } from './painter.ts';
import { WF, WF_FONT, mix, toneOf } from './warfilm.ts';
import { FIG_PARTS, FIG_PX } from './figParts.ts';
import { PARTS as ENDO_PARTS } from './endoPic.ts';
import { drawGearPic } from './outfitPics.ts';

type Ctx = CanvasRenderingContext2D;

const EDGE = 'rgba(10,14,14,0.45)';
const CX = 1.2;
const CY = -82;

function rgb(h: string): [number, number, number] {
	const n = parseInt(h.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** k > 0 lightens, k < 0 darkens */
function tone(h: string, k: number): string {
	if (h[0] !== '#') return h;
	const [r, g, b] = rgb(h);
	const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
	return `rgb(${f(r)},${f(g)},${f(b)})`;
}
/** the piece's middle along x while it is painted (gradients are centred there): the head for hair, face and hats */
let SX = CX;
const litOf = (col: string) => mix(toneOf(col, 0.1), WF.warm, 0.3);
const shadeOf = (col: string) => mix(toneOf(col, -0.14), WF.cool, 0.42);
/** unit vector towards the light (the upper left of the WORLD) in the canvas's current local space, so a mirrored or
 *  rotated piece is still lit from the world's left (same sum as painter.ts) */
function lightDir(c: Ctx): [number, number] {
	const m = c.getTransform();
	const det = m.a * m.d - m.b * m.c || 1;
	const wx = -1, wy = -0.5;
	const lx = (m.d * wx - m.c * wy) / det, ly = (-m.b * wx + m.a * wy) / det;
	const l = Math.hypot(lx, ly) || 1;
	return [lx / l, ly / l];
}
/**
 * Fill the current path lit from the light: warm side → base → teal side, across the piece (y0..y1 tall, centred on
 * cx, about hw wide each way), then the soft edge.
 */
function fillShade(c: Ctx, col: string, y0: number, y1: number, edge = true, cx = SX, hw = 0) {
	const [lx, ly] = lightDir(c);
	const r = Math.max((y1 - y0) / 2, hw, 3);
	const cy = (y0 + y1) / 2;
	const g = c.createLinearGradient(cx + lx * r, cy + ly * r, cx - lx * r, cy - ly * r);
	g.addColorStop(0, litOf(col));
	g.addColorStop(0.45, col);
	g.addColorStop(1, shadeOf(col));
	c.fillStyle = g;
	c.fill();
	if (edge) {
		c.strokeStyle = EDGE;
		c.lineWidth = 0.5;
		c.stroke();
	}
}
/** a thin shine on metal / gold: a light streak towards the light, a warm fire reflex on the far side */
function shine(c: Ctx, x0: number, y0: number, x1: number, y1: number) {
	const [lx, ly] = lightDir(c);
	c.save();
	c.lineCap = 'round';
	c.strokeStyle = 'rgba(255,250,240,0.75)';
	c.lineWidth = 0.45;
	c.beginPath();
	c.moveTo(x0 + lx * 0.6, y0 + ly * 0.6);
	c.lineTo(x1 + lx * 0.6, y1 + ly * 0.6);
	c.stroke();
	c.strokeStyle = 'rgba(255,138,58,0.5)';
	c.lineWidth = 0.35;
	c.beginPath();
	c.moveTo(x0 - lx * 0.9, y0 - ly * 0.9);
	c.lineTo(x1 - lx * 0.9, y1 - ly * 0.9);
	c.stroke();
	c.restore();
}
function ell(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
	c.beginPath();
	c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}

/** a little burger (the pendant, the backpack, the cap): centre x, y and width w */
function burger(c: Ctx, x: number, y: number, w: number, bun = '#d08a3a') {
	const h = w * 0.78;
	// bottom bun
	rr(c, x - w / 2, y + h * 0.18, w, h * 0.26, h * 0.12);
	fillShade(c, bun, y + h * 0.18, y + h * 0.44, true, x, w / 2);
	// patty
	rr(c, x - w * 0.53, y + h * 0.02, w * 1.06, h * 0.2, h * 0.1);
	fillShade(c, '#5a3418', y, y + h * 0.22, true, x, w / 2);
	// cheese drips + lettuce
	c.fillStyle = '#e0a83a';
	c.beginPath();
	c.moveTo(x - w * 0.5, y + h * 0.02);
	for (let i = 0; i <= 4; i++) c.lineTo(x - w * 0.5 + (w * i) / 4, y + h * (i % 2 ? 0.14 : 0.02));
	c.lineTo(x + w * 0.5, y - h * 0.02);
	c.lineTo(x - w * 0.5, y - h * 0.02);
	c.fill();
	c.strokeStyle = '#6a9a3a';
	c.lineWidth = Math.max(0.6, h * 0.08);
	c.beginPath();
	for (let i = 0; i <= 6; i++) c.lineTo(x - w * 0.54 + (w * 1.08 * i) / 6, y - h * 0.05 + (i % 2 ? h * 0.05 : 0));
	c.stroke();
	// top bun dome + seeds
	c.beginPath();
	c.moveTo(x - w * 0.52, y - h * 0.08);
	c.quadraticCurveTo(x - w * 0.5, y - h * 0.62, x, y - h * 0.62);
	c.quadraticCurveTo(x + w * 0.5, y - h * 0.62, x + w * 0.52, y - h * 0.08);
	c.closePath();
	fillShade(c, bun, y - h * 0.62, y - h * 0.08, true, x, w / 2);
	c.fillStyle = '#f2e6c8';
	for (const [sx, sy] of [[-0.22, -0.4], [0.05, -0.48], [0.25, -0.32], [-0.05, -0.26]] as const) ell(c, x + sx * w, y + sy * h, w * 0.04, h * 0.03, 0.4), c.fill();
}

// ---------- hats ----------

function hat(c: Ctx, id: string, col: string, t: number) {
	const top = CY - 7.6; // the top of a plain head
	switch (id) {
		case 'o-hat-burger':
			burger(c, CX + 0.4, top + 1.6, 15.4, col);
			break;
		case 'o-hat-snap': {
			// a flat-brim snapback, brim forward, a small "B" on the front panel
			c.beginPath();
			c.moveTo(CX - 7.4, top + 4.4);
			c.quadraticCurveTo(CX - 7.6, top - 4.2, CX + 0.4, top - 4.4);
			c.quadraticCurveTo(CX + 8, top - 4, CX + 7.8, top + 4.2);
			c.closePath();
			fillShade(c, col, top - 4.4, top + 4.4);
			rr(c, CX + 4.5, top + 3, 9.6, 1.6, 0.8);
			fillShade(c, tone(col, -0.35), top + 3, top + 4.6);
			c.fillStyle = '#ece4d2';
						c.font = `700 4.6px ${WF_FONT}`;
			c.textAlign = 'center';
			c.fillText('B', CX + 3.4, top + 2.2);
			c.fillStyle = tone(col, -0.5);
			ell(c, CX + 0.4, top - 4, 1.1, 0.6);
			c.fill();
			break;
		}
		case 'o-hat-beanie': {
			c.beginPath();
			c.moveTo(CX - 7.3, top + 3.6);
			c.quadraticCurveTo(CX - 7.4, top - 6, CX + 0.4, top - 6.2);
			c.quadraticCurveTo(CX + 8.2, top - 6, CX + 7.8, top + 3.6);
			c.closePath();
			fillShade(c, col, top - 6.2, top + 3.6);
			// ribbed cuff
			rr(c, CX - 7.8, top + 1.4, 16.2, 3.6, 1.4);
			fillShade(c, tone(col, -0.2), top + 1.4, top + 5);
			c.strokeStyle = tone(col, -0.45);
			c.lineWidth = 0.4;
			for (let x = -6.6; x < 8; x += 1.6) {
				c.beginPath();
				c.moveTo(CX + x, top + 1.8);
				c.lineTo(CX + x, top + 4.6);
				c.stroke();
			}
			// pom-pom
			ell(c, CX + 0.4, top - 7, 2.6, 2.4);
			fillShade(c, '#f4f1ea', top - 9.4, top - 4.6);
			break;
		}
		case 'o-hat-chef': {
			rr(c, CX - 6.6, top - 1, 14, 5.4, 1);
			fillShade(c, col, top - 1, top + 4.4);
			for (const [x, y, r] of [[-4.4, -5.4, 4.2], [4.8, -5.6, 4.4], [0.4, -8.6, 5]] as const) {
				ell(c, CX + x, top + y, r, r * 0.92);
				fillShade(c, col, top + y - r, top + y + r);
			}
			c.strokeStyle = tone(col, -0.25);
			c.lineWidth = 0.4;
			c.beginPath();
			c.moveTo(CX - 2.6, top - 0.6);
			c.lineTo(CX - 2.2, top + 4);
			c.moveTo(CX + 3, top - 0.6);
			c.lineTo(CX + 3.2, top + 4);
			c.stroke();
			break;
		}
		case 'o-hat-crown': {
			// a gold crown with a leaf in front, gems on the band
			c.beginPath();
			c.moveTo(CX - 7, top + 3.4);
			c.lineTo(CX - 7.6, top - 5);
			c.lineTo(CX - 4, top - 1.4);
			c.lineTo(CX - 1.6, top - 7.4);
			c.lineTo(CX + 1.2, top - 1.6);
			c.lineTo(CX + 4, top - 7.6);
			c.lineTo(CX + 6.2, top - 1.4);
			c.lineTo(CX + 8.6, top - 5);
			c.lineTo(CX + 8, top + 3.4);
			c.closePath();
			fillShade(c, col, top - 7.6, top + 3.4);
			rr(c, CX - 7.2, top + 0.6, 15.4, 2.8, 0.8);
			fillShade(c, tone(col, -0.15), top + 0.6, top + 3.4);
			for (const [x, gc] of [[-4.4, '#a8322a'], [0.6, '#3a6a8a'], [5.4, '#a8322a']] as const) {
				ell(c, CX + x, top + 2, 0.9, 0.9);
				c.fillStyle = gc;
				c.fill();
				c.fillStyle = 'rgba(255,240,230,0.7)';
				c.fillRect(CX + x - 0.5, top + 1.3, 0.4, 0.4);
			}
			shine(c, CX - 6, top + 1, CX + 7, top + 1);
			leaf(c, CX + 1.2, top - 4.6, 4.2);
			break;
		}
		case 'o-hat-fries': {
			// a red fry box, fries sticking up out of it
			for (const [x, h, a] of [[-4.6, 6, -0.25], [-2.6, 8, -0.1], [-0.4, 9, 0], [1.8, 8.4, 0.08], [4, 7.4, 0.2], [6, 5.6, 0.32]] as const) {
				c.save();
				c.translate(CX + x, top - 2);
				c.rotate(a);
				rr(c, -0.9, -h, 1.8, h + 2, 0.4);
				fillShade(c, '#e0b04a', -h, 2, false, 0, 1);
				c.restore();
			}
			c.beginPath();
			c.moveTo(CX - 7.6, top - 3);
			c.lineTo(CX + 9.4, top - 3);
			c.lineTo(CX + 8, top + 4.4);
			c.lineTo(CX - 6.6, top + 4.4);
			c.closePath();
			fillShade(c, col, top - 3, top + 4.4);
			c.fillStyle = 'rgba(236,228,210,0.85)';
			c.beginPath();
			c.moveTo(CX - 3, top + 4.4);
			c.quadraticCurveTo(CX + 0.9, top - 2, CX + 4.8, top + 4.4);
			c.lineTo(CX + 3.6, top + 4.4);
			c.quadraticCurveTo(CX + 0.9, top + 0.2, CX - 1.8, top + 4.4);
			c.fill();
			break;
		}
		case 'o-hat-bucket': {
			c.beginPath();
			c.moveTo(CX - 6.6, top + 3);
			c.quadraticCurveTo(CX - 6.4, top - 4.6, CX + 0.6, top - 4.8);
			c.quadraticCurveTo(CX + 7.6, top - 4.6, CX + 7.4, top + 3);
			c.closePath();
			fillShade(c, col, top - 4.8, top + 3);
			c.beginPath();
			c.moveTo(CX - 7, top + 2);
			c.lineTo(CX + 8, top + 2);
			c.lineTo(CX + 12, top + 6);
			c.quadraticCurveTo(CX + 0.6, top + 4, CX - 11, top + 6);
			c.closePath();
			fillShade(c, tone(col, -0.1), top + 2, top + 6);
			c.strokeStyle = tone(col, -0.4);
			c.lineWidth = 0.4;
			c.beginPath();
			c.moveTo(CX - 6.4, top + 0.8);
			c.lineTo(CX + 7.2, top + 0.8);
			c.stroke();
			break;
		}
		case 'o-hat-ranch': {
			// a wide-brim ranch hat with a dented crown and a band
			c.beginPath();
			c.moveTo(CX - 5.4, top + 1.6);
			c.quadraticCurveTo(CX - 6.4, top - 7.4, CX - 2, top - 7);
			c.quadraticCurveTo(CX + 0.6, top - 5, CX + 3, top - 7);
			c.quadraticCurveTo(CX + 7.6, top - 7.6, CX + 6.6, top + 1.6);
			c.closePath();
			fillShade(c, col, top - 7.6, top + 1.6);
			rr(c, CX - 5.6, top - 0.6, 12.4, 1.8, 0.4);
			c.fillStyle = '#1a1210';
			c.fill();
			c.beginPath();
			c.moveTo(CX - 13, top - 1);
			c.quadraticCurveTo(CX - 10, top + 3.4, CX + 0.6, top + 2.6);
			c.quadraticCurveTo(CX + 11, top + 3.4, CX + 14, top - 1.2);
			c.quadraticCurveTo(CX + 10, top + 1, CX + 0.6, top + 0.8);
			c.quadraticCurveTo(CX - 9, top + 1, CX - 13, top - 1);
			c.closePath();
			fillShade(c, tone(col, -0.05), top - 1.2, top + 3.4);
			break;
		}
		case 'o-hat-top': {
			// a tall top hat with a ketchup-red band and a tiny burger pin
			rr(c, CX - 5, top - 13, 12.4, 15, 1.2);
			fillShade(c, col, top - 13, top + 2);
			c.fillStyle = 'rgba(255,230,200,0.12)';
			c.fillRect(CX - 3.6, top - 12, 1.4, 13);
			rr(c, CX - 5, top - 2.6, 12.4, 2.6, 0.4);
			c.fillStyle = '#8a2a22';
			c.fill();
			burger(c, CX + 4.6, top - 1.4, 3.2);
			ell(c, CX + 1.2, top + 2.2, 10.4, 1.9);
			fillShade(c, tone(col, 0.08), top + 0.4, top + 4);
			break;
		}
		case 'o-hat-halo': {
			const bob = Math.sin(t * 2.4) * 0.8;
			c.save();
			c.shadowColor = col;
			c.shadowBlur = 6;
			c.strokeStyle = col;
			c.lineWidth = 1.4;
			ell(c, CX + 0.4, top - 4.6 + bob, 6.6, 1.8);
			c.stroke();
			c.restore();
			break;
		}
	}
}

/** a seven-blade leaf, the BurgiShop's favourite plant */
function leaf(c: Ctx, x: number, y: number, s: number, col = '#5a9a3a') {
	c.save();
	c.translate(x, y);
	c.fillStyle = col;
	c.strokeStyle = tone(col, -0.6);
	c.lineWidth = 0.3;
	for (const a of [0, -0.55, 0.55, -1.1, 1.1, -1.6, 1.6]) {
		const len = s * (1 - Math.abs(a) * 0.28);
		c.save();
		c.rotate(a);
		c.beginPath();
		c.moveTo(0, 0);
		c.quadraticCurveTo(len * 0.22, -len * 0.5, 0, -len);
		c.quadraticCurveTo(-len * 0.22, -len * 0.5, 0, 0);
		c.fill();
		c.stroke();
		c.restore();
	}
	c.restore();
}

// ---------- face ----------

function face(c: Ctx, id: string, col: string, t: number) {
	const ey = CY - 1; // the eye line
	switch (id) {
		case 'o-face-shades': {
			c.strokeStyle = '#141418';
			c.lineWidth = 0.7;
			c.beginPath();
			c.moveTo(CX - 5.4, ey - 1.6);
			c.lineTo(CX + 1, ey - 1.4);
			c.stroke();
			rr(c, CX - 1, ey - 2.4, 9.4, 3.6, 1.6);
			const g = c.createLinearGradient(0, ey - 2.4, 0, ey + 1.2);
			g.addColorStop(0, tone(col, 0.35));
			g.addColorStop(1, col);
			c.fillStyle = g;
			c.fill();
			c.strokeStyle = EDGE;
			c.lineWidth = 0.4;
			c.stroke();
			// the low sun in the lens, a warm fire reflex at its bottom
			c.fillStyle = 'rgba(255,230,190,0.6)';
			c.fillRect(CX + 0.4, ey - 1.8, 2.2, 0.6);
			c.fillStyle = 'rgba(255,138,58,0.45)';
			c.fillRect(CX + 4, ey + 0.2, 3, 0.45);
			break;
		}
		case 'o-face-pixel': {
			// chunky 8-bit shades
			c.fillStyle = col;
			const px = 1.2;
			const rows = ['XXXXXXXX', '.XXX.XXX', '..X...X.'];
			rows.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) if (row[i] === 'X') c.fillRect(CX - 1.4 + i * px, ey - 2.2 + j * px, px + 0.05, px + 0.05);
			});
			c.fillRect(CX - 5.6, ey - 2.2, 4.4, 0.8);
			c.fillStyle = '#ffffff';
			c.fillRect(CX + 0.9, ey - 1, px * 0.8, px * 0.8);
			c.fillRect(CX + 5.7, ey - 1, px * 0.8, px * 0.8);
			break;
		}
		case 'o-face-visor': {
			c.save();
			c.shadowColor = col;
			c.shadowBlur = 5 + Math.sin(t * 4) * 1.5;
			rr(c, CX - 5.6, ey - 2.4, 14.4, 3.4, 1.6);
			c.globalAlpha = 0.8;
			c.fillStyle = col;
			c.fill();
			c.restore();
			c.fillStyle = 'rgba(255,255,255,0.6)';
			c.fillRect(CX + 1, ey - 1.9, 6, 0.6);
			break;
		}
		case 'o-face-bandana': {
			c.beginPath();
			c.moveTo(CX - 5.8, ey + 1.6);
			c.lineTo(CX + 8.2, ey + 1.4);
			c.quadraticCurveTo(CX + 7.6, ey + 6.4, CX + 2.4, ey + 9.4);
			c.quadraticCurveTo(CX - 3.4, ey + 6.4, CX - 5.8, ey + 1.6);
			c.closePath();
			fillShade(c, col, ey + 1.4, ey + 9.4);
			c.fillStyle = 'rgba(236,228,210,0.75)';
			for (const [x, y] of [[0, 3.4], [4, 3.2], [2.2, 5.8], [-2.6, 3.6], [5.6, 5]] as const) {
				ell(c, CX + x, ey + y, 0.5, 0.5);
				c.fill();
			}
			// the knot at the back
			c.beginPath();
			c.moveTo(CX - 5.6, ey + 1.8);
			c.lineTo(CX - 9, ey + 4.6);
			c.lineTo(CX - 7.4, ey + 5.4);
			c.closePath();
			fillShade(c, tone(col, -0.15), ey + 1.8, ey + 5.4);
			break;
		}
		case 'o-face-mask': {
			c.beginPath();
			c.moveTo(CX - 1, ey - 3.4);
			c.quadraticCurveTo(CX + 8.6, ey - 3.6, CX + 8.4, ey + 2);
			c.quadraticCurveTo(CX + 7.8, ey + 7.8, CX + 1, ey + 7.6);
			c.quadraticCurveTo(CX - 2.4, ey + 2, CX - 1, ey - 3.4);
			c.closePath();
			fillShade(c, col, ey - 3.6, ey + 7.8);
			// eye glass
			ell(c, CX + 4.6, ey - 0.6, 2.2, 1.8);
			c.fillStyle = 'rgba(150,190,190,0.7)';
			c.fill();
			c.strokeStyle = 'rgba(10,14,14,0.7)';
			c.lineWidth = 0.5;
			c.stroke();
			// filter can
			c.save();
			c.translate(CX + 8.4, ey + 5);
			c.rotate(0.5);
			rr(c, -1.6, -2.4, 4.4, 4.8, 1.2);
			fillShade(c, tone(col, -0.25), -2.4, 2.4, true, 0.6);
			c.restore();
			// strap
			c.strokeStyle = '#1e1e1a';
			c.lineWidth = 0.9;
			c.beginPath();
			c.moveTo(CX - 1, ey - 1);
			c.lineTo(CX - 6, ey - 2.4);
			c.stroke();
			break;
		}
		case 'o-face-clown': {
			ell(c, CX + 7.6, ey + 2.2, 1.9, 1.9);
			const g = c.createRadialGradient(CX + 7, ey + 1.6, 0.2, CX + 7.6, ey + 2.2, 2);
			g.addColorStop(0, tone(col, 0.5));
			g.addColorStop(1, col);
			c.fillStyle = g;
			c.fill();
			break;
		}
		case 'o-face-monocle': {
			c.strokeStyle = tone(col, -0.3);
			c.lineWidth = 1.1;
			ell(c, CX + 4, ey, 2.5, 2.5);
			c.stroke();
			c.strokeStyle = col;
			c.lineWidth = 0.7;
			c.stroke();
			c.fillStyle = 'rgba(200,235,255,0.28)';
			c.fill();
			c.fillStyle = 'rgba(255,255,255,0.75)';
			ell(c, CX + 3.2, ey - 1, 0.7, 0.45, -0.5);
			c.fill();
			// the chain down to the collar
			c.strokeStyle = col;
			c.lineWidth = 0.35;
			c.setLineDash([0.6, 0.5]);
			c.beginPath();
			c.moveTo(CX + 4.4, ey + 2.5);
			c.quadraticCurveTo(CX + 6, ey + 7, CX + 2.4, ey + 11);
			c.stroke();
			c.setLineDash([]);
			break;
		}
		case 'o-face-beard': {
			// a big full beard from ear to ear, with a moustache
			c.beginPath();
			c.moveTo(CX - 4.6, ey + 0.2);
			c.quadraticCurveTo(CX - 4, ey + 7, CX + 0.4, ey + 10.6);
			c.quadraticCurveTo(CX + 4, ey + 13.4, CX + 7.4, ey + 9.6);
			c.quadraticCurveTo(CX + 8.6, ey + 6.6, CX + 7.6, ey + 3.4);
			c.quadraticCurveTo(CX + 5, ey + 5.4, CX + 2.6, ey + 3.8);
			c.quadraticCurveTo(CX + 0.4, ey + 2, CX - 1.4, ey - 0.4);
			c.closePath();
			fillShade(c, col, ey, ey + 12);
			c.strokeStyle = tone(col, -0.45);
			c.lineWidth = 0.35;
			for (const [x, y] of [[0, 5], [2.4, 8], [4.6, 9.6], [6.4, 7.4], [-2, 3.4]] as const) {
				c.beginPath();
				c.moveTo(CX + x, ey + y);
				c.lineTo(CX + x + 0.4, ey + y + 2.2);
				c.stroke();
			}
			c.fillStyle = tone(col, -0.15);
			c.beginPath();
			c.moveTo(CX + 2.6, ey + 3.6);
			c.quadraticCurveTo(CX + 5.4, ey + 2.2, CX + 8.6, ey + 3.8);
			c.quadraticCurveTo(CX + 6, ey + 5, CX + 2.6, ey + 3.6);
			c.fill();
			break;
		}
		case 'o-face-stache': {
			c.fillStyle = col;
			c.beginPath();
			c.moveTo(CX + 5.2, ey + 3.4);
			c.quadraticCurveTo(CX + 3, ey + 2.6, CX + 1.6, ey + 3.8);
			c.quadraticCurveTo(CX + 0.6, ey + 5.6, CX - 0.8, ey + 4.2);
			c.quadraticCurveTo(CX + 0.6, ey + 6.4, CX + 2.6, ey + 4.8);
			c.quadraticCurveTo(CX + 4.6, ey + 4.2, CX + 5.4, ey + 4.6);
			c.quadraticCurveTo(CX + 6.6, ey + 4.2, CX + 8, ey + 4.8);
			c.quadraticCurveTo(CX + 9.6, ey + 5.8, CX + 9.8, ey + 4);
			c.quadraticCurveTo(CX + 8.6, ey + 4.6, CX + 7.6, ey + 3.6);
			c.quadraticCurveTo(CX + 6.4, ey + 2.8, CX + 5.2, ey + 3.4);
			c.fill();
			break;
		}
	}
}

// ---------- neck ----------

const NECK_Y = -71;

function chain(c: Ctx, col: string, dip: number, w: number, thick: number) {
	c.strokeStyle = tone(col, -0.45);
	c.lineWidth = thick + 0.6;
	c.beginPath();
	c.moveTo(-5.4, NECK_Y);
	c.quadraticCurveTo(0, NECK_Y + dip * 2 - 2, 5.4, NECK_Y);
	c.stroke();
	c.strokeStyle = col;
	c.lineWidth = thick;
	c.setLineDash(w ? [w, w * 0.5] : []);
	c.stroke();
	// the links catch the light on the top of the curve, the fire low on the far side
	c.strokeStyle = 'rgba(255,250,235,0.55)';
	c.lineWidth = Math.max(0.3, thick * 0.35);
	c.beginPath();
	c.moveTo(-5, NECK_Y - thick * 0.25);
	c.quadraticCurveTo(-1.5, NECK_Y + dip * 2 - 2 - thick * 0.3, 1, NECK_Y + dip - 1);
	c.stroke();
	c.setLineDash([]);
}

function neck(c: Ctx, id: string, col: string, t: number) {
	switch (id) {
		case 'o-neck-burger':
			chain(c, col, 8, 0.9, 0.9);
			burger(c, 0, NECK_Y + 9.6, 5.4);
			break;
		case 'o-neck-cuban':
			chain(c, col, 5.6, 1.6, 2);
			c.fillStyle = 'rgba(255,255,255,0.7)';
			ell(c, -2, NECK_Y + 4, 0.6, 0.4);
			c.fill();
			break;
		case 'o-neck-ice': {
			chain(c, col, 6, 1.4, 1.8);
			// a diamond pendant and sparkles that twinkle
			c.beginPath();
			c.moveTo(0, NECK_Y + 8.4);
			c.lineTo(2.6, NECK_Y + 11);
			c.lineTo(0, NECK_Y + 15);
			c.lineTo(-2.6, NECK_Y + 11);
			c.closePath();
			fillShade(c, col, NECK_Y + 8.4, NECK_Y + 15, true, 0, 2.6);
			c.fillStyle = 'rgba(255,255,255,0.8)';
			c.fillRect(-0.4, NECK_Y + 9.6, 0.8, 2.6);
			const spots = [[-3.6, 3.4], [3.2, 4.2], [1.6, 12]] as const;
			spots.forEach(([sx, sy], i) => {
				const k = (Math.sin(t * 4 + i * 2.1) + 1) / 2;
				c.strokeStyle = 'rgba(255,255,255,' + (0.3 + k * 0.7).toFixed(2) + ')';
				c.lineWidth = 0.35;
				const r = 0.8 + k * 0.9;
				c.beginPath();
				c.moveTo(sx - r, NECK_Y + sy);
				c.lineTo(sx + r, NECK_Y + sy);
				c.moveTo(sx, NECK_Y + sy - r);
				c.lineTo(sx, NECK_Y + sy + r);
				c.stroke();
			});
			break;
		}
		case 'o-neck-leaf':
			chain(c, '#d8dce2', 9, 0, 0.5);
			leaf(c, 0, NECK_Y + 13, 4.6, col);
			break;
		case 'o-neck-kicks': {
			// two sneakers hung round the neck by their laces
			const sway = Math.sin(t * 2) * 0.5;
			c.strokeStyle = '#d8d4c6';
			c.lineWidth = 0.5;
			c.beginPath();
			c.moveTo(-5.4, NECK_Y);
			c.lineTo(-4 + sway, NECK_Y + 10);
			c.moveTo(5.4, NECK_Y);
			c.lineTo(4 + sway, NECK_Y + 12);
			c.stroke();
			for (const [x, y] of [[-4 + sway, NECK_Y + 10], [4 + sway, NECK_Y + 12]] as const) {
				c.beginPath();
				c.moveTo(x - 2.6, y);
				c.lineTo(x + 1, y);
				c.quadraticCurveTo(x + 3.6, y + 2, x + 3.4, y + 4.4);
				c.lineTo(x - 2.8, y + 4.4);
				c.closePath();
				fillShade(c, col, y, y + 4.4, true, x, 3);
				c.fillStyle = '#e0dccf';
				c.fillRect(x - 2.8, y + 3.4, 6.2, 1);
				c.fillStyle = '#9a3a2a';
				c.fillRect(x - 1.4, y + 1.4, 2.6, 0.7);
			}
			break;
		}
		case 'o-neck-scarf': {
			rr(c, -6.6, NECK_Y - 3.4, 13.2, 4.4, 2);
			fillShade(c, col, NECK_Y - 3.4, NECK_Y + 1, true, 0, 6.6);
			c.beginPath();
			c.moveTo(2, NECK_Y);
			c.lineTo(5.8, NECK_Y);
			c.lineTo(6.6 + Math.sin(t * 3) * 0.5, NECK_Y + 13);
			c.lineTo(3, NECK_Y + 12.4);
			c.closePath();
			fillShade(c, tone(col, -0.08), NECK_Y, NECK_Y + 13, true, 4.4, 2);
			c.strokeStyle = tone(col, -0.4);
			c.lineWidth = 0.4;
			for (const y of [NECK_Y + 9, NECK_Y + 10.6]) {
				c.beginPath();
				c.moveTo(3, y);
				c.lineTo(6.4, y + 0.3);
				c.stroke();
			}
			break;
		}
	}
}

// ---------- back ----------

function back(c: Ctx, id: string, col: string, p: Pose) {
	const sway = p.limp ? 0 : Math.max(-1, Math.min(1, (-p.vx * p.facing) / 250));
	const t = p.t;
	switch (id) {
		case 'o-back-cape': {
			const s = sway * 6;
			c.beginPath();
			c.moveTo(-10.5, -72);
			c.lineTo(10.5, -72);
			c.quadraticCurveTo(13, -50, 14 + s, -28);
			c.quadraticCurveTo(0 + s, -24, -14 + s * 1.5, -28);
			c.quadraticCurveTo(-13, -50, -10.5, -72);
			c.closePath();
			fillShade(c, tone(col, -0.15), -72, -26, true, 0, 14);
			// the cloth's folds: a lit crease and a teal one
			c.strokeStyle = 'rgba(255,215,160,0.18)';
			c.lineWidth = 0.6;
			c.beginPath();
			c.moveTo(-5, -70);
			c.quadraticCurveTo(-6 + s * 0.4, -50, -7 + s, -29);
			c.stroke();
			c.strokeStyle = 'rgba(14,34,40,0.3)';
			c.beginPath();
			c.moveTo(4, -70);
			c.quadraticCurveTo(5 + s * 0.4, -50, 7 + s, -28);
			c.stroke();
			break;
		}
		case 'o-back-pack':
			c.save();
			c.translate(-13.5, -58);
			c.rotate(-0.12);
			burger(c, 0, 0, 13, col);
			c.restore();
			break;
		case 'o-back-jet': {
			for (const x of [-15, -10]) {
				// a soda cup with lid + straw, a flame under it
				const fl = 5 + Math.sin(t * 30 + x) * 1.6;
				c.beginPath();
				c.moveTo(x - 1.6, -46);
				c.lineTo(x + 1.6, -46);
				c.lineTo(x, -46 + fl);
				c.closePath();
				c.fillStyle = 'rgba(255,90,26,0.9)';
				c.fill();
				c.beginPath();
				c.moveTo(x - 0.8, -46);
				c.lineTo(x + 0.8, -46);
				c.lineTo(x, -46 + fl * 0.6);
				c.closePath();
				c.fillStyle = 'rgba(255,216,90,0.95)';
				c.fill();
				c.beginPath();
				c.moveTo(x - 2.8, -66);
				c.lineTo(x + 2.8, -66);
				c.lineTo(x + 2.2, -47);
				c.lineTo(x - 2.2, -47);
				c.closePath();
				fillShade(c, col, -66, -47, true, x, 2.8);
				c.fillStyle = 'rgba(236,228,210,0.85)';
				c.fillRect(x - 2.6, -60, 5.1, 1.4);
				rr(c, x - 3.2, -67.4, 6.4, 1.8, 0.8);
				fillShade(c, '#e8e2d2', -67.4, -65.6, true, x, 3.2);
				c.strokeStyle = '#d8b048';
				c.lineWidth = 0.9;
				c.beginPath();
				c.moveTo(x + 0.6, -67);
				c.lineTo(x + 1.6, -72);
				c.stroke();
			}
			break;
		}
		case 'o-back-wings': {
			const flap = p.limp ? 0 : Math.sin(t * 3) * 0.08 + (p.onGround ? 0 : Math.sin(t * 14) * 0.18);
			for (const [k, dim] of [[1, -0.12], [0.82, 0]] as const) {
				c.save();
				c.translate(-4, -66);
				c.rotate(-flap * k);
				c.scale(k, k);
				c.beginPath();
				c.moveTo(0, 0);
				c.quadraticCurveTo(-12, -22, -30, -24);
				c.quadraticCurveTo(-27, -16, -29, -12);
				c.quadraticCurveTo(-24, -8, -26, -2);
				c.quadraticCurveTo(-20, 2, -21, 8);
				c.quadraticCurveTo(-12, 8, -10, 14);
				c.quadraticCurveTo(-4, 8, 0, 0);
				c.closePath();
				fillShade(c, tone(col, dim), -24, 14, true, -15, 15);
				c.strokeStyle = tone(col, -0.3);
				c.lineWidth = 0.4;
				for (const [x, y] of [[-26, -12], [-22, -2], [-17, 7]] as const) {
					c.beginPath();
					c.moveTo(-3, -1);
					c.lineTo(x, y);
					c.stroke();
				}
				c.restore();
			}
			break;
		}
		case 'o-back-sword': {
			c.save();
			c.translate(-2, -62);
			c.rotate(-0.85);
			rr(c, -2, -1.6, 34, 3.2, 1.4);
			fillShade(c, col, -1.6, 1.6, true, 15, 17);
			shine(c, 0, -0.9, 30, -0.9);
			c.fillStyle = '#b8923a';
			c.fillRect(-3.4, -3, 1.6, 6);
			rr(c, -12, -1.2, 8.8, 2.4, 0.8);
			fillShade(c, '#1a1210', -1.2, 1.2, true, -7.6, 4.4);
			c.strokeStyle = '#b8923a';
			c.lineWidth = 0.4;
			for (let x = -11; x < -4; x += 1.6) {
				c.beginPath();
				c.moveTo(x, -1.2);
				c.lineTo(x + 0.8, 1.2);
				c.stroke();
			}
			c.restore();
			break;
		}
		case 'o-back-grill': {
			// a little kettle grill strapped on, smoke curling up from the lid
			c.save();
			c.translate(-14, -58);
			c.strokeStyle = '#6a6e76';
			c.lineWidth = 0.9;
			c.beginPath();
			c.moveTo(-3.6, 4);
			c.lineTo(-5, 14);
			c.moveTo(3.6, 4);
			c.lineTo(5, 14);
			c.moveTo(0, 5);
			c.lineTo(0, 13);
			c.stroke();
			c.beginPath();
			c.ellipse(0, 0, 7, 6, 0, 0, Math.PI);
			c.closePath();
			fillShade(c, col, 0, 6, true, 0, 7);
			c.beginPath();
			c.ellipse(0, -0.4, 7, 5.6, 0, Math.PI, Math.PI * 2);
			c.closePath();
			fillShade(c, tone(col, 0.12), -6, 0, true, 0, 7);
			c.fillStyle = '#c8ccd2';
			c.fillRect(-0.9, -7.6, 1.8, 1.6);
			c.fillStyle = 'rgba(255,120,40,0.7)';
			c.fillRect(-6, -0.8, 12, 0.9);
			for (let i = 0; i < 3; i++) {
				const k = (t * 0.6 + i / 3) % 1;
				c.fillStyle = 'rgba(70,66,60,' + (0.4 * (1 - k)).toFixed(2) + ')';
				ell(c, Math.sin((t + i) * 2) * 1.6, -9 - k * 14, 1.4 + k * 2.4, 1.2 + k * 2);
				c.fill();
			}
			c.restore();
			break;
		}
		case 'o-back-quiver': {
			c.save();
			c.translate(-9, -56);
			c.rotate(-0.35);
			for (const [x, h] of [[-2.4, 7], [-0.8, 9], [0.8, 8], [2.4, 6.4]] as const) {
				rr(c, x - 0.7, -14 - h, 1.4, h + 2, 0.3);
				fillShade(c, '#e0b04a', -14 - h, -12, false, x, 0.7);
			}
			rr(c, -3.6, -14, 7.2, 22, 1.6);
			fillShade(c, col, -14, 8, true, 0, 3.6);
			c.fillStyle = 'rgba(236,228,210,0.8)';
			c.fillRect(-3.4, -8, 6.8, 1.2);
			c.restore();
			break;
		}
	}
}

// ---------- hair (the Barbershop's cuts) ----------

/** a close-cropped layer over the top and back of the head; thick = how far it stands off the scalp */
function crop(c: Ctx, col: string, thick: number) {
	c.beginPath();
	c.moveTo(CX + 6.4, CY - 3);
	c.quadraticCurveTo(CX + 5.8, CY - 8.4 - thick, CX + 0.2, CY - 8.2 - thick);
	c.quadraticCurveTo(CX - 7 - thick * 0.6, CY - 7.8 - thick, CX - 7 - thick * 0.5, CY + 1.6);
	c.lineTo(CX - 5.2, CY + 1.8);
	c.quadraticCurveTo(CX - 5.2, CY - 5.6, CX + 0.2, CY - 6.2);
	c.quadraticCurveTo(CX + 4.4, CY - 6, CX + 6.4, CY - 3);
	c.closePath();
	fillShade(c, col, CY - 9 - thick, CY + 2);
}
function hair(c: Ctx, id: string, col: string, t: number) {
	switch (id) {
		case 'o-hair-buzz': {
			crop(c, col, 0.6);
			c.fillStyle = tone(col, 0.25);
			for (let i = 0; i < 14; i++) {
				const a = Math.PI * (0.9 + (i / 13) * 1.15);
				ell(c, CX + Math.cos(a) * 6.6, CY - 1.6 + Math.sin(a) * 7, 0.25, 0.25);
				c.fill();
			}
			break;
		}
		case 'o-hair-fade': {
			crop(c, tone(col, 0.35), 0.4);
			c.beginPath();
			c.moveTo(CX - 4.6, CY - 6.6);
			c.quadraticCurveTo(CX - 4.8, CY - 11.4, CX + 0.6, CY - 11.6);
			c.quadraticCurveTo(CX + 6.4, CY - 11.6, CX + 6.8, CY - 5.6);
			c.quadraticCurveTo(CX + 1, CY - 7.6, CX - 4.6, CY - 6.6);
			c.closePath();
			fillShade(c, col, CY - 11.6, CY - 5.6);
			break;
		}
		case 'o-hair-slick': {
			c.beginPath();
			c.moveTo(CX + 6.8, CY - 4.6);
			c.quadraticCurveTo(CX + 6.4, CY - 10.8, CX - 0.4, CY - 10.4);
			c.quadraticCurveTo(CX - 8.6, CY - 9.4, CX - 8, CY - 0.4);
			c.lineTo(CX - 6.4, CY + 2);
			c.lineTo(CX - 5.4, CY - 4);
			c.quadraticCurveTo(CX - 1, CY - 7.6, CX + 6.8, CY - 4.6);
			c.closePath();
			fillShade(c, col, CY - 10.8, CY + 2);
			c.strokeStyle = 'rgba(255,235,205,0.3)';
			c.lineWidth = 0.4;
			for (const k of [0, 1.4, 2.8]) {
				c.beginPath();
				c.moveTo(CX + 5.4 - k * 0.3, CY - 7.4 - k * 0.6);
				c.quadraticCurveTo(CX - 1, CY - 9.6 - k * 0.2, CX - 6.4, CY - 4 - k);
				c.stroke();
			}
			break;
		}
		case 'o-hair-mohawk': {
			crop(c, '#2a2422', 0.2);
			c.beginPath();
			c.moveTo(CX + 5.6, CY - 5.8);
			const pts = [[4.4, -15], [2.4, -9.2], [0.6, -17], [-1.4, -9.4], [-3.6, -16.4], [-4.8, -8.6], [-7.2, -13.6], [-6.8, -4]] as const;
			for (const [x, y] of pts) c.lineTo(CX + x, CY + y);
			c.quadraticCurveTo(CX - 1, CY - 9.6, CX + 5.6, CY - 5.8);
			c.closePath();
			fillShade(c, col, CY - 17, CY - 4);
			break;
		}
		case 'o-hair-spikes': {
			c.beginPath();
			const n = 9;
			for (let i = 0; i <= n; i++) {
				const a = Math.PI * (0.98 + (i / n) * 1.04);
				const r = i % 2 ? 7.2 : 13;
				const x = CX + Math.cos(a) * r * 0.95;
				const y = CY - 2 + Math.sin(a) * r;
				if (i === 0) c.moveTo(x, y);
				else c.lineTo(x, y);
			}
			c.lineTo(CX + 6.6, CY - 2.6);
			c.quadraticCurveTo(CX, CY - 7.6, CX - 6.4, CY - 1);
			c.closePath();
			fillShade(c, col, CY - 15, CY);
			break;
		}
		case 'o-hair-bun': {
			crop(c, col, 1);
			ell(c, CX - 2.2, CY - 11.6, 3.4, 3);
			fillShade(c, col, CY - 14.6, CY - 8.6);
			c.fillStyle = '#8a3a2a';
			c.fillRect(CX - 3.8, CY - 9.6, 3.4, 1.1);
			break;
		}
		case 'o-hair-afro': {
			// a big round afro; the face stays clear
			c.save();
			c.beginPath();
			c.rect(CX - 40, CY - 40, 80, 80);
			c.rect(CX - 1.6, CY - 4, 30, 30);
			c.clip('evenodd');
			ell(c, CX - 1.4, CY - 6.4, 11, 10);
			fillShade(c, col, CY - 16.4, CY + 3.6);
			c.fillStyle = tone(col, 0.18);
			for (let i = 0; i < 16; i++) {
				const a = i * 2.4;
				ell(c, CX - 1.4 + Math.cos(a) * (3 + (i % 4) * 2), CY - 6.4 + Math.sin(a) * (3 + (i % 4) * 1.8), 0.9, 0.9);
				c.fill();
			}
			c.restore();
			break;
		}
		case 'o-hair-mullet': {
			crop(c, col, 1.2);
			c.beginPath();
			c.moveTo(CX - 7.4, CY - 2);
			c.quadraticCurveTo(CX - 9.4, CY + 6, CX - 7.6, CY + 12.6);
			c.quadraticCurveTo(CX - 5, CY + 10.4, CX - 2.6, CY + 11.6);
			c.quadraticCurveTo(CX - 4, CY + 6, CX - 4.6, CY + 1);
			c.closePath();
			fillShade(c, col, CY - 2, CY + 12.6);
			break;
		}
		case 'o-hair-dreads': {
			crop(c, col, 1.4);
			c.lineCap = 'round';
			const sw = Math.sin(t * 2) * 0.6;
			for (const [x0, y0, len] of [[-6.6, -4, 15], [-5, -6.4, 17], [-3, -7.6, 14], [-7.2, -1, 13], [-1, -8.6, 12]] as const) {
				c.strokeStyle = tone(col, -0.3);
				c.lineWidth = 2.2;
				c.beginPath();
				c.moveTo(CX + x0, CY + y0);
				c.quadraticCurveTo(CX + x0 - 2.4, CY + y0 + len * 0.55, CX + x0 - 1.2 + sw, CY + y0 + len);
				c.stroke();
				c.strokeStyle = tone(col, 0.15);
				c.lineWidth = 1.2;
				c.stroke();
			}
			c.lineCap = 'butt';
			break;
		}
		case 'o-hair-gold': {
			c.beginPath();
			c.moveTo(CX - 6.6, CY - 1);
			c.lineTo(CX - 6.4, CY - 15.6);
			c.lineTo(CX + 6.6, CY - 15.6);
			c.lineTo(CX + 6.6, CY - 4);
			c.quadraticCurveTo(CX + 0.4, CY - 7, CX - 4.8, CY - 4);
			c.lineTo(CX - 5, CY + 0.6);
			c.closePath();
			fillShade(c, col, CY - 15.6, CY, true, CX, 6.6);
			c.fillStyle = 'rgba(255,248,225,0.55)';
			c.fillRect(CX - 5.4, CY - 15, 11, 0.8);
			const k = (t * 0.5) % 1;
			c.fillStyle = 'rgba(255,255,255,0.35)';
			c.fillRect(CX - 6 + k * 12, CY - 15, 1.2, 9);
			break;
		}
	}
}

/** paint the look's gear for one part of the drawing order */
// ---------- fitting the head gear to the painted heads (2026-12-02, the user: "alla cosmeticsen sitter konstigt på gubben") ----------
// The gear was drawn for the old drawn head (middle (1.2, -82), radius 7.6). The squad / Abscar now have GPT-painted heads
// (figPic.ts / endoPic.ts) that are bigger or smaller and sit a bit differently, so the head gear is moved and scaled
// onto each painted head: hats sit on its top, face pieces and hair on its chin line. FIT nudges what the picture box
// can't know (a tall hairdo, a helmet), tuned by eye; [dx, dy, scale] in world units.

export interface HeadBox {
	cx: number;
	top: number;
	chin: number;
	w: number;
}
const REF: HeadBox = { cx: CX, top: -91, chin: -74.4, w: 15.2 };
const FIT: Partial<Record<string, { hat?: [number, number, number]; face?: [number, number, number] }>> = {
	// his picture's head includes the tall wizard hat: the eyes sit low in it
	ingman: { hat: [0, 4, 1], face: [0.5, 5, 0.8] },
	lars: { face: [0, 1.5, 1] },
	// the endo skull's picture box runs a little above the chrome dome
	endo: { hat: [0, 1.5, 1] },
	phillestar: { face: [0, 0.8, 1] }
};
const BOX = new Map<string, HeadBox>();
/** the eye line, as a share of the head's height from its top */
const EYE = 0.49;

/** the painted head's box for this look (null = the old drawn head, no change) */
export function headBoxOf(L: Look, fig: boolean, endo: boolean): HeadBox | null {
	if (endo && L.endo) {
		let b = BOX.get('endo');
		if (!b) {
			const q = ENDO_PARTS.head;
			const k = 1 / 14;
			// the endo head picture runs down into the neck: its chin is ~70 % of the way from the top to the neck joint
			const top = -82.6 + (q.y - q.a[1]) * k;
			const neck = -82.6 + (q.b[1] - q.a[1]) * k;
			b = { cx: 1.4 + (q.x + q.w / 2 - q.a[0]) * k - 0.6, top, chin: top + (neck - top) * 0.7, w: q.w * k };
			BOX.set('endo', b);
		}
		return b;
	}
	if (!fig || !L.pic) return null;
	let b = BOX.get(L.pic);
	if (!b) {
		const q = (FIG_PARTS as Record<string, { parts: Record<string, { x: number; y: number; w: number; h: number; a: readonly number[] }> }>)[L.pic]?.parts.head;
		if (!q) return null;
		const k = 1 / FIG_PX;
		const ay = -74 + 0.8;
		b = { cx: CX + (q.x + q.w / 2 - q.a[0]) * k, top: ay + (q.y - q.a[1]) * k, chin: ay + (q.y + q.h - q.a[1]) * k, w: q.w * k };
		BOX.set(L.pic, b);
	}
	return b;
}

function fitTo(c: Ctx, box: HeadBox | null, slot: 'hat' | 'face' | 'hair', key: string) {
	if (!box) return;
	const f = FIT[key]?.[slot === 'hat' ? 'hat' : 'face'] ?? [0, 0, 1];
	if (slot === 'hat') {
		const s = Math.max(0.8, Math.min(1.15, box.w / REF.w)) * f[2];
		c.translate(box.cx + f[0], box.top + f[1]);
		c.scale(s, s);
		c.translate(-REF.cx, -REF.top);
	} else {
		// face pieces and hair: the eye line (about half way down the head) and the head's height
		const h = box.chin - box.top;
		const H = REF.chin - REF.top;
		const s = Math.max(0.75, Math.min(1.3, h / H)) * f[2];
		c.translate(box.cx + f[0], box.top + h * EYE + f[1]);
		c.scale(s, s);
		c.translate(-REF.cx, -(REF.top + H * EYE));
	}
}

export function paintGear(c: Ctx, L: Look, part: 'back' | 'neck' | 'head', p: Pose, box: HeadBox | null = null) {
	const gear = L.gear;
	if (!gear) return;
	const one = (slot: 'hair' | 'hat' | 'face' | 'neck' | 'back', draw: (id: string, col: string) => void) => {
		const w = gear[slot];
		if (!w) return;
		c.save();
		if (slot === 'hat' || slot === 'face' || slot === 'hair') fitTo(c, box, slot, L.endo ? 'endo' : (L.pic ?? ''));
		c.translate(w.x, w.y);
		SX = slot === 'neck' || slot === 'back' ? 0 : CX;
		// the GPT-painted piece once it has loaded (outfitPics.ts), else the old drawing
		if (!drawGearPic(c, w.id, w.col)) draw(w.id, w.col);
		c.restore();
	};
	if (part === 'back') one('back', (id, col) => back(c, id, col, p));
	else if (part === 'neck') one('neck', (id, col) => neck(c, id, col, p.t));
	else {
		one('hair', (id, col) => hair(c, id, col, p.t));
		one('face', (id, col) => face(c, id, col, p.t));
		one('hat', (id, col) => hat(c, id, col, p.t));
	}
}

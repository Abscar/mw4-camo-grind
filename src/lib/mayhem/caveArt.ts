/**
 * The Cave's look (2026-11-29; caveMap.ts / cave.ts). All our own drawings:
 *  - the rock: drawn once per 320 px square of the world into a small picture (moss on every floor, roots and
 *    stalactites under every ceiling, a rim of light on the edges, the cave's back wall behind the open parts);
 *  - cracked rock, hard rock, mine planks, ore boulders, glowing mushrooms, camps (campfire, furnace, workbench),
 *    the pickaxe and headlamp on their stones, the loot sack, the mine lift and the crystal;
 *  - the dark: everything outside a light is dim, the pitch-black part nearly black; your lamp, campfires,
 *    mushrooms, the crystal, muzzle flashes and explosions light it up.
 */
import type { Mayhem, Platform } from './engine.ts';
import { CAVE_Y0, COLS, ROWS, T, isRock } from './caveMap.ts';
import { WF, WF_FONT, fireGlow, flame, litCol, mix, shadeCol, sideGrad } from './warfilm.ts';
import { cavePic, caveVersion, warmCave, type CaveProp } from './cavePics.ts';

type Ctx = CanvasRenderingContext2D;
const CH = 320;
/** world size of one repeat of the painted pictures (2026-12-09, GPT): rock + back wall, moss / ceiling strips, cracked rock */
const ROCK_S = 256;
const STRIP_S = 320;
const CRACK_S = 160;
/** where the moss strip sits on a floor (share of its height above the floor line) and on a ceiling (share above) */
const MOSS_UP = 0.22;
const CEIL_UP = 0.3;
let warmed = false;

/** a picture as a repeating fill, `s` world px per repeat, anchored at the world's 0,0 */
function pat(c: Ctx, img: HTMLImageElement, s: number): CanvasPattern | null {
	const p = c.createPattern(img, 'repeat');
	if (!p) return null;
	p.setTransform(new DOMMatrix().scale(s / img.naturalWidth, s / img.naturalWidth));
	return p;
}

/** the painted rock square (rock + back wall + moss + ceilings); the light on the edges stays in code */
function paintedChunk(c: Ctx, d: Parameters<typeof isRock>[0], c0: number, r0: number, n: number, rock: HTMLImageElement, wall: HTMLImageElement) {
	const rk = (cc: number, rr: number) => isRock(d, cc, rr);
	const rp = pat(c, rock, ROCK_S), wp = pat(c, wall, ROCK_S);
	const moss = cavePic('moss'), ceil = cavePic('ceil');
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			const X = cc * T, Y = CAVE_Y0 + r * T;
			c.fillStyle = (rk(cc, r) ? rp : wp) ?? '#1c2322';
			c.fillRect(X - 0.5, Y - 0.5, T + 1, T + 1);
		}
	// a soft shadow on the back wall right under a ceiling and beside a wall (depth)
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			if (rk(cc, r - 1)) {
				const g = c.createLinearGradient(0, Y, 0, Y + 26);
				g.addColorStop(0, 'rgba(4,8,9,0.55)');
				g.addColorStop(1, 'rgba(4,8,9,0)');
				c.fillStyle = g;
				c.fillRect(X, Y, T, 26);
			}
			if (rk(cc - 1, r)) {
				const g = c.createLinearGradient(X, 0, X + 18, 0);
				g.addColorStop(0, 'rgba(4,8,9,0.45)');
				g.addColorStop(1, 'rgba(4,8,9,0)');
				c.fillStyle = g;
				c.fillRect(X, Y, 18, T);
			}
		}
	// light on the rock's edges: warm on the left faces, teal on the right faces, a lit rim on floors
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (!rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			if (!rk(cc - 1, r)) {
				const g = c.createLinearGradient(X, 0, X + 8, 0);
				g.addColorStop(0, 'rgba(255,215,160,0.16)');
				g.addColorStop(1, 'rgba(255,215,160,0)');
				c.fillStyle = g;
				c.fillRect(X, Y, 8, T);
			}
			if (!rk(cc + 1, r)) {
				const g = c.createLinearGradient(X + T, 0, X + T - 10, 0);
				g.addColorStop(0, 'rgba(14,32,38,0.5)');
				g.addColorStop(1, 'rgba(14,32,38,0)');
				c.fillStyle = g;
				c.fillRect(X + T - 10, Y, 10, T);
			}
			if (!rk(cc, r + 1)) {
				const g = c.createLinearGradient(0, Y + T, 0, Y + T - 10);
				g.addColorStop(0, 'rgba(8,10,10,0.55)');
				g.addColorStop(1, 'rgba(8,10,10,0)');
				c.fillStyle = g;
				c.fillRect(X, Y + T - 10, T, 10);
			}
		}
	// the strips: one slice of the painting per tile, picked by world x so the run continues
	const strip = (img: HTMLImageElement, X: number, top: number) => {
		const k = img.naturalWidth / STRIP_S;
		const sx = ((((X % STRIP_S) + STRIP_S) % STRIP_S) * k) | 0;
		const h = (img.naturalHeight / k);
		c.drawImage(img, sx, 0, Math.min(T * k, img.naturalWidth - sx), img.naturalHeight, X, top, T, h);
		return h;
	};
	for (let r = r0 - 3; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (!rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			if (ceil && !rk(cc, r + 1)) {
				const h = ceil.naturalHeight / (ceil.naturalWidth / STRIP_S);
				strip(ceil, X, Y + T - h * CEIL_UP);
			}
		}
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (!rk(cc, r) || rk(cc, r - 1)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			if (moss) {
				const h = moss.naturalHeight / (moss.naturalWidth / STRIP_S);
				strip(moss, X, Y - h * MOSS_UP);
			} else {
				c.fillStyle = '#46512e';
				c.fillRect(X, Y - 1, T, 4);
			}
		}
}
const chunks = new Map<string, HTMLCanvasElement>();
function hash(a: number, b: number) {
	let h = (a * 374761393 + b * 668265263) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** one square of the rock map, drawn at `k` device px per world px */
function chunk(g: Mayhem, i: number, j: number, k: number): HTMLCanvasElement {
	const rock = cavePic('rock'), wall = cavePic('wall');
	const key = `${i},${j},${k},${rock && wall ? caveVersion() : 0}`;
	const hit = chunks.get(key);
	if (hit) {
		chunks.delete(key);
		chunks.set(key, hit);
		return hit;
	}
	const d = g.cave!.def;
	const cv = document.createElement('canvas');
	cv.width = cv.height = Math.ceil(CH * k);
	const c = cv.getContext('2d')!;
	c.scale(k, k);
	const x0 = i * CH, y0 = j * CH;
	c.translate(-x0, -y0);
	const n = CH / T;
	const c0 = Math.floor(x0 / T), r0 = Math.floor((y0 - CAVE_Y0) / T);
	const rk = (cc: number, rr: number) => isRock(d, cc, rr);
	if (rock && wall) {
		paintedChunk(c, d, c0, r0, n, rock, wall);
		chunks.set(key, cv);
		while (chunks.size > 40) chunks.delete(chunks.keys().next().value!);
		return cv;
	}
	// the back wall behind the open parts
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			const v = hash(cc, r);
			c.fillStyle = v < 0.33 ? '#1c2322' : v < 0.66 ? '#1f2625' : '#1a201f';
			c.fillRect(X, Y, T, T);
			// faint layers in the stone
			c.fillStyle = 'rgba(255,255,255,0.025)';
			c.fillRect(X, Y + 10 + v * 20, T, 2);
			if (v > 0.8) {
				c.fillStyle = 'rgba(120,170,160,0.05)';
				c.beginPath();
				c.arc(X + v * 40, Y + hash(r, cc) * 40, 6 + v * 6, 0, Math.PI * 2);
				c.fill();
			}
		}
	// the rock
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (!rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			const v = hash(cc * 3 + 1, r * 7 + 2);
			c.fillStyle = v < 0.5 ? '#322e28' : '#36312a';
			c.fillRect(X - 0.5, Y - 0.5, T + 1, T + 1);
			// pebbles and cracks
			for (let q = 0; q < 3; q++) {
				const a = hash(cc + q * 31, r - q * 17);
				c.fillStyle = a < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,210,0.05)';
				c.beginPath();
				c.ellipse(X + a * T, Y + hash(r + q, cc - q) * T, 3 + a * 5, 2 + a * 3, a * 3, 0, Math.PI * 2);
				c.fill();
			}
		}
	// the edges where rock meets air
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (!rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			const v = hash(cc, r * 5);
			if (!rk(cc, r - 1)) {
				// a floor: a lit rim and moss
				const rg = c.createLinearGradient(0, Y, 0, Y + 9);
				rg.addColorStop(0, '#6a5e48');
				rg.addColorStop(1, 'rgba(106,94,72,0)');
				c.fillStyle = rg;
				c.fillRect(X, Y, T, 9);
				c.fillStyle = '#46512e';
				c.fillRect(X, Y - 1, T, 4);
				c.fillStyle = '#5e6a38';
				for (let q = 0; q < 5; q++) {
					const a = hash(cc * 11 + q, r);
					c.beginPath();
					c.ellipse(X + a * T, Y + 1, 4 + a * 4, 2.4, 0, Math.PI, 0);
					c.fill();
				}
				// grass blades
				c.strokeStyle = '#76804a';
				c.lineWidth = 1;
				for (let q = 0; q < 4; q++) {
					const a = hash(r * 13 + q, cc);
					c.beginPath();
					c.moveTo(X + a * T, Y);
					c.lineTo(X + a * T + (a - 0.5) * 4, Y - 3 - a * 4);
					c.stroke();
				}
				// a moss tuft hanging over an edge
				if (!rk(cc - 1, r)) {
					c.fillStyle = '#46512e';
					c.fillRect(X - 2, Y, 3, 10 + v * 10);
				}
				if (!rk(cc + 1, r)) {
					c.fillStyle = '#3a4428';
					c.fillRect(X + T - 1, Y, 3, 8 + v * 12);
				}
			}
			if (!rk(cc, r + 1)) {
				// a ceiling: a dark lip, roots and a stalactite now and then
				const yb = Y + T;
				c.fillStyle = '#1e1b17';
				c.fillRect(X, yb - 4, T, 4);
				if (v > 0.55) {
					c.fillStyle = sideGrad(c, X + 8 + v * 10, X + 20 + v * 10, '#3e382f');
					c.beginPath();
					c.moveTo(X + 8 + v * 10, yb);
					c.lineTo(X + 14 + v * 10, yb + 10 + v * 14);
					c.lineTo(X + 20 + v * 10, yb);
					c.fill();
				}
				c.strokeStyle = 'rgba(96,110,66,0.55)';
				c.lineWidth = 1;
				for (let q = 0; q < 2; q++) {
					const a = hash(cc + q * 7, r * 3);
					if (a < 0.4) continue;
					c.beginPath();
					c.moveTo(X + a * T, yb);
					c.quadraticCurveTo(X + a * T + 4, yb + 8, X + a * T - 1, yb + 6 + a * 14);
					c.stroke();
				}
			}
			if (!rk(cc - 1, r)) {
				c.fillStyle = 'rgba(255,215,160,0.09)';
				c.fillRect(X, Y, 3, T);
			}
			if (!rk(cc + 1, r)) {
				c.fillStyle = 'rgba(14,32,38,0.4)';
				c.fillRect(X + T - 4, Y, 4, T);
			}
		}
	chunks.set(key, cv);
	while (chunks.size > 40) chunks.delete(chunks.keys().next().value!);
	return cv;
}

/** the cave behind everything: a far, dark wall that moves slower than you */
export function drawCaveBack(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number) {
	const gr = c.createLinearGradient(0, cy, 0, cy + vh);
	gr.addColorStop(0, '#0f1616');
	gr.addColorStop(1, '#070a0a');
	c.fillStyle = gr;
	c.fillRect(cx - 2, cy - 2, vw + 4, vh + 4);
	if (!warmed) {
		warmed = true;
		warmCave();
	}
	const far = cavePic('far');
	if (far) {
		// the painted far cavern: a bit taller than the view, slides slower than you (sideways and a little up/down)
		const h = vh * 1.25, w = (far.naturalWidth / far.naturalHeight) * h;
		const ox = cx * 0.62, oy = Math.max(0, Math.min(h - vh, (cy - CAVE_Y0) * 0.06));
		const top = cy - oy;
		for (let x = cx - (((ox % w) + w) % w); x < cx + vw; x += w) c.drawImage(far, x - 0.5, top, w + 1, h);
		return;
	}
	// far rock pillars (parallax)
	const px = cx * 0.55;
	c.fillStyle = '#141c1b';
	for (let i = Math.floor(px / 120) - 1; i < (px + vw) / 120 + 1; i++) {
		const v = hash(i, 9);
		const x = cx + i * 120 - px + v * 40;
		c.beginPath();
		c.moveTo(x, cy - 10);
		c.lineTo(x + 30 + v * 30, cy - 10);
		c.lineTo(x + 22 + v * 20, cy + vh * (0.35 + v * 0.3));
		c.lineTo(x + 10, cy + vh * (0.3 + v * 0.25));
		c.fill();
		c.beginPath();
		c.moveTo(x + 40, cy + vh + 10);
		c.lineTo(x + 52 + v * 26, cy + vh * (0.62 + v * 0.2));
		c.lineTo(x + 80 + v * 30, cy + vh + 10);
		c.fill();
	}
	void g;
}

/** the rock squares in view */
export function drawCaveRock(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number, scale: number) {
	const k = Math.min(2.5, Math.max(1, Math.round(scale * 2) / 2));
	for (let j = Math.floor((cy - 40) / CH); j * CH < cy + vh + 40; j++)
		for (let i = Math.floor((cx - 40) / CH); i * CH < cx + vw + 40; i++) {
			if (i < -1 || i * CH > COLS * T || j * CH < CAVE_Y0 - CH || j * CH > CAVE_Y0 + ROWS * T) continue;
			c.drawImage(chunk(g, i, j, k), i * CH, j * CH, CH, CH);
		}
}

/** cracked rock (the pickaxe's job) and hard rock (the Hardened Pickaxe's), lit from the left like the rest */
export function caveCracked(c: Ctx, b: { id: string; x: number; y: number; w: number; h: number }, hard: boolean, t: number) {
	const pic = cavePic(hard ? 'hard' : 'crack');
	if (pic) {
		// the painted boulders (GPT), anchored to the block so each one looks the same wherever you see it
		const p = pat(c, pic, CRACK_S);
		if (p) {
			p.setTransform(new DOMMatrix().translate(b.x, b.y).scale(CRACK_S / pic.naturalWidth));
			c.save();
			c.beginPath();
			c.rect(b.x, b.y, b.w, b.h);
			c.clip();
			c.fillStyle = p;
			c.fillRect(b.x, b.y, b.w, b.h);
			// the glowing seams breathe: the same painting again, added as light
			c.globalCompositeOperation = 'lighter';
			c.globalAlpha = 0.1 + 0.1 * Math.sin(t * 2.4 + b.x);
			c.fillRect(b.x, b.y, b.w, b.h);
			c.globalCompositeOperation = 'source-over';
			c.globalAlpha = 1;
			// it sits IN the tunnel: a shade along the inner edges, lit from the left
			const e = 7;
			const sh = (x0: number, y0: number, x1: number, y1: number, col: string) => {
				const g = c.createLinearGradient(x0, y0, x1, y1);
				g.addColorStop(0, col);
				g.addColorStop(1, 'rgba(0,0,0,0)');
				return g;
			};
			c.fillStyle = sh(b.x + b.w, 0, b.x + b.w - e * 1.6, 0, 'rgba(8,16,18,0.6)');
			c.fillRect(b.x + b.w - e * 1.6, b.y, e * 1.6, b.h);
			c.fillStyle = sh(0, b.y + b.h, 0, b.y + b.h - e, 'rgba(8,10,10,0.55)');
			c.fillRect(b.x, b.y + b.h - e, b.w, e);
			c.fillStyle = sh(b.x, 0, b.x + e, 0, hard ? 'rgba(180,210,235,0.14)' : 'rgba(255,215,160,0.16)');
			c.fillRect(b.x, b.y, e, b.h);
			c.restore();
			return;
		}
	}
	const base = hard ? '#3e444a' : '#3e372c';
	c.fillStyle = sideGrad(c, b.x, b.x + b.w, base);
	c.fillRect(b.x, b.y, b.w, b.h);
	// stone blocks, each with a lit top-left lip and a teal-shadowed bottom
	for (let y = b.y; y < b.y + b.h; y += 20)
		for (let x = b.x + ((y / 20) % 2) * 10; x < b.x + b.w; x += 20) {
			const w = Math.min(17, b.x + b.w - x - 1), h = Math.min(17, b.y + b.h - y - 1);
			if (w <= 2 || h <= 2) continue;
			c.fillStyle = hard ? 'rgba(170,200,220,0.08)' : 'rgba(255,215,160,0.07)';
			c.fillRect(x + 1, y + 1, w, h);
			c.fillStyle = 'rgba(255,215,160,0.12)';
			c.fillRect(x + 1, y + 1, w, 0.8);
			c.fillStyle = 'rgba(14,32,38,0.3)';
			c.fillRect(x + 1, y + h, w, 1);
		}
	// the cracks, glowing a little so you notice them
	const glow = 0.35 + Math.sin(t * 2.4 + b.x) * 0.15;
	c.strokeStyle = hard ? `rgba(140,190,230,${glow})` : `rgba(255,170,70,${glow})`;
	c.lineWidth = 1.6;
	c.beginPath();
	const n = Math.max(2, Math.round((b.w + b.h) / 50));
	for (let q = 0; q < n; q++) {
		let x = b.x + hash(q, b.w) * b.w, y = b.y + hash(b.h, q) * b.h;
		c.moveTo(x, y);
		for (let s = 0; s < 4; s++) {
			x += (hash(q, s) - 0.5) * 24;
			y += (hash(s, q + 3) - 0.3) * 18;
			c.lineTo(Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, Math.min(b.y + b.h, y)));
		}
	}
	c.stroke();
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.8;
	c.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
	if (hard) {
		// metal-hard: bolts of blue ore in it
		for (let q = 0; q < 4; q++) {
			const ox = b.x + hash(q, 5) * (b.w - 6), oy = b.y + hash(5, q) * (b.h - 6);
			c.fillStyle = sideGrad(c, ox, ox + 5, '#7896b4');
			c.fillRect(ox, oy, 5, 4);
		}
	}
}

/** a mine plank: boards on two beams, ropes up to the ceiling */
export function cavePlank(c: Ctx, p: Platform) {
	c.fillStyle = sideGrad(c, p.x, p.x + p.w, WF.woodDark);
	c.fillRect(p.x, p.y, p.w, 8);
	for (let x = p.x; x < p.x + p.w - 1; x += 20) {
		const w = Math.min(18, p.x + p.w - x - 1);
		c.fillStyle = mix(WF.wood, WF.warm, 0.12);
		c.fillRect(x + 1, p.y, w, 2.6);
		c.fillStyle = 'rgba(30,20,12,0.45)';
		c.fillRect(x + w + 1, p.y, 1, 8);
	}
	c.fillStyle = 'rgba(255,200,130,0.35)';
	c.fillRect(p.x, p.y, p.w, 0.7);
	for (const bx of [p.x + 4, p.x + p.w - 9]) {
		c.fillStyle = sideGrad(c, bx, bx + 5, '#3e2c1a');
		c.fillRect(bx, p.y + 8, 5, 6);
	}
	c.strokeStyle = 'rgba(150,126,92,0.5)';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(p.x + 6, p.y);
	c.lineTo(p.x + 6, p.y - 60);
	c.moveTo(p.x + p.w - 6, p.y);
	c.lineTo(p.x + p.w - 6, p.y - 60);
	c.stroke();
}

function oreBoulder(c: Ctx, x: number, y: number, kind: 'iron' | 'gold', t: number, seed: number) {
	if (prop(c, kind === 'gold' ? 'ore-gold' : 'ore-iron', x, y + 1, 0.9 + hash(seed, 7) * 0.2)) {
		if (kind === 'gold') {
			// a glint that comes and goes (light, on top of the painting)
			const tw = Math.max(0, Math.sin(t * 3 + seed));
			c.fillStyle = `rgba(255,240,190,${tw * 0.9})`;
			c.fillRect(x + 4, y - 17, 1.4, 6);
			c.fillRect(x + 1.7, y - 14.7, 6, 1.4);
		}
		return;
	}
	const g = c.createLinearGradient(x - 18, y - 24, x + 18, y);
	g.addColorStop(0, litCol('#4e4840'));
	g.addColorStop(0.5, '#4a4540');
	g.addColorStop(1, shadeCol('#3e3a36'));
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x - 17, y);
	c.quadraticCurveTo(x - 19, y - 16, x - 6, y - 22);
	c.quadraticCurveTo(x + 8, y - 27, x + 16, y - 14);
	c.quadraticCurveTo(x + 20, y - 4, x + 17, y);
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(255,215,160,0.12)';
	c.beginPath();
	c.ellipse(x - 6, y - 18, 7, 2.6, -0.3, 0, Math.PI * 2);
	c.fill();
	const col = kind === 'gold' ? WF.gold : '#a8623a';
	for (let q = 0; q < 6; q++) {
		const a = hash(seed, q), b = hash(q, seed);
		c.fillStyle = col;
		c.beginPath();
		c.moveTo(x - 12 + a * 24, y - 4 - b * 16);
		c.lineTo(x - 9 + a * 24, y - 7 - b * 16);
		c.lineTo(x - 7 + a * 24, y - 3 - b * 16);
		c.fill();
	}
	if (kind === 'gold') {
		const tw = Math.max(0, Math.sin(t * 3 + seed));
		c.fillStyle = `rgba(255,240,190,${tw})`;
		c.fillRect(x + 4, y - 19, 2, 6);
		c.fillRect(x + 2, y - 17, 6, 2);
	}
}

function shroom(c: Ctx, x: number, y: number, t: number, seed: number) {
	const bob = Math.sin(t * 2 + seed) * 0.6;
	c.save();
	c.globalCompositeOperation = 'lighter';
	const gl = c.createRadialGradient(x, y - 8, 0, x, y - 8, 22);
	gl.addColorStop(0, 'rgba(100,210,180,0.3)');
	gl.addColorStop(1, 'rgba(100,210,180,0)');
	c.fillStyle = gl;
	c.fillRect(x - 22, y - 30, 44, 44);
	c.restore();
	if (prop(c, 'shroom', x, y + 1, 0.85 + hash(seed, 3) * 0.3)) return;
	for (const [dx, h, r] of [
		[-6, 9, 5],
		[3, 13, 6.5],
		[9, 7, 4]
	] as const) {
		c.fillStyle = sideGrad(c, x + dx - 1, x + dx + 1.4, '#c4d0c4');
		c.fillRect(x + dx - 1, y - h, 2.4, h);
		const cg = c.createLinearGradient(x + dx - r, 0, x + dx + r, 0);
		cg.addColorStop(0, '#9ae8d0');
		cg.addColorStop(0.5, '#5cc8a8');
		cg.addColorStop(1, '#2e8a7a');
		c.fillStyle = cg;
		c.beginPath();
		c.ellipse(x + dx + 0.2, y - h + bob, r, r * 0.6, 0, Math.PI, 0);
		c.fill();
		c.fillStyle = 'rgba(240,255,250,0.6)';
		c.fillRect(x + dx - r * 0.4, y - h - r * 0.35 + bob, 1.4, 1.4);
	}
}

function campfire(c: Ctx, x: number, y: number, t: number, lit: boolean) {
	if (cavePic('furnace') && cavePic('furnace-lit') && cavePic('bench') && cavePic('fire')) {
		prop(c, lit ? 'furnace-lit' : 'furnace', x - 52, y + 1);
		prop(c, 'bench', x + 54, y + 1);
		prop(c, 'fire', x, y + 2);
		if (lit) {
			// the furnace mouth breathes, the fire burns (code light and the war film's flame on the painted logs)
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.globalAlpha = 0.25 + Math.sin(t * 9) * 0.12;
			fireGlow(c, x - 52, y - 9, 20, 0.5);
			c.restore();
			fireGlow(c, x, y - 12, 46, 0.32 + 0.06 * Math.sin(t * 11));
			flame(c, x, y - 4, 16, 22, t, 3);
		} else {
			c.fillStyle = 'rgba(255,90,30,0.55)';
			c.fillRect(x - 3, y - 5, 6, 1.6);
		}
		return;
	}
	// the furnace (left): a stone oven with a glowing mouth
	const fx = x - 46;
	c.fillStyle = sideGrad(c, fx - 14, fx + 14, '#4c463e');
	c.fillRect(fx - 14, y - 34, 28, 34);
	for (let r = 0; r < 4; r++)
		for (let q = 0; q < 3; q++) {
			const bx = fx - 13 + q * 9 + (r % 2) * 4, by = y - 33 + r * 8;
			c.fillStyle = q === 0 ? '#625a4e' : q === 1 ? '#585046' : '#4a4640';
			c.fillRect(bx, by, 8, 7);
			c.fillStyle = 'rgba(255,215,160,0.12)';
			c.fillRect(bx, by, 8, 0.8);
		}
	c.fillStyle = sideGrad(c, fx - 4, fx + 4, '#3a342c');
	c.fillRect(fx - 4, y - 46, 8, 12);
	if (lit) {
		const m = c.createLinearGradient(0, y - 14, 0, y - 4);
		m.addColorStop(0, WF.fire3);
		m.addColorStop(1, WF.fire1);
		c.fillStyle = m;
		c.fillRect(fx - 7, y - 14, 14, 10);
		c.globalAlpha = 0.5 + Math.sin(t * 9) * 0.2;
		c.fillStyle = WF.fire3;
		c.fillRect(fx - 5, y - 8, 10, 3);
		c.globalAlpha = 1;
	} else {
		c.fillStyle = '#1a1410';
		c.fillRect(fx - 7, y - 14, 14, 10);
	}
	// the workbench (right): a table with a hammer and a saw
	const bx = x + 44;
	c.fillStyle = sideGrad(c, bx - 16, bx + 16, WF.wood);
	c.fillRect(bx - 16, y - 20, 32, 5);
	c.fillStyle = 'rgba(255,215,160,0.25)';
	c.fillRect(bx - 16, y - 20, 32, 0.7);
	c.fillStyle = WF.woodDark;
	c.fillRect(bx - 14, y - 15, 4, 15);
	c.fillRect(bx + 10, y - 15, 4, 15);
	c.fillStyle = sideGrad(c, bx - 10, bx, '#8a9296');
	c.fillRect(bx - 10, y - 24, 10, 3);
	c.fillStyle = WF.woodDark;
	c.fillRect(bx - 1, y - 24, 3, 4);
	c.fillStyle = '#a8aeb2';
	c.beginPath();
	c.moveTo(bx + 4, y - 21);
	c.lineTo(bx + 14, y - 21);
	c.lineTo(bx + 14, y - 26);
	c.fill();
	// the fire: a ring of stones, logs, the war film's three-layer flame
	for (let q = -2; q <= 2; q++) {
		const sg = c.createLinearGradient(x + q * 7 - 4, 0, x + q * 7 + 4, 0);
		sg.addColorStop(0, '#6a6256');
		sg.addColorStop(1, '#3e3a34');
		c.fillStyle = sg;
		c.beginPath();
		c.ellipse(x + q * 7, y - 2, 4.5, 3.2, 0, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = WF.woodDark;
	c.save();
	c.translate(x, y - 5);
	c.rotate(0.35);
	c.fillRect(-11, -2, 22, 4);
	c.rotate(-0.7);
	c.fillRect(-11, -2, 22, 4);
	c.restore();
	if (!lit) {
		c.fillStyle = 'rgba(255,90,30,0.6)';
		c.fillRect(x - 3, y - 7, 6, 2);
		return;
	}
	fireGlow(c, x, y - 12, 46, 0.32 + 0.06 * Math.sin(t * 11));
	flame(c, x, y - 4, 16, 22, t, 3);
}

/** world width of each painted prop (operator = 85 units = 180 cm; sizes from beställning-prylar.txt) */
const PROP_W: Record<CaveProp, number> = {
	furnace: 40,
	'furnace-lit': 40,
	bench: 56,
	fire: 40,
	lift: 64,
	'ore-iron': 38,
	'ore-gold': 38,
	shroom: 22,
	crystal: 48,
	pick: 28,
	lamp: 26,
	pedestal: 30,
	sack: 24
};
/** a painted prop with its base's middle at x, y (false = not loaded yet: draw the old drawing) */
function prop(c: Ctx, name: CaveProp, x: number, y: number, scale = 1): boolean {
	const img = cavePic(name);
	if (!img) return false;
	const w = PROP_W[name] * scale, h = (img.naturalHeight / img.naturalWidth) * w;
	c.drawImage(img, x - w / 2, y - h, w, h);
	return true;
}

function pickaxe(c: Ctx) {
	c.fillStyle = sideGrad(c, -1.6, 1.6, WF.wood);
	c.fillRect(-1.6, -12, 3.2, 24);
	const g = c.createLinearGradient(0, -17, 0, -7);
	g.addColorStop(0, '#e8ecf0');
	g.addColorStop(0.5, '#8a929a');
	g.addColorStop(1, '#ff9a4a');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(-13, -9);
	c.quadraticCurveTo(0, -17, 13, -9);
	c.lineTo(11, -7);
	c.quadraticCurveTo(0, -12, -11, -7);
	c.fill();
	c.strokeStyle = '#0e0805';
	c.lineWidth = 0.5;
	c.stroke();
}
function headlamp(c: Ctx, t: number) {
	c.strokeStyle = '#3a3f40';
	c.lineWidth = 3;
	c.beginPath();
	c.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
	c.stroke();
	c.fillStyle = sideGrad(c, 6, 13, '#a8a08a');
	c.fillRect(6, -5, 7, 9);
	c.fillStyle = `rgba(255,236,190,${0.7 + Math.sin(t * 5) * 0.3})`;
	c.fillRect(12, -3, 3, 5);
}

/** everything in the cave that isn't rock or a fighter */
export function drawCaveProps(c: Ctx, g: Mayhem, inView: (x0: number, x1: number) => boolean) {
	const cv = g.cave!;
	const d = cv.def;
	const t = g.t;
	// the lift you came down in
	if (inView(d.lift.x - 50, d.lift.x + 50)) {
		const lx = d.lift.x, ly = d.lift.y;
		const cage = cavePic('lift');
		if (cage) {
			// the painted cage; its cables go on up the shaft
			const h = (cage.naturalHeight / cage.naturalWidth) * PROP_W.lift;
			c.strokeStyle = 'rgba(70,66,60,0.9)';
			c.lineWidth = 1.2;
			c.beginPath();
			c.moveTo(lx - 17, ly - h + 6);
			c.lineTo(lx - 17, ly - 400);
			c.moveTo(lx + 17, ly - h + 6);
			c.lineTo(lx + 17, ly - 400);
			c.stroke();
			prop(c, 'lift', lx, ly + 1);
		}
	}
	if (!cavePic('lift') && inView(d.lift.x - 50, d.lift.x + 50)) {
		const lx = d.lift.x, ly = d.lift.y;
		c.strokeStyle = '#5e5a54';
		c.lineWidth = 1.5;
		c.beginPath();
		c.moveTo(lx - 14, ly - 80);
		c.lineTo(lx - 14, ly - 400);
		c.moveTo(lx + 14, ly - 80);
		c.lineTo(lx + 14, ly - 400);
		c.stroke();
		c.strokeStyle = '#7a6a4e';
		c.lineWidth = 3;
		c.strokeRect(lx - 30, ly - 84, 60, 84);
		c.lineWidth = 1.2;
		for (let q = 1; q < 6; q++) {
			c.beginPath();
			c.moveTo(lx - 30 + q * 10, ly - 84);
			c.lineTo(lx - 30 + q * 10, ly);
			c.stroke();
		}
		c.fillStyle = sideGrad(c, lx - 32, lx + 32, '#4a3a22');
		c.fillRect(lx - 32, ly - 4, 64, 4);
		c.fillStyle = 'rgba(255,215,160,0.3)';
		c.fillRect(lx - 32, ly - 4, 64, 0.7);
	}
	for (const cp of d.camps) if (inView(cp.x - 70, cp.x + 70)) campfire(c, cp.x, cp.y, t + cp.x, cv.camps.has(cp.id));
	for (let i = 0; i < d.ores.length; i++) {
		const o = d.ores[i];
		if (!cv.mined.has(o.id) && inView(o.x - 20, o.x + 20)) oreBoulder(c, o.x, o.y, o.kind, t, i + 1);
	}
	for (let i = 0; i < d.shrooms.length; i++) {
		const s = d.shrooms[i];
		if (!cv.picked.has(s.id) && inView(s.x - 20, s.x + 20)) shroom(c, s.x, s.y, t, i);
	}
	for (const it of d.items) {
		if (cv.has(it.id) || !inView(it.x - 30, it.x + 30)) continue;
		// a stone to lie on, a glow, a slow bob
		if (!prop(c, 'pedestal', it.x, it.y + 1)) {
			c.fillStyle = sideGrad(c, it.x - 14, it.x + 14, '#4c463e');
			c.fillRect(it.x - 14, it.y - 10, 28, 10);
		}
		c.save();
		c.globalCompositeOperation = 'lighter';
		const gl = c.createRadialGradient(it.x, it.y - 26, 0, it.x, it.y - 26, 34);
		gl.addColorStop(0, 'rgba(255,200,120,0.45)');
		gl.addColorStop(1, 'rgba(255,200,120,0)');
		c.fillStyle = gl;
		c.fillRect(it.x - 34, it.y - 60, 68, 68);
		c.restore();
		c.save();
		c.translate(it.x, it.y - 26 + Math.sin(t * 2.5) * 3);
		if (!prop(c, it.id === 'pick' ? 'pick' : 'lamp', 0, 8)) {
			if (it.id === 'pick') pickaxe(c);
			else headlamp(c, t);
		}
		c.restore();
	}
	if (cv.sack && inView(cv.sack.x - 20, cv.sack.x + 20)) {
		const s = cv.sack;
		if (!prop(c, 'sack', s.x, s.y + 1)) {
			c.fillStyle = sideGrad(c, s.x - 11, s.x + 11, '#7a6040');
			c.beginPath();
			c.ellipse(s.x, s.y - 9, 11, 9, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#5a3f22';
			c.fillRect(s.x - 4, s.y - 20, 8, 4);
		}
		c.fillStyle = `rgba(232,184,74,${0.6 + Math.sin(t * 6) * 0.4})`;
		c.font = `700 12px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillText('YOUR LOOT', s.x, s.y - 30);
	}
	// the crystal
	const cr = d.crystal;
	if (!cv.crystal && inView(cr.x - 60, cr.x + 60)) {
		const pulse = 0.6 + Math.sin(t * 2.2) * 0.25;
		c.save();
		c.globalCompositeOperation = 'lighter';
		const gl = c.createRadialGradient(cr.x, cr.y - 40, 0, cr.x, cr.y - 40, 90);
		gl.addColorStop(0, `rgba(120,255,200,${0.45 * pulse})`);
		gl.addColorStop(1, 'rgba(120,255,200,0)');
		c.fillStyle = gl;
		c.fillRect(cr.x - 90, cr.y - 130, 180, 180);
		c.restore();
		if (prop(c, 'crystal', cr.x, cr.y + 1)) {
			// it breathes: the same painting again as light
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.globalAlpha = 0.18 * pulse;
			prop(c, 'crystal', cr.x, cr.y + 1);
			c.restore();
		} else {
		c.fillStyle = '#4c463e';
		c.fillRect(cr.x - 22, cr.y - 12, 44, 12);
		for (const [dx, h, w, col] of [
			[-12, 30, 8, '#2fd0a0'],
			[12, 26, 7, '#2fd0a0'],
			[0, 52, 11, '#6dffd0']
		] as const) {
			c.fillStyle = col;
			c.beginPath();
			c.moveTo(cr.x + dx - w, cr.y - 12);
			c.lineTo(cr.x + dx - w * 0.7, cr.y - 12 - h * 0.75);
			c.lineTo(cr.x + dx, cr.y - 12 - h);
			c.lineTo(cr.x + dx + w * 0.7, cr.y - 12 - h * 0.75);
			c.lineTo(cr.x + dx + w, cr.y - 12);
			c.fill();
			c.fillStyle = 'rgba(255,255,255,0.45)';
			c.beginPath();
			c.moveTo(cr.x + dx - w * 0.5, cr.y - 14);
			c.lineTo(cr.x + dx - w * 0.2, cr.y - 12 - h * 0.85);
			c.lineTo(cr.x + dx, cr.y - 14);
			c.fill();
		}
		}
	}
	// what E does here, over your head
	const p = g.player;
	const label = cv.near === 'camp' ? 'E: CAMP' : cv.near === 'mine' ? 'E: MINE' : cv.near === 'rock' ? 'E: BREAK' : cv.near === 'shroom' ? 'E: PICK' : '';
	if (label && p.hp > 0) {
		c.font = `700 9px ${WF_FONT}`;
		c.textAlign = 'center';
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(8,10,10,0.7)';
		c.fillStyle = `rgba(255,214,140,${0.75 + Math.sin(t * 7) * 0.25})`;
		c.strokeText(label, p.x, p.y - 104);
		c.fillText(label, p.x, p.y - 104);
	}
}

let dark: HTMLCanvasElement | null = null;
/** the dark, with holes where there's light (world transform already set on `c`) */
export function drawCaveDark(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number, pw: number, ph: number, scale: number) {
	const cv = g.cave!;
	if (!dark) dark = document.createElement('canvas');
	if (dark.width !== pw || dark.height !== ph) {
		dark.width = pw;
		dark.height = ph;
	}
	const k = dark.getContext('2d')!;
	k.setTransform(1, 0, 0, 1, 0, 0);
	k.globalCompositeOperation = 'source-over';
	k.clearRect(0, 0, pw, ph);
	k.setTransform(scale, 0, 0, scale, -cx * scale, -cy * scale);
	k.fillStyle = 'rgba(4,8,9,0.72)';
	k.fillRect(cx - 2, cy - 2, vw + 4, vh + 4);
	for (const d of cv.def.dark) {
		k.fillStyle = 'rgba(0,0,0,0.9)';
		k.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0);
		// a soft edge where the black begins
		const eg = k.createLinearGradient(d.x0 - 140, 0, d.x0, 0);
		eg.addColorStop(0, 'rgba(0,0,0,0)');
		eg.addColorStop(1, 'rgba(0,0,0,0.9)');
		k.fillStyle = eg;
		k.fillRect(d.x0 - 140, d.y0, 140, d.y1 - d.y0);
	}
	const t = g.t;
	const hole = (x: number, y: number, r: number, a = 1) => {
		if (x + r < cx || x - r > cx + vw || y + r < cy || y - r > cy + vh) return;
		const gr = k.createRadialGradient(x, y, r * 0.15, x, y, r);
		gr.addColorStop(0, `rgba(0,0,0,${a})`);
		gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`);
		gr.addColorStop(1, 'rgba(0,0,0,0)');
		k.fillStyle = gr;
		k.fillRect(x - r, y - r, r * 2, r * 2);
	};
	k.globalCompositeOperation = 'destination-out';
	const p = g.player;
	const who = p.hp > 0 ? p : null;
	if (who) {
		hole(who.x, who.y - 60, cv.light);
		// the headlamp's beam where you aim
		if (cv.has('lamp')) {
			const ang = who.aim;
			for (let q = 1; q <= 3; q++) hole(who.x + Math.cos(ang) * q * cv.light * 0.42, who.y - 70 + Math.sin(ang) * q * cv.light * 0.42, cv.light * (0.35 + q * 0.08), 0.8);
		}
	} else hole(p.x, p.y - 40, 120, 0.7);
	for (const cp of cv.def.camps) hole(cp.x, cp.y - 20, (cv.camps.has(cp.id) ? 190 : 70) + Math.sin(t * 9 + cp.x) * 6);
	for (const s of cv.def.shrooms) if (!cv.picked.has(s.id)) hole(s.x, s.y - 8, 46, 0.7);
	for (const o of cv.def.ores) if (o.kind === 'gold' && !cv.mined.has(o.id)) hole(o.x, o.y - 10, 30, 0.45);
	for (const it of cv.def.items) if (!cv.has(it.id)) hole(it.x, it.y - 26, 80, 0.8);
	if (!cv.crystal) hole(cv.def.crystal.x, cv.def.crystal.y - 40, 220);
	if (cv.sack) hole(cv.sack.x, cv.sack.y - 10, 50, 0.6);
	for (const q of g.parts) {
		if (q.kind === 'flash') hole(q.x, q.y, 140 * (q.life / q.max), 0.8);
		else if (q.kind === 'boom' || q.kind === 'flame') hole(q.x, q.y, 120 * (q.life / q.max), 0.6);
	}
	for (const b of g.bullets) if (b.kind === 'rocket') hole(b.x, b.y, 70, 0.7);
	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.drawImage(dark, 0, 0);
	c.restore();
	// a warm glow around the fires on top
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const cp of cv.def.camps) {
		if (!cv.camps.has(cp.id) || cp.x + 200 < cx || cp.x - 200 > cx + vw) continue;
		const gr = c.createRadialGradient(cp.x, cp.y - 16, 0, cp.x, cp.y - 16, 140);
		gr.addColorStop(0, `rgba(255,140,50,${0.16 + Math.sin(t * 8 + cp.x) * 0.03})`);
		gr.addColorStop(1, 'rgba(255,120,40,0)');
		c.fillStyle = gr;
		c.fillRect(cp.x - 140, cp.y - 156, 280, 280);
	}
	c.restore();
}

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

type Ctx = CanvasRenderingContext2D;
const CH = 320;
const chunks = new Map<string, HTMLCanvasElement>();
function hash(a: number, b: number) {
	let h = (a * 374761393 + b * 668265263) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** one square of the rock map, drawn at `k` device px per world px */
function chunk(g: Mayhem, i: number, j: number, k: number): HTMLCanvasElement {
	const key = `${i},${j},${k}`;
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
	// the back wall behind the open parts
	for (let r = r0 - 1; r <= r0 + n; r++)
		for (let cc = c0 - 1; cc <= c0 + n; cc++) {
			if (rk(cc, r)) continue;
			const X = cc * T, Y = CAVE_Y0 + r * T;
			const v = hash(cc, r);
			c.fillStyle = v < 0.33 ? '#1a221e' : v < 0.66 ? '#1d2621' : '#18201c';
			c.fillRect(X, Y, T, T);
			// faint layers in the stone
			c.fillStyle = 'rgba(255,255,255,0.025)';
			c.fillRect(X, Y + 10 + v * 20, T, 2);
			if (v > 0.8) {
				c.fillStyle = 'rgba(120,200,120,0.06)';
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
			c.fillStyle = v < 0.5 ? '#2c2823' : '#302b25';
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
				c.fillStyle = '#4b4438';
				c.fillRect(X, Y, T, 4);
				c.fillStyle = '#3d6b2a';
				c.fillRect(X, Y - 1, T, 5);
				c.fillStyle = '#5f9a37';
				for (let q = 0; q < 5; q++) {
					const a = hash(cc * 11 + q, r);
					c.beginPath();
					c.ellipse(X + a * T, Y + 1, 4 + a * 4, 2.4, 0, Math.PI, 0);
					c.fill();
				}
				// grass blades
				c.strokeStyle = '#78b845';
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
					c.fillStyle = '#3d6b2a';
					c.fillRect(X - 2, Y, 3, 10 + v * 10);
				}
				if (!rk(cc + 1, r)) {
					c.fillStyle = '#3d6b2a';
					c.fillRect(X + T - 1, Y, 3, 8 + v * 12);
				}
			}
			if (!rk(cc, r + 1)) {
				// a ceiling: a dark lip, roots and a stalactite now and then
				const yb = Y + T;
				c.fillStyle = '#1e1b17';
				c.fillRect(X, yb - 4, T, 4);
				if (v > 0.55) {
					c.fillStyle = '#3a342c';
					c.beginPath();
					c.moveTo(X + 8 + v * 10, yb);
					c.lineTo(X + 14 + v * 10, yb + 10 + v * 14);
					c.lineTo(X + 20 + v * 10, yb);
					c.fill();
				}
				c.strokeStyle = 'rgba(80,120,60,0.6)';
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
				c.fillStyle = 'rgba(255,230,190,0.06)';
				c.fillRect(X, Y, 3, T);
			}
			if (!rk(cc + 1, r)) {
				c.fillStyle = 'rgba(0,0,0,0.25)';
				c.fillRect(X + T - 3, Y, 3, T);
			}
		}
	chunks.set(key, cv);
	while (chunks.size > 40) chunks.delete(chunks.keys().next().value!);
	return cv;
}

/** the cave behind everything: a far, dark wall that moves slower than you */
export function drawCaveBack(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number) {
	const gr = c.createLinearGradient(0, cy, 0, cy + vh);
	gr.addColorStop(0, '#0b100e');
	gr.addColorStop(1, '#060807');
	c.fillStyle = gr;
	c.fillRect(cx - 2, cy - 2, vw + 4, vh + 4);
	// far rock pillars (parallax)
	const px = cx * 0.55;
	c.fillStyle = '#111814';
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

/** cracked rock (the pickaxe's job) and hard rock (the Hardened Pickaxe's) */
export function caveCracked(c: Ctx, b: { id: string; x: number; y: number; w: number; h: number }, hard: boolean, t: number) {
	c.fillStyle = hard ? '#3a4048' : '#3a3329';
	c.fillRect(b.x, b.y, b.w, b.h);
	c.fillStyle = hard ? 'rgba(160,190,220,0.12)' : 'rgba(255,220,160,0.08)';
	for (let y = b.y; y < b.y + b.h; y += 20) for (let x = b.x + ((y / 20) % 2) * 10; x < b.x + b.w; x += 20) c.fillRect(x + 1, y + 1, 17, 17);
	// the cracks, glowing a little so you notice them
	const glow = 0.35 + Math.sin(t * 2.4 + b.x) * 0.15;
	c.strokeStyle = hard ? `rgba(140,200,255,${glow})` : `rgba(255,190,90,${glow})`;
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
	c.strokeStyle = 'rgba(0,0,0,0.5)';
	c.lineWidth = 2;
	c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
	if (hard) {
		// metal-hard: bolts of blue ore in it
		c.fillStyle = '#7fa8d0';
		for (let q = 0; q < 4; q++) c.fillRect(b.x + hash(q, 5) * (b.w - 6), b.y + hash(5, q) * (b.h - 6), 5, 4);
	}
}

/** a mine plank: boards on two beams, ropes up to the ceiling */
export function cavePlank(c: Ctx, p: Platform) {
	c.fillStyle = '#5a3d22';
	c.fillRect(p.x, p.y, p.w, 8);
	c.fillStyle = '#74512e';
	for (let x = p.x; x < p.x + p.w - 1; x += 20) c.fillRect(x + 1, p.y, 18, 3);
	c.fillStyle = '#3a2614';
	c.fillRect(p.x + 4, p.y + 8, 5, 6);
	c.fillRect(p.x + p.w - 9, p.y + 8, 5, 6);
	c.strokeStyle = 'rgba(160,130,90,0.55)';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(p.x + 6, p.y);
	c.lineTo(p.x + 6, p.y - 60);
	c.moveTo(p.x + p.w - 6, p.y);
	c.lineTo(p.x + p.w - 6, p.y - 60);
	c.stroke();
}

function oreBoulder(c: Ctx, x: number, y: number, kind: 'iron' | 'gold', t: number, seed: number) {
	c.fillStyle = '#4a4540';
	c.beginPath();
	c.moveTo(x - 17, y);
	c.quadraticCurveTo(x - 19, y - 16, x - 6, y - 22);
	c.quadraticCurveTo(x + 8, y - 27, x + 16, y - 14);
	c.quadraticCurveTo(x + 20, y - 4, x + 17, y);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.beginPath();
	c.ellipse(x - 4, y - 18, 8, 3, -0.3, 0, Math.PI * 2);
	c.fill();
	const col = kind === 'gold' ? '#ffd23a' : '#c46a35';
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
		c.fillStyle = `rgba(255,250,200,${tw})`;
		c.fillRect(x + 4, y - 19, 2, 6);
		c.fillRect(x + 2, y - 17, 6, 2);
	}
}

function shroom(c: Ctx, x: number, y: number, t: number, seed: number) {
	const bob = Math.sin(t * 2 + seed) * 0.6;
	c.save();
	c.globalCompositeOperation = 'lighter';
	const gl = c.createRadialGradient(x, y - 8, 0, x, y - 8, 22);
	gl.addColorStop(0, 'rgba(80,255,210,0.35)');
	gl.addColorStop(1, 'rgba(80,255,210,0)');
	c.fillStyle = gl;
	c.fillRect(x - 22, y - 30, 44, 44);
	c.restore();
	for (const [dx, h, r] of [
		[-6, 9, 5],
		[3, 13, 6.5],
		[9, 7, 4]
	] as const) {
		c.fillStyle = '#d8f0e0';
		c.fillRect(x + dx - 1, y - h, 2.4, h);
		c.fillStyle = '#3ff0c0';
		c.beginPath();
		c.ellipse(x + dx + 0.2, y - h + bob, r, r * 0.6, 0, Math.PI, 0);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.7)';
		c.fillRect(x + dx - r * 0.4, y - h - r * 0.35 + bob, 1.6, 1.6);
	}
}

function campfire(c: Ctx, x: number, y: number, t: number, lit: boolean) {
	// the furnace (left): a stone oven with a glowing mouth
	const fx = x - 46;
	c.fillStyle = '#4c463e';
	c.fillRect(fx - 14, y - 34, 28, 34);
	c.fillStyle = '#5a534a';
	for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) c.fillRect(fx - 13 + q * 9 + (r % 2) * 4, y - 33 + r * 8, 8, 7);
	c.fillStyle = '#3a342c';
	c.fillRect(fx - 4, y - 46, 8, 12);
	c.fillStyle = lit ? `rgba(255,${140 + Math.sin(t * 9) * 30},40,1)` : '#1a1410';
	c.fillRect(fx - 7, y - 14, 14, 10);
	// the workbench (right): a table with a hammer and a saw
	const bx = x + 44;
	c.fillStyle = '#6b4a2a';
	c.fillRect(bx - 16, y - 20, 32, 5);
	c.fillStyle = '#4a321c';
	c.fillRect(bx - 14, y - 15, 4, 15);
	c.fillRect(bx + 10, y - 15, 4, 15);
	c.fillStyle = '#9aa2a8';
	c.fillRect(bx - 10, y - 24, 10, 3);
	c.fillStyle = '#5a3d22';
	c.fillRect(bx - 1, y - 24, 3, 4);
	c.fillStyle = '#c8ccd0';
	c.beginPath();
	c.moveTo(bx + 4, y - 21);
	c.lineTo(bx + 14, y - 21);
	c.lineTo(bx + 14, y - 26);
	c.fill();
	// the fire: a ring of stones, logs, flames
	c.fillStyle = '#5a534a';
	for (let q = -2; q <= 2; q++) {
		c.beginPath();
		c.ellipse(x + q * 7, y - 2, 4.5, 3.2, 0, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = '#5a3a1e';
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
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (let q = 0; q < 5; q++) {
		const ph = t * 7 + q * 1.7;
		const h = 14 + Math.sin(ph) * 5 + q * 2;
		const w = 5 - q * 0.6;
		const ox = Math.sin(ph * 0.7 + q) * 3 + (q - 2) * 2;
		c.fillStyle = q < 2 ? 'rgba(255,90,20,0.75)' : q < 4 ? 'rgba(255,170,40,0.7)' : 'rgba(255,240,160,0.8)';
		c.beginPath();
		c.moveTo(x + ox - w, y - 6);
		c.quadraticCurveTo(x + ox, y - 6 - h * 1.2, x + ox + w, y - 6);
		c.fill();
	}
	c.restore();
}

function pickaxe(c: Ctx) {
	c.fillStyle = '#7a5530';
	c.fillRect(-1.6, -12, 3.2, 24);
	c.fillStyle = '#b8c0c8';
	c.beginPath();
	c.moveTo(-13, -9);
	c.quadraticCurveTo(0, -17, 13, -9);
	c.lineTo(11, -7);
	c.quadraticCurveTo(0, -12, -11, -7);
	c.fill();
}
function headlamp(c: Ctx, t: number) {
	c.strokeStyle = '#3a3f46';
	c.lineWidth = 3;
	c.beginPath();
	c.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
	c.stroke();
	c.fillStyle = '#d8d0b0';
	c.fillRect(6, -5, 7, 9);
	c.fillStyle = `rgba(255,250,200,${0.7 + Math.sin(t * 5) * 0.3})`;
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
		c.strokeStyle = '#6a6460';
		c.lineWidth = 1.5;
		c.beginPath();
		c.moveTo(lx - 14, ly - 80);
		c.lineTo(lx - 14, ly - 400);
		c.moveTo(lx + 14, ly - 80);
		c.lineTo(lx + 14, ly - 400);
		c.stroke();
		c.strokeStyle = '#8a7a5a';
		c.lineWidth = 3;
		c.strokeRect(lx - 30, ly - 84, 60, 84);
		c.lineWidth = 1.2;
		for (let q = 1; q < 6; q++) {
			c.beginPath();
			c.moveTo(lx - 30 + q * 10, ly - 84);
			c.lineTo(lx - 30 + q * 10, ly);
			c.stroke();
		}
		c.fillStyle = '#4a3a22';
		c.fillRect(lx - 32, ly - 4, 64, 4);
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
		c.fillStyle = '#4c463e';
		c.fillRect(it.x - 14, it.y - 10, 28, 10);
		c.save();
		c.globalCompositeOperation = 'lighter';
		const gl = c.createRadialGradient(it.x, it.y - 26, 0, it.x, it.y - 26, 34);
		gl.addColorStop(0, 'rgba(255,230,140,0.5)');
		gl.addColorStop(1, 'rgba(255,230,140,0)');
		c.fillStyle = gl;
		c.fillRect(it.x - 34, it.y - 60, 68, 68);
		c.restore();
		c.save();
		c.translate(it.x, it.y - 26 + Math.sin(t * 2.5) * 3);
		if (it.id === 'pick') pickaxe(c);
		else headlamp(c, t);
		c.restore();
	}
	if (cv.sack && inView(cv.sack.x - 20, cv.sack.x + 20)) {
		const s = cv.sack;
		c.fillStyle = '#7a5a34';
		c.beginPath();
		c.ellipse(s.x, s.y - 9, 11, 9, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#5a3f22';
		c.fillRect(s.x - 4, s.y - 20, 8, 4);
		c.fillStyle = `rgba(255,214,80,${0.6 + Math.sin(t * 6) * 0.4})`;
		c.font = '800 12px Bahnschrift, Arial Black, sans-serif';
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
	// what E does here, over your head
	const p = g.player;
	const label = cv.near === 'camp' ? 'E: CAMP' : cv.near === 'mine' ? 'E: MINE' : cv.near === 'rock' ? 'E: BREAK' : cv.near === 'shroom' ? 'E: PICK' : '';
	if (label && p.hp > 0) {
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.8)';
		c.fillStyle = `rgba(160,255,200,${0.75 + Math.sin(t * 7) * 0.25})`;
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
	k.fillStyle = 'rgba(3,5,6,0.72)';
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

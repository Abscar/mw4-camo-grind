/**
 * The shared "Krigsfilm + Abscar" kit (ritningar/art-style/STILGUIDE.md, chosen 2026-11-30) for everything in
 * Abscars Madness that isn't a figure (figures: painter.ts). One palette, world-space light from the LEFT, fire,
 * smoke, sparks, dust, the yellow hot edge, sky + ruins, and a cache for layers that don't move.
 * Rules: no black outlines (only chrome gets a thin dark contour), muted base, strong colour only on fire / eye /
 * coins / meters, max 1–3 fire sources per screen and never right behind a head. Memoize colours and gradients;
 * shadowBlur and filter blur are expensive: bake still layers with `baked()`.
 */
type Ctx = CanvasRenderingContext2D;

// ---------- palette (STILGUIDE §3) ----------
export const WF = {
	// base (muted, military)
	cloth: '#60654a',
	clothDark: '#444834',
	vest: '#6c6348',
	pouch: '#504935',
	gun: '#303334',
	gunDark: '#202324',
	wood: '#8a6a48',
	woodDark: '#5a4430',
	gold: '#e8b84a',
	goldDark: '#a87c22',
	helmet: '#50553a',
	skin: '#bb8c6e',
	boot: '#33291f',
	glove: '#26221f',
	dark: '#151a1b',
	// world
	skyTop: '#1c262b',
	skyMid: '#4c5450',
	skyLow: '#a07a52',
	skyHorizon: '#cf8e50',
	ruinFar: '#5c605a',
	ruinNear: '#272d2c',
	ruinHole: '#161b1b',
	groundTop: '#45463c',
	groundBot: '#1c1d19',
	concrete: '#5a5a4e',
	concreteDark: '#2e2f29',
	steel: '#4a4f53',
	steelDark: '#2a2e31',
	sand: '#9a8a64',
	sandDark: '#4e4532',
	// the Abscar spice (sparingly)
	red: '#ff2a14',
	redHot: '#ff8a1a',
	fire1: '#ff3a12',
	fire2: '#ff8a1a',
	fire3: '#ffd85a',
	hotEdge: '#ffc43c',
	hotGlow: '#ff7818',
	sparkNew: '#ffd25a',
	sparkOld: '#ff6a1a',
	scoreTop: '#fff0a0',
	scoreMid: '#ffb43a',
	scoreBot: '#ff4418',
	// HUD / menus
	hudText: '#d8d2c4',
	bar: '#050606',
	btnTop: '#53563f',
	btnBot: '#2a2c22',
	btnAltTop: '#e2a24c',
	btnAltBot: '#a85f1e',
	/** the warm light colour and the teal shadow colour every surface mixes towards */
	warm: '#ffcf96',
	cool: '#1d3a42'
} as const;

/** Bahnschrift with the guide's fallbacks (HUD, buttons, signs) */
export const WF_FONT = "Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif";

// ---------- colour mixing (memoized: the same few colours are asked for every frame) ----------
type RGB = [number, number, number];
const RGBS = new Map<string, RGB>();
function rgbOf(col: string): RGB {
	let v = RGBS.get(col);
	if (!v) {
		if (col[0] === '#') {
			const h = col.length === 4 ? col.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : col;
			const n = parseInt(h.slice(1, 7), 16);
			v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
		} else {
			const m = col.match(/[\d.]+/g);
			v = m ? [+m[0], +m[1], +m[2]] : [128, 128, 128];
		}
		if (RGBS.size > 2000) RGBS.clear();
		RGBS.set(col, v);
	}
	return v;
}
const MIX = new Map<string, string>();
/** colour a mixed k (0..1) towards colour b, as rgb() */
export function mix(a: string, b: string, k: number): string {
	const key = a + '|' + b + '|' + k;
	let v = MIX.get(key);
	if (v === undefined) {
		const A = rgbOf(a), B = rgbOf(b);
		v = `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
		if (MIX.size > 4000) MIX.clear();
		MIX.set(key, v);
	}
	return v;
}
/** the same colour with alpha a, as rgba() */
export function alpha(col: string, a: number): string {
	const key = col + '@' + a;
	let v = MIX.get(key);
	if (v === undefined) {
		const A = rgbOf(col);
		v = `rgba(${A[0]},${A[1]},${A[2]},${a})`;
		MIX.set(key, v);
	}
	return v;
}
/** k > 0 lightens towards white, k < 0 darkens towards black */
export function toneOf(col: string, k: number): string {
	return k >= 0 ? mix(col, '#ffffff', k) : mix(col, '#000000', -k);
}
/** the warm side of a surface: 30 % towards the low sun */
export const litCol = (col: string) => mix(col, WF.warm, 0.3);
/** the cool side of a surface: 42 % towards the teal shadow */
export const shadeCol = (col: string) => mix(col, WF.cool, 0.42);

// ---------- shading in world space (light from the left, a little from above) ----------
/** a left → right gradient across x0..x1: warm side → base → cool side (STILGUIDE §4 "Ytor") */
export function sideGrad(c: Ctx, x0: number, x1: number, col: string): CanvasGradient {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	g.addColorStop(0, litCol(col));
	g.addColorStop(0.5, col);
	g.addColorStop(1, shadeCol(col));
	return g;
}
/** a top → bottom gradient (lit top, teal-shadowed bottom) for floors, slabs and lids */
export function topGrad(c: Ctx, y0: number, y1: number, col: string): CanvasGradient {
	const g = c.createLinearGradient(0, y0, 0, y1);
	g.addColorStop(0, litCol(col));
	g.addColorStop(0.35, col);
	g.addColorStop(1, shadeCol(col));
	return g;
}
/** a diagonal gradient from the upper left (the usual one for boxes, crates and panels) */
export function lightGrad(c: Ctx, x: number, y: number, w: number, h: number, col: string): CanvasGradient {
	const g = c.createLinearGradient(x, y, x + w, y + h * 0.6);
	g.addColorStop(0, litCol(col));
	g.addColorStop(0.5, col);
	g.addColorStop(1, shadeCol(col));
	return g;
}
const EDGE = 'rgba(10,14,14,0.5)';
/** a shaded rounded box with the guide's soft dark edge (no black outline) and a thin lit top lip */
export function litBox(c: Ctx, x: number, y: number, w: number, h: number, r: number, col: string, edge = true) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.fillStyle = lightGrad(c, x, y, w, h, col);
	c.fill();
	if (edge) {
		c.strokeStyle = EDGE;
		c.lineWidth = 0.5;
		c.stroke();
	}
	c.fillStyle = 'rgba(255,215,160,0.16)';
	c.fillRect(x + r * 0.6, y + 0.4, Math.max(0, w - r * 1.2), Math.min(1, h * 0.2));
}
/** chrome, top → bottom: bright, a dark band, the fire reflected at the bottom (STILGUIDE §4 "Krom") */
export function chromeGrad(c: Ctx, y0: number, y1: number): CanvasGradient {
	const g = c.createLinearGradient(0, y0, 0, y1);
	g.addColorStop(0, '#f6f8fa');
	g.addColorStop(0.36, '#a9b2bc');
	g.addColorStop(0.52, '#3a3f47');
	g.addColorStop(0.8, '#6e625a');
	g.addColorStop(1, '#ff9a4a');
	return g;
}
/** the only outline allowed: chrome's thin dark contour */
export const CHROME_EDGE = '#0e0805';
/** a soft contact shadow, nudged right (away from the sun) */
export function groundShadow(c: Ctx, x: number, y: number, w: number, a = 0.45) {
	const g = c.createRadialGradient(x + w * 0.12, y, 0, x + w * 0.12, y, w);
	g.addColorStop(0, `rgba(10,12,10,${a})`);
	g.addColorStop(1, 'rgba(10,12,10,0)');
	c.save();
	c.translate(x + w * 0.12, y);
	c.scale(1, 0.18);
	c.translate(-(x + w * 0.12), -y);
	c.fillStyle = g;
	c.fillRect(x + w * 0.12 - w, y - w, w * 2, w * 2);
	c.restore();
}

// ---------- fire, glow, smoke, sparks, dust (STILGUIDE §6) ----------
const FIRE = [WF.fire1, WF.fire2, WF.fire3];
/** three flickering tongues (red, orange, yellow) standing on (x, y), w wide, h tall. No glow: add `fireGlow` */
export function flame(c: Ctx, x: number, y: number, w: number, h: number, t: number, seed = 1) {
	for (let layer = 0; layer < 3; layer++) {
		const k = 1 - layer * 0.28;
		c.beginPath();
		c.moveTo(x - (w / 2) * k, y);
		const n = 6;
		for (let i = 1; i < n; i++) {
			const fx = x - (w / 2) * k + (w * k * i) / n;
			const mid = 1 - Math.abs(i / n - 0.5) * 1.6;
			const fh = h * k * mid * (0.6 + 0.4 * Math.abs(Math.sin(t * 6 + seed + i * 1.7)));
			c.quadraticCurveTo(fx - (w * k) / n / 2, y - fh * 0.4, fx + Math.sin(t * 9 + i + seed) * w * 0.03, y - fh);
		}
		c.quadraticCurveTo(x + (w / 2) * k, y - h * 0.15 * k, x + (w / 2) * k, y);
		c.closePath();
		c.fillStyle = FIRE[layer];
		c.fill();
	}
}
/** an orange light pool around a fire source (cheap radial gradient, no shadowBlur); a = strength 0..1 */
export function fireGlow(c: Ctx, x: number, y: number, r: number, a = 0.4) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, `rgba(255,120,30,${a})`);
	g.addColorStop(0.45, `rgba(255,90,20,${a * 0.35})`);
	g.addColorStop(1, 'rgba(255,80,20,0)');
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** a fire source in one call: glow pool + flame (+ a flicker on the glow) */
export function fireSource(c: Ctx, x: number, y: number, w: number, h: number, t: number, seed = 1) {
	fireGlow(c, x, y - h * 0.3, Math.max(w, h) * 2.4, 0.32 + 0.06 * Math.sin(t * 11 + seed));
	flame(c, x, y, w, h, t, seed);
}
/** a soft dark smoke ball (radial gradient, never sharp edges); a = 0..1 */
export function smokeBall(c: Ctx, x: number, y: number, r: number, a = 0.6, col: RGB = [40, 38, 34]) {
	const g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
	g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
	g.addColorStop(0.6, `rgba(${col[0]},${col[1]},${col[2]},${a * 0.5})`);
	g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** a slowly rising, growing smoke column from (x, y); `moving` false = frozen (battery saver / reduced motion) */
export function smokeColumn(c: Ctx, x: number, y: number, height: number, t: number, seed = 0, moving = true, puffs = 6) {
	const tt = moving ? t : 0;
	for (let i = 0; i < puffs; i++) {
		const k = (tt * 0.035 + i / puffs + seed * 0.37) % 1;
		smokeBall(c, x + k * height * 0.33 + Math.sin(k * 6 + seed) * 6, y - k * height, 8 + k * height * 0.24, 0.62 * (1 - k));
	}
}
function hash(n: number) {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
}
/** rising embers in the box (x, y, w, h): small square glow dots, yellow when new → orange when dying (max ~25) */
export function sparks(c: Ctx, x: number, y: number, w: number, h: number, t: number, n = 18, seed = 1, moving = true) {
	if (!moving) return;
	n = Math.min(n, 25);
	for (let i = 0; i < n; i++) {
		const hx = hash(i + seed * 31), hv = hash(i * 7 + seed), hp = hash(i * 13 + seed * 3);
		const k = (t * (0.07 + hv * 0.12) + hp) % 1;
		const px = x + ((hx * w + Math.sin(k * 9 + hp * 6) * 6 + k * 22) % w);
		const py = y + h - k * h;
		const a = Math.max(0, (1 - k) * 0.75 * (0.6 + 0.4 * Math.sin(t * 12 + hp * 50)));
		if (a < 0.03) continue;
		c.globalAlpha = a;
		c.fillStyle = k < 0.45 ? WF.sparkNew : WF.sparkOld;
		const s = 0.6 + hv * 0.8;
		c.fillRect(px, py, s, s);
	}
	c.globalAlpha = 1;
}
/** floating light dust in the box (faint, drifts right) */
export function dust(c: Ctx, x: number, y: number, w: number, h: number, t: number, n = 20, seed = 2, moving = true) {
	const tt = moving ? t : 0;
	for (let i = 0; i < n; i++) {
		const hx = hash(i * 3 + seed), hy = hash(i * 5 + seed * 7), hp = hash(i * 11 + seed) * 6;
		const px = x + ((hx * w + tt * 6) % w);
		const py = y + hy * h + Math.sin(tt + hp) * 4;
		c.fillStyle = `rgba(255,220,170,${0.18 + 0.14 * Math.sin(tt * 2 + hp)})`;
		c.fillRect(px, py, 0.9, 0.9);
	}
}
/** the yellow hot edge along a roof / floor top (the Abscar detail): a thin line with a soft orange halo */
export function hotEdge(c: Ctx, x0: number, x1: number, y: number, a = 0.75) {
	const g = c.createLinearGradient(0, y - 3, 0, y + 3);
	g.addColorStop(0, 'rgba(255,120,24,0)');
	g.addColorStop(0.5, `rgba(255,120,24,${a * 0.35})`);
	g.addColorStop(1, 'rgba(255,120,24,0)');
	c.fillStyle = g;
	c.fillRect(x0, y - 3, x1 - x0, 6);
	c.fillStyle = `rgba(255,196,60,${a})`;
	c.fillRect(x0, y - 0.4, x1 - x0, 0.8);
}

// ---------- sky and ruins (STILGUIDE §5) ----------
/** the dusk sky over (x, y, w, h), with the low sun haze at (sx, sy) */
export function duskSky(c: Ctx, x: number, y: number, w: number, h: number, sx = x + w * 0.18, sy = y + h * 0.92) {
	const g = c.createLinearGradient(0, y, 0, y + h);
	g.addColorStop(0, WF.skyTop);
	g.addColorStop(0.55, WF.skyMid);
	g.addColorStop(0.86, WF.skyLow);
	g.addColorStop(1, WF.skyHorizon);
	c.fillStyle = g;
	c.fillRect(x, y, w, h);
	const r = Math.max(w, h) * 0.4;
	const sun = c.createRadialGradient(sx, sy, 2, sx, sy, r);
	sun.addColorStop(0, 'rgba(255,220,160,0.85)');
	sun.addColorStop(0.2, 'rgba(255,190,120,0.35)');
	sun.addColorStop(1, 'rgba(255,170,100,0)');
	c.fillStyle = sun;
	c.fillRect(x, y, w, h);
}
export interface Ruin {
	x: number;
	w: number;
	top: number;
	n: number[];
}
/** seeded ruined skyline from x0 to x1: tops between y0 and y0 + spread */
export function makeRuins(seed: number, x0: number, x1: number, y0: number, spread: number, wmin: number, wvar: number): Ruin[] {
	let s = (seed % 2147483646) + 1;
	const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
	const out: Ruin[] = [];
	for (let x = x0; x < x1; ) {
		const w = wmin + r() * wvar;
		const steps = 3 + Math.floor(r() * 4);
		const n = Array.from({ length: steps }, () => (r() < 0.35 ? 6 + r() * 14 : r() * 4));
		out.push({ x, w, top: y0 + r() * spread, n });
		x += w + 2 + r() * 6;
	}
	return out;
}
/** the broken outline of one ruin down to `base` */
export function ruinPath(c: Ctx, b: Ruin, base: number) {
	c.beginPath();
	c.moveTo(b.x, base);
	c.lineTo(b.x, b.top + b.n[0]);
	b.n.forEach((d, i) => {
		const xx = b.x + (b.w * (i + 1)) / b.n.length;
		c.lineTo(xx - b.w / b.n.length / 2, b.top + d);
		c.lineTo(xx, b.top + (b.n[i + 1] ?? d) * 0.5);
	});
	c.lineTo(b.x + b.w, base);
	c.closePath();
}
/** a row of ruins: far = lighter and hazier, near = dark with black window holes (and a few fire-lit ones if t given) */
export function drawRuins(c: Ctx, list: Ruin[], base: number, near: boolean, t?: number) {
	for (const b of list) {
		ruinPath(c, b, base);
		c.fillStyle = near ? WF.ruinNear : WF.ruinFar;
		c.fill();
		if (!near) continue;
		for (let y = b.top + 14; y < base - 6; y += 10)
			for (let x = b.x + 4; x < b.x + b.w - 6; x += 8) {
				const v = ((x * 7 + y * 3) | 0) % 9;
				if (v === 0 && t !== undefined) {
					c.fillStyle = `rgba(255,140,60,${0.45 + 0.25 * Math.sin(t * 8 + x)})`;
					c.fillRect(x, y, 3, 4);
				} else if (v < 4) {
					c.fillStyle = WF.ruinHole;
					c.fillRect(x, y, 3, 4);
				}
			}
	}
}

// ---------- caches ----------
const BAKED = new Map<string, HTMLCanvasElement>();
/**
 * A still layer drawn once into its own canvas at `scale` device px per unit and reused (STILGUIDE §10). `key` must
 * change when anything that changes the picture changes (include the scale). Returns null without a DOM (Node tests).
 */
export function baked(key: string, w: number, h: number, scale: number, draw: (c: Ctx) => void): HTMLCanvasElement | null {
	let cv = BAKED.get(key);
	if (cv) return cv;
	if (typeof document === 'undefined') return null;
	cv = document.createElement('canvas');
	cv.width = Math.max(1, Math.ceil(w * scale));
	cv.height = Math.max(1, Math.ceil(h * scale));
	const d = cv.getContext('2d');
	if (!d) return null;
	d.scale(scale, scale);
	draw(d);
	if (BAKED.size > 60) BAKED.delete(BAKED.keys().next().value as string);
	BAKED.set(key, cv);
	return cv;
}
const GRADS = new WeakMap<Ctx, Map<string, CanvasGradient>>();
/** remember a gradient per canvas under `key` (key must include every coordinate / colour it was built from) */
export function memoGrad(c: Ctx, key: string, make: () => CanvasGradient): CanvasGradient {
	let m = GRADS.get(c);
	if (!m) GRADS.set(c, (m = new Map()));
	let g = m.get(key);
	if (!g) {
		if (m.size > 600) m.clear();
		m.set(key, (g = make()));
	}
	return g;
}

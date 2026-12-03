/**
 * The effects in the level picture in the "Krigsfilm + Abscar" look (STILGUIDE §6, round 2 2026-11-30): muzzle
 * flashes and explosions in the fire colours (a quick bright flash, then a fast fade into soft dark smoke), small
 * square sparks yellow → orange, dark blood, dust puffs, debris chips, tracers without shadowBlur, the arrows to
 * enemies off camera, the drifting dust. Everything here can run many times a frame: one cached unit gradient per
 * kind, scaled into place; no shadowBlur, no per-particle createRadialGradient.
 */
import { WF, WF_FONT, memoGrad } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** a unit radial gradient (radius 1 at the origin) from a list of stops, cached per canvas */
function unit(c: Ctx, key: string, stops: [number, string][]): CanvasGradient {
	return memoGrad(c, 'fx-' + key, () => {
		const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
		for (const [k, col] of stops) g.addColorStop(k, col);
		return g;
	});
}
/** fill a unit gradient as a ball of radius r (rx × ry) at (x, y) with alpha a */
function ball(c: Ctx, g: CanvasGradient, x: number, y: number, rx: number, ry: number, a: number) {
	if (a <= 0.01 || rx <= 0.2) return;
	c.save();
	c.translate(x, y);
	c.scale(rx, ry);
	c.globalAlpha = Math.min(1, a);
	c.fillStyle = g;
	c.fillRect(-1, -1, 2, 2);
	c.restore();
}
const fireG = (c: Ctx) => unit(c, 'fire', [[0, 'rgba(255,246,200,1)'], [0.22, 'rgba(255,216,90,0.95)'], [0.5, 'rgba(255,138,26,0.7)'], [0.78, 'rgba(255,58,18,0.3)'], [1, 'rgba(200,30,10,0)']]);
const smokeG = (c: Ctx) => unit(c, 'smoke', [[0, 'rgba(38,36,32,0.8)'], [0.55, 'rgba(38,36,32,0.42)'], [1, 'rgba(38,36,32,0)']]);
/** holk smoke (the level intro's drag, 2026-12-03): pale and milky, not the dark battle smoke */
const holkG = (c: Ctx) => unit(c, 'holk', [[0, 'rgba(226,222,210,0.62)'], [0.55, 'rgba(208,204,192,0.3)'], [1, 'rgba(200,196,186,0)']]);
const dustG = (c: Ctx) => unit(c, 'dust', [[0, 'rgba(132,120,100,0.7)'], [0.6, 'rgba(120,110,92,0.3)'], [1, 'rgba(120,110,92,0)']]);
const warmG = (c: Ctx) => unit(c, 'warm', [[0, 'rgba(255,200,120,0.55)'], [0.4, 'rgba(255,140,50,0.2)'], [1, 'rgba(255,110,30,0)']]);
const goldG = (c: Ctx) => unit(c, 'gold', [[0, 'rgba(255,220,110,0.8)'], [1, 'rgba(255,200,60,0)']]);

export interface FxPart {
	kind: string;
	x: number;
	y: number;
	vx: number;
	vy: number;
	r: number;
	life: number;
	max: number;
	c?: string;
}

/** one particle (render.ts keeps the ones that need the figure painter: ghost) */
export function drawPart(c: Ctx, q: FxPart, k: number) {
	switch (q.kind) {
		case 'ketchup':
			// dark blood (it's "ketchup" in the game's words), a wet glint on the lit side
			c.fillStyle = '#6e140e';
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, TAU);
			c.fill();
			if (q.r > 2.2) {
				c.fillStyle = 'rgba(255,170,140,0.18)';
				c.fillRect(q.x - q.r * 0.55, q.y - q.r * 0.55, q.r * 0.5, q.r * 0.4);
			}
			return;
		case 'spark': {
			// a small square ember: yellow when new, orange as it dies
			const s = Math.min(2.8, 0.7 + q.r * 0.38);
			c.globalAlpha = Math.min(1, k * 1.3);
			c.fillStyle = k > 0.5 ? WF.sparkNew : WF.sparkOld;
			c.fillRect(q.x - s / 2, q.y - s / 2, s, s);
			c.globalAlpha = 1;
			return;
		}
		case 'shell':
			c.fillStyle = '#a8803a';
			c.fillRect(q.x - 2, q.y - 1, 4, 2);
			c.fillStyle = '#f0d088';
			c.fillRect(q.x - 2, q.y - 1, 4, 0.7);
			return;
		case 'flash': {
			// a muzzle flash: Abscar-strong for its 0.06 s, a hot white core, a four-point burst, light all round
			c.save();
			c.globalCompositeOperation = 'lighter';
			ball(c, warmG(c), q.x, q.y, q.r * 5, q.r * 5, k);
			c.globalAlpha = k;
			c.fillStyle = WF.fire2;
			c.beginPath();
			const r = q.r, a = r * 0.22;
			c.moveTo(q.x - r * 1.35, q.y);
			c.lineTo(q.x - a, q.y - a);
			c.lineTo(q.x, q.y - r * 0.75);
			c.lineTo(q.x + a, q.y - a);
			c.lineTo(q.x + r * 1.35, q.y);
			c.lineTo(q.x + a, q.y + a);
			c.lineTo(q.x, q.y + r * 0.75);
			c.lineTo(q.x - a, q.y + a);
			c.closePath();
			c.fill();
			ball(c, fireG(c), q.x, q.y, r * 0.95, r * 0.6, k);
			c.restore();
			return;
		}
		case 'ring': {
			// a jump / slam shockwave: a ring of warm dust kicked out along the floor
			const r = q.r + (1 - k) * q.r * 2.2;
			c.strokeStyle = `rgba(232,214,180,${0.55 * k})`;
			c.lineWidth = 2.2 * k + 0.5;
			c.beginPath();
			c.ellipse(q.x, q.y, r, r * 0.28, 0, 0, TAU);
			c.stroke();
			c.strokeStyle = `rgba(255,190,110,${0.3 * k})`;
			c.lineWidth = 0.7;
			c.beginPath();
			c.ellipse(q.x, q.y - 0.6, r * 0.82, r * 0.22, 0, 0, TAU);
			c.stroke();
			return;
		}
		case 'flame':
			c.save();
			c.globalCompositeOperation = 'lighter';
			ball(c, fireG(c), q.x, q.y, q.r * 1.6, q.r * 1.9, k * 0.95);
			c.restore();
			return;
		case 'pee':
			c.fillStyle = `rgba(232,200,64,${0.85 * k})`;
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, TAU);
			c.fill();
			return;
		case 'glitter': {
			const tw = 0.55 + 0.45 * Math.sin(q.life * 40 + q.x);
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.globalAlpha = Math.min(1, k * 1.4) * tw;
			c.fillStyle = q.c ?? '#ffe14a';
			c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
			c.restore();
			return;
		}
		case 'boom': {
			// an explosion ball: a white-yellow flash, then fire that shrinks and darkens into soft smoke
			const r = q.r;
			if (k < 0.8) ball(c, smokeG(c), q.x, q.y - (1 - k) * 8, r * (1.05 + (1 - k) * 0.3), r * (0.95 + (1 - k) * 0.3), Math.min(0.75, (0.8 - k) * 1.6) * (k > 0.08 ? 1 : k / 0.08));
			c.save();
			c.globalCompositeOperation = 'lighter';
			const fk = Math.max(0, (k - 0.25) / 0.75);
			ball(c, fireG(c), q.x, q.y, r * (0.55 + 0.45 * fk), r * (0.5 + 0.45 * fk), fk * 1.1);
			if (k > 0.82) ball(c, warmG(c), q.x, q.y, r * 2.6, r * 2.4, (k - 0.82) * 4);
			c.restore();
			return;
		}
		case 'debris': {
			// a chip of concrete / wood tumbling: lit on its top edge
			const s = q.r * 1.3;
			c.save();
			c.translate(q.x, q.y);
			c.rotate(q.life * 9 + q.x);
			c.globalAlpha = Math.min(1, k * 2.5);
			c.fillStyle = '#4a4a40';
			c.fillRect(-s / 2, -s / 2, s, s * 0.8);
			c.fillStyle = 'rgba(255,214,160,0.45)';
			c.fillRect(-s / 2, -s / 2, s, s * 0.22);
			c.restore();
			return;
		}
		default: {
			// smoke / dust: soft, never a hard disc; small floor puffs are warm dust, big ones dark smoke
			if (q.c === 'holk') {
				// it spreads as it rises and thins out
				const g = 1 + (1 - k) * 1.2;
				ball(c, holkG(c), q.x, q.y, q.r * 1.4 * g, q.r * 1.2 * g, k * 0.5);
			} else if (q.r < 5.5) ball(c, dustG(c), q.x, q.y, q.r * 1.5, q.r * 1.3, k * 0.75);
			else ball(c, smokeG(c), q.x, q.y, q.r * 1.4, q.r * 1.3, k * 0.6);
		}
	}
}

/** blood on the floor: a dark flat pool */
export function drawSplat(c: Ctx, sp: { x: number; y: number; r: number; a: number }) {
	c.fillStyle = `rgba(84,14,10,${sp.a})`;
	c.beginPath();
	c.ellipse(sp.x, sp.y - 0.5, sp.r, sp.r * 0.35, 0, 0, TAU);
	c.fill();
	if (sp.r > 3) {
		c.fillStyle = `rgba(255,170,130,${sp.a * 0.18})`;
		c.beginPath();
		c.ellipse(sp.x - sp.r * 0.3, sp.y - 0.8, sp.r * 0.35, sp.r * 0.08, 0, 0, TAU);
		c.fill();
	}
}

/** a bullet's tracer: a soft wide haze and a hot core fading to the tail (no shadowBlur) */
export function drawTracer(c: Ctx, tx: number, ty: number, x: number, y: number, head: string, tail: string, haze: string, w: number) {
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.lineCap = 'round';
	const mx = (tx + x) / 2, my = (ty + y) / 2;
	c.strokeStyle = haze;
	c.lineWidth = w * 3;
	c.beginPath();
	c.moveTo(mx, my);
	c.lineTo(x, y);
	c.stroke();
	const tg = c.createLinearGradient(tx, ty, x, y);
	tg.addColorStop(0, tail);
	tg.addColorStop(1, head);
	c.strokeStyle = tg;
	c.lineWidth = w;
	c.beginPath();
	c.moveTo(tx, ty);
	c.lineTo(x, y);
	c.stroke();
	c.restore();
}

/** a rocket in flight: a dark steel body lit on top, a red band, its exhaust flame and a little smoke behind */
export function drawRocket(c: Ctx, x: number, y: number, ang: number, t: number) {
	c.save();
	c.translate(x, y);
	c.rotate(ang);
	ball(c, smokeG(c), -18, 0, 8, 6, 0.45);
	c.save();
	c.globalCompositeOperation = 'lighter';
	ball(c, fireG(c), -12, 0, 6 + Math.sin(t * 50) * 1.2, 3.6, 1);
	c.restore();
	c.fillStyle = '#2c3032';
	c.beginPath();
	c.roundRect(-10, -3, 18, 6, 2);
	c.fill();
	c.fillStyle = '#5a6064';
	c.fillRect(-9, -3, 16, 1.4);
	c.fillStyle = '#8a2a1e';
	c.fillRect(-4, -3, 2.2, 6);
	c.fillStyle = '#3e4447';
	c.beginPath();
	c.moveTo(8, -3);
	c.lineTo(12, 0);
	c.lineTo(8, 3);
	c.fill();
	c.restore();
}

const arrowShadeG = (c: Ctx) => unit(c, 'arrowshade', [[0, 'rgba(8,10,10,0.42)'], [0.6, 'rgba(8,10,10,0.16)'], [1, 'rgba(8,10,10,0)']]);
/** where the off-screen arrows may sit on the VW × VH view: clear of the film bars (≈ 6.6 % of VH each) with a
 * margin, out of the radar's top-left corner and above the HP meter at the bottom left */
export function arrowSpot(ex: number, ey: number, vw: number, vh: number): [number, number] {
	const bar = vh * 0.066;
	const ax = Math.max(14, Math.min(vw - 14, ex));
	let ay = Math.max(bar + 14, Math.min(vh - bar - 16, ey));
	if (ax < 50 && ay < bar + 54) ay = bar + 54;
	return [ax, ay];
}
/** an arrow at the screen's edge pointing at an enemy off camera: a red-orange chevron lit from its tip, a soft
 * dark shade behind it and the thin soft edge (no black outline); the juggernaut's is bigger and hotter */
export function drawEnemyArrow(c: Ctx, ax: number, ay: number, ang: number, big: boolean) {
	c.save();
	c.translate(ax, ay);
	c.rotate(ang);
	const s = big ? 1.2 : 1;
	c.scale(s, s);
	ball(c, arrowShadeG(c), 1.2, 1.2, 11, 9, 1);
	c.beginPath();
	c.moveTo(9, 0);
	c.lineTo(-4.5, -6);
	c.lineTo(-1.4, 0);
	c.lineTo(-4.5, 6);
	c.closePath();
	c.fillStyle = memoGrad(c, 'fx-arrow|' + big, () => {
		const g = c.createLinearGradient(9, 0, -4.5, 0);
		g.addColorStop(0, big ? '#ffc070' : '#ffb868');
		g.addColorStop(0.45, big ? '#ff4a1c' : '#f0682a');
		g.addColorStop(1, big ? '#a8200e' : '#a83a1a');
		return g;
	});
	c.globalAlpha = big ? 0.95 : 0.88;
	c.fill();
	c.globalAlpha = 1;
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.5;
	c.stroke();
	// the lit upper edge (light from above)
	c.fillStyle = 'rgba(255,226,180,0.55)';
	c.beginPath();
	c.moveTo(9, 0);
	c.lineTo(-4.5, -6);
	c.lineTo(-3.6, -4.7);
	c.closePath();
	c.fill();
	c.restore();
}

/** light dust drifting in the air over the view (cx, cy = camera): small warm squares, still in reduced motion */
export function drawAirDust(c: Ctx, cx: number, cy: number, vw: number, vh: number, t: number, tall: boolean, floorY: number, moving: boolean) {
	const tt = moving ? t : 0;
	for (let i = 0; i < 40; i++) {
		const dx = cx + ((((i * 137.5 + tt * (6 + (i % 5))) % vw) + vw) % vw);
		const dy = tall ? cy + 10 + ((i * 89.3 + Math.sin(tt * 0.6 + i) * 14) % (vh - 20)) : 60 + ((i * 89.3 + Math.sin(tt * 0.6 + i) * 14) % (floorY - 80));
		c.fillStyle = `rgba(255,222,176,${0.1 + (i % 4) * 0.05 + 0.05 * Math.sin(tt * 2 + i)})`;
		const s = 0.7 + (i % 3) * 0.35;
		c.fillRect(dx, dy, s, s);
	}
}

/** a soft gold glow (used under loot / secrets) */
export function goldGlow(c: Ctx, x: number, y: number, r: number, a: number) {
	ball(c, goldG(c), x, y, r, r, a);
}

/** floating words in the world and banners on screen: Bahnschrift, a soft dark backing */
export function popupFont(size: number) {
	return `800 ${size}px ${WF_FONT}`;
}

/**
 * The war-film light for the HQ's special rooms (workshop, gym, barbershop, car dealer, garage), after
 * ritningar/art-style/STILGUIDE.md (2026-11-30): one warm source on the LEFT of each room (a bunker slit window, a caged
 * lamp, a fire barrel), the far side falling off into a teal shadow, candy colours muted, a dark ceiling band and a soft
 * contact shadow along the floor. Everything here except the `live*` helpers goes into hqRender's cached room picture,
 * so it costs nothing per frame.
 */
import { WF, WF_FONT, alpha, chromeGrad, CHROME_EDGE, fireGlow, flame, groundShadow, makeRuins, drawRuins, duskSky, sparks, smokeBall } from './warfilm.ts';

import type { WsDeco } from './workshop.ts';

type Ctx = CanvasRenderingContext2D;

export interface Grade {
	/** the room's warm light sources (world units): a = strength, r = reach */
	lights: { x: number; y: number; a?: number; r?: number }[];
	/** the stretch the left → right falloff runs over (defaults to the room; the car hall shares one so there's no seam) */
	span?: [number, number];
	/** how much colour is taken out (0..1) */
	mute?: number;
	/** strength of the teal falloff on the right */
	cool?: number;
}

/**
 * The grade over a room's still picture (walls + props), clipped to the room. Ends the room's still drawing:
 * hqWorkshopArt's stillRoomExtras calls it last for each of the five rooms.
 */
export function roomGrade(c: Ctx, x0: number, x1: number, top: number, bot: number, g: Grade) {
	const w = x1 - x0;
	const h = bot - top;
	const [s0, s1] = g.span ?? [x0, x1];
	const sw = s1 - s0;
	c.save();
	c.beginPath();
	c.rect(x0, top, w, h);
	c.clip();
	// take the candy out of the colours (the saturation of grey, mixed in)
	c.globalCompositeOperation = 'saturation';
	c.globalAlpha = g.mute ?? 0.32;
	c.fillStyle = '#808080';
	c.fillRect(x0, top, w, h);
	c.globalAlpha = 1;
	// a light teal tone in the shadows
	c.globalCompositeOperation = 'soft-light';
	c.fillStyle = 'rgba(30,90,105,0.22)';
	c.fillRect(x0, top, w, h);
	// warm light pooling round each source
	for (const L of g.lights) {
		const a = L.a ?? 1;
		const r = L.r ?? Math.max(w, h) * 0.85;
		const wg = c.createRadialGradient(L.x, L.y, 4, L.x, L.y, r);
		wg.addColorStop(0, `rgba(255,160,80,${0.42 * a})`);
		wg.addColorStop(0.45, `rgba(255,140,70,${0.12 * a})`);
		wg.addColorStop(1, 'rgba(255,150,80,0)');
		c.fillStyle = wg;
		c.fillRect(x0, top, w, h);
	}
	c.globalCompositeOperation = 'screen';
	const sg = c.createLinearGradient(s0, 0, s1, 0);
	sg.addColorStop(0, 'rgba(255,170,90,0.1)');
	sg.addColorStop(0.6, 'rgba(255,170,90,0)');
	c.fillStyle = sg;
	c.fillRect(x0, top, w, h);
	// the far side falls into a cool teal shadow
	c.globalCompositeOperation = 'source-over';
	const cg = c.createLinearGradient(s0 + sw * 0.35, 0, s1, 0);
	cg.addColorStop(0, 'rgba(14,34,40,0)');
	cg.addColorStop(1, `rgba(14,34,40,${0.34 * (g.cool ?? 1)})`);
	c.fillStyle = cg;
	c.fillRect(x0, top, w, h);
	// a dark band under the ceiling, a soft contact shadow along the floor
	const tg = c.createLinearGradient(0, top, 0, top + 46);
	tg.addColorStop(0, 'rgba(8,10,10,0.5)');
	tg.addColorStop(1, 'rgba(8,10,10,0)');
	c.fillStyle = tg;
	c.fillRect(x0, top, w, 46);
	const fg = c.createLinearGradient(0, bot - 22, 0, bot);
	fg.addColorStop(0, 'rgba(8,10,10,0)');
	fg.addColorStop(1, 'rgba(8,10,10,0.34)');
	c.fillStyle = fg;
	c.fillRect(x0, bot - 22, w, 22);
	c.restore();
}

/**
 * What glows in each room (signs, window glass, bulbs), drawn AFTER the grade so the grade doesn't dim it. Each room's
 * art module fills in its own entry when it loads; hqWorkshopArt's stillRoomExtras calls it right after roomGrade.
 */
export const ROOM_GLOW: Partial<Record<string, (c: Ctx, d: WsDeco | null) => void>> = {};

/** a sign in the war-film font: muted letters, a soft glow when lit (still layers only: shadowBlur) */
export function wfSign(c: Ctx, text: string, x: number, y: number, size: number, col: string, glow: string | null = null, align: CanvasTextAlign = 'center', weight = 700, spacing = 0.08) {
	c.save();
	c.font = `${weight} ${size}px ${WF_FONT}`;
	c.textAlign = align;
	c.textBaseline = 'alphabetic';
	if ('letterSpacing' in c) (c as Ctx & { letterSpacing: string }).letterSpacing = `${(size * spacing).toFixed(2)}px`;
	if (glow) {
		c.shadowColor = glow;
		c.shadowBlur = size * 0.7;
	}
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.restore();
}

/** a stencilled label (no glow), a little worn: the base letters plus a faint lit copy nudged up-left */
export function stencilWF(c: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center') {
	c.save();
	c.font = `700 ${size}px ${WF_FONT}`;
	c.textAlign = align;
	if ('letterSpacing' in c) (c as Ctx & { letterSpacing: string }).letterSpacing = `${(size * 0.1).toFixed(2)}px`;
	c.fillStyle = 'rgba(8,10,10,0.55)';
	c.fillText(text, x + size * 0.05, y + size * 0.06);
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.restore();
}

/** a dark plate with depth for a sign: gradient, inner top highlight, soft drop shadow and the thin yellow hot edge */
export function signPlate(c: Ctx, x: number, y: number, w: number, h: number, r = 3, hot = true) {
	c.save();
	c.fillStyle = 'rgba(6,8,8,0.45)';
	c.beginPath();
	c.roundRect(x + 1.5, y + 2, w, h, r);
	c.fill();
	const g = c.createLinearGradient(0, y, 0, y + h);
	g.addColorStop(0, '#3a3a30');
	g.addColorStop(1, '#16170f');
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.fillStyle = g;
	c.fill();
	c.strokeStyle = hot ? 'rgba(255,196,60,0.7)' : 'rgba(10,14,14,0.6)';
	c.lineWidth = hot ? 0.7 : 0.5;
	c.stroke();
	c.fillStyle = 'rgba(255,215,160,0.14)';
	c.fillRect(x + r, y + 0.8, w - r * 2, 0.7);
	c.restore();
}

const RUINS = new Map<string, ReturnType<typeof makeRuins>[]>();
/**
 * A window onto the burning city at dusk (sky, low sun, two rows of ruins, a fire-lit window or two), with a frame,
 * glazing bars and a sill. `sun` 0..1 = how far across the low sun sits; `bars` = vertical bars.
 */
export function duskWindow(c: Ctx, x: number, y: number, w: number, h: number, seed: number, sun = 0.2, bars = 1, frame = '#2c2e28') {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	duskSky(c, x, y, w, h, x + w * sun, y + h * 0.9);
	const key = `${seed}|${x}|${w}|${h}`;
	let rows = RUINS.get(key);
	if (!rows) {
		rows = [makeRuins(seed, x - 6, x + w + 6, y + h * 0.6, h * 0.14, w * 0.08 + 6, w * 0.1 + 6), makeRuins(seed + 7, x - 8, x + w + 8, y + h * 0.74, h * 0.12, w * 0.1 + 8, w * 0.14 + 8)];
		RUINS.set(key, rows);
	}
	drawRuins(c, rows[0], y + h + 2, false);
	// a slow column of smoke behind the near ruins
	smokeBall(c, x + w * 0.7, y + h * 0.55, h * 0.2, 0.45);
	smokeBall(c, x + w * 0.62, y + h * 0.35, h * 0.28, 0.3);
	drawRuins(c, rows[1], y + h + 2, true, 1.3);
	// glass: a cool reflection band and a little dust
	const gl = c.createLinearGradient(x, y, x + w, y + h);
	gl.addColorStop(0, 'rgba(255,230,190,0.1)');
	gl.addColorStop(0.35, 'rgba(255,230,190,0)');
	gl.addColorStop(0.6, 'rgba(160,200,210,0.08)');
	gl.addColorStop(1, 'rgba(20,40,46,0.25)');
	c.fillStyle = gl;
	c.fillRect(x, y, w, h);
	c.restore();
	// frame, bars, sill (steel, lit from the left)
	c.save();
	c.strokeStyle = frame;
	c.lineWidth = 3;
	c.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
	c.strokeStyle = 'rgba(255,215,160,0.25)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(x - 3, y + h + 3);
	c.lineTo(x - 3, y - 3);
	c.lineTo(x + w + 3, y - 3);
	c.stroke();
	for (let i = 1; i <= bars; i++) {
		const bx = x + (w * i) / (bars + 1);
		c.fillStyle = frame;
		c.fillRect(bx - 1, y, 2, h);
		c.fillStyle = 'rgba(255,215,160,0.22)';
		c.fillRect(bx - 1, y, 0.6, h);
	}
	const sg = c.createLinearGradient(0, y + h + 1, 0, y + h + 6);
	sg.addColorStop(0, '#6a6656');
	sg.addColorStop(1, '#2a2a22');
	c.fillStyle = sg;
	c.fillRect(x - 5, y + h + 1, w + 10, 5);
	c.fillStyle = 'rgba(255,196,60,0.55)';
	c.fillRect(x - 5, y + h + 1, w + 10, 0.6);
	c.restore();
}

/** a soft warm beam from a window falling down to the right onto the floor (screen blend, still layer) */
export function lightShaft(c: Ctx, x: number, y: number, w: number, h: number, floorY: number, lean: number, a = 0.16) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const g = c.createLinearGradient(x, y, x + lean, floorY);
	g.addColorStop(0, `rgba(255,190,120,${a})`);
	g.addColorStop(1, 'rgba(255,170,100,0)');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x + w, y + h * 0.15);
	c.lineTo(x + w + lean * 1.25, floorY);
	c.lineTo(x + lean * 0.95, floorY);
	c.closePath();
	c.fill();
	// the patch of light on the floor
	const px = x + lean * 1.1 + w / 2;
	const pg = c.createRadialGradient(px, floorY, 2, px, floorY, w * 1.6 + 20);
	pg.addColorStop(0, `rgba(255,190,120,${a * 1.2})`);
	pg.addColorStop(1, 'rgba(255,190,120,0)');
	c.save();
	c.translate(px, floorY);
	c.scale(1, 0.14);
	c.translate(-px, -floorY);
	c.fillStyle = pg;
	c.fillRect(px - w * 2 - 20, floorY - w * 2 - 20, w * 4 + 40, w * 4 + 40);
	c.restore();
	c.restore();
}

/** a caged bulkhead work lamp on the wall (still part: bracket, cage, a warm bulb); its glow is liveLampGlow */
export function cageLamp(c: Ctx, x: number, y: number) {
	c.save();
	// the bracket
	c.fillStyle = '#2a2c28';
	c.fillRect(x - 1.2, y - 9, 2.4, 6);
	c.fillStyle = 'rgba(255,215,160,0.2)';
	c.fillRect(x - 1.2, y - 9, 0.6, 6);
	// the warm haze on the wall round it
	const hz = c.createRadialGradient(x, y + 3, 1, x, y + 3, 46);
	hz.addColorStop(0, 'rgba(255,190,110,0.32)');
	hz.addColorStop(1, 'rgba(255,170,90,0)');
	c.fillStyle = hz;
	c.fillRect(x - 46, y - 43, 92, 92);
	// bulb + glass
	const bg = c.createRadialGradient(x - 1, y + 2, 0.3, x, y + 3, 5);
	bg.addColorStop(0, '#fff6dc');
	bg.addColorStop(0.5, '#ffd27a');
	bg.addColorStop(1, '#c87a2a');
	c.fillStyle = bg;
	c.beginPath();
	c.ellipse(x, y + 3, 4, 5, 0, 0, Math.PI * 2);
	c.fill();
	// the cage: steel wires
	c.strokeStyle = '#3a3c36';
	c.lineWidth = 0.7;
	c.beginPath();
	c.ellipse(x, y + 3, 4.6, 5.6, 0, 0, Math.PI * 2);
	c.moveTo(x, y - 2.6);
	c.lineTo(x, y + 8.6);
	c.moveTo(x - 4.6, y + 3);
	c.lineTo(x + 4.6, y + 3);
	c.stroke();
	c.fillStyle = chromeGrad(c, y - 4, y - 1);
	c.fillRect(x - 3, y - 4, 6, 2.6);
	c.restore();
}
/** the lamp's light, every frame (cheap: one gradient, a slow flicker) */
export function liveLampGlow(c: Ctx, x: number, y: number, t: number, r = 34) {
	const k = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
	c.save();
	c.globalCompositeOperation = 'lighter';
	const g = c.createRadialGradient(x, y + 3, 0, x, y + 3, r);
	g.addColorStop(0, `rgba(255,170,80,${(0.22 * k).toFixed(3)})`);
	g.addColorStop(1, 'rgba(255,150,60,0)');
	c.fillStyle = g;
	c.fillRect(x - r, y + 3 - r, r * 2, r * 2);
	c.restore();
}

/** an oil-drum fire barrel standing on (x, bot): the drum (still part). Its fire is liveFireBarrel. */
export function fireBarrel(c: Ctx, x: number, bot: number) {
	const w = 16;
	const h = 22;
	const x0 = x - w / 2;
	groundShadow(c, x, bot, 22, 0.55);
	// the warm pool the fire throws on the wall and floor
	const pool = c.createRadialGradient(x, bot - h - 6, 2, x, bot - h - 6, 80);
	pool.addColorStop(0, 'rgba(255,120,40,0.28)');
	pool.addColorStop(0.5, 'rgba(255,100,30,0.08)');
	pool.addColorStop(1, 'rgba(255,90,30,0)');
	c.fillStyle = pool;
	c.fillRect(x - 80, bot - h - 86, 160, 160);
	// the drum: rusted steel lit from the left, the fire reflected at the rim
	const g = c.createLinearGradient(x0, 0, x0 + w, 0);
	g.addColorStop(0, '#8a6a4a');
	g.addColorStop(0.35, '#5a4434');
	g.addColorStop(1, '#1e1a16');
	c.beginPath();
	c.roundRect(x0, bot - h, w, h, 1.6);
	c.fillStyle = g;
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.55)';
	c.lineWidth = 0.5;
	c.stroke();
	// rolled hoops
	for (const hy of [bot - h + 6, bot - 7]) {
		c.fillStyle = 'rgba(14,10,8,0.55)';
		c.fillRect(x0, hy, w, 1.4);
		c.fillStyle = 'rgba(255,200,140,0.18)';
		c.fillRect(x0, hy - 0.6, w, 0.6);
	}
	// rust streaks, a punched air hole glowing
	c.fillStyle = 'rgba(120,60,30,0.35)';
	c.fillRect(x0 + 4, bot - h + 2, 1.2, 9);
	c.fillRect(x0 + 10, bot - h + 9, 1, 7);
	c.fillStyle = '#ff8a2a';
	c.beginPath();
	c.arc(x0 + 5, bot - 11, 1.1, 0, Math.PI * 2);
	c.arc(x0 + 10.5, bot - 12, 0.9, 0, Math.PI * 2);
	c.fill();
	// the rim, hot
	c.fillStyle = '#2a201a';
	c.beginPath();
	c.ellipse(x, bot - h, w / 2, 1.8, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(255,150,60,0.75)';
	c.beginPath();
	c.ellipse(x, bot - h + 0.3, w / 2 - 1.4, 1.1, 0, 0, Math.PI * 2);
	c.fill();
}
/** the barrel's fire, every frame: glow pool, flame, a few embers (no embers without motion) */
export function liveFireBarrel(c: Ctx, x: number, bot: number, t: number, moving: boolean) {
	const top = bot - 22;
	c.save();
	c.globalCompositeOperation = 'lighter';
	fireGlow(c, x, top - 6, 46, 0.3 + 0.07 * Math.sin(t * 11));
	c.restore();
	flame(c, x, top + 0.5, 13, 17, t, 7);
	sparks(c, x - 14, top - 60, 28, 56, t, 9, 5, moving);
}

/** chrome trim (a thin rod or rail): chrome gradient across it and its dark contour */
export function chromeBar(c: Ctx, x: number, y: number, w: number, h: number, r = 1) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.fillStyle = chromeGrad(c, y, y + h);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.5;
	c.stroke();
}


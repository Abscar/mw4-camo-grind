/**
 * The HQ's "Krigsfilm + Abscar" pieces (STILGUIDE.md, chosen 2026-11-30) that hqRender.ts puts into its rooms: the dusk
 * sky over the Helipad with far ruins and a little smoke, a barred window letting the low sun into the locker room,
 * sandbags, a burning oil drum, and the per-room light pass (muted colours, warm from the left, teal on the right).
 * Still parts are drawn into hqRender's cached room pictures; only the fire, smoke and searchlights redraw per frame.
 */
import { WF, WF_FONT, alpha, baked, drawRuins, duskSky, fireGlow, flame, lightGrad, litCol, makeRuins, memoGrad, shadeCol, smokeBall, sparks, type Ruin } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

// ---------------------------------------------------------------------------------------------------------------------
// the sky over the Helipad (world units: the room is x 960 … 1440, the sky -40 … the floor)

const SKY_X0 = 958;
const SKY_X1 = 1444;
/** the low sun sits on the horizon at the left of the room (light from the left, like everywhere) */
const SUN = { x: 1000, y: 236 };
/** far ruins rise high enough to show over the chopper; near ones are lower and darker */
const FAR: Ruin[] = makeRuins(57, SKY_X0, SKY_X1, 112, 56, 14, 24);
const NEAR: Ruin[] = makeRuins(91, SKY_X0, SKY_X1, 176, 36, 20, 24).filter((_, i) => i % 3 !== 2);
/**
 * The two burning ruins, far off: tall ones that show over the chopper (by the fire escape, and between the rotor
 * towers), well above where heads are. Live, so they must sit where nothing still stands in front of them.
 */
const FIRES = [1064, 1206].map((want) => {
	const score = (b: Ruin) => Math.abs(b.x + b.w / 2 - want) + Math.max(0, b.top - 128) * 3;
	let best = FAR[0];
	for (const b of FAR) if (score(b) < score(best)) best = b;
	return { x: best.x + best.w * 0.5, y: best.top + 2, w: Math.min(10, best.w * 0.4) };
});
/** a few window holes in the near ruins that flicker orange, only where no still prop stands in front (drums, the oil drum, the mast) */
const LIT_WINDOWS = NEAR.flatMap((b, i) => {
	const x = b.x + 5 + ((i * 7) % Math.max(1, b.w - 12));
	const free = (x > 1006 && x < 1034) || (x > 1094 && x < 1376);
	return i % 2 === 1 && free ? [{ x, y: b.top + 16 + ((i * 11) % 18), k: i }] : [];
});

/** the still sky: dusk gradient, sun haze, a pale moon high up, far + near ruins, a band of low smoke (cached) */
export function heliSkyStill(c: Ctx, top: number, bot: number) {
	duskSky(c, SKY_X0, top, SKY_X1 - SKY_X0, bot - top, SUN.x, SUN.y);
	// a pale moon high on the right, like the one over the rooftop view (dusk: faint)
	const mg = c.createRadialGradient(1386, 30, 4, 1386, 30, 46);
	mg.addColorStop(0, 'rgba(230,226,210,0.16)');
	mg.addColorStop(1, 'rgba(230,226,210,0)');
	c.fillStyle = mg;
	c.fillRect(1340, -16, 92, 92);
	c.fillStyle = 'rgba(232,228,214,0.72)';
	c.beginPath();
	c.arc(1386, 30, 11, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(150,146,134,0.35)';
	for (const [cx, cy, rr] of [
		[1382, 27, 2.6],
		[1390, 34, 2],
		[1389, 25, 1.4]
	])
		(c.beginPath(), c.arc(cx, cy, rr, 0, Math.PI * 2), c.fill());
	// the far ruins, hazy
	drawRuins(c, FAR, bot, false);
	const hz = c.createLinearGradient(0, 120, 0, bot);
	hz.addColorStop(0, 'rgba(160,122,82,0)');
	hz.addColorStop(1, 'rgba(176,128,82,0.32)');
	c.fillStyle = hz;
	c.fillRect(SKY_X0, 120, SKY_X1 - SKY_X0, bot - 120);
	// a frozen band of dark smoke hanging over the city (the live columns rise through it)
	for (let i = 0; i < 9; i++) smokeBall(c, 980 + i * 56 + ((i * 37) % 23), 92 + ((i * 53) % 30), 38 + ((i * 17) % 20), 0.22);
	// the near ruins with their black window holes, lit a touch on the left by the low sun
	drawRuins(c, NEAR, bot, true);
	c.fillStyle = 'rgba(255,190,120,0.22)';
	for (const b of NEAR) c.fillRect(b.x, b.top + 4, 1.2, bot - b.top - 4);
	// warm dust low over the rooftops
	const lo = c.createLinearGradient(0, bot - 40, 0, bot);
	lo.addColorStop(0, 'rgba(207,142,80,0)');
	lo.addColorStop(1, 'rgba(207,142,80,0.22)');
	c.fillStyle = lo;
	c.fillRect(SKY_X0, bot - 40, SKY_X1 - SKY_X0, 40);
}

/** the moving sky: two smoke columns, the burning ruins, flickering windows, two searchlights */
export function heliSkyLive(c: Ctx, t: number, moving: boolean) {
	// searchlights sweeping up from the city (soft, screen-blended)
	c.save();
	c.globalCompositeOperation = 'screen';
	for (const [bx, ph] of [
		[1100, 0],
		[1330, 2.1]
	] as const) {
		const a = -Math.PI / 2 + Math.sin((moving ? t : 0) * 0.3 + ph) * 0.5;
		const len = 300;
		const g = c.createLinearGradient(bx, 220, bx + Math.cos(a) * len, 220 + Math.sin(a) * len);
		g.addColorStop(0, 'rgba(255,236,200,0.16)');
		g.addColorStop(1, 'rgba(255,236,200,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(bx, 220);
		c.lineTo(bx + Math.cos(a - 0.05) * len, 220 + Math.sin(a - 0.05) * len);
		c.lineTo(bx + Math.cos(a + 0.05) * len, 220 + Math.sin(a + 0.05) * len);
		c.fill();
	}
	c.restore();
	// smoke rising out of the city behind the chopper, slowly, growing
	smokeColumnAt(c, 1160, 196, t, 1, moving);
	smokeColumnAt(c, 1318, 200, t, 2, moving);
	// the window holes that fire lights from inside
	for (const w of LIT_WINDOWS) {
		c.fillStyle = `rgba(255,140,60,${0.4 + 0.25 * Math.sin(t * 8 + w.k * 3)})`;
		c.fillRect(w.x, w.y, 3, 4);
	}
	// two far ruins burning (2 of the 3 fire sources on this screen; the oil drum is the third)
	FIRES.forEach((f, i) => {
		smokeColumnAt(c, f.x + 2, f.y - 8, t, 4 + i, moving, 0.55);
		glowFast(c, f.x, f.y - 3, 26, 0.28 + 0.05 * Math.sin(t * 9 + i));
		flame(c, f.x, f.y, f.w, 8 + i * 2, t, 2 + i * 3);
	});
}

/** a smoke column (warfilm's smokeColumn, a bit thinner and taller for the far city) */
function smokeColumnAt(c: Ctx, x: number, y: number, t: number, seed: number, moving: boolean, k = 1) {
	const tt = moving ? t : 0;
	const puffs = k < 1 ? 4 : 5;
	for (let i = 0; i < puffs; i++) {
		const f = (tt * 0.03 + i / puffs + seed * 0.37) % 1;
		smokeFast(c, x + f * 46 * k + Math.sin(f * 6 + seed) * 5, y - f * 190 * k, (7 + f * 34) * k, 0.5 * (1 - f) * (0.4 + 0.6 * Math.min(1, f * 5)));
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// props

/** a stack of sandbags standing on `bot`, cols wide at the bottom, rows high (bags 13 x 6) */
export function sandbags(c: Ctx, x: number, bot: number, cols: number, rows: number) {
	const bw = 13;
	const bh = 6;
	// a soft contact shadow, nudged right (away from the light)
	c.fillStyle = 'rgba(10,12,10,0.4)';
	c.beginPath();
	c.ellipse(x + (cols * bw) / 2 + 3, bot, (cols * bw) / 2 + 5, 2.2, 0, 0, Math.PI * 2);
	c.fill();
	for (let row = 0; row < rows; row++) {
		const n = cols - (row > 0 && row % 2 ? 1 : 0) - (row === rows - 1 && rows > 2 ? 1 : 0);
		const ox = x + ((cols - n) * bw) / 2;
		for (let i = 0; i < n; i++) {
			const bx = ox + i * bw;
			const by = bot - (row + 1) * (bh - 0.6);
			const col = (i + row) % 3 === 0 ? WF.sand : (i + row) % 3 === 1 ? '#8e7f5c' : '#a39270';
			c.beginPath();
			c.roundRect(bx, by, bw - 0.6, bh, 2.6);
			c.fillStyle = lightGrad(c, bx, by, bw, bh, col);
			c.fill();
			c.strokeStyle = 'rgba(10,14,14,0.5)';
			c.lineWidth = 0.5;
			c.stroke();
			// the tied-off end and a seam
			c.fillStyle = alpha(WF.sandDark, 0.7);
			c.fillRect(bx + bw - 3.4, by + 1.4, 0.7, bh - 2.8);
			c.fillStyle = 'rgba(255,225,170,0.22)';
			c.fillRect(bx + 2, by + 0.6, bw - 6, 0.6);
		}
	}
}

/** an oil drum standing on `bot` (rusty olive, lit from the left, a dented rim); the fire on top is `drumFire` */
export function oilDrum(c: Ctx, x: number, bot: number, col = '#5a4a32') {
	const w = 22;
	const h = 30;
	c.fillStyle = 'rgba(10,12,10,0.45)';
	c.beginPath();
	c.ellipse(x + 3, bot, 14, 2.4, 0, 0, Math.PI * 2);
	c.fill();
	const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
	g.addColorStop(0, litCol(col));
	g.addColorStop(0.3, col);
	g.addColorStop(1, shadeCol(col));
	c.fillStyle = g;
	c.beginPath();
	c.roundRect(x - w / 2, bot - h, w, h, 1.5);
	c.fill();
	// hoops, rust streaks, the open top
	c.fillStyle = 'rgba(10,14,14,0.45)';
	c.fillRect(x - w / 2, bot - 21, w, 1.4);
	c.fillRect(x - w / 2, bot - 10, w, 1.4);
	c.fillStyle = 'rgba(255,215,160,0.16)';
	c.fillRect(x - w / 2, bot - 22, w, 0.6);
	c.fillRect(x - w / 2, bot - 11, w, 0.6);
	c.fillStyle = 'rgba(110,52,22,0.45)';
	for (const [dx, dy, hh] of [
		[-6, 4, 9],
		[2, 12, 7],
		[6, 2, 12]
	])
		c.fillRect(x + dx, bot - h + dy, 1.2, hh);
	c.fillStyle = shadeCol('#3a3026');
	c.beginPath();
	c.ellipse(x, bot - h, w / 2, 2.6, 0, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = litCol(col);
	c.lineWidth = 0.8;
	c.beginPath();
	c.ellipse(x, bot - h, w / 2 - 0.4, 2.3, 0, Math.PI * 0.9, Math.PI * 2.1);
	c.stroke();
}

/** the fire burning in an oil drum (live): glow pool, flame, a few sparks, a thin smoke wisp */
export function drumFire(c: Ctx, x: number, bot: number, t: number, moving: boolean) {
	const top = bot - 30;
	glowFast(c, x, top - 6, 70, 0.34 + 0.05 * Math.sin(t * 11));
	flame(c, x, top + 1, 18, 22, t, 7);
	// the rim glows where the fire licks it
	c.fillStyle = 'rgba(255,160,60,0.55)';
	c.fillRect(x - 10, top - 0.6, 20, 1);
	sparks(c, x - 14, top - 70, 28, 64, t, 8, 5, moving);
	const tt = moving ? t : 0;
	for (let i = 0; i < 4; i++) {
		const f = (tt * 0.06 + i / 4) % 1;
		smokeFast(c, x + f * 16 + Math.sin(f * 7 + i) * 3, top - 24 - f * 70, 6 + f * 14, 0.42 * (1 - f));
	}
}

/**
 * A barred slit window high in a wall with the dusk outside (ruins on the horizon), and the low sun's warm shaft
 * falling in and down to the right. Still (cached with the room).
 */
export function duskWindow(c: Ctx, x: number, y: number, w: number, h: number, floorY: number) {
	// the warm shaft first, so the frame sits on top of where it starts
	c.save();
	c.globalCompositeOperation = 'screen';
	const sx = x + w * 0.5;
	const g = c.createLinearGradient(sx, y, sx + 90, floorY);
	g.addColorStop(0, 'rgba(255,190,120,0.3)');
	g.addColorStop(1, 'rgba(255,170,100,0)');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x + 2, y + 2);
	c.lineTo(x + w - 2, y + 2);
	c.lineTo(x + w + 150, floorY);
	c.lineTo(x + 40, floorY);
	c.closePath();
	c.fill();
	c.restore();
	// the recess and the view outside
	c.fillStyle = shadeCol(WF.concreteDark);
	c.beginPath();
	c.roundRect(x - 4, y - 4, w + 8, h + 8, 2);
	c.fill();
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	duskSky(c, x, y - h * 0.6, w, h * 1.6, x + w * 0.2, y + h);
	c.fillStyle = WF.ruinFar;
	for (let i = 0, px = x; px < x + w; i++) {
		const bw = 5 + ((i * 7) % 6);
		const bh = 6 + ((i * 13) % 11);
		c.fillRect(px, y + h - bh, bw, bh);
		px += bw + 1;
	}
	c.restore();
	// sill (lit top, the yellow hot edge on it) and the bars
	c.fillStyle = litCol(WF.concrete);
	c.fillRect(x - 6, y + h + 2, w + 12, 4);
	c.fillStyle = 'rgba(255,196,60,0.55)';
	c.fillRect(x - 6, y + h + 2, w + 12, 0.6);
	for (let bx = x + 6; bx < x + w - 2; bx += 8) {
		c.fillStyle = WF.steelDark;
		c.fillRect(bx, y, 2, h);
		c.fillStyle = 'rgba(255,200,140,0.35)';
		c.fillRect(bx, y, 0.6, h);
	}
	c.fillStyle = WF.steelDark;
	c.fillRect(x, y + h * 0.5, w, 1.6);
}

// ---------------------------------------------------------------------------------------------------------------------
// the light pass

/**
 * Over one room's still picture: mute the colours (a part-way desaturate), then the room's own light from the left
 * (warm) and the teal shadow towards the right. Cached with the room, so it costs nothing per frame.
 */
export function roomGrade(c: Ctx, x0: number, x1: number, top: number, bot: number, mute = 0.32) {
	const w = x1 - x0;
	c.save();
	c.beginPath();
	c.rect(x0, top, w, bot - top + 9);
	c.clip();
	c.globalCompositeOperation = 'saturation';
	c.globalAlpha = mute;
	c.fillStyle = '#808080';
	c.fillRect(x0, top, w, bot - top + 9);
	c.globalAlpha = 1;
	c.globalCompositeOperation = 'soft-light';
	c.fillStyle = 'rgba(30,90,105,0.3)';
	c.fillRect(x0, top, w, bot - top + 9);
	c.globalCompositeOperation = 'screen';
	const warm = c.createLinearGradient(x0, 0, x0 + w * 0.6, 0);
	warm.addColorStop(0, 'rgba(255,170,90,0.17)');
	warm.addColorStop(1, 'rgba(255,170,90,0)');
	c.fillStyle = warm;
	c.fillRect(x0, top, w * 0.6, bot - top + 9);
	c.globalCompositeOperation = 'source-over';
	const cool = c.createLinearGradient(x0 + w * 0.45, 0, x1, 0);
	cool.addColorStop(0, 'rgba(29,58,66,0)');
	cool.addColorStop(1, 'rgba(29,58,66,0.26)');
	c.fillStyle = cool;
	c.fillRect(x0 + w * 0.45, top, w * 0.55, bot - top + 9);
	c.restore();
}

/** the sign by a door: a dark army-green plate with the thin yellow hot edge, beige Bahnschrift text */
export function warSign(c: Ctx, bx: number, y: number, w: number, text: string, tx: number, align: CanvasTextAlign) {
	c.save();
	c.shadowColor = 'rgba(0,0,0,0.5)';
	c.shadowBlur = 3;
	c.shadowOffsetY = 1;
	c.beginPath();
	c.roundRect(bx, y - 9, w, 13, 2.5);
	c.fillStyle = memoGrad(c, `sign${y}`, () => {
		const g = c.createLinearGradient(0, y - 9, 0, y + 4);
		g.addColorStop(0, WF.btnTop);
		g.addColorStop(1, WF.btnBot);
		return g;
	});
	c.fill();
	c.restore();
	c.strokeStyle = 'rgba(255,196,60,0.62)';
	c.lineWidth = 0.6;
	c.stroke();
	c.fillStyle = 'rgba(255,225,170,0.18)';
	c.fillRect(bx + 2, y - 8.4, w - 4, 0.6);
	c.font = `700 8px ${WF_FONT}`;
	c.textAlign = align;
	c.fillStyle = WF.hudText;
	c.fillText(text, tx, y);
	c.textAlign = 'left';
}

// ---------------------------------------------------------------------------------------------------------------------
// sprites for the live smoke and glow: one soft ball drawn once, then stamped (a radial gradient per puff per frame
// costs far more than a scaled drawImage)

/** warfilm's smokeBall look, stamped from a cached sprite; falls back to smokeBall without a DOM */
function smokeFast(c: Ctx, x: number, y: number, r: number, a: number) {
	const s = baked('hq-smoke-sprite', 64, 64, 1, (d) => smokeBall(d, 32, 32, 32, 1));
	if (!s) return smokeBall(c, x, y, r, a);
	c.globalAlpha = Math.max(0, Math.min(1, a));
	c.drawImage(s, x - r, y - r, r * 2, r * 2);
	c.globalAlpha = 1;
}
/** warfilm's fireGlow look (an orange pool), stamped from a cached sprite */
function glowFast(c: Ctx, x: number, y: number, r: number, a: number) {
	const s = baked('hq-glow-sprite', 64, 64, 1, (d) => fireGlow(d, 32, 32, 32, 1));
	if (!s) return fireGlow(c, x, y, r, a);
	c.globalAlpha = Math.max(0, Math.min(1, a));
	c.drawImage(s, x - r, y - r, r * 2, r * 2);
	c.globalAlpha = 1;
}

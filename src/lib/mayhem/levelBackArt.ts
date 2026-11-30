/**
 * The arena backgrounds in the "Krigsfilm + Abscar" look (ritningar/art-style/STILGUIDE.md, 2026-11-30; replaces the
 * flat 2026-11-22 / 11-23 / 11-29 pictures from render.ts). Our own drawings: the office at night, the Burgi Burgers
 * diner, the warehouse, the HQ's Simulation room, the skyscraper going up (tower), the depths (sewers), Burgi's
 * burger factory and the docks at night. Every place keeps its identity (signs, windows, vats, containers…) but gets
 * the war film's light: a warm low light from the LEFT (dusk windows, fires, lamps), teal shadows on the right, haze,
 * a far burning city through the windows and at most one or two fires per screen, low on the floor so never behind a
 * head (heads stand ~80–90 above the floor).
 * Each picture is one W-wide tile (patterns repeat every W); the tall arenas' tile is UH tall and repeats upwards.
 * They're baked once per scale by render.ts (bgCache); only `drawArenaFx` runs per frame (flames, smoke, sparks, the
 * helicopter), and it is cheap and still under battery saver / reduced motion.
 */
import { FLOOR, H, W, type Arena } from './engine.ts';
import { WF, WF_FONT, alpha, baked, chromeGrad, dust, duskSky, fireGlow, flame, hotEdge, litCol, makeRuins, memoGrad, mix, ruinPath, shadeCol, sideGrad, smokeBall, sparks, topGrad, type Ruin } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;
type Id = Arena['id'];

/** the tall arenas' tile height (repeats upwards; the base picture uses it too) */
export const UH = 480;

function seeded(seed: number) {
	let s = (seed % 2147483646) + 1;
	return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const EDGE = 'rgba(10,14,14,0.5)';

// ---------- small shared pieces ----------

/** a rounded box with a left-lit gradient and the soft edge */
function box(c: Ctx, x: number, y: number, w: number, h: number, col: string, r = 1.5, edge = true) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.fillStyle = sideGrad(c, x, x + w, col);
	c.fill();
	if (edge) {
		c.strokeStyle = EDGE;
		c.lineWidth = 0.5;
		c.stroke();
	}
}
/** a gentle left-lit gradient for big wall areas (k = how much of the full warm / teal swing) */
function softSide(c: Ctx, x0: number, x1: number, col: string, k = 0.35): CanvasGradient {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	g.addColorStop(0, mix(col, WF.warm, 0.3 * k));
	g.addColorStop(0.5, col);
	g.addColorStop(1, mix(col, WF.cool, 0.42 * k));
	return g;
}
/** a thin lit lip on top of something (the low sun catching an edge) */
function lip(c: Ctx, x: number, y: number, w: number, a = 0.22) {
	c.fillStyle = `rgba(255,215,160,${a})`;
	c.fillRect(x, y, w, 0.9);
}

/**
 * A dusk view through a window: sky, far ruins, near ruins with dark holes and a few fire-lit windows, maybe a fire
 * with smoke on a far roof (`fire` true / 'far') or on a near one ('near', for tall windows: it shows lower down).
 * farAt / nearAt = where the two ruin rows stand (fraction of the window's height).
 */
function duskView(c: Ctx, x: number, y: number, w: number, h: number, seed: number, fire: boolean | 'far' | 'near' = false, farAt = 0.58, nearAt = 0.76) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	duskSky(c, x, y - h * 0.9, w, h * 1.95, x + w * 0.15, y + h);
	const far: Ruin[] = makeRuins(seed, x - 8, x + w + 8, y + h * farAt, Math.min(h * 0.16, 40), 8, 14);
	for (const b of far) {
		ruinPath(c, b, y + h + 2);
		c.fillStyle = WF.ruinFar;
		c.fill();
	}
	// the haze between the far and the near ruins, lit by the low sun (warm at the bottom)
	const hz = c.createLinearGradient(0, y + h * farAt, 0, y + h);
	hz.addColorStop(0, 'rgba(200,140,84,0)');
	hz.addColorStop(1, 'rgba(206,142,82,0.32)');
	c.fillStyle = hz;
	c.fillRect(x, y + h * farAt, w, h * (1 - farAt));
	const roofFire = (b: Ruin) => {
		const fx = b.x + b.w * 0.5, fy = b.top + 3;
		fireGlow(c, fx, fy, 34, 0.45);
		for (let i = 0; i < 5; i++) smokeBall(c, fx + i * 7, fy - 10 - i * 11, 8 + i * 4, 0.42 - i * 0.06);
		flame(c, fx, fy, 9, 10, 0.4, seed);
	};
	if (fire === true || fire === 'far') roofFire(far[Math.min(far.length - 1, 2 + (seed % 3))]);
	const near: Ruin[] = makeRuins(seed + 7, x - 8, x + w + 8, y + h * nearAt, Math.min(h * 0.12, 30), 12, 16);
	for (const b of near) {
		ruinPath(c, b, y + h + 2);
		c.fillStyle = WF.ruinNear;
		c.fill();
		for (let yy = b.top + 8; yy < y + h - 3; yy += 7)
			for (let xx = b.x + 3; xx < b.x + b.w - 4; xx += 6) {
				const v = ((xx * 7 + yy * 3) | 0) % 9;
				if (v === 0) {
					c.fillStyle = 'rgba(255,140,60,0.5)';
					c.fillRect(xx, yy, 2, 3);
				} else if (v < 3) {
					c.fillStyle = WF.ruinHole;
					c.fillRect(xx, yy, 2, 3);
				}
			}
		// the low sun catching each near ruin's left edge
		c.fillStyle = 'rgba(255,190,120,0.16)';
		c.fillRect(b.x, b.top + 2, 1, y + h - b.top);
	}
	// on the tallest near roof clear of the window's edges (high: never right behind a head)
	if (fire === 'near') roofFire([...near].filter((b) => b.x > x + 10 && b.x + b.w < x + w - 10).sort((a, b) => a.top - b.top)[0] ?? near[0]);
	c.restore();
}

/**
 * A warm slanted light shaft falling down-right from a window's sill (light from the left) that keeps some of its light
 * where it lands and leaves a lit patch on the floor (fix-lvl: the floor zone is where the camera is). Drawn again one
 * tile to the left when it runs past the tile's right edge, so the picture still repeats every W.
 */
function shaft(c: Ctx, x: number, y: number, w: number, y1: number, a = 0.1, slats = 0, land = true) {
	const off = (y1 - y) * 0.42;
	if (x + w + off > W) shaftAt(c, x - W, y, w, y1, a, slats, land, off, false);
	shaftAt(c, x, y, w, y1, a, slats, land, off, land);
}
function shaftAt(c: Ctx, x: number, y: number, w: number, y1: number, a: number, slats: number, land: boolean, off: number, push: boolean) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const g = c.createLinearGradient(0, y, 0, y1);
	g.addColorStop(0, `rgba(255,190,120,${a})`);
	g.addColorStop(1, `rgba(255,176,104,${land ? a * 0.42 : 0})`);
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x + w, y);
	c.lineTo(x + w + off, y1);
	c.lineTo(x + off, y1);
	c.closePath();
	c.fill();
	if (push) LANDS.push([x + off, x + w + off, y1, a * 1.25]);
	if (slats) {
		// the blinds cut the light into bands
		c.globalCompositeOperation = 'source-over';
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(x + w, y);
		c.lineTo(x + w + off, y1);
		c.lineTo(x + off, y1);
		c.closePath();
		c.clip();
		c.fillStyle = 'rgba(10,16,18,0.12)';
		for (let k = 0; k < 80; k++) {
			const yy = y + k * slats * 2;
			if (yy > y1) break;
			c.beginPath();
			c.moveTo(x - 2, yy);
			c.lineTo(x + w + 2 + (yy - y) * 0.42, yy);
			c.lineTo(x + w + 2 + (yy - y + slats) * 0.42, yy + slats);
			c.lineTo(x - 2, yy + slats);
			c.fill();
		}
	}
	c.restore();
}

/** the floor patches where the shafts land, queued by shaft() and painted over the floor by flushLands() */
const LANDS: [number, number, number, number][] = [];
/** a warm patch of low sun on the floor from x0..x1 at y, skewed down-right like the light, fading to the front */
function floorLight(c: Ctx, x0: number, x1: number, y: number, a: number, depth = 30) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const fl = c.createLinearGradient(0, y, 0, y + depth);
	fl.addColorStop(0, `rgba(255,184,112,${a})`);
	fl.addColorStop(1, 'rgba(255,184,112,0)');
	c.fillStyle = fl;
	c.beginPath();
	c.moveTo(x0, y);
	c.lineTo(x1, y);
	c.lineTo(x1 + depth * 0.6, y + depth);
	c.lineTo(x0 + depth * 0.6, y + depth);
	c.closePath();
	c.fill();
	c.restore();
}
function flushLands(c: Ctx) {
	for (const [x0, x1, y, a] of LANDS) wrapX(x0, x1 + 18, (dx) => floorLight(c, x0 + dx, x1 + dx, y, a));
	LANDS.length = 0;
}

/** each bay's light, every `period` (it must divide W): warm by the window on its left, teal shade deepening
 * towards the next window; repeats cleanly at the tile's edges */
function bayShade(c: Ctx, x: number, period: number, y0: number, y1: number, a = 0.3) {
	for (let x0 = x - Math.ceil(x / period) * period; x0 < W; x0 += period) {
		const g = c.createLinearGradient(x0, 0, x0 + period, 0);
		g.addColorStop(0, 'rgba(255,190,120,0.08)');
		g.addColorStop(0.3, 'rgba(255,190,120,0)');
		g.addColorStop(0.55, 'rgba(14,32,38,0)');
		g.addColorStop(0.88, `rgba(14,32,38,${a})`);
		g.addColorStop(1, `rgba(14,32,38,${a * 0.4})`);
		c.fillStyle = g;
		c.fillRect(x0, y0, period, y1 - y0);
	}
}

/** draw something at x and again one tile over when it pokes past an edge (things near the seam stay whole) */
function wrapX(x0: number, x1: number, draw: (dx: number) => void) {
	draw(0);
	if (x0 < 0) draw(W);
	if (x1 > W) draw(-W);
}

/** a soft round light pool (screen), wrapped at the tile's edges */
function pool(c: Ctx, x: number, y: number, r: number, col: string, a: number, sy = 1) {
	wrapX(x - r, x + r, (dx) => {
		const g = c.createRadialGradient(x + dx, y, 0, x + dx, y, r);
		g.addColorStop(0, alpha(col, a));
		g.addColorStop(0.45, alpha(col, a * 0.35));
		g.addColorStop(1, alpha(col, 0));
		c.save();
		c.globalCompositeOperation = 'screen';
		c.translate(x + dx, y);
		c.scale(1, sy);
		c.translate(-(x + dx), -y);
		c.fillStyle = g;
		c.fillRect(x + dx - r, y - r, r * 2, r * 2);
		c.restore();
	});
}

/** the low warm light where the camera lives (≈ y 270…FLOOR): a warm haze rising off the floor + the bounce on the
 * lower wall (fix-lvl 2026-11-30, QA #4: the warm dusk was all painted above the play camera) */
function lowWarmth(c: Ctx, a = 0.1, top = 300) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const g = c.createLinearGradient(0, top, 0, FLOOR);
	g.addColorStop(0, 'rgba(255,170,100,0)');
	g.addColorStop(0.7, `rgba(255,168,96,${a * 0.6})`);
	g.addColorStop(1, `rgba(255,160,90,${a})`);
	c.fillStyle = g;
	c.fillRect(0, top, W, FLOOR - top);
	c.restore();
}

/** a ceiling: a dark slab with fixtures every 240; `dead` fixtures are off (one hangs loose) */
function ceiling(c: Ctx, col: string, lamp: string, dead: number[] = []) {
	c.fillStyle = topGrad(c, 0, 34, col);
	c.fillRect(0, 0, W, 34);
	const sh = c.createLinearGradient(0, 34, 0, 42);
	sh.addColorStop(0, 'rgba(8,10,10,0.5)');
	sh.addColorStop(1, 'rgba(8,10,10,0)');
	c.fillStyle = sh;
	c.fillRect(0, 34, W, 8);
	c.fillStyle = alpha(WF.dark, 0.5);
	for (let x = 0; x < W; x += 60) c.fillRect(x, 0, 1, 34);
	let i = 0;
	for (let x = 90; x < W; x += 240, i++) {
		const off = dead.includes(i);
		if (off) {
			// a broken fixture hanging from one chain
			c.save();
			c.translate(x - 30, 30);
			c.rotate(0.32);
			c.fillStyle = sideGrad(c, 0, 60, '#3a3c38');
			c.fillRect(0, 0, 60, 5);
			c.restore();
			c.strokeStyle = alpha(WF.dark, 0.8);
			c.lineWidth = 0.8;
			c.beginPath();
			c.moveTo(x - 30, 30);
			c.lineTo(x - 30, 34);
			c.stroke();
			continue;
		}
		c.fillStyle = '#2a2c2a';
		c.fillRect(x - 32, 29, 64, 7);
		c.fillStyle = lamp;
		c.fillRect(x - 29, 33, 58, 3);
		const g = c.createLinearGradient(0, 36, 0, FLOOR);
		g.addColorStop(0, 'rgba(255,220,170,0.12)');
		g.addColorStop(1, 'rgba(255,220,170,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(x - 29, 36);
		c.lineTo(x + 29, 36);
		c.lineTo(x + 120, FLOOR);
		c.lineTo(x - 90, FLOOR);
		c.fill();
		wrapX(x - 96, x + 124, (dx) => {
			const pl = c.createRadialGradient(x + dx + 14, FLOOR, 0, x + dx + 14, FLOOR, 110);
			pl.addColorStop(0, 'rgba(255,215,160,0.1)');
			pl.addColorStop(1, 'rgba(255,215,160,0)');
			c.fillStyle = pl;
			c.fillRect(x + dx - 96, FLOOR - 110, 220, 150);
		});
	}
}

/** a floor slab from `top` down: lit top → teal-shadowed bottom, cracks, grit, the yellow hot edge */
function floorSlab(c: Ctx, top: number, col: string, seed: number, cracks = true) {
	c.fillStyle = topGrad(c, top, H, col);
	c.fillRect(0, top, W, H - top);
	const r = seeded(seed);
	if (cracks) {
		c.strokeStyle = 'rgba(15,15,12,0.55)';
		c.lineWidth = 0.6;
		c.beginPath();
		for (let i = 0; i < 9; i++) {
			const pts = [r() * W, top + 3 + r() * 10];
			for (let k = 0; k < 3; k++) pts.push(pts[pts.length - 2] + 6 + r() * 10, pts[pts.length - 1] + (r() - 0.3) * 8);
			wrapX(pts[0], pts[6], (dx) => {
				c.moveTo(pts[0] + dx, pts[1]);
				for (let k = 2; k < 8; k += 2) c.lineTo(pts[k] + dx, pts[k + 1]);
			});
		}
		c.stroke();
	}
	// grit and pebbles along the wall
	for (let i = 0; i < 60; i++) {
		const x0 = r() * W, s = 0.6 + r() * 1.8;
		c.fillStyle = r() < 0.5 ? mix(col, '#c8bca0', 0.35) : mix(col, '#000000', 0.45);
		wrapX(x0, x0 + s * 2, (dx) => {
			const x = x0 + dx;
			c.beginPath();
			c.moveTo(x, top + 1.2);
			c.lineTo(x + s, top + 1.2 - s * 0.6);
			c.lineTo(x + s * 2, top + 1.2);
			c.fill();
		});
	}
	hotEdge(c, 0, W, top + 0.4, 0.55);
}

/** paper sheets and glass on a floor (an office after the fight) */
function litter(c: Ctx, top: number, seed: number, n = 14) {
	const r = seeded(seed);
	for (let i = 0; i < n; i++) {
		const x = r() * W, y = top + 2 + r() * 26, rot = (r() - 0.5) * 0.8;
		c.fillStyle = r() < 0.7 ? 'rgba(190,180,158,0.26)' : 'rgba(160,190,190,0.2)';
		wrapX(x - 7, x + 7, (dx) => {
			c.save();
			c.translate(x + dx, y);
			c.rotate(rot);
			c.scale(1, 0.4);
			c.fillRect(-4, -5, 8, 10);
			c.restore();
		});
	}
}

/** a steel drum; `burning` = coals at the rim (the flame itself comes from flameAt / drawArenaFx) */
function drum(c: Ctx, x: number, base: number, w = 16, h = 20, col = '#5a4a3a', burning = false) {
	const y = base - h;
	box(c, x - w / 2, y, w, h, col, 1.6);
	c.fillStyle = alpha(WF.dark, 0.55);
	c.fillRect(x - w / 2, y + h * 0.28, w, 1.1);
	c.fillRect(x - w / 2, y + h * 0.68, w, 1.1);
	c.fillStyle = 'rgba(255,200,130,0.3)';
	c.fillRect(x - w / 2 + 1, y + 0.3, w - 2, 0.8);
	if (burning) {
		c.fillStyle = mix(WF.fire1, '#000000', 0.2);
		c.beginPath();
		c.ellipse(x, y + 0.6, w / 2 - 1, 1.6, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = WF.fire2;
		c.fillRect(x - w * 0.25, y, w * 0.5, 0.8);
		// a warm lick of fire light down the drum's left side
		const g = c.createLinearGradient(x - w / 2, 0, x, 0);
		g.addColorStop(0, 'rgba(255,140,50,0.35)');
		g.addColorStop(1, 'rgba(255,140,50,0)');
		c.fillStyle = g;
		c.fillRect(x - w / 2, y, w / 2, h * 0.6);
	}
}

/** sandbags stacked `rows` high from (x, base), `n` wide */
function sandbags(c: Ctx, x: number, base: number, n: number, rows: number) {
	for (let row = 0; row < rows; row++)
		for (let i = 0; i < n - row; i++) {
			const bx = x + i * 13 + row * 6.5, by = base - 7 - row * 6.5;
			c.beginPath();
			c.roundRect(bx, by, 13, 7.5, 3.4);
			const g = c.createLinearGradient(bx, by, bx + 13, by + 7);
			g.addColorStop(0, litCol(WF.sand));
			g.addColorStop(0.5, WF.sand);
			g.addColorStop(1, shadeCol(WF.sandDark));
			c.fillStyle = g;
			c.fill();
			c.strokeStyle = EDGE;
			c.lineWidth = 0.5;
			c.stroke();
			c.fillStyle = 'rgba(40,34,24,0.35)';
			c.fillRect(bx + 6, by + 1.5, 0.7, 4.5);
		}
}

/** a wooden supply crate with a stencil mark */
function crate(c: Ctx, x: number, y: number, w: number, h: number, col: string = WF.wood, mark = '') {
	box(c, x, y, w, h, col, 1.2);
	c.strokeStyle = alpha(WF.woodDark, 0.8);
	c.lineWidth = 1.2;
	c.strokeRect(x + 1.6, y + 1.6, w - 3.2, h - 3.2);
	c.lineWidth = 0.6;
	c.strokeStyle = 'rgba(30,22,14,0.4)';
	c.beginPath();
	for (let yy = y + h / 3; yy < y + h - 2; yy += h / 3) {
		c.moveTo(x + 2, yy);
		c.lineTo(x + w - 2, yy);
	}
	c.stroke();
	lip(c, x + 1, y + 0.4, w - 2, 0.2);
	if (mark && w > 18) {
		c.font = `700 ${Math.max(4, h * 0.26)}px ${WF_FONT}`;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillStyle = 'rgba(30,26,18,0.55)';
		c.fillText(mark, x + w / 2, y + h / 2 + 0.5);
	}
}

/** a cardboard box with a tape strip */
function carton(c: Ctx, x: number, y: number, w: number, h: number, col = '#5e5038') {
	box(c, x, y, w, h, col, 1);
	c.fillStyle = 'rgba(200,180,140,0.25)';
	c.fillRect(x + w / 2 - 2, y, 4, h * 0.45);
	lip(c, x, y + 0.3, w, 0.16);
}

/** a heavy steel column with rivets, lit from the left */
function column(c: Ctx, x: number, y0: number, w: number, y1: number, col: string = WF.steel) {
	c.fillStyle = sideGrad(c, x, x + w, col);
	c.fillRect(x, y0, w, y1 - y0);
	c.fillStyle = alpha(WF.dark, 0.45);
	c.fillRect(x + w * 0.2, y0, 1, y1 - y0);
	c.fillRect(x + w * 0.8 - 1, y0, 1, y1 - y0);
	c.fillStyle = 'rgba(255,215,160,0.14)';
	c.fillRect(x + 1, y0, 1, y1 - y0);
	for (let y = y0 + 12; y < y1; y += 40) {
		for (const rx of [w * 0.32, w * 0.68]) {
			c.fillStyle = 'rgba(255,220,170,0.25)';
			c.fillRect(x + rx - 1.4, y - 1.4, 1.4, 1.4);
			c.fillStyle = 'rgba(8,10,10,0.5)';
			c.fillRect(x + rx, y, 1.6, 1.6);
		}
	}
}

/** a far ruined skyline silhouette strip (tall tiles: full height, so it repeats upwards cleanly) */
function farTowers(c: Ctx, seed: number, h: number, list: [number, number, string][]) {
	const r = seeded(seed);
	for (const [x, w, col] of list) {
		c.fillStyle = softSide(c, x, x + w, col, 0.3);
		c.fillRect(x, 0, w, h);
		// window grid: mostly dark holes, a few warm lights, a couple fire-lit
		for (let y = 6; y < h; y += 24)
			for (let wx = x + 7; wx < x + w - 9; wx += 14) {
				const v = r();
				if (v < 0.28) {
					c.fillStyle = WF.ruinHole;
					c.fillRect(wx, y, 6, 9);
				} else if (v < 0.38) {
					c.fillStyle = 'rgba(255,196,120,0.4)';
					c.fillRect(wx, y, 6, 9);
				} else if (v < 0.41) {
					c.fillStyle = 'rgba(255,120,40,0.6)';
					c.fillRect(wx, y, 6, 9);
				}
			}
	}
}

/** soft dark smoke smudges that wrap vertically (period h) so the tile repeats cleanly */
function smudges(c: Ctx, seed: number, h: number, n: number, a = 0.3, col?: [number, number, number]) {
	const r = seeded(seed);
	for (let i = 0; i < n; i++) {
		const x = r() * W, y = r() * h, rad = 30 + r() * 50;
		for (const dy of [-h, 0, h]) for (const dx of [-W, 0, W]) if (y + dy + rad > 0 && y + dy - rad < h) smokeBall(c, x + dx, y + dy, rad, a, col);
	}
}

/** big soft banks of smoke lit warm from below (the burning city), wrapping on both axes so the tile repeats */
function glowBanks(c: Ctx, seed: number, h: number, n: number, col: [number, number, number], a: number) {
	const r = seeded(seed);
	for (let i = 0; i < n; i++) {
		const x = r() * W, y = r() * h, rad = 80 + r() * 70;
		for (const dy of [-h, 0, h]) for (const dx of [-W, 0, W]) if (y + dy + rad > 0 && y + dy - rad < h && x + dx + rad > 0 && x + dx - rad < W) {
			smokeBall(c, x + dx, y + dy, rad, a, col);
			smokeBall(c, x + dx + rad * 0.3, y + dy - rad * 0.35, rad * 0.6, a * 0.5, [40, 38, 34]);
		}
	}
}

/** the hazard stripe band along a floor's front edge (yellow / black, worn) */
function hazard(c: Ctx, top: number, hgt: number) {
	for (let x = -20; x < W; x += 40) {
		c.fillStyle = '#9a8232';
		c.beginPath();
		c.moveTo(x, top);
		c.lineTo(x + 20, top);
		c.lineTo(x + 20 + hgt * 1.25, top + hgt);
		c.lineTo(x + hgt * 1.25, top + hgt);
		c.fill();
	}
	// wear: dirt scuffs over the paint
	const r = seeded(top);
	c.fillStyle = 'rgba(40,36,28,0.35)';
	for (let i = 0; i < 40; i++) c.fillRect(r() * W, top + r() * hgt, 2 + r() * 6, 1 + r());
}

// ---------- 1. the office at night ----------
function drawOffice(c: Ctx) {
	// the wall: muted grey-green panels
	c.fillStyle = '#2e3432';
	c.fillRect(0, 0, W, H);
	for (let x = 0; x < W; x += 80) {
		c.fillStyle = softSide(c, x, x + 80, x % 160 ? '#3a403d' : '#373d3a');
		c.fillRect(x, 38, 80, FLOOR - 38);
		c.fillStyle = alpha(WF.dark, 0.35);
		c.fillRect(x + 79, 38, 1, FLOOR - 38);
	}
	// a dado rail and a darker lower wall
	c.fillStyle = 'rgba(10,16,16,0.22)';
	c.fillRect(0, 300, W, FLOOR - 300);
	c.fillStyle = topGrad(c, 296, 302, '#4a4f48');
	c.fillRect(0, 296, W, 6);
	// four tall windows, glazed down to a low sill just over the desks (fix-lvl: so the burning city at dusk is at
	// eye level, where the camera is, not above it): mullion + transom, half-down blinds in the top pane, one
	// window blown out with torn blinds
	const wins = [40, 280, 520, 760];
	const WY = 66, WH = 346, SILL = WY + WH;
	wins.forEach((x, i) => {
		// the dusk glow spilling round the frame onto the wall (warm, mostly to the right: light from the left)
		pool(c, x + 100, SILL - 90, 190, '#ffb070', 0.06, 1.1);
		duskView(c, x, WY, 160, WH, 11 + i * 5, i === 1 ? 'near' : false, 0.6, 0.8);
		// the glass: a faint warm reflection streak in each pane
		c.save();
		c.globalCompositeOperation = 'screen';
		c.fillStyle = 'rgba(255,220,180,0.05)';
		for (const px of [x + 6, x + 86]) {
			c.beginPath();
			c.moveTo(px + 10, WY + 140);
			c.lineTo(px + 34, WY + 140);
			c.lineTo(px + 8, SILL - 10);
			c.lineTo(px - 16 + 10, SILL - 10);
			c.closePath();
			c.fill();
		}
		c.restore();
		// blinds: slats down to a broken edge in the top pane, the blown-out window has a few torn ones
		const end = i === 3 ? 96 : 150;
		for (let y = WY + 2; y < end; y += 7) {
			const tilt = i === 3 && y > 84 ? (y - 84) * 0.06 : 0;
			c.save();
			c.translate(x, y);
			c.rotate(tilt * 0.1);
			c.fillStyle = topGrad(c, 0, 3, '#8a8c84');
			c.fillRect(0, 0, i === 3 && y > 84 ? 160 - (y - 84) * 6 : 160, 3);
			c.restore();
		}
		// the steel frame: outer, a mullion down the middle, a transom
		c.strokeStyle = alpha(WF.dark, 0.9);
		c.lineWidth = 6;
		c.strokeRect(x, WY, 160, WH);
		c.lineWidth = 3;
		c.beginPath();
		c.moveTo(x + 80, WY);
		c.lineTo(x + 80, SILL);
		c.moveTo(x, WY + 150);
		c.lineTo(x + 160, WY + 150);
		c.stroke();
		c.fillStyle = 'rgba(255,215,160,0.2)';
		c.fillRect(x - 3, WY - 2, 0.8, WH + 4);
		c.fillRect(x + 78.2, WY + 2, 0.6, WH - 4);
		c.fillRect(x + 2, WY + 148.2, 156, 0.6);
		// sill
		c.fillStyle = topGrad(c, SILL, SILL + 6, '#4a4c46');
		c.fillRect(x - 6, SILL, 172, 6);
		lip(c, x - 6, SILL, 172, 0.3);
		// the low sun through the lower pane and the blinds: slanting down-right onto the desks and the floor
		shaft(c, x + 4, WY + 152, 152, FLOOR, 0.075);
		shaft(c, x + 4, WY + 86, 152, WY + 152, 0.05, 3.5, false);
	});
	bayShade(c, 40, 240, 38, FLOOR, 0.2);
	// cubicle walls + desks with monitors in the back (one monitor still on, the others dead or cracked)
	let k = 0;
	for (let x = 20; x < W; x += 160, k++) {
		box(c, x, FLOOR - 70, 120, 70, '#4a5048', 1.5);
		c.fillStyle = topGrad(c, FLOOR - 72, FLOOR - 66, '#6a6a5e');
		c.fillRect(x - 1, FLOOR - 72, 122, 6);
		c.fillStyle = 'rgba(10,14,14,0.18)';
		for (let s = x + 30; s < x + 120; s += 30) c.fillRect(s, FLOOR - 66, 1, 66);
		box(c, x + 40, FLOOR - 92, 34, 22, '#1c2020', 1.5);
		c.fillStyle = sideGrad(c, x + 53, x + 61, '#2a2e2e');
		c.fillRect(x + 53, FLOOR - 70, 8, 3);
		if (k % 3 === 1) {
			const sg = c.createLinearGradient(0, FLOOR - 89, 0, FLOOR - 73);
			sg.addColorStop(0, 'rgba(120,190,200,0.55)');
			sg.addColorStop(1, 'rgba(60,120,130,0.4)');
			c.fillStyle = sg;
			c.fillRect(x + 43, FLOOR - 89, 28, 16);
			const gl = c.createRadialGradient(x + 57, FLOOR - 80, 0, x + 57, FLOOR - 80, 40);
			gl.addColorStop(0, 'rgba(120,200,210,0.12)');
			gl.addColorStop(1, 'rgba(120,200,210,0)');
			c.fillStyle = gl;
			c.fillRect(x + 17, FLOOR - 120, 80, 80);
		} else {
			c.fillStyle = '#0e1212';
			c.fillRect(x + 43, FLOOR - 89, 28, 16);
			if (k % 3 === 2) {
				c.strokeStyle = 'rgba(180,200,200,0.35)';
				c.lineWidth = 0.5;
				c.beginPath();
				c.moveTo(x + 50, FLOOR - 89);
				c.lineTo(x + 56, FLOOR - 80);
				c.lineTo(x + 52, FLOOR - 73);
				c.moveTo(x + 56, FLOOR - 80);
				c.lineTo(x + 68, FLOOR - 77);
				c.stroke();
			}
		}
	}
	// the water cooler: a teal glass jug on a white-grey stand
	box(c, 902, FLOOR - 50, 28, 50, '#a8a89c', 2);
	c.beginPath();
	c.roundRect(905, FLOOR - 82, 22, 32, 5);
	c.fillStyle = sideGrad(c, 905, 927, '#6a9a9a');
	c.fill();
	c.fillStyle = 'rgba(255,240,210,0.35)';
	c.fillRect(907.5, FLOOR - 78, 1.6, 22);
	ceiling(c, '#2a2c2a', '#d8ccb0', [2]);
	// the floor: worn dark carpet tiles, papers and glass
	floorSlab(c, FLOOR, '#3a3d3a', 21);
	c.fillStyle = 'rgba(10,14,14,0.2)';
	for (let x = 0; x < W; x += 60) c.fillRect(x, FLOOR + 1, 0.8, H - FLOOR);
	litter(c, FLOOR, 23, 16);
}

// ---------- 2. the Burgi Burgers diner ----------
function burgiSign(c: Ctx, text: string, x: number, y: number, size: number, dim = -1) {
	c.save();
	c.font = `700 ${size}px ${WF_FONT}`;
	c.textAlign = 'left';
	c.textBaseline = 'alphabetic';
	const full = c.measureText(text).width;
	let px = x - full / 2;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		const off = i === dim;
		c.shadowColor = off ? 'transparent' : '#ff6a1a';
		c.shadowBlur = off ? 0 : size * 0.7;
		c.fillStyle = off ? '#6a4c3a' : '#ffb44a';
		c.fillText(ch, px, y);
		if (!off) c.fillText(ch, px, y);
		if (!off) {
			c.shadowBlur = 0;
			c.fillStyle = 'rgba(255,236,190,0.9)';
			c.fillText(ch, px - 0.3, y - 0.4);
		}
		px += c.measureText(ch).width;
	}
	c.restore();
}

function drawDiner(c: Ctx) {
	c.fillStyle = '#3a2420';
	c.fillRect(0, 0, W, H);
	// muted oxblood stripes
	for (let x = 0; x < W; x += 40) {
		c.fillStyle = softSide(c, x, x + 40, x % 80 ? '#4e2a25' : '#552f29', 0.18);
		c.fillRect(x, 0, 40, FLOOR);
	}
	// the chrome rail (Abscar's chrome, reflecting the fire low)
	const cr = c.createLinearGradient(0, 299, 0, 308);
	cr.addColorStop(0, '#f6f8fa');
	cr.addColorStop(0.36, '#a9b2bc');
	cr.addColorStop(0.52, '#3a3f47');
	cr.addColorStop(0.8, '#6e625a');
	cr.addColorStop(1, '#ff9a4a');
	c.fillStyle = cr;
	c.fillRect(0, 299, W, 9);
	c.fillStyle = '#0e0805';
	c.fillRect(0, 308, W, 0.7);
	// wainscot under the window band (below the booths' backs)
	const WY = 318, WH = 118, SILL = WY + WH;
	c.fillStyle = topGrad(c, SILL + 4, FLOOR, '#3a2622');
	c.fillRect(0, SILL + 4, W, FLOOR - SILL - 4);
	c.fillStyle = 'rgba(10,8,6,0.3)';
	for (let x = 0; x < W; x += 20) c.fillRect(x, SILL + 8, 1, FLOOR - SILL - 8);
	// warm wall sconces up between the windows: a chrome cup throwing light up and down the stripes
	for (let x = 265; x < W; x += 240) {
		pool(c, x, 236, 70, '#ffb878', 0.12, 1.5);
		c.beginPath();
		c.moveTo(x - 7, 232);
		c.lineTo(x + 7, 232);
		c.lineTo(x + 4, 242);
		c.lineTo(x - 4, 242);
		c.closePath();
		c.fillStyle = chromeGrad(c, 232, 242);
		c.fill();
		c.fillStyle = '#ffe6b8';
		c.fillRect(x - 6, 231, 12, 1.4);
		c.fillStyle = '#2a2420';
		c.fillRect(x - 1, 242, 2, 6);
	}
	// windows at booth height with chrome frames: the city at dusk right behind the tables, one burning
	// (fix-lvl: moved down from up by the ceiling so the dusk is in the play camera)
	const wins = [70, 310, 550, 790];
	wins.forEach((x, i) => {
		pool(c, x + 90, SILL - 30, 150, '#ffb070', 0.07, 0.9);
		duskView(c, x, WY, 150, WH, 31 + i * 3, i === 2, 0.5, 0.74);
		c.strokeStyle = '#2a2e32';
		c.lineWidth = 6;
		c.strokeRect(x, WY, 150, WH);
		c.strokeStyle = '#b8c0c6';
		c.lineWidth = 2.4;
		c.strokeRect(x, WY, 150, WH);
		c.beginPath();
		c.moveTo(x + 75, WY);
		c.lineTo(x + 75, SILL);
		c.stroke();
		c.strokeStyle = 'rgba(255,255,255,0.7)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(x - 0.8, WY + 2);
		c.lineTo(x - 0.8, SILL - 2);
		c.stroke();
		// a warm glint low on the chrome frame (the fire outside)
		c.fillStyle = 'rgba(255,154,74,0.6)';
		c.fillRect(x + 2, SILL - 1.6, 146, 0.8);
		// a crack across one pane
		if (i === 0) {
			c.strokeStyle = 'rgba(230,230,220,0.4)';
			c.lineWidth = 0.5;
			c.beginPath();
			c.moveTo(x + 20, WY + 16);
			c.lineTo(x + 34, WY + 38);
			c.lineTo(x + 28, WY + 60);
			c.moveTo(x + 34, WY + 38);
			c.lineTo(x + 58, WY + 46);
			c.stroke();
		}
		// the chrome sill
		c.fillStyle = chromeGrad(c, SILL, SILL + 4);
		c.fillRect(x - 6, SILL, 162, 4);
		shaft(c, x + 4, SILL + 2, 142, FLOOR, 0.1);
	});
	bayShade(c, 70, 240, 0, FLOOR, 0.26);
	// the sign board behind the neon: dark metal, rivets
	c.beginPath();
	c.roundRect(W / 2 - 170, 40, 340, 44, 4);
	c.fillStyle = sideGrad(c, W / 2 - 170, W / 2 + 170, '#2a2622');
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	lip(c, W / 2 - 166, 40.5, 332, 0.18);
	c.fillStyle = 'rgba(255,215,160,0.3)';
	for (const sx of [W / 2 - 162, W / 2 + 160]) (c.fillRect(sx, 45, 1.6, 1.6), c.fillRect(sx, 77, 1.6, 1.6));
	// BURGI BURGERS in warm neon, one tube dead (war-torn)
	burgiSign(c, 'BURGI BURGERS', W / 2, 74, 32, 9);
	// booths under the windows: muted red vinyl, a table with a chrome edge
	for (const x of wins) {
		for (const bx of [x + 6, x + 108]) {
			c.beginPath();
			c.roundRect(bx, FLOOR - 56, 36, 56, [6, 6, 1, 1]);
			c.fillStyle = sideGrad(c, bx, bx + 36, '#6a2c26');
			c.fill();
			c.strokeStyle = EDGE;
			c.lineWidth = 0.5;
			c.stroke();
			c.fillStyle = 'rgba(10,6,6,0.25)';
			for (let q = 1; q < 3; q++) c.fillRect(bx + q * 12, FLOOR - 52, 0.8, 30);
			c.fillStyle = 'rgba(255,200,160,0.18)';
			c.fillRect(bx + 3, FLOOR - 55, 30, 1);
		}
		box(c, x + 48, FLOOR - 40, 54, 5, '#c8c0b0', 1.5);
		c.fillStyle = sideGrad(c, x + 72, x + 78, '#8a9096');
		c.fillRect(x + 72, FLOOR - 35, 6, 35);
	}
	ceiling(c, '#2c1a16', '#f0d8b0', [1]);
	// the checker floor: cream / charcoal, worn, lit from the left
	for (let x = 0; x < W; x += 30)
		for (let y = FLOOR; y < H; y += 20) {
			c.fillStyle = (x / 30 + (y - FLOOR) / 20) % 2 ? '#8a8274' : '#2a2a2c';
			c.fillRect(x, y, 30, 20);
		}
	const fl = c.createLinearGradient(0, FLOOR, 0, H);
	fl.addColorStop(0, 'rgba(255,210,160,0.06)');
	fl.addColorStop(1, 'rgba(14,32,38,0.45)');
	c.fillStyle = fl;
	c.fillRect(0, FLOOR, W, H - FLOOR);
	const r = seeded(41);
	c.fillStyle = 'rgba(30,24,18,0.25)';
	for (let i = 0; i < 30; i++) c.fillRect(r() * W, FLOOR + 2 + r() * 36, 4 + r() * 14, 1 + r() * 2);
	c.fillStyle = cr;
	c.fillRect(0, FLOOR, W, 4);
	hotEdge(c, 0, W, FLOOR + 0.3, 0.5);
}

// ---------- 3. the warehouse ----------
function drawWarehouse(c: Ctx) {
	const g = c.createLinearGradient(0, 0, 0, FLOOR);
	g.addColorStop(0, '#1a1e1e');
	g.addColorStop(1, '#2e3332');
	c.fillStyle = g;
	c.fillRect(0, 0, W, H);
	// corrugated metal: ribs lit on the left, rust streaks
	for (let x = 0; x < W; x += 12) {
		const rg = c.createLinearGradient(x, 0, x + 12, 0);
		rg.addColorStop(0, 'rgba(255,215,160,0.05)');
		rg.addColorStop(0.5, 'rgba(0,0,0,0)');
		rg.addColorStop(1, 'rgba(10,24,28,0.22)');
		c.fillStyle = rg;
		c.fillRect(x, 38, 12, FLOOR - 38);
	}
	const r = seeded(61);
	for (let i = 0; i < 22; i++) {
		const x = r() * W, y = 60 + r() * 300, h = 30 + r() * 90;
		const rs = c.createLinearGradient(0, y, 0, y + h);
		rs.addColorStop(0, 'rgba(120,70,40,0.25)');
		rs.addColorStop(1, 'rgba(120,70,40,0)');
		c.fillStyle = rs;
		c.fillRect(x, y, 2 + r() * 3, h);
	}
	// high windows along the top: dusk light shafts slanting down-right through the dust
	for (let x = 150; x < W; x += 240) {
		duskView(c, x, 52, 96, 40, 71 + x, x === 630);
		c.strokeStyle = alpha(WF.dark, 0.9);
		c.lineWidth = 3;
		c.strokeRect(x, 52, 96, 40);
		c.lineWidth = 1.5;
		c.beginPath();
		for (let q = 1; q < 4; q++) (c.moveTo(x + q * 24, 52), c.lineTo(x + q * 24, 92));
		c.stroke();
		shaft(c, x + 2, 92, 92, FLOOR, 0.13);
	}
	bayShade(c, 150, 240, 38, FLOOR, 0.22);
	// pallet racks: steel posts, rust-orange beams, cartons and supply crates
	const marks = ['A-12', 'MED', 'AMMO', '7-B'];
	let k = 0;
	for (let x = 30; x < W; x += 240, k++) {
		column(c, x, 120, 6, FLOOR, '#3a4040');
		column(c, x + 150, 120, 6, FLOOR, '#3a4040');
		for (const y of [200, 300, 400]) {
			c.fillStyle = topGrad(c, y, y + 5, '#7a4a2a');
			c.fillRect(x, y, 156, 5);
			c.fillStyle = 'rgba(8,10,10,0.35)';
			c.fillRect(x, y + 5, 156, 2);
			carton(c, x + 12, y - 30, 40, 30);
			if ((k + y / 100) % 2) crate(c, x + 58, y - 24, 34, 24, '#6e5538', marks[(k + y / 100) % 4]);
			else carton(c, x + 60, y - 22, 30, 22, '#54482f');
			crate(c, x + 100, y - 34, 44, 34, k % 2 ? '#55573c' : '#6e5538', marks[(k * 3 + y / 100) % 4]);
		}
	}
	// the racks sit back in the dusty air
	c.fillStyle = 'rgba(40,42,38,0.26)';
	c.fillRect(0, 110, W, FLOOR - 110);
	loadingDoor(c, 434, 68);
	// a stack of sandbags by one rack
	sandbags(c, 690, FLOOR, 5, 3);
	ceiling(c, '#1a1c1c', '#e0c890', [3]);
	// roof trusses under the ceiling
	c.strokeStyle = alpha('#3a3e3e', 0.9);
	c.lineWidth = 1.6;
	c.beginPath();
	c.moveTo(0, 44);
	c.lineTo(W, 44);
	for (let x = 0; x < W; x += 40) (c.moveTo(x, 36), c.lineTo(x + 20, 44), c.lineTo(x + 40, 36));
	c.stroke();
	// concrete floor with the worn hazard band, an oil stain
	floorSlab(c, FLOOR, '#3c3e3a', 63);
	hazard(c, FLOOR + 0.8, 8);
	const oil = c.createRadialGradient(560, FLOOR + 22, 0, 560, FLOOR + 22, 40);
	oil.addColorStop(0, 'rgba(10,12,12,0.45)');
	oil.addColorStop(1, 'rgba(10,12,12,0)');
	c.save();
	c.translate(560, FLOOR + 22);
	c.scale(1, 0.3);
	c.translate(-560, -(FLOOR + 22));
	c.fillStyle = oil;
	c.fillRect(520, FLOOR - 18, 80, 80);
	c.restore();
	hotEdge(c, 0, W, FLOOR + 0.4, 0.5);
}

/**
 * A loading-bay door between two racks (fix-lvl: brings the dusk down to eye level in the warehouse): steel jambs with
 * worn warning paint, the roll-up shutter half open, the burning city at dusk under it and its warm light spilling
 * in across the floor (queued for after the floor).
 */
function loadingDoor(c: Ctx, x: number, w: number) {
	const top = 372, open = 418;
	pool(c, x + w / 2 + 20, FLOOR - 40, 150, '#ffb070', 0.1, 0.8);
	duskView(c, x, open, w, FLOOR - open, 83, false, 0.36, 0.62);
	// the ground outside, lit low from the left
	c.fillStyle = topGrad(c, FLOOR - 6, FLOOR, '#4a4234');
	c.fillRect(x, FLOOR - 6, w, 6);
	// the shutter, rolled half up: corrugated slats lit from above, a dark bottom bar
	c.fillStyle = sideGrad(c, x, x + w, '#5a5e5a');
	c.fillRect(x, top, w, open - top);
	for (let y = top + 5; y < open - 3; y += 6) {
		c.fillStyle = 'rgba(10,14,14,0.35)';
		c.fillRect(x, y, w, 1.4);
		c.fillStyle = 'rgba(255,215,160,0.14)';
		c.fillRect(x, y + 1.4, w, 0.7);
	}
	c.fillStyle = '#26292a';
	c.fillRect(x, open - 4, w, 4);
	c.fillStyle = 'rgba(255,190,120,0.4)';
	c.fillRect(x, open, w, 0.8);
	// the roll housing and the jambs
	box(c, x - 6, top - 10, w + 12, 11, '#3e4242', 2);
	for (const jx of [x - 7, x + w]) {
		box(c, jx, top, 7, FLOOR - top, '#3a3e3e', 1);
		c.save();
		c.beginPath();
		c.rect(jx + 1, FLOOR - 40, 5, 40);
		c.clip();
		c.fillStyle = '#1e1f1b';
		c.fillRect(jx + 1, FLOOR - 40, 5, 40);
		c.fillStyle = '#9a8232';
		for (let y = FLOOR - 46; y < FLOOR; y += 8) {
			c.beginPath();
			c.moveTo(jx + 1, y);
			c.lineTo(jx + 6, y - 4);
			c.lineTo(jx + 6, y);
			c.lineTo(jx + 1, y + 4);
			c.fill();
		}
		c.restore();
	}
	// the light it lets in: a long warm patch on the floor, slanting right
	LANDS.push([x - 4, x + w + 4, FLOOR, 0.16]);
}

// ---------- 4. the HQ's Simulation room ----------
function drawSim(c: Ctx) {
	const g = c.createLinearGradient(0, 0, 0, FLOOR);
	g.addColorStop(0, '#0a1012');
	g.addColorStop(1, '#14232a');
	c.fillStyle = g;
	c.fillRect(0, 0, W, H);
	// the projected war zone: a far ruined skyline in teal light, a warm horizon (it's what the sim is playing)
	const hz = c.createLinearGradient(0, 200, 0, FLOOR);
	hz.addColorStop(0, 'rgba(160,110,70,0)');
	hz.addColorStop(1, 'rgba(160,110,70,0.16)');
	c.fillStyle = hz;
	c.fillRect(0, 200, W, FLOOR - 200);
	const far = makeRuins(91, -8, W + 8, 250, 70, 20, 30);
	for (const b of far) {
		ruinPath(c, b, FLOOR);
		c.fillStyle = 'rgba(90,170,180,0.07)';
		c.fill();
		c.strokeStyle = 'rgba(110,210,220,0.22)';
		c.lineWidth = 0.7;
		c.stroke();
	}
	// wall grid (muted holo teal)
	c.strokeStyle = 'rgba(110,200,210,0.11)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = 0; x <= W; x += 48) {
		c.moveTo(x + 0.5, 34);
		c.lineTo(x + 0.5, FLOOR);
	}
	for (let y = 58; y < FLOOR; y += 48) {
		c.moveTo(0, y + 0.5);
		c.lineTo(W, y + 0.5);
	}
	c.stroke();
	// big panel seams + emitter strips; a warm work light by each seam's left (the room's real light)
	for (let x = 0; x < W; x += 240) {
		c.fillStyle = sideGrad(c, x, x + 6, '#1e2a2e');
		c.fillRect(x, 34, 6, FLOOR - 34);
		pool(c, x + 10, 120, 160, '#ffbe78', 0.12);
		c.fillStyle = '#e8c890';
		c.fillRect(x + 7, 112, 4, 10);
		// a warm floodlight on the floor by the seam, throwing light up the wall and across the floor (play height)
		pool(c, x + 34, FLOOR - 26, 120, '#ffb46e', 0.13, 0.85);
		box(c, x + 8, FLOOR - 9, 14, 9, '#2a3236', 1.5);
		c.fillStyle = '#ffd89a';
		c.fillRect(x + 20, FLOOR - 8, 1.6, 6);
		const ls = c.createLinearGradient(0, 60, 0, FLOOR - 40);
		ls.addColorStop(0, 'rgba(110,210,220,0)');
		ls.addColorStop(0.5, 'rgba(110,210,220,0.3)');
		ls.addColorStop(1, 'rgba(110,210,220,0)');
		c.fillStyle = ls;
		c.fillRect(x + 118, 60, 3, FLOOR - 100);
	}
	bayShade(c, 0, 240, 34, FLOOR, 0.22);
	c.save();
	c.font = `700 26px ${WF_FONT}`;
	c.textAlign = 'center';
	c.shadowColor = 'rgba(110,210,220,0.7)';
	c.shadowBlur = 12;
	c.fillStyle = 'rgba(190,235,235,0.55)';
	c.fillText('SIMULATION ACTIVE', W / 2, 92);
	c.font = `600 11px ${WF_FONT}`;
	c.shadowBlur = 4;
	c.fillStyle = 'rgba(160,215,215,0.45)';
	c.fillText('ABSCAR HQ // HOLO-DECK 01 // HOSTILES: UNDEAD', W / 2, 112);
	c.restore();
	ceiling(c, '#151c1e', '#c8ecea');
	// floor: a perspective grid on dark plates
	c.fillStyle = topGrad(c, FLOOR, H, '#16222a');
	c.fillRect(0, FLOOR, W, H - FLOOR);
	c.strokeStyle = 'rgba(110,210,220,0.22)';
	c.beginPath();
	// the floor grid's long lines lean a little (seen from the left), the same every 40 so the tile repeats cleanly
	for (let x = -40; x <= W; x += 40) {
		c.moveTo(x + 0.5, FLOOR);
		c.lineTo(x + 16.5, H);
	}
	for (let y = FLOOR + 6, k = 6; y < H; k *= 1.5, y = FLOOR + k) {
		c.moveTo(0, y + 0.5);
		c.lineTo(W, y + 0.5);
	}
	c.stroke();
	c.fillStyle = 'rgba(110,210,220,0.75)';
	c.fillRect(0, FLOOR, W, 1.4);
	hotEdge(c, 0, W, FLOOR + 0.2, 0.35);
}

// ---------- 5. the tower going up at night (tile UH tall, repeats upwards) ----------
/**
 * A far ruined skyline across the tile, repeating cleanly at its edges (buildings poking past the right edge are drawn
 * again at the left), dark against the dusk with a few dark holes and fire-lit windows; returns the buildings.
 */
function skyline(c: Ctx, seed: number, y0: number, spread: number, base: number, col: string, wmin = 18, wvar = 30): Ruin[] {
	const list = makeRuins(seed, 0, W, y0, spread, wmin, wvar);
	for (const b of list)
		wrapX(b.x, b.x + b.w, (dx) => {
			c.save();
			c.translate(dx, 0);
			ruinPath(c, b, base);
			c.fillStyle = softSide(c, b.x, b.x + b.w, col, 0.5);
			c.fill();
			for (let yy = b.top + 9; yy < base - 4; yy += 9)
				for (let xx = b.x + 4; xx < b.x + b.w - 5; xx += 8) {
					const v = ((xx * 7 + yy * 3) | 0) % 11;
					if (v === 0) c.fillStyle = 'rgba(255,150,70,0.55)';
					else if (v < 4) c.fillStyle = WF.ruinHole;
					else continue;
					c.fillRect(xx, yy, 2.4, 3.4);
				}
			c.fillStyle = 'rgba(255,190,120,0.18)';
			c.fillRect(b.x, b.top + 2, 1, base - b.top);
			c.restore();
		});
	return list;
}

/** a still fire on a far roof: light pool, smoke drifting right, a small flame */
function roofFire(c: Ctx, x: number, y: number, size: number, seed: number) {
	fireGlow(c, x, y, size * 4, 0.42);
	for (let i = 0; i < 5; i++) smokeBall(c, x + i * size * 0.8, y - size - i * size * 1.3, size + i * size * 0.45, 0.4 - i * 0.06);
	flame(c, x, y, size, size * 1.15, 0.4, seed);
}

function towerTile(c: Ctx, base = false) {
	// the smoky dusk haze between the far towers: warm grey (fix-lvl: it read cold teal at the play camera)
	c.fillStyle = '#4a4a40';
	c.fillRect(0, 0, W, UH);
	// fire-lit smoke drifting behind the far towers, darker smoke over it
	smudges(c, 37, UH, 6, 0.36, [140, 92, 56]);
	smudges(c, 35, UH, 6, 0.25);
	// far ruined skyscrapers, dark against the smoky dusk haze
	farTowers(c, 31, UH, [
		[40, 130, '#252d2d'],
		[230, 90, '#1f2727'],
		[390, 160, '#273030'],
		[610, 110, '#212929'],
		[790, 140, '#242c2c']
	]);
	smudges(c, 33, UH, 7, 0.22);
	// the haze in front of them: everything far is lighter and cooler
	c.fillStyle = 'rgba(70,74,66,0.14)';
	c.fillRect(0, 0, W, UH);
	// fire light glowing in the smoke behind the far towers (the city burns out there)
	pool(c, 300, 140, 160, '#ff9a50', 0.12);
	pool(c, 760, 330, 180, '#ff9a50', 0.11);
	if (base) {
		// the base picture's eye level (fix-lvl): the dusk sky low behind the site, warm haze rising from the bottom,
		// the low sun to the left, a far ruined city against it with two roofs burning (high: well over the heads)
		const g = c.createLinearGradient(0, 190, 0, UH);
		g.addColorStop(0, 'rgba(207,142,80,0)');
		g.addColorStop(0.55, 'rgba(196,136,80,0.24)');
		g.addColorStop(1, 'rgba(214,146,84,0.55)');
		c.fillStyle = g;
		c.fillRect(0, 190, W, UH - 190);
		pool(c, 150, UH - 60, 280, '#ffdca0', 0.2, 0.6);
		const city = skyline(c, 141, UH - 185, 75, UH, '#3a3a34');
		const tall = [...city].sort((a, b) => a.top - b.top);
		const burning: Ruin[] = [];
		for (const b of tall) if (b.top < UH - 165 && b.x > 40 && b.x + b.w < W - 40 && burning.length < 2 && burning.every((o) => Math.abs(o.x - b.x) > 320)) burning.push(b);
		burning.forEach((b, i) => roofFire(c, b.x + b.w * 0.5, b.top + 3, 7, 5 + i));
		// haze over the city's feet
		const hz = c.createLinearGradient(0, UH - 80, 0, UH);
		hz.addColorStop(0, 'rgba(190,132,80,0)');
		hz.addColorStop(1, 'rgba(190,132,80,0.35)');
		c.fillStyle = hz;
		c.fillRect(0, UH - 80, W, 80);
	}
	// the tower's own steel frame: X-bracing girders, two columns, a rusty I-beam at the tile's foot
	for (const x0 of [0, 480]) {
		for (const [a, b] of [
			[x0 + 26, x0 + 480],
			[x0 + 480, x0 + 26]
		] as const) {
			c.strokeStyle = '#2c3234';
			c.lineWidth = 6;
			c.beginPath();
			c.moveTo(a, 0);
			c.lineTo(b, UH - 20);
			c.stroke();
			c.strokeStyle = 'rgba(255,210,150,0.16)';
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(a, -2.5);
			c.lineTo(b, UH - 22.5);
			c.stroke();
		}
	}
	for (const x of [0, 480]) column(c, x, 0, 26, UH, '#4a5052');
	c.fillStyle = topGrad(c, UH - 20, UH, '#6a3e2c');
	c.fillRect(0, UH - 20, W, 20);
	c.fillStyle = 'rgba(10,8,6,0.4)';
	c.fillRect(0, UH - 14, W, 1.2);
	for (let x = 10; x < W; x += 30) {
		c.fillStyle = 'rgba(255,215,160,0.3)';
		c.fillRect(x - 1, UH - 9, 1.5, 1.5);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(x, UH - 8, 2, 2);
	}
	hotEdge(c, 0, W, UH - 19.6, 0.45);
	// a red warning light on each column (the Abscar red)
	for (const x of [13, 493]) {
		const gl = c.createRadialGradient(x, 200, 0, x, 200, 14);
		gl.addColorStop(0, 'rgba(255,60,30,0.5)');
		gl.addColorStop(1, 'rgba(255,40,20,0)');
		c.fillStyle = gl;
		c.fillRect(x - 14, 186, 28, 28);
		c.fillStyle = WF.red;
		c.beginPath();
		c.arc(x, 200, 2.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#ffe2d6';
		c.fillRect(x - 0.7, 199.3, 1.4, 1.4);
	}
}

// ---------- 6. the depths: the sewers (tile UH tall) ----------
function depthsTile(c: Ctx, base = false) {
	c.fillStyle = '#1a1e1a';
	c.fillRect(0, 0, W, UH);
	// old bricks (60 × 30, 16 rows a tile), each lit on its top-left edge, shadowed teal on the bottom-right
	for (let y = 0; y < UH; y += 30)
		for (let x = (y / 30) % 2 ? -30 : 0; x < W; x += 60) {
			const v = ((x + y) / 30) % 3;
			const col = v === 0 ? '#2e302a' : v === 1 ? '#2a2c26' : '#33322b';
			c.fillStyle = col;
			c.fillRect(x + 1, y + 1, 58, 28);
			c.fillStyle = 'rgba(255,215,160,0.07)';
			c.fillRect(x + 1, y + 1, 58, 1.2);
			c.fillRect(x + 1, y + 1, 1.2, 28);
			c.fillStyle = 'rgba(14,32,38,0.3)';
			c.fillRect(x + 1, y + 27.5, 58, 1.5);
			c.fillRect(x + 57.5, y + 1, 1.5, 28);
		}
	// wet streaks and slime running down from the joints (muted, sickly)
	const r = seeded(53);
	for (let i = 0; i < 26; i++) {
		const x = r() * W, y = r() * UH, h = 20 + r() * 70;
		const g = c.createLinearGradient(0, y, 0, y + h);
		g.addColorStop(0, i % 3 ? 'rgba(150,180,90,0.2)' : 'rgba(180,200,190,0.12)');
		g.addColorStop(1, 'rgba(150,180,90,0)');
		c.fillStyle = g;
		for (const dy of [-UH, 0]) c.fillRect(x, y + dy, 3 + r() * 4, h);
	}
	// pipes: two going up, one across (rusty iron, lit left)
	for (const x of [190, 730]) {
		c.fillStyle = sideGrad(c, x, x + 30, '#3e463c');
		c.fillRect(x, 0, 30, UH);
		c.fillStyle = 'rgba(255,215,160,0.12)';
		c.fillRect(x + 4, 0, 3, UH);
		for (let y = 40; y < UH; y += 120) {
			box(c, x - 4, y, 38, 12, '#4a5246', 1.5);
			const rust = c.createLinearGradient(0, y + 12, 0, y + 50);
			rust.addColorStop(0, 'rgba(130,70,36,0.35)');
			rust.addColorStop(1, 'rgba(130,70,36,0)');
			c.fillStyle = rust;
			c.fillRect(x + 6, y + 12, 4, 38);
		}
	}
	c.fillStyle = topGrad(c, 236, 258, '#3a4438');
	c.fillRect(0, 236, W, 22);
	c.fillStyle = 'rgba(10,14,12,0.35)';
	c.fillRect(0, 258, W, 3);
	// caged work lamps: the warm light from the left in the dark (the base picture gets one more at play height,
	// still well over the heads; fix-lvl)
	const lamps: [number, number][] = [
		[96, 150],
		[576, 300]
	];
	if (base) lamps.push([290, 306], [830, 306]);
	for (const [lx, ly] of lamps) {
		pool(c, lx + 30, ly + 10, 170, '#ffbe6e', 0.2);
		c.strokeStyle = alpha(WF.dark, 0.8);
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(lx, ly - 30);
		c.lineTo(lx, ly - 5);
		c.stroke();
		c.fillStyle = '#ffd890';
		c.beginPath();
		c.arc(lx, ly, 3.4, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = 'rgba(30,30,26,0.9)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.arc(lx, ly, 5, 0, Math.PI * 2);
		c.moveTo(lx - 5, ly);
		c.lineTo(lx + 5, ly);
		c.moveTo(lx, ly - 5);
		c.lineTo(lx, ly + 5);
		c.stroke();
	}
	// glowing fungus (muted)
	for (let i = 0; i < 18; i++) {
		const x = r() * W, y = r() * UH;
		wrapX(x - 10, x + 10, (dx) => {
			const g = c.createRadialGradient(x + dx, y, 0, x + dx, y, 10);
			g.addColorStop(0, 'rgba(170,215,120,0.4)');
			g.addColorStop(1, 'rgba(170,215,120,0)');
			c.fillStyle = g;
			c.fillRect(x + dx - 10, y - 10, 20, 20);
		});
	}
	smudges(c, 57, UH, 5, 0.18);
}

// ---------- 7. Burgi Industries' burger factory (tile UH tall) ----------
function factoryTile(c: Ctx) {
	c.fillStyle = '#1e2224';
	c.fillRect(0, 0, W, UH);
	// riveted steel wall panels (96 × 120, so the tile repeats cleanly), rust weeping from the rivets
	for (let y = 0; y < UH; y += 120)
		for (let x = 0; x < W; x += 96) {
			c.fillStyle = sideGrad(c, x, x + 96, ((x + y) / 24) % 2 ? '#30353a' : '#2b3034');
			c.fillRect(x + 2, y + 2, 92, 116);
			c.fillStyle = 'rgba(255,215,160,0.08)';
			c.fillRect(x + 2, y + 2, 92, 1.5);
			c.fillStyle = 'rgba(14,32,38,0.3)';
			c.fillRect(x + 2, y + 116, 92, 2);
			for (const [rx, ry] of [
				[8, 8],
				[86, 8],
				[8, 110],
				[86, 110]
			]) {
				c.fillStyle = 'rgba(255,220,170,0.22)';
				c.fillRect(x + rx - 1, y + ry - 1, 1.5, 1.5);
				c.fillStyle = 'rgba(0,0,0,0.45)';
				c.fillRect(x + rx, y + ry, 2.6, 2.6);
				if ((x + y + rx) % 5 === 0) {
					const rs = c.createLinearGradient(0, y + ry, 0, y + ry + 30);
					rs.addColorStop(0, 'rgba(130,70,36,0.3)');
					rs.addColorStop(1, 'rgba(130,70,36,0)');
					c.fillStyle = rs;
					c.fillRect(x + rx, y + ry + 2, 2, 30);
				}
			}
		}
	// big fryer vats: brushed steel lit from the left, the hot oil glowing at their rims
	for (const x of [120, 600]) {
		const og = c.createLinearGradient(0, 96, 0, 142);
		og.addColorStop(0, 'rgba(255,150,40,0)');
		og.addColorStop(1, 'rgba(255,150,40,0.32)');
		c.fillStyle = og;
		c.fillRect(x - 10, 96, 240, 46);
		const g = c.createLinearGradient(x, 0, x + 220, 0);
		g.addColorStop(0, '#8a8e8c');
		g.addColorStop(0.18, '#6a6e6e');
		g.addColorStop(0.55, '#4a5052');
		g.addColorStop(1, '#283236');
		c.fillStyle = g;
		c.fillRect(x, 150, 220, 260);
		c.fillStyle = 'rgba(255,255,255,0.05)';
		for (let q = 0; q < 220; q += 7) c.fillRect(x + q, 150, 1, 260);
		c.fillStyle = 'rgba(8,10,10,0.35)';
		for (let y = 180; y < 400; y += 40) c.fillRect(x + 10, y, 200, 2.5);
		// the fire under it reflected low on the steel
		const fr = c.createLinearGradient(0, 330, 0, 410);
		fr.addColorStop(0, 'rgba(255,120,40,0)');
		fr.addColorStop(1, 'rgba(255,120,40,0.22)');
		c.fillStyle = fr;
		c.fillRect(x, 330, 220, 80);
		box(c, x - 8, 140, 236, 16, '#5a6064', 2);
		c.fillStyle = 'rgba(255,200,120,0.55)';
		c.fillRect(x - 6, 140.4, 232, 1);
		// the HOT plate: a worn yellow stencil sign
		c.beginPath();
		c.roundRect(x + 80, 260, 60, 22, 2);
		c.fillStyle = sideGrad(c, x + 80, x + 140, '#c8a03a');
		c.fill();
		c.strokeStyle = EDGE;
		c.lineWidth = 0.5;
		c.stroke();
		c.fillStyle = '#231e14';
		c.font = `700 14px ${WF_FONT}`;
		c.textAlign = 'center';
		c.textBaseline = 'alphabetic';
		c.fillText('HOT', x + 110, 276);
		c.fillStyle = 'rgba(40,30,20,0.3)';
		c.fillRect(x + 84, 263, 10, 3);
	}
	// pipes across and down
	c.fillStyle = topGrad(c, 60, 78, '#5a4430');
	c.fillRect(0, 60, W, 18);
	c.fillStyle = 'rgba(255,215,160,0.14)';
	c.fillRect(0, 62, W, 1.5);
	for (let x = 40; x < W; x += 160) box(c, x, 57, 10, 24, '#4a3a2a', 1);
	for (const x of [430, 900]) {
		c.fillStyle = sideGrad(c, x, x + 22, '#3e484c');
		c.fillRect(x, 0, 22, UH);
		c.fillStyle = 'rgba(255,215,160,0.12)';
		c.fillRect(x + 3, 0, 2, UH);
	}
	// the lit BURGI sign
	burgiSign(c, 'BURGI', 480, 120, 34);
	c.save();
	c.font = `600 11px ${WF_FONT}`;
	c.textAlign = 'center';
	c.shadowColor = '#ff6a1a';
	c.shadowBlur = 5;
	c.fillStyle = '#ffb860';
	c.fillText('INDUSTRIES', 480, 136);
	c.restore();
	smudges(c, 77, UH, 4, 0.16);
}

// ---------- 8. the docks at night (tile UH tall) ----------
function docksTile(c: Ctx, base = false) {
	c.fillStyle = '#232b2c';
	c.fillRect(0, 0, W, UH);
	const r = seeded(91);
	for (let i = 0; i < 40; i++) {
		c.fillStyle = `rgba(230,225,210,${0.12 + r() * 0.3})`;
		c.fillRect(r() * W, r() * UH * 0.6, 1, 1);
	}
	// banks of smoke lit from below by the burning city (warm brown, soft), darker smoke rolling over them
	// (fix-lvl: the upper part of the docks was a near-empty dark teal)
	glowBanks(c, 92, UH, 6, [168, 108, 64], 0.34);
	smudges(c, 94, UH, 5, 0.3, [150, 98, 60]);
	smudges(c, 93, UH, 6, 0.24);
	// a far gantry crane across the water, a silhouette in the haze with its red tip light
	c.strokeStyle = 'rgba(26,32,34,0.9)';
	c.lineWidth = 4;
	c.beginPath();
	c.moveTo(700, UH);
	c.lineTo(700, 150);
	c.moveTo(770, UH);
	c.lineTo(770, 150);
	c.moveTo(640, 150);
	c.lineTo(930, 150);
	c.stroke();
	c.lineWidth = 1.4;
	c.beginPath();
	for (let y = 170; y < UH; y += 40) {
		c.moveTo(700, y);
		c.lineTo(770, y + 40);
		c.moveTo(770, y);
		c.lineTo(700, y + 40);
	}
	c.moveTo(735, 150);
	c.lineTo(735, 108);
	c.lineTo(640, 150);
	c.moveTo(735, 108);
	c.lineTo(930, 150);
	c.stroke();
	c.fillStyle = 'rgba(255,215,160,0.12)';
	c.fillRect(698, 150, 1, UH - 150);
	pool(c, 930, 150, 12, '#ff3c1e', 0.5);
	c.fillStyle = WF.red;
	c.fillRect(929, 149, 2, 2);
	// the burning city's light glowing in the smoke high up (fix-lvl: the upper part was nearly empty and cold)
	smudges(c, 95, UH, 4, 0.2, [130, 84, 50]);
	pool(c, 690, 150, 180, '#ff9a50', 0.08);
	// a gantry crane (dark steel, lit edges on the left, a red light at the boom's tip)
	const beam = (x0: number, y0: number, x1: number, y1: number, w: number) => {
		c.strokeStyle = '#2a3032';
		c.lineWidth = w;
		c.beginPath();
		c.moveTo(x0, y0);
		c.lineTo(x1, y1);
		c.stroke();
		c.strokeStyle = 'rgba(255,205,150,0.18)';
		c.lineWidth = 1;
		c.beginPath();
		c.moveTo(x0 - w * 0.35, y0);
		c.lineTo(x1 - w * 0.35, y1);
		c.stroke();
	};
	beam(150, UH, 150, 90, 6);
	beam(250, UH, 250, 90, 6);
	beam(80, 90, 520, 90, 6);
	c.strokeStyle = '#2a3032';
	c.lineWidth = 2;
	c.beginPath();
	for (let y = 110; y < UH; y += 50) {
		c.moveTo(150, y);
		c.lineTo(250, y + 50);
		c.moveTo(250, y);
		c.lineTo(150, y + 50);
	}
	c.moveTo(420, 92);
	c.lineTo(420, 210);
	c.stroke();
	box(c, 408, 210, 24, 14, '#4a4436', 1);
	// sodium work lamps on the crane's legs, their warm light falling on the containers
	for (const lx of [150, 250]) {
		pool(c, lx + 30, 300, 150, '#ffb468', 0.14, 1.1);
		c.fillStyle = '#2a3032';
		c.fillRect(lx - 1, 236, lx === 150 ? 10 : -10, 2);
		c.fillStyle = '#ffd690';
		c.fillRect(lx + (lx === 150 ? 7 : -11), 238, 4, 2);
	}
	const gl = c.createRadialGradient(520, 88, 0, 520, 88, 12);
	gl.addColorStop(0, 'rgba(255,60,30,0.5)');
	gl.addColorStop(1, 'rgba(255,40,20,0)');
	c.fillStyle = gl;
	c.fillRect(508, 76, 24, 24);
	c.fillStyle = WF.red;
	c.beginPath();
	c.arc(520, 88, 2.6, 0, Math.PI * 2);
	c.fill();
	if (base) {
		// the burning city along the far shore (base copy only; world y = tile y + 40)
		// (fix-lvl) with the harbour water under it and two gaps in the container stacks, so the dusk and the fires
		// are at eye level: low sun haze on the left, the water catching the fires and the warm horizon
		c.save();
		c.translate(0, -40);
		horizon(c);
		pool(c, 150, 420, 280, '#ffd49a', 0.16, 0.5);
		const shore = skyline(c, 97, 330, 60, 446, '#3a3f3d', 14, 26);
		// two burning roofs near x 90 and 760, on tall buildings so the flames stay well over the heads
		const fires = [90, 762].map((x0) => {
			const tall = shore.filter((b) => b.top < 362 && b.x > 20 && b.x + b.w < W - 20);
			const b = tall.sort((p, q) => Math.abs(p.x + p.w / 2 - x0) - Math.abs(q.x + q.w / 2 - x0))[0];
			return b ? ([b.x + b.w / 2, b.top + 3] as const) : ([x0, 352] as const);
		});
		// the harbour: dark water from the far shore to the pier, the warm sky on its surface near the shore
		const wg = c.createLinearGradient(0, 440, 0, FLOOR);
		wg.addColorStop(0, '#30322c');
		wg.addColorStop(0.2, '#1a2426');
		wg.addColorStop(1, '#0c1416');
		c.fillStyle = wg;
		c.fillRect(0, 440, W, FLOOR - 440);
		const sky = c.createLinearGradient(0, 440, 0, 470);
		sky.addColorStop(0, 'rgba(214,150,90,0.4)');
		sky.addColorStop(1, 'rgba(214,150,90,0)');
		c.fillStyle = sky;
		c.fillRect(0, 440, W, 30);
		// the shore's buildings mirrored dark in it, broken by the swell
		const mir = c.createLinearGradient(0, 440, 0, 476);
		mir.addColorStop(0, 'rgba(18,22,22,0.55)');
		mir.addColorStop(1, 'rgba(18,22,22,0)');
		c.fillStyle = mir;
		for (const b of shore) wrapX(b.x, b.x + b.w, (dx) => { for (let y = 440; y < 476; y += 3) c.fillRect(b.x + dx + Math.sin(y * 1.7 + b.x) * 1.5, y, b.w, 2.2); });
		c.fillStyle = 'rgba(255,200,140,0.35)';
		c.fillRect(0, 440, W, 0.8);
		// ripples: thin lit lines, longer and fainter towards the pier
		const r = seeded(99);
		for (let i = 0; i < 70; i++) {
			const y = 444 + Math.pow(r(), 0.8) * (FLOOR - 448), x = r() * W, len = 4 + (y - 440) * 0.3 * r();
			c.fillStyle = r() < 0.6 ? 'rgba(170,200,196,0.12)' : 'rgba(255,190,120,0.14)';
			wrapX(x, x + len, (dx) => c.fillRect(x + dx, y, len, 0.7));
		}
		for (const [fx, fy] of fires) {
			roofFire(c, fx, fy, 12, 4 + fx);
			// its broken reflection down the water
			for (let k = 0; k < 9; k++) {
				const y = 444 + k * 6.2, w = 10 + k * 2.6, a = 0.42 - k * 0.04;
				c.fillStyle = `rgba(255,${150 - k * 6},70,${a})`;
				c.fillRect(fx - w / 2 + Math.sin(k * 2.3 + fx) * 3, y, w, 1.3);
			}
			pool(c, fx, 450, 60, '#ff8a3a', 0.12, 0.4);
		}
		c.restore();
	}
	// stacked containers: faded rust, blue, olive, ochre, plum; corrugated, lit left, shadowed teal
	const cols = ['#6a3a2c', '#34485a', '#46523a', '#7a6438', '#4a3a44'];
	for (let x = 300, i = 0; x < W; x += 132, i++)
		for (let lv = 0; lv < 2 + (i % 3); lv++) {
			if (base && (i === 0 || i === 3)) continue;
			const y = UH - 62 * (lv + 1);
			const col = cols[(i + lv * 2) % cols.length];
			c.fillStyle = sideGrad(c, x, x + 128, col);
			c.fillRect(x, y, 128, 60);
			for (let rx = x + 6; rx < x + 124; rx += 8) {
				c.fillStyle = 'rgba(255,215,160,0.07)';
				c.fillRect(rx - 1, y + 4, 1, 52);
				c.fillStyle = 'rgba(10,18,20,0.28)';
				c.fillRect(rx, y + 4, 2, 52);
			}
			c.fillStyle = 'rgba(255,215,160,0.18)';
			c.fillRect(x, y, 128, 1);
			c.fillStyle = 'rgba(0,0,0,0.45)';
			c.fillRect(x, y + 58, 128, 2);
			// rust and a stencil number
			const rs = c.createLinearGradient(0, y, 0, y + 40);
			rs.addColorStop(0, 'rgba(120,64,34,0.3)');
			rs.addColorStop(1, 'rgba(120,64,34,0)');
			c.fillStyle = rs;
			c.fillRect(x + ((i * 37 + lv * 19) % 100), y + 2, 14, 40);
			c.font = `700 9px ${WF_FONT}`;
			c.textAlign = 'left';
			c.textBaseline = 'alphabetic';
			c.fillStyle = 'rgba(220,210,190,0.28)';
			c.fillText(`BRG ${4100 + i * 7 + lv}`, x + 8, y + 16);
		}
	// the container rack's girder under the stack above (so the upper stacks stand on something)
	c.fillStyle = topGrad(c, 0, 9, '#3a3e3e');
	c.fillRect(0, 0, W, 9);
	c.fillStyle = 'rgba(8,10,10,0.45)';
	c.fillRect(0, 9, W, 2);
	for (let x = 12; x < W; x += 36) {
		c.fillStyle = 'rgba(255,215,160,0.25)';
		c.fillRect(x - 1, 3, 1.4, 1.4);
		c.fillStyle = 'rgba(0,0,0,0.45)';
		c.fillRect(x, 4, 1.8, 1.8);
	}
	c.fillStyle = 'rgba(14,24,28,0.25)';
	c.fillRect(0, 0, W, UH);
}

const TILES: Partial<Record<Id, (c: Ctx, base?: boolean) => void>> = { tower: towerTile, depths: depthsTile, factory: factoryTile, docks: docksTile };
export const isTall = (id: Id) => !!TILES[id];

/** the warm far horizon behind a tall arena's floor (base picture only, fades out well below y 40 so the seam holds) */
function horizon(c: Ctx, col = 'rgba(255,140,60,') {
	const g = c.createLinearGradient(0, 160, 0, FLOOR);
	g.addColorStop(0, col + '0)');
	g.addColorStop(0.7, col + '0.1)');
	g.addColorStop(1, col + '0.22)');
	c.fillStyle = g;
	c.fillRect(0, 160, W, FLOOR - 160);
}

/** the factory's fry oven between two vats: a steel cabinet with a grill glowing orange-hot (below head height),
 * its heat light on the wall round it */
function fryOven(c: Ctx, x: number, w: number) {
	const top = FLOOR - 62;
	pool(c, x + w / 2, FLOOR - 34, 110, '#ff9a4a', 0.16, 0.8);
	box(c, x, top, w, 62, '#4a5052', 2.5);
	c.fillStyle = 'rgba(255,215,160,0.2)';
	c.fillRect(x + 2, top + 0.6, w - 4, 1);
	// the grill window: hot inside, darker bars over it
	const gx = x + 8, gy = top + 16, gw = w - 16, gh = 22;
	const hot = c.createLinearGradient(0, gy, 0, gy + gh);
	hot.addColorStop(0, '#ff5a1c');
	hot.addColorStop(0.6, '#ff9a2a');
	hot.addColorStop(1, '#ffd25a');
	c.beginPath();
	c.roundRect(gx, gy, gw, gh, 2);
	c.fillStyle = hot;
	c.fill();
	c.fillStyle = 'rgba(40,20,12,0.75)';
	for (let q = gx + 5; q < gx + gw - 2; q += 6) c.fillRect(q, gy, 1.6, gh);
	c.strokeStyle = '#26292a';
	c.lineWidth = 1.6;
	c.stroke();
	fireGlow(c, gx + gw / 2, gy + gh / 2, 40, 0.3);
	// a handle and two dials lit from the left
	box(c, x + 10, top + 44, w - 20, 3, '#7a7e7c', 1.2, false);
	for (const dx of [14, w - 14]) {
		c.fillStyle = '#26292a';
		c.beginPath();
		c.arc(x + dx, top + 8, 2.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,215,160,0.4)';
		c.fillRect(x + dx - 1.6, top + 6.4, 1.2, 1.2);
	}
}

function drawTall(c: Ctx, id: Id) {
	const tile = TILES[id]!;
	for (const y of [40 - UH, 40]) {
		c.save();
		c.translate(0, y);
		tile(c, y === 40);
		c.restore();
	}
	if (id === 'tower') {
		horizon(c);
		// a construction floor: a concrete slab with a hazard band, cement bags (the burning drum: drawArenaFx)
		floorSlab(c, FLOOR, '#3e3e38', 101);
		hazard(c, FLOOR + 0.8, 5);
		sandbags(c, 640, FLOOR, 4, 2);
		crate(c, 120, FLOOR - 22, 30, 22, '#6a6a4a', 'C-4');
	} else if (id === 'factory') {
		horizon(c, 'rgba(255,130,50,');
		for (const x of [120, 600]) {
			for (const lx of [x + 14, x + 196]) column(c, lx, 450, 10, FLOOR, '#3e4446');
			const bg = c.createLinearGradient(0, 450, 0, FLOOR);
			bg.addColorStop(0, 'rgba(255,120,40,0.36)');
			bg.addColorStop(1, 'rgba(255,120,40,0.04)');
			c.fillStyle = bg;
			c.fillRect(x + 24, 450, 172, FLOOR - 450);
			// the burner rail: a row of small blue-orange gas jets (still)
			c.fillStyle = sideGrad(c, x + 30, x + 190, '#2a2e30');
			c.fillRect(x + 30, 458, 160, 4);
			for (let q = x + 36; q < x + 186; q += 10) {
				c.fillStyle = 'rgba(255,150,60,0.8)';
				c.beginPath();
				c.moveTo(q - 2, 458);
				c.quadraticCurveTo(q, 451, q + 2, 458);
				c.fill();
			}
		}
		fryOven(c, 350, 72);
		// steel deck plates with a tread, the hazard band
		c.fillStyle = topGrad(c, FLOOR, H, '#3e4244');
		c.fillRect(0, FLOOR, W, H - FLOOR);
		for (let x = 0; x < W; x += 24) {
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(x, FLOOR + 12, 10, 2);
			c.fillStyle = 'rgba(255,215,160,0.08)';
			c.fillRect(x, FLOOR + 11, 10, 1);
		}
		c.fillStyle = 'rgba(8,10,10,0.4)';
		for (let x = 0; x < W; x += 120) c.fillRect(x, FLOOR, 1, H - FLOOR);
		hazard(c, FLOOR + 0.8, 6);
		hotEdge(c, 0, W, FLOOR + 0.4, 0.55);
		// the burners' and the oven's light on the deck
		for (const x of [120, 600]) floorLight(c, x + 30, x + 190, FLOOR, 0.16, 26);
		floorLight(c, 354, 418, FLOOR, 0.22, 34);
	} else if (id === 'docks') {
		// the moon low on the right (only once, not in every tile) and the burning city along the far shore
		const mg = c.createRadialGradient(780, 120, 0, 780, 120, 60);
		mg.addColorStop(0, 'rgba(240,226,190,0.9)');
		mg.addColorStop(0.28, 'rgba(240,226,190,0.8)');
		mg.addColorStop(0.34, 'rgba(240,226,190,0.12)');
		mg.addColorStop(1, 'rgba(240,226,190,0)');
		c.fillStyle = mg;
		c.fillRect(720, 60, 120, 120);
		// wooden pier planks
		c.fillStyle = topGrad(c, FLOOR, H, WF.woodDark);
		c.fillRect(0, FLOOR, W, H - FLOOR);
		for (let y = FLOOR; y < H; y += 10) {
			c.fillStyle = sideGrad(c, 0, W, (y / 10) % 2 ? '#5a4632' : '#4e3c2a');
			c.fillRect(0, y, W, 9);
			c.fillStyle = 'rgba(255,215,160,0.1)';
			c.fillRect(0, y, W, 0.8);
		}
		c.fillStyle = 'rgba(0,0,0,0.35)';
		for (let x = 30; x < W; x += 90) c.fillRect(x, FLOOR, 2, H - FLOOR);
		hotEdge(c, 0, W, FLOOR + 0.4, 0.55);
		// a bollard and sandbags on the pier (the burning drum: drawArenaFx)
		box(c, 560, FLOOR - 14, 14, 14, '#2e3234', 4);
		sandbags(c, 860, FLOOR, 4, 2);
	} else {
		// the depths: a wet concrete walkway with a green sheen (the burning drum: drawArenaFx)
		c.fillStyle = topGrad(c, FLOOR, H, '#2a302a');
		c.fillRect(0, FLOOR, W, H - FLOOR);
		const wet = c.createLinearGradient(0, FLOOR, 0, FLOOR + 14);
		wet.addColorStop(0, 'rgba(150,190,110,0.16)');
		wet.addColorStop(1, 'rgba(150,190,110,0)');
		c.fillStyle = wet;
		c.fillRect(0, FLOOR, W, 14);
		hotEdge(c, 0, W, FLOOR + 0.4, 0.45);
		for (const x of [320, 606, 860]) pool(c, x, FLOOR + 6, 80, '#ffbe6e', 0.16, 0.22);
	}
}

// ---------- the fires (one burning drum per W tile; drawn per frame by drawArenaFx at the spots fireSpots picks) ----------
interface Fire {
	x: number;
	/** where the flame stands (the drum's rim) */
	y: number;
	w: number;
	h: number;
	/** the drum / bin under it */
	dw: number;
	dh: number;
	col: string;
}
const rim = (h: number) => FLOOR - h;
const FIRES: Partial<Record<Id, Fire>> = {
	office: { x: 480, y: rim(17), w: 10, h: 16, dw: 13, dh: 17, col: '#4a4e4c' },
	diner: { x: 260, y: rim(18), w: 11, h: 17, dw: 14, dh: 18, col: '#6a6e70' },
	warehouse: { x: 228, y: rim(21), w: 13, h: 20, dw: 16, dh: 21, col: '#5a4a3a' },
	tower: { x: 300, y: rim(21), w: 13, h: 20, dw: 16, dh: 21, col: '#5a4a3a' },
	depths: { x: 420, y: rim(21), w: 13, h: 20, dw: 16, dh: 21, col: '#4a4a3a' },
	factory: { x: 540, y: rim(21), w: 13, h: 20, dw: 16, dh: 21, col: '#6a4a2a' },
	docks: { x: 200, y: rim(21), w: 13, h: 20, dw: 16, dh: 21, col: '#4a5a5a' }
};

/**
 * Where this level's burning drums stand (world x, on the floor): one per W tile at the arena's usual spot, nudged
 * along when that spot is over a pit or where people stand or walk through (doors, gates, the EXIT, checkpoints, the
 * start, portals, room doors, switches…: `blocked`), so a fire never sits right behind a figure there (QA #10).
 * Once per level (render.ts caches it); a tile with no free spot near its usual one simply has no fire.
 */
export function fireSpots(id: Id, worldW: number, onGround: (x: number) => boolean, blocked: (x: number) => boolean): number[] {
	const f = FIRES[id];
	const out: number[] = [];
	if (!f) return out;
	for (let tx = 0; tx < worldW; tx += W)
		for (const off of [0, 110, -110, 220, -220]) {
			const x = tx + f.x + off;
			if (x < 30 || x > worldW - 30) continue;
			if (onGround(x - f.dw) && onGround(x + f.dw) && !blocked(x)) {
				out.push(x);
				break;
			}
		}
	return out;
}

// ---------- what render.ts calls ----------

/** how much low warm light each arena gets at play height (lowWarmth) */
const LOW_WARM: Partial<Record<Id, number>> = { office: 0.08, diner: 0.07, warehouse: 0.11, tower: 0.07, depths: 0.08, factory: 0.08, docks: 0.06, sim: 0.03 };

/** the arena's base picture (W × H), still: render.ts bakes it once per scale */
export function paintArena(c: Ctx, id: Id) {
	if (id === 'office') drawOffice(c);
	else if (id === 'diner') drawDiner(c);
	else if (id === 'warehouse') drawWarehouse(c);
	else if (id === 'sim') drawSim(c);
	else drawTall(c, id);
	flushLands(c);
	lowWarmth(c, LOW_WARM[id] ?? 0.05);
	// depth: the back wall sinks into a teal haze up high, a warm dusty haze at mid height, AO where wall meets floor
	const haze = c.createLinearGradient(0, 0, 0, FLOOR);
	haze.addColorStop(0, 'rgba(8,14,16,0.3)');
	haze.addColorStop(0.55, 'rgba(150,130,105,0.05)');
	haze.addColorStop(1, 'rgba(10,14,14,0.16)');
	c.fillStyle = haze;
	c.fillRect(0, 0, W, FLOOR);
	const sheen = c.createLinearGradient(0, FLOOR, 0, H);
	sheen.addColorStop(0, 'rgba(255,220,170,0.06)');
	sheen.addColorStop(0.3, 'rgba(255,220,170,0)');
	sheen.addColorStop(1, 'rgba(8,16,18,0.35)');
	c.fillStyle = sheen;
	c.fillRect(0, FLOOR, W, H - FLOOR);
	const ao = c.createLinearGradient(0, FLOOR - 16, 0, FLOOR);
	ao.addColorStop(0, 'rgba(8,12,12,0)');
	ao.addColorStop(1, 'rgba(8,12,12,0.38)');
	c.fillStyle = ao;
	c.fillRect(0, FLOOR - 16, W, 16);
}

/** a tall arena's repeating tile (W × UH), still; false = not a tall arena */
export function paintUpper(c: Ctx, id: Id): boolean {
	const tile = TILES[id];
	if (!tile) return false;
	tile(c);
	c.fillStyle = 'rgba(8,12,14,0.07)';
	c.fillRect(0, 0, W, UH);
	return true;
}

/** the helicopter's still silhouette (body, tail, skids, mast) around (x, y); the rotor is drawn live over it */
function heliBody(c: Ctx, x: number, y: number) {
	c.fillStyle = '#161b1c';
	c.strokeStyle = '#161b1c';
	c.beginPath();
	c.ellipse(x, y, 12, 4.6, 0, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.ellipse(x + 7, y + 0.5, 5, 3.6, 0, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.moveTo(x - 9, y - 1.5);
	c.lineTo(x - 30, y - 2.5);
	c.lineTo(x - 30, y - 0.6);
	c.lineTo(x - 9, y + 2);
	c.closePath();
	c.fill();
	c.beginPath();
	c.moveTo(x - 29, y - 2);
	c.lineTo(x - 33, y - 8);
	c.lineTo(x - 30.5, y - 8);
	c.lineTo(x - 26, y - 2);
	c.closePath();
	c.fill();
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(x - 7, y + 7);
	c.lineTo(x + 9, y + 7);
	c.moveTo(x - 4, y + 4);
	c.lineTo(x - 4, y + 7);
	c.moveTo(x + 5, y + 4);
	c.lineTo(x + 5, y + 7);
	c.stroke();
	c.fillRect(x - 1, y - 6.5, 2, 2.5);
	c.globalAlpha = 0.55;
	c.beginPath();
	c.arc(x - 31, y - 3, 3, 0, Math.PI * 2);
	c.lineWidth = 0.4;
	c.stroke();
	c.globalAlpha = 1;
}

/** a helicopter silhouette with a faint searchlight (the sample's `heli`), at (x, y). Per frame but cheap: the body is
 * a baked sprite, the beam one cached gradient in the beam's own (rotated) space, short and soft */
function heli(c: Ctx, x: number, y: number, t: number, beamLen: number, scale: number) {
	c.save();
	c.translate(x + 2, y + 4);
	c.rotate(Math.sin(t * 0.6) * 0.16);
	c.fillStyle = memoGrad(c, `lb-beam|${beamLen}`, () => {
		const g = c.createLinearGradient(0, 0, 0, beamLen);
		g.addColorStop(0, 'rgba(255,240,210,0.15)');
		g.addColorStop(0.55, 'rgba(255,236,200,0.06)');
		g.addColorStop(1, 'rgba(255,236,200,0)');
		return g;
	});
	c.beginPath();
	c.moveTo(-1.2, 0);
	c.lineTo(1.2, 0);
	c.lineTo(beamLen * 0.2, beamLen);
	c.lineTo(-beamLen * 0.2, beamLen);
	c.closePath();
	c.fill();
	c.restore();
	const spr = baked(`lb-heli|${scale.toFixed(3)}`, 48, 20, scale, (d) => heliBody(d, 36, 10));
	if (spr) c.drawImage(spr, x - 36, y - 10, 48, 20);
	else heliBody(c, x, y);
	const sp = Math.abs(Math.sin(t * 40));
	c.strokeStyle = '#161b1c';
	c.globalAlpha = 0.55;
	c.lineWidth = 0.9;
	c.beginPath();
	c.moveTo(x - 20 * (0.6 + sp * 0.4), y - 6.5);
	c.lineTo(x + 20 * (0.6 + sp * 0.4), y - 6.5);
	c.stroke();
	c.globalAlpha = 1;
}

/** a unit radial gradient (radius 1) cached per canvas, filled scaled into place: per-frame glows / smoke without a
 * createRadialGradient each time */
function unitBall(c: Ctx, key: string, stops: [number, string][], x: number, y: number, rx: number, ry: number, a: number) {
	if (a <= 0.01) return;
	const g = memoGrad(c, 'lb-u|' + key, () => {
		const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
		for (const [k, col] of stops) gr.addColorStop(k, col);
		return gr;
	});
	c.save();
	c.translate(x, y);
	c.scale(rx, ry);
	c.globalAlpha = Math.min(1, a);
	c.fillStyle = g;
	c.fillRect(-1, -1, 2, 2);
	c.restore();
}
const FIRE_STOPS: [number, string][] = [
	[0, 'rgba(255,120,30,1)'],
	[0.45, 'rgba(255,90,20,0.35)'],
	[1, 'rgba(255,80,20,0)']
];
const SMOKE_STOPS: [number, string][] = [
	[0.1, 'rgba(40,38,34,1)'],
	[0.6, 'rgba(40,38,34,0.5)'],
	[1, 'rgba(40,38,34,0)']
];

/**
 * The moving bits of an arena's background, per frame, in world space (call it right after the background and the
 * upper tiles are drawn, before the level pieces): the burning drums at `spots` (fireSpots) with their light pool,
 * live flame, a thin smoke column and a few sparks; dust in the air; a helicopter crossing the sky over the tower and
 * the docks. `moving` false (battery saver / reduced motion) = the flames hold still, no sparks, the smoke and dust
 * freeze. `scale` = device px per unit (for the baked drum / helicopter sprites). Cached sprites and gradients only.
 */
export function drawArenaFx(c: Ctx, id: Id, cx: number, cy: number, vw: number, vh: number, t: number, moving: boolean, spots: number[] = [], scale = 2) {
	const tt = moving ? t : 0.3;
	const f = FIRES[id];
	if (f && cy + vh > FLOOR - 160) {
		const dw = f.dw + 5, dh = f.dh + 4;
		const drumSpr = baked(`lb-drum|${id}|${scale.toFixed(3)}`, dw, dh, scale, (d) => {
			// the drum with its soft contact shadow, baked once
			d.fillStyle = 'rgba(10,12,10,0.4)';
			d.beginPath();
			d.ellipse(dw / 2 + 1.2, f.dh + 1.6, f.dw * 0.62, 1.6, 0, 0, Math.PI * 2);
			d.fill();
			drum(d, dw / 2, f.dh + 1.5, f.dw, f.dh, f.col, true);
		});
		for (const x of spots) {
			if (x < cx - 90 || x > cx + vw + 90) continue;
			smokeCol(c, x + 2, f.y - f.h * 0.8, 110, tt, x * 0.01, moving);
			unitBall(c, 'fire', FIRE_STOPS, x, f.y - f.h * 0.3, f.h * 2.2, f.h * 1.9, 0.4 + (moving ? 0.07 * Math.sin(t * 11 + x) : 0));
			if (drumSpr) c.drawImage(drumSpr, x - dw / 2, FLOOR - f.dh - 1.5, dw, dh);
			else drum(c, x, FLOOR, f.dw, f.dh, f.col, true);
			flame(c, x, f.y, f.w, f.h, tt, x * 0.13);
			sparks(c, x - 14, f.y - 70, 34, 66, t, 7, x, moving);
		}
	}
	if (id !== 'sim') dust(c, cx, cy + vh * 0.15, vw, vh * 0.7, tt, 16, 3, moving);
	if (id === 'tower' || id === 'docks') {
		// it flies across the upper part of the view, a little slower than the camera (far away)
		const span = vw + 220;
		const hx = cx + ((((tt * 16 - cx * 0.08) % span) + span) % span) - 90;
		const hy = cy + 34 + Math.sin(tt * 0.7) * 3;
		heli(c, hx, hy, tt, Math.min(170, vh - 60), scale);
	}
}

/** a slowly rising, growing smoke column (warfilm's smokeColumn, but with one cached gradient for every puff) */
function smokeCol(c: Ctx, x: number, y: number, height: number, t: number, seed: number, moving: boolean, puffs = 3) {
	const tt = moving ? t : 0;
	for (let i = 0; i < puffs; i++) {
		const k = (tt * 0.035 + i / puffs + seed * 0.37) % 1;
		const r = 7 + k * height * 0.2;
		unitBall(c, 'smoke', SMOKE_STOPS, x + k * height * 0.33 + Math.sin(k * 6 + seed) * 6, y - k * height, r, r, 0.6 * (1 - k));
	}
}

/**
 * The drift run's look: the mountain pass (2026-12-01 touge rebuild, drift.ts). Seen from above at dusk: forest on
 * the slopes, the road with its gravel shoulders, white edge lines and a dashed centre line, guardrails both sides,
 * stone lanterns and pine tops past the rails, cones round every CLIP zone, gantries at the start, the checkpoints
 * and the finish. All pictures are GPT-painted (tougePics.ts, the user: "använd GPT till allt designvis"); this file
 * only lays them along the road and adds what moves: tyre marks, smoke, sparks, nitro flames, the headlights, the
 * rival and your car, then the film grade and the letterbox HUD (specialFilm.ts).
 * The still road is drawn into square tiles (TILE world units) once per canvas size and kept in a small cache, so a
 * frame only blits the 4–9 tiles in view.
 */
import { CAR_HALF_L, CHECKS, CLIPS, FINISH_I, GOAL, HALF, TOUGE_CARS, TRACK, WALL, type Drift, type TougeCar } from './drift.ts';
import type { RideDraw } from './garage.ts';
import { tougePic, tougeVersion } from './tougePics.ts';
import { fireGlow, memoGrad, WF, WF_FONT } from './warfilm.ts';
import { dustPuff, gradeScreen, letterbox, slantBar, wfPanel, wfText } from './specialFilm.ts';

type Ctx = CanvasRenderingContext2D;

const TILE = 360;
/** how big the tiles' pictures are painted: forest 1 picture per 300 world units, asphalt per 150, gravel per 120 */
const FOREST_W = 300;
const ASPHALT_W = 150;
const GRAVEL_W = 120;
const RAIL_H = 12;

const hash = (n: number) => {
	const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return v - Math.floor(v);
};
function rg(c: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
/** a point beside the centre line: `off` > 0 = the +lateral side (−sin h, cos h) */
function side(i: number, off: number) {
	const p = TRACK[Math.max(0, Math.min(TRACK.length - 1, i))];
	return { x: p.x - Math.sin(p.h) * off, y: p.y + Math.cos(p.h) * off, h: p.h };
}

/** a pattern from a tile picture, scaled to `w` world units per picture (set on the pattern, so it works in any transform) */
function pattern(c: Ctx, name: string, w: number): CanvasPattern | null {
	const img = tougePic(name);
	if (!img) return null;
	const p = c.createPattern(img, 'repeat');
	if (!p) return null;
	const k = w / img.naturalWidth;
	p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
	return p;
}

/** the centre line's points near a box (with a margin), as runs of consecutive indexes */
function runsNear(x0: number, y0: number, x1: number, y1: number, m: number): [number, number][] {
	const out: [number, number][] = [];
	let s = -1;
	for (let i = 0; i < TRACK.length; i++) {
		const p = TRACK[i];
		const inside = p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m;
		if (inside && s < 0) s = Math.max(0, i - 2);
		if (!inside && s >= 0) {
			out.push([s, Math.min(TRACK.length - 1, i + 1)]);
			s = -1;
		}
	}
	if (s >= 0) out.push([s, TRACK.length - 1]);
	return out;
}
function path(c: Ctx, a: number, b: number, off = 0) {
	c.beginPath();
	for (let i = a; i <= b; i++) {
		const p = off ? side(i, off) : TRACK[i];
		if (i === a) c.moveTo(p.x, p.y);
		else c.lineTo(p.x, p.y);
	}
}

/** a picture drawn centred at (x, y), turned to `h`, `w` world units long (its height keeps the picture's shape) */
function sprite(c: Ctx, img: HTMLImageElement, x: number, y: number, h: number, w: number) {
	const hh = (w * img.naturalHeight) / img.naturalWidth;
	c.save();
	c.translate(x, y);
	c.rotate(h);
	c.drawImage(img, -w / 2, -hh / 2, w, hh);
	c.restore();
}

/** guardrail along one side: the painted rail picture laid in short slices that follow the bends */
function rail(c: Ctx, a: number, b: number, off: number) {
	const img = tougePic('rail');
	// its shadow on the ground (away from the sun: a little right and down)
	c.save();
	c.strokeStyle = 'rgba(8,12,12,0.35)';
	c.lineWidth = RAIL_H + 3;
	c.lineJoin = 'round';
	c.translate(3, 4);
	path(c, a, b, off);
	c.stroke();
	c.restore();
	if (!img) {
		c.strokeStyle = '#8a9094';
		c.lineWidth = RAIL_H * 0.6;
		path(c, a, b, off);
		c.stroke();
		return;
	}
	// the picture's long axis runs along the road; a slice per centre-line step
	const sw = img.naturalWidth, sh = img.naturalHeight;
	const perUnit = sh / RAIL_H;
	let u = (a * 6 * perUnit) % sw;
	for (let i = a; i < b; i++) {
		const p = side(i, off), q = side(i + 1, off);
		const len = Math.hypot(q.x - p.x, q.y - p.y);
		if (len < 0.01) continue;
		const srcLen = Math.min(sw - 1, len * perUnit);
		if (u + srcLen > sw) u = 0;
		c.save();
		c.translate(p.x, p.y);
		c.rotate(Math.atan2(q.y - p.y, q.x - p.x));
		c.drawImage(img, u, 0, srcLen, sh, 0, -RAIL_H / 2, len + 0.6, RAIL_H);
		c.restore();
		u += srcLen;
	}
}

/** the props past the rails: lanterns and pine tops at fixed spots (seeded by the road index) */
const PROPS: { x: number; y: number; h: number; kind: 'lantern' | 'tree' | 'tree2'; s: number }[] = (() => {
	const out: { x: number; y: number; h: number; kind: 'lantern' | 'tree' | 'tree2'; s: number }[] = [];
	for (let i = 4; i < TRACK.length - 4; i += 7) {
		for (const sd of [-1, 1]) {
			const r = hash(i * 3.7 + sd * 11);
			if (r < 0.42) continue;
			const kind = r > 0.93 ? 'lantern' : r > 0.68 ? 'tree2' : 'tree';
			const off = sd * (WALL + (kind === 'lantern' ? 16 : 22 + hash(i + sd) * 60));
			const p = side(i, off);
			// never over another stretch of road (the hairpins fold back)
			let clear = true;
			for (let j = 0; j < TRACK.length; j += 3) {
				if (Math.abs(j - i) < 25) continue;
				if (Math.hypot(TRACK[j].x - p.x, TRACK[j].y - p.y) < WALL + 26) {
					clear = false;
					break;
				}
			}
			if (clear) out.push({ x: p.x, y: p.y, h: hash(i * 1.3) * 6.28, kind, s: kind === 'lantern' ? 16 : 34 + hash(i * 5.1 + sd) * 30 });
		}
	}
	return out;
})();
/** cones along the inside edge of each clip zone's apex (on the shoulder, just off the asphalt) */
const CONES: { x: number; y: number }[] = (() => {
	const out: { x: number; y: number }[] = [];
	for (const z of CLIPS) for (let k = -3; k <= 3; k++) out.push(side(z.i + k * 3, z.dir * (HALF + 7)));
	return out;
})();
/** gantries: the start, each checkpoint, the finish */
const GANTRIES: { i: number; label: string }[] = [{ i: 6, label: 'START' }, ...CHECKS.map((i) => ({ i, label: 'CHECKPOINT' })), { i: FINISH_I, label: 'FINISH' }];

/** one tile of the still road: forest, gravel, asphalt + its paint, rails, props (world units, already translated) */
function paintTile(c: Ctx, x0: number, y0: number) {
	const x1 = x0 + TILE, y1 = y0 + TILE;
	const forest = pattern(c, 'skog', FOREST_W);
	c.fillStyle = forest ?? '#2a3326';
	c.fillRect(x0, y0, TILE, TILE);
	const runs = runsNear(x0, y0, x1, y1, WALL + 140);
	if (!runs.length && !PROPS.some((p) => p.x > x0 - 60 && p.x < x1 + 60 && p.y > y0 - 60 && p.y < y1 + 60)) return;
	c.lineJoin = 'round';
	c.lineCap = 'round';
	// the cut through the trees: a soft dark band, then the gravel shoulder
	for (const [a, b] of runs) {
		path(c, a, b);
		c.strokeStyle = 'rgba(10,14,12,0.45)';
		c.lineWidth = WALL * 2 + 34;
		c.stroke();
	}
	const gravel = pattern(c, 'grus', GRAVEL_W);
	for (const [a, b] of runs) {
		path(c, a, b);
		c.strokeStyle = gravel ?? '#5a5040';
		c.lineWidth = WALL * 2 + 14;
		c.stroke();
	}
	const asphalt = pattern(c, 'asfalt', ASPHALT_W);
	for (const [a, b] of runs) {
		path(c, a, b);
		c.strokeStyle = 'rgba(12,14,14,0.5)';
		c.lineWidth = HALF * 2 + 6;
		c.stroke();
		path(c, a, b);
		c.strokeStyle = asphalt ?? '#3a3c3c';
		c.lineWidth = HALF * 2;
		c.stroke();
	}
	// paint: white edge lines, a dashed yellow centre line (the dash phase follows the road distance)
	for (const [a, b] of runs) {
		c.lineCap = 'butt';
		for (const off of [HALF - 5, -(HALF - 5)]) {
			path(c, a, b, off);
			c.strokeStyle = 'rgba(214,210,196,0.62)';
			c.lineWidth = 2.6;
			c.stroke();
		}
		path(c, a, b);
		c.strokeStyle = 'rgba(214,170,70,0.66)';
		c.lineWidth = 2.4;
		c.setLineDash([18, 16]);
		c.lineDashOffset = -TRACK[a].s;
		c.stroke();
		c.setLineDash([]);
		c.lineCap = 'round';
	}
	// clip zones: a painted chevron box on the asphalt at each apex
	for (const z of CLIPS) {
		if (z.x < x0 - 80 || z.x > x1 + 80 || z.y < y0 - 80 || z.y > y1 + 80) continue;
		c.save();
		c.translate(z.x, z.y);
		c.strokeStyle = 'rgba(255,140,40,0.55)';
		c.setLineDash([6, 5]);
		c.lineWidth = 2;
		c.beginPath();
		c.arc(0, 0, 40, 0, Math.PI * 2);
		c.stroke();
		c.setLineDash([]);
		c.restore();
	}
	// the start / finish lines: chequered bands across the road
	for (const gi of [6, FINISH_I]) {
		const p = TRACK[gi];
		if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) continue;
		c.save();
		c.translate(p.x, p.y);
		c.rotate(p.h);
		for (let k = -HALF; k < HALF; k += 8)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = (Math.round(k / 8) + j) % 2 ? 'rgba(220,214,198,0.8)' : 'rgba(20,22,22,0.8)';
				c.fillRect(j * 7 - 7, k, 7, 8);
			}
		c.restore();
	}
	for (const [a, b] of runs) {
		rail(c, a, b, WALL);
		rail(c, a, b, -WALL);
	}
	// props: trees (shadow first), lanterns
	const tree = tougePic('tree'), tree2 = tougePic('tree2'), lantern = tougePic('lantern'), cone = tougePic('cone');
	for (const p of PROPS) {
		if (p.x < x0 - 70 || p.x > x1 + 70 || p.y < y0 - 70 || p.y > y1 + 70) continue;
		const img = p.kind === 'tree' ? tree : p.kind === 'tree2' ? tree2 : lantern;
		if (!img) continue;
		c.fillStyle = 'rgba(6,10,10,0.35)';
		c.beginPath();
		c.ellipse(p.x + p.s * 0.18, p.y + p.s * 0.22, p.s * 0.48, p.s * 0.44, 0, 0, Math.PI * 2);
		c.fill();
		sprite(c, img, p.x, p.y, p.kind === 'lantern' ? 0 : p.h, p.s);
	}
	if (cone)
		for (const k of CONES) if (k.x > x0 - 20 && k.x < x1 + 20 && k.y > y0 - 20 && k.y < y1 + 20) sprite(c, cone, k.x, k.y, 0, 9);
	const gantry = tougePic('gantry');
	for (const g of GANTRIES) {
		const p = TRACK[g.i];
		if (p.x < x0 - 160 || p.x > x1 + 160 || p.y < y0 - 160 || p.y > y1 + 160) continue;
		c.save();
		c.translate(p.x, p.y);
		c.rotate(p.h + Math.PI / 2);
		// the shadow, then the gantry across the road, then its label on the banner
		c.fillStyle = 'rgba(6,10,10,0.35)';
		c.fillRect(-WALL - 12 + 5, -8 + 7, WALL * 2 + 24, 16);
		if (gantry) {
			const w = WALL * 2 + 30;
			c.drawImage(gantry, -w / 2, (-w * gantry.naturalHeight) / gantry.naturalWidth / 2, w, (w * gantry.naturalHeight) / gantry.naturalWidth);
		}
		// the label sits on the gantry's banner panel (a little above the picture's middle)
		c.translate(0, -6);
		c.font = `700 9px ${WF_FONT}`;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillText(g.label, 0.6, 1.1);
		c.fillStyle = g.label === 'FINISH' ? '#ffd85a' : '#e8e2d0';
		c.fillText(g.label, 0, 0.5);
		c.restore();
	}
}

/** the tile cache: one size at a time, a dozen tiles, oldest dropped */
const tiles = new Map<string, { cv: HTMLCanvasElement; v: number }>();
let tileScale = 0;
function tilePic(tx: number, ty: number, scale: number): HTMLCanvasElement | null {
	if (typeof document === 'undefined') return null;
	if (scale !== tileScale) {
		tiles.clear();
		tileScale = scale;
	}
	const key = `${tx},${ty}`;
	const v = tougeVersion();
	const got = tiles.get(key);
	if (got && got.v === v) {
		tiles.delete(key);
		tiles.set(key, got);
		return got.cv;
	}
	const cv = got?.cv ?? document.createElement('canvas');
	const px = Math.ceil(TILE * scale);
	cv.width = cv.height = px;
	const b = cv.getContext('2d');
	if (!b) return null;
	b.setTransform(scale, 0, 0, scale, -tx * TILE * scale, -ty * TILE * scale);
	paintTile(b, tx * TILE, ty * TILE);
	tiles.delete(key);
	tiles.set(key, { cv, v });
	while (tiles.size > 16) tiles.delete(tiles.keys().next().value!);
	return cv;
}

function tyreMarks(c: Ctx, d: Drift) {
	const n = d.marks.length;
	if (n < 2) return;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	for (const pass of [0, 1]) {
		c.lineWidth = pass ? 3 : 6;
		for (const sd of [-1, 1]) {
			let prev: (typeof d.marks)[number] | null = null;
			let run = 0, sum = 0, startI = 0;
			c.beginPath();
			const flush = (i: number) => {
				if (run > 0) {
					const age = i / n;
					const a = (sum / run) * (0.55 + 0.45 * age);
					c.strokeStyle = pass ? `rgba(6,6,8,${0.6 * a})` : `rgba(10,10,12,${0.22 * a})`;
					c.stroke();
				}
				c.beginPath();
				run = 0;
				sum = 0;
				startI = i;
			};
			for (let i = 0; i < n; i++) {
				const m = d.marks[i];
				if (m.side !== sd) continue;
				if (!prev || m.gap || Math.hypot(m.x - prev.x, m.y - prev.y) > 40) {
					flush(i);
					c.moveTo(m.x, m.y);
				} else {
					c.lineTo(m.x, m.y);
					run++;
					sum += m.a;
					if (run >= 10 && i - startI > 0) {
						flush(i);
						c.moveTo(m.x, m.y);
					}
				}
				prev = m;
			}
			flush(n);
		}
	}
}

/** headlights: two warm cones ahead of a car (lit, so they brighten the road) */
function headlights(c: Ctx, x: number, y: number, h: number, a: number) {
	c.save();
	c.translate(x, y);
	c.rotate(h);
	c.globalCompositeOperation = 'lighter';
	c.globalAlpha = a;
	c.fillStyle = memoGrad(c, 'touge-beam', () => {
		const g = c.createLinearGradient(CAR_HALF_L - 4, 0, CAR_HALF_L + 150, 0);
		g.addColorStop(0, 'rgba(255,226,170,0.16)');
		g.addColorStop(1, 'rgba(255,226,170,0)');
		return g;
	});
	for (const s of [-1, 1]) {
		c.beginPath();
		c.moveTo(CAR_HALF_L - 4, s * 9);
		c.lineTo(CAR_HALF_L + 150, s * 9 - 34);
		c.lineTo(CAR_HALF_L + 150, s * 9 + 34);
		c.closePath();
		c.fill();
	}
	c.fillStyle = memoGrad(c, 'touge-tail', () => rg(c, -CAR_HALF_L, 0, 22, [[0, 'rgba(255,40,20,0.35)'], [1, 'rgba(255,40,20,0)']]));
	c.fillRect(-CAR_HALF_L - 22, -22, 30, 44);
	c.restore();
}

/** a car: its soft shadow, the painted top view (nose right), scaled to the car's length */
function car(c: Ctx, id: TougeCar, x: number, y: number, h: number, brakeLit: boolean) {
	const img = tougePic(`car-${id}`);
	const L = CAR_HALF_L * 2;
	c.save();
	c.translate(x, y);
	c.rotate(h);
	c.fillStyle = 'rgba(6,10,10,0.42)';
	c.beginPath();
	c.roundRect(-L / 2 + 3, -15 + 4, L, 30, 10);
	c.fill();
	if (img) {
		const hh = (L * img.naturalHeight) / img.naturalWidth;
		c.drawImage(img, -L / 2, -hh / 2, L, hh);
	} else {
		c.fillStyle = '#6a6e70';
		c.beginPath();
		c.roundRect(-L / 2, -13, L, 26, 7);
		c.fill();
	}
	if (brakeLit) {
		c.globalCompositeOperation = 'lighter';
		c.fillStyle = 'rgba(255,40,20,0.8)';
		c.fillRect(-L / 2 - 1, -11, 2.5, 5);
		c.fillRect(-L / 2 - 1, 6, 2.5, 5);
	}
	c.restore();
}

/** the nick of a car for the HUD */
function nick(id: TougeCar) {
	return TOUGE_CARS.find((c) => c.id === id)?.nick ?? '';
}

export function drawDrift(c: Ctx, d: Drift, pw: number, ph: number, shake = true, _ride: RideDraw | null = null) {
	const u = ph / 270;
	// (2026-12-01 a little more zoomed out, the user: "zooma ut driftrun lite")
	const zFit = Math.min(pw / 680, ph / 383);
	const z = zFit * d.zoom;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#1e2620';
	c.fillRect(0, 0, pw, ph);
	const sh = shake ? d.shake * d.shake * 7 : 0;
	const camX = d.camX + Math.sin(d.t * 71) * sh, camY = d.camY + Math.cos(d.t * 63) * sh;
	c.setTransform(z, 0, 0, z, pw / 2 - camX * z, ph / 2 - camY * z);
	// the still road: tiles at a fixed scale per canvas size (sharp at the closest zoom, capped for memory)
	const ts = Math.min(2.2, Math.max(0.6, zFit));
	const vw = pw / z / 2 + 8, vh = ph / z / 2 + 8;
	const tx0 = Math.floor((camX - vw) / TILE), tx1 = Math.floor((camX + vw) / TILE);
	const ty0 = Math.floor((camY - vh) / TILE), ty1 = Math.floor((camY + vh) / TILE);
	for (let ty = ty0; ty <= ty1; ty++)
		for (let tx = tx0; tx <= tx1; tx++) {
			const pic = tilePic(tx, ty, ts);
			if (pic) c.drawImage(pic, tx * TILE, ty * TILE, TILE + 0.5, TILE + 0.5);
		}
	tyreMarks(c, d);
	// clip zones not yet taken glow softly
	for (let i = 0; i < CLIPS.length; i++) {
		if (d.clipped[i]) continue;
		const z0 = CLIPS[i];
		if (Math.abs(z0.x - camX) > vw + 60 || Math.abs(z0.y - camY) > vh + 60) continue;
		fireGlow(c, z0.x, z0.y, 46, 0.18 + 0.08 * Math.sin(d.t * 6 + i));
	}
	const r = d.rival;
	headlights(c, r.x, r.y, r.h, 0.7);
	headlights(c, d.x, d.y, d.h, 0.85);
	car(c, d.rivalCar, r.x, r.y, r.h, r.v < 150 && r.drifting);
	car(c, d.car, d.x, d.y, d.h, d.braking || d.handOn);
	// nitro flames out of the exhaust
	if (d.flames.length) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const p of d.flames) {
			const k = Math.max(0, p.life / 0.22);
			c.fillStyle = `rgba(120,180,255,${0.55 * k})`;
			c.beginPath();
			c.arc(p.x, p.y, 2 + (1 - k) * 4, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = `rgba(255,170,60,${0.5 * k})`;
			c.beginPath();
			c.arc(p.x, p.y, 1.2 + (1 - k) * 2, 0, Math.PI * 2);
			c.fill();
		}
		c.restore();
	}
	for (const p of d.puffs) {
		const k = p.life / p.max;
		dustPuff(c, p.x, p.y, p.r, 0.3 * k * (2 - k));
	}
	if (d.sparks.length)
		for (const p of d.sparks) {
			c.fillStyle = p.life > 0.2 ? WF.sparkNew : WF.sparkOld;
			c.fillRect(p.x - 1, p.y - 1, 2.2, 2.2);
		}

	// ---------- the film look, then the HUD on the screen ----------
	gradeScreen(c, pw, ph, shake);
	const bar = Math.round(ph * 0.08);
	letterbox(c, pw, ph, bar);
	const mid = bar / 2;
	const left = d.left;
	wfText(c, 'TOUGE', 12 * u, mid, 8 * u, WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 1 * u });
	wfText(c, `${Math.ceil(left)}s`, 48 * u, mid, 10 * u, left < 5 ? WF.redHot : WF.hudText, { align: 'left', weight: 700, shadow: false });
	slantBar(c, 70 * u, mid - bar * 0.18, 46 * u, bar * 0.36, Math.min(1, left / 26));
	wfText(c, d.score.toLocaleString('en-US'), pw / 2, mid + 0.5 * u, 14 * u, 'fire', { weight: 700, glow: true, shadow: false });
	// bottom: nitro on the left, the goal in the middle
	const gy = ph - bar / 2;
	wfText(c, 'NITRO', 12 * u, gy, 7 * u, d.nitroOn ? '#9ad0ff' : WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 0.6 * u });
	slantBar(c, 46 * u, gy - bar * 0.17, 54 * u, bar * 0.34, d.nitro, '#2a6aa8', '#9ad0ff');
	const gw = 120 * u;
	const k = Math.min(1, d.score / GOAL);
	wfText(c, d.score >= GOAL ? 'GOAL! SUPER SPEED WAITING' : `GOAL ${GOAL.toLocaleString('en-US')}`, pw / 2 - gw / 2 - 8 * u, gy, 7 * u, d.score >= GOAL ? WF.scoreMid : WF.hudText, { align: 'right', weight: 600, shadow: false, spacing: 0.6 * u });
	slantBar(c, pw / 2 - gw / 2, gy - bar * 0.17, gw, bar * 0.34, k, d.score >= GOAL ? WF.fire2 : WF.red, d.score >= GOAL ? WF.fire3 : WF.redHot);
	// bottom right, left of the speed: how far down the mountain, you and the rival (the page's buttons cover the top right)
	const mx = pw / 2 + gw / 2 + 14 * u, mw = Math.max(20 * u, pw - 12 * u - 46 * u - mx), my = gy;
	c.fillStyle = 'rgba(232,226,208,0.25)';
	c.fillRect(mx, my - 0.6 * u, mw, 1.2 * u);
	const rp = Math.min(1, TRACK[r.i].s / TRACK[TRACK.length - 1].s);
	c.fillStyle = '#8ad4d0';
	c.beginPath();
	c.arc(mx + mw * rp, my, 2.6 * u, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = WF.fire2;
	c.beginPath();
	c.arc(mx + mw * d.progress, my, 3.4 * u, 0, Math.PI * 2);
	c.fill();
	wfText(c, `${Math.round(d.speed * 0.36)} km/h`, pw - 12 * u, gy, 8 * u, d.nitroOn ? '#9ad0ff' : WF.hudText, { align: 'right', weight: 700, shadow: false });
	// the drift you're on, with the multiplier in a badge (and TANDEM)
	if (d.combo > 0) {
		const pulse = 1 + (d.drifting ? Math.sin(d.t * 14) * 0.04 : 0);
		const MC = [WF.hudText, WF.hudText, WF.fire3, WF.scoreMid, WF.fire2, WF.fire1][d.mult];
		c.save();
		c.translate(pw / 2, ph * 0.74);
		c.scale(pulse, pulse);
		const label = `+${Math.round(d.combo).toLocaleString('en-US')}`;
		wfText(c, label, -10 * u, 0, 22 * u, d.drifting ? 'fire' : WF.hudText, { weight: 700, glow: d.drifting });
		c.font = `700 ${22 * u}px ${WF_FONT}`;
		const w = c.measureText(label).width;
		const bx = -10 * u + w / 2 + 16 * u;
		wfPanel(c, bx - 13 * u, -13 * u, 26 * u, 26 * u, 13 * u);
		c.strokeStyle = MC;
		c.lineWidth = 1.2 * u;
		c.beginPath();
		c.arc(bx, 0, 10.5 * u, 0, Math.PI * 2);
		c.stroke();
		wfText(c, `×${d.mult}`, bx, 0.5 * u, 10 * u, MC, { weight: 700, shadow: false });
		if (d.tandem) wfText(c, 'TANDEM ×2', 0, 18 * u, 9 * u, '#8ad4d0', { weight: 700, spacing: 1 * u });
		c.restore();
	}
	// call-outs (CLIP!, WALL TAP, CHECKPOINT …), rising and fading
	d.calls.forEach((cl, i) => {
		const a = Math.min(1, (1.6 - cl.t) * 2.5);
		const col = cl.tone === 'fire' ? 'fire' : cl.tone === 'gold' ? WF.scoreMid : cl.tone === 'teal' ? '#8ad4d0' : WF.redHot;
		c.save();
		c.globalAlpha = Math.max(0, a);
		wfText(c, cl.text, pw / 2, ph * 0.3 - (d.calls.length - 1 - i) * 14 * u - Math.min(cl.t, 0.4) * 10 * u, 11 * u, col, { weight: 700, glow: cl.tone === 'fire', spacing: 0.8 * u });
		c.restore();
	});
	// the countdown + which car you got
	if (d.count > -0.6 && !d.finished) {
		const n = Math.ceil(d.count / 0.8);
		const txt = d.count > 0 ? String(Math.max(1, n)) : 'GO!';
		c.save();
		c.translate(pw / 2, ph * 0.4);
		const s = 1 + ((d.count > 0 ? d.count % 0.8 : d.count + 0.6) / 0.8) * 0.4;
		c.scale(s, s);
		wfText(c, txt, 0, 0, 30 * u, 'fire', { weight: 700, glow: true });
		c.restore();
		wfText(c, `YOUR RIDE: ${nick(d.car)}   ·   RIVAL: ${nick(d.rivalCar)}`, pw / 2, ph * 0.4 + 30 * u, 9 * u, WF.hudText, { weight: 600, spacing: 0.8 * u });
	}
	if (d.t < 8 && !d.finished) {
		const msg = '▲/W GAS · ◀ ▶ STEER · SPACE/USE HANDBRAKE · ▼ BRAKE · FIRE = NITRO · GAS IN A TURN = SLIDE';
		c.font = `600 ${7 * u}px ${WF_FONT}`;
		const tw = c.measureText(msg).width + 26 * u;
		wfPanel(c, pw / 2 - tw / 2, ph - bar - 24 * u, tw, 16 * u, 4 * u, { edge: false });
		wfText(c, msg, pw / 2, ph - bar - 16 * u, 7 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.4 * u });
	}
	if (d.finished) {
		c.save();
		c.translate(pw / 2, ph * 0.42);
		c.rotate(-0.03);
		const bw = 300 * u, bh = 40 * u;
		wfPanel(c, -bw / 2, -bh / 2, bw, bh, 5 * u);
		wfText(c, d.won ? 'SUPER SPEED + FIRE BULLETS!' : d.atFinish ? 'FINISH!' : 'TIME!', 0, 1 * u, 18 * u, d.won ? 'fire' : WF.hudText, { weight: 700, glow: d.won, spacing: 0.8 * u });
		c.restore();
	}
	c.textBaseline = 'alphabetic';
	c.textAlign = 'start';
}

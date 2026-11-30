/**
 * The drift run's look (2026-11-29; drift.ts): our own top-down track. A lot, a concrete wall, the asphalt loop with
 * kerbs and a dashed middle line, floodlights, tyre marks, smoke, the car seen from above and its headlights; on top
 * the time, the score, the drift you're on and its multiplier. Everything in canvas pixels (it fills the whole
 * canvas), the camera follows the car.
 * 2026-11-29: the camera comes from Drift (look-ahead, pulls back with speed, shake), tyre marks are drawn as
 * unbroken rubber strokes (a dark core + a softer edge, darker the harder it slid, older ones a little lighter),
 * smoke puffs linger and roll, sparks fly off the wall.
 * 2026-11-29 (the user: "allt som ser platt och sketet ritat i Paint ut"): a bigger, detailed car (glass with
 * reflections, wheels, a spoiler, flame decals, headlight cones, an underglow), a painted BURGI in the infield, tyre
 * stacks along both walls, cones, floodlight towers, a start gantry, textured asphalt.
 * 2026-11-30 war-film look (ritningar/art-style/STILGUIDE.md): a dusty lot at dusk on the edge of a ruined town
 * (rubble, sandbag walls, two burning oil drums with their smoke), worn concrete, muted kerbs and paint, every block lit
 * from the left (warm) with teal shadows, dusty smoke, square ember sparks, the film grade + grain, and the HUD in
 * letterbox bars (slanted meters, fire-gradient score). The still world (lot, track, props) is drawn once per canvas
 * size into an offscreen picture; only marks, the car, smoke, fire and sparks are drawn every frame.
 */
import { DRIFT_T, GOAL, HALF, TRACK, WALL, type Drift } from './drift.ts';
import type { RideDraw } from './garage.ts';
import { drawRideTop } from './rideArt.ts';
import { fireGlow, flame, litBox, memoGrad, sideGrad, smokeColumn, WF, WF_FONT } from './warfilm.ts';
import { dustPuff, gradeScreen, letterbox, slantBar, wfPanel, wfText } from './specialFilm.ts';

type Ctx = CanvasRenderingContext2D;

function loop(c: Ctx) {
	c.beginPath();
	TRACK.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
	c.closePath();
}

const hash = (n: number) => {
	const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return v - Math.floor(v);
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
/** a point off the centre line: `off` > 0 outwards (away from the middle of the oval) */
function along(i: number, off: number) {
	const n = TRACK.length;
	const a = TRACK[(i + n - 1) % n], b = TRACK[(i + 1) % n], p = TRACK[i % n];
	let nx = b.y - a.y, ny = -(b.x - a.x);
	const l = Math.hypot(nx, ny) || 1;
	nx /= l;
	ny /= l;
	if (nx * p.x + ny * p.y < 0) (nx = -nx), (ny = -ny);
	return { x: p.x + nx * off, y: p.y + ny * off, a: Math.atan2(b.y - a.y, b.x - a.x) };
}

/** the still world's box (world units) */
const WX = -960, WY = -640, WW = 1920, WH = 1280;
/** the two burning oil drums out on the lot (world units), placed off the track and away from the gantry */
const FIRES = [
	{ x: -300, y: -372 },
	{ x: 360, y: 372 }
];

/** the car from above, about 52 × 28: a warm underglow, headlight cones, gunmetal body, glass, wheels, spoiler, flames */
function car(c: Ctx, d: Drift) {
	c.save();
	c.translate(d.x, d.y);
	c.rotate(d.h);
	c.scale(1.3, 1.3);
	// the warm underglow + headlight cones (lit)
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.fillStyle = memoGrad(c, 'drift-glow', () => rg(c, 0, 0, 34, [[0, 'rgba(255,120,40,0.28)'], [1, 'rgba(255,120,40,0)']]));
	c.beginPath();
	c.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = memoGrad(c, 'drift-beam', () => {
		const hl = c.createLinearGradient(18, 0, 120, 0);
		hl.addColorStop(0, 'rgba(255,224,170,0.38)');
		hl.addColorStop(1, 'rgba(255,224,170,0)');
		return hl;
	});
	for (const side of [-1, 1]) {
		c.beginPath();
		c.moveTo(20, side * 6);
		c.lineTo(120, side * 6 - 26);
		c.lineTo(120, side * 6 + 26);
		c.closePath();
		c.fill();
	}
	c.fillStyle = memoGrad(c, 'drift-tail', () => rg(c, -20, 0, 18, [[0, 'rgba(255,40,20,0.3)'], [1, 'rgba(255,40,20,0)']]));
	c.fillRect(-38, -18, 30, 36);
	c.restore();
	// soft shadow, away from the sun
	c.fillStyle = 'rgba(10,12,10,0.45)';
	c.beginPath();
	c.roundRect(-17, -9, 42, 23, 7);
	c.fill();
	// wheels poking out at the corners (the front ones turn with the steering)
	c.fillStyle = '#141513';
	for (const [wx, wy, turn] of [[12, -11, 1], [12, 11, 1], [-11, -11, 0], [-11, 11, 0]]) {
		c.save();
		c.translate(wx, wy);
		if (turn) c.rotate(d.steer * 0.45);
		c.beginPath();
		c.roundRect(-4.5, -2.2, 9, 4.4, 1.5);
		c.fill();
		c.restore();
	}
	// body: gunmetal with a lit spine (light from above-left), a soft dark edge
	c.fillStyle = memoGrad(c, 'drift-body', () => lg(c, 0, -11, 0, 11, [[0, '#4e5356'], [0.42, '#6a7074'], [0.6, '#3a3f42'], [1, '#1c2124']]));
	c.strokeStyle = 'rgba(10,14,14,0.6)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(-19, -9);
	c.quadraticCurveTo(-19, -11, -15, -11);
	c.lineTo(10, -11);
	c.quadraticCurveTo(21, -10.5, 22, 0);
	c.quadraticCurveTo(21, 10.5, 10, 11);
	c.lineTo(-15, 11);
	c.quadraticCurveTo(-19, 11, -19, 9);
	c.closePath();
	c.fill();
	c.stroke();
	// flame decals on the bonnet (the Abscar spice)
	c.fillStyle = memoGrad(c, 'drift-flames', () => lg(c, 20, 0, 2, 0, [[0, WF.fire3], [0.5, WF.fire2], [1, WF.fire1]]));
	c.globalAlpha = 0.6;
	c.beginPath();
	c.moveTo(20, -5);
	c.quadraticCurveTo(12, -9, 4, -7);
	c.quadraticCurveTo(9, -5, 7, -3.5);
	c.quadraticCurveTo(3, -4, 0, -2.5);
	c.quadraticCurveTo(6, -1, 4, 0);
	c.quadraticCurveTo(6, 1, 0, 2.5);
	c.quadraticCurveTo(3, 4, 7, 3.5);
	c.quadraticCurveTo(9, 5, 4, 7);
	c.quadraticCurveTo(12, 9, 20, 5);
	c.closePath();
	c.fill();
	c.globalAlpha = 1;
	// windscreen, roof, rear glass (smoky teal glass)
	c.fillStyle = memoGrad(c, 'drift-glass', () => lg(c, 0, -8, 0, 8, [[0, '#6a8a94'], [0.5, '#22343c'], [1, '#3a525a']]));
	c.beginPath();
	c.moveTo(2, -7.5);
	c.lineTo(7, -6);
	c.lineTo(7, 6);
	c.lineTo(2, 7.5);
	c.closePath();
	c.fill();
	c.fillStyle = memoGrad(c, 'drift-roof', () => lg(c, 0, -7, 0, 7, [[0, '#42474a'], [0.45, '#5a6064'], [1, '#22272a']]));
	c.beginPath();
	c.roundRect(-9, -7.5, 11, 15, 2);
	c.fill();
	c.fillStyle = memoGrad(c, 'drift-rear', () => lg(c, 0, -7, 0, 7, [[0, '#5a7a84'], [0.5, '#1a2a30'], [1, '#34484e']]));
	c.beginPath();
	c.moveTo(-9, -7);
	c.lineTo(-13, -6);
	c.lineTo(-13, 6);
	c.lineTo(-9, 7);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,230,200,0.35)';
	c.beginPath();
	c.moveTo(3, -6);
	c.lineTo(5, -5.4);
	c.lineTo(3.4, 1);
	c.lineTo(2.4, 1);
	c.closePath();
	c.fill();
	// mirrors
	c.fillStyle = '#26292b';
	c.fillRect(3, -12.5, 3, 2);
	c.fillRect(3, 10.5, 3, 2);
	// spoiler with a thin hot edge
	c.fillStyle = '#1a1c1d';
	c.fillRect(-21, -10, 3, 20);
	c.fillStyle = 'rgba(255,196,60,0.8)';
	c.fillRect(-20.6, -9, 0.8, 18);
	// lights
	c.fillStyle = '#ffe2a8';
	c.beginPath();
	c.roundRect(19.5, -8.5, 2.2, 4, 1);
	c.roundRect(19.5, 4.5, 2.2, 4, 1);
	c.fill();
	c.fillStyle = '#d42a1a';
	c.fillRect(-19.5, -9, 1.6, 4);
	c.fillRect(-19.5, 5, 1.6, 4);
	c.restore();
}

/** the dusty lot around and inside the oval: dirt, gravel, old tyre tracks, rubble, a faded painted BURGI */
function grounds(c: Ctx) {
	c.fillStyle = lg(c, WX, WY, WX + WW, WY + WH, [[0, '#4e4838'], [0.5, '#403b2e'], [1, '#2e2c24']]);
	c.fillRect(WX, WY, WW, WH);
	// old tyre tracks across the lot (long faint arcs)
	c.lineWidth = 7;
	for (let i = 0; i < 9; i++) {
		c.strokeStyle = `rgba(20,18,14,${0.08 + hash(i) * 0.08})`;
		c.beginPath();
		c.ellipse((hash(i + 3) - 0.5) * 900, (hash(i + 5) - 0.5) * 500, 200 + hash(i + 7) * 300, 80 + hash(i + 9) * 200, hash(i + 11) * 3, 0, Math.PI * 1.2);
		c.stroke();
	}
	// gravel: light and dark specks
	for (let i = 0; i < 1800; i++) {
		c.fillStyle = hash(i * 3.1) < 0.5 ? 'rgba(220,200,160,0.07)' : 'rgba(10,10,8,0.12)';
		c.fillRect(WX + hash(i * 1.7) * WW, WY + hash(i * 2.9) * WH, 1.5 + hash(i) * 2, 1.5 + hash(i) * 2);
	}
	// rubble heaps: broken concrete lit from the left
	for (let i = 0; i < 50; i++) {
		const x = WX + 20 + hash(i * 5.3) * (WW - 40), y = WY + 20 + hash(i * 7.7) * (WH - 40);
		// keep off the track band
		const ex = x / 430, ey = y / 240, rr = Math.hypot(ex, ey);
		if (rr > 0.55 && rr < 1.55) continue;
		for (let k = 0; k < 5; k++) {
			const s = 4 + hash(i * 13 + k) * 8, bx = x + (hash(i + k * 3) - 0.5) * 22, by = y + (hash(i * 2 + k) - 0.5) * 16;
			c.fillStyle = 'rgba(10,12,10,0.35)';
			c.fillRect(bx + 2, by + 3, s, s * 0.7);
			c.fillStyle = sideGrad(c, bx, bx + s, hash(i + k) < 0.5 ? WF.concrete : '#6a6250');
			c.fillRect(bx, by, s, s * 0.7);
		}
	}
	c.save();
	c.globalAlpha = 0.12;
	c.font = `700 120px ${WF_FONT}`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = '#d8c8a0';
	c.fillText('BURGI', 0, 0);
	c.restore();
}

/** tyre stacks along both walls, cones by the inside edge, sandbag walls, the start gantry */
function decor(c: Ctx) {
	const n = TRACK.length;
	for (let i = 0; i < n; i += 5) {
		for (const off of [WALL + 14, -(WALL + 12)]) {
			if (off < 0 && i % 10) continue;
			const p = along(i, off);
			c.fillStyle = 'rgba(10,12,10,0.45)';
			c.beginPath();
			c.arc(p.x + 3, p.y + 3, 9, 0, Math.PI * 2);
			c.fill();
			// one gradient made at the origin, moved to each stack (no new gradient per tyre per frame)
			c.save();
			c.translate(p.x, p.y);
			c.fillStyle = memoGrad(c, 'drift-tyre', () => rg(c, -3, -3, 11, [[0, '#3a3b36'], [1, '#141513']]));
			c.beginPath();
			c.arc(0, 0, 8.5, 0, Math.PI * 2);
			c.fill();
			c.restore();
			c.strokeStyle = (i / 5) % 2 ? '#a8a08c' : '#8a3a2a';
			c.lineWidth = 2;
			c.beginPath();
			c.arc(p.x, p.y, 6, 0, Math.PI * 2);
			c.stroke();
			c.fillStyle = '#1a1b18';
			c.beginPath();
			c.arc(p.x, p.y, 3, 0, Math.PI * 2);
			c.fill();
		}
	}
	for (let i = 3; i < n; i += 20) {
		const p = along(i, -(HALF + 16));
		c.fillStyle = 'rgba(10,12,10,0.4)';
		c.beginPath();
		c.arc(p.x + 2, p.y + 2, 5, 0, Math.PI * 2);
		c.fill();
		c.save();
		c.translate(p.x, p.y);
		c.fillStyle = memoGrad(c, 'drift-cone', () => rg(c, -2, -2, 6, [[0, '#e08a4a'], [1, '#8a3e1a']]));
		c.beginPath();
		c.arc(0, 0, 5, 0, Math.PI * 2);
		c.fill();
		c.restore();
		c.fillStyle = '#d8d2c4';
		c.beginPath();
		c.arc(p.x, p.y, 3, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#b8642a';
		c.beginPath();
		c.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
		c.fill();
	}
	// the start gantry follows below
	gantry(c);
}

/** sandbag walls round the two burning drums */
function sandbags(c: Ctx) {
	for (const f of FIRES)
		for (let k = -3; k <= 3; k++) {
			const a = Math.PI * (f.y < 0 ? 1.5 : 0.5) + k * 0.32 + Math.PI;
			const x = f.x + Math.cos(a) * 30, y = f.y + Math.sin(a) * 30;
			c.save();
			c.translate(x, y);
			c.rotate(a + Math.PI / 2);
			c.fillStyle = 'rgba(10,12,10,0.4)';
			c.beginPath();
			c.roundRect(-6, -3, 14, 9, 3.5);
			c.fill();
			c.restore();
			c.fillStyle = sideGrad(c, x - 7, x + 7, WF.sand);
			c.beginPath();
			c.roundRect(x - 7, y - 4, 14, 8, 3.5);
			c.fill();
		}
}

/** the start gantry: two steel posts and a dark banner with a hot edge */
function gantry(c: Ctx) {
	const a = along(0, -(WALL - 4)), b = along(0, WALL - 4);
	c.strokeStyle = 'rgba(10,12,10,0.45)';
	c.lineWidth = 12;
	c.beginPath();
	c.moveTo(a.x + 5, a.y + 6);
	c.lineTo(b.x + 5, b.y + 6);
	c.stroke();
	c.strokeStyle = lg(c, a.x, a.y, b.x, b.y, [[0, '#4a4c40'], [0.5, '#34362c'], [1, '#22241e']]);
	c.lineWidth = 10;
	c.beginPath();
	c.moveTo(a.x, a.y);
	c.lineTo(b.x, b.y);
	c.stroke();
	for (const p of [a, b]) litBox(c, p.x - 7, p.y - 7, 14, 14, 3, WF.steel);
	c.save();
	c.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
	c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
	c.fillStyle = 'rgba(255,196,60,0.75)';
	c.fillRect(-(Math.hypot(b.x - a.x, b.y - a.y) / 2), -5, Math.hypot(b.x - a.x, b.y - a.y), 0.8);
	c.font = `600 8px ${WF_FONT}`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = WF.hudText;
	c.fillText('MADNESS DRIFT · START', 0, 0.5);
	c.restore();
}

/** floodlight towers outside the oval: a base, the lamp head */
const TOWERS = [
	[-560, -330],
	[560, -330],
	[-560, 330],
	[560, 330],
	[0, -360],
	[0, 360]
];
function towers(c: Ctx) {
	for (const [x, y] of TOWERS) {
		c.fillStyle = 'rgba(10,12,10,0.45)';
		c.fillRect(x - 5, y - 4, 17, 17);
		litBox(c, x - 8, y - 8, 16, 16, 2, WF.steel);
		c.save();
		c.translate(x, y);
		c.fillStyle = memoGrad(c, 'drift-tower-glow', () => rg(c, 0, 0, 16, [[0, 'rgba(255,214,150,0.5)'], [1, 'rgba(255,180,90,0)']]));
		c.fillRect(-16, -16, 32, 32);
		c.fillStyle = memoGrad(c, 'drift-tower-lamp', () => lg(c, -12, 0, 12, 0, [[0, '#fff0cc'], [1, '#e8b878']]));
		c.beginPath();
		c.roundRect(-12, -4, 24, 8, 2);
		c.fill();
		c.restore();
	}
}

/** the track: the wall (concrete, lit on its top), the gravel run-off, the kerbs, the asphalt and its paint */
function track(c: Ctx) {
	c.lineJoin = 'round';
	loop(c);
	c.strokeStyle = 'rgba(10,12,10,0.4)';
	c.lineWidth = WALL * 2 + 14;
	c.stroke();
	loop(c);
	c.strokeStyle = '#6e6c60';
	c.lineWidth = WALL * 2 + 8;
	c.stroke();
	loop(c);
	c.strokeStyle = 'rgba(255,215,160,0.18)';
	c.lineWidth = WALL * 2 + 5;
	c.stroke();
	loop(c);
	c.strokeStyle = '#38362c';
	c.lineWidth = WALL * 2;
	c.stroke();
	// gravel in the run-off
	c.save();
	loop(c);
	c.strokeStyle = 'rgba(200,180,140,0.07)';
	c.lineWidth = WALL * 2 - 6;
	c.setLineDash([2, 7]);
	c.stroke();
	c.setLineDash([]);
	c.restore();
	loop(c);
	c.strokeStyle = '#b4ab96';
	c.lineWidth = HALF * 2 + 8;
	c.stroke();
	loop(c);
	c.strokeStyle = '#8a3a2a';
	c.setLineDash([14, 14]);
	c.stroke();
	c.setLineDash([]);
	loop(c);
	c.strokeStyle = '#34352f';
	c.lineWidth = HALF * 2;
	c.stroke();
	// asphalt grain and patches
	c.save();
	loop(c);
	c.lineWidth = HALF * 2 - 4;
	c.strokeStyle = 'rgba(220,200,170,0.035)';
	c.setLineDash([2, 5]);
	c.stroke();
	loop(c);
	c.lineWidth = HALF * 1.2;
	c.strokeStyle = 'rgba(10,10,8,0.12)';
	c.setLineDash([40, 90, 18, 140]);
	c.stroke();
	c.setLineDash([]);
	c.restore();
	loop(c);
	c.strokeStyle = 'rgba(210,180,90,0.42)';
	c.lineWidth = 2;
	c.setLineDash([16, 18]);
	c.stroke();
	c.setLineDash([]);
	// start / finish line
	const a = TRACK[0], b = TRACK[1];
	const ang = Math.atan2(b.y - a.y, b.x - a.x);
	c.save();
	c.translate(a.x, a.y);
	c.rotate(ang);
	for (let i = -HALF; i < HALF; i += 8)
		for (let j = 0; j < 2; j++) {
			c.fillStyle = (i / 8 + j) % 2 ? '#d0c8b2' : '#1e1f1b';
			c.fillRect(j * 6 - 6, i, 6, 8);
		}
	c.restore();
}

/** the lot (ground, rubble, the drums, their sandbags): a soft texture, drawn into one picture at a modest scale */
function world(c: Ctx) {
	grounds(c);
	sandbags(c);
	// the floodlights' pools on the lot (soft: fine in the low-res picture)
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const [lx, ly] of TOWERS) {
		c.fillStyle = rg(c, lx * 0.75, ly * 0.75, 320, [[0, 'rgba(255,214,150,0.12)'], [1, 'rgba(255,214,150,0)']]);
		c.fillRect(lx * 0.75 - 320, ly * 0.75 - 320, 640, 640);
	}
	c.restore();
	// the burning drums themselves (the flames are drawn live)
	for (const f of FIRES) {
		c.fillStyle = 'rgba(10,12,10,0.45)';
		c.beginPath();
		c.arc(f.x + 3, f.y + 4, 11, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = rg(c, f.x - 4, f.y - 4, 13, [[0, '#8a4a2a'], [1, '#3a1e12']]);
		c.beginPath();
		c.arc(f.x, f.y, 10, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#1a0e08';
		c.beginPath();
		c.arc(f.x, f.y, 7, 0, Math.PI * 2);
		c.fill();
	}
}

function tyreMarks(c: Ctx, d: Drift) {
	const n = d.marks.length;
	if (n < 2) return;
	c.lineCap = 'round';
	c.lineJoin = 'round';
	for (const pass of [0, 1]) {
		c.lineWidth = pass ? 2.6 : 5.2;
		for (const side of [-1, 1]) {
			let prev: (typeof d.marks)[number] | null = null;
			let run = 0, sum = 0, startI = 0;
			c.beginPath();
			const flush = (i: number) => {
				if (run > 0) {
					const age = i / n;
					const a = (sum / run) * (0.55 + 0.45 * age);
					c.strokeStyle = pass ? `rgba(6,6,8,${0.62 * a})` : `rgba(10,10,12,${0.22 * a})`;
					c.stroke();
				}
				c.beginPath();
				run = 0;
				sum = 0;
				startI = i;
			};
			for (let i = 0; i < n; i++) {
				const m = d.marks[i];
				if (m.side !== side) continue;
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

/** the track's box (world units): the walls, tyre stacks, towers and gantry all sit inside it */
const TX = -590, TY = -380, TW = 1180, TH = 760;
let trackCv: HTMLCanvasElement | null = null;
let trackScale = 0;
/** the track + props in one transparent picture (stroking the wide 160-point loops every frame was the costly part) */
function trackPic(scale: number): HTMLCanvasElement | null {
	if (trackCv && trackScale === scale) return trackCv;
	if (typeof document === "undefined") return null;
	const cv = trackCv ?? document.createElement("canvas");
	cv.width = Math.ceil(TW * scale);
	cv.height = Math.ceil(TH * scale);
	const b = cv.getContext("2d");
	if (!b) return null;
	b.setTransform(1, 0, 0, 1, 0, 0);
	b.clearRect(0, 0, cv.width, cv.height);
	b.setTransform(scale, 0, 0, scale, -TX * scale, -TY * scale);
	towers(b);
	track(b);
	decor(b);
	trackCv = cv;
	trackScale = scale;
	return cv;
}

/** the still world in one picture, one size at a time (a big canvas: never keep old sizes around) */
let worldCv: HTMLCanvasElement | null = null;
let worldScale = 0;
function worldPic(scale: number): HTMLCanvasElement | null {
	if (worldCv && worldScale === scale) return worldCv;
	if (typeof document === "undefined") return null;
	const cv = worldCv ?? document.createElement("canvas");
	cv.width = Math.ceil(WW * scale);
	cv.height = Math.ceil(WH * scale);
	const b = cv.getContext("2d");
	if (!b) return null;
	b.setTransform(scale, 0, 0, scale, -WX * scale, -WY * scale);
	world(b);
	worldCv = cv;
	worldScale = scale;
	return cv;
}

export function drawDrift(c: Ctx, d: Drift, pw: number, ph: number, shake = true, ride: RideDraw | null = null) {
	const u = ph / 270;
	// at least 560 × 315 world units in view, pulled back as it speeds up
	const zFit = Math.min(pw / 560, ph / 315);
	const z = zFit * d.zoom;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#2e2c24';
	c.fillRect(0, 0, pw, ph);
	// the camera (Drift steps it), plus a shake when it hits the wall
	const sh = shake ? d.shake * d.shake * 7 : 0;
	const camX = d.camX + Math.sin(d.t * 71) * sh, camY = d.camY + Math.cos(d.t * 63) * sh;
	c.setTransform(z, 0, 0, z, pw / 2 - camX * z, ph / 2 - camY * z);
	// the still world: one picture per canvas size (sharp enough at the closest zoom, capped for memory)
	const bs = Math.min(0.8, Math.max(0.4, zFit * 0.5));
	const pic = worldPic(bs);
	if (pic) c.drawImage(pic, WX, WY, WW, WH);
	else world(c);
	// the track, its props and the towers: sharp, in their own picture at the closest zoom
	const tp = trackPic(Math.min(2.6, Math.max(0.5, zFit)));
	if (tp) c.drawImage(tp, TX, TY, TW, TH);
	else {
		towers(c);
		track(c);
		decor(c);
	}
	// warm light from the left over the whole lot, teal shade on the right
	c.fillStyle = memoGrad(c, "drift-sun", () => lg(c, WX, 0, WX + WW, 0, [[0, "rgba(255,190,120,0.12)"], [0.5, "rgba(255,190,120,0)"], [1, "rgba(29,58,66,0.22)"]]));
	c.fillRect(WX, WY, WW, WH);
	tyreMarks(c, d);
	if (ride) drawRideTop(c, ride, d);
	else car(c, d);
	// dusty smoke rolling off the back wheels, over the car
	for (const p of d.puffs) {
		const k = p.life / p.max;
		dustPuff(c, p.x, p.y, p.r, 0.3 * k * (2 - k));
	}
	// the two burning drums: fire, its glow on the lot, smoke drifting off to the right
	for (const [i, f] of FIRES.entries()) {
		fireGlow(c, f.x, f.y, 120, 0.3 + 0.05 * Math.sin(d.t * 11 + i));
		flame(c, f.x, f.y + 4, 18, 22, d.t, i * 3 + 1);
		smokeColumn(c, f.x + 6, f.y - 14, 160, d.t, i + 2, shake, 6);
	}
	// sparks off the wall: small square embers
	if (d.sparks.length)
		for (const p of d.sparks) {
			c.fillStyle = p.life > 0.2 ? WF.sparkNew : WF.sparkOld;
			c.fillRect(p.x - 1, p.y - 1, 2.2, 2.2);
			c.fillStyle = 'rgba(255,150,40,0.35)';
			c.fillRect(p.x - p.vx * 0.02 - 0.8, p.y - p.vy * 0.02 - 0.8, 1.6, 1.6);
		}

	// ---------- the film look, then the HUD on the screen ----------
	gradeScreen(c, pw, ph, shake);
	const bar = Math.round(ph * 0.08);
	letterbox(c, pw, ph, bar);
	const left = Math.max(0, DRIFT_T - d.t);
	const mid = bar / 2;
	// top left: DRIFT · the seconds · the time as a slanted meter
	wfText(c, 'DRIFT', 12 * u, mid, 8 * u, WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 1 * u });
	wfText(c, `${Math.ceil(left)}s`, 44 * u, mid, 10 * u, left < 5 ? WF.redHot : WF.hudText, { align: 'left', weight: 700, shadow: false });
	slantBar(c, 64 * u, mid - bar * 0.18, 50 * u, bar * 0.36, left / DRIFT_T);
	// top middle: the score in the fire colours
	wfText(c, d.score.toLocaleString('en-US'), pw / 2, mid + 0.5 * u, 14 * u, 'fire', { weight: 700, glow: true, shadow: false });
	// bottom: the goal meter
	const gw = 130 * u, gy = ph - bar / 2;
	const k = Math.min(1, d.score / GOAL);
	wfText(c, d.score >= GOAL ? 'GOAL! SUPER SPEED WAITING' : `GOAL ${GOAL.toLocaleString('en-US')}`, pw / 2 - gw / 2 - 8 * u, gy, 7 * u, d.score >= GOAL ? WF.scoreMid : WF.hudText, { align: 'right', weight: 600, shadow: false, spacing: 0.6 * u });
	slantBar(c, pw / 2 - gw / 2, gy - bar * 0.17, gw, bar * 0.34, k, d.score >= GOAL ? WF.fire2 : WF.red, d.score >= GOAL ? WF.fire3 : WF.redHot);
	// the drift you're on, with the multiplier in a badge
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
		c.restore();
	}
	if (d.t < 3.5 && !d.finished) {
		const msg = '◀ ▶ STEER · JUMP = HANDBRAKE · SLIDE FOR POINTS';
		c.font = `600 ${8 * u}px ${WF_FONT}`;
		const tw = c.measureText(msg).width + 26 * u;
		wfPanel(c, pw / 2 - tw / 2, ph - bar - 26 * u, tw, 18 * u, 4 * u, { edge: false });
		wfText(c, msg, pw / 2, ph - bar - 17 * u, 8 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.5 * u });
	}
	if (d.finished) {
		c.save();
		c.translate(pw / 2, ph * 0.42);
		c.rotate(-0.03);
		const bw = 300 * u, bh = 40 * u;
		wfPanel(c, -bw / 2, -bh / 2, bw, bh, 5 * u);
		wfText(c, d.won ? 'SUPER SPEED + FIRE BULLETS!' : 'TIME!', 0, 1 * u, 18 * u, d.won ? 'fire' : WF.hudText, { weight: 700, glow: d.won, spacing: 0.8 * u });
		c.restore();
	}
	c.textBaseline = 'alphabetic';
	c.textAlign = 'start';
}

/**
 * The drift run's look (2026-11-29; drift.ts): our own top-down night track. A dark lot, a concrete wall, the
 * asphalt loop with red/white kerbs and a dashed middle line, floodlights, tyre marks, smoke, the black car with
 * flames (seen from above) and its headlights; on top the time, the score, the drift you're on and its multiplier.
 * Everything in canvas pixels (it fills the whole canvas), the camera follows the car.
 * 2026-11-29: the camera comes from Drift (look-ahead, pulls back with speed, shake), tyre marks are drawn as
 * unbroken rubber strokes (a dark core + a softer edge, darker the harder it slid, older ones a little lighter),
 * smoke puffs linger and roll, sparks fly off the wall.
 * 2026-11-29 (the user: "allt som ser platt och sketet ritat i Paint ut"): a bigger, detailed car (glass with
 * reflections, wheels, a spoiler, flame decals, headlight cones, a pink underglow), grass with mowing stripes, a
 * painted BURGI in the infield, tyre stacks along both walls, cones, floodlight towers, a start gantry, textured
 * asphalt, and the HUD in pills like the other specials.
 */
import { DRIFT_T, GOAL, HALF, TRACK, WALL, type Drift } from './drift.ts';
import type { RideDraw } from './garage.ts';
import { drawRideTop } from './rideArt.ts';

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

/** the car from above, about 52 × 28: underglow, headlight cones, body, glass, wheels, spoiler, flames */
function car(c: Ctx, d: Drift) {
	c.save();
	c.translate(d.x, d.y);
	c.rotate(d.h);
	c.scale(1.3, 1.3);
	// the pink underglow + headlight cones (lit)
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.fillStyle = rg(c, 0, 0, 34, [[0, 'rgba(255,60,200,0.45)'], [1, 'rgba(255,60,200,0)']]);
	c.beginPath();
	c.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2);
	c.fill();
	const hl = c.createLinearGradient(18, 0, 120, 0);
	hl.addColorStop(0, 'rgba(255,245,200,0.4)');
	hl.addColorStop(1, 'rgba(255,245,200,0)');
	c.fillStyle = hl;
	for (const side of [-1, 1]) {
		c.beginPath();
		c.moveTo(20, side * 6);
		c.lineTo(120, side * 6 - 26);
		c.lineTo(120, side * 6 + 26);
		c.closePath();
		c.fill();
	}
	c.fillStyle = rg(c, -20, 0, 18, [[0, 'rgba(255,30,30,0.35)'], [1, 'rgba(255,30,30,0)']]);
	c.fillRect(-38, -18, 30, 36);
	c.restore();
	// shadow
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.roundRect(-18, -10, 42, 23, 6);
	c.fill();
	// wheels poking out at the corners (the front ones turn with the steering)
	c.fillStyle = '#0a0a0c';
	for (const [wx, wy, turn] of [[12, -11, 1], [12, 11, 1], [-11, -11, 0], [-11, 11, 0]]) {
		c.save();
		c.translate(wx, wy);
		if (turn) c.rotate(d.steer * 0.45);
		c.beginPath();
		c.roundRect(-4.5, -2.2, 9, 4.4, 1.5);
		c.fill();
		c.restore();
	}
	// body: dark with a lighter spine
	c.fillStyle = lg(c, 0, -11, 0, 11, [[0, '#0c0c10'], [0.5, '#3a3a46'], [1, '#0c0c10']]);
	c.strokeStyle = '#000';
	c.lineWidth = 0.9;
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
	// flame decals on the bonnet
	c.fillStyle = lg(c, 20, 0, 2, 0, [[0, '#ffe066'], [0.5, '#ff7a1a'], [1, '#d81a1a']]);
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
	// windscreen, roof, rear glass
	c.fillStyle = lg(c, 0, -8, 0, 8, [[0, '#7ab0e0'], [0.5, '#2a4a7a'], [1, '#7ab0e0']]);
	c.beginPath();
	c.moveTo(2, -7.5);
	c.lineTo(7, -6);
	c.lineTo(7, 6);
	c.lineTo(2, 7.5);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 0, -7, 0, 7, [[0, '#18181e'], [0.5, '#34343e'], [1, '#18181e']]);
	c.beginPath();
	c.roundRect(-9, -7.5, 11, 15, 2);
	c.fill();
	c.fillStyle = lg(c, 0, -7, 0, 7, [[0, '#5a8ab8'], [0.5, '#1a3050'], [1, '#5a8ab8']]);
	c.beginPath();
	c.moveTo(-9, -7);
	c.lineTo(-13, -6);
	c.lineTo(-13, 6);
	c.lineTo(-9, 7);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.45)';
	c.beginPath();
	c.moveTo(3, -6);
	c.lineTo(5, -5.4);
	c.lineTo(3.4, 1);
	c.lineTo(2.4, 1);
	c.closePath();
	c.fill();
	// mirrors
	c.fillStyle = '#1a1a20';
	c.fillRect(3, -12.5, 3, 2);
	c.fillRect(3, 10.5, 3, 2);
	// spoiler
	c.fillStyle = '#0a0a0c';
	c.fillRect(-21, -10, 3, 20);
	c.fillStyle = '#ff2aa8';
	c.fillRect(-20.6, -9, 1, 18);
	// lights
	c.fillStyle = '#fff6c8';
	c.beginPath();
	c.roundRect(19.5, -8.5, 2.2, 4, 1);
	c.roundRect(19.5, 4.5, 2.2, 4, 1);
	c.fill();
	c.fillStyle = '#ff2a2a';
	c.fillRect(-19.5, -9, 1.6, 4);
	c.fillRect(-19.5, 5, 1.6, 4);
	c.restore();
}

/** the grass around and inside the oval (mowing stripes), the painted infield logo */
function grounds(c: Ctx) {
	c.fillStyle = '#0f1a12';
	c.fillRect(-900, -600, 1800, 1200);
	for (let x = -900; x < 900; x += 60) {
		c.fillStyle = (x / 60) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
		c.fillRect(x, -600, 60, 1200);
	}
	c.fillStyle = 'rgba(255,255,255,0.045)';
	for (let i = 0; i < 400; i++) c.fillRect(((i * 137.7) % 1700) - 850, ((i * 91.3) % 1100) - 550, 2, 2);
	c.save();
	c.globalAlpha = 0.16;
	c.font = '900 120px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = '#ff4fd8';
	c.fillText('BURGI', 0, 0);
	c.restore();
}

/** tyre stacks along both walls, cones by the inside edge, the start gantry */
function decor(c: Ctx) {
	const n = TRACK.length;
	for (let i = 0; i < n; i += 5) {
		for (const off of [WALL + 14, -(WALL + 12)]) {
			if (off < 0 && i % 10) continue;
			const p = along(i, off);
			c.fillStyle = 'rgba(0,0,0,0.5)';
			c.beginPath();
			c.arc(p.x + 2, p.y + 3, 9, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#121214';
			c.beginPath();
			c.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = (i / 5) % 2 ? '#d8d8d8' : '#d02a2a';
			c.lineWidth = 2;
			c.beginPath();
			c.arc(p.x, p.y, 6, 0, Math.PI * 2);
			c.stroke();
			c.fillStyle = '#2a2a2e';
			c.beginPath();
			c.arc(p.x, p.y, 3, 0, Math.PI * 2);
			c.fill();
		}
	}
	for (let i = 3; i < n; i += 20) {
		const p = along(i, -(HALF + 16));
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.arc(p.x + 1.5, p.y + 2, 5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#ff7a1a';
		c.beginPath();
		c.arc(p.x, p.y, 5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#fff';
		c.beginPath();
		c.arc(p.x, p.y, 3, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#ff7a1a';
		c.beginPath();
		c.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
		c.fill();
	}
	// the start gantry: two posts and a banner across
	const a = along(0, -(WALL - 4)), b = along(0, WALL - 4);
	c.strokeStyle = 'rgba(0,0,0,0.5)';
	c.lineWidth = 12;
	c.beginPath();
	c.moveTo(a.x + 4, a.y + 6);
	c.lineTo(b.x + 4, b.y + 6);
	c.stroke();
	c.strokeStyle = lg(c, a.x, a.y, b.x, b.y, [[0, '#ff2aa8'], [0.5, '#ff7ad8'], [1, '#ff2aa8']]);
	c.lineWidth = 10;
	c.beginPath();
	c.moveTo(a.x, a.y);
	c.lineTo(b.x, b.y);
	c.stroke();
	for (const p of [a, b]) {
		c.fillStyle = '#2a2a30';
		c.beginPath();
		c.arc(p.x, p.y, 7, 0, Math.PI * 2);
		c.fill();
	}
	c.save();
	c.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
	c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
	c.font = '900 8px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillStyle = '#fff';
	c.fillText('MADNESS DRIFT · START', 0, 0.5);
	c.restore();
}

/** floodlight towers outside the oval: a base, the lamp head, a pool of light */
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
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillRect(x - 6, y - 4, 16, 16);
		c.fillStyle = '#3a3a42';
		c.fillRect(x - 8, y - 8, 16, 16);
		c.fillStyle = '#fff6d0';
		c.beginPath();
		c.roundRect(x - 12, y - 4, 24, 8, 2);
		c.fill();
	}
}

/** the rubber: each back wheel's marks as strokes, in short runs so the darkness can follow how hard it slid */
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

export function drawDrift(c: Ctx, d: Drift, pw: number, ph: number, shake = true, ride: RideDraw | null = null) {
	const u = ph / 270;
	// at least 560 × 315 world units in view, pulled back as it speeds up
	const z = Math.min(pw / 560, ph / 315) * d.zoom;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#0d140f';
	c.fillRect(0, 0, pw, ph);
	// the camera (Drift steps it), plus a shake when it hits the wall
	const sh = shake ? d.shake * d.shake * 7 : 0;
	const camX = d.camX + Math.sin(d.t * 71) * sh, camY = d.camY + Math.cos(d.t * 63) * sh;
	c.setTransform(z, 0, 0, z, pw / 2 - camX * z, ph / 2 - camY * z);
	grounds(c);
	towers(c);
	c.lineJoin = 'round';
	// the wall (concrete), the run-off, the kerbs, the asphalt
	loop(c);
	c.strokeStyle = '#5a5a62';
	c.lineWidth = WALL * 2 + 8;
	c.stroke();
	loop(c);
	c.strokeStyle = '#1f2a1f';
	c.lineWidth = WALL * 2;
	c.stroke();
	loop(c);
	c.strokeStyle = '#d8d8d8';
	c.lineWidth = HALF * 2 + 8;
	c.stroke();
	loop(c);
	c.strokeStyle = '#d02a2a';
	c.setLineDash([14, 14]);
	c.stroke();
	c.setLineDash([]);
	loop(c);
	c.strokeStyle = '#26262c';
	c.lineWidth = HALF * 2;
	c.stroke();
	// asphalt grain
	c.save();
	loop(c);
	c.lineWidth = HALF * 2 - 4;
	c.strokeStyle = 'rgba(255,255,255,0.025)';
	c.setLineDash([2, 5]);
	c.stroke();
	c.setLineDash([]);
	c.restore();
	loop(c);
	c.strokeStyle = 'rgba(255,220,80,0.5)';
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
	for (let i = -HALF; i < HALF; i += 8) for (let j = 0; j < 2; j++) {
		c.fillStyle = (i / 8 + j) % 2 ? '#fff' : '#111';
		c.fillRect(j * 6 - 6, i, 6, 8);
	}
	c.restore();
	decor(c);
	tyreMarks(c, d);
	if (ride) drawRideTop(c, ride, d);
	else car(c, d);
	// smoke rolling off the back wheels, over the car
	for (const p of d.puffs) {
		const k = p.life / p.max;
		// soft at the edge, so it reads as smoke, not a disc
		const al = 0.26 * k * (2 - k);
		const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
		gr.addColorStop(0, `rgba(225,225,235,${al})`);
		gr.addColorStop(0.55, `rgba(215,215,225,${al * 0.6})`);
		gr.addColorStop(1, 'rgba(210,210,220,0)');
		c.fillStyle = gr;
		c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
	}
	// sparks off the wall
	if (d.sparks.length) {
		c.lineCap = 'round';
		c.lineWidth = 1.6;
		for (const p of d.sparks) {
			c.strokeStyle = p.life > 0.2 ? '#fff4b0' : '#ff9a3a';
			c.beginPath();
			c.moveTo(p.x, p.y);
			c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
			c.stroke();
		}
	}
	// floodlight pools
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const [lx, ly] of TOWERS) {
		const g = c.createRadialGradient(lx * 0.75, ly * 0.75, 0, lx * 0.75, ly * 0.75, 320);
		g.addColorStop(0, 'rgba(255,230,170,0.12)');
		g.addColorStop(1, 'rgba(255,230,170,0)');
		c.fillStyle = g;
		c.fillRect(lx * 0.75 - 320, ly * 0.75 - 320, 640, 640);
	}
	c.restore();

	// ---------- on the screen ----------
	c.setTransform(1, 0, 0, 1, 0, 0);
	const txt = (s: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'center') => {
		c.font = `900 ${size * u}px Bahnschrift, Arial Black, sans-serif`;
		c.textAlign = align;
		c.textBaseline = 'middle';
		c.lineWidth = 4 * u;
		c.strokeStyle = 'rgba(0,0,0,0.85)';
		c.strokeText(s, x, y);
		c.fillStyle = fill;
		c.fillText(s, x, y);
	};
	const left = Math.max(0, DRIFT_T - d.t);
	const pill = (x: number, y: number, w: number, h: number, edge: string) => {
		c.fillStyle = 'rgba(8,8,12,0.8)';
		c.strokeStyle = edge;
		c.lineWidth = 1 * u;
		c.beginPath();
		c.roundRect(x, y, w, h, h / 2);
		c.fill();
		c.stroke();
	};
	pill(8 * u, 7 * u, 74 * u, 34 * u, 'rgba(255,79,216,0.6)');
	txt('DRIFT', 16 * u, 17 * u, 11, '#ff4fd8', 'left');
	txt(`${Math.ceil(left)}s`, 16 * u, 32 * u, 12, left < 5 ? '#ff4a30' : '#fff', 'left');
	// the time left as a ring
	c.strokeStyle = 'rgba(255,255,255,0.15)';
	c.lineWidth = 3 * u;
	c.beginPath();
	c.arc(66 * u, 24 * u, 9 * u, 0, Math.PI * 2);
	c.stroke();
	c.strokeStyle = left < 5 ? '#ff4a30' : '#ff4fd8';
	c.beginPath();
	c.arc(66 * u, 24 * u, 9 * u, -Math.PI / 2, -Math.PI / 2 + (left / DRIFT_T) * Math.PI * 2);
	c.stroke();
	// the score + the goal bar
	const gw = 130 * u;
	pill(pw / 2 - gw / 2 - 8 * u, 6 * u, gw + 16 * u, 38 * u, d.score >= GOAL ? 'rgba(157,255,46,0.7)' : 'rgba(255,214,58,0.45)');
	txt(d.score.toLocaleString('en-US'), pw / 2, 17 * u, 13, '#ffd23a');
	c.fillStyle = 'rgba(255,255,255,0.1)';
	c.beginPath();
	c.roundRect(pw / 2 - gw / 2, 26 * u, gw, 5 * u, 2.5 * u);
	c.fill();
	const k = Math.min(1, d.score / GOAL);
	if (k > 0) {
		c.fillStyle = d.score >= GOAL ? lg(c, pw / 2 - gw / 2, 0, pw / 2 + gw / 2, 0, [[0, '#4ac81a'], [1, '#c8ff6a']]) : lg(c, pw / 2 - gw / 2, 0, pw / 2 + gw / 2, 0, [[0, '#a8106a'], [1, '#ff7ad8']]);
		c.beginPath();
		c.roundRect(pw / 2 - gw / 2, 26 * u, Math.max(5 * u, gw * k), 5 * u, 2.5 * u);
		c.fill();
	}
	c.font = `800 ${6.5 * u}px Bahnschrift, Arial Black, sans-serif`;
	c.fillStyle = '#fff';
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillText(d.score >= GOAL ? 'GOAL! SUPER SPEED WAITING' : `GOAL ${GOAL.toLocaleString('en-US')}`, pw / 2, 37.5 * u);
	// the drift you're on, with the multiplier in a badge
	if (d.combo > 0) {
		const pulse = 1 + (d.drifting ? Math.sin(d.t * 14) * 0.04 : 0);
		const MC = ['#fff', '#fff', '#ffd23a', '#ff9a3a', '#ff4fd8', '#9dff2e'][d.mult];
		c.save();
		c.translate(pw / 2, ph * 0.74);
		c.scale(pulse, pulse);
		txt(`+${Math.round(d.combo).toLocaleString('en-US')}`, -10 * u, 0, 22, d.drifting ? '#fff' : '#bbb');
		c.font = `900 ${22 * u}px Bahnschrift, Arial Black, sans-serif`;
		const w = c.measureText(`+${Math.round(d.combo).toLocaleString('en-US')}`).width;
		const bx = -10 * u + w / 2 + 16 * u;
		c.fillStyle = 'rgba(8,8,12,0.85)';
		c.strokeStyle = MC;
		c.lineWidth = 2 * u;
		c.beginPath();
		c.arc(bx, 0, 13 * u, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		txt(`×${d.mult}`, bx, 0.5 * u, 11, MC);
		c.restore();
	}
	if (d.t < 3.5 && !d.finished) {
		const msg = '◀ ▶ STEER · JUMP = HANDBRAKE · SLIDE FOR POINTS';
		c.font = `900 ${9 * u}px Bahnschrift, Arial Black, sans-serif`;
		const tw = c.measureText(msg).width + 22 * u;
		pill(pw / 2 - tw / 2, ph - 28 * u, tw, 18 * u, 'rgba(255,214,58,0.5)');
		c.fillStyle = '#fff4d0';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText(msg, pw / 2, ph - 19 * u);
	}
	if (d.finished) {
		c.save();
		c.translate(pw / 2, ph * 0.42);
		c.rotate(-0.04);
		const bw = 300 * u, bh = 34 * u;
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillRect(-bw / 2 + 4 * u, -bh / 2 + 5 * u, bw, bh);
		c.fillStyle = d.won ? lg(c, 0, -bh / 2, 0, bh / 2, [[0, '#c8ff6a'], [1, '#2a8a1a']]) : lg(c, 0, -bh / 2, 0, bh / 2, [[0, '#ff7ad8'], [1, '#a8106a']]);
		c.fillRect(-bw / 2, -bh / 2, bw, bh);
		c.strokeStyle = '#0a0508';
		c.lineWidth = 2 * u;
		c.strokeRect(-bw / 2, -bh / 2, bw, bh);
		txt(d.won ? 'SUPER SPEED + FIRE BULLETS!' : 'TIME!', 0, 1 * u, 18, '#fff');
		c.restore();
	}
}

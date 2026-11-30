/**
 * Abscars Madness: the car the car run picks you up in (2026-11-30, the user: a boxy Swedish 80s sedan "i stil med en
 * Volvo 744"). Our own drawing, no badge, emblem or name anywhere: a brick-shaped three-box body, an upright rear
 * window, a long flat bonnet and boot, big rectangular lamps, thick black bumpers, a rubbing strip along the doors, mud
 * flaps, a whip aerial and flat-faced alloy wheels; deep red metallic paint with a glossy shoulder line.
 * - `drawSedanSide`: side view in world units, wheels on y, front to +x; `size` = the player's drawn size (gym bulk ×
 *   Munchies) so the car always stays in scale with you (a 1.8 m operator next to a 1.4 m tall, 4.8 m long car);
 * - `drawSedanBack`: the same car from behind for the road dash (carRunArt.ts), `w` = its width in canvas pixels.
 * War-film look (2026-11-30, STILGUIDE.md): a muted oxblood paint, the low sun from the LEFT (warm left side, teal
 * right side), soft dark edges instead of outlines, chrome trim (window line, rubbing strip, wheels, exhaust) that
 * catches the fire at the bottom, dusty tyre smoke.
 */

import { chromeGrad, groundShadow, memoGrad } from './warfilm.ts';
import { dustPuff } from './specialFilm.ts';

type Ctx = CanvasRenderingContext2D;

/** half the car's length at size 1 (world units, bumper to bumper); the operator is 91 tall */
export const SEDAN_HALF = 111;

const PAINT = { hi: '#b25248', top: '#8e3430', mid: '#6a2224', lo: '#3e1416', edge: 'rgba(10,14,14,0.5)' };
const TRIM = { hi: '#4a4d52', mid: '#24262a', lo: '#0f1012' };

/** wheel centres (x) and radius at size 1 */
const WHEEL_R = 14.5;
const WHEELS = [-62, 66] as const;

function sidePath(c: Ctx) {
	// rear face → boot → upright rear window → flat roof → raked windscreen → long bonnet → front face
	c.beginPath();
	c.moveTo(-106, -14);
	c.lineTo(-106.5, -37.5);
	c.quadraticCurveTo(-106.5, -41.5, -102.5, -42);
	c.lineTo(-72, -43);
	c.lineTo(-69, -44.5);
	c.lineTo(-58.5, -63.5);
	c.quadraticCurveTo(-57, -65.8, -53.5, -65.8);
	c.lineTo(9, -66.2);
	c.quadraticCurveTo(12.5, -66.2, 14, -64.6);
	c.lineTo(39.5, -44.4);
	c.lineTo(43, -43);
	c.lineTo(103, -40);
	c.quadraticCurveTo(106.5, -39.6, 106.5, -36);
	c.lineTo(106, -14);
	c.quadraticCurveTo(106, -12, 104, -12);
	c.lineTo(-104, -12);
	c.quadraticCurveTo(-106, -12, -106, -14);
	c.closePath();
}

function glass(c: Ctx, pts: [number, number][], streak: number) {
	c.save();
	c.beginPath();
	c.moveTo(pts[0][0], pts[0][1]);
	for (const [x, y] of pts.slice(1)) c.lineTo(x, y);
	c.closePath();
	const g = c.createLinearGradient(0, -64, 0, -44);
	g.addColorStop(0, '#2c3a4c');
	g.addColorStop(0.55, '#162130');
	g.addColorStop(1, '#0b121c');
	c.fillStyle = g;
	c.fill();
	c.clip();
	// a soft diagonal reflection
	const r = c.createLinearGradient(streak - 14, -64, streak + 4, -44);
	r.addColorStop(0, 'rgba(190,215,240,0)');
	r.addColorStop(0.45, 'rgba(190,215,240,0.22)');
	r.addColorStop(0.6, 'rgba(190,215,240,0.06)');
	r.addColorStop(1, 'rgba(190,215,240,0)');
	c.fillStyle = r;
	c.fillRect(-80, -70, 160, 30);
	c.restore();
	// the window rubber
	c.strokeStyle = '#0a0b0d';
	c.lineWidth = 1.3;
	c.lineJoin = 'round';
	c.stroke();
}

/** the low sun from the left over whatever path is clipped: warm on the left, teal on the right (x0..x1) */
function sunSide(c: Ctx, x0: number, x1: number, y0: number, y1: number) {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	g.addColorStop(0, 'rgba(255,207,150,0.24)');
	g.addColorStop(0.45, 'rgba(255,207,150,0)');
	g.addColorStop(0.6, 'rgba(29,58,66,0)');
	g.addColorStop(1, 'rgba(29,58,66,0.42)');
	c.fillStyle = g;
	c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function wheel(c: Ctx, wx: number, spin: number) {
	const cy = -WHEEL_R;
	// tyre with a soft sidewall
	const tg = c.createRadialGradient(wx - 3, cy - 4, 2, wx, cy, WHEEL_R);
	tg.addColorStop(0, '#34363a');
	tg.addColorStop(0.7, '#1a1b1e');
	tg.addColorStop(1, '#0a0a0b');
	c.fillStyle = tg;
	c.beginPath();
	c.arc(wx, cy, WHEEL_R, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.08)';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(wx, cy, WHEEL_R - 1.2, Math.PI * 1.1, Math.PI * 1.6);
	c.stroke();
	// a flat-faced silver alloy: a dished ring, five rounded slots, a plain centre cap (no badge)
	c.fillStyle = chromeGrad(c, cy - 9.8, cy + 9.8);
	c.beginPath();
	c.arc(wx, cy, 9.8, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#0e0805';
	c.lineWidth = 0.7;
	c.stroke();
	c.fillStyle = '#23262a';
	for (let k = 0; k < 5; k++) {
		const a = spin + (k * Math.PI * 2) / 5;
		c.save();
		c.translate(wx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
		c.rotate(a);
		c.beginPath();
		c.roundRect(-2, -1.6, 4, 3.2, 1.5);
		c.fill();
		c.restore();
	}
	const cg = c.createRadialGradient(wx - 0.8, cy - 0.8, 0.2, wx, cy, 2.8);
	cg.addColorStop(0, '#ffffff');
	cg.addColorStop(1, '#8d939c');
	c.fillStyle = cg;
	c.beginPath();
	c.arc(wx, cy, 2.6, 0, Math.PI * 2);
	c.fill();
}

/** a rounded box with a top-lit gradient (bumpers, lamps) */
function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, top: string, mid: string, bot: string) {
	const g = c.createLinearGradient(0, y, 0, y + h);
	g.addColorStop(0, top);
	g.addColorStop(0.35, mid);
	g.addColorStop(1, bot);
	c.fillStyle = g;
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.fill();
}

/**
 * The sedan from the side, feet (tyres) on y, front towards +x. `moving` = rolling in: tyre smoke, a light beam,
 * turning wheels, a little body bounce. `size` scales the whole car round its ground point.
 */
export function drawSedanSide(c: Ctx, x: number, y: number, t: number, moving: boolean, size = 1) {
	c.save();
	c.translate(x, y);
	c.scale(size, size);
	// tyre smoke rolling off the back wheels while it brakes in
	if (moving)
		for (let i = 0; i < 7; i++) {
			const k = (t * 2.2 + i / 7) % 1;
			dustPuff(c, -84 - k * 80, -9 - k * 30, 11 + k * 30, 0.4 * (1 - k));
		}
	// the shadow under it
	groundShadow(c, 0, -1, 122, 0.55);
	const bounce = moving ? Math.sin(t * 38) * 0.6 : 0;
	const spin = moving ? t * 26 : 0.4;

	c.save();
	c.translate(0, bounce);
	// mud flaps behind both wheels, the exhaust pipe
	box(c, -81, -17, 2.6, 14, 0.8, '#2a2b2e', '#141416', '#050506');
	box(c, 46.5, -17, 2.6, 13, 0.8, '#2a2b2e', '#141416', '#050506');
	c.fillStyle = chromeGrad(c, -13.5, -10.3);
	c.beginPath();
	c.roundRect(-110, -13.5, 10, 3.2, 1.4);
	c.fill();
	c.fillStyle = '#121314';
	c.beginPath();
	c.ellipse(-110, -11.9, 0.9, 1.4, 0, 0, Math.PI * 2);
	c.fill();

	// the body: deep red metallic, lighter at the shoulder
	sidePath(c);
	const body = c.createLinearGradient(0, -66, 0, -12);
	body.addColorStop(0, PAINT.top);
	body.addColorStop(0.36, PAINT.hi);
	body.addColorStop(0.44, PAINT.top);
	body.addColorStop(0.75, PAINT.mid);
	body.addColorStop(1, PAINT.lo);
	c.fillStyle = body;
	c.fill();
	c.save();
	sidePath(c);
	c.clip();
	// a glossy band along the shoulder, a darker sill, a crease line under the windows
	const gloss = c.createLinearGradient(0, -44, 0, -35);
	gloss.addColorStop(0, 'rgba(255,255,255,0)');
	gloss.addColorStop(0.35, 'rgba(255,235,235,0.28)');
	gloss.addColorStop(1, 'rgba(255,255,255,0)');
	c.fillStyle = gloss;
	c.fillRect(-110, -44, 220, 9);
	c.fillStyle = 'rgba(0,0,0,0.22)';
	c.fillRect(-110, -18, 220, 6);
	c.strokeStyle = 'rgba(40,0,6,0.45)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-104, -35.5);
	c.lineTo(104, -34.5);
	c.stroke();
	// roof and bonnet catch the light
	c.strokeStyle = 'rgba(255,215,165,0.55)';
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(-53, -65.2);
	c.lineTo(9, -65.6);
	c.moveTo(46, -42.2);
	c.lineTo(101, -39.5);
	c.moveTo(-101, -41.4);
	c.lineTo(-72, -42.3);
	c.stroke();
	// panel gaps: bonnet, boot, the doors, a fuel flap
	c.strokeStyle = 'rgba(25,0,4,0.6)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(44, -40.6);
	c.lineTo(104, -37.8);
	c.moveTo(-104, -40);
	c.lineTo(-71, -41);
	c.moveTo(41.5, -44);
	c.lineTo(42.5, -14);
	c.moveTo(-17, -44.6);
	c.lineTo(-17, -13);
	c.moveTo(-61.5, -44.4);
	c.lineTo(-58, -33);
	c.quadraticCurveTo(-50, -30, -42.5, -29.5);
	c.lineTo(-42.5, -13);
	c.stroke();
	c.beginPath();
	c.roundRect(-96, -39, 7, 6, 1);
	c.stroke();
	sunSide(c, -110, 110, -70, -10);
	c.restore();

	// windows: rear door, front door, slivers of the raked windscreen and the upright rear window
	glass(c, [[-60, -45.2], [-51, -62], [-19.2, -62.4], [-19.2, -45.2]], -40);
	glass(c, [[-14.8, -45.2], [-14.8, -62.5], [8.5, -62.8], [34.2, -45.2]], 4);
	glass(c, [[36.4, -44.6], [12.4, -63.6], [14, -64.6], [39.5, -44.4]], 30);
	glass(c, [[-68.2, -44.6], [-58.3, -62.6], [-57.2, -63.6], [-66.6, -44.8]], -60);
	// the black B-pillar trim, the window frames' chrome line
	box(c, -19.2, -62.4, 4.4, 17.2, 0.6, '#2c2e33', '#16171a', '#0b0b0d');
	c.strokeStyle = memoGrad(c, 'sedan-chrome-line', () => {
		const g = c.createLinearGradient(-60, 0, 34, 0);
		g.addColorStop(0, '#f6f8fa');
		g.addColorStop(0.6, '#a9b2bc');
		g.addColorStop(1, '#6e625a');
		return g;
	});
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(-60, -45.4);
	c.lineTo(34, -45.4);
	c.stroke();
	// door mirror
	c.fillStyle = '#141517';
	c.beginPath();
	c.moveTo(32.5, -50);
	c.lineTo(38.5, -50.5);
	c.lineTo(40, -45);
	c.lineTo(33.5, -45);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(33.5, -49.6, 4.5, 1);
	// door handles
	for (const hx of [-31, 21]) {
		box(c, hx, -41.6, 8, 2.2, 1, '#3a3c40', '#1a1b1e', '#0a0a0b');
		c.fillStyle = 'rgba(255,255,255,0.25)';
		c.fillRect(hx + 1, -41.4, 6, 0.5);
	}
	// the rubbing strip along the doors with a thin chrome edge
	box(c, -101, -28.5, 201, 4.2, 1.2, '#2e3034', '#16171a', '#060607');
	c.fillStyle = chromeGrad(c, -28.8, -27.4);
	c.fillRect(-100, -28.8, 199, 1.1);

	// wheel arches: dark wells with a lit lip
	for (const wx of WHEELS) {
		const wg = c.createRadialGradient(wx, -14.5, 6, wx, -14.5, 18.5);
		wg.addColorStop(0, '#000000');
		wg.addColorStop(1, '#1a1012');
		c.fillStyle = wg;
		c.beginPath();
		c.arc(wx, -14.5, 18, Math.PI, 0);
		c.lineTo(wx + 18, -12);
		c.lineTo(wx - 18, -12);
		c.closePath();
		c.fill();
		c.strokeStyle = 'rgba(255,205,160,0.32)';
		c.lineWidth = 0.9;
		c.beginPath();
		c.arc(wx, -14.5, 18.4, Math.PI * 1.08, Math.PI * 1.92);
		c.stroke();
	}

	// bumpers: thick black plastic wrapping round the ends, a chin spoiler
	box(c, -111, -28, 14, 14.5, 2.5, TRIM.hi, TRIM.mid, TRIM.lo);
	box(c, 95, -28, 16, 14.5, 2.5, TRIM.hi, TRIM.mid, TRIM.lo);
	box(c, 82, -14, 27, 3, 1, '#1c1d20', '#101113', '#050506');
	c.fillStyle = 'rgba(255,255,255,0.16)';
	c.fillRect(-109, -27.4, 11, 0.8);
	c.fillRect(97, -27.4, 12, 0.8);
	// rear lamp cluster: tall, red / amber / red, on the back corner
	box(c, -107.2, -41, 6, 14, 1, '#ff6a5a', '#d4161c', '#7a0a0e');
	c.fillStyle = '#ffae2a';
	c.fillRect(-107.2, -32.5, 6, 3);
	c.strokeStyle = '#1a0406';
	c.lineWidth = 0.6;
	c.strokeRect(-107.2, -41, 6, 14);
	// front: the big rectangular headlight's edge, a wrap-round amber corner lamp
	box(c, 99, -38.4, 7.5, 7.5, 1, '#ffcf6a', '#ff9a1a', '#b85a00');
	c.strokeStyle = '#d8dde4';
	c.lineWidth = 0.7;
	c.strokeRect(99, -38.4, 7.5, 7.5);
	c.fillStyle = moving ? '#ffe8b8' : '#d8d4c8';
	c.fillRect(105.6, -38.2, 1.4, 7.2);
	// the whip aerial on the front wing
	c.strokeStyle = 'rgba(30,30,34,0.9)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(86, -39.5);
	c.lineTo(76, -84);
	c.stroke();
	// a thin dark edge round the whole body for definition
	sidePath(c);
	c.strokeStyle = PAINT.edge;
	c.lineWidth = 0.6;
	c.lineJoin = 'round';
	c.stroke();
	// the headlight beam while it rolls in
	if (moving) {
		const beam = c.createLinearGradient(107, 0, 200, 0);
		beam.addColorStop(0, 'rgba(255,222,165,0.42)');
		beam.addColorStop(1, 'rgba(255,222,165,0)');
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(107, -37.5);
		c.lineTo(200, -52);
		c.lineTo(200, -10);
		c.lineTo(107, -31);
		c.closePath();
		c.fill();
	}
	c.restore();
	// the wheels sit still on the ground (the body bounces over them)
	for (const wx of WHEELS) wheel(c, wx, spin);
	c.restore();
}

/**
 * The sedan from behind, for the road dash, drawn round (0, 0) = the middle of the ground under it; `w` = its width
 * in pixels, it stands `SEDAN_BACK_H` × w tall. `glow` brightens the tail lamps (a crash). The body only: the caller
 * translates / tilts and adds the smoke, the driver, the exhaust flame and the crash fire.
 */
export const SEDAN_BACK_H = 0.74;
export function drawSedanBack(c: Ctx, w: number, glow: boolean) {
	const h = w * SEDAN_BACK_H;
	// tyres and mud flaps under the body
	for (const s of [-1, 1]) {
		box(c, s * w * 0.42 - w * 0.065, -h * 0.24, w * 0.13, h * 0.24, w * 0.02, '#2a2b2e', '#151618', '#060607');
		box(c, s * w * 0.42 - w * 0.06, -h * 0.17, w * 0.12, h * 0.16, w * 0.01, '#232427', '#111214', '#040405');
	}
	// the lower body: a wide flat box
	const body = c.createLinearGradient(0, -h * 0.62, 0, -h * 0.14);
	body.addColorStop(0, PAINT.hi);
	body.addColorStop(0.25, PAINT.top);
	body.addColorStop(0.7, PAINT.mid);
	body.addColorStop(1, PAINT.lo);
	c.fillStyle = body;
	c.beginPath();
	c.roundRect(-w * 0.5, -h * 0.6, w, h * 0.46, w * 0.025);
	c.fill();
	// the cabin: upright, only a little narrower at the roof
	const cab = c.createLinearGradient(0, -h, 0, -h * 0.58);
	cab.addColorStop(0, PAINT.hi);
	cab.addColorStop(0.2, PAINT.top);
	cab.addColorStop(1, PAINT.mid);
	c.fillStyle = cab;
	c.beginPath();
	c.moveTo(-w * 0.44, -h * 0.59);
	c.lineTo(-w * 0.38, -h * 0.97);
	c.quadraticCurveTo(-w * 0.37, -h, -w * 0.35, -h);
	c.lineTo(w * 0.35, -h);
	c.quadraticCurveTo(w * 0.37, -h, w * 0.38, -h * 0.97);
	c.lineTo(w * 0.44, -h * 0.59);
	c.closePath();
	c.fill();
	// the low sun from the left over body + cabin
	c.save();
	c.beginPath();
	c.roundRect(-w * 0.5, -h * 0.6, w, h * 0.46, w * 0.025);
	c.moveTo(-w * 0.44, -h * 0.59);
	c.lineTo(-w * 0.38, -h * 0.97);
	c.lineTo(-w * 0.35, -h);
	c.lineTo(w * 0.35, -h);
	c.lineTo(w * 0.38, -h * 0.97);
	c.lineTo(w * 0.44, -h * 0.59);
	c.closePath();
	c.clip();
	sunSide(c, -w * 0.5, w * 0.5, -h, 0);
	c.restore();
	// the roof edge and the boot's shoulder catch the light
	c.fillStyle = 'rgba(255,215,165,0.45)';
	c.fillRect(-w * 0.34, -h * 0.995, w * 0.68, h * 0.012);
	c.fillRect(-w * 0.48, -h * 0.598, w * 0.96, h * 0.012);
	// rear window: dark glass, a soft reflection
	c.save();
	c.beginPath();
	c.moveTo(-w * 0.37, -h * 0.63);
	c.lineTo(-w * 0.33, -h * 0.94);
	c.lineTo(w * 0.33, -h * 0.94);
	c.lineTo(w * 0.37, -h * 0.63);
	c.closePath();
	const gl = c.createLinearGradient(0, -h * 0.94, 0, -h * 0.63);
	gl.addColorStop(0, '#2c3a4c');
	gl.addColorStop(1, '#0b121c');
	c.fillStyle = gl;
	c.fill();
	c.strokeStyle = '#08090b';
	c.lineWidth = Math.max(1, w * 0.012);
	c.lineJoin = 'round';
	c.stroke();
	c.clip();
	const rf = c.createLinearGradient(-w * 0.3, -h * 0.94, -w * 0.05, -h * 0.63);
	rf.addColorStop(0, 'rgba(190,215,240,0)');
	rf.addColorStop(0.5, 'rgba(190,215,240,0.18)');
	rf.addColorStop(1, 'rgba(190,215,240,0)');
	c.fillStyle = rf;
	c.fillRect(-w * 0.4, -h, w * 0.8, h * 0.4);
	// the heater lines across it
	c.strokeStyle = 'rgba(160,120,90,0.22)';
	c.lineWidth = Math.max(0.5, w * 0.004);
	for (let i = 1; i < 6; i++) {
		const yy = -h * (0.66 + i * 0.045);
		c.beginPath();
		c.moveTo(-w * 0.34, yy);
		c.lineTo(w * 0.34, yy);
		c.stroke();
	}
	c.restore();
	// boot lid seam and its lip
	c.strokeStyle = 'rgba(25,0,4,0.55)';
	c.lineWidth = Math.max(0.6, w * 0.005);
	c.beginPath();
	c.moveTo(-w * 0.34, -h * 0.575);
	c.lineTo(w * 0.34, -h * 0.575);
	c.lineTo(w * 0.34, -h * 0.31);
	c.lineTo(-w * 0.34, -h * 0.31);
	c.closePath();
	c.stroke();
	// tall tail lamp clusters on the corners: red, amber, a white reverse lamp, red
	c.save();
	if (glow) {
		c.shadowColor = '#ff2020';
		c.shadowBlur = w * 0.12;
	}
	for (const s of [-1, 1]) {
		const lx = s > 0 ? w * 0.355 : -w * 0.485;
		const lw = w * 0.13;
		box(c, lx, -h * 0.57, lw, h * 0.27, w * 0.012, glow ? '#ff9a8a' : '#ff6a5a', '#d8161c', '#7a0a0e');
		c.shadowBlur = 0;
		c.fillStyle = '#ffae2a';
		c.fillRect(lx, -h * 0.44, lw, h * 0.05);
		c.fillStyle = '#e8eef4';
		c.fillRect(lx, -h * 0.39, lw, h * 0.035);
		c.strokeStyle = '#1a0406';
		c.lineWidth = Math.max(0.6, w * 0.006);
		c.strokeRect(lx, -h * 0.57, lw, h * 0.27);
		c.fillStyle = 'rgba(255,255,255,0.35)';
		c.fillRect(lx + lw * 0.1, -h * 0.56, lw * 0.8, h * 0.012);
		if (glow) {
			c.shadowColor = '#ff2020';
			c.shadowBlur = w * 0.12;
		}
	}
	c.restore();
	// the plate between the lamps
	box(c, -w * 0.13, -h * 0.47, w * 0.26, h * 0.11, w * 0.01, '#e8e2d2', '#d8d2c2', '#a8a294');
	c.fillStyle = '#34508a';
	c.fillRect(-w * 0.13, -h * 0.47, w * 0.025, h * 0.11);
	c.fillStyle = '#111';
	c.font = `900 ${h * 0.075}px Bahnschrift, Arial Black, sans-serif`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.fillText('ABSCAR', w * 0.012, -h * 0.413);
	c.textBaseline = 'alphabetic';
	// the thick black bumper right across
	box(c, -w * 0.52, -h * 0.3, w * 1.04, h * 0.15, w * 0.03, TRIM.hi, TRIM.mid, TRIM.lo);
	c.fillStyle = 'rgba(255,215,165,0.2)';
	c.fillRect(-w * 0.5, -h * 0.292, w, h * 0.012);
}

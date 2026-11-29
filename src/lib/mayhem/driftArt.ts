/**
 * The drift run's look (2026-11-29; drift.ts): our own top-down night track. A dark lot, a concrete wall, the
 * asphalt loop with red/white kerbs and a dashed middle line, floodlights, tyre marks, smoke, the black car with
 * flames (seen from above) and its headlights; on top the time, the score, the drift you're on and its multiplier.
 * Everything in canvas pixels (it fills the whole canvas), the camera follows the car.
 */
import { DRIFT_T, GOAL, HALF, TRACK, WALL, type Drift } from './drift.ts';

type Ctx = CanvasRenderingContext2D;

function loop(c: Ctx) {
	c.beginPath();
	TRACK.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
	c.closePath();
}

function car(c: Ctx, d: Drift) {
	c.save();
	c.translate(d.x, d.y);
	c.rotate(d.h);
	// headlights
	const hl = c.createLinearGradient(16, 0, 110, 0);
	hl.addColorStop(0, 'rgba(255,245,200,0.35)');
	hl.addColorStop(1, 'rgba(255,245,200,0)');
	c.fillStyle = hl;
	c.beginPath();
	c.moveTo(16, -7);
	c.lineTo(110, -34);
	c.lineTo(110, 34);
	c.lineTo(16, 7);
	c.fill();
	// shadow, body
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.fillRect(-17, -9, 38, 21);
	c.fillStyle = '#121216';
	c.strokeStyle = '#000';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(-18, -10);
	c.lineTo(14, -10);
	c.quadraticCurveTo(21, -9, 21, 0);
	c.quadraticCurveTo(21, 9, 14, 10);
	c.lineTo(-18, 10);
	c.closePath();
	c.fill();
	c.stroke();
	// flames on the bonnet
	c.fillStyle = '#ff7a1a';
	c.beginPath();
	c.moveTo(18, -4);
	c.lineTo(6, -7);
	c.lineTo(9, -3);
	c.lineTo(2, -4);
	c.lineTo(8, 0);
	c.lineTo(2, 4);
	c.lineTo(9, 3);
	c.lineTo(6, 7);
	c.lineTo(18, 4);
	c.fill();
	// glass
	c.fillStyle = '#4a7aa8';
	c.fillRect(-2, -7, 6, 14);
	c.fillStyle = '#2a4a6a';
	c.fillRect(-13, -6, 4, 12);
	c.fillStyle = '#1a1a1e';
	c.fillRect(-9, -7, 7, 14);
	// lights
	c.fillStyle = '#fff6c8';
	c.fillRect(19, -8, 2, 4);
	c.fillRect(19, 4, 2, 4);
	c.fillStyle = '#ff2a2a';
	c.fillRect(-19, -8, 2, 4);
	c.fillRect(-19, 4, 2, 4);
	c.restore();
}

export function drawDrift(c: Ctx, d: Drift, pw: number, ph: number) {
	const u = ph / 270;
	const z = pw / 560;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#0d140f';
	c.fillRect(0, 0, pw, ph);
	// the camera: a bit ahead of the car, where it's going
	const lead = 0.35;
	const camX = d.x + d.vx * lead, camY = d.y + d.vy * lead;
	c.setTransform(z, 0, 0, z, pw / 2 - camX * z, ph / 2 - camY * z);
	// gravel speckles
	c.fillStyle = 'rgba(255,255,255,0.04)';
	for (let i = 0; i < 260; i++) {
		const x = ((i * 137.7) % 1300) - 650, y = ((i * 91.3) % 800) - 400;
		c.fillRect(x, y, 2, 2);
	}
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
	// tyre marks
	c.fillStyle = 'rgba(0,0,0,0.5)';
	for (const m of d.marks) c.fillRect(m.x - 1.6, m.y - 1.6, 3.2, 3.2);
	// smoke off the back while sliding
	if (d.drifting) {
		const fx = Math.cos(d.h), fy = Math.sin(d.h);
		for (let i = 0; i < 6; i++) {
			const k = i / 6;
			c.fillStyle = `rgba(220,220,230,${0.18 * (1 - k)})`;
			c.beginPath();
			c.arc(d.x - fx * (16 + i * 9) + Math.sin(d.t * 20 + i) * 4, d.y - fy * (16 + i * 9) + Math.cos(d.t * 17 + i) * 4, 6 + i * 3, 0, Math.PI * 2);
			c.fill();
		}
	}
	car(c, d);
	// floodlight pools
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const [lx, ly] of [
		[0, 0],
		[-400, -200],
		[400, 200],
		[400, -200],
		[-400, 200]
	]) {
		const g = c.createRadialGradient(lx, ly, 0, lx, ly, 220);
		g.addColorStop(0, 'rgba(255,230,170,0.08)');
		g.addColorStop(1, 'rgba(255,230,170,0)');
		c.fillStyle = g;
		c.fillRect(lx - 220, ly - 220, 440, 440);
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
	txt('DRIFT', 12 * u, 18 * u, 16, '#ff4fd8', 'left');
	txt(`${Math.ceil(left)}s`, 12 * u, 36 * u, 14, left < 5 ? '#ff4a30' : '#fff', 'left');
	txt(d.score.toLocaleString('en-US'), pw / 2, 18 * u, 18, '#ffd23a');
	// the goal bar
	const gw = 160 * u;
	c.fillStyle = 'rgba(0,0,0,0.6)';
	c.fillRect(pw / 2 - gw / 2, 30 * u, gw, 5 * u);
	c.fillStyle = d.score >= GOAL ? '#9dff2e' : '#ff4fd8';
	c.fillRect(pw / 2 - gw / 2, 30 * u, gw * Math.min(1, d.score / GOAL), 5 * u);
	c.font = `800 ${7 * u}px Bahnschrift, Arial Black, sans-serif`;
	c.fillStyle = '#fff';
	c.textAlign = 'center';
	c.fillText(d.score >= GOAL ? 'GOAL! SUPER SPEED WAITING' : `GOAL ${GOAL.toLocaleString('en-US')}`, pw / 2, 42 * u);
	// the drift you're on
	if (d.combo > 0) {
		const pulse = 1 + (d.drifting ? Math.sin(d.t * 14) * 0.04 : 0);
		c.save();
		c.translate(pw / 2, ph * 0.72);
		c.scale(pulse, pulse);
		txt(`+${Math.round(d.combo).toLocaleString('en-US')}`, 0, 0, 22, d.drifting ? '#fff' : '#bbb');
		txt(`×${d.mult}`, 0, 22 * u, 14, ['#fff', '#fff', '#ffd23a', '#ff9a3a', '#ff4fd8', '#9dff2e'][d.mult]);
		c.restore();
	}
	if (d.t < 3.5 && !d.finished) txt('◀ ▶ STEER · JUMP = HANDBRAKE · SLIDE FOR POINTS', pw / 2, ph - 18 * u, 9, '#fff');
	if (d.finished) txt(d.won ? 'SUPER SPEED + FIRE BULLETS!' : 'TIME!', pw / 2, ph * 0.42, 26, d.won ? '#9dff2e' : '#fff');
}

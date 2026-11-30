/**
 * The radar in the HUD's top-left corner: a small round scope with you in the middle, red dots for the enemies close by
 * (they move in as you get nearer), green dots for squad mates. A sweep line goes round and lights each dot as it passes;
 * enemies that haven't noticed you are a darker red, the heavy ones a bigger dot. Up on screen is up on the radar.
 * Drawn into its own little canvas every frame, war-film look (STILGUIDE §7): a dark muted war-grey bezel lit from the
 * left with the thin yellow glow edge, a teal phosphor scope, Bahnschrift label.
 */
import type { Mayhem } from './engine.ts';

/** how far the radar sees, in world units (the view is 480 wide, so a bit more than a screen each way) */
export const RADAR_RANGE = 620;
/** one turn of the sweep, seconds */
const SWEEP = 2.4;

type Blip = { x: number; y: number; r: number; col: string; glow: string; a: number };

/** where each thing lands on a radar of radius `rad` (null = out of range) */
export function radarSpot(dx: number, dy: number, rad: number): { x: number; y: number } | null {
	const d = Math.hypot(dx, dy);
	if (d > RADAR_RANGE) return null;
	const k = rad / RADAR_RANGE;
	return { x: dx * k, y: dy * k };
}

export function drawRadar(c: CanvasRenderingContext2D, g: Mayhem, px: number, still: boolean) {
	const R = px / 2;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.clearRect(0, 0, px, px);
	c.translate(R, R);
	const ring = Math.max(3, px * 0.07);
	const rad = R - ring - 1;

	// the bezel: dark war-grey/olive, lighter where the light comes from (upper left), the thin yellow glow edge
	const bz = c.createLinearGradient(-R, -R, R, R);
	bz.addColorStop(0, '#6a6a55');
	bz.addColorStop(0.4, '#3f4033');
	bz.addColorStop(1, '#1b1c16');
	c.beginPath();
	c.arc(0, 0, R - 1, 0, Math.PI * 2);
	c.fillStyle = bz;
	c.fill();
	c.lineWidth = Math.max(1, px / 70);
	c.strokeStyle = 'rgba(255,196,60,0.75)';
	c.stroke();
	// a light inner edge at the top of the bezel
	c.beginPath();
	c.arc(0, 0, R - 1 - ring * 0.45, Math.PI * 1.05, Math.PI * 1.75);
	c.strokeStyle = 'rgba(255,240,200,0.28)';
	c.lineWidth = Math.max(1, px / 100);
	c.stroke();

	// the glass: deep teal, a little lighter in the middle
	const gl = c.createRadialGradient(-rad * 0.25, -rad * 0.3, rad * 0.1, 0, 0, rad);
	gl.addColorStop(0, '#12392f');
	gl.addColorStop(0.7, '#082019');
	gl.addColorStop(1, '#03100c');
	c.beginPath();
	c.arc(0, 0, rad, 0, Math.PI * 2);
	c.fillStyle = gl;
	c.fill();
	c.save();
	c.clip();

	// range rings and the cross
	c.strokeStyle = 'rgba(120,255,200,0.16)';
	c.lineWidth = Math.max(1, px / 110);
	for (const f of [0.33, 0.66]) {
		c.beginPath();
		c.arc(0, 0, rad * f, 0, Math.PI * 2);
		c.stroke();
	}
	c.beginPath();
	c.moveTo(-rad, 0);
	c.lineTo(rad, 0);
	c.moveTo(0, -rad);
	c.lineTo(0, rad);
	c.stroke();

	// the sweep: a soft wedge trailing a bright line
	const ang = still ? -Math.PI / 2 : ((g.t % SWEEP) / SWEEP) * Math.PI * 2 - Math.PI / 2;
	if (!still) {
		const trail = 1.1;
		const steps = 14;
		for (let i = 0; i < steps; i++) {
			const a0 = ang - (trail * (i + 1)) / steps;
			const a1 = ang - (trail * i) / steps;
			c.beginPath();
			c.moveTo(0, 0);
			c.arc(0, 0, rad, a0, a1);
			c.closePath();
			c.fillStyle = `rgba(90,255,190,${0.16 * (1 - i / steps)})`;
			c.fill();
		}
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
		c.strokeStyle = 'rgba(170,255,220,0.7)';
		c.lineWidth = Math.max(1, px / 80);
		c.stroke();
	}

	// the blips
	const p = g.player;
	const py = p.y - 20;
	const blips: Blip[] = [];
	const lit = (x: number, y: number) => {
		if (still) return 1;
		// how long since the sweep passed this angle, 0 → 1 of a turn
		let d = (ang - Math.atan2(y, x)) % (Math.PI * 2);
		if (d < 0) d += Math.PI * 2;
		return 1 - d / (Math.PI * 2);
	};
	for (const e of g.enemies) {
		if (e.hp <= 0) continue;
		// the cave: the sleeping ones stay hidden in the dark
		if (g.cave && e.asleep) continue;
		const s = radarSpot(e.x - p.x, e.y - 20 - py, rad);
		if (!s) continue;
		const big = e.kind === 'jugg';
		const l = lit(s.x, s.y);
		blips.push({ x: s.x, y: s.y, r: (big ? 3.4 : 2.6) * (px / 84) * (1 + 0.3 * l * l), col: e.asleep ? '#e0503e' : '#ff3b2b', glow: '#ff3020', a: (e.asleep ? 0.7 : 0.8) + 0.2 * l });
	}
	for (const m of g.mates) {
		if (m.hp <= 0) continue;
		const s = radarSpot(m.x - p.x, m.y - 20 - py, rad);
		if (!s) continue;
		blips.push({ x: s.x, y: s.y, r: 2.4 * (px / 84), col: '#7dffb0', glow: '#3dff8a', a: 0.85 });
	}
	for (const b of blips) {
		c.globalAlpha = b.a;
		c.shadowColor = b.glow;
		c.shadowBlur = b.r * 2.5;
		c.fillStyle = b.col;
		c.beginPath();
		c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
		c.fill();
	}
	c.globalAlpha = 1;
	c.shadowBlur = 0;

	// a small label at the bottom of the glass
	c.font = `700 ${Math.max(7, px * 0.085)}px Bahnschrift, 'DIN Alternate', 'Roboto Condensed', sans-serif`;
	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	c.fillStyle = 'rgba(216,210,196,0.5)';
	if (px >= 100) c.fillText('RADAR', 0, rad * 0.86);

	// you: a small chrome arrow pointing the way you face
	const u = px / 84;
	c.save();
	c.scale(p.facing * u, u);
	c.beginPath();
	c.moveTo(4.2, 0);
	c.lineTo(-2.8, -3.2);
	c.lineTo(-1.4, 0);
	c.lineTo(-2.8, 3.2);
	c.closePath();
	c.fillStyle = '#f2f6f8';
	c.shadowColor = 'rgba(160,255,220,0.9)';
	c.shadowBlur = 4;
	c.fill();
	c.restore();

	// the glass's shine (upper left) and a soft inner shadow at the rim
	const sh = c.createLinearGradient(-rad, -rad, rad * 0.2, rad * 0.2);
	sh.addColorStop(0, 'rgba(255,255,255,0.14)');
	sh.addColorStop(0.5, 'rgba(255,255,255,0.03)');
	sh.addColorStop(0.51, 'rgba(255,255,255,0)');
	c.fillStyle = sh;
	c.fillRect(-rad, -rad, rad * 2, rad * 2);
	const rim = c.createRadialGradient(0, 0, rad * 0.75, 0, 0, rad);
	rim.addColorStop(0, 'rgba(0,0,0,0)');
	rim.addColorStop(1, 'rgba(0,0,0,0.55)');
	c.fillStyle = rim;
	c.fillRect(-rad, -rad, rad * 2, rad * 2);
	c.restore();

	// a thin dark line between the glass and the bezel
	c.beginPath();
	c.arc(0, 0, rad + 0.5, 0, Math.PI * 2);
	c.strokeStyle = 'rgba(0,0,0,0.7)';
	c.lineWidth = 1;
	c.stroke();
	c.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * Placeholder art for the climb surfaces (climb.ts) until their GPT pictures come: built only from the war-film kit's
 * shading (warfilm.ts), so a drainpipe, a fence, a ladder and a rope read clearly in the test room. Drawn in world
 * space after the level's blocks, before the figures. A small ▲ hint floats at the surface you can grab.
 */
import { CLIMB, climbSpan, type Climb, type ClimbDef } from './climb.ts';
import { CLIMB_RUNG, type Pose } from './painter.ts';
import { FLOOR } from './levels.ts';
import { alpha, litBox, sideGrad, WF, WF_FONT } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

export function drawClimbs(c: Ctx, cl: Climb, t: number, inView: (x0: number, x1: number) => boolean) {
	for (const s of cl.climbs) {
		const sp = climbSpan(s);
		if (!inView(sp.x0 - 20, sp.x1 + 20)) continue;
		const bottom = s.bottom ?? FLOOR;
		if (s.kind === 'pipe') pipe(c, s.x, s.top, bottom);
		else if (s.kind === 'ladder') ladder(c, s.x, s.top, bottom);
		else if (s.kind === 'fence') fence(c, sp.x0, sp.x1, s.top, bottom);
		else rope(c, s, bottom, t, cl.on?.c === s);
	}
	// the ▲ hint at the surface you could grab right now
	const n = cl.near;
	if (n && !cl.busy) {
		const p = cl.m.player;
		const y = p.y - CLIMB.hands - 22 + Math.sin(t * 5) * 2;
		c.save();
		c.font = `700 11px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = alpha(WF.hudText, 0.85);
		c.fillText('▲', climbSpan(n).mid, y);
		c.restore();
	}
}

/** a drainpipe: a round steel tube with brackets bolted to the wall every so often, a shoe at the bottom */
function pipe(c: Ctx, x: number, top: number, bottom: number) {
	const w = 9;
	c.fillStyle = sideGrad(c, x - w / 2, x + w / 2, WF.steel);
	c.fillRect(x - w / 2, top - 6, w, bottom - top + 6);
	// the gutter elbow at the top, the shoe at the bottom
	litBox(c, x - w / 2 - 2, top - 10, w + 8, 6, 2, WF.steelDark);
	litBox(c, x - w / 2 - 1, bottom - 8, w + 6, 8, 2, WF.steelDark);
	for (let y = top + 22; y < bottom - 14; y += 58) litBox(c, x - w / 2 - 2, y, w + 4, 4, 1, WF.steelDark);
	// a cold highlight down the lit side
	c.fillStyle = 'rgba(255,225,190,0.18)';
	c.fillRect(x - w / 2 + 1.5, top - 6, 1.4, bottom - top);
}

/** a ladder: two rails, a rung every CLIMB_RUNG so the hands and feet land on them */
function ladder(c: Ctx, x: number, top: number, bottom: number) {
	const half = CLIMB.width.ladder / 2 - 2;
	for (const rx of [x - half, x + half - 4]) {
		c.fillStyle = sideGrad(c, rx, rx + 4, WF.steel);
		c.fillRect(rx, top - 10, 4, bottom - top + 10);
	}
	for (let y = bottom - CLIMB_RUNG; y > top - 6; y -= CLIMB_RUNG) litBox(c, x - half + 2, y, half * 2 - 4, 3, 1, WF.steelDark, false);
}

/** a chain-link fence: posts, a top rail, the diamond mesh between */
function fence(c: Ctx, x0: number, x1: number, top: number, bottom: number) {
	c.save();
	c.fillStyle = alpha(WF.steelDark, 0.25);
	c.fillRect(x0, top, x1 - x0, bottom - top);
	c.beginPath();
	c.rect(x0, top, x1 - x0, bottom - top);
	c.clip();
	c.strokeStyle = alpha('#9aa0a0', 0.55);
	c.lineWidth = 0.8;
	const step = 9;
	c.beginPath();
	for (let k = -(bottom - top); k < x1 - x0 + (bottom - top); k += step) {
		c.moveTo(x0 + k, top);
		c.lineTo(x0 + k + (bottom - top), bottom);
		c.moveTo(x0 + k, bottom);
		c.lineTo(x0 + k + (bottom - top), top);
	}
	c.stroke();
	c.restore();
	for (const px of [x0, x1 - 4]) {
		c.fillStyle = sideGrad(c, px, px + 4, WF.steel);
		c.fillRect(px, top - 6, 4, bottom - top + 6);
	}
	if (x1 - x0 > 70) {
		const mx = (x0 + x1) / 2 - 2;
		c.fillStyle = sideGrad(c, mx, mx + 4, WF.steel);
		c.fillRect(mx, top - 4, 4, bottom - top + 4);
	}
	litBox(c, x0 - 2, top - 6, x1 - x0 + 4, 4, 1.5, WF.steel);
}

/** a rope: tied to a bracket at the top, hanging with a slow sway (it swings more while someone is on it) */
function rope(c: Ctx, s: ClimbDef, bottom: number, t: number, held: boolean) {
	const len = bottom - s.top;
	const sway = Math.sin(t * (held ? 2.2 : 1.1)) * (held ? 2 : 4);
	litBox(c, s.x - 9, s.top - 8, 18, 6, 2, WF.steelDark);
	c.save();
	c.lineCap = 'round';
	c.strokeStyle = '#6a5636';
	c.lineWidth = 4;
	c.beginPath();
	c.moveTo(s.x, s.top - 2);
	c.quadraticCurveTo(s.x + sway * 0.4, s.top + len * 0.55, s.x + sway, bottom);
	c.stroke();
	// the twist, a lighter strand
	c.strokeStyle = 'rgba(255,215,160,0.28)';
	c.lineWidth = 1;
	c.setLineDash([3, 4]);
	c.stroke();
	c.setLineDash([]);
	// the knot at the end
	c.fillStyle = '#5a4630';
	c.beginPath();
	c.ellipse(s.x + sway, bottom + 2, 4, 5, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

/**
 * The player's pose while holding on (render.ts merges it into the pose): climbing = the painter's ladder climb (hands
 * and feet on the rungs from how far you've climbed); hanging = both arms straight up to the edge, the legs hanging;
 * the pull-up = the hands stay on the edge while the body rises past them, the knees come up to step over.
 */
export function climbPose(cl: Climb): Partial<Pose> | null {
	const p = cl.m.player;
	if (cl.on) {
		const o = cl.on;
		return { climb: o.c.kind === 'ladder' ? (o.c.bottom ?? FLOOR) - p.y : o.d, gun: null };
	}
	if (cl.hang) {
		const sw = Math.sin(cl.m.t * 3) * 1.2;
		return { gun: null, onGround: false, vx: 0, strike: { hf: [CLIMB.half + 0.5, -CLIMB.hang], hb: [CLIMB.half - 2, -CLIMB.hang + 1], ff: [3 + sw, -3], fb: [-1 - sw, 0] } };
	}
	if (cl.pull) {
		const u = cl.pull;
		const k = Math.min(1, u.t / CLIMB.pullT);
		// the edge in the body's own frame (feet at 0, +x forward)
		const dir = u.x1 === u.x0 ? p.facing : Math.sign(u.x1 - u.x0);
		const ex = (u.x1 - dir * CLIMB.pullIn - p.x) * p.facing;
		const ey = u.y1 - p.y;
		const knee = Math.sin(Math.min(1, k * 1.3) * Math.PI);
		return { gun: null, onGround: false, vx: 0, strike: { hf: [ex, ey], hb: [ex - 3, ey + 1], ff: [8 * knee + 2, -26 * knee], fb: [-2, -8 * knee] } };
	}
	return null;
}

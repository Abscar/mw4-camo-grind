/**
 * Abscars Madness: drawing one actor of a scene (scenes.ts ActorShot). Everything that shows a scene uses this: the
 * Director's stage, the Posing studio's "the others", a scene in the HQ (hqRender.ts) and in a level (render.ts).
 * A posed body is the painter's figure; a recorded body that has gone limp (takes.ts `rag`) is its ragdoll.
 */
import { paintFigure, paintRagdoll, type GunPic, type Look, type Pose } from './painter.ts';
import { drawPart, drawRocket, drawSplat, drawTracer } from './fxArt.ts';
import type { FxShot } from './takes.ts';

type Ctx = CanvasRenderingContext2D;
export interface ShotLike {
	scale: number;
	pose: Pose;
	rag?: { pts: { x: number; y: number }[]; s: number; facing: 1 | -1 };
}
/** the actor at (x, y) on the canvas, `k` canvas px per world unit; `figure` draws the posed body when it is not the plain painter (your gym build) */
export function paintShot(c: Ctx, L: Look, x: number, y: number, k: number, a: ShotLike, pic: GunPic | null, figure?: (s: number) => void) {
	if (a.rag) {
		paintRagdoll(c, L, a.rag.pts.map((p) => ({ x: x + p.x * k, y: y + p.y * k })), a.rag.s * k, a.rag.facing, a.pose.t, 7);
		return;
	}
	if (figure) figure(k * a.scale);
	else paintFigure(c, L, x, y, k * a.scale, a.pose, 7, pic);
}

type SceneFx = { ox: number; oy: number; f: FxShot }[];
/**
 * The recorded shots and effects of a scene (takes.ts fxAt), with the game's own effect painters. `x`, `y` = the
 * scene's anchor on the canvas, `k` canvas px per world unit. `under` = the blood stains (before the bodies),
 * otherwise the shots and the particles (after them).
 */
export function paintFx(c: Ctx, fx: SceneFx | undefined, x: number, y: number, k: number, t: number, under: boolean) {
	if (!fx?.length) return;
	c.save();
	c.translate(x, y);
	c.scale(k, k);
	for (const { ox, oy, f } of fx) {
		c.save();
		c.translate(ox, oy);
		if (under) for (const sp of f.splats) drawSplat(c, sp);
		else {
			c.lineCap = 'round';
			for (const b of f.shots) {
				const sp = Math.hypot(b.vx, b.vy) || 1;
				if (b.kind === 'rocket') drawRocket(c, b.x, b.y, Math.atan2(b.vy, b.vx), t);
				else if (b.kind === 'knife') {
					// (a thrown knife: a short bright sliver turning in the air)
					c.save();
					c.translate(b.x, b.y);
					c.rotate(t * 20);
					drawTracer(c, -7, 0, 7, 0, 'rgba(236,240,244,1)', 'rgba(200,210,220,0.9)', 'rgba(220,230,240,0.15)', 1.6);
					c.restore();
				} else {
					// the game's tracer: lit right from where it started while it is young
					const young = b.flown < 60;
					const len = young ? b.flown : 22;
					const tx = b.x - (b.vx / sp) * len, ty = b.y - (b.vy / sp) * len;
					if (b.mine) drawTracer(c, tx, ty, b.x, b.y, 'rgba(255,244,190,1)', young ? 'rgba(255,200,90,0.9)' : 'rgba(255,180,58,0)', 'rgba(255,170,60,0.22)', 1.4);
					else drawTracer(c, tx, ty, b.x, b.y, 'rgba(255,150,90,1)', young ? 'rgba(255,90,40,0.9)' : 'rgba(255,58,24,0)', 'rgba(255,80,30,0.22)', 1.4);
				}
			}
			for (const q of f.parts) drawPart(c, q as Parameters<typeof drawPart>[1], Math.max(0, q.life / q.max));
		}
		c.restore();
	}
	c.restore();
}

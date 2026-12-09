/**
 * Abscars Madness: drawing one actor of a scene (scenes.ts ActorShot). Everything that shows a scene uses this: the
 * Director's stage, the Posing studio's "the others", a scene in the HQ (hqRender.ts) and in a level (render.ts).
 * A posed body is the painter's figure; a recorded body that has gone limp (takes.ts `rag`) is its ragdoll.
 */
import { paintFigure, paintRagdoll, type GunPic, type Look, type Pose } from './painter.ts';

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

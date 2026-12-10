/**
 * Abscars Madness: a scene drawn on any canvas (the simple studio's stage, its small pictures of your latest scenes
 * and the portraits you pick the others from). The same drawing as the Director's stage: sceneAt in, figures out.
 */
import { LOOKS, contactShadow, type Look } from './painter.ts';
import { playerGunPic } from './playerGuns.ts';
import { paintFx, paintShot } from './sceneArt.ts';
import { sceneAt, type Lib, type Scene } from './scenes.ts';
import { lookAt } from './sceneCam.ts';

type Ctx = CanvasRenderingContext2D;
const spans = new WeakMap<Scene, { lo: number; hi: number }>();
/** how far left and right the scene reaches (where everyone starts and ends up) */
function spanOf(scene: Scene, lib: Lib) {
	let sp = spans.get(scene);
	if (sp) return sp;
	let lo = -150, hi = 150;
	for (const a of scene.actors) {
		const end = sceneAt({ ...scene, actors: [a], lines: [] }, 1e9, lib).actors[0];
		lo = Math.min(lo, a.x - 80, end.x - 80);
		hi = Math.max(hi, a.x + 80, end.x + 80);
	}
	spans.set(scene, (sp = { lo, hi }));
	return sp;
}
export interface PaintOpts {
	/** this actor gets a ring under him */
	sel?: number;
	/** where the floor is, as a part of the height (default 0.82) */
	floor?: number;
	/** no floor line / glow (a portrait) */
	bare?: boolean;
	/** fit the figure to the height only (a small picture of one person: never shrunk to fit a wide scene) */
	big?: boolean;
	/**
	 * a painting behind it (the Studio's HQ rooms and places, sceneEdit.ts BACKDROPS), drawn at the game's own size: it
	 * fills the height, its feet line is the floor, the scene's x = 0 at `anchor` of its width, and the view follows the
	 * scene inside the painting
	 */
	back?: { img: CanvasImageSource; w: number; h: number; floor: number; anchor: number };
	/** leave out the camera row and the effects (the editing view's "see everything") */
	noCam?: boolean;
}
/** returns how it was fitted (world → canvas) and what is being said */
export function paintScene(c: Ctx, w: number, h: number, scene: Scene, t: number, lib: Lib, look: Look, o: PaintOpts = {}): { s: number; ox: number; oy: number; said: string[]; cap: string | null; zoom: number } {
	const sp = spanOf(scene, lib);
	let s = o.big ? (h * 0.9) / 96 : Math.min((h * 0.62) / 96, (w * 0.92) / (sp.hi - sp.lo));
	let ox = w / 2 - ((sp.lo + sp.hi) / 2) * s, oy = Math.round(h * (o.floor ?? 0.82));
	const b = o.back;
	if (b) {
		s = h / b.h;
		oy = Math.round(b.floor * s);
		const left = -b.anchor * b.w, half = w / s / 2;
		// (follow the scene, but never past the painting's edges; a painting narrower than the view sits in the middle)
		const mid = (sp.lo + sp.hi) / 2;
		const cx = b.w <= half * 2 ? left + b.w / 2 : Math.max(left + half, Math.min(left + b.w - half, mid));
		ox = w / 2 - cx * s;
	}
	const shot = sceneAt(scene, t, lib);
	// THE CAMERA (sceneCam.ts): the shot's view in world units → one zoom + shift over everything drawn below
	const filmed = !o.noCam && (scene.cam?.length || scene.efx?.length);
	const wide = { x: -ox / s, y: -oy / s, w: w / s, h: h / s };
	// (on a painting the close-ups stay inside it: no dark edge beside a painting narrower than the screen)
	const pb = b ? { x: -b.anchor * b.w, y: -b.floor, w: b.w, h: b.h } : null;
	const bounds = pb ? { x: Math.max(wide.x, pb.x), y: Math.max(wide.y, pb.y), w: Math.min(wide.x + wide.w, pb.x + pb.w) - Math.max(wide.x, pb.x), h: Math.min(wide.y + wide.h, pb.y + pb.h) - Math.max(wide.y, pb.y) } : wide;
	const lk = filmed ? lookAt(scene, t, shot.actors, wide, bounds.w > 0 && bounds.h > 0 ? bounds : wide) : null;
	const zoom = lk ? wide.w / lk.view.w : 1;
	c.save();
	if (lk && (zoom !== 1 || lk.view.x !== wide.x || lk.view.y !== wide.y)) {
		c.scale(zoom, zoom);
		c.translate(-(lk.view.x - wide.x) * s, -(lk.view.y - wide.y) * s);
	}
	if (b) {
		const left = -b.anchor * b.w;
		c.fillStyle = '#0c0d0b';
		c.fillRect(0, 0, w, h);
		c.drawImage(b.img, ox + left * s, 0, b.w * s, b.h * s);
	}
	if (!o.bare && !b) {
		const g = c.createRadialGradient(w / 2, oy, 0, w / 2, oy, w * 0.5);
		g.addColorStop(0, 'rgba(255, 196, 120, 0.14)');
		g.addColorStop(1, 'rgba(255, 196, 120, 0)');
		c.fillStyle = g;
		c.fillRect(0, oy - h * 0.1, w, h * 0.28);
		c.fillStyle = 'rgba(236, 228, 208, 0.18)';
		c.fillRect(w * 0.03, oy, w * 0.94, Math.max(1, h / 300));
	}
	paintFx(c, shot.fx, ox, oy, s, t / 1000, true);
	shot.actors.forEach((a, i) => {
		const x = ox + a.x * s, y = oy + a.y * s;
		if (i === o.sel) {
			c.beginPath();
			c.ellipse(x, oy + 3, 26 * s, 5 * s, 0, 0, Math.PI * 2);
			c.fillStyle = 'rgba(242, 180, 92, 0.3)';
			c.fill();
			c.lineWidth = Math.max(1.5, s * 0.8);
			c.strokeStyle = 'rgba(255, 220, 160, 0.85)';
			c.stroke();
		}
		contactShadow(c, x, oy, s * a.scale, 0);
		paintShot(c, a.who === 'you' ? look : (LOOKS[a.who] ?? look), x, y, s, a, a.gun?.id ? playerGunPic(a.gun.id, a.gun.kind, null, () => {}) : null);
	});
	paintFx(c, shot.fx, ox, oy, s, t / 1000, false);
	c.restore();
	if (lk?.freeze) {
		// (a freeze frame: the picture drains of colour a little and darkens at the edges, like a still in a film)
		const g = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
		g.addColorStop(0, 'rgba(20, 16, 10, 0)');
		g.addColorStop(1, 'rgba(20, 16, 10, 0.55)');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		c.globalCompositeOperation = 'saturation';
		c.fillStyle = 'rgba(128, 128, 128, 0.6)';
		c.fillRect(0, 0, w, h);
		c.globalCompositeOperation = 'source-over';
	}
	if (lk && lk.flash > 0) {
		c.fillStyle = `rgba(255, 252, 240, ${Math.min(0.92, lk.flash * 0.92)})`;
		c.fillRect(0, 0, w, h);
	}
	return { s, ox, oy, said: shot.lines.map((l) => l.text), cap: lk?.freeze ? lk.freeze.text : null, zoom };
}
/** fit the canvas to its box and hand back a clean context (null while it has no size) */
export function fitCanvas(cv: HTMLCanvasElement): { c: Ctx; w: number; h: number } | null {
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
	if (!w || !h) return null;
	if (cv.width !== w || cv.height !== h) {
		cv.width = w;
		cv.height = h;
	}
	const c = cv.getContext('2d');
	if (!c) return null;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.clearRect(0, 0, w, h);
	return { c, w, h };
}

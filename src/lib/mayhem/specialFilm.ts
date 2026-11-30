/**
 * The war-film frame shared by the full-screen Madness specials (car run, drift, Mad Arcade) and their cards
 * (ritningar/art-style/STILGUIDE.md, "Krigsfilm + Abscar", 2026-11-30). These specials draw the whole canvas and
 * `return` before the level's own grade in render(), so each one ends its frame with `gradeScreen` and then puts its
 * HUD on top in the letterbox bars (§7–8): Bahnschrift, `#d8d2c4` text, fire-gradient scores, slanted red → orange bars
 * with a thin yellow edge, dark panels with depth and a thin yellow glow edge, a helicopter silhouette with a faint
 * searchlight for the skies. Everything here works in canvas pixels unless it says otherwise.
 */
import { filmGrade, filmGrain } from './render.ts';
import { WF, WF_FONT } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

/** the grade (teal shadows, warm light from the left, vignette) + the film grain over the whole canvas; `moving` false = still grain */
export function gradeScreen(c: Ctx, pw: number, ph: number, moving: boolean) {
	c.setTransform(1, 0, 0, 1, 0, 0);
	filmGrade(c, pw, ph);
	filmGrain(c, pw, ph, moving);
}

/** black film bars top and bottom (`bar` px tall each) with the thin warm line where they meet the picture */
export function letterbox(c: Ctx, pw: number, ph: number, bar: number, bottom = bar) {
	c.fillStyle = WF.bar;
	c.fillRect(0, 0, pw, bar);
	c.fillRect(0, ph - bottom, pw, bottom);
	const l = Math.max(1, bar * 0.025);
	c.fillStyle = 'rgba(255,170,60,0.35)';
	c.fillRect(0, bar, pw, l);
	if (bottom > 0) c.fillRect(0, ph - bottom - l, pw, l);
}

/** the score colours: a fire gradient from the top of the letters down */
export function fireFill(c: Ctx, y: number, size: number): CanvasGradient {
	const g = c.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.2);
	g.addColorStop(0, WF.scoreTop);
	g.addColorStop(0.5, WF.scoreMid);
	g.addColorStop(1, WF.scoreBot);
	return g;
}

export interface WfTextOpts {
	align?: CanvasTextAlign;
	baseline?: CanvasTextBaseline;
	weight?: number;
	/** a soft orange glow (big call-outs and scores only: shadowBlur costs) */
	glow?: boolean | string;
	/** a soft dark drop shadow (default on): no black cartoon outline */
	shadow?: boolean;
	/** letter spacing in px (buttons / small caps) */
	spacing?: number;
}
/**
 * Text the war-film way: Bahnschrift, `fill` a colour or 'fire' (the score gradient), a soft dark drop shadow (and a
 * faint dark edge so it stays readable over a busy picture) instead of a thick black outline. `size` in px.
 */
export function wfText(c: Ctx, s: string, x: number, y: number, size: number, fill: string | CanvasGradient, o: WfTextOpts = {}) {
	c.save();
	c.font = `${o.weight ?? 700} ${size}px ${WF_FONT}`;
	c.textAlign = o.align ?? 'center';
	c.textBaseline = o.baseline ?? 'middle';
	if (o.spacing) (c as Ctx & { letterSpacing: string }).letterSpacing = `${o.spacing}px`;
	c.lineJoin = 'round';
	if (o.shadow !== false) {
		c.fillStyle = 'rgba(8,6,4,0.62)';
		c.fillText(s, x + size * 0.04, y + size * 0.07);
		c.lineWidth = Math.max(1, size * 0.07);
		c.strokeStyle = 'rgba(10,8,6,0.55)';
		c.strokeText(s, x, y);
	}
	if (o.glow) {
		c.shadowColor = typeof o.glow === 'string' ? o.glow : 'rgba(255,90,26,0.85)';
		c.shadowBlur = size * 0.45;
	}
	const mid = o.baseline === 'alphabetic' ? y - size * 0.35 : o.baseline === 'top' ? y + size * 0.5 : y;
	c.fillStyle = fill === 'fire' ? fireFill(c, mid + size * 0.3, size) : fill;
	c.fillText(s, x, y);
	c.restore();
}

/** a parallelogram leaning right (the slanted meters): x, y = top left of the box, `lean` = how far the top sits right */
function slant(c: Ctx, x: number, y: number, w: number, h: number, lean: number) {
	c.beginPath();
	c.moveTo(x + lean, y);
	c.lineTo(x + w + lean, y);
	c.lineTo(x + w, y + h);
	c.lineTo(x, y + h);
	c.closePath();
}
/**
 * The slanted meter (STILGUIDE §7, the health bar): a faint glass track with a thin yellow edge, filled `k` (0 … 1)
 * red → orange (or `from` → `to`) with a soft glow.
 */
export function slantBar(c: Ctx, x: number, y: number, w: number, h: number, k: number, from: string = WF.red, to: string = WF.redHot, glow = true) {
	const lean = h * 0.45;
	c.save();
	slant(c, x, y, w, h, lean);
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.fill();
	c.strokeStyle = 'rgba(255,196,60,0.8)';
	c.lineWidth = Math.max(0.75, h * 0.1);
	c.stroke();
	const kk = Math.max(0, Math.min(1, k));
	if (kk > 0) {
		const ins = Math.max(0.8, h * 0.14);
		slant(c, x + ins, y + ins, Math.max(0, (w - ins * 2) * kk), h - ins * 2, lean * ((h - ins * 2) / h));
		const g = c.createLinearGradient(x, 0, x + w, 0);
		g.addColorStop(0, from);
		g.addColorStop(1, to);
		c.fillStyle = g;
		if (glow) {
			c.shadowColor = 'rgba(255,58,20,0.8)';
			c.shadowBlur = h * 0.9;
		}
		c.fill();
		c.shadowBlur = 0;
		// a light lip on top of the fill
		c.fillStyle = 'rgba(255,235,190,0.35)';
		c.fillRect(x + ins + lean * 0.6, y + ins, Math.max(0, (w - ins * 2) * kk - lean), Math.max(0.6, h * 0.1));
	}
	c.restore();
}

/**
 * A war-film panel (STILGUIDE §7): dark muted olive-brown with depth (gradient, soft shadow, a light inner lip at the
 * top) and, for the important ones, the thin yellow glow edge. Never a flat box.
 */
export function wfPanel(c: Ctx, x: number, y: number, w: number, h: number, r: number, o: { edge?: boolean; alpha?: number; tint?: string } = {}) {
	const a = o.alpha ?? 0.94;
	c.save();
	// soft shadow under it (down and right, away from the light)
	c.shadowColor = 'rgba(4,3,2,0.6)';
	c.shadowBlur = Math.min(24, h * 0.25);
	c.shadowOffsetX = h * 0.03;
	c.shadowOffsetY = h * 0.06;
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	const g = c.createLinearGradient(x, y, x + w * 0.25, y + h);
	g.addColorStop(0, `rgba(54,55,44,${a})`);
	g.addColorStop(0.45, `rgba(32,33,27,${a})`);
	g.addColorStop(1, `rgba(16,17,14,${a})`);
	c.fillStyle = g;
	c.fill();
	c.restore();
	c.save();
	c.beginPath();
	c.roundRect(x, y, w, h, r);
	c.clip();
	if (o.tint) {
		const tg = c.createLinearGradient(x, y, x + w, y);
		tg.addColorStop(0, o.tint);
		tg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = tg;
		c.fillRect(x, y, w, h);
	}
	// warm light from the left on the panel, a teal cast on the right
	const lg = c.createLinearGradient(x, 0, x + w, 0);
	lg.addColorStop(0, 'rgba(255,200,140,0.1)');
	lg.addColorStop(0.5, 'rgba(255,200,140,0)');
	lg.addColorStop(1, 'rgba(29,58,66,0.18)');
	c.fillStyle = lg;
	c.fillRect(x, y, w, h);
	// the light inner lip along the top
	c.fillStyle = 'rgba(255,220,170,0.16)';
	c.fillRect(x, y, w, Math.max(1, h * 0.02));
	c.restore();
	c.save();
	c.beginPath();
	c.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
	if (o.edge !== false) {
		c.strokeStyle = 'rgba(255,196,60,0.75)';
		c.shadowColor = 'rgba(255,120,24,0.7)';
		c.shadowBlur = Math.max(3, h * 0.06);
		c.lineWidth = Math.max(1, h * 0.012);
	} else {
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 1;
	}
	c.stroke();
	c.restore();
}

/**
 * A helicopter in silhouette (the style sample's `heli`), facing right, body centre at (x, y), `s` px per unit,
 * with a faint searchlight cone ("screen") swinging down to `groundY`. `moving` false = rotor and beam stand still.
 */
export function heliSilhouette(c: Ctx, x: number, y: number, s: number, t: number, groundY: number, moving = true) {
	const tt = moving ? t : 0;
	// the searchlight first, so the body sits over its root
	c.save();
	c.globalCompositeOperation = 'screen';
	const sw = Math.sin(tt * 0.6) * 18 * s;
	const bm = c.createLinearGradient(x, y, x + sw, groundY);
	bm.addColorStop(0, 'rgba(255,240,210,0.22)');
	bm.addColorStop(1, 'rgba(255,240,210,0)');
	c.fillStyle = bm;
	c.beginPath();
	c.moveTo(x + 2 * s, y + 4 * s);
	c.lineTo(x + sw - 18 * s, groundY);
	c.lineTo(x + sw + 18 * s, groundY);
	c.closePath();
	c.fill();
	c.restore();
	c.save();
	c.translate(x, y);
	c.scale(s, s);
	c.fillStyle = '#161b1c';
	c.strokeStyle = '#161b1c';
	c.beginPath();
	c.ellipse(0, 0, 12, 4.6, 0, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.ellipse(7, 0.5, 5, 3.6, 0, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.moveTo(-9, -1.5);
	c.lineTo(-30, -2.5);
	c.lineTo(-30, -0.6);
	c.lineTo(-9, 2);
	c.closePath();
	c.fill();
	c.beginPath();
	c.moveTo(-29, -2);
	c.lineTo(-33, -8);
	c.lineTo(-30.5, -8);
	c.lineTo(-26, -2);
	c.closePath();
	c.fill();
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(-7, 7);
	c.lineTo(9, 7);
	c.moveTo(-4, 4);
	c.lineTo(-4, 7);
	c.moveTo(5, 4);
	c.lineTo(5, 7);
	c.stroke();
	c.fillRect(-1, -6.5, 2, 2.5);
	const sp = Math.abs(Math.sin(tt * 40));
	c.globalAlpha = 0.55;
	c.lineWidth = 0.9;
	c.beginPath();
	c.moveTo(-20 * (0.6 + sp * 0.4), -6.5);
	c.lineTo(20 * (0.6 + sp * 0.4), -6.5);
	c.stroke();
	c.beginPath();
	c.arc(-31, -3, 3, 0, Math.PI * 2);
	c.lineWidth = 0.4;
	c.stroke();
	c.restore();
}

/** a soft dusty smoke puff (tyre smoke, exhaust): warm grey-brown, radial, never a hard disc; a = 0 … 1 */
export function dustPuff(c: Ctx, x: number, y: number, r: number, a: number) {
	if (a <= 0.01 || r <= 0.5) return;
	const g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
	g.addColorStop(0, `rgba(150,140,124,${a})`);
	g.addColorStop(0.6, `rgba(120,112,100,${a * 0.45})`);
	g.addColorStop(1, 'rgba(110,104,94,0)');
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}

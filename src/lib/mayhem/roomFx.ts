/**
 * The war-film finish for the indoor specials that draw their own full screen (breach, loot rush, smoke-off, the
 * Mad Minis) and for the brawl (MadnessFight): the colour grade, film grain, letterbox bars and the canvas HUD bits
 * of STILGUIDE §7–8 (ritningar/art-style/STILGUIDE.md, chosen 2026-11-30). Our own copy of render.ts's
 * filmGrade / filmGrain (render.ts imports these modules, so importing back would be a circle), with the gradients
 * memoized per canvas so a frame only fills a few rects.
 */
import { WF, WF_FONT, alpha, memoGrad } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

let reduceQ: MediaQueryList | null | undefined;
/** false under reduced motion (the battery saver turns that on too): no grain jumps, sparks or smoke drift */
export function motionOK(): boolean {
	if (reduceQ === undefined) reduceQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
	return !reduceQ?.matches;
}

/**
 * STILGUIDE §8 in the current units (w × h): a teal tone in the shadows, warm light from the left, a dark vignette.
 * `vig` = how dark the corners get (the guide's 0.48).
 */
export function roomGrade(c: Ctx, w: number, h: number, vig = 0.48) {
	c.save();
	c.globalCompositeOperation = 'soft-light';
	c.fillStyle = 'rgba(30,90,105,0.38)';
	c.fillRect(0, 0, w, h);
	c.globalCompositeOperation = 'screen';
	c.fillStyle = memoGrad(c, `rg-warm-${w}`, () => {
		const g = c.createLinearGradient(0, 0, w, 0);
		g.addColorStop(0, 'rgba(255,170,90,0.14)');
		g.addColorStop(0.6, 'rgba(255,170,90,0)');
		return g;
	});
	c.fillRect(0, 0, w, h);
	c.restore();
	c.fillStyle = memoGrad(c, `rg-vig-${w}-${h}-${vig}`, () => {
		const g = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
		g.addColorStop(0, 'rgba(10,4,2,0)');
		g.addColorStop(1, `rgba(10,4,2,${vig})`);
		return g;
	});
	c.fillRect(0, 0, w, h);
}

let grainTile: HTMLCanvasElement | null | undefined;
const grainPats = new WeakMap<Ctx, CanvasPattern>();
/** film grain at 7 % over the whole canvas (device pixels); it jumps every frame unless motion is off */
export function roomGrain(c: Ctx, pw: number, ph: number, moving = motionOK()) {
	if (grainTile === undefined) {
		grainTile = null;
		if (typeof document !== 'undefined') {
			const cv = document.createElement('canvas');
			cv.width = cv.height = 256;
			const d = cv.getContext('2d');
			if (d) {
				const im = d.createImageData(256, 256);
				let seed = 9;
				for (let i = 0; i < im.data.length; i += 4) {
					seed = (seed * 16807) % 2147483647;
					const v = seed & 255;
					im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
					im.data[i + 3] = (seed >> 8) & 255;
				}
				d.putImageData(im, 0, 0);
				grainTile = cv;
			}
		}
	}
	if (!grainTile) return;
	let pat = grainPats.get(c);
	if (!pat) {
		const p = c.createPattern(grainTile, 'repeat');
		if (!p) return;
		grainPats.set(c, (pat = p));
	}
	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 0.07;
	const ox = moving ? Math.floor(Math.random() * 256) : 0, oy = moving ? Math.floor(Math.random() * 256) : 0;
	c.translate(ox, oy);
	c.fillStyle = pat;
	c.fillRect(-ox, -oy, pw, ph);
	c.restore();
}

/** the black film bars top and bottom (`bar` tall) with the thin warm line where they meet the picture */
export function letterbox(c: Ctx, w: number, h: number, bar: number) {
	c.fillStyle = WF.bar;
	c.fillRect(0, 0, w, bar);
	c.fillRect(0, h - bar, w, bar);
	c.fillStyle = 'rgba(255,170,60,0.35)';
	c.fillRect(0, bar, w, Math.max(0.4, bar * 0.03));
	c.fillRect(0, h - bar - Math.max(0.4, bar * 0.03), w, Math.max(0.4, bar * 0.03));
}

// ---------- HUD (STILGUIDE §7) ----------
/** plain HUD text in Bahnschrift, the guide's light grey-beige */
export function hudText(c: Ctx, s: string, x: number, y: number, size: number, col: string = WF.hudText, align: CanvasTextAlign = 'left', weight = 700) {
	c.font = `${weight} ${size}px ${WF_FONT}`;
	c.textAlign = align;
	c.fillStyle = col;
	c.fillText(s, x, y);
}

/** the score look: a fire gradient from the top (pale yellow → amber → red-orange) with a soft orange glow */
export function fireText(c: Ctx, s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', glow = true) {
	c.save();
	c.font = `800 ${size}px ${WF_FONT}`;
	c.textAlign = align;
	const mid = c.textBaseline === 'middle';
	c.fillStyle = memoGrad(c, `fire-${y}-${size}-${mid}`, () => {
		const g = mid ? c.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.4) : c.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
		g.addColorStop(0, WF.scoreTop);
		g.addColorStop(0.5, WF.scoreMid);
		g.addColorStop(1, WF.scoreBot);
		return g;
	});
	if (glow) {
		c.shadowColor = 'rgba(255,90,26,0.7)';
		c.shadowBlur = Math.max(2, size * 0.35);
	}
	c.fillText(s, x, y);
	c.restore();
}

/** the slanted outline every HUD plate / bar uses: a parallelogram leaning right by `sl` */
function slantPath(c: Ctx, x: number, y: number, w: number, h: number, sl: number) {
	c.beginPath();
	c.moveTo(x + sl, y);
	c.lineTo(x + w, y);
	c.lineTo(x + w - sl, y + h);
	c.lineTo(x, y + h);
	c.closePath();
}

/**
 * a dark gunmetal HUD plate: slanted, a vertical gradient, a lit inner top line and the thin yellow hot edge (soft
 * orange halo drawn as a wider faint stroke, not shadowBlur). `edge` 0 = no hot edge.
 */
export function hudPlate(c: Ctx, x: number, y: number, w: number, h: number, sl = h * 0.35, edge = 0.75) {
	c.fillStyle = 'rgba(0,0,0,0.35)';
	slantPath(c, x + 1, y + 1.5, w, h, sl);
	c.fill();
	slantPath(c, x, y, w, h, sl);
	c.fillStyle = memoGrad(c, `plate-${y}-${h}`, () => {
		const g = c.createLinearGradient(0, y, 0, y + h);
		g.addColorStop(0, 'rgba(58,52,40,0.92)');
		g.addColorStop(0.5, 'rgba(30,29,24,0.92)');
		g.addColorStop(1, 'rgba(16,16,13,0.94)');
		return g;
	});
	c.fill();
	if (edge > 0) {
		c.strokeStyle = `rgba(255,120,24,${edge * 0.22})`;
		c.lineWidth = Math.max(1.6, h * 0.12);
		c.stroke();
		c.strokeStyle = `rgba(255,196,60,${edge})`;
		c.lineWidth = Math.max(0.5, h * 0.035);
		c.stroke();
	}
	c.fillStyle = 'rgba(255,220,170,0.12)';
	c.fillRect(x + sl + 1, y + Math.max(0.6, h * 0.06), w - sl - 2, Math.max(0.5, h * 0.05));
}

/**
 * a slanted meter (health and the like): a dark track with the thin yellow edge, the fill a red → orange gradient
 * (or any two colours) with a soft glow, a lit top strip. k = 0 … 1.
 */
export function slantBar(c: Ctx, x: number, y: number, w: number, h: number, k: number, cols: [string, string] = [WF.red, WF.redHot], fromRight = false) {
	const sl = h * 0.8;
	slantPath(c, x, y, w, h, sl);
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.fill();
	c.strokeStyle = 'rgba(255,196,60,0.8)';
	c.lineWidth = Math.max(0.5, h * 0.09);
	c.stroke();
	k = Math.max(0, Math.min(1, k));
	if (k <= 0) return;
	const iw = (w - sl) * k + sl;
	const ix = fromRight ? x + w - iw : x;
	c.save();
	slantPath(c, x, y, w, h, sl);
	c.clip();
	c.fillStyle = memoGrad(c, `bar-${x}-${w}-${cols[0]}-${cols[1]}-${fromRight}`, () => {
		const g = c.createLinearGradient(fromRight ? x + w : x, 0, fromRight ? x : x + w, 0);
		g.addColorStop(0, cols[0]);
		g.addColorStop(1, cols[1]);
		return g;
	});
	c.shadowColor = alpha(cols[0], 0.8);
	c.shadowBlur = h * 0.9;
	c.fillRect(ix, y + h * 0.12, iw, h * 0.76);
	c.shadowBlur = 0;
	c.fillStyle = 'rgba(255,240,200,0.28)';
	c.fillRect(ix, y + h * 0.14, iw, h * 0.18);
	c.restore();
}

/** a soft rounded hint / label plate (darker than a HUD plate, faint warm edge) */
export function hintPlate(c: Ctx, x: number, y: number, w: number, h: number, edge = 'rgba(255,196,60,0.45)') {
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.beginPath();
	c.roundRect(x + 1, y + 1.5, w, h, h * 0.3);
	c.fill();
	c.beginPath();
	c.roundRect(x, y, w, h, h * 0.3);
	c.fillStyle = memoGrad(c, `hint-${y}-${h}`, () => {
		const g = c.createLinearGradient(0, y, 0, y + h);
		g.addColorStop(0, 'rgba(44,42,34,0.9)');
		g.addColorStop(1, 'rgba(14,15,12,0.92)');
		return g;
	});
	c.fill();
	c.strokeStyle = edge;
	c.lineWidth = Math.max(0.5, h * 0.05);
	c.stroke();
	c.fillStyle = 'rgba(255,220,170,0.1)';
	c.fillRect(x + h * 0.3, y + h * 0.08, w - h * 0.6, Math.max(0.5, h * 0.06));
}

export type BannerTone = 'win' | 'fail' | 'gold';
/**
 * the big result / title banner, war-film style: a long slanted gunmetal plate with the hot edge and a dark drop,
 * the words in the fire gradient (win / gold) or red-hot (fail), an optional line under them. Centred on (x, y),
 * scaled by k (pop-in). Units = the caller's (480 × 270 for the specials).
 */
export function wfBanner(c: Ctx, x: number, y: number, text: string, sub: string, tone: BannerTone, k = 1, size = 21, half = 152) {
	if (k <= 0) return;
	c.save();
	c.translate(x, y);
	c.scale(k, k);
	c.rotate(-0.03);
	const h = sub ? size * 2.1 : size * 1.6;
	const top = -size * 1.05;
	// the dark drop + the plate
	c.fillStyle = 'rgba(0,0,0,0.45)';
	slantPath(c, -half + 3, top + 4, half * 2, h, size * 0.5);
	c.fill();
	slantPath(c, -half, top, half * 2, h, size * 0.5);
	c.fillStyle = memoGrad(c, `ban-${size}-${sub ? 1 : 0}-${tone}`, () => {
		const g = c.createLinearGradient(0, top, 0, top + h);
		const lit = tone === 'fail' ? ['#4a2a22', '#24140f', '#120a08'] : ['#4a3f2c', '#25221a', '#11110d'];
		g.addColorStop(0, lit[0]);
		g.addColorStop(0.55, lit[1]);
		g.addColorStop(1, lit[2]);
		return g;
	});
	c.fill();
	c.strokeStyle = 'rgba(255,120,24,0.25)';
	c.lineWidth = 3;
	c.stroke();
	c.strokeStyle = tone === 'fail' ? 'rgba(255,110,60,0.9)' : 'rgba(255,196,60,0.9)';
	c.lineWidth = 1;
	c.stroke();
	// warm light from the left across the plate
	c.fillStyle = memoGrad(c, `ban-l-${half}`, () => {
		const g = c.createLinearGradient(-half, 0, half, 0);
		g.addColorStop(0, 'rgba(255,190,120,0.14)');
		g.addColorStop(0.5, 'rgba(255,190,120,0)');
		g.addColorStop(1, 'rgba(29,58,66,0.2)');
		return g;
	});
	slantPath(c, -half, top, half * 2, h, size * 0.5);
	c.fill();
	const ty = sub ? top + size * 1.05 : top + size * 1.12;
	c.font = `800 ${size}px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.fillText(text, 1, ty + 1.5);
	c.fillStyle = memoGrad(c, `ban-t-${size}-${tone}-${ty}`, () => {
		const g = c.createLinearGradient(0, ty - size * 0.8, 0, ty + size * 0.1);
		if (tone === 'fail') {
			g.addColorStop(0, '#ffe0c8');
			g.addColorStop(0.5, '#ff7a4a');
			g.addColorStop(1, '#c41e10');
		} else {
			g.addColorStop(0, WF.scoreTop);
			g.addColorStop(0.5, WF.scoreMid);
			g.addColorStop(1, WF.scoreBot);
		}
		return g;
	});
	c.shadowColor = tone === 'fail' ? 'rgba(255,50,20,0.6)' : 'rgba(255,90,26,0.65)';
	c.shadowBlur = size * 0.45;
	c.fillText(text, 0, ty);
	c.shadowBlur = 0;
	if (sub) {
		c.font = `700 ${Math.round(size * 0.4)}px ${WF_FONT}`;
		c.fillStyle = WF.hudText;
		c.fillText(sub, 0, ty + size * 0.72);
	}
	c.restore();
}

/** a small square spark burst at (x, y): yellow when new → orange as it dies; k = 0 … 1 of its life */
export function sparkBurst(c: Ctx, x: number, y: number, k: number, n: number, spread: number, seed = 1, size = 1.4) {
	if (k >= 1) return;
	for (let i = 0; i < n; i++) {
		const a = i * 2.39996 + seed;
		const d = spread * k * (0.55 + ((i * 37 + seed * 13) % 10) / 20);
		c.globalAlpha = (1 - k) * 0.95;
		c.fillStyle = k < 0.45 ? WF.sparkNew : WF.sparkOld;
		const s = size * (1 - k * 0.5);
		c.fillRect(x + Math.cos(a) * d - s / 2, y + Math.sin(a) * d - s / 2 + k * k * spread * 0.4, s, s);
	}
	c.globalAlpha = 1;
}

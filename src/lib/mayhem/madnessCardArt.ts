/**
 * The MADNESS BAR FULL title card (2026-11-29), screen units (vw × vh), t = seconds into it, about 1.5 s (2.1 s until 2026-12-01). A flash, black
 * bars slam in, a tilted band with the two lines, and something tears across the whole screen. Since the second
 * round (the user: "lite olika animationer, lite olika texter … bilen kan vi behålla till driftingen och highway
 * run") the look follows the special that comes next (madnessCard.ts): the car only before the driving ones; a
 * spinning six-shooter in the dust before the duels; a bouncing burger and a burger rain before the food ones; a giant
 * holk in green smoke before the haze ones; hazard stripes, a countdown and a blast before the breach; three of the
 * squad on parachutes; slot reels landing 7 7 7; a gunship with a searchlight; green code rain and glitchy letters
 * before the hack. All drawings our own.
 * War-film look (2026-11-30, STILGUIDE.md): a big reward card. The band is a dark war-film panel with depth (a
 * gradient lit from the upper left, a soft shadow, a light inner lip, slow faint stripes) and the thin yellow glow
 * edge; the top line is in the fire gradient, the second line in the style's own muted colour; film bars with the warm
 * line; warm flash; the things crossing are shaded from the left (dusty smoke, real fire, olive parachutes, the
 * gunship as a silhouette with its searchlight). Each style keeps its own tint so you can still tell them apart.
 */
import { drawBigBurger } from './carRunArt.ts';
import { DRIFT_RIDE, RIDE_SCALE, drawRideArriving } from './rideArt.ts';
import { drawSedanSide, SEDAN_HALF } from './sedanArt.ts';
import { cardWords, type CardStyle } from './madnessCard.ts';
import { drawRevolver } from './showdownArt.ts';
import { fireGlow, flame, memoGrad, sideGrad, smokeBall, WF, WF_FONT } from './warfilm.ts';
import { dustPuff, fireFill, heliSilhouette, wfPanel, wfText } from './specialFilm.ts';

type Ctx = CanvasRenderingContext2D;

/*
 * GPT-painted (2026-12-01, the user: "göra om den med GPT … ska vara ganska snabb … någon liten snabb jingle"): the
 * four headlines in the title logo's chrome-and-fire style and a riveted steel plate for the band, from
 * ritningar/till-designer/26-madness-bar-full (trimmed to assets/mayhem/card/*.webp). The hack card keeps its own green
 * code look. Until the pictures have loaded (or in Node tests, where import.meta.glob doesn't exist) the old drawn band
 * and text are the fallback.
 */
let CARD_FILES: Record<string, string> = {};
try {
	CARD_FILES = import.meta.glob('../assets/mayhem/card/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	CARD_FILES = {};
}
const CARD_URLS = new Map<string, string>(Object.entries(CARD_FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const cardImgs = new Map<string, HTMLImageElement>();
function cardPic(name: string): HTMLImageElement | null {
	const url = CARD_URLS.get(name);
	if (!url || typeof Image === 'undefined') return null;
	let img = cardImgs.get(name);
	if (!img) {
		img = new Image();
		img.decoding = 'async';
		img.src = url;
		cardImgs.set(name, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}
/** start loading the card's pictures (render.ts calls it every frame; cheap once they're in) */
export function warmCard() {
	if (cardImgs.size < CARD_URLS.size) for (const k of CARD_URLS.keys()) cardPic(k);
}
/** which painted headline goes with which line of CARD_HEADS */
const HEAD_PIC: Readonly<Record<string, string>> = {
	'MADNESS BAR FULL': 'head-1',
	'MADNESS MAXED OUT': 'head-2',
	'THE BAR IS FULL': 'head-3',
	'MAXIMUM MADNESS': 'head-4'
};
/** the steel plate tinted a little toward the style's colour, cached per style and size */
const plates = new Map<string, HTMLCanvasElement>();
function tintedPlate(img: HTMLImageElement, style: CardStyle, w: number, h: number, px: number): HTMLCanvasElement | null {
	if (typeof document === 'undefined') return null;
	const W = Math.max(1, Math.round(w * px)), H = Math.max(1, Math.round(h * px));
	const key = style + ':' + W + 'x' + H;
	let cv = plates.get(key);
	if (cv) return cv;
	cv = document.createElement('canvas');
	cv.width = W;
	cv.height = H;
	const g = cv.getContext('2d');
	if (!g) return null;
	// three slices: the riveted ends keep their shape, the plain middle stretches
	const sw = img.naturalWidth, sh = img.naturalHeight, cap = Math.round(sw * 0.085), dcap = Math.min(W / 2, cap * (H / sh));
	g.imageSmoothingQuality = 'high';
	g.drawImage(img, 0, 0, cap, sh, 0, 0, dcap, H);
	g.drawImage(img, cap, 0, sw - cap * 2, sh, dcap, 0, W - dcap * 2, H);
	g.drawImage(img, sw - cap, 0, cap, sh, W - dcap, 0, dcap, H);
	g.globalCompositeOperation = 'source-atop';
	g.globalAlpha = 0.28;
	g.fillStyle = PAL[style].band;
	g.fillRect(0, 0, W, H);
	plates.set(key, cv);
	return cv;
}

type Pal = { tint: string; band: string; band2: string; stripe: string; ink: string; flash: string };
const PAL: Record<CardStyle, Pal> = {
	road: { tint: 'rgba(22,14,8,0.6)', band: '#4a3426', band2: '#1c1410', stripe: 'rgba(255,170,60,0.07)', ink: '#e8c27a', flash: '#ffe0b0' },
	west: { tint: 'rgba(60,36,14,0.58)', band: '#5a3e24', band2: '#22160c', stripe: 'rgba(255,210,150,0.07)', ink: '#ecd09a', flash: '#ffe2b8' },
	food: { tint: 'rgba(46,24,8,0.55)', band: '#5a3a1e', band2: '#22140a', stripe: 'rgba(255,200,120,0.08)', ink: '#f2cc86', flash: '#ffe6c0' },
	haze: { tint: 'rgba(16,34,20,0.6)', band: '#304634', band2: '#101a12', stripe: 'rgba(190,230,160,0.07)', ink: '#bedca4', flash: '#e0f0d0' },
	breach: { tint: 'rgba(30,22,8,0.6)', band: '#30302a', band2: '#121210', stripe: 'rgba(200,160,58,0.9)', ink: '#e2ba52', flash: '#ffdca0' },
	squad: { tint: 'rgba(16,22,14,0.6)', band: '#444a34', band2: '#181a12', stripe: 'rgba(220,210,160,0.06)', ink: '#ddd4aa', flash: '#f0ead8' },
	casino: { tint: 'rgba(30,12,28,0.6)', band: '#46283e', band2: '#180c16', stripe: 'rgba(232,184,74,0.08)', ink: '#e8c27a', flash: '#ffe6b8' },
	air: { tint: 'rgba(10,18,26,0.62)', band: '#2c3a42', band2: '#0e1418', stripe: 'rgba(170,200,215,0.06)', ink: '#bcd2dc', flash: '#e4eef2' },
	hack: { tint: 'rgba(0,12,4,0.78)', band: '#0c2214', band2: '#030a05', stripe: 'rgba(40,255,120,0.12)', ink: '#4aff8a', flash: '#9affc0' }
};

/** a small stable pseudo-random number for index i (so drawings don't flicker between frames) */
const hash = (i: number) => {
	const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};

/**
 * `kind` = the special coming next (Mayhem.nextSpecial), `n` = how many times the bar has filled before
 * (Mayhem.madnessFills): picks the look and the lines.
 */
export function drawMadnessCard(c: Ctx, t: number, vw: number, vh: number, total: number, shake: boolean, kind: string | null, n = 0) {
	const { style, head, line } = cardWords(kind, n);
	const P = PAL[style];
	const px = c.getTransform().a || 1; // device px per screen unit (shadowBlur ignores the transform)
	const fadeOut = Math.max(0, Math.min(1, (total - t) / 0.25));
	const shaking = shake && t < 1.1;
	const sx = shaking ? (Math.random() - 0.5) * 4 : 0;
	const sy = shaking ? (Math.random() - 0.5) * 4 : 0;
	c.save();
	c.globalAlpha = fadeOut;
	c.fillStyle = P.tint;
	c.fillRect(0, 0, vw, vh);
	behind(c, style, t, vw, vh, shake);
	// No film bars of our own any more (QA 2026-11-30: the page's letterbox HUD stays on during the card, so ours
	// stacked under it and blacked out a quarter of the screen). A soft dark shade closes in from the top and the
	// bottom instead, which reads as a frame with or without the page's bars. `bar` stays as the ground line the
	// crossing things run along (the old bar's edge, 17 % up from the bottom).
	const bar = vh * 0.17;
	const close = Math.min(1, t / 0.18);
	c.save();
	c.globalAlpha *= close;
	c.fillStyle = memoGrad(c, `card-edge-${vh}`, () => {
		const e = c.createLinearGradient(0, 0, 0, vh);
		e.addColorStop(0, 'rgba(5,6,6,0.72)');
		e.addColorStop(0.2, 'rgba(5,6,6,0)');
		e.addColorStop(0.8, 'rgba(5,6,6,0)');
		e.addColorStop(1, 'rgba(5,6,6,0.72)');
		return e;
	});
	c.fillRect(0, 0, vw, vh);
	c.restore();
	// the tilted band: a dark war-film panel with depth, faint moving stripes, the thin yellow glow edge
	c.save();
	c.translate(vw / 2 + sx, vh / 2 + sy);
	c.rotate(style === 'west' ? 0.05 : style === 'hack' ? 0 : -0.08);
	const plateImg = style === 'hack' ? null : cardPic('band');
	const headImg = style === 'hack' ? null : cardPic(HEAD_PIC[head] ?? '');
	const bw = Math.min(1, t / 0.16);
	const bh = 120;
	if (plateImg) {
		// the painted steel plate (GPT), sliding open from the middle; the breach keeps its hazard tape on the edges
		const pw = Math.min(vw * 0.94, 760), ph = 150;
		const plate = tintedPlate(plateImg, style, pw, ph, px);
		if (plate) {
			c.save();
			c.shadowColor = 'rgba(4,3,2,0.7)';
			c.shadowBlur = 16 * px;
			c.shadowOffsetY = 7 * px;
			c.shadowOffsetX = 3 * px;
			c.drawImage(plate, (-pw / 2) * bw, -ph / 2, pw * bw, ph);
			c.restore();
		}
		if (style === 'breach') {
			c.save();
			c.beginPath();
			c.rect((-pw / 2 + 40) * bw, -ph / 2, (pw - 80) * bw, ph);
			c.clip();
			c.fillStyle = P.stripe;
			const off = (t * 120) % 48;
			for (const yy of [-ph / 2 + 22, ph / 2 - 34]) {
				for (let x = -pw / 2 - 48; x < pw / 2 + 48; x += 48) {
					c.beginPath();
					c.moveTo(x + off, yy);
					c.lineTo(x + off + 24, yy);
					c.lineTo(x + off + 10, yy + 12);
					c.lineTo(x + off - 14, yy + 12);
					c.fill();
				}
			}
			c.restore();
		}
	} else {
		c.save();
		c.beginPath();
		c.rect(-vw * 0.7 * bw, -bh / 2 - 14, vw * 1.4 * bw, bh + 28);
		c.clip();
		// a soft shadow under the band (down and right, away from the light)
		c.save();
		c.shadowColor = 'rgba(4,3,2,0.7)';
		c.shadowBlur = 14 * px;
		c.shadowOffsetY = 6 * px;
		c.shadowOffsetX = 3 * px;
		const g = c.createLinearGradient(-vw * 0.3, -bh / 2, vw * 0.2, bh / 2);
		g.addColorStop(0, P.band);
		g.addColorStop(0.55, P.band2);
		g.addColorStop(1, P.band2);
		c.fillStyle = g;
		c.fillRect(-vw, -bh / 2, vw * 2, bh);
		c.restore();
		// warm light from the left across the band, teal on the right
		const lg = c.createLinearGradient(-vw / 2, 0, vw / 2, 0);
		lg.addColorStop(0, 'rgba(255,200,140,0.12)');
		lg.addColorStop(0.5, 'rgba(255,200,140,0)');
		lg.addColorStop(1, 'rgba(29,58,66,0.25)');
		c.fillStyle = lg;
		c.fillRect(-vw, -bh / 2, vw * 2, bh);
		c.fillStyle = P.stripe;
		if (style === 'breach') {
			// worn black-and-yellow hazard tape along both edges
			const off = (t * 120) % 48;
			for (const yy of [-bh / 2, bh / 2 - 14]) {
				for (let x = -vw - 48; x < vw + 48; x += 48) {
					c.beginPath();
					c.moveTo(x + off, yy);
					c.lineTo(x + off + 24, yy);
					c.lineTo(x + off + 10, yy + 14);
					c.lineTo(x + off - 14, yy + 14);
					c.fill();
				}
			}
		} else if (style === 'hack') {
			// scanlines
			for (let y = -bh / 2; y < bh / 2; y += 3) c.fillRect(-vw, y, vw * 2, 1);
		} else {
			const off = (t * 120) % 40;
			for (let x = -vw - 40; x < vw + 40; x += 40) {
				c.beginPath();
				c.moveTo(x + off, -bh / 2);
				c.lineTo(x + off + 20, -bh / 2);
				c.lineTo(x + off - 10, bh / 2);
				c.lineTo(x + off - 30, bh / 2);
				c.fill();
			}
		}
		// the light inner lip under the top edge, a darker one over the bottom edge
		c.fillStyle = 'rgba(255,220,170,0.16)';
		c.fillRect(-vw, -bh / 2 + 2.5, vw * 2, 1.2);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.fillRect(-vw, bh / 2 - 4, vw * 2, 1.5);
		// the thin yellow glow edge (top and bottom)
		c.save();
		c.fillStyle = style === 'hack' ? 'rgba(74,255,138,0.85)' : 'rgba(255,196,60,0.85)';
		c.shadowColor = style === 'hack' ? 'rgba(40,255,120,0.8)' : 'rgba(255,120,24,0.85)';
		c.shadowBlur = 6 * px;
		c.fillRect(-vw, -bh / 2, vw * 2, 1.4);
		c.fillRect(-vw, bh / 2 - 1.4, vw * 2, 1.4);
		c.restore();
		c.restore();
	}
	// the words: slam in big, settle (the hack: typed out and glitching instead)
	const slam = (txt: string, y: number, size: number, from: number, fill: string, fire: boolean) => {
		if (t < from) return;
		const k = Math.min(1, (t - from) / 0.14);
		const sc = 2.6 - 1.6 * k;
		c.save();
		c.translate(0, y);
		c.scale(sc, sc);
		c.globalAlpha = fadeOut * k;
		wfText(c, txt, 0, 0, size, fire ? 'fire' : fill, { weight: 800, glow: fire ? 'rgba(255,90,26,0.8)' : false, spacing: size * 0.03 });
		c.restore();
	};
	if (style === 'hack') {
		glitch(c, head, -22, 32, 0.06, t, '#d8ffe6', fadeOut);
		glitch(c, line, 26, 28, 0.32, t, P.ink, fadeOut);
	} else {
		if (headImg) {
			// the painted headline slams in big and settles, sticking out over the plate's top edge
			if (t >= 0.06) {
				const k = Math.min(1, (t - 0.06) / 0.14);
				const sc = 2.6 - 1.6 * k;
				const hw = Math.min(vw * 0.86, 640), hh = (hw * headImg.naturalHeight) / headImg.naturalWidth;
				c.save();
				c.translate(0, -30);
				c.scale(sc, sc);
				c.globalAlpha = fadeOut * k;
				c.drawImage(headImg, -hw / 2, -hh / 2, hw, hh);
				c.restore();
			}
		} else slam(head, -22, 36, 0.06, '', true);
		const wob = t > 0.4 ? Math.sin(t * 40) * 1.5 : 0;
		c.rotate(wob * 0.01);
		slam(line, headImg ? 38 : 26, 28, 0.32, P.ink, false);
	}
	c.restore();
	// the thing that tears across the screen
	const ct = (t - 0.45) / 0.8;
	across(c, style, t, ct, vw, vh, bar, kind, px);
	// the first flash (warm)
	if (t < 0.16) {
		c.globalAlpha = (1 - t / 0.16) * 0.8 * fadeOut;
		c.fillStyle = P.flash;
		c.fillRect(0, 0, vw, vh);
	}
	c.restore();
}

/** what happens behind the band */
function behind(c: Ctx, style: CardStyle, t: number, vw: number, vh: number, moving: boolean) {
	if (style === 'hack') {
		// green code rain
		c.font = '700 10px Consolas, monospace';
		c.textAlign = 'center';
		for (let i = 0; i < 40; i++) {
			const x = (i + 0.5) * (vw / 40);
			const speed = 90 + hash(i) * 160;
			const head = ((t * speed + hash(i + 50) * vh) % (vh + 80)) - 40;
			for (let k = 0; k < 8; k++) {
				const y = head - k * 11;
				if (y < -10 || y > vh + 10) continue;
				c.fillStyle = k === 0 ? 'rgba(200,255,220,0.9)' : `rgba(40,255,120,${0.55 - k * 0.06})`;
				c.fillText(String.fromCharCode(0x30 + Math.floor(hash(i * 9 + k + Math.floor(t * 12)) * 42)), x, y);
			}
		}
	} else if (style === 'west') {
		// the low sun on the left and drifting dust
		const sun = c.createRadialGradient(vw * 0.2, vh * 0.34, 4, vw * 0.2, vh * 0.34, 110);
		sun.addColorStop(0, 'rgba(255,220,160,0.55)');
		sun.addColorStop(1, 'rgba(255,170,80,0)');
		c.fillStyle = sun;
		c.fillRect(0, 0, vw, vh);
		for (let i = 0; i < 18; i++) {
			const x = (hash(i) * vw + t * (60 + hash(i + 7) * 80)) % vw;
			c.fillStyle = `rgba(220,190,140,${0.18 + hash(i + 5) * 0.2})`;
			c.fillRect(x, vh * (0.2 + hash(i + 3) * 0.7), 1 + hash(i + 9) * 2, 1 + hash(i + 9) * 2);
		}
	} else if (style === 'food') {
		// burgers rain from the top, behind the band
		for (let i = 0; i < 9; i++) {
			const y = ((t - 0.3 - hash(i) * 0.6) * 260) % (vh + 60);
			if (t < 0.3 + hash(i) * 0.6) continue;
			c.save();
			c.translate(vw * (0.06 + 0.11 * i), y - 30);
			c.scale(0.7, 0.7);
			drawBigBurger(c, t * 3 + i);
			c.restore();
		}
	} else if (style === 'casino') {
		// warm marquee bulbs round the edge, chasing
		const step = 18;
		for (let x = 6, i = 0; x < vw; x += step, i++) {
			for (const y of [vh * 0.2, vh * 0.8]) {
				const on = (i + Math.floor(t * 10)) % 3 === 0;
				if (on) fireGlow(c, x, y, 8, 0.35);
				c.fillStyle = on ? '#ffe2a0' : 'rgba(200,150,60,0.35)';
				c.beginPath();
				c.arc(x, y, 2.6, 0, Math.PI * 2);
				c.fill();
			}
		}
	} else if (style === 'haze') {
		// soft green-grey smoke rolling in from both sides
		for (let i = 0; i < 12; i++) {
			const side = i % 2 ? 1 : -1;
			const k = Math.min(1, t / 1.2);
			const x = vw / 2 + side * (vw * 0.75 - k * vw * (0.25 + hash(i) * 0.3));
			smokeBall(c, x + (moving ? Math.sin(t * 2 + i) * 10 : 0), vh * hash(i + 11), 40 + hash(i + 2) * 50, 0.35 + hash(i + 4) * 0.2, [120, 150, 110]);
		}
	} else if (style === 'air') {
		// a warm searchlight sweeping up from below
		const a = Math.sin(t * 2.2) * 0.6 - Math.PI / 2;
		c.save();
		c.globalCompositeOperation = 'screen';
		c.translate(vw * 0.5, vh + 10);
		c.rotate(a + Math.PI / 2);
		const g = c.createLinearGradient(0, 0, 0, -vh * 1.2);
		g.addColorStop(0, 'rgba(255,236,200,0.3)');
		g.addColorStop(1, 'rgba(255,236,200,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(-6, 0);
		c.lineTo(-60, -vh * 1.2);
		c.lineTo(60, -vh * 1.2);
		c.lineTo(6, 0);
		c.fill();
		c.restore();
	}
}

/** typed out letter by letter, with a red/cyan split that jumps now and then */
function glitch(c: Ctx, txt: string, y: number, size: number, from: number, t: number, fill: string, fade: number) {
	if (t < from) return;
	const shown = txt.slice(0, Math.min(txt.length, Math.floor((t - from) / 0.03) + 1));
	const jump = Math.floor(t * 14) % 5 === 0 ? 4 : 1.5;
	c.save();
	c.translate(0, y);
	c.font = `900 ${size}px Consolas, ${WF_FONT}, monospace`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.globalAlpha = fade * 0.7;
	c.fillStyle = '#ff2a4a';
	c.fillText(shown, -jump, 0);
	c.fillStyle = '#2af0ff';
	c.fillText(shown, jump, 0);
	c.globalAlpha = fade;
	c.fillStyle = fill;
	c.fillText(shown, 0, 0);
	// a slice of the line shifted sideways
	if (Math.floor(t * 9) % 4 === 1) {
		c.fillStyle = 'rgba(0,20,8,0.9)';
		c.fillRect(-160, -3, 320, 3);
	}
	c.restore();
}

/** the big thing crossing the screen; ct = 0 … 1 (and a bit) while it crosses */
function across(c: Ctx, style: CardStyle, t: number, ct: number, vw: number, vh: number, bar: number, kind: string | null, px: number) {
	if (style === 'road') {
		if (ct <= 0 || ct >= 1.2) return;
		// the car run: the boxy sedan you'll ride in (sedanArt.ts); the drift run: the GPT drift coupé (rideArt DRIFT_RIDE)
		const sedan = kind === 'car';
		const sc = 1.55;
		// the drift coupé (a GPT-painted car, 2026-12-01) as long as the sedan
		const dsize = (SEDAN_HALF * sc) / ((DRIFT_RIDE.model.length / 2) * RIDE_SCALE);
		const half = SEDAN_HALF * sc;
		const x = -half + (vw + half * 2) * ct;
		const y = vh - bar + 4;
		const back = sedan ? half - 170 : 0;
		speedLines(c, x - back, y);
		exhaustFire(c, x - back, y, t);
		if (sedan) drawSedanSide(c, x, y, t, true, sc);
		else {
drawRideArriving(c, DRIFT_RIDE, x, y, t, true, dsize);
		}
	} else if (style === 'west') {
		if (ct <= 0 || ct >= 1.2) return;
		// the six-shooter spins across, a tumbleweed bounces along the bottom
		const x = -200 + (vw + 400) * ct;
		c.save();
		c.translate(x, vh - bar - 8);
		c.scale(1.7, 1.7);
		drawRevolver(c, t * 9);
		c.restore();
		const tx = vw + 60 - (vw + 160) * Math.min(1.2, (t - 0.3) / 0.9);
		const ty = vh - bar - 14 - Math.abs(Math.sin(t * 7)) * 22;
		tumbleweed(c, tx, ty, -t * 8);
	} else if (style === 'food') {
		// the giant burger bounces across (the rain falls behind the band)
		if (ct <= 0 || ct >= 1.2) return;
		const x = -200 + (vw + 400) * ct;
		const y = vh - bar - Math.abs(Math.sin(ct * 9)) * 60;
		c.save();
		c.translate(x, y);
		c.scale(3, 3);
		drawBigBurger(c, ct * 6);
		c.restore();
	} else if (style === 'haze') {
		if (ct <= 0 || ct >= 1.25) return;
		const x = -220 + (vw + 440) * ct;
		const y = vh * 0.78 + Math.sin(t * 4) * 8;
		// a trail of soft smoke behind it
		for (let i = 0; i < 9; i++) smokeBall(c, x - 40 - i * 24, y - 6 - Math.sin(t * 5 + i) * 6 - i * 2, 12 + i * 3.5, 0.5 - i * 0.045, [170, 190, 160]);
		bigHolk(c, x, y, t);
	} else if (style === 'breach') {
		// a countdown slams in at the side, then the blast
		const n = 3 - Math.floor((t - 0.35) / 0.25);
		if (t > 0.35 && n >= 1) {
			const k = ((t - 0.35) % 0.25) / 0.25;
			c.save();
			c.translate(vw * 0.9, vh * 0.24);
			c.scale(1.6 - k * 0.6, 1.6 - k * 0.6);
			c.globalAlpha *= 1 - k * 0.5;
			wfText(c, String(n), 0, 0, 40, 'fire', { weight: 800, glow: true });
			c.restore();
		}
		const b = (t - 1.1) / 0.35;
		if (b > 0 && b < 1.2) {
			const r = 30 + b * vw * 0.6;
			const g = c.createRadialGradient(vw / 2, vh / 2, 0, vw / 2, vh / 2, r);
			g.addColorStop(0, `rgba(255,236,170,${0.9 - b * 0.6})`);
			g.addColorStop(0.4, `rgba(255,138,26,${0.7 - b * 0.5})`);
			g.addColorStop(1, 'rgba(120,40,10,0)');
			c.fillStyle = g;
			c.fillRect(0, 0, vw, vh);
		}
	} else if (style === 'squad') {
		// three of the squad float down under parachutes, staggered
		for (let i = 0; i < 3; i++) {
			const k = (t - 0.5 - i * 0.18) / 1.3;
			if (k <= 0) continue;
			const x = vw * (0.2 + i * 0.3) + Math.sin(t * 2 + i) * 10;
			const y = -50 + Math.min(1, k) * (vh * 0.62);
			parachute(c, x, y, Math.sin(t * 2 + i) * 0.12, i);
		}
	} else if (style === 'casino') {
		// three reels spin, then stop on 7 one after another; coins fly at the end
		const w = 46;
		wfPanel(c, vw / 2 - w * 1.5 - 14, vh * 0.2 - 32, w * 3 + 28, 64, 6);
		for (let i = 0; i < 3; i++) {
			const x = vw / 2 + (i - 1) * (w + 8);
			const y = vh * 0.2;
			const stop = 0.6 + i * 0.15;
			const rg = c.createLinearGradient(0, y - 26, 0, y + 26);
			rg.addColorStop(0, '#9a927e');
			rg.addColorStop(0.3, '#e8dec6');
			rg.addColorStop(0.7, '#e2d6bc');
			rg.addColorStop(1, '#8a826e');
			c.fillStyle = rg;
			c.fillRect(x - w / 2, y - 26, w, 52);
			c.save();
			c.beginPath();
			c.rect(x - w / 2, y - 26, w, 52);
			c.clip();
			c.font = `800 34px ${WF_FONT}`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			if (t < stop) {
				const syms = ['7', '$', '♥', '★', 'B'];
				const off = (t * 900 + i * 40) % 52;
				for (let k = -1; k < 2; k++) {
					c.fillStyle = k === 0 ? '#a8241c' : '#5a3a52';
					c.fillText(syms[(Math.floor(t * 17) + k + i + 5) % syms.length], x, y + k * 52 + off - 26);
				}
			} else {
				const bounce = Math.max(0, 1 - (t - stop) / 0.15) * 8;
				c.fillStyle = fireFill(c, y + bounce + 10, 34);
				c.fillText('7', x, y + bounce);
			}
			c.restore();
			c.strokeStyle = 'rgba(255,196,60,0.75)';
			c.lineWidth = 1;
			c.strokeRect(x - w / 2, y - 26, w, 52);
		}
		if (t > 1.0) {
			for (let i = 0; i < 16; i++) {
				const k = t - 1.0;
				const a = hash(i) * Math.PI * 2;
				const x = vw / 2 + Math.cos(a) * k * (180 + hash(i + 3) * 200);
				const y = vh * 0.2 + Math.sin(a) * k * 120 + k * k * 300;
				c.fillStyle = sideGrad(c, x - 5, x + 5, WF.gold);
				c.beginPath();
				c.ellipse(x, y, 5 * Math.abs(Math.cos(t * 10 + i)) + 1, 5, 0, 0, Math.PI * 2);
				c.fill();
			}
		}
	} else if (style === 'air') {
		if (ct <= -0.2 || ct >= 1.3) return;
		const x = vw + 200 - (vw + 400) * ct;
		gunship(c, x, vh * 0.2 + Math.sin(t * 3) * 6, t, vh);
	} else if (style === 'hack') {
		// a progress bar fills under the band
		const k = Math.max(0, Math.min(1, (t - 0.3) / 0.85));
		const w = vw * 0.5;
		c.strokeStyle = '#28ff78';
		c.lineWidth = 2;
		c.strokeRect(vw / 2 - w / 2, vh * 0.8, w, 10);
		c.fillStyle = '#28ff78';
		c.fillRect(vw / 2 - w / 2 + 2, vh * 0.8 + 2, (w - 4) * k, 6);
		c.font = '700 10px Consolas, monospace';
		c.textAlign = 'center';
		c.fillText(k < 1 ? `INJECTING MADNESS… ${Math.floor(k * 100)}%` : 'ROOT ACCESS: YOU', vw / 2, vh * 0.8 - 6);
	}
	void px;
}

function speedLines(c: Ctx, x: number, y: number) {
	c.strokeStyle = 'rgba(230,210,180,0.4)';
	c.lineWidth = 1.6;
	for (let i = 0; i < 9; i++) {
		const ly = y - 20 - i * 12;
		const len = 60 + ((i * 37) % 80);
		c.beginPath();
		c.moveTo(x - 170 - len - i * 14, ly);
		c.lineTo(x - 150 - i * 14, ly);
		c.stroke();
	}
}

/** dust and a short fire tongue trailing the car */
function exhaustFire(c: Ctx, x: number, y: number, t: number) {
	for (let i = 0; i < 5; i++) dustPuff(c, x - 175 - i * 26, y - 18 - i * 5, 16 + i * 7, 0.45 - i * 0.07);
	fireGlow(c, x - 160, y - 22, 40, 0.4);
	c.save();
	c.translate(x - 158, y - 22);
	c.rotate(-Math.PI / 2);
	flame(c, 0, 0, 14, 34, t, 4);
	c.restore();
}

function tumbleweed(c: Ctx, x: number, y: number, spin: number) {
	c.save();
	c.translate(x, y);
	c.rotate(spin);
	c.lineWidth = 1.6;
	for (let i = 0; i < 9; i++) {
		c.strokeStyle = i % 2 ? '#7a6038' : '#5a4428';
		c.beginPath();
		c.ellipse(0, 0, 18, 8 + (i % 3) * 3, (i * Math.PI) / 9, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
}

/** a giant holk, lying flat, burning end to the right (about 220 wide), lit from the upper left */
function bigHolk(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.translate(x, y);
	c.rotate(-0.08);
	const L = 200;
	const pg = c.createLinearGradient(0, -22, 0, 22);
	pg.addColorStop(0, '#f2e8d2');
	pg.addColorStop(0.5, '#d8ccb0');
	pg.addColorStop(1, '#8a8670');
	c.fillStyle = pg;
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-L / 2, -9);
	c.lineTo(L / 2, -22);
	c.lineTo(L / 2, 22);
	c.lineTo(-L / 2, 9);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = sideGrad(c, -L / 2, -L / 2 + 26, '#c0ae86');
	c.fillRect(-L / 2, -9, 26, 18);
	c.fillStyle = '#5a7a3a';
	for (const lx of [10, 50]) {
		c.beginPath();
		c.ellipse(lx, 0, 12, 5, 0.6, 0, Math.PI * 2);
		c.ellipse(lx, 0, 12, 5, -0.6, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = '#4a4038';
	c.fillRect(L / 2, -22, 8, 44);
	fireGlow(c, L / 2 + 8, 0, 44, 0.55 + Math.sin(t * 12) * 0.1);
	c.fillStyle = WF.fire2;
	c.fillRect(L / 2 + 4, -18, 4, 36);
	c.fillStyle = WF.fire3;
	c.fillRect(L / 2 + 6, -12, 2, 24);
	c.restore();
}

/** muted canopy colours: olive, khaki, dusty rust */
const CHUTES = ['#6a6e4a', '#8a7a54', '#7a4a34'];
function parachute(c: Ctx, x: number, y: number, sway: number, i: number) {
	c.save();
	c.translate(x, y);
	c.rotate(sway);
	// canopy with panels, lit from the left
	const col = CHUTES[i % CHUTES.length];
	c.fillStyle = sideGrad(c, -34, 34, col);
	c.beginPath();
	c.arc(0, -40, 34, Math.PI, 0);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,220,170,0.18)';
	for (const a of [-0.6, 0.6]) {
		c.beginPath();
		c.moveTo(0, -40);
		c.arc(0, -40, 34, -Math.PI / 2 + a - 0.25, -Math.PI / 2 + a + 0.25);
		c.closePath();
		c.fill();
	}
	c.strokeStyle = 'rgba(30,30,26,0.6)';
	c.lineWidth = 0.8;
	for (const sx of [-32, -12, 12, 32]) {
		c.beginPath();
		c.moveTo(sx, -40);
		c.lineTo(0, 0);
		c.stroke();
	}
	// the operator: helmet, olive body, legs dangling
	c.fillStyle = sideGrad(c, -6, 6, WF.cloth);
	c.beginPath();
	c.roundRect(-6, 2, 12, 16, 2);
	c.fill();
	c.fillStyle = WF.boot;
	c.fillRect(-6, 18, 4, 10);
	c.fillRect(2, 18, 4, 10);
	c.fillStyle = sideGrad(c, -5, 5, WF.skin);
	c.beginPath();
	c.arc(0, -3, 5, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = sideGrad(c, -6, 6, WF.helmet);
	c.beginPath();
	c.arc(0, -5, 6, Math.PI, 0);
	c.fill();
	c.fillStyle = WF.red;
	c.fillRect(1, -4, 2, 1.5);
	c.restore();
}

/** the gunship: a war-film helicopter silhouette with its searchlight, the door gunner's muzzle flashing */
function gunship(c: Ctx, x: number, y: number, t: number, vh: number) {
	c.save();
	c.translate(x, y);
	c.scale(-1, 1);
	heliSilhouette(c, 0, 0, 2.6, t, vh - y + 20);
	// door gun flash
	if (Math.floor(t * 18) % 2 === 0) {
		fireGlow(c, 6, 14, 18, 0.6);
		c.fillStyle = WF.fire3;
		c.beginPath();
		c.moveTo(4, 12);
		c.lineTo(16, 24);
		c.lineTo(8, 14);
		c.fill();
	}
	c.restore();
}

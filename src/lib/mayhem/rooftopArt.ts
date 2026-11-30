/**
 * The rooftop easter egg's drawings (rooftop.ts): the fire escape on the Helipad wall (world units, drawn in the HQ)
 * and the view from the top: your operator on the corner ledge of the HQ roof, a cape in the wind, the night city,
 * a big moon, searchlights. `drawRooftop` draws any size (the live view, a desktop or a phone wallpaper) and keeps
 * the city in a cached picture per size. All our own drawing: no real city, no franchise hero.
 */
import { FLOORS } from './hq.ts';
import type { Look, Pose } from './painter.ts';
import { paintBuilt } from './gymArt.ts';
import { growSize, growWide } from './gym.ts';
import { ROOF_STAIRS, STAIRS_W } from './rooftop.ts';

type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
	let s = seed | 0;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// ---------------------------------------------------------------------------------------------------------------------
// the fire escape on the Helipad (HQ world units)

/** zig-zag flights up the wall at the Helipad's left edge, a caged lamp and a ROOF sign at the bottom */
export function drawFireEscape(c: Ctx, t: number) {
	const bot = FLOORS[0];
	const x0 = ROOF_STAIRS.x - STAIRS_W / 2;
	const x1 = x0 + STAIRS_W;
	const iron = '#3b3431';
	const lit = '#7a6a60';
	c.save();
	// the brackets bolted into the wall, and a shadow the frame throws on it
	c.fillStyle = 'rgba(0,0,0,0.28)';
	c.fillRect(x0 - 2, -40, STAIRS_W + 4, bot + 40);
	const STEP = 54;
	for (let i = 0, yLow = bot; yLow > -60; i++, yLow -= STEP) {
		const yHigh = yLow - STEP;
		const ltr = i % 2 === 0;
		const a = ltr ? x0 + 3 : x1 - 3;
		const b = ltr ? x1 - 3 : x0 + 3;
		// the landing at the top of this flight: a grate with a lit front lip
		c.fillStyle = iron;
		c.fillRect(x0 - 2, yHigh - 1, STAIRS_W + 4, 4);
		c.fillStyle = lit;
		c.fillRect(x0 - 2, yHigh - 1, STAIRS_W + 4, 1);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		for (let gx = x0; gx < x1; gx += 4) c.fillRect(gx, yHigh + 1, 1, 2);
		// a bracket under the landing, back into the wall
		c.strokeStyle = iron;
		c.lineWidth = 1.5;
		c.beginPath();
		c.moveTo(x0 - 2, yHigh + 3);
		c.lineTo(x0 + 10, yHigh + 3);
		c.lineTo(x0 - 2, yHigh + 14);
		c.stroke();
		// the stringer and its treads
		const y0 = i === 0 ? bot : yLow + 2;
		c.lineWidth = 2.2;
		c.strokeStyle = iron;
		c.beginPath();
		c.moveTo(a, y0);
		c.lineTo(b, yHigh + 2);
		c.stroke();
		c.lineWidth = 1;
		const n = 7;
		for (let k = 1; k < n; k++) {
			const f = k / n;
			const tx = a + (b - a) * f;
			const ty = y0 + (yHigh + 2 - y0) * f;
			c.fillStyle = iron;
			c.fillRect(tx - 3, ty - 1, 6, 2);
			c.fillStyle = lit;
			c.fillRect(tx - 3, ty - 1, 6, 0.8);
		}
		// the hand rail a little above, with posts
		c.strokeStyle = '#4c4440';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(a, y0 - 14);
		c.lineTo(b, yHigh - 12);
		c.stroke();
		for (const f of [0.12, 0.5, 0.88]) {
			const tx = a + (b - a) * f;
			const ty = y0 + (yHigh + 2 - y0) * f;
			c.beginPath();
			c.moveTo(tx, ty);
			c.lineTo(tx, ty - 13);
			c.stroke();
		}
		// the landing's outer rail
		c.beginPath();
		c.moveTo(x1 + 2, yHigh - 1);
		c.lineTo(x1 + 2, yHigh - 13);
		c.lineTo(ltr ? x1 - 10 : x1 + 2, yHigh - 13);
		c.stroke();
	}
	// moonlight catching the right edge of the whole frame
	c.fillStyle = 'rgba(190,200,255,0.12)';
	c.fillRect(x1 + 1, -40, 1.2, bot + 40);

	// the caged lamp over the bottom, a soft warm pool
	const fl = 0.85 + Math.sin(t * 13) * 0.05 + (Math.sin(t * 2.3) > 0.97 ? -0.35 : 0);
	const ly = bot - 72;
	const lx = x0 + 6;
	const g = c.createRadialGradient(lx, ly + 4, 0, lx, ly + 4, 46);
	g.addColorStop(0, `rgba(255,190,110,${0.32 * fl})`);
	g.addColorStop(1, 'rgba(255,190,110,0)');
	c.fillStyle = g;
	c.fillRect(lx - 46, ly - 42, 92, 92);
	c.fillStyle = '#2a2624';
	c.fillRect(lx - 4, ly - 4, 8, 3);
	c.fillStyle = `rgba(255,214,150,${fl})`;
	c.beginPath();
	c.arc(lx, ly + 2, 3, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#2a2624';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(lx - 3.6, ly + 1);
	c.lineTo(lx + 3.6, ly + 1);
	c.moveTo(lx, ly - 1);
	c.lineTo(lx, ly + 5.5);
	c.stroke();

	// the little enamel plate: ROOF and an arrow up
	const sx = x1 - 14;
	const sy = bot - 64;
	c.fillStyle = '#0d3a1e';
	c.beginPath();
	c.roundRect(sx - 11, sy - 7, 22, 14, 2.5);
	c.fill();
	c.strokeStyle = '#5dff7a';
	c.globalAlpha = 0.75;
	c.lineWidth = 0.8;
	c.stroke();
	c.globalAlpha = 1;
	c.fillStyle = '#c8ffd2';
	c.font = 'bold 6px Bahnschrift, system-ui, sans-serif';
	c.textAlign = 'center';
	c.fillText('ROOF', sx + 2, sy + 2.2);
	c.beginPath();
	c.moveTo(sx - 8, sy + 2);
	c.lineTo(sx - 6.5, sy - 3);
	c.lineTo(sx - 5, sy + 2);
	c.fill();
	c.textAlign = 'left';
	c.restore();
}

// ---------------------------------------------------------------------------------------------------------------------
// the view from the roof

export interface RoofOpts {
	t: number;
	look: Look;
	/** how built up your operator is (the gym, 0 … 1) */
	grow: number;
	/** the camera tilting down onto the scene when you arrive, 0 = looking up at the sky, 1 = settled */
	settle?: number;
	/** the watermark in the corner (kept on saved pictures) */
	mark?: boolean;
}

interface Layout {
	W: number;
	H: number;
	U: number;
	portrait: boolean;
	/** the parapet's top edge */
	yL: number;
	/** the operator's feet (the corner pillar's top) and x */
	px: number;
	yP: number;
	s: number;
	moon: { x: number; y: number; r: number };
}

function layout(W: number, H: number): Layout {
	// the tall layout only for really tall pictures (a phone wallpaper); a squarish box keeps the wide one
	const portrait = H > W * 1.4;
	const U = Math.min(W, H) / 9;
	const yL = H - (portrait ? 1.5 : 0.95) * U;
	const yP = yL - (portrait ? 0.9 : 0.7) * U;
	return {
		W,
		H,
		U,
		portrait,
		yL,
		px: W * (portrait ? 0.36 : 0.22),
		yP,
		s: ((portrait ? 4.6 : 3.4) * U) / 92,
		moon: portrait ? { x: W * 0.66, y: H * 0.2, r: 1.3 * U } : { x: W * 0.72, y: H * 0.25, r: 0.95 * U }
	};
}

interface CityCache {
	key: string;
	city: HTMLCanvasElement;
	front: HTMLCanvasElement;
	beacons: { x: number; y: number; k: number }[];
	stars: { x: number; y: number; r: number; k: number }[];
	clouds: { x: number; y: number; w: number; k: number }[];
}
/** one cached city per size (the live view + the wallpapers) */
const caches = new Map<string, CityCache>();

function canvasOf(W: number, H: number) {
	const cv = document.createElement('canvas');
	cv.width = W;
	cv.height = H;
	return cv;
}

const NEON: [string, string][] = [
	['BURGI', '#ff3fa4'],
	['24/7', '#3ff0ff'],
	['MADNESS', '#ff7a2a'],
	['HOTEL', '#ff4a4a'],
	['GRIND', '#9dff2e'],
	['OPEN', '#ffd23b']
];

function windows(c: Ctx, r: () => number, x: number, y: number, w: number, h: number, cell: number, odds: number, alpha: number) {
	const cols = Math.max(1, Math.floor((w - cell * 0.6) / cell));
	const rows = Math.max(1, Math.floor((h - cell) / (cell * 1.25)));
	const ox = x + (w - cols * cell) / 2 + cell * 0.2;
	const ww = cell * 0.55;
	const wh = cell * 0.7;
	// whole floors are lit together now and then, like offices
	for (let j = 0; j < rows; j++) {
		const floorLit = r() < 0.08;
		for (let i = 0; i < cols; i++) {
			if (!floorLit && r() > odds) continue;
			const warm = r() < 0.72;
			const a = alpha * (0.55 + r() * 0.45);
			c.fillStyle = warm ? `rgba(255,${200 + Math.floor(r() * 30)},${110 + Math.floor(r() * 50)},${a})` : `rgba(190,225,255,${a})`;
			c.fillRect(ox + i * cell, y + cell * 0.8 + j * cell * 1.25, ww, wh);
		}
	}
}

function buildCity(L: Layout): CityCache {
	const { W, H, U, yL, portrait } = L;
	const hk = portrait ? 1.75 : 1;
	const city = canvasOf(W, H);
	const c = city.getContext('2d')!;
	const r = rng(7);
	const beacons: CityCache['beacons'] = [];
	const base = yL + 0.2 * U;

	const haze = (a: number) => {
		const g = c.createLinearGradient(0, yL - 3.2 * U * hk, 0, base);
		g.addColorStop(0, 'rgba(120,70,120,0)');
		g.addColorStop(0.7, `rgba(150,80,110,${a * 0.6})`);
		g.addColorStop(1, `rgba(220,120,90,${a})`);
		c.fillStyle = g;
		c.fillRect(0, yL - 3.2 * U * hk, W, base - (yL - 3.2 * U * hk));
	};

	// far: a low, misty skyline, faint windows
	for (let x = -0.3 * U; x < W + 0.3 * U; ) {
		const w = (0.35 + r() * 0.5) * U;
		const h = (1.6 + r() * 2.4) * U * hk;
		const g = c.createLinearGradient(0, base - h, 0, base);
		g.addColorStop(0, '#1f2350');
		g.addColorStop(1, '#3a2c5a');
		c.fillStyle = g;
		c.fillRect(x, base - h, w + 1, h);
		windows(c, r, x, base - h, w, h, 0.075 * U, 0.12, 0.45);
		if (r() < 0.18) {
			c.fillStyle = '#1f2350';
			c.fillRect(x + w / 2 - 0.01 * U, base - h - 0.5 * U, 0.02 * U, 0.5 * U);
			beacons.push({ x: x + w / 2, y: base - h - 0.5 * U, k: r() });
		}
		x += w + r() * 0.05 * U;
	}
	haze(0.55);

	// mid: taller towers, two landmarks (a needle with a pod, a stepped spire that crosses the moon)
	const landmarks = [
		{ at: W * 0.43, kind: 'needle' as const },
		{ at: L.moon.x + 0.35 * L.moon.r, kind: 'spire' as const }
	];
	for (let x = -0.4 * U; x < W + 0.4 * U; ) {
		const w = (0.5 + r() * 0.6) * U;
		const lm = landmarks.find((m) => m.at > x && m.at < x + w + 0.6 * U);
		const h = (2.1 + r() * 2.8) * U * hk;
		const top = base - h;
		const g = c.createLinearGradient(0, top, 0, base);
		g.addColorStop(0, '#121430');
		g.addColorStop(1, '#221a3c');
		c.fillStyle = g;
		if (lm && lm.kind === 'needle') {
			const cx = lm.at;
			const nh = 6.2 * U * hk;
			c.fillRect(cx - 0.09 * U, base - nh, 0.18 * U, nh);
			// the pod and its ring of lights
			c.beginPath();
			c.ellipse(cx, base - nh + 0.15 * U, 0.42 * U, 0.16 * U, 0, 0, Math.PI * 2);
			c.fill();
			c.fillRect(cx - 0.3 * U, base - nh + 0.15 * U, 0.6 * U, 0.12 * U);
			c.fillStyle = 'rgba(255,214,150,0.75)';
			for (let i = -5; i <= 5; i++) c.fillRect(cx + i * 0.06 * U - 0.012 * U, base - nh + 0.18 * U, 0.024 * U, 0.03 * U);
			c.fillStyle = g;
			c.fillRect(cx - 0.012 * U, base - nh - 0.9 * U, 0.024 * U, 0.9 * U);
			beacons.push({ x: cx, y: base - nh - 0.9 * U, k: 0.3 });
			lm.at = -1e9;
			x += 0.3 * U;
			continue;
		}
		if (lm && lm.kind === 'spire') {
			const cx = lm.at;
			const sh = 5.6 * U * hk;
			const bw = 1.1 * U;
			// stepped tiers narrowing to a spike
			const tiers = [
				[bw, sh * 0.62],
				[bw * 0.78, sh * 0.78],
				[bw * 0.56, sh * 0.9],
				[bw * 0.34, sh]
			];
			for (const [tw, th] of tiers) c.fillRect(cx - tw / 2, base - th, tw, th);
			c.beginPath();
			c.moveTo(cx - bw * 0.17, base - sh);
			c.lineTo(cx, base - sh - 1.2 * U);
			c.lineTo(cx + bw * 0.17, base - sh);
			c.fill();
			// lit crown windows on each tier
			c.fillStyle = 'rgba(255,220,150,0.6)';
			for (const [tw, th] of tiers) for (let i = 0; i < 6; i++) c.fillRect(cx - tw / 2 + (tw / 6) * (i + 0.3), base - th + 0.06 * U, (tw / 6) * 0.4, 0.05 * U);
			windows(c, r, cx - bw / 2, base - sh * 0.6, bw, sh * 0.6, 0.11 * U, 0.2, 0.75);
			lm.at = -1e9;
			x = cx + bw / 2 + 0.05 * U;
			continue;
		}
		c.fillRect(x, top, w + 1, h);
		// a slanted top now and then
		if (r() < 0.25) {
			c.beginPath();
			c.moveTo(x, top);
			c.lineTo(x + w + 1, top);
			c.lineTo(x + (r() < 0.5 ? 0 : w), top - 0.5 * U);
			c.fill();
		} else if (r() < 0.35) {
			c.fillRect(x + w * 0.2, top - 0.25 * U, w * 0.6, 0.25 * U);
		}
		windows(c, r, x, top, w, h, 0.11 * U, 0.22, 0.8);
		if (r() < 0.35) {
			const ax = x + w * (0.3 + r() * 0.4);
			c.fillStyle = '#121430';
			c.fillRect(ax - 0.012 * U, top - 0.7 * U, 0.024 * U, 0.7 * U);
			beacons.push({ x: ax, y: top - 0.7 * U, k: r() });
		}
		x += w + r() * 0.08 * U;
	}
	haze(0.35);

	// near: dark blocks, bigger windows, neon signs
	let n = 0;
	for (let x = -0.5 * U; x < W + 0.5 * U; n++) {
		const w = (0.8 + r() * 0.8) * U;
		const h = (0.9 + r() * 1.7) * U * (portrait ? 1.35 : 1);
		const top = base - h;
		const g = c.createLinearGradient(0, top, 0, base);
		g.addColorStop(0, '#0b0c18');
		g.addColorStop(1, '#141020');
		c.fillStyle = g;
		c.fillRect(x, top, w + 1, h);
		c.fillStyle = 'rgba(170,180,255,0.1)';
		c.fillRect(x, top, w + 1, 0.025 * U);
		// roof boxes and a water tank
		if (r() < 0.5) {
			c.fillStyle = '#0b0c18';
			c.fillRect(x + w * 0.15, top - 0.18 * U, w * 0.25, 0.18 * U);
		}
		if (r() < 0.22) {
			c.fillStyle = '#0b0c18';
			const tx = x + w * 0.65;
			c.fillRect(tx - 0.16 * U, top - 0.55 * U, 0.32 * U, 0.36 * U);
			c.beginPath();
			c.moveTo(tx - 0.19 * U, top - 0.55 * U);
			c.lineTo(tx, top - 0.72 * U);
			c.lineTo(tx + 0.19 * U, top - 0.55 * U);
			c.fill();
			c.fillRect(tx - 0.14 * U, top - 0.2 * U, 0.03 * U, 0.2 * U);
			c.fillRect(tx + 0.11 * U, top - 0.2 * U, 0.03 * U, 0.2 * U);
		}
		windows(c, r, x, top, w, h, 0.16 * U, 0.16, 0.85);
		// every third block carries a neon sign (none right behind the operator)
		if (n % 3 === 1 && top < yL - 1.05 * U && Math.abs(x + w / 2 - L.px) > 1.4 * U && x + w / 2 > W * (portrait ? 0.2 : 0.14)) {
			const [word, col] = NEON[Math.floor(n / 3) % NEON.length];
			const vertical = word.length <= 5 && r() < 0.5;
			const fs = 0.2 * U;
			c.save();
			c.font = `800 ${fs}px Bahnschrift, 'Arial Narrow', system-ui, sans-serif`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			const sx = x + w / 2;
			const sy = top + 0.45 * U;
			c.shadowColor = col;
			c.shadowBlur = 0.18 * U;
			c.fillStyle = col;
			if (vertical) {
				const bx = x + w * 0.8;
				c.fillStyle = 'rgba(0,0,0,0.6)';
				c.fillRect(bx - fs * 0.55, sy - fs * 0.6, fs * 1.1, fs * word.length * 1.05);
				c.fillStyle = col;
				for (let i = 0; i < word.length; i++) c.fillText(word[i], bx, sy + i * fs * 1.05);
				c.shadowBlur = 0;
				c.fillStyle = 'rgba(255,255,255,0.55)';
				for (let i = 0; i < word.length; i++) c.fillText(word[i], bx, sy + i * fs * 1.05);
			} else {
				c.fillText(word, sx, sy);
				c.shadowBlur = 0;
				c.fillStyle = 'rgba(255,255,255,0.55)';
				c.fillText(word, sx, sy);
			}
			c.restore();
		}
		x += w + r() * 0.06 * U;
	}
	// street glow rising from below the parapet
	const sg = c.createLinearGradient(0, yL - 1.2 * U, 0, base);
	sg.addColorStop(0, 'rgba(255,140,80,0)');
	sg.addColorStop(1, 'rgba(255,150,90,0.38)');
	c.fillStyle = sg;
	c.fillRect(0, yL - 1.2 * U, W, base - yL + 1.2 * U);

	// the front: our own roof (a water tower and a mast at the left), the parapet and the corner pillar
	const front = canvasOf(W, H);
	const f = front.getContext('2d')!;
	drawOwnRoof(f, L);

	// stars and clouds (drawn live, but placed once)
	const rs = rng(31);
	const stars = Array.from({ length: portrait ? 230 : 190 }, () => ({ x: rs() * W, y: rs() * (yL - 3 * U * hk), r: (0.008 + rs() * rs() * 0.026) * U, k: rs() }));
	const clouds = Array.from({ length: 6 }, (_, i) => ({ x: rs() * W, y: (0.12 + i * 0.075 + rs() * 0.05) * H * (portrait ? 0.8 : 1), w: (2.2 + rs() * 3) * U, k: rs() }));
	return { key: `${W}x${H}`, city, front, beacons, stars, clouds };
}

function drawOwnRoof(c: Ctx, L: Layout) {
	const { W, H, U, yL, px, yP, portrait } = L;
	const dark = '#0a0a12';
	const rim = 'rgba(180,190,255,0.32)';
	// a water tower on stilts at the left edge
	const tx = portrait ? W * 0.04 : W * 0.06;
	const tw = 1.1 * U;
	const tTop = yL - (portrait ? 3.6 : 3.2) * U;
	c.fillStyle = dark;
	for (const lx of [tx - tw * 0.4, tx + tw * 0.4, tx]) c.fillRect(lx - 0.035 * U, tTop + 1.2 * U, 0.07 * U, yL - tTop - 1.2 * U);
	c.strokeStyle = dark;
	c.lineWidth = 0.035 * U;
	c.beginPath();
	c.moveTo(tx - tw * 0.4, tTop + 1.3 * U);
	c.lineTo(tx + tw * 0.4, yL);
	c.moveTo(tx + tw * 0.4, tTop + 1.3 * U);
	c.lineTo(tx - tw * 0.4, yL);
	c.stroke();
	c.beginPath();
	c.roundRect(tx - tw / 2, tTop + 0.25 * U, tw, 1.0 * U, 0.06 * U);
	c.fill();
	c.beginPath();
	c.moveTo(tx - tw / 2 - 0.05 * U, tTop + 0.28 * U);
	c.lineTo(tx, tTop - 0.15 * U);
	c.lineTo(tx + tw / 2 + 0.05 * U, tTop + 0.28 * U);
	c.fill();
	// hoops round the tank, moonlight on its right side
	c.fillStyle = rim;
	c.fillRect(tx + tw / 2 - 0.04 * U, tTop + 0.3 * U, 0.04 * U, 0.9 * U);
	c.fillStyle = 'rgba(180,190,255,0.12)';
	for (const k of [0.45, 0.8, 1.1]) c.fillRect(tx - tw / 2, tTop + k * U, tw, 0.02 * U);
	// a thin mast
	const mx = tx + (portrait ? 1.3 : 1.6) * U;
	c.fillStyle = dark;
	c.fillRect(mx - 0.02 * U, yL - 2.6 * U, 0.04 * U, 2.6 * U);
	for (let i = 1; i < 5; i++) c.fillRect(mx - 0.14 * U + i * 0.01 * U, yL - 2.6 * U + i * 0.4 * U, 0.28 * U - i * 0.02 * U, 0.025 * U);

	// the parapet: stone blocks, moonlit top edge
	const g = c.createLinearGradient(0, yL, 0, H);
	g.addColorStop(0, '#2a2838');
	g.addColorStop(0.25, '#1a1924');
	g.addColorStop(1, '#0b0b10');
	c.fillStyle = g;
	c.fillRect(0, yL, W, H - yL);
	c.fillStyle = '#34324a';
	c.fillRect(0, yL - 0.12 * U, W, 0.14 * U);
	c.fillStyle = rim;
	c.fillRect(0, yL - 0.12 * U, W, 0.025 * U);
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(0, yL + 0.02 * U, W, 0.05 * U);
	for (let x = 0.3 * U, i = 0; x < W; x += 1.15 * U, i++) {
		c.fillStyle = 'rgba(0,0,0,0.45)';
		c.fillRect(x, yL - 0.1 * U, 0.02 * U, 0.12 * U);
		c.fillRect(x + (i % 2 ? 0.5 : 0.2) * U, yL + 0.07 * U, 0.02 * U, H - yL);
		c.fillStyle = 'rgba(180,190,255,0.06)';
		c.fillRect(x + 0.02 * U, yL - 0.1 * U, 0.01 * U, 0.1 * U);
	}

	// the corner pillar under the operator: a wide cap, a carved panel, a step block for the front foot
	const pw = 1.5 * U;
	const pl = px - pw * 0.45;
	const pg = c.createLinearGradient(pl, 0, pl + pw, 0);
	pg.addColorStop(0, '#16151f');
	pg.addColorStop(0.65, '#262536');
	pg.addColorStop(1, '#3a3852');
	c.fillStyle = pg;
	c.fillRect(pl, yP, pw, H - yP);
	// the cap
	c.fillStyle = '#34324a';
	c.fillRect(pl - 0.1 * U, yP - 0.02 * U, pw + 0.2 * U, 0.16 * U);
	c.fillStyle = rim;
	c.fillRect(pl - 0.1 * U, yP - 0.02 * U, pw + 0.2 * U, 0.025 * U);
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.fillRect(pl - 0.1 * U, yP + 0.14 * U, pw + 0.2 * U, 0.05 * U);
	// a carved, recessed panel with a diamond
	const py0 = yP + 0.35 * U;
	const ph = Math.min(H - py0 - 0.2 * U, 1.1 * U);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(pl + 0.2 * U, py0, pw - 0.4 * U, ph);
	c.fillStyle = 'rgba(180,190,255,0.1)';
	c.fillRect(pl + pw - 0.22 * U, py0, 0.02 * U, ph);
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.moveTo(pl + pw / 2, py0 + ph * 0.2);
	c.lineTo(pl + pw / 2 + 0.22 * U, py0 + ph * 0.5);
	c.lineTo(pl + pw / 2, py0 + ph * 0.8);
	c.lineTo(pl + pw / 2 - 0.22 * U, py0 + ph * 0.5);
	c.fill();
	// the step block on the cap, the front foot rests on it
	const sh = 15 * L.s;
	const sx = px + 0.08 * U;
	const sw = 0.62 * U;
	const sg = c.createLinearGradient(sx, 0, sx + sw, 0);
	sg.addColorStop(0, '#22212e');
	sg.addColorStop(1, '#3c3a55');
	c.fillStyle = sg;
	c.fillRect(sx, yP - sh, sw, sh);
	c.fillStyle = rim;
	c.fillRect(sx, yP - sh, sw, 0.02 * U);
	c.fillRect(sx + sw - 0.02 * U, yP - sh, 0.02 * U, sh);
	// moss and stains
	const r = rng(5);
	c.fillStyle = 'rgba(0,0,0,0.25)';
	for (let i = 0; i < 40; i++) {
		const x = r() * W;
		c.beginPath();
		c.ellipse(x, yL + (0.15 + r() * 0.6) * U, (0.05 + r() * 0.2) * U, (0.02 + r() * 0.05) * U, 0, 0, Math.PI * 2);
		c.fill();
	}
}

/** the cape, flowing back from the shoulders in the wind (figure units: feet at 0, facing right) */
function cape(c: Ctx, x: number, y: number, s: number, t: number) {
	const w1 = Math.sin(t * 2.1) * 4;
	const w2 = Math.sin(t * 3.3 + 1) * 3;
	const w3 = Math.sin(t * 1.4 + 2) * 2;
	const P = (u: number, v: number): [number, number] => [x + u * s, y + v * s];
	const A = P(3, -73);
	const B = P(-5, -74);
	const C1 = P(-24 + w3, -66);
	const HL = P(-40 + w1, -26 + w2);
	const HR = P(-5, -12);
	const g = c.createLinearGradient(...P(0, -74), ...P(-30, -16));
	g.addColorStop(0, '#1a1c2e');
	g.addColorStop(1, '#06070d');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(...A);
	c.lineTo(...B);
	c.quadraticCurveTo(...C1, ...HL);
	// a wavy hem in three scallops
	for (let i = 1; i <= 3; i++) {
		const f = i / 3;
		const ex = HL[0] + (HR[0] - HL[0]) * f;
		const ey = HL[1] + (HR[1] - HL[1]) * f;
		const mx = HL[0] + (HR[0] - HL[0]) * (f - 1 / 6);
		const my = HL[1] + (HR[1] - HL[1]) * (f - 1 / 6) + (5 + Math.sin(t * 4 + i) * 2) * s;
		c.quadraticCurveTo(mx, my, ex, ey);
	}
	c.quadraticCurveTo(...P(-1, -40), ...A);
	c.fill();
	// folds
	c.strokeStyle = 'rgba(0,0,0,0.55)';
	c.lineWidth = 1.4 * s;
	for (const k of [0.3, 0.6]) {
		c.beginPath();
		c.moveTo(...P(-3 - k * 4, -70));
		c.quadraticCurveTo(...P(-12 - k * 18 + w3, -46), ...P(-12 - k * 26 + w1 * k, -18 + w2 * k));
		c.stroke();
	}
	// city glow catching the outer edge
	c.strokeStyle = 'rgba(255,150,110,0.35)';
	c.lineWidth = 1 * s;
	c.beginPath();
	c.moveTo(...B);
	c.quadraticCurveTo(...C1, ...HL);
	c.stroke();
}

/** a soft round puff squashed flat (clouds) */
function puff(c: Ctx, x: number, y: number, r: number, flat: number, col: string) {
	c.save();
	c.translate(x, y);
	c.scale(1, flat);
	const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
	g.addColorStop(0, col);
	g.addColorStop(0.55, col);
	g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
	c.fillStyle = g;
	c.fillRect(-r, -r, r * 2, r * 2);
	c.restore();
}

let figBuf: HTMLCanvasElement | null = null;

/** the whole view, any size (W x H device px) */
export function drawRooftop(c: Ctx, W: number, H: number, o: RoofOpts) {
	const L = layout(W, H);
	const key = `${W}x${H}`;
	let C = caches.get(key);
	if (!C) {
		if (caches.size > 3) caches.delete(caches.keys().next().value!);
		C = buildCity(L);
		caches.set(key, C);
	}
	const { U, yL, moon, portrait } = L;
	const t = o.t;
	const settle = o.settle ?? 1;
	const ease = 1 - Math.pow(1 - settle, 3);
	const lift = (1 - ease) * H * 0.38;

	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	// the sky
	const sky = c.createLinearGradient(0, 0, 0, H);
	sky.addColorStop(0, '#04050f');
	sky.addColorStop(0.42, '#0c1134');
	sky.addColorStop(0.72, '#2a1e4e');
	sky.addColorStop(0.9, '#6a3050');
	sky.addColorStop(1, '#9a4838');
	c.fillStyle = sky;
	c.fillRect(0, 0, W, H);
	c.translate(0, lift);

	// moon glow, stars, the moon
	const mg = c.createRadialGradient(moon.x, moon.y, moon.r * 0.8, moon.x, moon.y, moon.r * 6);
	mg.addColorStop(0, 'rgba(190,200,255,0.28)');
	mg.addColorStop(0.35, 'rgba(150,160,240,0.08)');
	mg.addColorStop(1, 'rgba(150,160,240,0)');
	c.fillStyle = mg;
	c.fillRect(moon.x - moon.r * 6, moon.y - moon.r * 6, moon.r * 12, moon.r * 12);
	for (const s of C.stars) {
		const d = Math.hypot(s.x - moon.x, s.y - moon.y);
		if (d < moon.r * 2.2) continue;
		c.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + s.k) + s.k * 20))) * Math.min(1, d / (moon.r * 5));
		c.fillStyle = s.k > 0.88 ? '#ffe2b0' : s.k < 0.1 ? '#bcd0ff' : '#fff';
		c.beginPath();
		c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
		c.fill();
	}
	c.globalAlpha = 1;
	const md = c.createRadialGradient(moon.x - moon.r * 0.3, moon.y - moon.r * 0.3, moon.r * 0.1, moon.x, moon.y, moon.r);
	md.addColorStop(0, '#fffdf2');
	md.addColorStop(0.7, '#e9e8f2');
	md.addColorStop(1, '#c5c8de');
	c.fillStyle = md;
	c.beginPath();
	c.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
	c.fill();
	c.save();
	c.beginPath();
	c.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
	c.clip();
	const mr = rng(11);
	for (let i = 0; i < 9; i++) {
		const a = mr() * Math.PI * 2;
		const d = mr() * moon.r * 0.75;
		const rr = moon.r * (0.08 + mr() * 0.22);
		const cx = moon.x + Math.cos(a) * d;
		const cy = moon.y + Math.sin(a) * d;
		const cg = c.createRadialGradient(cx, cy, 0, cx, cy, rr);
		cg.addColorStop(0, 'rgba(120,124,160,0.32)');
		cg.addColorStop(1, 'rgba(120,124,160,0)');
		c.fillStyle = cg;
		c.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
	}
	c.restore();

	// clouds drifting across: soft puffs, dark bellies, a moonlit top where they pass the moon
	for (const cl of C.clouds) {
		const span = W + cl.w * 2;
		const x = ((((cl.x + t * (0.04 + cl.k * 0.05) * U) % span) + span) % span) - cl.w;
		for (let i = 0; i < 8; i++) {
			const ex = x + (i / 7) * cl.w;
			const ey = cl.y + Math.sin(i * 1.7 + cl.k * 9) * 0.07 * U;
			const er = cl.w * (0.14 + 0.07 * Math.sin(i * 2.3 + cl.k * 5));
			const near = Math.max(0, 1 - Math.hypot(ex - moon.x, ey - moon.y) / (moon.r * 3.2));
			puff(c, ex, ey, er, 0.32, `rgba(26,24,58,${0.5 + near * 0.2})`);
			puff(c, ex - er * 0.1, ey - 0.05 * U, er * 0.75, 0.22, `rgba(${150 + near * 70},${150 + near * 60},${230 + near * 25},${0.07 + near * 0.28})`);
		}
	}

	// a plane crossing high up, blinking
	const pxp = (((t * 0.018 + 0.2) % 1.3) - 0.15) * W;
	const pyp = H * (portrait ? 0.08 : 0.1) + Math.sin(t * 0.1) * 0.1 * U;
	c.fillStyle = Math.floor(t * 1.5) % 2 ? 'rgba(255,90,80,0.9)' : 'rgba(255,255,255,0.75)';
	c.beginPath();
	c.arc(pxp, pyp, 0.025 * U, 0, Math.PI * 2);
	c.fill();

	// searchlights from the streets
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const [bx, ph, sp] of [
		[0.48, 0, 0.3],
		[0.9, 2.2, 0.24],
		[0.62, 4.1, 0.19]
	] as const) {
		const ox = W * bx;
		const oy = yL;
		const a = -Math.PI / 2 + Math.sin(t * sp + ph) * 0.5;
		const len = 8 * U;
		const g = c.createLinearGradient(ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len);
		g.addColorStop(0, 'rgba(210,215,255,0.13)');
		g.addColorStop(1, 'rgba(210,215,255,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(ox, oy);
		c.lineTo(ox + Math.cos(a - 0.045) * len, oy + Math.sin(a - 0.045) * len);
		c.lineTo(ox + Math.cos(a + 0.045) * len, oy + Math.sin(a + 0.045) * len);
		c.fill();
	}
	c.restore();

	// the city, its blinking beacons
	c.drawImage(C.city, 0, 0);
	for (const b of C.beacons) {
		const on = Math.sin(t * 2.2 + b.k * 12) > 0.35;
		if (!on) continue;
		const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, 0.14 * U);
		g.addColorStop(0, 'rgba(255,60,50,0.9)');
		g.addColorStop(0.25, 'rgba(255,60,50,0.35)');
		g.addColorStop(1, 'rgba(255,60,50,0)');
		c.fillStyle = g;
		c.fillRect(b.x - 0.14 * U, b.y - 0.14 * U, 0.28 * U, 0.28 * U);
	}

	// our roof, then you
	c.drawImage(C.front, 0, 0);
	drawHero(c, L, o);

	// the wind: a few fast streaks
	c.strokeStyle = 'rgba(200,210,255,0.08)';
	c.lineWidth = Math.max(1, 0.012 * U);
	const wr = rng(3);
	for (let i = 0; i < 14; i++) {
		const y = wr() * yL;
		const sp = 1.5 + wr() * 2;
		const x = W - ((((wr() * W + t * sp * U) % (W + 2 * U)) + W + 2 * U) % (W + 2 * U)) + U;
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(x + (0.4 + wr() * 0.5) * U, y - 0.02 * U);
		c.stroke();
	}
	c.restore();

	// a vignette, and the mark in the corner
	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	const vg = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
	vg.addColorStop(0, 'rgba(0,0,0,0)');
	vg.addColorStop(1, 'rgba(0,0,0,0.6)');
	c.fillStyle = vg;
	c.fillRect(0, 0, W, H);
	if (o.mark) {
		c.font = `800 ${0.15 * U}px Bahnschrift, system-ui, sans-serif`;
		c.textAlign = 'right';
		c.fillStyle = 'rgba(255,255,255,0.32)';
		const txt = 'ABSCARS  MADNESS';
		c.fillText(txt, W - 0.35 * U, H - 0.35 * U);
		c.fillStyle = 'rgba(255,106,26,0.55)';
		c.fillRect(W - 0.35 * U - c.measureText(txt).width, H - 0.3 * U, c.measureText(txt).width, 0.02 * U);
		c.textAlign = 'left';
	}
	c.restore();
}

/** the operator on the corner pillar, front foot up on the step, cape in the wind, the city lighting their front */
function drawHero(c: Ctx, L: Layout, o: RoofOpts) {
	const { px, yP, s } = L;
	const g = o.grow;
	const gs = growSize(g);
	const gw = growWide(g);
	// draw into a buffer so the figure can be shaded as one (moody back, warm city light in front)
	const bw = Math.ceil(150 * s * gw);
	const bh = Math.ceil(140 * s * gs);
	if (!figBuf) figBuf = document.createElement('canvas');
	if (figBuf.width !== bw || figBuf.height !== bh) {
		figBuf.width = bw;
		figBuf.height = bh;
	}
	const b = figBuf.getContext('2d')!;
	b.setTransform(1, 0, 0, 1, 0, 0);
	b.clearRect(0, 0, bw, bh);
	const fx = bw * 0.55;
	const fy = bh - 6 * s;
	b.save();
	b.translate(fx, fy);
	b.scale(gw, 1);
	cape(b, 0, 0, s * gs, o.t);
	b.restore();
	const pose: Pose = {
		facing: 1,
		aim: 0.22,
		walk: 0,
		onGround: true,
		vx: 0,
		recoil: 0,
		gun: null,
		punch: 0,
		t: o.t,
		strike: { ff: [12, -13], fb: [-5, 0], hf: [12, -42], hb: [-6, -47] }
	};
	paintBuilt(b, o.look, fx, fy, s, pose, 7, null, g);
	// shade: the back half falls into the night, the front catches the city's orange glow
	b.save();
	b.globalCompositeOperation = 'source-atop';
	const sh = b.createLinearGradient(fx - 40 * s, 0, fx + 25 * s, 0);
	sh.addColorStop(0, 'rgba(6,8,24,0.62)');
	sh.addColorStop(0.55, 'rgba(10,12,34,0.34)');
	sh.addColorStop(1, 'rgba(255,140,90,0.14)');
	b.fillStyle = sh;
	b.fillRect(0, 0, bw, bh);
	b.restore();
	// a soft shadow on the cap, then the figure
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.ellipse(px - 2 * s, yP + 0.01 * L.U, 20 * s * gw, 3 * s, 0, 0, Math.PI * 2);
	c.fill();
	c.drawImage(figBuf, px - fx, yP - fy);
}

/**
 * The garage cars (carModelsArt.ts) from two more angles, styled the way you built them (garage.ts):
 * - `drawCarModelBack`: from behind, for the car run's road dash (carRunArt.ts): body, rear glass with your tint, the
 *   model's kind of tail lamps, bumper, plate, wing, diffuser, underglow; Abscar's red eyes in the rear window;
 * - `drawCarModelTop`: from above, for the drift oval (driftArt.ts): bonnet, glass, roof, vinyls, wing, arches, the
 *   front wheels turning with the steering, lamps, underglow.
 * Our own drawings, no badges. Widths are the real cars' (cm); every model is drawn to the same scale.
 */
import { shade, STOCK_TUNE, type CarModel, type CarTune } from './carModelsArt.ts';
import { SPIN_SETS, spinFrame } from './carSpin.ts';

type Ctx = CanvasRenderingContext2D;
type Lamp = 'corner' | 'wide' | 'tall' | 'round';

/** each model's width (cm), its kind of tail lamps, and a dark bumper (the old Volvos) */
const SHAPE: Record<string, { w: number; lamp: Lamp; darkBumper?: boolean; coupe?: boolean }> = {
	v244: { w: 171, lamp: 'corner', darkBumper: true },
	v245: { w: 171, lamp: 'tall', darkBumper: true },
	v744: { w: 175, lamp: 'wide', darkBumper: true },
	v745: { w: 175, lamp: 'tall', darkBumper: true },
	v940: { w: 175, lamp: 'wide' },
	v945: { w: 175, lamp: 'tall' },
	v70p2: { w: 186, lamp: 'tall' },
	'impreza-bugeye': { w: 173, lamp: 'round' },
	s13: { w: 169, lamp: 'wide', coupe: true },
	s15: { w: 169, lamp: 'corner', coupe: true },
	ae86: { w: 163, lamp: 'wide', coupe: true }
};
const shapeOf = (m: CarModel) => SHAPE[m.id] ?? { w: 172, lamp: 'wide' as Lamp };

function topOf(m: CarModel) {
	let h = 0;
	for (const v of m.body) h = Math.max(h, v[1]);
	return h;
}
function rgbOf(hex: string) {
	const n = parseInt(hex.slice(1), 16);
	return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	for (const [k, s] of stops) g.addColorStop(k, s);
	return g;
}
function bodyFill(c: Ctx, p: string, finish: CarTune['finish'], y0: number, y1: number) {
	if (finish === 'matte')
		return lg(c, 0, y0, 0, y1, [
			[0, shade(p, -0.3)],
			[1, shade(p, 0.05)]
		]);
	if (finish === 'chrome')
		return lg(c, 0, y0, 0, y1, [
			[0, shade(p, -0.6)],
			[0.35, shade(p, 0.6)],
			[0.55, shade(p, -0.45)],
			[0.85, shade(p, 0.7)],
			[1, shade(p, 0.2)]
		]);
	return lg(c, 0, y0, 0, y1, [
		[0, shade(p, -0.45)],
		[0.5, p],
		[0.85, shade(p, finish === 'pearl' ? 0.4 : 0.28)],
		[1, shade(p, 0.05)]
	]);
}
const GLASS = [
	['#3a4c60', '#6d8296'],
	['#121a24', '#34404e'],
	['#090c11', '#1c242e'],
	['#030405', '#0d1014']
];

// ---------------------------------------------------------------------------------------------------------------------
// from behind

export interface BackOpts {
	tune?: Partial<CarTune>;
	/** brighter tail lamps (braking / crashed) */
	glow?: boolean;
	/** Abscar's red eyes in the rear window */
	eyes?: boolean;
	t?: number;
}

/**
 * The car from behind, `w` canvas pixels wide, standing on (0, 0) (draw after translating to the spot). Returns the
 * height it was drawn (pixels) so callers can place smoke / flames.
 */
export function drawCarModelBack(c: Ctx, m: CarModel, w: number, o: BackOpts = {}): number {
	const tune: CarTune = { ...STOCK_TUNE, ...o.tune };
	if (m.id === 'v70p2') return drawV70BackSprite(c, m, w, o, tune) ?? drawV70Back(c, m, w, o, tune);
	const painted = drawBackSprite(c, m, w, o, tune);
	if (painted !== null) return painted;
	const sh = shapeOf(m);
	const W = sh.w;
	const H = topOf(m);
	const s = w / W;
	const p = tune.paint ?? m.paint;
	const R = m.wheelR;
	const drop = Math.max(0, Math.min(3, tune.drop)) * 1.6;
	const sill = m.sill;
	const belt = m.belt;
	const race = tune.kit === 'race';
	c.save();
	c.scale(s, -s);
	c.lineJoin = 'round';
	// underglow
	if (tune.neon) {
		const pulse = 0.8 + Math.sin((o.t ?? 0) * 3) * 0.2;
		const g = c.createRadialGradient(0, 0, 4, 0, 0, W * 0.75);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},${0.7 * pulse})`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.save();
		c.scale(1, 0.18);
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, 0, W * 0.75, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	// tyres
	const tw = 21;
	for (const side of [-1, 1]) {
		const tx = side * (W / 2 - tw / 2 - (race ? -3 : 3));
		c.fillStyle = lg(c, tx - tw / 2, 0, tx + tw / 2, 0, [
			[0, '#050506'],
			[0.5, '#24262a'],
			[1, '#050506']
		]);
		c.beginPath();
		c.roundRect(tx - tw / 2, 0, tw, R * 1.7, 5);
		c.fill();
	}
	c.translate(0, -drop);
	// body: the lower box, wider at the arches with the race kit
	const bw = W / 2;
	c.fillStyle = bodyFill(c, p, tune.finish, sill - 6, belt + 2);
	c.strokeStyle = '#0a0b0d';
	c.lineWidth = 1.4;
	c.beginPath();
	c.moveTo(-bw + 4, sill - 6);
	c.lineTo(bw - 4, sill - 6);
	c.quadraticCurveTo(bw + (race ? 6 : 1), sill - 4, bw + (race ? 6 : 1), sill + 14);
	c.lineTo(bw, belt - 8);
	c.quadraticCurveTo(bw - 1, belt + 2, bw - 8, belt + 2);
	c.lineTo(-bw + 8, belt + 2);
	c.quadraticCurveTo(-bw + 1, belt + 2, -bw, belt - 8);
	c.lineTo(-bw - (race ? 6 : 1), sill + 14);
	c.quadraticCurveTo(-bw - (race ? 6 : 1), sill - 4, -bw + 4, sill - 6);
	c.closePath();
	c.fill();
	c.stroke();
	// greenhouse: pillars in paint, the rear glass inside
	const topW = W * (m.wagon ? 0.8 : sh.coupe ? 0.62 : 0.7);
	c.fillStyle = bodyFill(c, p, tune.finish, belt, H);
	c.beginPath();
	c.moveTo(-bw + 10, belt + 1);
	c.lineTo(bw - 10, belt + 1);
	c.quadraticCurveTo(topW / 2 + 4, H - 4, topW / 2 - 4, H);
	c.lineTo(-topW / 2 + 4, H);
	c.quadraticCurveTo(-topW / 2 - 4, H - 4, -bw + 10, belt + 1);
	c.closePath();
	c.fill();
	c.stroke();
	const gy0 = belt + (m.wagon ? 4 : 6);
	const gy1 = H - 6;
	const gb = bw - 22;
	const gt = topW / 2 - 8;
	const tint = Math.max(0, Math.min(3, tune.tint));
	c.fillStyle = lg(c, 0, gy0, 0, gy1, [
		[0, GLASS[tint][1]],
		[1, GLASS[tint][0]]
	]);
	c.beginPath();
	c.moveTo(-gb, gy0);
	c.lineTo(gb, gy0);
	c.lineTo(gt, gy1);
	c.lineTo(-gt, gy1);
	c.closePath();
	c.fill();
	c.strokeStyle = '#121316';
	c.lineWidth = 2;
	c.stroke();
	// a sheen across the glass
	c.save();
	c.clip();
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.beginPath();
	c.moveTo(-gb + 20, gy0);
	c.lineTo(-gb + 34, gy0);
	c.lineTo(-gt + 30, gy1);
	c.lineTo(-gt + 16, gy1);
	c.closePath();
	c.fill();
	c.restore();
	if (o.eyes) {
		// Abscar at the wheel: a dark head, two red eyes
		const ey = (gy0 + gy1) / 2;
		c.fillStyle = 'rgba(5,5,7,0.9)';
		c.beginPath();
		c.ellipse(-W * 0.1, ey - 2, 13, 17, 0, 0, Math.PI * 2);
		c.fill();
		c.save();
		c.shadowColor = '#ff1a1a';
		c.shadowBlur = w * 0.04;
		c.fillStyle = '#ff2020';
		c.fillRect(-W * 0.1 - 8, ey + 2, 5, 3);
		c.fillRect(-W * 0.1 + 3, ey + 2, 5, 3);
		c.restore();
	}
	// vinyls that show from behind
	c.save();
	if (tune.vinyl === 'stripes') {
		c.fillStyle = tune.vinylColor;
		c.fillRect(-14, sill - 6, 10, belt - sill + 8);
		c.fillRect(4, sill - 6, 10, belt - sill + 8);
	} else if (tune.vinyl === 'twotone') {
		c.fillStyle = tune.vinylColor;
		c.fillRect(-bw - 6, sill - 6, W + 12, (belt - sill) * 0.4);
	} else if (tune.vinyl === 'checker') {
		c.fillStyle = tune.vinylColor;
		for (let x = -bw; x < bw; x += 6) for (let r = 0; r < 2; r++) if (Math.round((x + bw) / 6) % 2 === r) c.fillRect(x, sill + 2 + r * 6, 6, 6);
	}
	c.restore();
	// bumper
	const bumper = sh.darkBumper ? '#26282c' : p;
	c.fillStyle = lg(c, 0, sill - 6, 0, sill + 22, [
		[0, shade(bumper, -0.4)],
		[0.7, bumper],
		[1, shade(bumper, 0.25)]
	]);
	c.beginPath();
	c.roundRect(-bw - 1, sill - 6, W + 2, 26, 6);
	c.fill();
	c.strokeStyle = '#0a0b0d';
	c.lineWidth = 1;
	c.stroke();
	// plate
	c.fillStyle = '#f2ead0';
	c.fillRect(-26, sill + 24, 52, 12);
	c.strokeStyle = '#333';
	c.strokeRect(-26, sill + 24, 52, 12);
	// tail lamps
	const lampCol = o.glow ? '#ff4040' : '#c81d1d';
	c.save();
	c.shadowColor = '#ff2020';
	c.shadowBlur = w * (o.glow ? 0.08 : 0.025);
	c.fillStyle = lampCol;
	const ly0 = belt - 30;
	const ly1 = belt - 6;
	switch (sh.lamp) {
		case 'corner':
			for (const side of [-1, 1]) c.fillRect(side > 0 ? bw - 30 : -bw + 2, ly0, 28, ly1 - ly0);
			break;
		case 'wide':
			c.fillRect(-bw + 2, ly0 + 6, bw - 32, ly1 - ly0 - 6);
			c.fillRect(30, ly0 + 6, bw - 32, ly1 - ly0 - 6);
			break;
		case 'tall':
			for (const side of [-1, 1]) c.fillRect(side > 0 ? bw - 14 : -bw + 1, sill + 22, 13, belt - sill + (m.wagon ? 18 : 0));
			break;
		case 'round':
			for (const side of [-1, 1])
				for (const k of [0.82, 0.62]) {
					c.beginPath();
					c.arc(side * bw * k, (ly0 + ly1) / 2, 9, 0, Math.PI * 2);
					c.fill();
				}
			break;
	}
	c.restore();
	// amber/white inserts
	c.fillStyle = 'rgba(255,190,90,0.85)';
	if (sh.lamp === 'corner' || sh.lamp === 'wide') {
		c.fillRect(-bw + 4, ly0 + 2, 10, 4);
		c.fillRect(bw - 14, ly0 + 2, 10, 4);
	}
	// diffuser + exhaust
	if (tune.kit !== 'stock') {
		c.fillStyle = '#121315';
		c.fillRect(-bw * 0.7, sill - 12, bw * 1.4, 7);
		for (let i = -3; i <= 3; i++) c.fillRect(i * 12 - 1, sill - 16, 2, 10);
	}
	c.fillStyle = '#8a8f96';
	c.beginPath();
	c.arc(bw * 0.55, sill - 3, 5, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#111';
	c.beginPath();
	c.arc(bw * 0.55, sill - 3, 3, 0, Math.PI * 2);
	c.fill();
	// wing
	const wing = tune.wing === 'stock' ? (m.stockWing ? (m.id === 'impreza-bugeye' ? 'tall' : 'duck') : 'none') : tune.wing;
	if (wing !== 'none') {
		const plate = lg(c, 0, 0, 0, 8, [
			[0, shade(p, -0.4)],
			[1, shade(p, 0.3)]
		]);
		if (m.wagon) {
			c.fillStyle = plate;
			c.fillRect(-topW / 2 - 2, H - 2, topW + 4, wing === 'duck' ? 4 : wing === 'gt' ? 6 : 9);
		} else if (wing === 'duck') {
			c.fillStyle = shade(p, 0.15);
			c.fillRect(-bw + 6, belt + 1, W - 12, 4);
		} else {
			const tall = wing === 'tall';
			const wy = belt + (tall ? 30 : 18);
			c.fillStyle = '#151618';
			c.fillRect(-W * 0.3, belt, 4, wy - belt);
			c.fillRect(W * 0.3 - 4, belt, 4, wy - belt);
			c.fillStyle = plate;
			c.fillRect(-bw * (tall ? 1.02 : 0.96), wy, W * (tall ? 1.02 : 0.96), 6);
			c.strokeStyle = '#0a0b0d';
			c.lineWidth = 1;
			c.strokeRect(-bw * (tall ? 1.02 : 0.96), wy, W * (tall ? 1.02 : 0.96), 6);
			if (tall) {
				c.fillStyle = '#151618';
				c.fillRect(-bw * 1.02 - 3, wy - 6, 4, 16);
				c.fillRect(bw * 1.02 - 1, wy - 6, 4, 16);
			}
		}
	}
	c.restore();
	return (H + drop) * s;
}

// ---------------------------------------------------------------------------------------------------------------------
// Abscar's own V70 from behind (2026-11-30, the user: "rita baken exakt som den riktiga", from his photos)

/** a closed path with optional rounded corners (cm, y up) */
function rp(c: Ctx, pts: [number, number, number?][]) {
	const n = pts.length;
	const a = pts[n - 1];
	const b = pts[0];
	c.beginPath();
	c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
	for (let i = 0; i < n; i++) {
		const v = pts[i];
		const nx = pts[(i + 1) % n];
		if (v[2]) c.arcTo(v[0], v[1], nx[0], nx[1], v[2]);
		else c.lineTo(v[0], v[1]);
	}
	c.closePath();
}
const mirrorX = (pts: [number, number, number?][]) => pts.map(([x, y, r]) => [-x, y, r] as [number, number, number?]).reverse();

/**
 * Pictures the page hands over (the game runs in Node tests too, so this module never imports images itself):
 * 'v70p2-back' = the user's own rear picture of his V70, cut out (src/lib/assets/v70-back.webp, 2026-11-30: "kan du inte
 * kopiera exakt min bild"). Its car is 690 px wide (186 cm), centred at x 357, wheels on y 453.
 */
const SPRITES = new Map<string, HTMLImageElement>();
export function setCarSprite(id: string, img: HTMLImageElement) {
	SPRITES.set(id, img);
}

/**
 * Any other car from behind as its GPT picture ('<id>-back' = assets/cars/<id>-back.webp, 2026-12-02, the user: "be GPT
 * rita rövarna på alla bilarna"; order in ritningar/till-designer/33-bilar-bakifran, same style and camera as the V70's).
 * The picture is cut to the car: its width is the car's, its tyres stand on the bottom edge. Used while the look is the
 * factory one from behind (own paint, finish, vinyl, tint, a wing or a body kit need the drawing); lowering sinks the
 * body over the tyres (the picture slides down, cut at the road).
 */
function drawBackSprite(c: Ctx, m: CarModel, w: number, o: BackOpts, tune: CarTune): number | null {
	const img = SPRITES.get(m.id + '-back');
	if (!img || !img.complete || !img.naturalWidth) return null;
	const S = STOCK_TUNE;
	if (tune.paint || tune.finish !== S.finish || tune.vinyl !== S.vinyl || tune.tint !== S.tint || tune.wing !== S.wing || tune.kit !== S.kit) return null;
	const h = (w * img.naturalHeight) / img.naturalWidth;
	const drop = Math.max(0, Math.min(3, tune.drop)) * 1.6 * (w / shapeOf(m).w);
	if (tune.neon) {
		const pulse = 0.8 + Math.sin((o.t ?? 0) * 3) * 0.2;
		const g = c.createRadialGradient(0, 0, 4, 0, 0, w * 0.75);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},${0.7 * pulse})`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.save();
		c.scale(1, 0.18);
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, 0, w * 0.75, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	c.save();
	if (drop > 0) {
		c.beginPath();
		c.rect(-w, -h * 2, w * 2, h * 2);
		c.clip();
	}
	c.drawImage(img, -w / 2, -h + drop, w, h);
	if (o.glow) {
		// braking / crashed: a red flare over the tail (the lamps sit about there on every car)
		c.globalCompositeOperation = 'lighter';
		for (const side of [-1, 1]) {
			const lx = side * w * 0.36, ly = -h * 0.52 + drop, r = w * 0.16;
			const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
			g.addColorStop(0, 'rgba(255,60,40,0.5)');
			g.addColorStop(1, 'rgba(255,30,20,0)');
			c.fillStyle = g;
			c.fillRect(lx - r, ly - r, r * 2, r * 2);
		}
	}
	c.restore();
	return h - drop;
}

// ---------------------------------------------------------------------------------------------------------------------
// turned: the painted pictures round the car (carSpin.ts), for a slide and a wreck on the road

/** the look the painted pictures show (the same rule as the car's rear picture) */
function spinLook(m: CarModel, tune: CarTune) {
	if (m.id === 'v70p2') return !(tune.paint || tune.finish !== 'gloss' || tune.vinyl !== 'none' || tune.tint !== 1 || tune.wing === 'gt' || tune.wing === 'tall');
	const S = STOCK_TUNE;
	return !(tune.paint || tune.finish !== S.finish || tune.vinyl !== S.vinyl || tune.tint !== S.tint || tune.wing !== S.wing || tune.kit !== S.kit);
}
const spinPic = (id: string, a: number) => {
	const img = SPRITES.get(`${id}-spin-${a}`);
	return img && img.complete && img.naturalWidth ? img : null;
};

/** does this car have pictures to turn through (painted set loaded, factory look)? */
export function canSpin(m: CarModel, tune?: Partial<CarTune>): boolean {
	const set = SPIN_SETS[m.id];
	if (!set || !spinLook(m, { ...STOCK_TUNE, ...tune })) return false;
	// (0 is the rear picture; a slide needs at least the first step round)
	return set.some((a) => a > 0 && a <= 45 && spinPic(m.id, a));
}

/** how tall the car stands in each picture, as a share of its width seen from behind (the paintings have a little
 * perspective: the near end is bigger), and a nudge sideways (car widths, + = toward the nose) */
const SPIN_FIT: Record<string, { h: number; fit?: Record<number, { k?: number; dx?: number }> }> = {
	// (the front pictures are cut wider by their door mirrors: a little taller keeps the body the same size)
	v70p2: { h: 0.66, fit: { 140: { k: 1.06 }, 160: { k: 1.1 }, 180: { k: 1.1 } } }
};

/**
 * The car turned `deg` from "seen straight from behind" (+ = the nose points right), `w` = its width from behind in
 * canvas pixels, standing on (0, 0). Returns what it drew (height, half width) or null when the rear view should be
 * drawn instead (no painted set, a custom look, or it is turned so little that the rear picture is the nearest).
 */
function spinPick(m: CarModel, w: number, deg: number, tune: CarTune) {
	const set = SPIN_SETS[m.id];
	if (!set || !spinLook(m, tune)) return null;
	const f = spinFrame(set, deg, (a) => a === 0 || !!spinPic(m.id, a));
	if (!f || f.a === 0) return null;
	const img = spinPic(m.id, f.a)!;
	const fit = SPIN_FIT[m.id] ?? { h: 0.66 };
	const tw = fit.fit?.[f.a] ?? {};
	const h = w * fit.h * (tw.k ?? 1);
	return { img, h, ww: (h * img.naturalWidth) / img.naturalHeight, dx: (tw.dx ?? 0) * w, flip: f.flip };
}
/** the size drawCarSpin would draw (null = it would not: draw the rear view) */
export function spinSize(m: CarModel, w: number, deg: number, tune?: Partial<CarTune>): { h: number; half: number } | null {
	const p = spinPick(m, w, deg, { ...STOCK_TUNE, ...tune });
	return p && { h: p.h, half: p.ww / 2 };
}
export function drawCarSpin(c: Ctx, m: CarModel, w: number, deg: number, o: BackOpts = {}): { h: number; half: number } | null {
	const tune: CarTune = { ...STOCK_TUNE, ...o.tune };
	const p = spinPick(m, w, deg, tune);
	if (!p) return null;
	const { img, h, ww } = p;
	const tw = { dx: p.dx / w };
	const dir = p.flip ? -1 : 1;
	if (tune.neon) {
		const pulse = 0.8 + Math.sin((o.t ?? 0) * 3) * 0.2;
		const g = c.createRadialGradient(0, 0, 4, 0, 0, ww * 0.6);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},${0.7 * pulse})`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.save();
		c.scale(1, 0.18);
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, 0, ww * 0.6, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	c.save();
	c.scale(dir, 1);
	c.drawImage(img, -ww / 2 + (tw.dx ?? 0) * w, -h, ww, h);
	c.restore();
	return { h, half: ww / 2 };
}

/** one loose part of a wreck (carSpin wreckParts), `size` = its width in canvas pixels, centred on (0, 0) */
export function drawCarPart(c: Ctx, m: CarModel, part: string, size: number): boolean {
	const img = SPRITES.get(`${m.id}-del-${part}`);
	if (!img || !img.complete || !img.naturalWidth) return false;
	const h = (size * img.naturalHeight) / img.naturalWidth;
	c.drawImage(img, -size / 2, -h / 2, size, h);
	return true;
}

/** the V70 from behind as the user's own picture, while its look is untouched (paint, vinyls, tint, big wings need the drawing) */
function drawV70BackSprite(c: Ctx, m: CarModel, w: number, o: BackOpts, tune: CarTune): number | null {
	const img = SPRITES.get('v70p2-back');
	if (!img || !img.complete || !img.naturalWidth) return null;
	if (tune.paint || tune.finish !== 'gloss' || tune.vinyl !== 'none' || tune.tint !== 1 || tune.wing === 'gt' || tune.wing === 'tall') return null;
	const k = w / 690;
	const drop = Math.max(0, Math.min(3, tune.drop)) * 1.6 * (w / 186);
	if (tune.neon) {
		const pulse = 0.8 + Math.sin((o.t ?? 0) * 3) * 0.2;
		const g = c.createRadialGradient(0, 0, 4, 0, 0, w * 0.75);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},${0.7 * pulse})`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.save();
		c.scale(1, 0.18);
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, 0, w * 0.75, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	c.save();
	c.translate(0, drop);
	// wide tyres under the bumper corners, over the picture (its own are thin slivers: "ser ut som ett cykeldäck")
	const tyres = () => {
		for (const [x0, x1] of [
			[16, 112],
			[600, 696]
		]) {
			const g = c.createLinearGradient((x0 - 357) * k, 0, (x1 - 357) * k, 0);
			g.addColorStop(0, '#070708');
			g.addColorStop(0.5, '#1e2024');
			g.addColorStop(1, '#070708');
			c.fillStyle = g;
			c.beginPath();
			c.roundRect((x0 - 357) * k, (440 - 453) * k, (x1 - x0) * k, 18 * k, [2 * k, 2 * k, 7 * k, 7 * k]);
			c.fill();
			c.fillStyle = 'rgba(255,255,255,0.07)';
			for (let x = x0 + 8; x < x1 - 6; x += 11) c.fillRect((x - 357) * k, (442 - 453) * k, 3 * k, 14 * k);
		}
	};
	c.drawImage(img, -357 * k, -453 * k, 712 * k, 474 * k);
	tyres();
	if (o.eyes) {
		// Abscar at the wheel, seen through the rear glass
		const ex = -14 * k;
		const ey = -330 * k;
		c.fillStyle = 'rgba(5,5,7,0.92)';
		c.beginPath();
		c.ellipse(ex, ey, 34 * k, 42 * k, 0, 0, Math.PI * 2);
		c.fill();
		c.save();
		c.shadowColor = '#ff1a1a';
		c.shadowBlur = w * 0.04;
		c.fillStyle = '#ff2020';
		c.fillRect(ex - 24 * k, ey - 6 * k, 16 * k, 7 * k);
		c.fillRect(ex + 8 * k, ey - 6 * k, 16 * k, 7 * k);
		c.restore();
	}
	if (o.glow) {
		// braking / crashed: the lamps flare
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const lx of [-292, 283]) {
			const g = c.createRadialGradient(lx * k, -225 * k, 0, lx * k, -225 * k, 70 * k);
			g.addColorStop(0, 'rgba(255,60,40,0.6)');
			g.addColorStop(1, 'rgba(255,30,20,0)');
			c.fillStyle = g;
			c.fillRect((lx - 70) * k, -295 * k, 140 * k, 140 * k);
		}
		c.restore();
	}
	c.restore();
	return (474 - 21) * k - drop;
}

function drawV70Back(c: Ctx, m: CarModel, w: number, o: BackOpts, tune: CarTune): number {
	// (2026-11-30, round 3): traced 1:1 from the rear view the user made for his car. Wide and low (it already sits on
	// its coilovers, so only the garage's lowering moves it further), a big rear glass under a roof spoiler with the
	// high brake light, tail lamps that climb the pillars and step out into a block with a smoked band, a plate with a
	// chevron crease above it, a black step pad, a lower bumper line, the tow bar.
	const W = 186;
	const s = w / W;
	const p = tune.paint ?? m.paint;
	const drop = Math.max(0, Math.min(3, tune.drop)) * 1.6;
	const ink = '#0a0b0d';
	c.save();
	c.scale(s, -s);
	c.lineJoin = 'round';
	if (tune.neon) {
		const pulse = 0.8 + Math.sin((o.t ?? 0) * 3) * 0.2;
		const g = c.createRadialGradient(0, 0, 4, 0, 0, W * 0.75);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},${0.7 * pulse})`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.save();
		c.scale(1, 0.18);
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, 0, W * 0.75, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	// the tyres, all but hidden under the low bumper corners
	for (const sd of [-1, 1]) {
		c.fillStyle = '#060607';
		c.beginPath();
		c.roundRect(sd > 0 ? 70 : -92, -1, 22, 18, 5);
		c.fill();
	}
	c.translate(0, -drop);
	// the body
	const right: [number, number, number?][] = [
		[76, 1, 6],
		[90, 8, 8],
		[93, 24, 8],
		[93, 62, 3],
		[88, 74, 3],
		[66, 113, 4],
		[60, 116, 3]
	];
	const full: [number, number, number?][] = [...right, ...mirrorX(right)];
	c.fillStyle = bodyFill(c, p, tune.finish, 1, 116);
	rp(c, full);
	c.fill();
	c.strokeStyle = ink;
	c.lineWidth = 1.3;
	c.stroke();
	c.save();
	rp(c, full);
	c.clip();
	// light on the rounded bumper corners and along the tailgate's lower edge
	for (const sd of [-1, 1]) {
		const g = c.createRadialGradient(sd * 82, 36, 2, sd * 82, 36, 18);
		g.addColorStop(0, 'rgba(255,255,255,0.3)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = g;
		c.fillRect(sd * 82 - 20, 16, 40, 40);
	}
	if (tune.vinyl === 'stripes') {
		c.fillStyle = tune.vinylColor;
		c.fillRect(-15, 0, 10, 117);
		c.fillRect(5, 0, 10, 117);
	} else if (tune.vinyl === 'twotone') {
		c.fillStyle = tune.vinylColor;
		c.fillRect(-100, -4, 200, 28);
	}
	c.restore();
	const crease = (pts: [number, number][], k = 0.4) => {
		for (const [col, dy, lw] of [
			['rgba(0,0,0,0.35)', -0.7, 1],
			[`rgba(255,255,255,${k})`, 0, 0.8]
		] as [string, number, number][]) {
			c.strokeStyle = col;
			c.lineWidth = lw;
			c.beginPath();
			c.moveTo(pts[0][0], pts[0][1] + dy);
			for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2 + dy);
			c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + dy);
			c.stroke();
		}
	};
	// the tailgate's edges: down from the glass, curving in along the bottom above the step pad
	c.strokeStyle = 'rgba(0,0,0,0.55)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-67, 71);
	c.lineTo(-63, 34);
	c.quadraticCurveTo(-62, 30, -56, 30);
	c.lineTo(56, 30);
	c.quadraticCurveTo(62, 30, 63, 34);
	c.lineTo(67, 71);
	c.stroke();
	// a chevron crease from the lamps down toward the plate, the line under the glass
	crease([
		[-64, 66],
		[-34, 59],
		[0, 57],
		[34, 59],
		[64, 66]
	], 0.35);
	crease([
		[-66, 69],
		[0, 69],
		[66, 69]
	], 0.25);
	// the black step pad on top of the bumper, the lower bumper line, the dark lip
	c.fillStyle = lg(c, 0, 24.5, 0, 29, [
		[0, '#111214'],
		[1, '#2e3034']
	]);
	c.beginPath();
	c.roundRect(-63, 24.5, 126, 4.5, 2);
	c.fill();
	crease([
		[-90, 20],
		[-84, 14],
		[0, 14],
		[84, 14],
		[90, 20]
	], 0.35);
	c.fillStyle = '#1a1b1e';
	c.beginPath();
	c.roundRect(-78, 0.5, 156, 4, 2);
	c.fill();
	// the plate in a dark frame (no text)
	c.fillStyle = '#1c1d20';
	c.beginPath();
	c.roundRect(-31, 41, 62, 14, 2);
	c.fill();
	c.fillStyle = '#f4f4f0';
	c.fillRect(-29.5, 42.5, 59, 11);
	c.fillStyle = '#1d4fb8';
	c.fillRect(-29.5, 42.5, 5, 11);
	// the tow bar
	c.fillStyle = '#4a4440';
	c.fillRect(-1.6, 2, 3.2, 8);
	c.beginPath();
	c.arc(0, 10.5, 3.2, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.25)';
	c.beginPath();
	c.arc(-1, 11.5, 1.2, 0, Math.PI * 2);
	c.fill();
	// the big rear glass: wider at the bottom, rounded corners
	const tint = Math.max(0, Math.min(3, tune.tint));
	rp(c, [
		[-66, 71.5, 5],
		[66, 71.5, 5],
		[59, 108, 8],
		[-59, 108, 8]
	]);
	c.fillStyle = lg(c, 0, 71.5, 0, 108, [
		[0, GLASS[tint][1]],
		[1, GLASS[tint][0]]
	]);
	c.fill();
	c.strokeStyle = '#121316';
	c.lineWidth = 1.6;
	c.stroke();
	c.save();
	c.clip();
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.beginPath();
	c.moveTo(-50, 71.5);
	c.lineTo(-30, 71.5);
	c.lineTo(-10, 108);
	c.lineTo(-30, 108);
	c.closePath();
	c.fill();
	c.restore();
	if (o.eyes) {
		c.fillStyle = 'rgba(5,5,7,0.92)';
		c.beginPath();
		c.ellipse(-6, 86, 10, 12, 0, 0, Math.PI * 2);
		c.fill();
		c.save();
		c.shadowColor = '#ff1a1a';
		c.shadowBlur = w * 0.04;
		c.fillStyle = '#ff2020';
		c.fillRect(-12.5, 89, 4.6, 2.2);
		c.fillRect(-3.5, 89, 4.6, 2.2);
		c.restore();
	}
	// the wiper along the bottom of the glass
	c.strokeStyle = '#08090a';
	c.lineWidth = 1.6;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(1, 73);
	c.lineTo(-49, 73.6);
	c.stroke();
	c.fillStyle = '#08090a';
	c.beginPath();
	c.arc(1, 72.6, 2.2, 0, Math.PI * 2);
	c.fill();
	// the tail lamps: up the pillar beside the glass, stepping out at the shoulder into a block with a smoked band
	const lampCol = o.glow ? '#ff4040' : '#c81d1d';
	const lamp: [number, number, number?][] = [
		[58, 110, 2],
		[66, 112.5, 2],
		[88, 74, 2],
		[92, 69, 2],
		[92.5, 51, 2],
		[90, 49, 2],
		[62, 49, 2],
		[70, 69, 2],
		[67, 78, 2]
	];
	for (const sd of [1, -1]) {
		const pts = sd > 0 ? lamp : mirrorX(lamp);
		c.save();
		c.shadowColor = '#ff2020';
		c.shadowBlur = w * (o.glow ? 0.08 : 0.008);
		rp(c, pts);
		c.fillStyle = lg(c, 0, 49, 0, 112, [
			[0, shade(lampCol, -0.3)],
			[0.35, lampCol],
			[1, shade(lampCol, 0.2)]
		]);
		c.fill();
		c.restore();
		c.save();
		rp(c, pts);
		c.clip();
		// the smoked band across the block (its outer part), a thin divider under it
		c.fillStyle = lg(c, 0, 59, 0, 69, [
			[0, '#3a3234'],
			[1, '#6a5c5c']
		]);
		c.fillRect(sd > 0 ? 71 : -93, 59, 22, 10);
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.fillRect(sd > 0 ? 60 : -93, 58.5, 33, 0.8);
		// gloss up the pillar part
		c.fillStyle = 'rgba(255,255,255,0.35)';
		c.beginPath();
		c.moveTo(sd * 61, 109);
		c.lineTo(sd * 62.6, 109);
		c.lineTo(sd * 76, 78);
		c.lineTo(sd * 74.4, 78);
		c.closePath();
		c.fill();
		c.restore();
		c.strokeStyle = ink;
		c.lineWidth = 0.9;
		rp(c, pts);
		c.stroke();
	}
	// the roof spoiler over the glass, dark underneath, the high brake light
	rp(c, [
		[-62, 108.5, 2],
		[62, 108.5, 2],
		[60, 115.5, 4],
		[-60, 115.5, 4]
	]);
	c.fillStyle = bodyFill(c, p, tune.finish, 108, 116);
	c.fill();
	c.strokeStyle = ink;
	c.lineWidth = 1;
	c.stroke();
	c.fillStyle = '#121316';
	c.fillRect(-58, 108.5, 116, 1.8);
	c.fillStyle = o.glow ? '#ff4040' : '#b81c1e';
	c.fillRect(-20, 109.2, 40, 1.6);
	// silver roof rails curling down at the back, the fin antenna
	c.strokeStyle = lg(c, 0, 112, 0, 120, [
		[0, '#8a9098'],
		[1, '#eef1f4']
	]);
	c.lineWidth = 3;
	c.lineCap = 'round';
	for (const sd of [-1, 1]) {
		c.beginPath();
		c.moveTo(sd * 60, 113);
		c.quadraticCurveTo(sd * 58, 119.5, sd * 51, 118.5);
		c.stroke();
	}
	c.fillStyle = '#4a4440';
	c.beginPath();
	c.moveTo(-3, 115.5);
	c.quadraticCurveTo(0, 121, 3, 115.5);
	c.closePath();
	c.fill();
	if (tune.wing === 'gt' || tune.wing === 'tall') {
		const tall = tune.wing === 'tall';
		c.fillStyle = '#151618';
		c.fillRect(-44, 116, 4, tall ? 12 : 7);
		c.fillRect(40, 116, 4, tall ? 12 : 7);
		c.fillStyle = bodyFill(c, p, tune.finish, 116, 130);
		c.fillRect(-66, 116 + (tall ? 12 : 7), 132, 5);
	}
	c.restore();
	return (120 + drop) * s;
}

// ---------------------------------------------------------------------------------------------------------------------
// from above

/** centimetres → the drift oval's car units (its old coupé was 41 long, then scaled 1.3 by the caller) */
export const TOP_SCALE = 41 / 470;

/**
 * The car from above in local units: centred on (0, 0), the front toward +x. `steer` turns the front wheels.
 */
export function drawCarModelTop(c: Ctx, m: CarModel, o: { tune?: Partial<CarTune>; steer?: number; t?: number } = {}) {
	const tune: CarTune = { ...STOCK_TUNE, ...o.tune };
	const sh = shapeOf(m);
	const W = sh.w;
	const L = m.length;
	const p = tune.paint ?? m.paint;
	const half = W / 2;
	const X = (x: number) => x - L / 2;
	const race = tune.kit === 'race';
	let wmin = Infinity;
	let wmax = -Infinity;
	for (const win of m.windows)
		for (const v of win) {
			wmin = Math.min(wmin, v[0]);
			wmax = Math.max(wmax, v[0]);
		}
	const cowl = X(m.hood[0]);
	const roofF = X(wmax - 50);
	const roofR = X(wmin + 12);
	const rgBase = m.wagon ? X(m.deck[0] + 4) : X(Math.max(m.deck[0] + 30, wmin - 40));
	c.save();
	c.scale(TOP_SCALE, TOP_SCALE);
	c.lineJoin = 'round';
	// underglow / headlamp cones (lit)
	c.save();
	c.globalCompositeOperation = 'lighter';
	if (tune.neon) {
		const g = c.createRadialGradient(0, 0, 10, 0, 0, L * 0.6);
		g.addColorStop(0, `rgba(${rgbOf(tune.neon)},0.5)`);
		g.addColorStop(1, `rgba(${rgbOf(tune.neon)},0)`);
		c.fillStyle = g;
		c.beginPath();
		c.ellipse(0, 0, L * 0.6, W * 0.75, 0, 0, Math.PI * 2);
		c.fill();
	}
	const hl = c.createLinearGradient(L / 2, 0, L / 2 + 1100, 0);
	hl.addColorStop(0, 'rgba(255,245,200,0.4)');
	hl.addColorStop(1, 'rgba(255,245,200,0)');
	c.fillStyle = hl;
	for (const side of [-1, 1]) {
		c.beginPath();
		c.moveTo(L / 2 - 10, side * (half - 30));
		c.lineTo(L / 2 + 1100, side * (half - 30) - 300);
		c.lineTo(L / 2 + 1100, side * (half - 30) + 300);
		c.closePath();
		c.fill();
	}
	c.restore();
	// shadow
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.roundRect(-L / 2 + 10, -half + 10, L, W, 30);
	c.fill();
	// wheels at the corners (the front ones turn)
	const tl = m.wheelR * 1.7;
	const tw = 22;
	for (const [ax, front] of [
		[m.axles[1], true],
		[m.axles[0], false]
	] as [number, boolean][])
		for (const side of [-1, 1]) {
			c.save();
			c.translate(X(ax), side * (half - tw / 2 + (race ? 8 : 3)));
			if (front) c.rotate((o.steer ?? 0) * 0.45);
			c.fillStyle = '#0a0a0c';
			c.beginPath();
			c.roundRect(-tl / 2, -tw / 2, tl, tw, 6);
			c.fill();
			c.restore();
		}
	// body plan: boxy Volvos, rounder Japanese cars
	const rf = sh.coupe || m.id === 'impreza-bugeye' || m.id === 'v70p2' ? 34 : 14;
	const body = new Path2D();
	body.roundRect(-L / 2, -half, L, W, [14, rf, rf, 14]);
	c.fillStyle = lg(c, 0, -half, 0, half, [
		[0, shade(p, -0.4)],
		[0.5, tune.finish === 'matte' ? shade(p, 0.05) : shade(p, 0.25)],
		[1, shade(p, -0.4)]
	]);
	c.fill(body);
	if (race)
		for (const ax of m.axles)
			for (const side of [-1, 1]) {
				c.fillStyle = shade(p, -0.15);
				c.beginPath();
				c.ellipse(X(ax), side * (half - 4), m.wheelR + 10, 12, 0, 0, Math.PI * 2);
				c.fill();
			}
	c.strokeStyle = '#000';
	c.lineWidth = 2.4;
	c.stroke(body);
	// vinyls
	c.save();
	c.clip(body);
	c.fillStyle = tune.vinylColor;
	if (tune.vinyl === 'stripes') {
		c.fillRect(-L / 2, -22, L, 14);
		c.fillRect(-L / 2, 8, L, 14);
	} else if (tune.vinyl === 'checker') {
		for (let x = -L / 2; x < L / 2; x += 12) for (const side of [-1, 1]) if (Math.round(x / 12) % 2) c.fillRect(x, side > 0 ? half - 14 : -half + 2, 12, 12);
	} else if (tune.vinyl === 'twotone') {
		c.fillRect(-L / 2, -half, L, 24);
		c.fillRect(-L / 2, half - 24, L, 24);
	} else if (tune.vinyl === 'slash') {
		c.beginPath();
		c.moveTo(roofR - 30, -half);
		c.lineTo(roofR + 10, -half);
		c.lineTo(roofF + 30, half);
		c.lineTo(roofF - 10, half);
		c.closePath();
		c.fill();
	} else if (tune.vinyl === 'flames') {
		const g = lg(c, L / 2, 0, cowl - 60, 0, [
			[0, '#fff2a0'],
			[0.4, '#ff8a1a'],
			[1, tune.vinylColor]
		]);
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(L / 2, -half * 0.7);
		for (let i = 0; i <= 6; i++) {
			const y = -half * 0.7 + (half * 1.4 * i) / 6;
			const reach = cowl - 20 - (i % 2 ? 50 : 0) - Math.sin(i * 1.3) * 30;
			c.quadraticCurveTo((L / 2 + reach) / 2, y - 10, reach, y);
		}
		c.lineTo(L / 2, half * 0.7);
		c.closePath();
		c.fill();
	}
	c.restore();
	// bonnet parts
	if (tune.hood === 'carbon') {
		c.save();
		c.clip(body);
		c.fillStyle = '#18191c';
		c.fillRect(cowl, -half + 12, L / 2 - cowl, W - 24);
		c.fillStyle = 'rgba(255,255,255,0.08)';
		for (let x = cowl; x < L / 2; x += 8) for (let y = -half + 12; y < half - 12; y += 8) if (((x + y) / 8) % 2 < 1) c.fillRect(x, y, 4, 4);
		c.restore();
	} else if (tune.hood === 'scoop' || (tune.hood === 'stock' && m.stockHood)) {
		c.fillStyle = shade(p, -0.25);
		c.beginPath();
		c.roundRect(cowl + 20, -26, 50, 52, 8);
		c.fill();
		c.fillStyle = '#050506';
		c.fillRect(cowl + 62, -20, 6, 40);
	} else if (tune.hood === 'vents') {
		c.fillStyle = '#08090a';
		for (const y of [-34, -26, 26, 34]) c.fillRect(cowl + 30, y - 2, 40, 3);
	}
	// glass + roof
	const tint = Math.max(0, Math.min(3, tune.tint));
	const glass = lg(c, 0, -half, 0, half, [
		[0, GLASS[tint][1]],
		[0.5, GLASS[tint][0]],
		[1, GLASS[tint][1]]
	]);
	const gw = half - 18;
	c.fillStyle = glass;
	c.beginPath();
	c.moveTo(cowl, -gw);
	c.lineTo(roofF, -gw + 8);
	c.lineTo(roofF, gw - 8);
	c.lineTo(cowl, gw);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 0, -gw, 0, gw, [
		[0, shade(p, -0.35)],
		[0.5, shade(p, 0.1)],
		[1, shade(p, -0.35)]
	]);
	c.beginPath();
	c.roundRect(roofR, -gw + 8, roofF - roofR, (gw - 8) * 2, 10);
	c.fill();
	if (tune.vinyl === 'stripes') {
		c.fillStyle = tune.vinylColor;
		c.fillRect(roofR, -22, roofF - roofR, 14);
		c.fillRect(roofR, 8, roofF - roofR, 14);
	} else if (tune.vinyl === 'number') {
		c.fillStyle = tune.vinylColor;
		c.beginPath();
		c.arc((roofR + roofF) / 2, 0, Math.min(36, gw - 14), 0, Math.PI * 2);
		c.fill();
		c.save();
		c.translate((roofR + roofF) / 2, 0);
		c.rotate(Math.PI / 2);
		c.fillStyle = '#111';
		c.font = '900 40px "Arial Black", Impact, sans-serif';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText('27', 0, 2);
		c.restore();
	}
	c.fillStyle = glass;
	c.beginPath();
	c.moveTo(roofR, -gw + 8);
	c.lineTo(rgBase, -gw);
	c.lineTo(rgBase, gw);
	c.lineTo(roofR, gw - 8);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.35)';
	c.beginPath();
	c.moveTo(cowl + 10, -gw + 8);
	c.lineTo(cowl + 24, -gw + 12);
	c.lineTo(roofF - 6, 10);
	c.lineTo(roofF - 18, 10);
	c.closePath();
	c.fill();
	// mirrors
	c.fillStyle = shade(p, -0.3);
	c.fillRect(cowl - 24, -half - 10, 20, 12);
	c.fillRect(cowl - 24, half - 2, 20, 12);
	// wing
	const wing = tune.wing === 'stock' ? (m.stockWing ? 'gt' : 'none') : tune.wing;
	if (wing !== 'none' && !m.wagon) {
		const depth = wing === 'duck' ? 10 : wing === 'gt' ? 22 : 30;
		c.fillStyle = wing === 'duck' ? shade(p, 0.1) : '#121214';
		c.fillRect(-L / 2 + 2, -half + 4, depth, W - 8);
		if (wing !== 'duck') {
			c.fillStyle = p;
			c.fillRect(-L / 2 + 6, -half + 6, depth - 8, W - 12);
		}
	} else if (wing !== 'none') {
		c.fillStyle = shade(p, -0.2);
		c.fillRect(rgBase - 14, -gw, 14, gw * 2);
	}
	// lamps
	c.fillStyle = '#fff6c8';
	c.beginPath();
	c.roundRect(L / 2 - 8, -half + 14, 7, 34, 3);
	c.roundRect(L / 2 - 8, half - 48, 7, 34, 3);
	c.fill();
	c.fillStyle = '#ff2a2a';
	c.fillRect(-L / 2 + 1, -half + 10, 6, 34);
	c.fillRect(-L / 2 + 1, half - 44, 6, 34);
	if (tune.kit !== 'stock') {
		c.fillStyle = '#111';
		c.fillRect(L / 2 - 2, -half + 10, 8, W - 20);
	}
	c.restore();
}

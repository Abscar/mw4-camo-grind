/**
 * The garage cars (carModelsArt.ts) from two more angles, styled the way you built them (garage.ts):
 * - `drawCarModelBack`: from behind, for the car run's road dash (carRunArt.ts): body, rear glass with your tint, the
 *   model's kind of tail lamps, bumper, plate, wing, diffuser, underglow; Abscar's red eyes in the rear window;
 * - `drawCarModelTop`: from above, for the drift oval (driftArt.ts): bonnet, glass, roof, vinyls, wing, arches, the
 *   front wheels turning with the steering, lamps, underglow.
 * Our own drawings, no badges. Widths are the real cars' (cm); every model is drawn to the same scale.
 */
import { shade, STOCK_TUNE, type CarModel, type CarTune } from './carModelsArt.ts';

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

/**
 * Abscars Madness: car models in side view (2026-11-30, the user: "lite modeller till bilar. Volvo 244, 245, 744,
 * 745, 940, 945 … V70 fas 2 … Subaru Impreza bug-eye … Nissan Silvias … AE86 … så lika som möjligt").
 * Our own drawings of real-world classics: proportions from the real measurements, NO badges, logos or names on
 * the cars themselves.
 *
 * Each model is authored in centimetres: x from the rear bumper forward, y up from the ground. `drawCarModel` draws
 * it in world units (1 unit = 5 cm by default), wheels standing on y, the front facing +x (dir -1 faces left).
 *
 * Garage styling (`CarTune`, the user: "skruvar och donar på bilen och stylar och lackar", old street-racing games as
 * inspiration, our own parts): paint + finish, rims + rim colour, lowering, wings, body kits, bonnets, window tint,
 * underglow and vinyls. Every part is drawn generically from a few anchor points per model (`deck`, `hood`).
 */
import { CAR_SPRITE_DATA, type CarSpriteFit } from './carSpriteData.ts';

type Ctx = CanvasRenderingContext2D;
/** x cm from the rear, y cm up, optional corner radius */
type P = [number, number, number?];

/** split7 = the V70's own split seven-spoke wheels (factory only, not sold in the garage) */
export type WheelStyle = 'hubcap' | 'slots' | 'star' | 'spoke5' | 'mesh' | 'spoke8' | 'split7';
export type Finish = 'gloss' | 'metallic' | 'pearl' | 'matte' | 'chrome';
export type WingKind = 'stock' | 'none' | 'duck' | 'gt' | 'tall';
export type KitKind = 'stock' | 'street' | 'race';
export type HoodKind = 'stock' | 'scoop' | 'vents' | 'carbon';
export type VinylKind = 'none' | 'stripes' | 'flames' | 'slash' | 'checker' | 'number' | 'twotone';

/** everything the garage can change; ids are stored, never rename them */
export interface CarTune {
	/** null = the model's factory colour */
	paint: string | null;
	finish: Finish;
	/** 'stock' = the model's own wheels */
	rim: WheelStyle | 'stock';
	rimColor: string;
	/** lowering steps 0..3 */
	drop: number;
	wing: WingKind;
	kit: KitKind;
	hood: HoodKind;
	/** window tint 0 (light) .. 3 (limo) */
	tint: number;
	/** underglow colour, null = off */
	neon: string | null;
	vinyl: VinylKind;
	vinylColor: string;
}

export const STOCK_TUNE: CarTune = {
	paint: null,
	finish: 'gloss',
	rim: 'stock',
	rimColor: '#cfd3d8',
	drop: 0,
	wing: 'stock',
	kit: 'stock',
	hood: 'stock',
	tint: 1,
	neon: null,
	vinyl: 'none',
	vinylColor: '#f4f4f4'
};

export interface CarModel {
	id: string;
	name: string;
	years: string;
	/** bumper to bumper, cm */
	length: number;
	/** rear and front axle, cm from the rear */
	axles: [number, number];
	/** tyre radius, cm; rimK = rim radius / tyre radius */
	wheelR: number;
	rimK: number;
	/** the body's lower edge between the wheels */
	sill: number;
	/** the belt line (bottom of the side windows), for the shading */
	belt: number;
	/** silhouette from the rear-bottom corner over the roof to the front-bottom corner */
	body: P[];
	windows: P[][];
	paint: string;
	wheel: WheelStyle;
	rim: string;
	/** window frame colour (chrome / black rubber) */
	frame: string;
	/** where a wing sits: the rear top of the boot (or the roof's rear edge on a wagon) */
	deck: [number, number];
	/** a wagon gets roof spoilers instead of boot wings */
	wagon?: boolean;
	/** the bonnet: cowl (x, y) to front edge (x, y) */
	hood: [number, number, number, number];
	details: (k: Kit) => void;
	/** factory wing / bonnet scoop, drawn only while that part is 'stock' */
	stockWing?: (k: Kit) => void;
	stockHood?: (k: Kit) => void;
	/** cm the car sits lower than factory before any garage lowering (Abscar's V70 is on coilovers) */
	lower?: number;
}

// ---------- colour helpers ----------

function rgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** k > 0 lightens toward white, k < 0 darkens toward black */
export function shade(hex: string, k: number): string {
	const [r, g, b] = rgb(hex);
	const t = k > 0 ? 255 : 0;
	const a = Math.abs(k);
	const f = (v: number) => Math.round(v + (t - v) * a);
	return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// ---------- path helpers (cm space, y up) ----------

function rpath(p: Path2D | Ctx, pts: P[], closed: boolean) {
	const n = pts.length;
	if (closed) {
		const a = pts[n - 1];
		const b = pts[0];
		p.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
		for (let i = 0; i < n; i++) {
			const v = pts[i];
			const w = pts[(i + 1) % n];
			if (v[2]) p.arcTo(v[0], v[1], w[0], w[1], v[2]);
			else p.lineTo(v[0], v[1]);
		}
		p.closePath();
	} else {
		p.moveTo(pts[0][0], pts[0][1]);
		for (let i = 1; i < n - 1; i++) {
			const v = pts[i];
			const w = pts[i + 1];
			if (v[2]) p.arcTo(v[0], v[1], w[0], w[1], v[2]);
			else p.lineTo(v[0], v[1]);
		}
		p.lineTo(pts[n - 1][0], pts[n - 1][1]);
	}
}

const ARCH_GAP = 4.5;

function bodyPath(m: CarModel): Path2D {
	const p = new Path2D();
	rpath(p, m.body, false);
	// underside, front to rear, with the wheel arches cut out
	const R = m.wheelR;
	const A = R + ARCH_GAP;
	const dy = m.sill - R;
	const dx = Math.sqrt(Math.max(0, A * A - dy * dy));
	const a0 = Math.atan2(dy, dx);
	for (const ax of [m.axles[1], m.axles[0]]) {
		p.lineTo(ax + dx, m.sill);
		p.arc(ax, R, A, a0, Math.PI - a0, false);
		p.lineTo(ax - dx, m.sill);
	}
	p.closePath();
	return p;
}

const PATHS = new Map<string, Path2D>();
function pathOf(m: CarModel) {
	let p = PATHS.get(m.id);
	if (!p) PATHS.set(m.id, (p = bodyPath(m)));
	return p;
}

function topOf(m: CarModel) {
	let h = 0;
	for (const v of m.body) h = Math.max(h, v[1]);
	return h;
}

// ---------- the detail kit each model uses ----------

export class Kit {
	readonly c: Ctx;
	readonly m: CarModel;
	readonly path: Path2D;
	constructor(c: Ctx, m: CarModel, path: Path2D) {
		this.c = c;
		this.m = m;
		this.path = path;
	}
	get paint() {
		return this.m.paint;
	}
	poly(pts: P[], fill: string | CanvasGradient, stroke?: string, lw = 0.8) {
		const c = this.c;
		c.beginPath();
		rpath(c, pts, true);
		c.fillStyle = fill;
		c.fill();
		if (stroke) {
			c.strokeStyle = stroke;
			c.lineWidth = lw;
			c.stroke();
		}
	}
	box(x0: number, y0: number, x1: number, y1: number, r: number): P[] {
		return [
			[x0, y0, r],
			[x1, y0, r],
			[x1, y1, r],
			[x0, y1, r]
		];
	}
	vgrad(y0: number, y1: number, stops: [number, string][]) {
		const g = this.c.createLinearGradient(0, y0, 0, y1);
		for (const [k, s] of stops) g.addColorStop(k, s);
		return g;
	}
	/** a chunky bumper: rounded block, light top edge, optional rub strip */
	bumper(x0: number, x1: number, y0: number, y1: number, col: string, strip?: string) {
		const g = this.vgrad(y0, y1, [
			[0, shade(col, -0.35)],
			[0.55, col],
			[0.85, shade(col, 0.25)],
			[1, shade(col, 0.05)]
		]);
		this.poly(this.box(x0, y0, x1, y1, 3.5), g, '#0b0c0e', 0.7);
		if (strip) {
			const m = (y0 + y1) / 2;
			this.poly(this.box(x0 + 1.5, m - 2, x1 - 1.5, m + 2.2, 1.5), strip);
			this.line([
				[x0 + 2, m + 2.2],
				[x1 - 2, m + 2.2]
			], 'rgba(255,255,255,0.35)', 0.5);
		}
	}
	/** a lamp lens: gradient glass with a gloss line */
	lamp(pts: P[], col: string, inner?: { pts: P[]; col: string }) {
		let y0 = Infinity;
		let y1 = -Infinity;
		for (const v of pts) {
			y0 = Math.min(y0, v[1]);
			y1 = Math.max(y1, v[1]);
		}
		this.poly(pts, this.vgrad(y0, y1, [
			[0, shade(col, -0.45)],
			[0.6, col],
			[1, shade(col, 0.45)]
		]), '#0b0c0e', 0.7);
		if (inner) this.poly(inner.pts, inner.col);
		this.c.save();
		this.c.beginPath();
		rpath(this.c, pts, true);
		this.c.clip();
		this.c.fillStyle = 'rgba(255,255,255,0.35)';
		this.c.fillRect(-10, y1 - (y1 - y0) * 0.22, 600, (y1 - y0) * 0.1);
		this.c.restore();
	}
	line(pts: P[], col: string, lw: number) {
		const c = this.c;
		c.beginPath();
		rpath(c, pts, false);
		c.strokeStyle = col;
		c.lineWidth = lw;
		c.lineCap = 'round';
		c.lineJoin = 'round';
		c.stroke();
	}
	/** a panel gap: a dark cut with a light bevel under it */
	seam(pts: P[]) {
		this.line(pts.map(([x, y, r]) => [x + 0.5, y - 0.6, r] as P), 'rgba(255,255,255,0.18)', 0.6);
		this.line(pts, 'rgba(0,0,0,0.55)', 0.7);
	}
	/** a body crease catching the light */
	crease(pts: P[], k = 0.35) {
		this.line(pts.map(([x, y, r]) => [x, y - 0.8, r] as P), 'rgba(0,0,0,0.18)', 1.2);
		this.line(pts, `rgba(255,255,255,${k})`, 0.8);
	}
	handle(x: number, y: number, col = '#1a1b1e', w = 13) {
		this.poly(this.box(x - w / 2, y - 1.6, x + w / 2, y + 1.6, 1.5), col, 'rgba(0,0,0,0.6)', 0.5);
		this.line([
			[x - w / 2 + 1, y + 1],
			[x + w / 2 - 1, y + 1]
		], 'rgba(255,255,255,0.35)', 0.4);
	}
	mirror(x: number, y: number, col: string) {
		this.poly([
			[x - 3, y - 1, 1],
			[x + 3, y - 1, 1],
			[x + 2, y + 4],
			[x - 7, y + 9, 3],
			[x - 15, y + 8, 3],
			[x - 15, y + 1, 3]
		], this.vgrad(y - 1, y + 9, [
			[0, shade(col, -0.3)],
			[1, shade(col, 0.2)]
		]), '#0b0c0e', 0.6);
	}
	/** a side moulding / rub strip */
	strip(x0: number, x1: number, y0: number, y1: number, col: string, chrome = false) {
		this.poly(this.box(x0, y0, x1, y1, (y1 - y0) / 2), this.vgrad(y0, y1, [
			[0, shade(col, -0.3)],
			[1, shade(col, 0.25)]
		]), 'rgba(0,0,0,0.5)', 0.4);
		if (chrome) this.line([
			[x0 + 2, y1 - 0.8],
			[x1 - 2, y1 - 0.8]
		], '#d9dde2', 0.7);
	}
	rails(x0: number, x1: number, roof: number) {
		const c = '#1d1e21';
		this.poly(this.box(x0, roof, x1, roof + 3.4, 1.7), c, '#000', 0.5);
		this.poly(this.box(x0 - 3, roof - 0.5, x0 + 6, roof + 4, 1.5), '#111', undefined);
		this.poly(this.box(x1 - 6, roof - 0.5, x1 + 3, roof + 4, 1.5), '#111', undefined);
		this.line([
			[x0 + 2, roof + 3],
			[x1 - 2, roof + 3]
		], 'rgba(255,255,255,0.3)', 0.5);
	}
	/** paint everything below y in another colour (two-tone, black cladding) */
	lower(y: number, col: string) {
		const c = this.c;
		c.save();
		c.clip(this.path);
		c.fillStyle = this.vgrad(0, y, [
			[0, shade(col, -0.3)],
			[1, shade(col, 0.15)]
		]);
		c.fillRect(-20, -5, 560, y + 5);
		c.strokeStyle = '#0a0b0d';
		c.lineWidth = 2.2;
		c.stroke(this.path);
		c.restore();
	}
	circle(x: number, y: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 0.6) {
		const c = this.c;
		c.beginPath();
		c.arc(x, y, r, 0, Math.PI * 2);
		c.fillStyle = fill;
		c.fill();
		if (stroke) {
			c.strokeStyle = stroke;
			c.lineWidth = lw;
			c.stroke();
		}
	}
}

// ---------- wheels ----------

function wheel(c: Ctx, m: CarModel, cx: number, spin: number) {
	const R = m.wheelR;
	const r = R * m.rimK;
	// tyre with a soft sidewall
	const tyre = c.createRadialGradient(cx, R, r, cx, R, R);
	tyre.addColorStop(0, '#2b2d31');
	tyre.addColorStop(0.35, '#18191b');
	tyre.addColorStop(0.9, '#0f1011');
	tyre.addColorStop(1, '#060607');
	c.fillStyle = tyre;
	c.beginPath();
	c.arc(cx, R, R, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.07)';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(cx, R, R * 0.86, Math.PI * 0.15, Math.PI * 0.85);
	c.stroke();

	const rim = m.rim;
	const face = c.createLinearGradient(cx, R + r, cx, R - r);
	face.addColorStop(0, shade(rim, 0.55));
	face.addColorStop(0.45, rim);
	face.addColorStop(1, shade(rim, -0.4));
	const lip = (w: number) => {
		c.strokeStyle = face;
		c.lineWidth = w;
		c.beginPath();
		c.arc(cx, R, r - w / 2, 0, Math.PI * 2);
		c.stroke();
	};
	const dark = '#121316';
	c.save();
	c.translate(cx, R);
	c.rotate(-spin);
	c.translate(-cx, -R);
	const at = (a: number, d: number): [number, number] => [cx + Math.cos(a) * d, R + Math.sin(a) * d];
	switch (m.wheel) {
		case 'hubcap': {
			// black steel rim, a domed silver hubcap with dimples
			c.fillStyle = '#26282c';
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			const cap = c.createRadialGradient(cx - r * 0.25, R + r * 0.3, 1, cx, R, r * 0.86);
			cap.addColorStop(0, '#ffffff');
			cap.addColorStop(0.55, rim);
			cap.addColorStop(1, shade(rim, -0.45));
			c.fillStyle = cap;
			c.beginPath();
			c.arc(cx, R, r * 0.84, 0, Math.PI * 2);
			c.fill();
			for (let i = 0; i < 8; i++) {
				const [x, y] = at((i * Math.PI) / 4, r * 0.6);
				c.fillStyle = 'rgba(20,22,26,0.75)';
				c.beginPath();
				c.ellipse(x, y, r * 0.11, r * 0.07, (i * Math.PI) / 4, 0, Math.PI * 2);
				c.fill();
			}
			c.fillStyle = shade(rim, -0.2);
			c.beginPath();
			c.arc(cx, R, r * 0.22, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'slots': {
			// a flat turbine-style disc with rounded slots
			c.fillStyle = face;
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = dark;
			for (let i = 0; i < 10; i++) {
				const a = (i * Math.PI * 2) / 10;
				c.save();
				c.translate(...at(a, r * 0.62));
				c.rotate(a);
				c.beginPath();
				c.ellipse(0, 0, r * 0.24, r * 0.085, 0, 0, Math.PI * 2);
				c.fill();
				c.restore();
			}
			c.fillStyle = shade(rim, -0.15);
			c.beginPath();
			c.arc(cx, R, r * 0.26, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'star':
		case 'spoke5': {
			const n = m.wheel === 'star' ? 8 : 5;
			const wIn = m.wheel === 'star' ? 0.1 : 0.16;
			const wOut = m.wheel === 'star' ? 0.13 : 0.26;
			c.fillStyle = dark;
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = face;
			for (let i = 0; i < n; i++) {
				const a = (i * Math.PI * 2) / n + Math.PI / 2;
				const [x0, y0] = at(a - wIn, r * 0.25);
				const [x1, y1] = at(a - wOut / 2, r * 0.9);
				const [x2, y2] = at(a + wOut / 2, r * 0.9);
				const [x3, y3] = at(a + wIn, r * 0.25);
				c.beginPath();
				c.moveTo(x0, y0);
				c.lineTo(x1, y1);
				c.lineTo(x2, y2);
				c.lineTo(x3, y3);
				c.closePath();
				c.fill();
			}
			lip(r * 0.14);
			c.fillStyle = face;
			c.beginPath();
			c.arc(cx, R, r * 0.3, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'mesh': {
			// cross-laced mesh with a polished lip
			c.fillStyle = dark;
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = face;
			c.lineWidth = r * 0.06;
			for (let i = 0; i < 14; i++) {
				const a = (i * Math.PI * 2) / 14;
				for (const s of [0.35, -0.35]) {
					const [x0, y0] = at(a, r * 0.28);
					const [x1, y1] = at(a + s, r * 0.86);
					c.beginPath();
					c.moveTo(x0, y0);
					c.lineTo(x1, y1);
					c.stroke();
				}
			}
			lip(r * 0.17);
			c.fillStyle = face;
			c.beginPath();
			c.arc(cx, R, r * 0.3, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'split7': {
			// seven pairs of thin spokes splitting toward the rim
			c.fillStyle = dark;
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = face;
			for (let i = 0; i < 7; i++) {
				const a = (i * Math.PI * 2) / 7 + Math.PI / 2;
				for (const sd of [-1, 1]) {
					const [x0, y0] = at(a + sd * 0.015, r * 0.26);
					const [x1, y1] = at(a + sd * 0.035, r * 0.9);
					const [x2, y2] = at(a + sd * 0.16, r * 0.9);
					const [x3, y3] = at(a + sd * 0.1, r * 0.26);
					c.beginPath();
					c.moveTo(x0, y0);
					c.lineTo(x1, y1);
					c.lineTo(x2, y2);
					c.lineTo(x3, y3);
					c.closePath();
					c.fill();
				}
			}
			lip(r * 0.1);
			c.fillStyle = face;
			c.beginPath();
			c.arc(cx, R, r * 0.3, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'spoke8': {
			// deep dish: a wide polished lip and thin spokes deep inside
			c.fillStyle = dark;
			c.beginPath();
			c.arc(cx, R, r, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = shade(rim, -0.25);
			c.lineWidth = r * 0.1;
			for (let i = 0; i < 8; i++) {
				const [x0, y0] = at((i * Math.PI) / 4, r * 0.22);
				const [x1, y1] = at((i * Math.PI) / 4, r * 0.66);
				c.beginPath();
				c.moveTo(x0, y0);
				c.lineTo(x1, y1);
				c.stroke();
			}
			lip(r * 0.32);
			c.fillStyle = shade(rim, -0.1);
			c.beginPath();
			c.arc(cx, R, r * 0.24, 0, Math.PI * 2);
			c.fill();
			break;
		}
	}
	// lug nuts / centre
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let i = 0; i < 5; i++) {
		const [x, y] = at((i * Math.PI * 2) / 5, r * 0.16);
		c.beginPath();
		c.arc(x, y, r * 0.035, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
	// a gloss over the top of the rim
	c.strokeStyle = 'rgba(255,255,255,0.35)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.arc(cx, R, r * 0.95, Math.PI * 0.62, Math.PI * 0.88);
	c.stroke();
}

// ---------- the main draw ----------

export interface DrawOpts {
	/** world units per centimetre (default 0.2 = 1 unit per 5 cm) */
	scale?: number;
	/** 1 faces right, -1 faces left */
	dir?: number;
	/** wheel angle in radians */
	spin?: number;
	/** garage styling (missing fields = stock) */
	tune?: Partial<CarTune>;
	/** draw the ground shadow (default true) */
	shadow?: boolean;
	/** seconds, for the underglow pulse */
	t?: number;
}

/** the body paint: a vertical gradient per finish */
function paintGradient(c: Ctx, p: string, finish: Finish, sill: number, b: number, H: number) {
	const g = c.createLinearGradient(0, 0, 0, H);
	const at = (v: number) => Math.min(1, Math.max(0, v / H));
	if (finish === 'matte') {
		g.addColorStop(0, shade(p, -0.4));
		g.addColorStop(at(sill + 10), shade(p, -0.2));
		g.addColorStop(at(b - 20), shade(p, -0.04));
		g.addColorStop(at(b - 2), shade(p, 0.06));
		g.addColorStop(at(b + 1), shade(p, -0.1));
		g.addColorStop(1, shade(p, 0.06));
	} else if (finish === 'chrome') {
		g.addColorStop(0, shade(p, -0.65));
		g.addColorStop(at(sill + 12), shade(p, 0.55));
		g.addColorStop(at(b - 32), shade(p, -0.55));
		g.addColorStop(at(b - 14), shade(p, 0.15));
		g.addColorStop(at(b - 2), shade(p, 0.75));
		g.addColorStop(at(b + 1), shade(p, -0.35));
		g.addColorStop(at(b + 16), shade(p, 0.2));
		g.addColorStop(1, shade(p, 0.7));
	} else {
		const hi = finish === 'pearl' ? 0.42 : 0.32;
		g.addColorStop(0, shade(p, -0.5));
		g.addColorStop(at(sill + 8), shade(p, -0.25));
		g.addColorStop(at(b - 30), p);
		g.addColorStop(at(b - 6), shade(p, hi - 0.1));
		g.addColorStop(at(b - 1), shade(p, hi));
		g.addColorStop(at(b + 1), shade(p, -0.12));
		g.addColorStop(at(b + 14), shade(p, -0.05));
		g.addColorStop(1, shade(p, 0.25));
	}
	return g;
}

/** a fixed sprinkle for metallic flake (same every frame, no flicker) */
const FLAKE: [number, number, number][] = [];
for (let i = 0, s = 7; i < 260; i++) {
	s = (s * 16807) % 2147483647;
	const a = s / 2147483647;
	s = (s * 16807) % 2147483647;
	const b = s / 2147483647;
	s = (s * 16807) % 2147483647;
	FLAKE.push([a, b, s / 2147483647]);
}

function finishOverlay(c: Ctx, m: CarModel, finish: Finish, L: number, H: number) {
	const b = m.belt;
	if (finish === 'metallic' || finish === 'pearl') {
		for (const [fx, fy, k] of FLAKE) {
			c.fillStyle = `rgba(255,255,255,${0.12 + k * 0.28})`;
			c.fillRect(fx * L, m.sill + fy * (H - m.sill), 0.9, 0.9);
		}
	}
	if (finish === 'pearl') {
		// a colour-shifting sheen: cool on top, warm low
		const g = c.createLinearGradient(0, m.sill, L, H);
		g.addColorStop(0, 'rgba(255,170,220,0.16)');
		g.addColorStop(0.5, 'rgba(255,255,255,0)');
		g.addColorStop(1, 'rgba(140,220,255,0.2)');
		c.fillStyle = g;
		c.fillRect(0, 0, L, H);
	}
	if (finish !== 'matte') {
		// a long horizontal reflection on the doors
		const k = finish === 'chrome' ? 0.35 : 0.12;
		const refl = c.createLinearGradient(0, b - 26, 0, b - 14);
		refl.addColorStop(0, 'rgba(255,255,255,0)');
		refl.addColorStop(0.5, `rgba(255,255,255,${k})`);
		refl.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = refl;
		c.fillRect(0, b - 26, L, 12);
	}
}

// ---------- vinyls (clipped to the body) ----------

function vinyl(k: Kit, kind: VinylKind, col: string, L: number) {
	const m = k.m;
	const c = k.c;
	const b = m.belt;
	const [ra, fa] = m.axles;
	const A = m.wheelR + ARCH_GAP;
	c.save();
	c.clip(k.path);
	c.fillStyle = col;
	switch (kind) {
		case 'stripes': {
			for (const [y0, h] of [
				[b - 24, 5],
				[b - 16, 2.5]
			]) {
				c.fillRect(0, y0, L, h);
			}
			break;
		}
		case 'flames': {
			// tongues licking back from the front wheel
			const x0 = Math.min(L - 6, fa + A + 30);
			const y0 = m.sill + 8;
			const y1 = b - 6;
			const g = c.createLinearGradient(x0, 0, x0 - L * 0.55, 0);
			g.addColorStop(0, '#fff2a0');
			g.addColorStop(0.25, '#ffb21a');
			g.addColorStop(0.6, col);
			g.addColorStop(1, col);
			c.fillStyle = g;
			c.beginPath();
			c.moveTo(x0, y0);
			const n = 6;
			for (let i = 0; i < n; i++) {
				const yA = y0 + ((y1 - y0) * i) / n;
				const yB = y0 + ((y1 - y0) * (i + 0.5)) / n;
				const yC = y0 + ((y1 - y0) * (i + 1)) / n;
				const reach = L * (0.28 + 0.22 * Math.sin(i * 1.7 + 0.6) ** 2);
				c.quadraticCurveTo(x0 - reach * 0.5, yA - 4, x0 - reach, yB);
				c.quadraticCurveTo(x0 - reach * 0.45, yC + 2, x0 - 4 - i, yC);
			}
			c.lineTo(x0 + 10, y1);
			c.lineTo(x0 + 10, y0);
			c.closePath();
			c.fill();
			c.strokeStyle = 'rgba(0,0,0,0.35)';
			c.lineWidth = 0.6;
			c.stroke();
			break;
		}
		case 'slash': {
			const mid = (ra + fa) / 2;
			for (const [dx, w] of [
				[0, 16],
				[22, 6]
			]) {
				c.beginPath();
				c.moveTo(mid - 70 + dx, m.sill);
				c.lineTo(mid - 70 + dx + w, m.sill);
				c.lineTo(mid + 10 + dx + w, b + 2);
				c.lineTo(mid + 10 + dx, b + 2);
				c.closePath();
				c.fill();
			}
			break;
		}
		case 'checker': {
			const y0 = m.sill + 4;
			const s = 5;
			for (let x = 0; x < L; x += s)
				for (let r = 0; r < 2; r++)
					if (((x / s) | 0) % 2 === r) c.fillRect(x, y0 + r * s, s, s);
			break;
		}
		case 'number': {
			const cx = (ra + fa) / 2 + 30;
			const cy = (m.sill + b) / 2 + 2;
			const r = Math.min(20, (b - m.sill) * 0.36);
			c.beginPath();
			c.arc(cx, cy, r, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = 'rgba(0,0,0,0.45)';
			c.lineWidth = 1;
			c.stroke();
			c.save();
			c.translate(cx, cy);
			c.scale(1, -1);
			c.fillStyle = '#111';
			c.font = `900 ${r * 1.15}px "Arial Black", Impact, sans-serif`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText('27', 0, r * 0.06);
			c.restore();
			break;
		}
		case 'twotone': {
			c.fillStyle = k.vgrad(0, b - 30, [
				[0, shade(col, -0.35)],
				[1, shade(col, 0.15)]
			]);
			c.fillRect(-10, -5, L + 20, b - 25);
			c.fillStyle = 'rgba(0,0,0,0.5)';
			c.fillRect(-10, b - 30, L + 20, 0.8);
			break;
		}
		case 'none':
			break;
	}
	c.restore();
}

// ---------- aero parts ----------

function wing(k: Kit, kind: WingKind) {
	const m = k.m;
	const [dx, dy] = m.deck;
	const p = k.paint;
	const plateG = (y0: number, y1: number) =>
		k.vgrad(y0, y1, [
			[0, shade(p, -0.4)],
			[0.6, p],
			[1, shade(p, 0.35)]
		]);
	if (m.wagon) {
		// roof spoilers hanging off the tailgate top
		const size = kind === 'duck' ? 1 : kind === 'gt' ? 1.6 : 2.3;
		k.poly([
			[dx + 40, dy + 1, 1],
			[dx - 4 - size * 5, dy + 2, 1],
			[dx - 6 - size * 6, dy - 3 - size * 2, 1],
			[dx + 2, dy - 4, 1]
		], plateG(dy - 6 - size * 2, dy + 2), '#0a0b0d', 0.6);
		return;
	}
	if (kind === 'duck') {
		k.poly([
			[dx + 36, dy + 1],
			[dx - 2, dy + 1, 1],
			[dx - 5, dy + 7, 1],
			[dx + 4, dy + 4, 1]
		], plateG(dy, dy + 7), '#0a0b0d', 0.6);
		return;
	}
	const tall = kind === 'tall';
	const h = tall ? 40 : 24;
	const w0 = dx - 6;
	const w1 = dx + (tall ? 76 : 66);
	for (const sx of [dx + 8, dx + (tall ? 56 : 48)])
		k.poly([
			[sx, dy],
			[sx + 6, dy],
			[sx + 4 + (tall ? 0 : 2), dy + h],
			[sx - 2, dy + h]
		], '#151618');
	k.poly([
		[w0, dy + h - 2, 2],
		[w1, dy + h + 2, 2],
		[w1, dy + h + 8, 2],
		[w0, dy + h + 5, 2]
	], plateG(dy + h - 2, dy + h + 8), '#0a0b0d', 0.7);
	if (tall) {
		// end plates
		k.poly(k.box(w0 - 3, dy + h - 6, w0 + 3, dy + h + 12, 1.5), '#151618');
	}
}

/** ends = the bumpers' lower edges [rear, front] in cm when they differ from the sill (painted pictures) */
function bodyKit(k: Kit, kind: KitKind, L: number, ends?: [number, number]) {
	const m = k.m;
	const [ra, fa] = m.axles;
	const A = m.wheelR + ARCH_GAP;
	const race = kind === 'race';
	const dark = '#121315';
	const p = k.paint;
	// side skirts between the arches
	const sk = race ? 9 : 6;
	k.poly(k.box(ra + A + 2, m.sill - 3, fa - A - 2, m.sill + sk, 2), k.vgrad(m.sill - 3, m.sill + sk, [
		[0, shade(p, -0.5)],
		[0.5, shade(p, -0.1)],
		[1, shade(p, 0.2)]
	]), '#0a0b0d', 0.6);
	k.poly(k.box(ra + A + 4, m.sill - 3.5, fa - A - 4, m.sill - 1.5, 1), dark);
	// front splitter + rear diffuser
	const fx = L + 2;
	const fs = ends ? ends[1] + 3 : m.sill;
	const rs = ends ? ends[0] + 3 : m.sill;
	k.poly([
		[fx - (race ? 46 : 34), fs - 6],
		[fx + (race ? 8 : 4), fs - 6, 1],
		[fx + (race ? 8 : 4), fs - 3, 1],
		[fx - (race ? 46 : 34), fs - 2]
	], dark, '#000', 0.4);
	k.poly([
		[-4, rs - 5, 1],
		[race ? 40 : 28, rs - 5],
		[race ? 40 : 28, rs - 1],
		[-4, rs - 1, 1]
	], dark, '#000', 0.4);
	if (race) {
		// diffuser fins, a canard, bolted arch flares
		for (const x of [6, 16, 26]) k.poly(k.box(x, rs - 9, x + 2, rs - 2, 0.5), dark);
		k.poly([
			[L - 8, m.sill + 22],
			[L + 4, m.sill + 26],
			[L + 4, m.sill + 28],
			[L - 10, m.sill + 25]
		], dark);
		const c = k.c;
		for (const ax of [ra, fa]) {
			c.beginPath();
			c.arc(ax, m.wheelR, A + 3, Math.PI * 0.08, Math.PI * 0.92);
			c.strokeStyle = k.vgrad(m.wheelR, m.wheelR + A, [
				[0, shade(p, -0.3)],
				[1, shade(p, 0.25)]
			]);
			c.lineWidth = 7;
			c.stroke();
			c.strokeStyle = 'rgba(0,0,0,0.6)';
			c.lineWidth = 0.7;
			c.beginPath();
			c.arc(ax, m.wheelR, A + 6.5, Math.PI * 0.08, Math.PI * 0.92);
			c.stroke();
			for (let i = 1; i < 6; i++) {
				const a = Math.PI * (0.08 + (0.84 * i) / 6);
				k.circle(ax + Math.cos(a) * (A + 3), m.wheelR + Math.sin(a) * (A + 3), 0.9, '#d8dbe0');
			}
		}
	}
}

function hood(k: Kit, kind: HoodKind) {
	const [x0, y0, x1, y1] = k.m.hood;
	const p = k.paint;
	const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
	if (kind === 'scoop') {
		const [ax, ay] = at(0.15);
		const [bx, by] = at(0.5);
		k.poly([
			[ax, ay - 1],
			[ax + 6, ay + 7, 2],
			[bx - 6, by + 6, 3],
			[bx, by - 1]
		], k.vgrad(by - 1, ay + 7, [
			[0, shade(p, -0.3)],
			[1, shade(p, 0.3)]
		]), '#0a0b0d', 0.7);
		k.poly([
			[bx - 10, by + 0.5],
			[bx - 6, by + 5.5, 1],
			[bx - 1, by - 0.5]
		], '#050506');
	} else if (kind === 'vents') {
		for (const t of [0.3, 0.45, 0.6]) {
			const [ax, ay] = at(t);
			k.line([
				[ax, ay - 1.5],
				[ax + 12, ay - 2.3]
			], '#08090a', 1.6);
		}
	} else if (kind === 'carbon') {
		const c = k.c;
		c.save();
		c.clip(k.path);
		c.beginPath();
		c.moveTo(x0 - 2, y0 + 4);
		c.lineTo(x1 + 4, y1 + 4);
		c.lineTo(x1 + 4, y1 - 5);
		c.lineTo(x0 - 2, y0 - 5);
		c.closePath();
		c.clip();
		c.fillStyle = '#18191c';
		c.fillRect(x0 - 4, Math.min(y0, y1) - 8, x1 - x0 + 10, 16);
		c.fillStyle = 'rgba(255,255,255,0.09)';
		for (let x = x0 - 4; x < x1 + 6; x += 3)
			for (let y = Math.min(y0, y1) - 8; y < Math.max(y0, y1) + 8; y += 3)
				if (((x + y) / 3) % 2 < 1) c.fillRect(x, y, 1.5, 1.5);
		c.restore();
	}
}

function underglow(c: Ctx, m: CarModel, col: string, L: number, t: number) {
	const pulse = 0.8 + Math.sin(t * 3) * 0.2;
	const [r, g, b] = rgb(col);
	const gl = c.createRadialGradient(L / 2, 0, 4, L / 2, 0, L * 0.55);
	gl.addColorStop(0, `rgba(${r},${g},${b},${0.75 * pulse})`);
	gl.addColorStop(0.6, `rgba(${r},${g},${b},${0.25 * pulse})`);
	gl.addColorStop(1, `rgba(${r},${g},${b},0)`);
	c.save();
	c.scale(1, 0.16);
	c.fillStyle = gl;
	c.beginPath();
	c.arc(L / 2, 0, L * 0.55, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

// ---------- painted side pictures (GPT, 2026-12-01) ----------
//
// From 2026-12-01 a car's side view can be a painted picture instead of the drawing above: the body painted in neutral
// grey with empty wheel arches (src/lib/assets/cars/<id>-side.webp) + one wheel (<id>-wheel.webp), made by the private
// script ritningar/bilar/gpt-bilar.mjs, which also measures the arches into carSpriteData.ts. The page hands the loaded
// pictures over with `setCarSide` (carSprites.ts; this module never imports images: Node tests). The body is
// recoloured to the paint once per look (paint + finish + tint + vinyl) and cached with smaller copies for small sizes;
// wheels, shadow, underglow, wings, kits and bonnets are drawn around it as before. Without a picture (Node, before it
// loads, a model with no picture yet) the drawing above is used.

/** hand adjustments per model on top of the measured picture (cm, model space). wheelK scales the wheels. */
const SPRITE_FIT: Record<string, { wheelK?: number; deckDy?: number; hoodDy?: number; beltDy?: number; ownWing?: boolean }> = {
	// the V70's picture already has its roof spoiler painted in
	v70p2: { ownWing: true },
	// rounded tail: the lip spoiler sits a touch lower than the highest point of the hatch
	s13: { deckDy: -3 }
};
/** the tyre's share of the arch radius (the rest is the gap you see round the tyre) */
const WHEEL_FILL = 0.885;
/** looks cached per model (each holds a full-size canvas + smaller copies) */
const LOOKS_PER_CAR = 10;

type Can = HTMLCanvasElement;
interface Mip {
	levels: Can[];
}
interface SideGeo {
	/** cm per picture pixel */
	k: number;
	/** picture row of the ground */
	ground: number;
	/** the model with the picture's axles, wheel size, sill, belt, deck and bonnet */
	sm: CarModel;
	archR: number;
}
interface SidePrep {
	w: number;
	h: number;
	src: Uint8ClampedArray;
	/** how much each pixel is paint (0..1), its brightness against the paint's median, how much it is glass */
	paint: Float32Array;
	lum: Float32Array;
	glass: Float32Array;
	/** picture row of the side windows' lower edge (the belt line), -1 = not found */
	belt: number;
	/** picture rows of the lowest body pixels at the rear and front ends (the bumpers' lower edges) */
	ends: [number, number];
}
interface Side {
	body: HTMLImageElement;
	wheel: HTMLImageElement;
	fit: CarSpriteFit;
	geo?: SideGeo;
	prep?: SidePrep | null;
	looks: Map<string, Mip>;
	wheelMip?: Mip;
}
const SIDES = new Map<string, Side>();

/** hand over a model's painted side picture + wheel (carSprites.ts). Unknown ids or missing measurements are ignored. */
export function setCarSide(id: string, body: HTMLImageElement, wheel: HTMLImageElement) {
	const fit = CAR_SPRITE_DATA[id];
	if (!fit || fit.arches.length !== 2) return;
	SIDES.set(id, { body, wheel, fit, looks: new Map() });
}
/** true once the model's picture is loaded and will be used */
export function hasCarSide(id: string): boolean {
	const s = SIDES.get(id);
	return !!s && ready(s.body) && ready(s.wheel);
}
const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
/**
 * do the slow first-time work for a model now (sorting the picture's pixels ~50–100 ms, one look ~10 ms) so it doesn't
 * stall the first frame the car shows up in. Call when idle, after the pictures loaded.
 */
export function warmCarSide(id: string, tune?: Partial<CarTune>) {
	const s = SIDES.get(id);
	const base = CAR_MODELS.find((m) => m.id === id);
	if (!s || !base || !ready(s.body) || !ready(s.wheel)) return;
	const t: CarTune = { ...STOCK_TUNE, ...tune };
	lookOf(s, base, t, t.paint ?? base.paint);
	wheelMipOf(s);
}

function canvasOf(w: number, h: number): Can | null {
	if (typeof document === 'undefined') return null;
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

function geoOf(s: Side, m: CarModel): SideGeo {
	if (s.geo) return s.geo;
	const f = s.fit;
	const fix = SPRITE_FIT[m.id] ?? {};
	const k = m.length / f.w;
	const [a0, a1] = f.arches;
	const archPx = (a0.r + a1.r) / 2;
	const rPx = archPx * WHEEL_FILL * (fix.wheelK ?? 1);
	const ground = (a0.cy + a1.cy) / 2 + rPx;
	const cm = (py: number) => (ground - py) * k;
	const topAt = (x: number) => {
		const t = Math.max(0, Math.min(1, x / m.length)) * (f.top.length - 1);
		const i = Math.min(f.top.length - 2, Math.floor(t));
		return cm(f.top[i] + (f.top[i + 1] - f.top[i]) * (t - i));
	};
	// a wing sits on the highest point of the boot / roof's rear edge just ahead of the model's deck point
	let deckY = -Infinity;
	for (let x = m.deck[0]; x <= m.deck[0] + 24; x += 2) deckY = Math.max(deckY, topAt(x));
	// the bonnet: a straight line through the picture's top edge over the bonnet's front two thirds (the mirror and
	// windscreen foot stay out of it)
	const [hx0, , hx1] = m.hood;
	let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
	for (let t = 0.3; t <= 0.92; t += 0.04) {
		const x = hx0 + (hx1 - hx0) * t;
		const y = topAt(x);
		n++;
		sx += x;
		sy += y;
		sxx += x * x;
		sxy += x * y;
	}
	const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
	const icpt = (sy - slope * sx) / n;
	const hoodY = (x: number) => icpt + slope * x + (fix.hoodDy ?? 0);
	const sm: CarModel = {
		...m,
		axles: [a0.cx * k, a1.cx * k],
		wheelR: rPx * k,
		sill: cm(f.sill),
		deck: [m.deck[0], deckY - 1 + (fix.deckDy ?? 0)],
		hood: [hx0, hoodY(hx0), hx1, hoodY(hx1)]
	};
	s.geo = { k, ground, sm, archR: archPx * k };
	return s.geo;
}

/** the picture's pixels sorted once: paint weight, brightness, glass weight; the belt line from the glass */
function prepOf(s: Side): SidePrep | null {
	if (s.prep !== undefined) return s.prep;
	const w = s.fit.w;
	const h = s.fit.h;
	const cv = canvasOf(w, h);
	const cx = cv?.getContext('2d') ?? null;
	if (!cv || !cx) return (s.prep = null);
	cx.drawImage(s.body, 0, 0, w, h);
	let src: Uint8ClampedArray;
	try {
		src = cx.getImageData(0, 0, w, h).data;
	} catch {
		return (s.prep = null);
	}
	const N = w * h;
	const paint = new Float32Array(N);
	const lum = new Float32Array(N);
	const glass = new Float32Array(N);
	const ref = s.fit.paintRef || 160;
	for (let i = 0; i < N; i++) {
		const j = i * 4;
		if (src[j + 3] === 0) continue;
		const r = src[j];
		const g = src[j + 1];
		const b = src[j + 2];
		const mx = Math.max(r, g, b);
		const mn = Math.min(r, g, b);
		const l = (mx + mn) / 510;
		const sat = mx === 0 ? 0 : (mx - mn) / mx;
		lum[i] = (r * 0.3 + g * 0.59 + b * 0.11) / ref;
		// neutral, not too dark = paint (glass, rubber, lamps and warm chrome glints keep their own colour)
		if (l >= 0.18 && sat <= 0.32) paint[i] = Math.min(1, (l - 0.18) / 0.12) * Math.min(1, (0.32 - sat) / 0.12);
		// dark teal = glass
		if (l < 0.45 && b >= r + 6 && g >= r + 3) glass[i] = Math.min(1, (b - r - 6) / 10) * (1 - paint[i]);
	}
	// the belt line: the glass's lower edge, median over the middle of the car
	const rows: number[] = [];
	for (let x = Math.round(w * 0.3); x < w * 0.7; x += 3) {
		for (let y = h - 1; y > 0; y--)
			if (glass[y * w + x] > 0.5) {
				rows.push(y);
				break;
			}
	}
	rows.sort((a, b) => a - b);
	// the bumpers' lower edges: the lowest solid pixel over the first / last 5 % of the length (median)
	const low = (x0: number, x1: number) => {
		const ys: number[] = [];
		for (let x = Math.round(x0); x < x1; x++)
			for (let y = h - 1; y > 0; y--)
				if (src[(y * w + x) * 4 + 3] > 128) {
					ys.push(y);
					break;
				}
		ys.sort((a, b) => a - b);
		return ys.length ? ys[ys.length >> 1] : h - 1;
	};
	const ends: [number, number] = [low(w * 0.01, w * 0.06), low(w * 0.94, w * 0.99)];
	s.prep = { w, h, src, paint, lum, glass, belt: rows.length ? rows[rows.length >> 1] : -1, ends };
	return s.prep;
}

/** smooth stops for the chrome finish: what the mirror-like body side reflects from the belt line (0) down to the
 * picture's bottom (1): bright sky, a sharp dark horizon, the ground glowing back up */
const CHROME_ENV: [number, number][] = [
	[0, 1.5],
	[0.2, 1.15],
	[0.36, 1.5],
	[0.4, 0.14],
	[0.55, 0.3],
	[0.78, 0.7],
	[0.92, 1.05],
	[1, 0.6]
];
function envAt(y: number) {
	for (let i = 1; i < CHROME_ENV.length; i++) {
		const [y1, v1] = CHROME_ENV[i];
		if (y <= y1) {
			const [y0, v0] = CHROME_ENV[i - 1];
			const t = (y - y0) / (y1 - y0);
			return v0 + (v1 - v0) * t * t * (3 - 2 * t);
		}
	}
	return CHROME_ENV[CHROME_ENV.length - 1][1];
}

/** the body in this paint / finish / tint / vinyl, full size (smaller copies are made when needed) */
function lookOf(s: Side, m: CarModel, tune: CarTune, paintHex: string): Mip | null {
	const tint = Math.max(0, Math.min(3, Math.round(tune.tint)));
	const key = `${paintHex}|${tune.finish}|${tint}|${tune.vinyl}|${tune.vinyl === 'none' ? '' : tune.vinylColor}`;
	const hit = s.looks.get(key);
	if (hit) {
		// most recently used last
		s.looks.delete(key);
		s.looks.set(key, hit);
		return hit;
	}
	const p = prepOf(s);
	if (!p) return null;
	const cv = canvasOf(p.w, p.h);
	const cx = cv?.getContext('2d') ?? null;
	if (!cv || !cx) return null;
	const geo = geoOf(s, m);
	// vinyl: drawn in model centimetres onto its own layer, then laid over the paint pixels only
	let vin: Uint8ClampedArray | null = null;
	if (tune.vinyl !== 'none') {
		const vc = canvasOf(p.w, p.h);
		const vx = vc?.getContext('2d') ?? null;
		if (vc && vx) {
			vx.setTransform(1 / geo.k, 0, 0, -1 / geo.k, 0, geo.ground);
			const all = new Path2D();
			all.rect(-50, -50, m.length + 100, 400);
			const belt = p.belt >= 0 ? (geo.ground - p.belt) * geo.k + (SPRITE_FIT[m.id]?.beltDy ?? 0) : geo.sm.belt;
			vinyl(new Kit(vx, { ...geo.sm, paint: paintHex, belt }, all), tune.vinyl, tune.vinylColor, m.length);
			vin = vx.getImageData(0, 0, p.w, p.h).data;
		}
	}
	const img = cx.createImageData(p.w, p.h);
	const o = img.data;
	const [pr, pg, pb] = rgb(paintHex);
	const fin = tune.finish;
	const glassK = [0.35, 0, 0.45, 0.72][tint];
	const beltRow = p.belt >= 0 ? p.belt : p.h * 0.4;
	const N = p.w * p.h;
	for (let i = 0; i < N; i++) {
		const j = i * 4;
		const a = p.src[j + 3];
		if (a === 0) continue;
		let r = p.src[j];
		let g = p.src[j + 1];
		let b = p.src[j + 2];
		const kp = p.paint[i];
		if (kp > 0) {
			const L = p.lum[i];
			const yN = Math.floor(i / p.w) / p.h;
			let cr = pr;
			let cg = pg;
			let cb = pb;
			let v: number;
			let hi: number;
			if (fin === 'matte') {
				v = 0.94 + (L - 1) * 0.45;
				hi = 0.25;
			} else if (fin === 'chrome') {
				// a polished mirror: the paint lightened, bands of sky / horizon / ground, a warm glow low down
				cr = cr + (255 - cr) * 0.25;
				cg = cg + (255 - cg) * 0.25;
				cb = cb + (255 - cb) * 0.25;
				const u = (yN * p.h - beltRow) / (p.h - beltRow);
				v = (u < 0 ? 1.3 : envAt(u)) * (0.7 + 0.3 * L);
				hi = 0.9;
			} else {
				const metal = fin === 'metallic' || fin === 'pearl';
				v = 1 + (L - 1) * (metal ? 1.3 : 1.05);
				hi = metal ? 1 : 0.85;
				if (metal) {
					// a fixed sprinkle of bright flakes
					const hsh = (Math.imul(i, 2654435761) >>> 0) / 4294967296;
					if (hsh > 0.9) v += (hsh - 0.9) * (fin === 'pearl' ? 1.6 : 2.4);
				}
				if (fin === 'pearl') {
					// shifts pink on top, cyan low
					const up = Math.max(0, 0.6 - yN) * 0.3;
					const lo = Math.max(0, yN - 0.4) * 0.32;
					cr += (255 - cr) * up + (140 - cr) * lo;
					cg += (180 - cg) * up + (220 - cg) * lo;
					cb += (230 - cb) * up + (255 - cb) * lo;
				}
			}
			let nr: number, ng: number, nb: number;
			if (v <= 1) {
				nr = cr * v;
				ng = cg * v;
				nb = cb * v;
			} else {
				const e = Math.min(1, (v - 1) * hi);
				nr = cr + (255 - cr) * e;
				ng = cg + (255 - cg) * e;
				nb = cb + (255 - cb) * e;
			}
			if (fin === 'chrome' && yN > 0.8) {
				const wk = Math.min(0.3, (yN - 0.8) * 1.4);
				nr += (255 - nr) * wk;
				ng += (150 - ng) * wk * 0.6;
				nb *= 1 - wk * 0.5;
			}
			if (vin && vin[j + 3]) {
				const va = (vin[j + 3] / 255) * kp;
				const sh = Math.max(0.45, Math.min(1.35, L));
				const lift = sh > 1 ? (sh - 1) * 0.8 : 0;
				const vr = sh > 1 ? vin[j] + (255 - vin[j]) * lift : vin[j] * sh;
				const vg = sh > 1 ? vin[j + 1] + (255 - vin[j + 1]) * lift : vin[j + 1] * sh;
				const vb = sh > 1 ? vin[j + 2] + (255 - vin[j + 2]) * lift : vin[j + 2] * sh;
				nr += (vr - nr) * va;
				ng += (vg - ng) * va;
				nb += (vb - nb) * va;
			}
			r += (nr - r) * kp;
			g += (ng - g) * kp;
			b += (nb - b) * kp;
		}
		const gk = p.glass[i];
		if (gk > 0 && tint !== 1) {
			if (tint === 0) {
				r += (128 - r) * glassK * gk;
				g += (156 - g) * glassK * gk;
				b += (170 - b) * glassK * gk;
			} else {
				const d = 1 - glassK * gk;
				r *= d;
				g *= d;
				b *= d;
			}
		}
		o[j] = r;
		o[j + 1] = g;
		o[j + 2] = b;
		o[j + 3] = a;
	}
	cx.putImageData(img, 0, 0);
	const mip: Mip = { levels: [cv] };
	s.looks.set(key, mip);
	if (s.looks.size > LOOKS_PER_CAR) s.looks.delete(s.looks.keys().next().value as string);
	return mip;
}

/** the copy of a picture closest to (not smaller than) the size it is shown at */
function mipFor(mip: Mip, px: number): Can {
	let lv = mip.levels[0];
	for (let i = 1; lv.width / 2 >= px && lv.width > 64; i++) {
		let next = mip.levels[i];
		if (!next) {
			const nc = canvasOf(Math.round(lv.width / 2), Math.round(lv.height / 2));
			const nx = nc?.getContext('2d') ?? null;
			if (!nc || !nx) return lv;
			nx.imageSmoothingQuality = 'high';
			nx.drawImage(lv, 0, 0, nc.width, nc.height);
			mip.levels[i] = next = nc;
		}
		lv = next;
	}
	return lv;
}

function wheelMipOf(s: Side): Mip | null {
	if (s.wheelMip) return s.wheelMip;
	const n = s.fit.wheel;
	const cv = canvasOf(n, n);
	const cx = cv?.getContext('2d') ?? null;
	if (!cv || !cx) return null;
	cx.drawImage(s.wheel, 0, 0, n, n);
	return (s.wheelMip = { levels: [cv] });
}

/** draws the car from its painted picture; false = no picture (yet), use the drawing */
function drawSide(c: Ctx, base: CarModel, m: CarModel, tune: CarTune, o: DrawOpts, drop: number): boolean {
	const s = SIDES.get(base.id);
	if (!s || !ready(s.body) || !ready(s.wheel)) return false;
	const geo = geoOf(s, base);
	const look = lookOf(s, base, tune, m.paint);
	const wm = wheelMipOf(s);
	if (!look || !wm) return false;
	const sm: CarModel = { ...geo.sm, paint: m.paint };
	const L = m.length;
	const R = sm.wheelR;
	const tr = c.getTransform();
	const pxPerCm = Math.hypot(tr.a, tr.b);

	if (o.shadow !== false) {
		const g = c.createRadialGradient(L / 2, 0, 10, L / 2, 0, L * 0.55);
		g.addColorStop(0, 'rgba(0,0,0,0.5)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = g;
		c.beginPath();
		c.ellipse(L / 2, 0, L * 0.56, 9, 0, 0, Math.PI * 2);
		c.fill();
		// a darker contact patch under each tyre
		for (const ax of sm.axles) {
			const cg = c.createRadialGradient(ax, 0, 1, ax, 0, R * 1.05);
			cg.addColorStop(0, 'rgba(0,0,0,0.55)');
			cg.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = cg;
			c.beginPath();
			c.ellipse(ax, 0, R * 1.05, 4.5, 0, 0, Math.PI * 2);
			c.fill();
		}
	}
	if (tune.neon) underglow(c, sm, tune.neon, L, o.t ?? 0);

	// the dark wheel wells, moving with the body
	c.fillStyle = '#08090a';
	for (const ax of sm.axles) {
		c.beginPath();
		c.arc(ax, R - drop, geo.archR - 0.6, 0, Math.PI);
		c.lineTo(ax - geo.archR + 0.6, sm.sill + 1 - drop);
		c.lineTo(ax + geo.archR - 0.6, sm.sill + 1 - drop);
		c.closePath();
		c.fill();
	}
	// wheels: always behind the body, so a lowered car tucks them into its arches
	const spin = o.spin ?? 0;
	if (tune.rim === 'stock') {
		const pic = mipFor(wm, R * 2 * pxPerCm);
		for (const ax of sm.axles) {
			c.save();
			c.translate(ax, R);
			c.rotate(-spin);
			c.scale(1, -1);
			c.drawImage(pic, -R, -R, R * 2, R * 2);
			c.restore();
		}
	} else {
		const rw: CarModel = { ...sm, wheel: tune.rim, rim: tune.rimColor, rimK: Math.max(m.rimK, 0.7) };
		for (const ax of sm.axles) wheel(c, rw, ax, spin);
	}

	c.save();
	c.translate(0, -drop);
	// the body picture: row 0 at the top, scaled so the car is exactly its real length
	c.save();
	c.translate(0, geo.ground * geo.k);
	c.scale(geo.k, -geo.k);
	const body = mipFor(look, L * pxPerCm);
	c.drawImage(body, 0, 0, s.fit.w, s.fit.h);
	c.restore();
	// the garage parts on top, placed on the picture's own lines
	const k = new Kit(c, sm, pathOf(base));
	// factory scoop / wing are drawn in the old drawing's coordinates: move them onto the picture's bonnet / boot line
	const stockAt = (dy: number, draw: () => void) => {
		c.save();
		c.translate(0, dy);
		draw();
		c.restore();
	};
	if (tune.hood === 'stock') {
		if (base.stockHood) stockAt((sm.hood[1] - base.hood[1] + sm.hood[3] - base.hood[3]) / 2, () => base.stockHood?.(k));
	} else hood(k, tune.hood);
	if (tune.kit !== 'stock') {
		const p = prepOf(s);
		const cm = (py: number) => (geo.ground - py) * geo.k;
		bodyKit(k, tune.kit, L, p ? [cm(p.ends[0]), cm(p.ends[1])] : undefined);
	}
	if (tune.wing === 'stock') {
		if (base.stockWing && !SPRITE_FIT[base.id]?.ownWing) stockAt(sm.deck[1] - base.deck[1], () => base.stockWing?.(k));
	} else if (tune.wing !== 'none') wing(k, tune.wing);
	c.restore();
	return true;
}

// ---------- the main draw ----------

export function drawCarModel(c: Ctx, base: CarModel, x: number, y: number, o: DrawOpts = {}) {
	const tune: CarTune = { ...STOCK_TUNE, ...o.tune };
	const m: CarModel = tune.paint ? { ...base, paint: tune.paint } : base;
	if (SIDES.size && SIDES.has(base.id)) {
		const s0 = o.scale ?? 0.2;
		const drop0 = Math.max(0, Math.min(3, tune.drop)) * 1.6 + (m.lower ?? 0);
		c.save();
		c.translate(x, y);
		c.scale((o.dir ?? 1) * s0, -s0);
		c.translate(-m.length / 2, 0);
		c.lineJoin = 'round';
		const done = drawSide(c, base, m, tune, o, drop0);
		c.restore();
		if (done) return;
	}
	const s = o.scale ?? 0.2;
	const L = m.length;
	const H = topOf(m);
	const R = m.wheelR;
	const A = R + ARCH_GAP;
	const drop = Math.max(0, Math.min(3, tune.drop)) * 1.6 + (m.lower ?? 0);
	const path = pathOf(base);
	c.save();
	c.translate(x, y);
	c.scale((o.dir ?? 1) * s, -s);
	c.translate(-L / 2, 0);
	c.lineJoin = 'round';

	if (o.shadow !== false) {
		const g = c.createRadialGradient(L / 2, 0, 10, L / 2, 0, L * 0.55);
		g.addColorStop(0, 'rgba(0,0,0,0.5)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = g;
		c.beginPath();
		c.ellipse(L / 2, 0, L * 0.56, 9, 0, 0, Math.PI * 2);
		c.fill();
	}
	if (tune.neon) underglow(c, m, tune.neon, L, o.t ?? 0);

	// everything but the wheels sits lower when the car is dropped
	c.save();
	c.translate(0, -drop);
	for (const ax of m.axles) {
		c.fillStyle = '#08090a';
		c.beginPath();
		c.arc(ax, R, A - 0.5, 0, Math.PI);
		c.lineTo(ax - A + 0.5, m.sill - 2);
		c.lineTo(ax + A - 0.5, m.sill - 2);
		c.closePath();
		c.fill();
	}
	// a lowered car tucks its wheels up into the arches: the wheels go behind the body, so the wing lips cover them
	const wm: CarModel =
		tune.rim === 'stock' ? m : { ...m, wheel: tune.rim, rim: tune.rimColor, rimK: Math.max(m.rimK, 0.7) };
	const tucked = drop > ARCH_GAP - 1;
	if (tucked) {
		c.save();
		c.translate(0, drop);
		for (const ax of m.axles) wheel(c, wm, ax, o.spin ?? 0);
		c.restore();
	}

	c.fillStyle = paintGradient(c, m.paint, tune.finish, m.sill, m.belt, H);
	c.fill(path);
	const k = new Kit(c, m, path);

	c.save();
	c.clip(path);
	for (const ax of m.axles) {
		const rg = c.createRadialGradient(ax, R, A, ax, R, A + 16);
		rg.addColorStop(0, 'rgba(0,0,0,0.35)');
		rg.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = rg;
		c.fillRect(ax - A - 20, 0, (A + 20) * 2, A + 24);
	}
	finishOverlay(c, m, tune.finish, L, H);
	c.restore();

	if (tune.vinyl !== 'none') vinyl(k, tune.vinyl, tune.vinylColor, L);

	// windows: frame, tinted glass, a diagonal reflection
	const tint = Math.max(0, Math.min(3, tune.tint));
	const glass: [string, string, string] = [
		['#2a3a4c', '#4d6276', '#7d93a8'],
		['#0f141b', '#26323f', '#4a5a6b'],
		['#080b0f', '#141b23', '#26303b'],
		['#030405', '#07090b', '#0f1216']
	][tint] as [string, string, string];
	for (const w of m.windows) {
		c.beginPath();
		rpath(c, w, true);
		c.strokeStyle = m.frame;
		c.lineWidth = 2.6;
		c.stroke();
		let y0 = Infinity;
		let y1 = -Infinity;
		for (const v of w) {
			y0 = Math.min(y0, v[1]);
			y1 = Math.max(y1, v[1]);
		}
		const gl = c.createLinearGradient(0, y0, 0, y1);
		gl.addColorStop(0, glass[0]);
		gl.addColorStop(0.6, glass[1]);
		gl.addColorStop(1, glass[2]);
		c.fillStyle = gl;
		c.fill();
		c.save();
		c.clip();
		c.fillStyle = `rgba(255,255,255,${0.16 - tint * 0.03})`;
		c.beginPath();
		c.moveTo(w[0][0] - 30, y0);
		c.lineTo(w[0][0] - 12, y0);
		c.lineTo(w[0][0] - 52, y1);
		c.lineTo(w[0][0] - 70, y1);
		c.closePath();
		c.fill();
		c.restore();
	}

	// outline first, so bumpers and lamps sit on top of it
	c.strokeStyle = '#0a0b0d';
	c.lineWidth = 1.1;
	c.stroke(path);

	m.details(k);
	if (tune.hood === 'stock') m.stockHood?.(k);
	else hood(k, tune.hood);
	if (tune.kit !== 'stock') bodyKit(k, tune.kit, L);
	if (tune.wing === 'stock') m.stockWing?.(k);
	else if (tune.wing !== 'none') wing(k, tune.wing);
	c.restore();

	if (!tucked) for (const ax of m.axles) wheel(c, wm, ax, o.spin ?? 0);
	c.restore();
}


// ---------- shared details ----------

const BLACK_TRIM = '#1b1c1f';
const CHROME = '#c9cdd2';

/** Volvo 240: chunky ribbed bumpers, a chrome-lined rub strip, chrome bar handles, corner lights wrapping round */
function volvo240(k: Kit, wagon: boolean) {
	k.seam([
		[334, 26],
		[334, 103]
	]);
	k.seam([
		[211, 26],
		[211, 103]
	]);
	k.seam([
		[132, 103],
		[132, 66]
	]);
	k.seam([
		[350, 100],
		[468, 96]
	]);
	if (!wagon)
		k.seam([
			[12, 98],
			[92, 100]
		]);
	else
		k.seam([
			[6, 58],
			[8, 100]
		]);
	k.crease([
		[150, 136.5],
		[262, 138.5]
	], 0.25);
	k.strip(24, 466, 62, 67, BLACK_TRIM, true);
	k.handle(300, 95, CHROME);
	k.handle(192, 95, CHROME);
	k.bumper(-4, 32, 23, 55, '#232427', '#3a3c40');
	k.bumper(458, 496, 23, 57, '#232427', '#3a3c40');
	if (wagon)
		k.lamp([
			[-1, 58, 1],
			[9, 58, 1],
			[9, 100, 1],
			[-1, 100, 1]
		], '#c81d1d', {
			pts: k.box(0, 72, 8, 80, 0.5),
			col: '#e8901c'
		});
	else
		k.lamp([
			[-1, 60, 1],
			[11, 60, 1],
			[11, 93, 1],
			[-1, 93, 1]
		], '#c81d1d', {
			pts: k.box(0, 80, 10, 87, 0.5),
			col: '#e8901c'
		});
	k.lamp(k.box(472, 69, 486, 86, 1), '#e8901c');
	k.lamp(k.box(486, 70, 490, 88, 1), '#e9eef2');
	k.mirror(318, 106, CHROME);
	// mud flaps behind the wheels
	k.poly(k.box(334, 14, 338, 34, 1), '#111');
	k.poly(k.box(70, 14, 74, 34, 1), '#111');
}

/** Volvo 740: dead straight lines, wide grey bumpers joined by a broad side moulding */
function volvo740(k: Kit, wagon: boolean) {
	k.seam([
		[342, 24],
		[342, 99]
	]);
	k.seam([
		[208, 24],
		[208, 102]
	]);
	k.seam([
		[128, 104],
		[128, 64]
	]);
	k.seam([
		[352, 96],
		[466, 89]
	]);
	if (!wagon)
		k.seam([
			[8, 102],
			[92, 103]
		]);
	else
		k.seam([
			[4, 60],
			[5, 102]
		]);
	k.strip(24, 456, 49, 58, '#2c2e32');
	k.bumper(-3, 27, 21, 59, '#2c2e32', '#45484d');
	k.bumper(453, 484, 21, 59, '#2c2e32', '#45484d');
	k.handle(292, 92, BLACK_TRIM);
	k.handle(188, 92, BLACK_TRIM);
	if (wagon)
		k.lamp([
			[-1, 62, 0.5],
			[8, 62, 0.5],
			[8, 104, 0.5],
			[-1, 104, 0.5]
		], '#c81d1d', {
			pts: k.box(0, 84, 7, 92, 0.5),
			col: '#e8901c'
		});
	else
		k.lamp([
			[-1, 74, 0.5],
			[8, 74, 0.5],
			[8, 101, 0.5],
			[-1, 101, 0.5]
		], '#c81d1d', {
			pts: k.box(0, 84, 7, 91, 0.5),
			col: '#e8901c'
		});
	k.lamp(k.box(461, 66, 470, 84, 0.5), '#e8901c');
	k.lamp(k.box(470, 66, 481, 85, 0.5), '#e9eef2');
	k.mirror(310, 103, BLACK_TRIM);
}

/** Volvo 940: the 740's lines softened, body-coloured bumpers, flush light units */
function volvo940(k: Kit, wagon: boolean) {
	k.seam([
		[342, 24],
		[342, 99]
	]);
	k.seam([
		[208, 24],
		[208, 102]
	]);
	k.seam([
		[128, 104],
		[128, 64]
	]);
	k.seam([
		[352, 96],
		[468, 90]
	]);
	if (!wagon)
		k.seam([
			[8, 101],
			[96, 103]
		]);
	else
		k.seam([
			[4, 60],
			[5, 102]
		]);
	k.bumper(-3, 28, 21, 58, k.paint, BLACK_TRIM);
	k.bumper(452, 486, 21, 58, k.paint, BLACK_TRIM);
	k.strip(28, 452, 50, 56, BLACK_TRIM);
	k.handle(292, 92, BLACK_TRIM);
	k.handle(188, 92, BLACK_TRIM);
	if (wagon)
		k.lamp([
			[-1, 60, 1],
			[9, 60, 1],
			[9, 108, 1],
			[-1, 108, 1]
		], '#c81d1d', {
			pts: k.box(0, 80, 8, 88, 0.5),
			col: '#f2f2f2'
		});
	else
		k.lamp([
			[-1, 72, 1],
			[9, 72, 1],
			[9, 100, 1],
			[-1, 100, 1]
		], '#c81d1d', {
			pts: k.box(0, 82, 8, 89, 0.5),
			col: '#f2f2f2'
		});
	k.lamp(k.box(466, 68, 474, 84, 1.5), '#e8901c');
	k.lamp(k.box(474, 68, 483, 85, 1.5), '#e9eef2');
	k.mirror(310, 103, k.paint);
}

// ---------- the models ----------

const V240_LOWER: P[] = [
	[322, 104, 4],
	[470, 98, 6],
	[486, 87, 4],
	[488, 52, 3],
	[484, 26]
];

const V740_FRONT: P[] = [
	[316, 100, 3],
	[468, 90, 3],
	[479, 84, 2],
	[481, 48, 2],
	[477, 24]
];

const V940_FRONT: P[] = [
	[316, 100, 4],
	[470, 91, 6],
	[481, 84, 3],
	[483, 48, 3],
	[479, 24]
];

export const CAR_MODELS: CarModel[] = [
	{
		id: 'v244',
		name: 'Volvo 244',
		years: '1974–1993',
		length: 490,
		axles: [118, 382],
		wheelR: 32,
		rimK: 0.58,
		sill: 26,
		belt: 104,
		body: [
			[6, 26],
			[2, 70, 4],
			[4, 97, 5],
			[96, 101, 4],
			[146, 140, 8],
			[262, 143, 8],
			...V240_LOWER
		],
		windows: [
			[
				[316, 105],
				[264, 138, 4],
				[216, 139, 2],
				[216, 105, 1]
			],
			[
				[206, 105, 1],
				[206, 139, 2],
				[158, 138, 4],
				[128, 105, 1]
			]
		],
		paint: '#7a1b22',
		wheel: 'hubcap',
		rim: '#c9cdd2',
		frame: '#b9bdc2',
		deck: [8, 98],
		hood: [322, 104, 470, 98],
		details: (k) => volvo240(k, false)
	},
	{
		id: 'v245',
		name: 'Volvo 245',
		years: '1974–1993',
		length: 490,
		axles: [118, 382],
		wheelR: 32,
		rimK: 0.58,
		sill: 26,
		belt: 104,
		body: [
			[6, 26],
			[2, 70, 4],
			[4, 100, 2],
			[14, 145, 6],
			[262, 146, 8],
			...V240_LOWER
		],
		windows: [
			[
				[316, 105],
				[264, 139, 4],
				[216, 140, 2],
				[216, 105, 1]
			],
			[
				[206, 105, 1],
				[206, 140, 2],
				[152, 140, 2],
				[152, 105, 1]
			],
			[
				[142, 105, 1],
				[142, 140, 2],
				[28, 141, 5],
				[20, 105, 2]
			]
		],
		paint: '#e8e4d8',
		wheel: 'hubcap',
		rim: '#c9cdd2',
		frame: '#b9bdc2',
		deck: [14, 145],
		wagon: true,
		hood: [322, 104, 470, 98],
		details: (k) => {
			volvo240(k, true);
			k.rails(36, 238, 146);
		}
	},
	{
		id: 'v744',
		name: 'Volvo 744',
		years: '1982–1992',
		length: 479,
		axles: [110, 387],
		wheelR: 32,
		rimK: 0.6,
		sill: 24,
		belt: 102,
		body: [
			[4, 24],
			[0, 62, 2],
			[1, 100, 2],
			[6, 104, 3],
			[94, 105, 3],
			[138, 139, 5],
			[258, 141, 5],
			...V740_FRONT
		],
		windows: [
			[
				[310, 102],
				[258, 137, 3],
				[214, 138, 1],
				[214, 102, 1]
			],
			[
				[204, 102, 1],
				[204, 138, 1],
				[150, 137, 3],
				[124, 104, 1]
			]
		],
		paint: '#1d2a40',
		wheel: 'slots',
		rim: '#c3c7cc',
		frame: '#16171a',
		deck: [6, 104],
		hood: [316, 100, 468, 90],
		details: (k) => volvo740(k, false)
	},
	{
		id: 'v745',
		name: 'Volvo 745',
		years: '1985–1992',
		length: 485,
		axles: [110, 387],
		wheelR: 32,
		rimK: 0.6,
		sill: 24,
		belt: 102,
		body: [
			[4, 24],
			[0, 62, 2],
			[1, 100, 2],
			[7, 143, 3],
			[258, 144, 5],
			...V740_FRONT
		],
		windows: [
			[
				[310, 102],
				[258, 140, 3],
				[214, 141, 1],
				[214, 102, 1]
			],
			[
				[204, 102, 1],
				[204, 141, 1],
				[148, 141, 1],
				[148, 103, 1]
			],
			[
				[138, 103, 1],
				[138, 141, 1],
				[20, 141, 3],
				[14, 104, 1]
			]
		],
		paint: '#2b4a3a',
		wheel: 'slots',
		rim: '#c3c7cc',
		frame: '#16171a',
		deck: [7, 143],
		wagon: true,
		hood: [316, 100, 468, 90],
		details: (k) => {
			volvo740(k, true);
			k.rails(34, 236, 144);
		}
	},
	{
		id: 'v940',
		name: 'Volvo 940',
		years: '1990–1998',
		length: 487,
		axles: [110, 387],
		wheelR: 32,
		rimK: 0.62,
		sill: 24,
		belt: 102,
		body: [
			[4, 24],
			[0, 62, 4],
			[1, 98, 4],
			[8, 103, 6],
			[98, 105, 6],
			[146, 139, 10],
			[258, 141, 6],
			...V940_FRONT
		],
		windows: [
			[
				[310, 102],
				[258, 137, 4],
				[214, 138, 2],
				[214, 102, 1]
			],
			[
				[204, 102, 1],
				[204, 138, 2],
				[162, 138, 2],
				[162, 103, 1]
			],
			// the 940 saloon's little third side window
			[
				[153, 103, 1],
				[153, 137, 2],
				[146, 135, 5],
				[120, 104, 2]
			]
		],
		paint: '#9aa0a3',
		wheel: 'star',
		rim: '#cfd3d8',
		frame: '#16171a',
		deck: [8, 103],
		hood: [316, 100, 470, 91],
		details: (k) => volvo940(k, false)
	},
	{
		id: 'v945',
		name: 'Volvo 945',
		years: '1990–1998',
		length: 487,
		axles: [110, 387],
		wheelR: 32,
		rimK: 0.62,
		sill: 24,
		belt: 102,
		body: [
			[4, 24],
			[0, 62, 4],
			[1, 100, 4],
			[8, 143, 5],
			[258, 144, 6],
			...V940_FRONT
		],
		windows: [
			[
				[310, 102],
				[258, 140, 4],
				[214, 141, 2],
				[214, 102, 1]
			],
			[
				[204, 102, 1],
				[204, 141, 2],
				[148, 141, 2],
				[148, 103, 1]
			],
			[
				[138, 103, 1],
				[138, 141, 2],
				[22, 141, 4],
				[16, 104, 2]
			]
		],
		paint: '#5e1f2a',
		wheel: 'star',
		rim: '#cfd3d8',
		frame: '#16171a',
		deck: [8, 143],
		wagon: true,
		hood: [316, 100, 470, 91],
		details: (k) => {
			volvo940(k, true);
			k.rails(34, 236, 144);
		}
	},
	{
		id: 'v70p2',
		name: 'Volvo V70 (2008–2012)',
		years: '2008–2012',
		length: 482,
		axles: [98, 391],
		wheelR: 30.8,
		rimK: 0.78,
		sill: 15,
		belt: 92,
		// Abscar's own car (2026-11-30): traced 1:1 from the side view he approved (a picture made from his photos):
		// the third V70 (the id stays v70p2, it is stored). Long and low, chrome round the windows, black B and C
		// pillars, a fuel flap, tall rear lamps with a clear lower part, a roof spoiler, arched silver roof rails,
		// chrome strips on the bumpers and doors, split seven-spoke wheels, mud flaps.
		body: [
			[4, 24],
			[0, 40, 5],
			[1, 55, 4],
			[7, 70, 3],
			[10, 95, 4],
			[24, 128, 8],
			[58, 134, 10],
			[145, 134.5, 90],
			[254, 131, 20],
			[277, 128.5, 10],
			[350, 92, 8],
			[440, 79, 30],
			[467, 75, 10],
			[479, 69, 8],
			[482, 49, 6],
			[479, 25, 3],
			[470, 23]
		],
		windows: [
			[
				[306, 93],
				[274, 125.5, 8],
				[224, 127.5, 3],
				[224, 93, 1]
			],
			[
				[213, 93, 1],
				[213, 128, 3],
				[133, 128, 3],
				[133, 94, 1]
			],
			[
				[120, 95, 1],
				[120, 127, 3],
				[50, 126.5, 14],
				[42, 97, 6]
			]
		],
		paint: '#7f766b',
		wheel: 'split7',
		rim: '#d9dce0',
		frame: '#d0d5da',
		deck: [24, 130],
		wagon: true,
		// on coilovers: low enough to scrape under the rear tyre in hard turns (rideArt.ts sparks)
		lower: 6,
		hood: [350, 92, 467, 75],
		details: (k) => {
			// black B and C pillars between the glasses
			k.poly(k.box(212, 92, 225, 129, 1), '#0e0f11');
			k.poly(k.box(119, 94, 134, 128.5, 1), '#0e0f11');
			// door seams, the bonnet line
			k.seam([
				[335, 92],
				[337, 28]
			]);
			k.seam([
				[226, 92],
				[227, 28]
			]);
			k.seam([
				[118, 93],
				[121, 55],
				[130, 30]
			]);
			k.seam([
				[352, 91],
				[440, 78.5]
			]);
			// the fuel flap
			k.poly(k.box(44, 68, 63, 82.5, 5), 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.5)', 0.6);
			// the shoulder just under the glass, a soft lower body line
			k.crease([
				[440, 80],
				[330, 86, 60],
				[150, 88, 60],
				[40, 90]
			], 0.45);
			k.crease([
				[340, 38],
				[140, 38]
			], 0.2);
			// chrome strips: along the doors, across the rear bumper, low on the front bumper
			const chrome = (x0: number, x1: number, y: number, h: number) =>
				k.poly(k.box(x0, y, x1, y + h, h / 2), k.vgrad(y, y + h, [
					[0, '#8a9098'],
					[0.5, '#f2f5f8'],
					[1, '#9aa0a8']
				]), 'rgba(0,0,0,0.35)', 0.4);
			chrome(132, 356, 27.5, 2.8);
			chrome(1, 60, 37, 2.6);
			chrome(430, 481, 25.5, 2.2);
			// dark lips under the bumpers, the front fog lamp
			k.poly(k.box(0, 22, 42, 27, 2), '#1d1e21');
			k.poly(k.box(440, 20, 482, 24, 2), '#1d1e21');
			k.poly([
				[452, 28, 2],
				[476, 29, 2],
				[474, 37, 2],
				[456, 37, 2]
			], '#141517');
			k.circle(463, 32.5, 2.8, '#e8e6d8', '#0a0b0d');
			// door handles
			k.handle(143, 78.4, k.paint, 16);
			k.handle(246.5, 76, k.paint, 16);
			// the rear lamp: tall up the pillar, a clear lower part
			k.lamp([
				[7, 69.5, 2],
				[30, 69.5, 2],
				[26.4, 95, 3],
				[40, 125, 3],
				[33, 126.5, 2],
				[10, 95, 3]
			], '#c81d1d', {
				pts: [
					[7.5, 70, 1],
					[29.5, 70, 1],
					[28, 84, 1],
					[8.5, 84, 1]
				],
				col: '#ece6e2'
			});
			// headlamp: clear with projectors, the amber corner at its rear end
			k.lamp([
				[440, 70, 2],
				[467, 68.5, 3],
				[474, 62, 2],
				[470, 55.5, 3],
				[446, 58.5, 3]
			], '#e9eef2');
			k.lamp([
				[438.5, 70.3, 2],
				[448, 69.6, 1],
				[449, 58.4, 1],
				[443, 59, 2]
			], '#f0901c');
			k.circle(462, 63, 3.2, '#cfd8e0', 'rgba(0,0,0,0.4)');
			k.circle(469, 62, 2.4, '#cfd8e0', 'rgba(0,0,0,0.4)');
			// the body-coloured mirror with its indicator
			k.poly([
				[296, 90, 2],
				[316, 92, 3],
				[318, 101, 3],
				[300, 102, 2],
				[295, 96, 2]
			], k.vgrad(90, 102, [
				[0, shade(k.paint, -0.3)],
				[1, shade(k.paint, 0.25)]
			]), '#0a0b0d', 0.6);
			k.line([
				[299, 94],
				[312, 94.5]
			], '#ffb43a', 0.8);
			// arched silver roof rails on dark feet
			k.poly([
				[60, 134.5, 2],
				[70, 140.5, 5],
				[248, 139, 6],
				[262, 131.5, 2],
				[254, 131.5, 2],
				[244, 136.5, 4],
				[72, 137.5, 4],
				[66, 134.5, 2]
			], k.vgrad(134, 141, [
				[0, '#8a9098'],
				[1, '#eef1f4']
			]), '#4a4f55', 0.5);
			k.poly(k.box(150, 134, 158, 138, 1), '#2a2c30');
			// black mud flaps behind both wheels
			k.poly(k.box(56, 11, 61, 41, 1), '#111');
			k.poly(k.box(349, 11, 354, 35, 1), '#111');
		},
		// the roof spoiler over the tailgate
		stockWing: (k) => {
			k.poly([
				[58, 134.5, 2],
				[22, 131.5, 4],
				[19, 128, 3],
				[28, 127, 2],
				[60, 131, 2]
			], k.vgrad(127, 135, [
				[0, shade(k.paint, -0.35)],
				[1, shade(k.paint, 0.3)]
			]), '#0a0b0d', 0.6);
		}
	},
	{
		id: 'impreza-bugeye',
		name: 'Subaru Impreza (bug-eye)',
		years: '2000–2002',
		length: 440,
		axles: [96, 348],
		wheelR: 31,
		rimK: 0.68,
		sill: 20,
		belt: 98,
		body: [
			[6, 20],
			[0, 48, 6],
			[2, 86, 8],
			[8, 98, 6],
			[78, 100, 6],
			[138, 140, 22],
			[226, 144, 20],
			[290, 100, 8],
			[420, 86, 14],
			[436, 72, 12],
			[440, 44, 8],
			[434, 20]
		],
		windows: [
			[
				[288, 99],
				[228, 138, 10],
				[198, 140, 3],
				[198, 99, 1]
			],
			[
				[188, 99, 1],
				[188, 140, 3],
				[146, 139, 8],
				[106, 101, 4]
			]
		],
		paint: '#1d3c9c',
		wheel: 'spoke5',
		rim: '#c9a34a',
		frame: '#111214',
		deck: [8, 98],
		hood: [290, 100, 420, 86],
		details: (k) => {
			k.poly(k.box(187, 98, 199, 141, 1), '#0e0f11');
			k.seam([
				[306, 20],
				[302, 70],
				[290, 98]
			]);
			k.seam([
				[112, 100],
				[120, 60],
				[130, 20]
			]);
			k.seam([
				[310, 99],
				[420, 86]
			]);
			k.seam([
				[10, 96],
				[76, 98]
			]);
			// side skirt
			k.poly(k.box(132, 16, 312, 24, 3), shade(k.paint, -0.3), '#0a0b0d', 0.5);
			// the round "bug-eye" lamp
			k.lamp([
				[418, 70, 6],
				[434, 69, 6],
				[439, 80, 6],
				[434, 90, 6],
				[420, 89, 6]
			], '#dfe6ec');
			k.circle(430, 80, 6.5, '#f4f7fa', 'rgba(0,0,0,0.5)');
			k.circle(430, 80, 3, '#b8c2cc');
			k.circle(432, 40, 4.5, '#f2f0e0', '#0a0b0d');
			k.lamp([
				[-1, 78, 1],
				[11, 80, 1],
				[11, 96, 1],
				[-1, 96, 1]
			], '#c81d1d');
			k.handle(276, 92, k.paint);
			k.handle(176, 92, k.paint);
			k.mirror(290, 102, k.paint);
		},
		stockHood: (k) => {
			// the big bonnet scoop
			k.poly([
				[314, 99],
				[322, 106, 2],
				[366, 105, 3],
				[374, 98]
			], k.vgrad(98, 106, [
				[0, shade(k.paint, -0.3)],
				[1, shade(k.paint, 0.3)]
			]), '#0a0b0d', 0.7);
			k.poly([
				[362, 99],
				[366, 104.5, 1],
				[373, 98.5]
			], '#050506');
		},
		stockWing: (k) => {
			// the tall rear wing on two stilts
			k.poly([
				[14, 98],
				[22, 99],
				[26, 125],
				[18, 125]
			], '#151618');
			k.poly([
				[52, 99],
				[60, 100],
				[58, 125],
				[50, 125]
			], '#151618');
			k.poly([
				[-6, 122, 2],
				[66, 126, 2],
				[66, 132, 2],
				[-6, 129, 2]
			], k.vgrad(122, 132, [
				[0, shade(k.paint, -0.35)],
				[1, shade(k.paint, 0.3)]
			]), '#0a0b0d', 0.7);
		}
	},
	{
		id: 's13',
		name: 'Nissan Silvia S13',
		years: '1988–1993',
		length: 447,
		axles: [108, 355],
		wheelR: 30,
		rimK: 0.65,
		sill: 18,
		belt: 94,
		body: [
			[6, 18],
			[0, 44, 4],
			[2, 86, 6],
			[6, 96, 4],
			[56, 99, 4],
			[132, 128, 18],
			[210, 129, 12],
			[282, 93, 6],
			[424, 80, 8],
			[442, 70, 6],
			[446, 44, 6],
			[440, 18]
		],
		windows: [
			[
				[278, 94],
				[214, 125, 6],
				[172, 126, 2],
				[172, 95, 1]
			],
			[
				[162, 95, 1],
				[162, 126, 2],
				[140, 124, 12],
				[110, 98, 4]
			]
		],
		paint: '#b8131c',
		wheel: 'mesh',
		rim: '#d0d4d9',
		frame: '#111214',
		deck: [6, 96],
		hood: [282, 93, 424, 80],
		details: (k) => {
			k.seam([
				[314, 18],
				[312, 70],
				[284, 93]
			]);
			k.seam([
				[166, 95],
				[168, 18]
			]);
			k.seam([
				[320, 92],
				[424, 81]
			]);
			k.seam([
				[10, 95],
				[54, 98]
			]);
			k.crease([
				[420, 76],
				[300, 84, 30],
				[20, 88]
			], 0.3);
			k.poly(k.box(140, 14, 322, 21, 3), shade(k.paint, -0.3), '#0a0b0d', 0.5);
			k.lamp([
				[426, 72, 1],
				[442, 69, 1],
				[445, 76, 1],
				[430, 78, 1]
			], '#e9eef2');
			k.lamp(k.box(436, 52, 446, 58, 1), '#e8901c');
			k.lamp([
				[-1, 76, 1],
				[9, 76, 1],
				[9, 92, 1],
				[-1, 92, 1]
			], '#c81d1d');
			k.handle(262, 90, BLACK_TRIM, 11);
			k.mirror(276, 96, k.paint);
		},
		stockWing: (k) => {
			// trunk lip spoiler
			k.poly([
				[2, 96, 1],
				[40, 98, 1],
				[38, 103, 1],
				[0, 101, 1]
			], k.paint, '#0a0b0d', 0.6);
		}
	},
	{
		id: 's15',
		name: 'Nissan Silvia S15',
		years: '1999–2002',
		length: 444,
		axles: [105, 358],
		wheelR: 31,
		rimK: 0.68,
		sill: 18,
		belt: 95,
		body: [
			[6, 18],
			[0, 46, 6],
			[2, 88, 8],
			[8, 98, 6],
			[64, 100, 6],
			[136, 127, 22],
			[208, 128, 14],
			[278, 94, 8],
			[420, 84, 14],
			[438, 70, 10],
			[444, 44, 8],
			[438, 18]
		],
		windows: [
			[
				[272, 95],
				[212, 124, 8],
				[170, 125, 2],
				[170, 96, 1]
			],
			[
				[160, 96, 1],
				[160, 125, 2],
				[142, 123, 14],
				[116, 100, 4]
			]
		],
		paint: '#efbe17',
		wheel: 'spoke5',
		rim: '#d0d4d9',
		frame: '#111214',
		deck: [8, 98],
		hood: [278, 94, 420, 84],
		details: (k) => {
			k.seam([
				[316, 18],
				[312, 70],
				[280, 94]
			]);
			k.seam([
				[164, 96],
				[166, 18]
			]);
			k.seam([
				[318, 93],
				[420, 85]
			]);
			k.seam([
				[12, 97],
				[62, 99]
			]);
			k.crease([
				[436, 66],
				[340, 74, 40],
				[200, 80, 40],
				[24, 84]
			], 0.35);
			k.poly(k.box(140, 14, 324, 21, 3), shade(k.paint, -0.35), '#0a0b0d', 0.5);
			k.lamp([
				[416, 82, 2],
				[436, 74, 3],
				[442, 79, 2],
				[428, 86, 3]
			], '#e9eef2');
			k.lamp([
				[0, 80, 1],
				[10, 82, 1],
				[10, 96, 1],
				[1, 96, 1]
			], '#c81d1d');
			k.handle(258, 90, BLACK_TRIM, 11);
			k.mirror(272, 97, k.paint);
		},
		stockWing: (k) => {
			// the factory wing on two small stalks
			k.poly(k.box(14, 98, 18, 107, 0.5), '#151618');
			k.poly(k.box(46, 100, 50, 108, 0.5), '#151618');
			k.poly([
				[0, 105, 2],
				[62, 107, 2],
				[60, 112, 2],
				[0, 110, 2]
			], k.paint, '#0a0b0d', 0.6);
		}
	},
	{
		id: 'ae86',
		name: 'Toyota AE86 Trueno',
		years: '1983–1987',
		length: 418,
		axles: [93, 333],
		wheelR: 28.5,
		rimK: 0.6,
		sill: 18,
		belt: 96,
		body: [
			[4, 18],
			[0, 40, 3],
			[1, 88, 4],
			[12, 96, 4],
			[118, 131, 10],
			[200, 133, 8],
			[270, 96, 5],
			[400, 86, 6],
			[414, 78, 4],
			[416, 44, 4],
			[412, 18]
		],
		windows: [
			[
				[264, 97],
				[204, 129, 5],
				[162, 130, 2],
				[162, 97, 1]
			],
			[
				[152, 97, 1],
				[152, 130, 2],
				[124, 129, 8],
				[62, 103, 4]
			]
		],
		paint: '#f2f2ef',
		wheel: 'spoke8',
		rim: '#d6d9dd',
		frame: '#111214',
		deck: [10, 95],
		hood: [270, 96, 400, 86],
		details: (k) => {
			// two-tone: black below the waist
			k.lower(60, '#131416');
			k.line([
				[6, 60],
				[412, 60]
			], 'rgba(0,0,0,0.6)', 0.8);
			k.seam([
				[292, 18],
				[290, 70],
				[266, 96]
			]);
			k.seam([
				[156, 97],
				[158, 18]
			]);
			k.seam([
				[300, 94],
				[376, 88]
			]);
			// the pop-up lamp lid (closed)
			k.seam([
				[378, 88],
				[381, 85],
				[408, 83],
				[412, 80]
			]);
			k.bumper(-4, 22, 16, 46, '#17181a');
			k.bumper(394, 420, 16, 48, '#17181a');
			k.lamp(k.box(404, 50, 416, 58, 1), '#e8901c');
			k.lamp([
				[-1, 62, 0.5],
				[7, 62, 0.5],
				[7, 82, 0.5],
				[-1, 82, 0.5]
			], '#c81d1d', {
				pts: k.box(0, 72, 6, 76, 0.3),
				col: '#e8901c'
			});
			k.handle(244, 90, BLACK_TRIM, 11);
			k.mirror(264, 99, BLACK_TRIM);
		}
	}
];

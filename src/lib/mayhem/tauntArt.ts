/**
 * Madness Brawl's taunt (2026-11-30, the user: "håller inne T så tar min gubbe snabbt fram en holk och tar ett bloss"):
 * the pose (hand to the pocket, holk up to the mouth, a drag with the chest out, the hand down with the smoke going
 * out) and the holk itself. All numbers in the painter's floor coordinates (feet at 0, +x forward, y up = negative),
 * drawn in the same frame as the figure (MadnessFight translates + scales by facing before calling `paintTauntHolk`).
 */
import { TAUNT_OUT } from './fight.ts';

type P = [number, number];
type Ctx = CanvasRenderingContext2D;

const HIP = 44;
const GUARD_HF: P = [13, -74];
const GUARD_HB: P = [6, -71];
const POCKET: P = [9, -50];
const MOUTH: P = [8.2, -79];
const OUT: P = [18, -63];
const ON_HIP: P = [-2, -47];
/** frames to get the holk up to the mouth */
const UP = 10;

const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const ease = (k: number) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 2;

export interface TauntFrame {
	hf: P;
	hb: P;
	lean: number;
	/** the holk's angle (0 = straight ahead, negative = tipped up) */
	ang: number;
	/** 0..1 how hard the ember glows (a drag pulls it bright) */
	glow: number;
	/** the holk is out of the pocket */
	shown: boolean;
	/** breathing the smoke out (0..1 through the last part) */
	exhale: number;
}

/** where everything is `t` frames into a taunt that ends on frame `end` */
export function tauntFrame(t: number, end: number): TauntFrame {
	const outAt = Math.max(UP, end - TAUNT_OUT);
	let hf: P;
	let ang: number;
	if (t < 4) {
		hf = mix(GUARD_HF, POCKET, ease(t / 4));
		ang = 0.6;
	} else if (t < UP) {
		const k = ease((t - 4) / (UP - 4));
		hf = mix(POCKET, MOUTH, k);
		ang = 0.6 - 0.75 * k;
	} else if (t < outAt) {
		hf = [MOUTH[0], MOUTH[1] + Math.sin(t * 0.5) * 0.3];
		ang = -0.15;
	} else {
		const k = ease((t - outAt) / Math.max(1, end - outAt));
		hf = mix(MOUTH, OUT, k);
		ang = -0.15 - 0.4 * k;
	}
	const hipK = ease(Math.min(t, end - t) / 6);
	const drag = t >= UP && t < outAt ? Math.min(1, (t - UP) / 10) : t >= outAt ? Math.max(0, 1 - (t - outAt) / 8) : 0;
	return {
		hf,
		hb: mix(GUARD_HB, ON_HIP, hipK),
		lean: -0.08 * drag,
		ang,
		glow: t < UP ? 0.25 : t < outAt ? 0.55 + 0.45 * Math.min(1, (t - UP) / 8) : 0.5,
		shown: t >= 3,
		exhale: t >= outAt ? (t - outAt) / Math.max(1, end - outAt) : 0
	};
}

/** a point of the (tipped) body frame in the untipped floor frame: where the mouth / ember really is */
export function tippedPoint(pt: P, lean: number): P {
	const x = pt[0], y = pt[1] + HIP;
	const c = Math.cos(lean), s = Math.sin(lean);
	return [x * c - y * s, x * s + y * c - HIP];
}

/** the mouth in floor coordinates (for the smoke) */
export function tauntMouth(fr: TauntFrame): P {
	return tippedPoint([MOUTH[0] - 0.6, MOUTH[1] - 0.2], fr.lean);
}

/** the holk's glowing tip in floor coordinates (for the thin wisp) */
export function tauntEmber(fr: TauntFrame): P {
	return tippedPoint(holkEnds(fr)[1], fr.lean);
}

const LEN = 11;
function holkEnds(fr: TauntFrame): [P, P] {
	const dx = Math.cos(fr.ang), dy = Math.sin(fr.ang);
	// pinched near the crutch: the narrow end sits ~2 behind the fingers (at the lips while dragging)
	const a: P = [fr.hf[0] - dx * 2, fr.hf[1] - dy * 2];
	return [a, [a[0] + dx * LEN, a[1] + dy * LEN]];
}

/**
 * The holk in the hand: a white paper cone (lit from the left, a soft shadow on its underside), a card crutch at the
 * narrow end, a grey ash rim and an ember whose glow follows the drag. Call in the figure's frame (feet at 0, +x
 * forward), after the figure, so it sits over the fingers.
 */
export function paintTauntHolk(c: Ctx, fr: TauntFrame, time: number) {
	if (!fr.shown) return;
	c.save();
	c.translate(0, -HIP);
	c.rotate(fr.lean);
	c.translate(0, HIP);
	const [a, b] = holkEnds(fr);
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const L = Math.hypot(dx, dy);
	c.translate(a[0], a[1]);
	c.rotate(Math.atan2(dy, dx));
	const w0 = 0.75, w1 = 1.85;
	// shadow under the cone
	c.beginPath();
	c.moveTo(0.4, w0 + 0.5);
	c.lineTo(L, w1 + 0.6);
	c.lineTo(L, 0);
	c.lineTo(0.4, 0);
	c.closePath();
	c.fillStyle = 'rgba(0,0,0,0.28)';
	c.fill();
	// paper
	c.beginPath();
	c.moveTo(0, -w0);
	c.lineTo(L, -w1);
	c.quadraticCurveTo(L + 0.6, 0, L, w1);
	c.lineTo(0, w0);
	c.closePath();
	const g = c.createLinearGradient(0, -w1, 0, w1);
	g.addColorStop(0, '#fffdf6');
	g.addColorStop(0.45, '#ebe6da');
	g.addColorStop(1, '#a8a296');
	c.fillStyle = g;
	c.fill();
	c.strokeStyle = 'rgba(40,30,20,0.55)';
	c.lineWidth = 0.35;
	c.stroke();
	// a twist line down the paper
	c.beginPath();
	c.moveTo(2.6, -0.95);
	c.lineTo(L - 1.2, 0.5);
	c.strokeStyle = 'rgba(120,110,95,0.45)';
	c.lineWidth = 0.25;
	c.stroke();
	// card crutch
	c.beginPath();
	c.roundRect(0, -w0 - 0.05, 2.4, (w0 + 0.05) * 2, 0.3);
	const cg = c.createLinearGradient(0, -w0, 0, w0);
	cg.addColorStop(0, '#e8c891');
	cg.addColorStop(1, '#9c7a45');
	c.fillStyle = cg;
	c.fill();
	// ash rim + ember
	c.beginPath();
	c.ellipse(L + 0.15, 0, 0.55, w1 * 0.92, 0, 0, Math.PI * 2);
	c.fillStyle = '#6d6862';
	c.fill();
	const flick = 0.85 + Math.sin(time * 31) * 0.08 + Math.sin(time * 17.3) * 0.07;
	const gl = fr.glow * flick;
	c.globalCompositeOperation = 'lighter';
	const rg = c.createRadialGradient(L + 0.4, 0, 0, L + 0.4, 0, 3 + gl * 4);
	rg.addColorStop(0, `rgba(255,190,90,${0.55 * gl})`);
	rg.addColorStop(0.4, `rgba(255,90,30,${0.35 * gl})`);
	rg.addColorStop(1, 'rgba(255,60,20,0)');
	c.fillStyle = rg;
	c.beginPath();
	c.arc(L + 0.4, 0, 3 + gl * 4, 0, Math.PI * 2);
	c.fill();
	c.beginPath();
	c.ellipse(L + 0.35, 0, 0.45, w1 * 0.7, 0, 0, Math.PI * 2);
	c.fillStyle = `rgba(255,${Math.round(150 + 80 * gl)},${Math.round(60 + 60 * gl)},${0.6 + 0.4 * gl})`;
	c.fill();
	c.restore();
}

/** a soft grey smoke puff (stage coordinates), k = 0..1 through its life */
export function paintPuff(c: Ctx, x: number, y: number, r: number, k: number) {
	const a = 0.5 * (1 - k) * Math.min(1, k * 6);
	if (a <= 0.005) return;
	const g = c.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
	g.addColorStop(0, `rgba(226,230,226,${a})`);
	g.addColorStop(0.6, `rgba(170,178,176,${a * 0.6})`);
	g.addColorStop(1, 'rgba(150,158,156,0)');
	c.fillStyle = g;
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
}

/**
 * Abscars Madness: pictures for the minigame specials (madMinis.ts), all our own drawings, on a 480 × 270 picture
 * stretched to the canvas (like the breach):
 * - Madness Slot: a casino cabinet with a bulb-lit marquee, three curved reels (burger, skull, cash, gun, leaf, bomb),
 *   an LED display, a paytable, a lever that swings toward you and a coin shower on a jackpot.
 * - Who Mekkar Fastest?: a table seen from above with the grinder, the paper and its thin spots, the arrows to press,
 *   the lick meter; the buddy's face and progress bar racing yours.
 */
import { BH, BW } from './breach.ts';
import { LEAF_PATHS } from '../leaf.ts';
import { ROLL_KEYS, SEAL_HALF, SEAL_MID, SPOTS, SYMBOLS, type AnyMini, type Arrow, type RollRace, type SlotSpin, type Sym } from './madMinis.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, Arial Black, sans-serif';

export function drawMini(c: Ctx, m: AnyMini, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	if (m.kind === 'slot') slot(c, m);
	else roll(c, m);
}

function title(c: Ctx, text: string, col: string, sub?: string) {
	c.textAlign = 'left';
	c.font = `800 11px ${FONT}`;
	c.fillStyle = col;
	c.fillText(text, 12, 20);
	if (sub) {
		c.font = `700 8px ${FONT}`;
		c.fillStyle = '#fff';
		c.fillText(sub, 12, 32);
	}
}
function big(c: Ctx, text: string, col: string, y = 110, size = 30) {
	c.textAlign = 'center';
	c.font = `800 ${size}px ${FONT}`;
	c.shadowColor = '#000';
	c.shadowBlur = 8;
	c.fillStyle = col;
	c.fillText(text, BW / 2, y);
	c.shadowBlur = 0;
}

// ---------- the Madness Slot (redrawn 2026-11-29: the old one was flat; the user: "gör det") ----------
// A casino cabinet in a dark room with bokeh lights and two dim neighbours: an arched marquee with chasing bulbs,
// a red lacquer body with chrome trim, three reels that curve like real drums (blurred while they spin), a payline,
// an LED display, a little paytable, a lever that swings toward you, a coin tray, and a coin shower on a jackpot.
const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};
let leafPaths: Path2D[] | null = null;
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
function rg(c: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
function outlined(c: Ctx, s: string, x: number, y: number, size: number, fill: string | CanvasGradient, stroke = '#1a0508', lw = 3) {
	c.font = `900 ${size}px ${FONT}`;
	c.textAlign = 'center';
	c.lineJoin = 'round';
	c.lineWidth = lw;
	c.strokeStyle = stroke;
	c.strokeText(s, x, y);
	c.fillStyle = fill;
	c.fillText(s, x, y);
}
const CHROME: [number, string][] = [
	[0, '#f6f6fa'],
	[0.45, '#9a9ea8'],
	[0.55, '#6a6e78'],
	[1, '#2e3038']
];

/** a reel symbol, about 24 × 24 around (0, 0) */
function symbol(c: Ctx, s: Sym, x: number, y: number, k: number, t: number) {
	c.save();
	c.translate(x, y);
	c.scale(k, k);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	if (s === 'burger') {
		c.strokeStyle = '#3a1a08';
		c.lineWidth = 1;
		c.fillStyle = lg(c, 0, 4, 0, 10, [[0, '#e09a40'], [1, '#a8641c']]);
		c.beginPath();
		c.roundRect(-11, 4, 22, 6, [1, 1, 4, 4]);
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, 0, 0, 5, [[0, '#7a3e1c'], [1, '#3e1a08']]);
		c.beginPath();
		c.roundRect(-12, 0, 24, 5, 2.5);
		c.fill();
		c.stroke();
		c.fillStyle = '#ffc928';
		c.beginPath();
		c.moveTo(-11, -0.5);
		c.lineTo(11, -0.5);
		c.lineTo(10, 1.5);
		c.lineTo(5, 1.5);
		c.lineTo(3.5, 4.5);
		c.lineTo(2, 1.5);
		c.lineTo(-4, 1.5);
		c.lineTo(-5.5, 3.8);
		c.lineTo(-7, 1.5);
		c.lineTo(-10, 1.5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = '#5cc23a';
		c.beginPath();
		c.moveTo(-12, -2.5);
		c.lineTo(12, -2.5);
		c.lineTo(12, -1);
		for (let i = 7; i >= 0; i--) c.arc(-10.5 + i * 3, -1, 1.5, 0, Math.PI, false);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, -12, 0, -2, [[0, '#ffcf7a'], [0.5, '#e8a040'], [1, '#b8701e']]);
		c.beginPath();
		c.moveTo(-12, -2.5);
		c.bezierCurveTo(-12, -13, 12, -13, 12, -2.5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(255,255,255,0.4)';
		c.beginPath();
		c.ellipse(-4, -8, 4, 1.5, -0.3, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#fff4d6';
		for (const [sx, sy, r] of [[-6, -5.5, 0.4], [-1, -9, -0.2], [4, -7, 0.5], [7, -4.5, 0.2], [1, -5, -0.4]])
			(c.beginPath(), c.ellipse(sx, sy, 1.1, 0.6, r, 0, Math.PI * 2), c.fill());
	} else if (s === 'skull') {
		c.fillStyle = lg(c, 0, -12, 0, 12, [[0, '#ffffff'], [1, '#aeb0bc']]);
		c.strokeStyle = '#24242c';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(-10, 2);
		c.bezierCurveTo(-13, -15, 13, -15, 10, 2);
		c.lineTo(7, 5);
		c.lineTo(7, 11);
		c.lineTo(-7, 11);
		c.lineTo(-7, 5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = '#1a0a0a';
		c.beginPath();
		c.ellipse(-4.5, -2, 3.6, 4, 0.15, 0, Math.PI * 2);
		c.ellipse(4.5, -2, 3.6, 4, -0.15, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = `rgba(255,${40 + Math.round(30 * Math.sin(t * 6))},40,1)`;
		c.beginPath();
		c.arc(-4.5, -1.5, 1.5, 0, Math.PI * 2);
		c.arc(4.5, -1.5, 1.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#1a0a0a';
		c.beginPath();
		c.moveTo(0, 2.2);
		c.lineTo(-1.7, 5);
		c.lineTo(1.7, 5);
		c.closePath();
		c.fill();
		c.lineWidth = 0.8;
		c.beginPath();
		for (const tx of [-3.5, 0, 3.5]) (c.moveTo(tx, 6.5), c.lineTo(tx, 11));
		c.moveTo(-7, 8.5);
		c.lineTo(7, 8.5);
		c.moveTo(3, -10);
		c.lineTo(5, -7);
		c.lineTo(4, -5);
		c.stroke();
	} else if (s === 'cash') {
		for (const [r, dx, dy, band] of [[-0.2, -1.5, 2.5, false], [0.1, 1, -1.5, true]] as const) {
			c.save();
			c.translate(dx, dy);
			c.rotate(r);
			c.fillStyle = lg(c, 0, -8, 0, 8, [[0, '#6fd47a'], [1, '#2a7a34']]);
			c.strokeStyle = '#103a16';
			c.lineWidth = 1;
			c.beginPath();
			c.roundRect(-14, -8, 28, 16, 2);
			c.fill();
			c.stroke();
			c.strokeStyle = 'rgba(255,255,255,0.4)';
			c.beginPath();
			c.roundRect(-12, -6, 24, 12, 1.5);
			c.stroke();
			c.fillStyle = '#dcf7cc';
			c.beginPath();
			c.ellipse(1.5, 0, 5.5, 5, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#1a5a22';
			c.font = `900 9px ${FONT}`;
			c.textAlign = 'center';
			c.fillText('$', 1.5, 3.3);
			if (band) {
				c.fillStyle = lg(c, -10, 0, -6, 0, [[0, '#ffe27a'], [1, '#c48a10']]);
				c.fillRect(-10, -8, 4, 16);
				c.strokeStyle = '#6a4a08';
				c.strokeRect(-10, -8, 4, 16);
			}
			c.restore();
		}
	} else if (s === 'gun') {
		c.strokeStyle = '#08080a';
		c.lineWidth = 1;
		c.fillStyle = lg(c, 0, -7, 0, 4, [[0, '#6a6e78'], [1, '#22242a']]);
		c.beginPath();
		c.moveTo(-9, -5);
		c.lineTo(-16, -4);
		c.lineTo(-16, 2);
		c.lineTo(-13, 2);
		c.lineTo(-9, 0);
		c.closePath();
		c.fill();
		c.stroke();
		c.beginPath();
		c.roundRect(-9, -6, 19, 8, 1.5);
		c.fill();
		c.stroke();
		c.fillRect(10, -4.5, 6, 3);
		c.strokeRect(10, -4.5, 6, 3);
		c.fillStyle = '#16161a';
		c.fillRect(15.5, -5.2, 2, 4.4);
		c.fillStyle = lg(c, 0, -7, 0, 4, [[0, '#6a6e78'], [1, '#22242a']]);
		c.beginPath();
		c.moveTo(-4, 2);
		c.lineTo(0, 2);
		c.lineTo(-1, 10);
		c.lineTo(-5.5, 10);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 3, 2, 8, 12, [[0, '#ffe27a'], [1, '#c48a10']]);
		c.beginPath();
		c.moveTo(3, 2);
		c.lineTo(7.5, 2);
		c.lineTo(8.5, 12);
		c.lineTo(4, 12);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = '#2a2c32';
		c.fillRect(-4, -8.5, 5, 2.5);
		c.fillStyle = '#ffd23a';
		c.fillRect(-7, -3, 12, 1.2);
		c.fillStyle = 'rgba(255,255,255,0.3)';
		c.fillRect(-8, -5, 17, 1);
	} else if (s === 'leaf') {
		leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
		c.scale(1.6, 1.6);
		c.translate(-12, -16);
		c.fillStyle = lg(c, 12, 0, 12, 22, [[0, '#9dff8a'], [1, '#1f9a3a']]);
		for (const p of leafPaths) c.fill(p);
		c.strokeStyle = '#0c4a1a';
		c.lineWidth = 0.7;
		for (const p of leafPaths) c.stroke(p);
		c.strokeStyle = '#6a4a1a';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(12, 19);
		c.lineTo(12, 25);
		c.stroke();
	} else {
		c.fillStyle = rg(c, -4, -1, 14, [[0, '#7a7a88'], [0.35, '#2a2a32'], [1, '#050506']]);
		c.strokeStyle = '#000';
		c.lineWidth = 1;
		c.beginPath();
		c.arc(0, 3, 10, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(255,255,255,0.35)';
		c.beginPath();
		c.ellipse(-4, -1, 3, 1.8, -0.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = lg(c, 0, -9, 0, -5, [[0, '#b8bcc4'], [1, '#4a4e56']]);
		c.beginPath();
		c.roundRect(-3.5, -9.5, 7, 4.5, 1);
		c.fill();
		c.stroke();
		c.strokeStyle = '#c9a46a';
		c.lineWidth = 1.8;
		c.beginPath();
		c.moveTo(0, -9.5);
		c.quadraticCurveTo(3, -15, 8, -13);
		c.stroke();
		const f = 2.6 + Math.sin(t * 30) * 1.2;
		c.strokeStyle = '#ffe066';
		c.lineWidth = 1;
		c.beginPath();
		for (let i = 0; i < 4; i++) {
			const a = i * (Math.PI / 4) + t * 4;
			c.moveTo(8.5 + Math.cos(a) * f, -13.5 + Math.sin(a) * f);
			c.lineTo(8.5 - Math.cos(a) * f, -13.5 - Math.sin(a) * f);
		}
		c.stroke();
		c.fillStyle = '#fff';
		c.beginPath();
		c.arc(8.5, -13.5, 1.3, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}
const PRIZE_TEXT: Record<Sym, [string, string]> = {
	burger: ['BURGER FEAST', '+60 HP'],
	skull: ['MADNESS MODE', '10 S BOOST'],
	cash: ['JACKPOT $300', '+$80'],
	gun: ['SECRET GUN', 'NEW GUN'],
	leaf: ['HOLK HEAVEN', '+50 HOLK'],
	bomb: ['5 GRENADES', '+2 GRENADES']
};
const PAY_LABEL: Record<Sym, string> = { burger: 'HP', skull: 'BOOST', cash: '$$$', gun: 'GUN', leaf: 'HOLK', bomb: 'BOOM' };

/** a light bulb: lit = warm glow */
function bulb(c: Ctx, x: number, y: number, r: number, lit: boolean) {
	if (lit) {
		c.fillStyle = rg(c, x, y, r * 3.2, [[0, 'rgba(255,220,120,0.55)'], [1, 'rgba(255,200,80,0)']]);
		c.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
	}
	c.fillStyle = lit ? rg(c, x - r * 0.3, y - r * 0.3, r * 1.2, [[0, '#ffffff'], [0.5, '#fff0a0'], [1, '#ffb43a']]) : '#5a3418';
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
}

/** a dim slot machine further down the row */
function neighbour(c: Ctx, x: number, t: number, seed: number) {
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.ellipse(x, 238, 50, 6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, x - 40, 0, x + 40, 0, [[0, '#12060e'], [0.5, '#2a0c1e'], [1, '#12060e']]);
	c.beginPath();
	c.roundRect(x - 40, 70, 80, 166, 10);
	c.fill();
	c.strokeStyle = 'rgba(255,200,120,0.12)';
	c.lineWidth = 1.5;
	c.stroke();
	c.fillStyle = lg(c, 0, 50, 0, 72, [[0, '#3a0a2a'], [1, '#1a0614']]);
	c.beginPath();
	c.moveTo(x - 36, 72);
	c.quadraticCurveTo(x, 40, x + 36, 72);
	c.fill();
	const hue = seed ? '60,180,255' : '255,60,170';
	c.fillStyle = `rgba(${hue},${0.18 + 0.06 * Math.sin(t * 2 + seed)})`;
	c.beginPath();
	c.roundRect(x - 28, 96, 56, 44, 4);
	c.fill();
	for (let i = 0; i < 3; i++) {
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.fillRect(x - 25 + i * 18, 99, 15, 38);
	}
	for (let i = 0; i < 6; i++) {
		const on = (Math.floor(t * 3 + seed * 2) + i) % 3 === 0;
		c.fillStyle = on ? 'rgba(255,214,120,0.55)' : 'rgba(120,70,30,0.35)';
		c.beginPath();
		c.arc(x - 25 + i * 10, 152, 2, 0, Math.PI * 2);
		c.fill();
	}
}

function slot(c: Ctx, g: SlotSpin) {
	const t = g.t;
	// the casino floor at night: bokeh lights, a carpet, two machines further down the row
	c.fillStyle = lg(c, 0, 0, 0, BH, [[0, '#14061e'], [0.7, '#240a2a'], [1, '#0a0308']]);
	c.fillRect(0, 0, BW, BH);
	const BOKEH = ['255,60,170', '255,200,60', '80,160,255', '140,255,120'];
	for (let i = 0; i < 14; i++) {
		const x = hash(i) * BW, y = hash(i + 20) * 150, r = 8 + hash(i + 40) * 22;
		const a = 0.1 + 0.06 * Math.sin(t * 1.5 + i);
		c.fillStyle = rg(c, x, y, r, [[0, `rgba(${BOKEH[i % 4]},${a})`], [1, `rgba(${BOKEH[i % 4]},0)`]]);
		c.fillRect(x - r, y - r, r * 2, r * 2);
	}
	c.fillStyle = lg(c, 0, 206, 0, BH, [[0, '#2a0614'], [1, '#100208']]);
	c.fillRect(0, 206, BW, BH - 206);
	c.strokeStyle = 'rgba(255,190,60,0.07)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = -64; x < BW + 64; x += 24) {
		c.moveTo(x, 206);
		c.lineTo(x + 40, BH);
		c.moveTo(x + 40, 206);
		c.lineTo(x, BH);
	}
	c.stroke();
	neighbour(c, 56, t, 0);
	neighbour(c, 424, t, 1);
	c.fillStyle = rg(c, 240, 246, 130, [[0, 'rgba(0,0,0,0.7)'], [1, 'rgba(0,0,0,0)']]);
	c.beginPath();
	c.ellipse(240, 246, 130, 12, 0, 0, Math.PI * 2);
	c.fill();

	// the body: red lacquer, chrome trim, bulbs down both sides
	c.fillStyle = lg(c, 140, 0, 340, 0, [[0, '#3a0610'], [0.12, '#9a1430'], [0.5, '#c81e40'], [0.88, '#9a1430'], [1, '#3a0610']]);
	c.beginPath();
	c.roundRect(140, 58, 200, 186, 14);
	c.fill();
	c.strokeStyle = lg(c, 0, 58, 0, 244, [[0, '#ffe9a8'], [0.5, '#b8862a'], [1, '#5a3a10']]);
	c.lineWidth = 3;
	c.stroke();
	for (let j = 0; j < 14; j++) for (const x of [148, 332]) bulb(c, x, 72 + j * 12, 2.4, (Math.floor(t * 8) + j) % 2 === (x < 240 ? 0 : 1));

	// the marquee: an arch with chasing bulbs, MADNESS in gold
	c.fillStyle = lg(c, 0, 0, 0, 62, [[0, '#2a0410'], [1, '#62102a']]);
	c.beginPath();
	c.moveTo(148, 64);
	c.lineTo(148, 34);
	c.quadraticCurveTo(240, -8, 332, 34);
	c.lineTo(332, 64);
	c.closePath();
	c.fill();
	c.strokeStyle = lg(c, 0, 8, 0, 64, CHROME);
	c.lineWidth = 3;
	c.stroke();
	for (let i = 0; i <= 16; i++) {
		const u = i / 16;
		const bx = (1 - u) ** 2 * 148 + 2 * (1 - u) * u * 240 + u * u * 332;
		const by = (1 - u) ** 2 * 34 + 2 * (1 - u) * u * -8 + u * u * 34 + 5;
		bulb(c, bx, by, 2.2, (Math.floor(t * 10) + i) % 3 === 0);
	}
	outlined(c, 'MADNESS', 240, 42, 21, lg(c, 0, 24, 0, 42, [[0, '#fff6c0'], [0.5, '#ffc928'], [1, '#e0700a']]), '#3a0808', 4);
	outlined(c, 'S  L  O  T', 240, 56, 8, '#ff8ad8', '#3a0818', 2.5);
	symbol(c, 'skull', 174, 46, 0.5, t);
	symbol(c, 'skull', 306, 46, 0.5, t);

	// the reel window: a chrome bezel, three drums
	c.fillStyle = lg(c, 0, 72, 0, 178, CHROME);
	c.beginPath();
	c.roundRect(154, 72, 172, 106, 8);
	c.fill();
	c.fillStyle = '#060406';
	c.beginPath();
	c.roundRect(158, 76, 164, 98, 5);
	c.fill();
	const RY = 79, RH = 92, CY = RY + RH / 2, R = 50, S = 32;
	const next = g.phase === 'spin' ? g.stopped.indexOf(false) : -1;
	for (let k = 0; k < 3; k++) {
		const rx = 161 + k * 54, rw = 50;
		const spinning = g.phase === 'spin' && !g.stopped[k];
		c.save();
		c.beginPath();
		c.roundRect(rx, RY, rw, RH, 3);
		c.clip();
		c.fillStyle = lg(c, 0, RY, 0, RY + RH, [[0, '#bdb6a6'], [0.5, '#fffdf4'], [1, '#bdb6a6']]);
		c.fillRect(rx, RY, rw, RH);
		const strip = g.strips[k];
		const base = Math.floor(g.pos[k]);
		const frac = g.pos[k] - base;
		for (let d = -3; d <= 3; d++) {
			const a = ((d - frac) * S) / R;
			if (Math.abs(a) > 1.35) continue;
			const sym = strip[(((base + d) % strip.length) + strip.length) % strip.length];
			const py = CY + R * Math.sin(a);
			for (const [dy, al] of spinning ? ([[-6, 0.22], [0, 0.4], [6, 0.22]] as const) : ([[0, 1]] as const)) {
				c.globalAlpha = al;
				c.save();
				c.translate(rx + rw / 2, py + dy);
				c.scale(1, Math.cos(a));
				symbol(c, sym, 0, 0, 1.05, t);
				c.restore();
			}
		}
		c.globalAlpha = 1;
		// the drum's curve: dark at the top and the bottom
		c.fillStyle = lg(c, 0, RY, 0, RY + RH, [[0, 'rgba(0,0,0,0.7)'], [0.24, 'rgba(0,0,0,0)'], [0.76, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.7)']]);
		c.fillRect(rx, RY, rw, RH);
		// a winning symbol glows
		if (g.phase === 'show' && g.prize?.sym && g.showing(k) === g.prize.sym) {
			const p = 0.5 + 0.5 * Math.sin(t * 10);
			c.fillStyle = `rgba(255,214,58,${0.1 + 0.12 * p})`;
			c.strokeStyle = `rgba(255,214,58,${0.6 + 0.4 * p})`;
			c.lineWidth = 2.5;
			c.beginPath();
			c.roundRect(rx + 2, CY - 16, rw - 4, 32, 4);
			c.fill();
			c.stroke();
		}
		c.restore();
		// the reel that stops next
		if (k === next) {
			const p = 0.5 + 0.5 * Math.sin(t * 12);
			c.strokeStyle = `rgba(255,214,58,${0.45 + 0.55 * p})`;
			c.lineWidth = 2;
			c.beginPath();
			c.roundRect(rx - 1.5, RY - 1.5, rw + 3, RH + 3, 4);
			c.stroke();
		}
	}
	// the payline with arrows, then the glass
	c.strokeStyle = 'rgba(255,40,80,0.8)';
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(158, CY);
	c.lineTo(322, CY);
	c.stroke();
	c.fillStyle = '#ff2a50';
	for (const [x, dir] of [[151, 1], [329, -1]]) {
		c.beginPath();
		c.moveTo(x, CY - 5);
		c.lineTo(x + dir * 6, CY);
		c.lineTo(x, CY + 5);
		c.closePath();
		c.fill();
	}
	c.fillStyle = lg(c, 158, 76, 280, 174, [[0, 'rgba(255,255,255,0.13)'], [0.4, 'rgba(255,255,255,0.03)'], [0.41, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0)']]);
	c.beginPath();
	c.roundRect(158, 76, 164, 98, 5);
	c.fill();

	// the LED display
	c.fillStyle = '#0a0204';
	c.strokeStyle = '#6a4818';
	c.lineWidth = 1.5;
	c.beginPath();
	c.roundRect(164, 183, 152, 20, 4);
	c.fill();
	c.stroke();
	let msg = '', col = '#ffb43a', alpha = 1;
	if (g.phase === 'ready') {
		msg = 'PULL THE LEVER!';
		alpha = 0.55 + 0.45 * Math.sin(t * 8);
	} else if (g.phase === 'spin') msg = `CLICK · STOP REEL ${next + 1}`;
	else if (g.prize) {
		const p = g.prize;
		msg = p.big && p.sym ? PRIZE_TEXT[p.sym][0] : p.sym ? `WIN · ${PRIZE_TEXT[p.sym][1]}` : 'NO MATCH · +$25';
		col = p.big ? '#ffe066' : p.sym ? '#5aff7a' : '#ff8a8a';
	}
	c.save();
	c.globalAlpha = alpha;
	c.shadowColor = col;
	c.shadowBlur = 6;
	c.fillStyle = col;
	c.font = `900 10px ${FONT}`;
	c.textAlign = 'center';
	c.fillText(msg, 240, 197);
	c.restore();
	c.fillStyle = 'rgba(10,2,4,0.5)';
	for (let y = 184; y < 203; y += 2) c.fillRect(165, y, 150, 0.8);

	// the paytable: what three of a kind gives
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.strokeStyle = 'rgba(255,214,58,0.35)';
	c.lineWidth = 1;
	c.beginPath();
	c.roundRect(156, 208, 168, 26, 4);
	c.fill();
	c.stroke();
	SYMBOLS.forEach((sym, i) => {
		const x = 170 + i * 28;
		symbol(c, sym, x, 217, 0.42, t);
		c.fillStyle = '#ffd9a0';
		c.font = `800 5px ${FONT}`;
		c.textAlign = 'center';
		c.fillText(PAY_LABEL[sym], x, 230);
	});

	// the coin tray
	c.fillStyle = lg(c, 0, 237, 0, 248, CHROME);
	c.beginPath();
	c.roundRect(186, 237, 108, 11, 3);
	c.fill();
	c.fillStyle = '#0a0608';
	c.beginPath();
	c.roundRect(192, 239, 96, 5, 2);
	c.fill();
	if (g.phase === 'show' && g.prize?.sym)
		for (let i = 0; i < (g.prize.big ? 9 : 4); i++) {
			c.fillStyle = '#ffd23a';
			c.strokeStyle = '#7a4a08';
			c.lineWidth = 0.6;
			c.beginPath();
			c.ellipse(204 + i * 9 + (i % 2) * 2, 241, 4, 1.6, 0, 0, Math.PI * 2);
			c.fill();
			c.stroke();
		}

	// the lever on the right: it swings toward you (shorter, the ball bigger), then springs back
	const px = 352, py = 134;
	const phi = g.lever * 2.3;
	const ex = px + 3, ey = py - 58 * Math.cos(phi), br = 8 * (1 + 0.35 * Math.sin(phi));
	c.fillStyle = lg(c, 340, 0, 358, 0, CHROME);
	c.strokeStyle = '#1a1a20';
	c.lineWidth = 1;
	c.beginPath();
	c.roundRect(339, 120, 18, 28, 5);
	c.fill();
	c.stroke();
	c.lineCap = 'round';
	c.strokeStyle = '#1a1a20';
	c.lineWidth = 6;
	c.beginPath();
	c.moveTo(px, py);
	c.lineTo(ex, ey);
	c.stroke();
	c.strokeStyle = lg(c, px - 3, 0, px + 3, 0, CHROME);
	c.lineWidth = 3.6;
	c.stroke();
	c.lineCap = 'butt';
	c.fillStyle = rg(c, ex - br * 0.3, ey - br * 0.35, br * 1.3, [[0, '#ffb0b0'], [0.3, '#e81a2a'], [1, '#4a0006']]);
	c.strokeStyle = '#2a0004';
	c.beginPath();
	c.arc(ex, ey, br, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.7)';
	c.beginPath();
	c.ellipse(ex - br * 0.35, ey - br * 0.4, br * 0.3, br * 0.18, -0.6, 0, Math.PI * 2);
	c.fill();
	if (g.phase === 'ready') {
		const b = Math.sin(t * 8) * 3;
		outlined(c, 'PULL!', 380, 72 + b, 9, '#ffd23a', '#2a0808', 2.5);
		c.fillStyle = '#ffd23a';
		c.beginPath();
		c.moveTo(374, 80 + b);
		c.lineTo(386, 80 + b);
		c.lineTo(380, 88 + b);
		c.closePath();
		c.fill();
	}

	// a jackpot: rays, the prize in big gold letters, coins raining down
	if (g.phase === 'show' && g.prize?.sym && g.prize.big) {
		const k = Math.min(1, g.hold * 4);
		c.save();
		c.translate(240, CY);
		c.rotate(t * 0.8);
		c.fillStyle = 'rgba(255,214,58,0.16)';
		for (let i = 0; i < 12; i++) {
			c.rotate(Math.PI / 6);
			c.beginPath();
			c.moveTo(0, 0);
			c.lineTo(-14 * k, -170 * k);
			c.lineTo(14 * k, -170 * k);
			c.closePath();
			c.fill();
		}
		c.restore();
		c.save();
		c.translate(240, CY);
		c.scale(k, k);
		outlined(c, PRIZE_TEXT[g.prize.sym][0], 0, 8, 22, lg(c, 0, -10, 0, 8, [[0, '#fff6c0'], [0.5, '#ffc928'], [1, '#e0700a']]), '#2a0404', 5);
		c.restore();
		for (let i = 0; i < 28; i++) {
			const x = 130 + hash(i) * 220;
			const y = -10 + ((g.hold * 170 + hash(i + 9) * 280) % 290);
			const w = 4.5 * Math.abs(Math.cos(g.hold * 9 + i)) + 0.6;
			c.fillStyle = lg(c, x - w, 0, x + w, 0, [[0, '#c48a10'], [0.5, '#fff0a0'], [1, '#c48a10']]);
			c.strokeStyle = '#7a4a08';
			c.lineWidth = 0.6;
			c.beginPath();
			c.ellipse(x, y, w, 4.5, 0, 0, Math.PI * 2);
			c.fill();
			c.stroke();
		}
	}
}

// ---------- who mekkar fastest ----------
const BUDDY = [
	{ name: 'BIG HAZE', col: '#7ad0ff', hat: '#2a7a5a', skin: '#c98f6a' },
	{ name: 'LIL EMBER', col: '#ffb43a', hat: '#e8c23a', skin: '#e0b088' }
];
const ARROW_GLYPH: Record<Arrow, string> = { left: '◀', right: '▶', up: '▲', down: '▼' };

function roll(c: Ctx, g: RollRace) {
	// a wooden table from above
	c.fillStyle = '#5a3a22';
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = 'rgba(0,0,0,0.12)';
	for (let y = 0; y < BH; y += 18) c.fillRect(0, y, BW, 2);
	// the tray in the middle
	c.fillStyle = '#2a7a5a';
	c.beginPath();
	c.roundRect(70, 60, 340, 170, 14);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.06)';
	c.beginPath();
	c.roundRect(80, 70, 320, 150, 10);
	c.fill();
	const st = g.stageName;
	// the race bars: you and the buddy
	const B = BUDDY[g.buddy];
	const bar = (y: number, name: string, col: string, p: number) => {
		c.textAlign = 'left';
		c.font = `700 8px ${FONT}`;
		c.fillStyle = col;
		c.fillText(name, 200, y + 6);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillRect(260, y, 160, 8);
		c.fillStyle = col;
		c.fillRect(261, y + 1, 158 * p, 6);
	};
	bar(12, 'YOU', '#ff2aa8', g.myProgress);
	bar(26, B.name, B.col, g.buddyProgress);
	// the buddy's face in the corner, rolling away
	c.save();
	c.translate(446, 40);
	c.fillStyle = B.skin;
	c.beginPath();
	c.arc(0, 0, 14, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = B.hat;
	c.beginPath();
	c.arc(0, -3, 15, Math.PI, 0);
	c.fill();
	c.fillStyle = '#111';
	c.fillRect(-7, 1, 4, 2);
	c.fillRect(3, 1, 4, 2);
	c.restore();
	title(c, 'WHO MEKKAR FASTEST?', '#5fd06a', `STEP ${Math.min(4, g.stage + 1)} / 4`);

	if (st === 'grind') {
		// the grinder: turns as you go
		c.save();
		c.translate(240, 145);
		c.rotate(g.grind * 12);
		c.fillStyle = '#9aa0a8';
		c.beginPath();
		c.arc(0, 0, 46, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#6a7078';
		for (let i = 0; i < 8; i++) {
			c.rotate(Math.PI / 4);
			c.fillRect(-4, -46, 8, 14);
		}
		c.restore();
		c.fillStyle = '#5fd06a';
		for (let i = 0; i < Math.floor(g.grind * 30); i++) c.fillRect(150 + ((i * 37) % 180), 205 + ((i * 13) % 12), 3, 3);
		big(c, 'GRIND IT: ◀ ▶ ◀ ▶', '#fff', 250, 13);
		meter(c, g.grind);
	} else if (st === 'fill') {
		// the paper with its spots; the cursor where you sprinkle
		const px = 110, py = 120, pw = 260, ph2 = 50;
		c.fillStyle = '#f6f2e6';
		c.fillRect(px, py, pw, ph2);
		const sw = pw / SPOTS;
		c.fillStyle = 'rgba(0,0,0,0.08)';
		for (let k = 1; k < SPOTS; k++) c.fillRect(px + k * sw - 0.5, py + 4, 1, ph2 - 8);
		g.spots.forEach((v, k) => {
			const fill = Math.min(1, v);
			c.fillStyle = v >= 1 ? '#4a8a3a' : '#7ab85a';
			c.fillRect(px + k * sw + 3, py + ph2 - fill * (ph2 - 8) - 4, sw - 6, fill * (ph2 - 8));
		});
		const cx = px + (g.cursor + 0.5) * sw;
		c.fillStyle = g.spillT > 0 ? '#ff3b3b' : '#ffd23a';
		c.beginPath();
		c.moveTo(cx - 8, py - 22);
		c.lineTo(cx + 8, py - 22);
		c.lineTo(cx, py - 8);
		c.fill();
		if (g.spillT > 0) big(c, 'SPILLED!', '#ff3b3b', 100, 16);
		big(c, 'FILL IT: ◀ ▶ MOVE · HOLD CLICK TO SPRINKLE', '#fff', 250, 11);
	} else if (st === 'roll') {
		// the rolled paper and the arrows to press
		c.save();
		c.translate(240, 150);
		c.rotate(-0.08);
		c.fillStyle = '#f6f2e6';
		c.beginPath();
		c.roundRect(-110 + g.arrowAt * 6, -10, 220 - g.arrowAt * 12, 22 - g.arrowAt * 1.5, 10);
		c.fill();
		c.restore();
		for (let k = 0; k < ROLL_KEYS; k++) {
			const x = 240 + (k - (ROLL_KEYS - 1) / 2) * 40, y = 100;
			c.fillStyle = k < g.arrowAt ? 'rgba(95,208,106,0.9)' : k === g.arrowAt ? (g.wrongT > 0 ? '#ff3b3b' : '#ffd23a') : 'rgba(0,0,0,0.45)';
			c.beginPath();
			c.roundRect(x - 15, y - 15, 30, 30, 6);
			c.fill();
			c.fillStyle = '#fff';
			c.font = `800 16px ${FONT}`;
			c.textAlign = 'center';
			c.fillText(ARROW_GLYPH[g.arrows[k]], x, y + 6);
		}
		big(c, 'ROLL IT: PRESS THE ARROWS', '#fff', 250, 13);
	} else {
		// seal: the finished one, the lick meter
		c.save();
		c.translate(240, 150);
		c.rotate(-0.1);
		c.fillStyle = '#f6f2e6';
		c.beginPath();
		c.moveTo(-90, -7);
		c.lineTo(80, -11);
		c.lineTo(80, 11);
		c.lineTo(-90, 7);
		c.closePath();
		c.fill();
		c.fillStyle = '#c9b48a';
		c.fillRect(-96, -6, 10, 12);
		c.restore();
		const x = 420, y0 = 80, hh = 130;
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillRect(x - 3, y0 - 3, 22, hh + 6);
		c.fillStyle = 'rgba(95,208,106,0.8)';
		c.fillRect(x, y0 + hh * (1 - SEAL_MID - SEAL_HALF), 16, hh * SEAL_HALF * 2);
		c.fillStyle = '#ff9ac8';
		const l = Math.min(1, g.seal);
		c.fillRect(x + 3, y0 + hh * (1 - l), 10, hh * l);
		big(c, 'SEAL IT: HOLD, LET GO IN THE GREEN', '#fff', 250, 12);
	}
	if (g.finished) big(c, g.won ? 'FASTEST HANDS IN TOWN!' : 'TOO SLOW!', g.won ? '#5fd06a' : '#ff3b3b', 60, 22);
	else if (g.buddyDone) big(c, `${B.name} WINS!`, '#ff3b3b', 60, 22);
}

function meter(c: Ctx, k: number) {
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(140, 222, 200, 7);
	c.fillStyle = '#5fd06a';
	c.fillRect(141, 223, 198 * k, 5);
}

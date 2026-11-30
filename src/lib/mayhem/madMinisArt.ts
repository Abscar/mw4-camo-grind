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
import { BUDDY_LOOK, buddyHead, type BuddyId } from './buddyArt.ts';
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

// ---------- who mekkar fastest (redrawn 2026-11-29: "allt som ser platt och sketet ritat i Paint ut") ----------
// A wooden coffee table under a warm lamp (an ashtray, a lighter, a papers pack, a can), a metal rolling tray in
// the middle. Grind: a knurled metal grinder with a gold leaf on the lid, the ground herb piling up around it.
// Fill: a rolling paper with a gum strip, mounds of herb per spot (orange when there's too much), flecks falling
// where you sprinkle. Roll: the paper curls into a tube as you hit the keys (3D keycaps). Seal: a finished cone
// with a crutch and a twisted tip, a wet sheen as you lick, the lick meter. The race panel up top has faces.
const BUDDY_OF: readonly BuddyId[] = ['haze', 'ember'];
const ARROW_GLYPH: Record<Arrow, string> = { left: '◀', right: '▶', up: '▲', down: '▼' };
const STAGE_LABEL = ['GRIND', 'FILL', 'ROLL', 'SEAL'];
/** what the drawing remembers between frames (falling flecks where you sprinkle) */
const rollMem = new WeakMap<RollRace, { spots: number[]; t: number; flecks: { x: number; y: number; vy: number; c: string }[] }>();

function keycap(c: Ctx, x: number, y: number, s: number, glyph: string, state: 'idle' | 'next' | 'done' | 'wrong', t: number) {
	const FACE: Record<typeof state, [string, string, string]> = {
		idle: ['#5a5662', '#34303c', '#1c1a22'],
		next: ['#fff0a0', '#f0b020', '#8a5a08'],
		done: ['#9dffa8', '#2fae4a', '#14561e'],
		wrong: ['#ff9a9a', '#d42020', '#6a0808']
	};
	const [a, b, side] = FACE[state];
	const press = state === 'done' ? 1.5 : 0;
	if (state === 'next') {
		c.fillStyle = rg(c, x, y, s * 1.2, [[0, `rgba(255,214,58,${0.35 + 0.2 * Math.sin(t * 10)})`], [1, 'rgba(255,214,58,0)']]);
		c.fillRect(x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4);
	}
	c.fillStyle = '#0a080c';
	c.beginPath();
	c.roundRect(x - s / 2 - 1.5, y - s / 2 - 1, s + 3, s + 4.5, 5);
	c.fill();
	c.fillStyle = side;
	c.beginPath();
	c.roundRect(x - s / 2, y - s / 2 + 2, s, s, 4);
	c.fill();
	c.fillStyle = lg(c, 0, y - s / 2, 0, y + s / 2, [[0, a], [1, b]]);
	c.beginPath();
	c.roundRect(x - s / 2, y - s / 2 + press, s, s - 3, 4);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.25)';
	c.beginPath();
	c.roundRect(x - s / 2 + 2.5, y - s / 2 + press + 2, s - 5, (s - 3) * 0.35, 3);
	c.fill();
	c.fillStyle = state === 'idle' ? '#e2deea' : '#1a0e04';
	c.font = `900 ${Math.round(s * 0.5)}px ${FONT}`;
	c.textAlign = 'center';
	c.fillText(state === 'done' ? '✓' : glyph, x, y + s * 0.16 + press);
}

function rollTable(c: Ctx, t: number) {
	for (let i = 0; i < 6; i++) {
		const y = i * 45;
		c.fillStyle = lg(c, 0, y, 0, y + 45, i % 2 ? [[0, '#5e3c22'], [1, '#482c16']] : [[0, '#684428'], [1, '#52341c']]);
		c.fillRect(0, y, BW, 45);
		c.strokeStyle = 'rgba(28,12,2,0.28)';
		c.lineWidth = 0.6;
		for (let k = 0; k < 5; k++) {
			const gy = y + 6 + k * 8;
			c.beginPath();
			c.moveTo(0, gy);
			for (let x = 0; x <= BW; x += 16) c.lineTo(x, gy + Math.sin(x * 0.028 + i * 2.1 + k * 1.3) * 2.2);
			c.stroke();
		}
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(0, y + 44, BW, 1.2);
	}
	// the lamp's warm pool + a vignette
	c.fillStyle = rg(c, 110, 30, 360, [[0, 'rgba(255,196,110,0.26)'], [1, 'rgba(255,196,110,0)']]);
	c.fillRect(0, 0, BW, BH);
	// an ashtray (glass, two butts)
	c.save();
	c.translate(40, 228);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(3, 4, 26, 22, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = rg(c, -6, -6, 30, [[0, 'rgba(200,230,240,0.55)'], [1, 'rgba(90,120,140,0.55)']]);
	c.beginPath();
	c.ellipse(0, 0, 25, 21, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5a5a5e';
	c.beginPath();
	c.ellipse(0, 1, 16, 13, 0, 0, Math.PI * 2);
	c.fill();
	for (const [bx, by, r] of [[-5, -2, 0.5], [4, 4, -0.7]]) {
		c.save();
		c.translate(bx, by);
		c.rotate(r);
		c.fillStyle = '#d9b880';
		c.fillRect(-2, -1.6, 4, 3.2);
		c.fillStyle = '#efe8d4';
		c.fillRect(2, -1.6, 7, 3.2);
		c.fillStyle = '#3a3a3a';
		c.fillRect(9, -1.6, 1.5, 3.2);
		c.restore();
	}
	c.strokeStyle = 'rgba(255,255,255,0.35)';
	c.lineWidth = 1;
	c.beginPath();
	c.ellipse(0, 0, 23, 19, 0, 3.6, 5.2);
	c.stroke();
	c.restore();
	// a lighter
	c.save();
	c.translate(48, 82);
	c.rotate(-0.5);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(-12, -3, 28, 12);
	c.fillStyle = lg(c, 0, -6, 0, 6, [[0, '#ff5a6a'], [1, '#a8101e']]);
	c.beginPath();
	c.roundRect(-14, -5, 24, 10, 3);
	c.fill();
	c.fillStyle = lg(c, 0, -5, 0, 5, [[0, '#e8eaf0'], [1, '#6a6e78']]);
	c.beginPath();
	c.roundRect(9, -5, 8, 10, 2);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.35)';
	c.fillRect(-12, -3.5, 20, 1.5);
	c.restore();
	// a papers pack
	c.save();
	c.translate(436, 226);
	c.rotate(0.22);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(-15, -8, 34, 21);
	c.fillStyle = lg(c, 0, -10, 0, 10, [[0, '#ff8a3a'], [1, '#c4501a']]);
	c.beginPath();
	c.roundRect(-17, -10, 34, 20, 2);
	c.fill();
	c.fillStyle = '#fff4e0';
	c.font = `900 7px ${FONT}`;
	c.textAlign = 'center';
	c.fillText('BURGI', 0, -1);
	c.font = `700 4px ${FONT}`;
	c.fillText('KING SIZE SLIM', 0, 5);
	c.fillStyle = '#f6f0dc';
	c.fillRect(-14, -12, 28, 2.4);
	c.restore();
	// a can, from above
	c.save();
	c.translate(456, 150);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.arc(3, 4, 15, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, -14, -14, 14, 14, [[0, '#f2f2f6'], [1, '#7a7e88']]);
	c.beginPath();
	c.arc(0, 0, 14, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, -10, -10, 10, 10, [[0, '#c8ccd4'], [1, '#8a8e98']]);
	c.beginPath();
	c.arc(0, 0, 11, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5a5e68';
	c.beginPath();
	c.roundRect(-3, -7, 6, 8, 2);
	c.fill();
	c.restore();
	c.fillStyle = rg(c, 240, 135, 300, [[0.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.62)']]);
	c.fillRect(0, 0, BW, BH);
}

function rollTray(c: Ctx) {
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.roundRect(96, 66, 300, 164, 16);
	c.fill();
	c.fillStyle = lg(c, 0, 58, 0, 222, CHROME);
	c.beginPath();
	c.roundRect(90, 58, 300, 164, 16);
	c.fill();
	c.fillStyle = lg(c, 0, 64, 0, 216, [[0, '#2a1a3e'], [1, '#170e24']]);
	c.beginPath();
	c.roundRect(96, 64, 288, 152, 12);
	c.fill();
	// a faint leaf print on the tray
	leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
	c.save();
	c.globalAlpha = 0.07;
	c.fillStyle = '#9dff8a';
	for (let i = 0; i < 6; i++)
		for (let j = 0; j < 3; j++) {
			c.save();
			c.translate(116 + i * 50 + (j % 2) * 25, 82 + j * 50);
			c.rotate((i + j) * 0.6);
			c.scale(0.7, 0.7);
			c.translate(-12, -14);
			for (const p of leafPaths) c.fill(p);
			c.restore();
		}
	c.restore();
	c.strokeStyle = 'rgba(0,0,0,0.5)';
	c.lineWidth = 1.5;
	c.beginPath();
	c.roundRect(96, 64, 288, 152, 12);
	c.stroke();
}

function herbFleck(c: Ctx, x: number, y: number, i: number) {
	const h = hash(i);
	c.fillStyle = h < 0.45 ? '#5aa83a' : h < 0.8 ? '#3e7e26' : h < 0.93 ? '#8acc5a' : '#d0802a';
	c.beginPath();
	c.ellipse(x, y, 1.3 + hash(i + 1) * 1.2, 0.9 + hash(i + 2) * 0.8, hash(i + 3) * 3, 0, Math.PI * 2);
	c.fill();
}

function grinder(c: Ctx, x: number, y: number, R: number, turn: number) {
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.ellipse(x + 5, y + 7, R + 2, R + 1, 0, 0, Math.PI * 2);
	c.fill();
	c.save();
	c.translate(x, y);
	c.rotate(turn);
	c.fillStyle = rg(c, -R * 0.35, -R * 0.35, R * 1.7, [[0, '#f2f4f8'], [0.55, '#8a8e98'], [1, '#2e3038']]);
	c.beginPath();
	c.arc(0, 0, R, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.4)';
	c.lineWidth = 1;
	c.beginPath();
	for (let i = 0; i < 64; i++) {
		const a = (i / 64) * Math.PI * 2;
		c.moveTo(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5));
		c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
	}
	c.stroke();
	c.fillStyle = rg(c, -R * 0.3, -R * 0.3, R * 1.3, [[0, '#6a6e78'], [1, '#1c1e24']]);
	c.beginPath();
	c.arc(0, 0, R - 8, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.18)';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(0, 0, R - 11, 0, Math.PI * 2);
	c.stroke();
	leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
	c.save();
	c.scale(R / 22, R / 22);
	c.translate(-12, -15);
	c.fillStyle = lg(c, 12, 2, 12, 22, [[0, '#fff0a0'], [1, '#c48a10']]);
	for (const p of leafPaths) c.fill(p);
	c.strokeStyle = '#6a4a08';
	c.lineWidth = 0.6;
	for (const p of leafPaths) c.stroke(p);
	c.restore();
	c.restore();
	c.strokeStyle = 'rgba(255,255,255,0.45)';
	c.lineWidth = 1.6;
	c.beginPath();
	c.arc(x, y, R - 1.5, -2.7, -1.2);
	c.stroke();
}

function banner(c: Ctx, text: string, y: number, col: [string, string], k: number) {
	c.save();
	c.translate(240, y);
	c.scale(k, k);
	c.rotate(-0.04);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.moveTo(-160, -12);
	c.lineTo(164, -14);
	c.lineTo(160, 18);
	c.lineTo(-164, 16);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 0, -16, 0, 16, [[0, col[0]], [1, col[1]]]);
	c.beginPath();
	c.moveTo(-164, -16);
	c.lineTo(160, -18);
	c.lineTo(164, 14);
	c.lineTo(-160, 12);
	c.closePath();
	c.fill();
	c.strokeStyle = '#1a0508';
	c.lineWidth = 2;
	c.stroke();
	outlined(c, text, 0, 6, 18, '#fff', '#1a0508', 4);
	c.restore();
}

function roll(c: Ctx, g: RollRace) {
	const t = g.t;
	const who = BUDDY_OF[g.buddy];
	const B = BUDDY_LOOK[who];
	rollTable(c, t);
	rollTray(c);
	const st = g.stageName;

	// --- the race panel: faces, bars with a tick per step
	c.fillStyle = 'rgba(10,6,14,0.8)';
	c.strokeStyle = 'rgba(255,255,255,0.14)';
	c.lineWidth = 1;
	c.beginPath();
	c.roundRect(106, 4, 244, 38, 10);
	c.fill();
	c.stroke();
	const lane = (y: number, name: string, col: string, p: number, face: () => void) => {
		face();
		c.fillStyle = col;
		c.font = `900 6.5px ${FONT}`;
		c.textAlign = 'left';
		c.fillText(name, 132, y + 2.5);
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.beginPath();
		c.roundRect(180, y - 3.5, 160, 7, 3.5);
		c.fill();
		if (p > 0) {
			c.fillStyle = lg(c, 180, 0, 340, 0, [[0, col], [1, '#ffffff']]);
			c.beginPath();
			c.roundRect(180, y - 3.5, Math.max(7, 160 * p), 7, 3.5);
			c.fill();
		}
		c.fillStyle = 'rgba(0,0,0,0.5)';
		for (let k = 1; k < 4; k++) c.fillRect(180 + 40 * k - 0.5, y - 3.5, 1, 7);
	};
	lane(15, 'YOU', '#ff4ab8', g.myProgress, () => symbol(c, 'skull', 120, 15, 0.42, t));
	lane(31, B.name, B.tag, g.buddyProgress, () => buddyHead(c, who, 120, 32, 6.4, g.buddyDone ? 'smug' : 'ok', t));
	// step chips
	STAGE_LABEL.forEach((label, i) => {
		const x = 240 + (i - 1.5) * 56, y = 48;
		const done = i < g.stage || g.finished, now = i === g.stage && !g.finished;
		c.fillStyle = done ? '#2fae4a' : now ? '#f0b020' : 'rgba(10,6,14,0.7)';
		c.strokeStyle = now ? '#fff0a0' : 'rgba(255,255,255,0.15)';
		c.beginPath();
		c.roundRect(x - 24, y - 6, 48, 12, 6);
		c.fill();
		c.stroke();
		c.fillStyle = done || now ? '#1a0e04' : '#bdb6c8';
		c.font = `900 6px ${FONT}`;
		c.textAlign = 'center';
		c.fillText(`${done ? '✓' : i + 1} ${label}`, x, y + 2.2);
	});
	outlined(c, 'WHO MEKKAR', 54, 18, 10, '#7dff8a', '#0a1a0a', 3);
	outlined(c, 'FASTEST?', 54, 31, 10, '#7dff8a', '#0a1a0a', 3);

	// --- the stage
	let hint = '';
	if (st === 'grind') {
		const R = 46;
		const n = Math.floor(g.grind * 120);
		for (let i = 0; i < n; i++) {
			const a = hash(i) * Math.PI * 2, d = R + 6 + hash(i + 300) * 26;
			herbFleck(c, 240 + Math.cos(a) * d * 1.2, 140 + Math.sin(a) * d * 0.9, i);
		}
		grinder(c, 240, 140, R, g.grind * 12);
		const want = g.lastKey === 'left' ? 'right' : g.lastKey === 'right' ? 'left' : null;
		keycap(c, 150, 140, 26, '◀', want === 'left' || want === null ? 'next' : 'idle', t);
		keycap(c, 330, 140, 26, '▶', want === 'right' || want === null ? 'next' : 'idle', t);
		// a turning arrow around the grinder
		c.strokeStyle = 'rgba(255,240,160,0.6)';
		c.lineWidth = 2;
		c.beginPath();
		c.arc(240, 140, R + 10, -2.4 + t * 2, -1.2 + t * 2);
		c.stroke();
		hint = 'GRIND IT · ◀ ▶ ◀ ▶ AS FAST AS YOU CAN';
	} else if (st === 'fill') {
		const px = 112, py = 104, pw = 256, ph = 60, sw = pw / SPOTS;
		const mem = rollMem.get(g) ?? { spots: [...g.spots], t, flecks: [] };
		rollMem.set(g, mem);
		const dt = Math.max(0, Math.min(0.1, t - mem.t));
		mem.t = t;
		g.spots.forEach((v, k) => {
			if (v > mem.spots[k] + 0.001 && mem.flecks.length < 80)
				for (let i = 0; i < 2; i++) mem.flecks.push({ x: px + (k + 0.5) * sw + (Math.random() - 0.5) * sw * 0.5, y: py - 30, vy: 60 + Math.random() * 60, c: Math.random() < 0.6 ? '#5aa83a' : '#3e7e26' });
			mem.spots[k] = v;
		});
		// the paper
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(px + 4, py + 5, pw, ph);
		c.fillStyle = lg(c, 0, py, 0, py + ph, [[0, '#fdfaf0'], [1, '#e8dfc4']]);
		c.fillRect(px, py, pw, ph);
		c.fillStyle = 'rgba(214,190,120,0.55)';
		c.fillRect(px, py, pw, 6);
		c.strokeStyle = 'rgba(140,120,70,0.25)';
		c.lineWidth = 0.5;
		c.beginPath();
		for (let i = 0; i < 10; i++) {
			const fy = py + 10 + hash(i + 70) * (ph - 14);
			c.moveTo(px + hash(i + 80) * pw * 0.7, fy);
			c.lineTo(px + hash(i + 80) * pw * 0.7 + 30 + hash(i + 90) * 40, fy + 0.5);
		}
		c.stroke();
		c.setLineDash([2, 3]);
		c.strokeStyle = 'rgba(120,100,60,0.3)';
		c.beginPath();
		for (let k = 1; k < SPOTS; k++) (c.moveTo(px + k * sw, py + 8), c.lineTo(px + k * sw, py + ph - 3));
		c.stroke();
		c.setLineDash([]);
		const cur = Math.round(g.cursor);
		c.fillStyle = 'rgba(255,214,58,0.14)';
		c.fillRect(px + cur * sw, py, sw, ph);
		g.spots.forEach((v, k) => {
			const cx = px + (k + 0.5) * sw, base = py + ph - 4;
			const h = Math.min(1.35, v) * 24;
			if (h < 0.5) return;
			const over = v > 1.04;
			c.fillStyle = lg(c, 0, base - h, 0, base, over ? [[0, '#ffb04a'], [1, '#a8501a']] : [[0, '#7cc84e'], [1, '#2e6a1a']]);
			c.beginPath();
			c.moveTo(cx - sw * 0.44, base);
			c.quadraticCurveTo(cx - sw * 0.2, base - h * 1.2, cx, base - h);
			c.quadraticCurveTo(cx + sw * 0.2, base - h * 1.2, cx + sw * 0.44, base);
			c.closePath();
			c.fill();
			for (let i = 0; i < Math.floor(h * 1.4); i++) herbFleck(c, cx + (hash(k * 97 + i) - 0.5) * sw * 0.7, base - hash(k * 97 + i + 5) * h * 0.9, k * 97 + i);
			if (v >= 1) {
				c.fillStyle = over ? '#ff6a2a' : '#2fae4a';
				c.beginPath();
				c.arc(cx, py - 6, 5, 0, Math.PI * 2);
				c.fill();
				c.fillStyle = '#fff';
				c.font = `900 7px ${FONT}`;
				c.textAlign = 'center';
				c.fillText(over ? '!' : '✓', cx, py - 3.5);
			}
		});
		// flecks falling where you sprinkle
		for (const f of mem.flecks) {
			f.y += f.vy * dt;
			c.fillStyle = f.c;
			c.fillRect(f.x, f.y, 1.6, 1.6);
		}
		mem.flecks = mem.flecks.filter((f) => f.y < py + ph - 8);
		// the pinch: a gold chevron over the spot you're on
		const cx = px + (g.cursor + 0.5) * sw;
		const bob = Math.sin(t * 8) * 2;
		c.fillStyle = g.spillT > 0 ? '#ff3b3b' : '#ffd23a';
		c.strokeStyle = '#2a1a04';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(cx - 9, py - 34 + bob);
		c.lineTo(cx + 9, py - 34 + bob);
		c.lineTo(cx, py - 20 + bob);
		c.closePath();
		c.fill();
		c.stroke();
		if (g.spillT > 0) {
			c.fillStyle = `rgba(255,40,40,${0.25 * (g.spillT / 0.6)})`;
			c.fillRect(px, py, pw, ph);
			outlined(c, 'SPILLED!', 240, 96, 16, '#ff5a5a', '#2a0404', 4);
		}
		hint = '◀ ▶ MOVE · HOLD CLICK TO SPRINKLE · DON’T OVERFILL';
	} else if (st === 'roll') {
		const q = g.arrowAt / ROLL_KEYS;
		const w = 256 - q * 40, h = 60 - q * 42;
		c.save();
		c.translate(240, 158);
		c.rotate(-0.05);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.roundRect(-w / 2 + 4, -h / 2 + 5, w, h, 2 + q * h * 0.5);
		c.fill();
		c.fillStyle = lg(c, 0, -h / 2, 0, h / 2, [[0, '#cbc2a4'], [0.35, '#fffdf4'], [0.62, '#f2ead2'], [1, '#aea488']]);
		c.beginPath();
		c.roundRect(-w / 2, -h / 2, w, h, 2 + q * h * 0.5);
		c.fill();
		c.strokeStyle = 'rgba(110,90,50,0.5)';
		c.lineWidth = 1;
		c.stroke();
		// herb still showing along the top edge
		const hh = (1 - q) * 14;
		if (hh > 0.5) {
			c.fillStyle = lg(c, 0, -h / 2, 0, -h / 2 + hh, [[0, '#7cc84e'], [1, '#2e6a1a']]);
			c.fillRect(-w / 2 + 6, -h / 2 + 2, w - 12, hh);
			for (let i = 0; i < 40 * (1 - q); i++) herbFleck(c, -w / 2 + 8 + hash(i + 400) * (w - 16), -h / 2 + 2 + hash(i + 500) * hh, i + 400);
		}
		// the wrap lines
		c.strokeStyle = `rgba(120,100,60,${0.15 + q * 0.3})`;
		c.beginPath();
		for (let i = 0; i < 7; i++) {
			const x = -w / 2 + 20 + i * (w - 40) / 6;
			c.moveTo(x - 6, h / 2 - 1);
			c.lineTo(x + 6, -h / 2 + 1);
		}
		c.stroke();
		c.restore();
		const shake = g.wrongT > 0 ? Math.sin(t * 70) * 3 : 0;
		for (let k = 0; k < ROLL_KEYS; k++) {
			const x = 240 + (k - (ROLL_KEYS - 1) / 2) * 38 + (k === g.arrowAt ? shake : 0);
			keycap(c, x, 96, 28, ARROW_GLYPH[g.arrows[k]], k < g.arrowAt ? 'done' : k === g.arrowAt ? (g.wrongT > 0 ? 'wrong' : 'next') : 'idle', t);
		}
		hint = 'ROLL IT · PRESS THE ARROWS IN ORDER';
	} else {
		const lick = Math.min(1, g.seal / SEAL_MID);
		c.save();
		c.translate(232, 150);
		c.rotate(-0.08);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.moveTo(-96, 0);
		c.lineTo(90, -8);
		c.lineTo(94, 22);
		c.lineTo(-94, 12);
		c.closePath();
		c.fill();
		// the crutch
		c.fillStyle = lg(c, 0, -7, 0, 7, [[0, '#ecd4a0'], [1, '#b8955a']]);
		c.beginPath();
		c.roundRect(-112, -6.5, 22, 13, 2);
		c.fill();
		c.strokeStyle = 'rgba(90,60,20,0.6)';
		c.lineWidth = 0.8;
		c.stroke();
		c.beginPath();
		for (let i = 0; i < 4; i++) (c.moveTo(-108 + i * 5, -6.5), c.lineTo(-104 + i * 5, 6.5));
		c.stroke();
		// the cone
		c.fillStyle = lg(c, 0, -14, 0, 14, [[0, '#d6ccae'], [0.35, '#fffdf4'], [0.65, '#f2ead2'], [1, '#b2a88a']]);
		c.beginPath();
		c.moveTo(-90, -6.5);
		c.lineTo(84, -14);
		c.quadraticCurveTo(92, -13, 94, -6);
		c.lineTo(104, -1);
		c.lineTo(94, 4);
		c.quadraticCurveTo(92, 13, 84, 14);
		c.lineTo(-90, 6.5);
		c.closePath();
		c.fill();
		c.strokeStyle = 'rgba(110,90,50,0.55)';
		c.lineWidth = 1;
		c.stroke();
		// the seam + the wet sheen as you lick
		c.strokeStyle = 'rgba(140,120,70,0.45)';
		c.beginPath();
		c.moveTo(-90, 3.5);
		c.lineTo(84, 8);
		c.stroke();
		if (lick > 0) {
			c.fillStyle = lg(c, 0, -2, 0, 9, [[0, 'rgba(210,235,255,0)'], [0.5, 'rgba(210,235,255,0.55)'], [1, 'rgba(210,235,255,0)']]);
			c.beginPath();
			c.moveTo(-90, 0);
			c.lineTo(-90 + 174 * lick, -1 - 4 * lick);
			c.lineTo(-90 + 174 * lick, 11 + 2 * lick);
			c.lineTo(-90, 7);
			c.closePath();
			c.fill();
		}
		c.restore();
		// the lick meter: a capsule with the green band and a marker
		const x = 418, y0 = 64, hh = 128;
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.beginPath();
		c.roundRect(x - 13, y0 - 6, 26, hh + 12, 13);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.07)';
		c.beginPath();
		c.roundRect(x - 8, y0, 16, hh, 8);
		c.fill();
		c.fillStyle = 'rgba(47,174,74,0.85)';
		c.fillRect(x - 8, y0 + hh * (1 - SEAL_MID - SEAL_HALF), 16, hh * SEAL_HALF * 2);
		const l = Math.min(1, g.seal);
		c.fillStyle = lg(c, 0, y0 + hh, 0, y0, [[0, '#ff4ab8'], [1, '#ffb0e0']]);
		c.beginPath();
		c.roundRect(x - 5, y0 + hh * (1 - l), 10, hh * l, 5);
		c.fill();
		c.fillStyle = '#fff';
		c.fillRect(x - 12, y0 + hh * (1 - l) - 1, 24, 2);
		outlined(c, "LICK", x, y0 + hh + 16, 8, '#ffb0e0', '#2a0418', 2.5);
		hint = 'SEAL IT · HOLD, LET GO IN THE GREEN';
	}
	// the hint pill
	if (!g.finished && !g.buddyDone) {
		c.font = `900 8px ${FONT}`;
		const tw = c.measureText(hint).width + 20;
		c.fillStyle = 'rgba(10,6,14,0.82)';
		c.strokeStyle = 'rgba(255,214,58,0.45)';
		c.lineWidth = 1;
		c.beginPath();
		c.roundRect(240 - tw / 2, 236, tw, 18, 9);
		c.fill();
		c.stroke();
		c.fillStyle = '#fff4d0';
		c.textAlign = 'center';
		c.fillText(hint, 240, 248);
	}
	const k = Math.min(1, g.hold * 5);
	if (g.finished) banner(c, g.won ? 'FASTEST HANDS IN TOWN!' : 'TOO SLOW!', 140, g.won ? ['#7dff8a', '#1f8a3a'] : ['#ff7a7a', '#a81a1a'], k);
	else if (g.buddyDone) {
		banner(c, `${B.name} WINS!`, 140, ['#ff7a7a', '#a81a1a'], k);
		buddyHead(c, who, 240, 92, 22 * k, 'smug', t);
	}
}

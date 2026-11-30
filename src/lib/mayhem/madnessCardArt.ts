/**
 * The MADNESS BAR FULL title card (2026-11-29), screen units (vw × vh), t = seconds into it, about 2 s. A flash, black
 * bars slam in, a tilted band with the two lines, and something tears across the whole screen. Since the second
 * round (the user: "lite olika animationer, lite olika texter … bilen kan vi behålla till driftingen och highway
 * run") the look follows the special that comes next (madnessCard.ts): the car only before the driving ones; a
 * spinning six-shooter in the dust before the duels; a bouncing burger and a burger rain before the food ones; a giant
 * holk in green smoke before the haze ones; hazard stripes, a countdown and a blast before the breach; three of the
 * squad on parachutes; slot reels landing 7 7 7; a gunship with a searchlight; green code rain and glitchy letters
 * before the hack. All drawings our own.
 */
import { drawArrivingCar, drawBigBurger } from './carRunArt.ts';
import { drawSedanSide, SEDAN_HALF } from './sedanArt.ts';
import { cardWords, type CardStyle } from './madnessCard.ts';
import { drawRevolver } from './showdownArt.ts';

type Ctx = CanvasRenderingContext2D;

type Pal = { tint: string; band: string; stripe: string; edge: string; head: string; ink: string; outline: string; flash: string };
const PAL: Record<CardStyle, Pal> = {
	road: { tint: 'rgba(20,0,24,0.6)', band: '#e0218a', stripe: 'rgba(255,210,58,0.35)', edge: '#ffd23a', head: '#ffffff', ink: '#ffd23a', outline: '#1a0010', flash: '#ffffff' },
	west: { tint: 'rgba(70,36,6,0.62)', band: '#a8541c', stripe: 'rgba(255,220,150,0.22)', edge: '#f0c070', head: '#fff3dc', ink: '#ffe2a0', outline: '#2a1004', flash: '#ffe9c0' },
	food: { tint: 'rgba(44,16,0,0.55)', band: '#ff8a1a', stripe: 'rgba(255,240,120,0.4)', edge: '#d8202a', head: '#ffffff', ink: '#fff3c8', outline: '#3a1000', flash: '#fff3c8' },
	haze: { tint: 'rgba(10,40,10,0.6)', band: '#3a9a40', stripe: 'rgba(200,255,150,0.28)', edge: '#c8ff6a', head: '#ffffff', ink: '#d8ffa0', outline: '#062006', flash: '#d8ffd0' },
	breach: { tint: 'rgba(30,20,0,0.6)', band: '#1a1a1a', stripe: 'rgba(255,200,0,0.95)', edge: '#ffc800', head: '#ffffff', ink: '#ffc800', outline: '#000000', flash: '#ffd890' },
	squad: { tint: 'rgba(10,22,10,0.6)', band: '#4a5a2a', stripe: 'rgba(20,30,10,0.35)', edge: '#d8c890', head: '#ffffff', ink: '#f0e6b0', outline: '#141a08', flash: '#ffffff' },
	casino: { tint: 'rgba(30,0,40,0.62)', band: '#6a1ab0', stripe: 'rgba(255,215,60,0.3)', edge: '#ffd23a', head: '#ffffff', ink: '#ffd23a', outline: '#1a0028', flash: '#fff0b0' },
	air: { tint: 'rgba(0,10,30,0.62)', band: '#1a3a6a', stripe: 'rgba(140,200,255,0.22)', edge: '#8ad0ff', head: '#ffffff', ink: '#bfe6ff', outline: '#020a1a', flash: '#dff2ff' },
	hack: { tint: 'rgba(0,12,4,0.78)', band: '#04140a', stripe: 'rgba(40,255,120,0.16)', edge: '#28ff78', head: '#d8ffe6', ink: '#28ff78', outline: '#000000', flash: '#28ff78' }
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
	const fadeOut = Math.max(0, Math.min(1, (total - t) / 0.25));
	const shaking = shake && t < 1.6;
	const sx = shaking ? (Math.random() - 0.5) * 4 : 0;
	const sy = shaking ? (Math.random() - 0.5) * 4 : 0;
	c.save();
	c.globalAlpha = fadeOut;
	c.fillStyle = P.tint;
	c.fillRect(0, 0, vw, vh);
	behind(c, style, t, vw, vh);
	// black bars slam in from top and bottom
	const bar = Math.min(1, t / 0.18) * vh * 0.17;
	c.fillStyle = '#000';
	c.fillRect(0, 0, vw, bar);
	c.fillRect(0, vh - bar, vw, bar);
	// the tilted band with moving stripes (the breach: black and yellow hazard tape)
	c.save();
	c.translate(vw / 2 + sx, vh / 2 + sy);
	c.rotate(style === 'west' ? 0.05 : style === 'hack' ? 0 : -0.08);
	const bw = Math.min(1, t / 0.22);
	const bh = 120;
	c.save();
	c.beginPath();
	c.rect(-vw * 0.7 * bw, -bh / 2, vw * 1.4 * bw, bh);
	c.clip();
	c.fillStyle = P.band;
	c.fillRect(-vw, -bh / 2, vw * 2, bh);
	c.fillStyle = P.stripe;
	if (style === 'breach') {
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
		const off = (t * 220) % 40;
		for (let x = -vw - 40; x < vw + 40; x += 40) {
			c.beginPath();
			c.moveTo(x + off, -bh / 2);
			c.lineTo(x + off + 20, -bh / 2);
			c.lineTo(x + off - 10, bh / 2);
			c.lineTo(x + off - 30, bh / 2);
			c.fill();
		}
	}
	c.fillStyle = P.edge;
	c.fillRect(-vw, -bh / 2, vw * 2, style === 'breach' ? 2 : 5);
	c.fillRect(-vw, bh / 2 - (style === 'breach' ? 2 : 5), vw * 2, style === 'breach' ? 2 : 5);
	c.restore();
	// the words: slam in big, settle (the hack: typed out and glitching instead)
	const slam = (txt: string, y: number, size: number, from: number, fill: string) => {
		if (t < from) return;
		const k = Math.min(1, (t - from) / 0.14);
		const sc = 2.6 - 1.6 * k;
		c.save();
		c.translate(0, y);
		c.scale(sc, sc);
		c.globalAlpha = fadeOut * k;
		c.font = `900 ${size}px Bahnschrift, Arial Black, sans-serif`;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.lineWidth = 6;
		c.lineJoin = 'round';
		c.strokeStyle = P.outline;
		c.strokeText(txt, 0, 0);
		c.fillStyle = fill;
		c.fillText(txt, 0, 0);
		c.restore();
	};
	if (style === 'hack') {
		glitch(c, head, -22, 32, 0.12, t, P.head, fadeOut);
		glitch(c, line, 26, 28, 0.7, t, P.ink, fadeOut);
	} else {
		slam(head, -22, 36, 0.12, P.head);
		const wob = t > 0.75 ? Math.sin(t * 40) * 1.5 : 0;
		c.rotate(wob * 0.01);
		slam(line, 26, 30, 0.7, P.ink);
	}
	c.restore();
	// the thing that tears across the screen
	const ct = (t - 0.95) / 0.85;
	across(c, style, t, ct, vw, vh, bar, kind);
	// the first flash
	if (t < 0.16) {
		c.globalAlpha = (1 - t / 0.16) * 0.85 * fadeOut;
		c.fillStyle = P.flash;
		c.fillRect(0, 0, vw, vh);
	}
	c.restore();
}

/** what happens behind the band */
function behind(c: Ctx, style: CardStyle, t: number, vw: number, vh: number) {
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
		// a low sun and drifting dust
		const sun = c.createRadialGradient(vw * 0.78, vh * 0.3, 4, vw * 0.78, vh * 0.3, 70);
		sun.addColorStop(0, 'rgba(255,230,160,0.7)');
		sun.addColorStop(1, 'rgba(255,170,60,0)');
		c.fillStyle = sun;
		c.fillRect(0, 0, vw, vh);
		c.fillStyle = 'rgba(230,180,110,0.35)';
		for (let i = 0; i < 18; i++) {
			const x = (hash(i) * vw + t * (60 + hash(i + 7) * 80)) % vw;
			c.beginPath();
			c.arc(x, vh * (0.2 + hash(i + 3) * 0.7), 1 + hash(i + 9) * 2.5, 0, Math.PI * 2);
			c.fill();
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
		// marquee bulbs round the edge, chasing
		const step = 18;
		for (let x = 6, i = 0; x < vw; x += step, i++) {
			for (const y of [vh * 0.2, vh * 0.8]) {
				c.fillStyle = (i + Math.floor(t * 10)) % 3 === 0 ? '#fff6c0' : 'rgba(255,200,60,0.35)';
				c.beginPath();
				c.arc(x, y, 3, 0, Math.PI * 2);
				c.fill();
			}
		}
	} else if (style === 'haze') {
		// green clouds rolling in from both sides
		for (let i = 0; i < 14; i++) {
			const side = i % 2 ? 1 : -1;
			const k = Math.min(1, t / 1.2);
			const x = vw / 2 + side * (vw * 0.75 - k * vw * (0.25 + hash(i) * 0.3));
			c.fillStyle = `rgba(150,220,130,${0.18 + hash(i + 4) * 0.12})`;
			c.beginPath();
			c.arc(x + Math.sin(t * 2 + i) * 10, vh * hash(i + 11), 30 + hash(i + 2) * 40, 0, Math.PI * 2);
			c.fill();
		}
	} else if (style === 'air') {
		// a sweeping searchlight from below
		const a = Math.sin(t * 2.2) * 0.6 - Math.PI / 2;
		c.save();
		c.translate(vw * 0.5, vh + 10);
		c.rotate(a + Math.PI / 2);
		const g = c.createLinearGradient(0, 0, 0, -vh * 1.2);
		g.addColorStop(0, 'rgba(200,230,255,0.35)');
		g.addColorStop(1, 'rgba(200,230,255,0)');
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
	c.font = `900 ${size}px Consolas, Bahnschrift, monospace`;
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.globalAlpha = fade * 0.8;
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
function across(c: Ctx, style: CardStyle, t: number, ct: number, vw: number, vh: number, bar: number, kind: string | null) {
	if (style === 'road') {
		if (ct <= 0 || ct >= 1.2) return;
		// the car run: the boxy sedan you'll ride in (sedanArt.ts); the drift run: the drift coupé
		const sedan = kind === 'car';
		const sc = sedan ? 1.55 : 3.4;
		const half = sedan ? SEDAN_HALF * sc : 200;
		const x = -half + (vw + half * 2) * ct;
		const y = vh - bar + 4;
		const back = sedan ? half - 170 : 0;
		speedLines(c, x - back, y);
		if (sedan) drawSedanSide(c, x, y, t, true, sc);
		else {
			c.save();
			c.translate(x, y);
			c.scale(sc, sc);
			drawArrivingCar(c, 0, 0, t, true);
			c.restore();
		}
		flames(c, x - back, y);
	} else if (style === 'west') {
		if (ct <= 0 || ct >= 1.2) return;
		// the six-shooter spins across, a tumbleweed bounces along the bottom
		const x = -200 + (vw + 400) * ct;
		c.save();
		c.translate(x, vh - bar - 8);
		c.scale(1.7, 1.7);
		drawRevolver(c, t * 9);
		c.restore();
		const tx = vw + 60 - (vw + 160) * Math.min(1.2, (t - 0.5) / 1.3);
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
		// a trail of smoke puffs behind it
		for (let i = 0; i < 10; i++) {
			c.fillStyle = `rgba(210,240,200,${0.4 - i * 0.035})`;
			c.beginPath();
			c.arc(x - 30 - i * 22, y - 6 - Math.sin(t * 5 + i) * 6 - i * 2, 8 + i * 2.5, 0, Math.PI * 2);
			c.fill();
		}
		bigHolk(c, x, y, t);
	} else if (style === 'breach') {
		// a countdown slams in at the side, then the blast
		const n = 3 - Math.floor((t - 0.6) / 0.33);
		if (t > 0.6 && n >= 1) {
			const k = ((t - 0.6) % 0.33) / 0.33;
			c.save();
			c.translate(vw * 0.9, vh * 0.24);
			c.scale(1.6 - k * 0.6, 1.6 - k * 0.6);
			c.globalAlpha *= 1 - k * 0.5;
			c.font = '900 40px Bahnschrift, Arial Black, sans-serif';
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.lineWidth = 6;
			c.strokeStyle = '#000';
			c.strokeText(String(n), 0, 0);
			c.fillStyle = '#ffc800';
			c.fillText(String(n), 0, 0);
			c.restore();
		}
		const b = (t - 1.6) / 0.4;
		if (b > 0 && b < 1.2) {
			const r = 30 + b * vw * 0.6;
			const g = c.createRadialGradient(vw / 2, vh / 2, 0, vw / 2, vh / 2, r);
			g.addColorStop(0, `rgba(255,250,220,${0.9 - b * 0.6})`);
			g.addColorStop(0.4, `rgba(255,170,40,${0.7 - b * 0.5})`);
			g.addColorStop(1, 'rgba(120,40,0,0)');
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
		for (let i = 0; i < 3; i++) {
			const x = vw / 2 + (i - 1) * (w + 8);
			const y = vh * 0.2;
			const stop = 1.0 + i * 0.22;
			c.fillStyle = '#fff6e0';
			c.fillRect(x - w / 2, y - 26, w, 52);
			c.strokeStyle = '#ffd23a';
			c.lineWidth = 3;
			c.strokeRect(x - w / 2, y - 26, w, 52);
			c.save();
			c.beginPath();
			c.rect(x - w / 2, y - 26, w, 52);
			c.clip();
			c.font = '900 34px Bahnschrift, Arial Black, sans-serif';
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			if (t < stop) {
				const syms = ['7', '$', '♥', '★', 'B'];
				const off = (t * 900 + i * 40) % 52;
				for (let k = -1; k < 2; k++) {
					c.fillStyle = k === 0 ? '#c01830' : '#6a1ab0';
					c.fillText(syms[(Math.floor(t * 17) + k + i + 5) % syms.length], x, y + k * 52 + off - 26);
				}
			} else {
				const bounce = Math.max(0, 1 - (t - stop) / 0.15) * 8;
				c.fillStyle = '#c01830';
				c.fillText('7', x, y + bounce);
			}
			c.restore();
		}
		if (t > 1.5) {
			for (let i = 0; i < 16; i++) {
				const k = t - 1.5;
				const a = hash(i) * Math.PI * 2;
				const x = vw / 2 + Math.cos(a) * k * (180 + hash(i + 3) * 200);
				const y = vh * 0.2 + Math.sin(a) * k * 120 + k * k * 300;
				c.fillStyle = '#ffd23a';
				c.beginPath();
				c.ellipse(x, y, 5 * Math.abs(Math.cos(t * 10 + i)) + 1, 5, 0, 0, Math.PI * 2);
				c.fill();
			}
		}
	} else if (style === 'air') {
		if (ct <= -0.2 || ct >= 1.3) return;
		const x = vw + 200 - (vw + 400) * ct;
		gunship(c, x, vh * 0.2 + Math.sin(t * 3) * 6, t);
	} else if (style === 'hack') {
		// a progress bar fills under the band
		const k = Math.max(0, Math.min(1, (t - 0.5) / 1.2));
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
}

function speedLines(c: Ctx, x: number, y: number) {
	c.strokeStyle = 'rgba(255,255,255,0.55)';
	c.lineWidth = 2;
	for (let i = 0; i < 9; i++) {
		const ly = y - 20 - i * 12;
		const len = 60 + ((i * 37) % 80);
		c.beginPath();
		c.moveTo(x - 170 - len - i * 14, ly);
		c.lineTo(x - 150 - i * 14, ly);
		c.stroke();
	}
}

function flames(c: Ctx, x: number, y: number) {
	for (let i = 0; i < 6; i++) {
		c.fillStyle = i % 2 ? 'rgba(255,140,40,0.7)' : 'rgba(255,230,120,0.7)';
		c.beginPath();
		c.arc(x - 165 - Math.random() * 40, y - 25 - Math.random() * 20, 6 + Math.random() * 8, 0, Math.PI * 2);
		c.fill();
	}
}

function tumbleweed(c: Ctx, x: number, y: number, spin: number) {
	c.save();
	c.translate(x, y);
	c.rotate(spin);
	c.strokeStyle = '#8a6a3a';
	c.lineWidth = 1.6;
	for (let i = 0; i < 9; i++) {
		c.beginPath();
		c.ellipse(0, 0, 18, 8 + (i % 3) * 3, (i * Math.PI) / 9, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
}

/** a giant holk, lying flat, burning end to the right (about 220 wide) */
function bigHolk(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.translate(x, y);
	c.rotate(-0.08);
	const L = 200;
	c.fillStyle = '#f2ead6';
	c.strokeStyle = '#b8ae96';
	c.lineWidth = 2;
	c.beginPath();
	c.moveTo(-L / 2, -9);
	c.lineTo(L / 2, -22);
	c.lineTo(L / 2, 22);
	c.lineTo(-L / 2, 9);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#d8c8a0';
	c.fillRect(-L / 2, -9, 26, 18);
	c.fillStyle = '#4a9a3a';
	for (const lx of [10, 50]) {
		c.beginPath();
		c.ellipse(lx, 0, 12, 5, 0.6, 0, Math.PI * 2);
		c.ellipse(lx, 0, 12, 5, -0.6, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = '#5a5048';
	c.fillRect(L / 2, -22, 8, 44);
	c.save();
	c.globalCompositeOperation = 'lighter';
	const glow = c.createRadialGradient(L / 2 + 8, 0, 0, L / 2 + 8, 0, 40);
	glow.addColorStop(0, `rgba(255,160,60,${0.85 + Math.sin(t * 12) * 0.15})`);
	glow.addColorStop(1, 'rgba(255,90,20,0)');
	c.fillStyle = glow;
	c.fillRect(L / 2 - 32, -40, 80, 80);
	c.restore();
	c.restore();
}

const CHUTES = ['#d8202a', '#ffd23a', '#2a8ad8'];
function parachute(c: Ctx, x: number, y: number, sway: number, i: number) {
	c.save();
	c.translate(x, y);
	c.rotate(sway);
	// canopy with panels
	c.fillStyle = CHUTES[i % CHUTES.length];
	c.beginPath();
	c.arc(0, -40, 34, Math.PI, 0);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.45)';
	for (const a of [-0.6, 0.6]) {
		c.beginPath();
		c.moveTo(0, -40);
		c.arc(0, -40, 34, -Math.PI / 2 + a - 0.25, -Math.PI / 2 + a + 0.25);
		c.closePath();
		c.fill();
	}
	c.strokeStyle = 'rgba(30,30,30,0.7)';
	c.lineWidth = 1;
	for (const sx of [-32, -12, 12, 32]) {
		c.beginPath();
		c.moveTo(sx, -40);
		c.lineTo(0, 0);
		c.stroke();
	}
	// the operator: helmet, olive body, legs dangling
	c.fillStyle = '#3a4a24';
	c.fillRect(-6, 2, 12, 16);
	c.fillStyle = '#2a2a2a';
	c.fillRect(-6, 18, 4, 10);
	c.fillRect(2, 18, 4, 10);
	c.fillStyle = '#e8b890';
	c.beginPath();
	c.arc(0, -3, 5, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#4a5a2a';
	c.beginPath();
	c.arc(0, -5, 6, Math.PI, 0);
	c.fill();
	c.fillStyle = '#ff2a2a';
	c.fillRect(1, -4, 2, 1.5);
	c.restore();
}

/** a dark gunship side view facing left, spinning rotor, a door gunner's muzzle flashing */
function gunship(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.translate(x, y);
	c.scale(2.4, 2.4);
	c.fillStyle = '#1e2a34';
	// tail boom and fin
	c.fillRect(10, -4, 44, 5);
	c.beginPath();
	c.moveTo(50, -4);
	c.lineTo(58, -16);
	c.lineTo(60, -16);
	c.lineTo(56, 1);
	c.fill();
	// body
	c.beginPath();
	c.moveTo(-28, 2);
	c.quadraticCurveTo(-30, -12, -14, -14);
	c.lineTo(14, -14);
	c.quadraticCurveTo(20, -6, 14, 6);
	c.lineTo(-20, 8);
	c.closePath();
	c.fill();
	// canopy glass
	c.fillStyle = '#5ab8f0';
	c.beginPath();
	c.moveTo(-26, 0);
	c.quadraticCurveTo(-26, -10, -14, -11);
	c.lineTo(-12, 0);
	c.closePath();
	c.fill();
	// skids
	c.strokeStyle = '#11181e';
	c.lineWidth = 1.5;
	c.beginPath();
	c.moveTo(-22, 13);
	c.lineTo(12, 13);
	c.moveTo(-14, 8);
	c.lineTo(-14, 13);
	c.moveTo(6, 7);
	c.lineTo(6, 13);
	c.stroke();
	// rotor: a blurred spinning disc
	c.fillStyle = '#11181e';
	c.fillRect(-2, -18, 4, 4);
	const w = 40 * Math.abs(Math.cos(t * 30));
	c.fillStyle = 'rgba(20,30,40,0.55)';
	c.fillRect(-w, -19, w * 2, 2);
	c.fillStyle = 'rgba(160,190,210,0.18)';
	c.beginPath();
	c.ellipse(0, -18, 40, 2.5, 0, 0, Math.PI * 2);
	c.fill();
	// tail rotor
	c.beginPath();
	c.arc(58, -12, 5 * Math.abs(Math.sin(t * 34)) + 1, 0, Math.PI * 2);
	c.fill();
	// door gun flash
	if (Math.floor(t * 18) % 2 === 0) {
		c.fillStyle = '#ffd23a';
		c.beginPath();
		c.moveTo(-6, 6);
		c.lineTo(-14, 14);
		c.lineTo(-4, 10);
		c.fill();
	}
	c.restore();
}

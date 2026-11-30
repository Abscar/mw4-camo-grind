/**
 * Abscars Madness: the smoke-off's picture (smokeOff.ts), our own drawing. Redrawn 2026-11-29 (the user: "allt som ser
 * platt och sketet ritat i Paint ut kan du göra någonting åt"): a cosy living room at night (striped wallpaper, a
 * window with the city and the moon, string lights, a framed gold leaf, a lava lamp on a side table, a plant, a wood
 * floor and a round rug), a big tufted velvet couch, Big Haze and Lil Ember (buddyArt.ts) either side of Abscar (the
 * chrome skeleton with red eyes), a coffee table with snacks in front; the joint going round, soft volumetric clouds
 * that grow with the score, score cards with faces and a crown for the leader, your lung meter with its green band,
 * banners for the start and the end. The TV's blue flicker lights the room from the front. Drawn on a 480 × 270
 * picture stretched to the canvas, like the breach.
 */
import { LEAF_PATHS } from '../leaf.ts';
import { BH, BW } from './breach.ts';
import { BUDDY_LOOK, buddyHead, buddySitting } from './buddyArt.ts';
import { SMOKE_ROUNDS, ZONE_HALF, ZONE_MID, type SmokeOff, type Who } from './smokeOff.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, Arial Black, sans-serif';
/** where each one sits (x of their middle) */
const SEAT: Record<Who, number> = { haze: 150, you: 240, ember: 330 };
const NAME: Record<Who, string> = { haze: 'BIG HAZE', you: 'YOU', ember: 'LIL EMBER' };
const TAG: Record<Who, string> = { haze: BUDDY_LOOK.haze.tag, you: '#ff4ab8', ember: BUDDY_LOOK.ember.tag };
const SEAT_Y = 186;
let leafPaths: Path2D[] | null = null;

const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};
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
function outlined(c: Ctx, s: string, x: number, y: number, size: number, fill: string | CanvasGradient, stroke = '#12060e', lw = 3) {
	c.font = `900 ${size}px ${FONT}`;
	c.textAlign = 'center';
	c.lineJoin = 'round';
	c.lineWidth = lw;
	c.strokeStyle = stroke;
	c.strokeText(s, x, y);
	c.fillStyle = fill;
	c.fillText(s, x, y);
}

function room(c: Ctx, t: number) {
	// wallpaper: deep plum with soft stripes, a wainscot below
	c.fillStyle = lg(c, 0, 0, 0, 200, [[0, '#2e1c3c'], [1, '#1c1026']]);
	c.fillRect(0, 0, BW, 200);
	c.fillStyle = 'rgba(255,255,255,0.025)';
	for (let x = 0; x < BW; x += 16) c.fillRect(x, 0, 7, 200);
	// the window behind the couch: night city + moon
	c.fillStyle = lg(c, 0, 34, 0, 118, [[0, '#0a1030'], [1, '#2a1a4a']]);
	c.fillRect(196, 34, 88, 84);
	c.fillStyle = 'rgba(255,240,210,0.9)';
	c.beginPath();
	c.arc(262, 52, 7, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = rg(c, 262, 52, 22, [[0, 'rgba(255,240,210,0.25)'], [1, 'rgba(255,240,210,0)']]);
	c.fillRect(240, 30, 44, 44);
	for (let i = 0; i < 9; i++) {
		const bx = 196 + i * 10, bh = 14 + hash(i + 3) * 30;
		c.fillStyle = '#120a22';
		c.fillRect(bx, 118 - bh, 9, bh);
		c.fillStyle = 'rgba(255,207,106,0.6)';
		for (let w = 0; w < 4; w++) if (hash(i * 7 + w) > 0.5) c.fillRect(bx + 2 + (w % 2) * 4, 118 - bh + 4 + Math.floor(w / 2) * 6, 2, 2);
	}
	c.strokeStyle = '#5a3a28';
	c.lineWidth = 4;
	c.strokeRect(196, 34, 88, 84);
	c.lineWidth = 2;
	c.beginPath();
	c.moveTo(240, 34);
	c.lineTo(240, 118);
	c.moveTo(196, 76);
	c.lineTo(284, 76);
	c.stroke();
	// curtains
	for (const [x, dir] of [[188, 1], [292, -1]] as const) {
		c.fillStyle = lg(c, x - 12, 0, x + 12, 0, [[0, '#6a1a3a'], [0.5, '#a82a5a'], [1, '#6a1a3a']]);
		c.beginPath();
		c.moveTo(x - 10, 28);
		c.lineTo(x + 10, 28);
		c.quadraticCurveTo(x + 4 * dir, 80, x + 12 * dir, 128);
		c.lineTo(x - 8 * dir, 128);
		c.quadraticCurveTo(x - 4 * dir, 80, x - 10, 28);
		c.fill();
	}
	c.fillStyle = '#3a2418';
	c.fillRect(170, 26, 140, 4);
	// the framed gold leaf
	c.fillStyle = lg(c, 34, 46, 98, 118, [[0, '#ffe27a'], [1, '#a8741a']]);
	c.fillRect(34, 46, 64, 74);
	c.fillStyle = '#16301e';
	c.fillRect(39, 51, 54, 64);
	leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
	c.save();
	c.translate(66, 84);
	c.scale(1.9, 1.9);
	c.translate(-12, -15);
	c.fillStyle = lg(c, 12, 2, 12, 22, [[0, '#9dff8a'], [1, '#2a9a3a']]);
	for (const p of leafPaths) c.fill(p);
	c.restore();
	// string lights along the top
	c.strokeStyle = '#1a1018';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(0, 10);
	for (let x = 0; x <= BW; x += 40) c.quadraticCurveTo(x + 20, 20, x + 40, 10);
	c.stroke();
	const BULB = ['255,90,170', '255,214,58', '90,200,255', '125,255,138'];
	for (let i = 0; i < 24; i++) {
		const x = 10 + i * 20, y = 10 + Math.sin(((x % 40) / 40) * Math.PI) * 7.5;
		const on = 0.55 + 0.45 * Math.sin(t * 2.5 + i * 1.7);
		const col = BULB[i % 4];
		c.fillStyle = rg(c, x, y + 3, 9, [[0, `rgba(${col},${0.35 * on})`], [1, `rgba(${col},0)`]]);
		c.fillRect(x - 9, y - 6, 18, 18);
		c.fillStyle = `rgba(${col},${0.6 + 0.4 * on})`;
		c.beginPath();
		c.ellipse(x, y + 3, 1.8, 2.6, 0, 0, Math.PI * 2);
		c.fill();
	}
	// wainscot + floor + rug
	c.fillStyle = lg(c, 0, 150, 0, 200, [[0, '#3a2232'], [1, '#26141e']]);
	c.fillRect(0, 150, BW, 50);
	c.fillStyle = 'rgba(255,255,255,0.06)';
	c.fillRect(0, 150, BW, 2);
	c.fillStyle = lg(c, 0, 200, 0, BH, [[0, '#4a3022'], [1, '#2a1a12']]);
	c.fillRect(0, 200, BW, BH - 200);
	c.strokeStyle = 'rgba(0,0,0,0.3)';
	c.lineWidth = 0.8;
	c.beginPath();
	for (let y = 210; y < BH; y += 12) (c.moveTo(0, y), c.lineTo(BW, y));
	c.stroke();
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(240, 246, 182, 26, 0, 0, Math.PI * 2);
	c.fill();
	for (const [rx, ry, col] of [[176, 23, '#6a2a3a'], [164, 20, '#8a3a4a'], [140, 16, '#6a2a3a'], [110, 12, '#a85a3a']] as const) {
		c.fillStyle = col;
		c.beginPath();
		c.ellipse(240, 242, rx, ry, 0, 0, Math.PI * 2);
		c.fill();
	}
	// side table + lava lamp (right), a plant (left)
	c.fillStyle = lg(c, 0, 150, 0, 196, [[0, '#5a3a28'], [1, '#2a1a10']]);
	c.fillRect(420, 150, 44, 6);
	c.fillRect(424, 156, 4, 44);
	c.fillRect(456, 156, 4, 44);
	c.fillStyle = '#2a2a30';
	c.beginPath();
	c.moveTo(434, 150);
	c.lineTo(450, 150);
	c.lineTo(447, 142);
	c.lineTo(437, 142);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,90,170,0.3)';
	c.beginPath();
	c.moveTo(437, 142);
	c.quadraticCurveTo(433, 120, 439, 100);
	c.lineTo(445, 100);
	c.quadraticCurveTo(451, 120, 447, 142);
	c.closePath();
	c.fill();
	for (let i = 0; i < 3; i++) {
		const y = 136 - ((t * 7 + i * 13) % 34);
		c.fillStyle = '#ff5aa8';
		c.beginPath();
		c.ellipse(442 + Math.sin(t + i) * 1.5, y, 3.6 - i * 0.5, 4.6 - i * 0.6, 0, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = '#2a2a30';
	c.fillRect(438, 96, 8, 5);
	c.fillStyle = rg(c, 442, 120, 110, [[0, 'rgba(255,90,170,0.24)'], [1, 'rgba(255,90,170,0)']]);
	c.fillRect(330, 10, 150, 220);
	c.fillStyle = lg(c, 22, 172, 50, 200, [[0, '#b8582a'], [1, '#6a2a12']]);
	c.beginPath();
	c.moveTo(22, 172);
	c.lineTo(50, 172);
	c.lineTo(46, 200);
	c.lineTo(26, 200);
	c.closePath();
	c.fill();
	for (let i = 0; i < 9; i++) {
		const a = -Math.PI / 2 + (i - 4) * 0.32;
		c.strokeStyle = i % 2 ? '#3a8a3a' : '#2a6a2a';
		c.lineWidth = 3.5;
		c.lineCap = 'round';
		c.beginPath();
		c.moveTo(36, 172);
		c.quadraticCurveTo(36 + Math.cos(a) * 18, 172 + Math.sin(a) * 30, 36 + Math.cos(a) * 30 + Math.sin(t + i) * 1.2, 172 + Math.sin(a) * 40);
		c.stroke();
	}
	c.lineCap = 'butt';
}

function couchBack(c: Ctx) {
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.ellipse(240, 222, 180, 10, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, 0, 112, 0, 192, [[0, '#4e7a32'], [1, '#2a4a1a']]);
	c.beginPath();
	c.roundRect(76, 112, 328, 84, 18);
	c.fill();
	// three back cushions with tufting
	for (let i = 0; i < 3; i++) {
		const x = 92 + i * 100;
		c.fillStyle = lg(c, 0, 120, 0, 182, [[0, '#6a9a42'], [1, '#3a6224']]);
		c.beginPath();
		c.roundRect(x, 120, 96, 62, 12);
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.25)';
		c.lineWidth = 1;
		c.stroke();
		c.fillStyle = 'rgba(0,0,0,0.3)';
		for (const [bx, by] of [[x + 24, 140], [x + 48, 140], [x + 72, 140], [x + 36, 160], [x + 60, 160]]) {
			c.beginPath();
			c.arc(bx, by, 1.6, 0, Math.PI * 2);
			c.fill();
		}
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.beginPath();
		c.roundRect(x + 6, 124, 84, 12, 6);
		c.fill();
	}
	// seat cushions
	for (let i = 0; i < 3; i++) {
		const x = 90 + i * 100;
		c.fillStyle = lg(c, 0, 182, 0, 214, [[0, '#76a84a'], [1, '#3e6a26']]);
		c.beginPath();
		c.roundRect(x, 182, 100, 30, 9);
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.3)';
		c.lineWidth = 1;
		c.stroke();
		c.fillStyle = 'rgba(255,255,255,0.1)';
		c.beginPath();
		c.roundRect(x + 5, 184, 90, 6, 3);
		c.fill();
	}
}

function couchFront(c: Ctx) {
	// arms
	for (const x of [58, 388]) {
		c.fillStyle = lg(c, x, 0, x + 34, 0, [[0, '#3a6224'], [0.5, '#5a8a38'], [1, '#2e521c']]);
		c.beginPath();
		c.roundRect(x, 138, 34, 80, 14);
		c.fill();
		c.fillStyle = lg(c, 0, 132, 0, 150, [[0, '#7aac4e'], [1, '#4a7a2e']]);
		c.beginPath();
		c.ellipse(x + 17, 142, 19, 8, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.3)';
		c.stroke();
	}
	c.fillStyle = '#1e140c';
	for (const x of [70, 120, 356, 406]) c.fillRect(x, 216, 6, 9);
	// the coffee table in front with snacks
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.ellipse(240, 266, 120, 8, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, 0, 238, 0, 250, [[0, '#8a5a38'], [1, '#4a2e1a']]);
	c.beginPath();
	c.roundRect(130, 238, 220, 12, 4);
	c.fill();
	c.fillStyle = '#2e1c10';
	c.fillRect(130, 250, 220, 3);
	c.fillRect(140, 253, 6, 14);
	c.fillRect(334, 253, 6, 14);
	// a bowl of chips, a burger box, a can
	c.fillStyle = '#d0402a';
	c.beginPath();
	c.ellipse(170, 238, 16, 5, 0, 0, Math.PI);
	c.fill();
	c.fillStyle = '#f0c040';
	for (let i = 0; i < 7; i++) {
		c.beginPath();
		c.ellipse(158 + i * 4, 236 - (i % 2) * 2, 3, 1.8, i, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = lg(c, 0, 226, 0, 238, [[0, '#ffd23a'], [1, '#d8901a']]);
	c.beginPath();
	c.roundRect(292, 226, 30, 12, 2);
	c.fill();
	c.fillStyle = '#d8262c';
	c.font = `900 6px ${FONT}`;
	c.textAlign = 'center';
	c.fillText('BURGI', 307, 234.5);
	c.fillStyle = lg(c, 250, 0, 260, 0, [[0, '#2a7ad8'], [0.5, '#7ab8ff'], [1, '#1a4a98']]);
	c.fillRect(250, 226, 10, 13);
	c.fillStyle = '#c9ccd4';
	c.fillRect(250, 225, 10, 2);
}

/** Abscar sitting: the chrome skeleton with red eyes; `pull` leans back while taking a hit */
function abscarSitting(c: Ctx, x: number, y: number, pull: number, cough: boolean, t: number) {
	const shake = cough ? Math.sin(t * 40) * 2 : 0;
	c.save();
	c.translate(x + shake, y + Math.sin(t * 2 + 3) * 0.8);
	c.rotate(-pull * 0.08);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	const chrome = (x0: number, y0: number, x1: number, y1: number) => lg(c, x0, y0, x1, y1, [[0, '#f4f6fa'], [0.5, '#9aa0aa'], [1, '#4a4e58']]);
	c.strokeStyle = '#14161c';
	c.lineWidth = 1;
	// legs: metal thighs + shins
	for (const lx of [-8, 8]) {
		c.fillStyle = chrome(lx - 4, 0, lx + 4, 0);
		c.beginPath();
		c.roundRect(lx - 3.5, -4, 7, 10, 3);
		c.fill();
		c.stroke();
		c.beginPath();
		c.roundRect(lx - 3, 5, 6, 16, 2.5);
		c.fill();
		c.stroke();
		c.fillStyle = '#2a2c34';
		c.beginPath();
		c.roundRect(lx - 5, 19, 10, 5, 2);
		c.fill();
		c.stroke();
	}
	// pelvis + spine + ribcage
	c.fillStyle = chrome(-10, -6, 10, 0);
	c.beginPath();
	c.roundRect(-11, -8, 22, 7, 3);
	c.fill();
	c.stroke();
	c.fillStyle = '#5a5e68';
	c.fillRect(-1.5, -34, 3, 28);
	for (let i = 0; i < 5; i++) {
		const ry = -32 + i * 5;
		c.strokeStyle = '#14161c';
		c.lineWidth = 3.2;
		c.beginPath();
		c.moveTo(-1, ry);
		c.quadraticCurveTo(-12 + i * 0.6, ry - 1, -11 + i, ry + 4);
		c.moveTo(1, ry);
		c.quadraticCurveTo(12 - i * 0.6, ry - 1, 11 - i, ry + 4);
		c.stroke();
		c.strokeStyle = '#d8dce4';
		c.lineWidth = 1.8;
		c.stroke();
	}
	// the red core
	c.fillStyle = rg(c, 0, -20, 4, [[0, '#ff8080'], [0.5, '#e81a1a'], [1, 'rgba(120,0,0,0)']]);
	c.beginPath();
	c.arc(0, -20, 4, 0, Math.PI * 2);
	c.fill();
	// shoulders + arms
	c.fillStyle = chrome(-16, -40, 16, -34);
	c.strokeStyle = '#14161c';
	c.lineWidth = 1;
	c.beginPath();
	c.roundRect(-16, -40, 32, 6, 3);
	c.fill();
	c.stroke();
	c.lineWidth = 3.4;
	c.strokeStyle = '#14161c';
	const armL = () => {
		c.beginPath();
		c.moveTo(-14, -36);
		c.lineTo(-17, -20);
		c.lineTo(-15, -6);
	};
	armL();
	c.stroke();
	c.strokeStyle = '#c8ccd4';
	c.lineWidth = 2;
	armL();
	c.stroke();
	const hx = pull > 0 ? 5 : 15, hy = pull > 0 ? -50 : -6;
	const armR = () => {
		c.beginPath();
		c.moveTo(14, -36);
		if (pull > 0) c.quadraticCurveTo(22, -40, hx + 2, hy + 2);
		else (c.lineTo(17, -20), c.lineTo(hx, hy));
	};
	c.strokeStyle = '#14161c';
	c.lineWidth = 3.4;
	armR();
	c.stroke();
	c.strokeStyle = '#c8ccd4';
	c.lineWidth = 2;
	armR();
	c.stroke();
	if (pull > 0) {
		c.fillStyle = '#f6f0dc';
		c.strokeStyle = '#14161c';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(hx + 1, hy - 1);
		c.lineTo(hx + 13, hy - 4);
		c.lineTo(hx + 13, hy - 1.4);
		c.lineTo(hx + 1, hy + 1);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = `rgba(255,${120 + pull * 100},40,1)`;
		c.beginPath();
		c.arc(hx + 13.5, hy - 2.7, 1.6 + pull * 1.4, 0, Math.PI * 2);
		c.fill();
	}
	// the skull
	const sy = -54;
	c.fillStyle = lg(c, 0, sy - 12, 0, sy + 12, [[0, '#ffffff'], [1, '#9ea2ae']]);
	c.strokeStyle = '#14161c';
	c.lineWidth = 1.1;
	c.beginPath();
	c.moveTo(-10, sy + 2);
	c.bezierCurveTo(-13, sy - 15, 13, sy - 15, 10, sy + 2);
	c.lineTo(7, sy + 5);
	c.lineTo(7, sy + 11);
	c.lineTo(-7, sy + 11);
	c.lineTo(-7, sy + 5);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#16080a';
	c.beginPath();
	c.ellipse(-4.5, sy - 1.5, 3.6, 4, 0.15, 0, Math.PI * 2);
	c.ellipse(4.5, sy - 1.5, 3.6, 4, -0.15, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = rg(c, -4.5, sy - 1, 3, [[0, '#ffb0b0'], [0.4, '#ff2020'], [1, 'rgba(255,0,0,0)']]);
	c.beginPath();
	c.arc(-4.5, sy - 1, 3, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = rg(c, 4.5, sy - 1, 3, [[0, '#ffb0b0'], [0.4, '#ff2020'], [1, 'rgba(255,0,0,0)']]);
	c.beginPath();
	c.arc(4.5, sy - 1, 3, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#2a2a34';
	c.lineWidth = 0.8;
	c.beginPath();
	for (const tx of [-3.5, 0, 3.5]) (c.moveTo(tx, sy + 6.5), c.lineTo(tx, sy + 11));
	c.moveTo(-7, sy + 8.5);
	c.lineTo(7, sy + 8.5);
	c.stroke();
	c.restore();
}

/** a soft cloud: puffs with a bright core; grows over `t`, drifts up, fades */
function cloud(c: Ctx, who: Who, n: number, t: number) {
	const x = SEAT[who], y = 96 - t * 10;
	const grow = Math.min(1, t / 0.7);
	const size = (10 + n * 0.62) * grow;
	const fade = Math.max(0, 1 - t / 1.8);
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2 + t * 0.4;
		const px = x + Math.cos(a) * size * (0.55 + hash(i) * 0.3), py = y + Math.sin(a) * size * 0.32;
		const r = size * (0.42 + hash(i + 9) * 0.25);
		c.fillStyle = rg(c, px - r * 0.2, py - r * 0.25, r, [[0, `rgba(250,250,255,${0.75 * fade})`], [0.6, `rgba(220,222,235,${0.45 * fade})`], [1, 'rgba(200,200,220,0)']]);
		c.beginPath();
		c.arc(px, py, r, 0, Math.PI * 2);
		c.fill();
	}
	const label = n === 0 ? '*COUGH*' : n >= 90 ? `${n}! MASSIVE` : String(n);
	outlined(c, label, x, y - size * 0.45 - 4, n >= 90 ? 17 : 14, n === 0 ? '#ff6a4a' : TAG[who], '#12060e', 3.5);
}

function scoreCards(c: Ctx, s: SmokeOff, t: number) {
	const lead = Math.max(s.total('haze'), s.total('you'), s.total('ember'));
	(['haze', 'you', 'ember'] as Who[]).forEach((w, i) => {
		const x = 140 + i * 80, y = 6;
		const now = s.who === w && (s.phase === 'buddy' || s.phase === 'wait' || s.phase === 'hold' || s.phase === 'blow');
		c.fillStyle = 'rgba(14,8,20,0.85)';
		c.strokeStyle = now ? TAG[w] : 'rgba(255,255,255,0.14)';
		c.lineWidth = now ? 1.6 : 1;
		c.beginPath();
		c.roundRect(x - 37, y, 74, 34, 8);
		c.fill();
		c.stroke();
		if (w === 'you') {
			c.save();
			c.translate(x - 26, y + 17);
			c.scale(0.5, 0.5);
			abscarHead(c, 0, 0);
			c.restore();
		} else buddyHead(c, w, x - 26, y + 18, 7.5, 'ok', t);
		c.fillStyle = TAG[w];
		c.font = `900 6.5px ${FONT}`;
		c.textAlign = 'left';
		c.fillText(NAME[w], x - 15, y + 12);
		c.fillStyle = '#fff';
		c.font = `900 13px ${FONT}`;
		c.fillText(String(s.total(w)), x - 15, y + 27);
		// a dot per round
		for (let r = 0; r < SMOKE_ROUNDS; r++) {
			const v = s.scores[w][r];
			c.fillStyle = v === undefined ? 'rgba(255,255,255,0.15)' : v === 0 ? '#ff5a3a' : v >= 90 ? '#ffd23a' : TAG[w];
			c.beginPath();
			c.arc(x + 17 + r * 6.5, y + 24, 2.3, 0, Math.PI * 2);
			c.fill();
		}
		if (lead > 0 && s.total(w) === lead) {
			c.fillStyle = '#ffd23a';
			c.strokeStyle = '#6a4a08';
			c.lineWidth = 0.8;
			c.beginPath();
			c.moveTo(x + 18, y + 13);
			c.lineTo(x + 18, y + 6);
			c.lineTo(x + 22, y + 9.5);
			c.lineTo(x + 25, y + 4.5);
			c.lineTo(x + 28, y + 9.5);
			c.lineTo(x + 32, y + 6);
			c.lineTo(x + 32, y + 13);
			c.closePath();
			c.fill();
			c.stroke();
		}
	});
}

/** just Abscar's skull (for the score card) */
function abscarHead(c: Ctx, x: number, y: number) {
	c.save();
	c.translate(x, y);
	c.fillStyle = lg(c, 0, -12, 0, 12, [[0, '#ffffff'], [1, '#9ea2ae']]);
	c.strokeStyle = '#14161c';
	c.lineWidth = 1.4;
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
	c.fillStyle = '#16080a';
	c.beginPath();
	c.ellipse(-4.5, -1.5, 3.6, 4, 0.15, 0, Math.PI * 2);
	c.ellipse(4.5, -1.5, 3.6, 4, -0.15, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ff2a2a';
	c.beginPath();
	c.arc(-4.5, -1, 1.6, 0, Math.PI * 2);
	c.arc(4.5, -1, 1.6, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

function lungMeter(c: Ctx, s: SmokeOff) {
	const r = Math.min(SMOKE_ROUNDS - 1, s.round);
	const x = 452, y0 = 52, hh = 150;
	c.fillStyle = 'rgba(10,6,14,0.82)';
	c.beginPath();
	c.roundRect(x - 14, y0 - 8, 28, hh + 16, 14);
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.15)';
	c.lineWidth = 1;
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.07)';
	c.beginPath();
	c.roundRect(x - 8, y0, 16, hh, 8);
	c.fill();
	c.fillStyle = 'rgba(47,174,74,0.85)';
	c.fillRect(x - 8, y0 + hh * (1 - ZONE_MID[r] - ZONE_HALF[r]), 16, hh * ZONE_HALF[r] * 2);
	c.fillStyle = '#d42020';
	c.beginPath();
	c.roundRect(x - 8, y0, 16, 6, [8, 8, 0, 0]);
	c.fill();
	const l = Math.min(1, s.lung);
	if (l > 0) {
		c.fillStyle = lg(c, 0, y0 + hh, 0, y0, l >= 1 ? [[0, '#ff6a6a'], [1, '#ff2a2a']] : [[0, '#c8ccd8'], [1, '#ffffff']]);
		c.beginPath();
		c.roundRect(x - 5, y0 + hh * (1 - l), 10, hh * l, 5);
		c.fill();
		c.fillStyle = '#fff';
		c.fillRect(x - 12, y0 + hh * (1 - l) - 1, 24, 2);
	}
	outlined(c, 'LUNGS', x, y0 + hh + 20, 7.5, '#e6e6ee', '#12060e', 2.5);
}

function ribbon(c: Ctx, text: string, sub: string, y: number, col: [string, string], k: number) {
	c.save();
	c.translate(240, y);
	c.scale(k, k);
	c.rotate(-0.04);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.moveTo(-150, -16);
	c.lineTo(154, -18);
	c.lineTo(150, sub ? 30 : 20);
	c.lineTo(-154, sub ? 28 : 18);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 0, -18, 0, 16, [[0, col[0]], [1, col[1]]]);
	c.beginPath();
	c.moveTo(-154, -20);
	c.lineTo(150, -22);
	c.lineTo(154, sub ? 24 : 14);
	c.lineTo(-150, sub ? 22 : 12);
	c.closePath();
	c.fill();
	c.strokeStyle = '#12060e';
	c.lineWidth = 2;
	c.stroke();
	outlined(c, text, 0, sub ? 3 : 5, 20, '#fff', '#12060e', 4.5);
	if (sub) outlined(c, sub, 0, 17, 8, '#fff4d0', '#12060e', 2.5);
	c.restore();
}

export function drawSmokeOff(c: Ctx, s: SmokeOff, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	const t = s.t;
	room(c, t);
	couchBack(c);
	const pullOf = (w: Who) => {
		if (s.who !== w || s.phase === 'intro' || s.phase === 'result') return 0;
		if (w === 'you') return s.phase === 'hold' ? s.lung : 0;
		return s.cloud ? 0 : Math.min(1, s.turnT / 0.9);
	};
	const moodOf = (w: 'haze' | 'ember') => {
		if (s.phase === 'result') return s.won ? 'sad' : s.total(w) >= Math.max(s.total('haze'), s.total('ember')) ? 'smug' : 'ok';
		if (s.cloud?.who === w) return s.cloud.n >= 80 ? 'smug' : 'blow';
		return 'ok';
	};
	for (const w of ['haze', 'ember'] as const) {
		const p = pullOf(w);
		buddySitting(c, w, SEAT[w], SEAT_Y + Math.sin(t * 2 + SEAT[w]) * 0.8, 1.15, { mood: moodOf(w), hold: p > 0, lean: -p * 0.06, t });
	}
	abscarSitting(c, SEAT.you, SEAT_Y, pullOf('you'), s.coughing, t);
	couchFront(c);
	if (s.cloud) cloud(c, s.cloud.who, s.cloud.n, s.cloud.t);
	// the TV's flicker from the front
	c.fillStyle = `rgba(80,140,255,${0.04 + Math.abs(Math.sin(t * 7)) * 0.035})`;
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = rg(c, 240, 140, 300, [[0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.5)']]);
	c.fillRect(0, 0, BW, BH);

	scoreCards(c, s, t);
	outlined(c, 'SMOKE-OFF', 52, 22, 12, '#7dff8a', '#0a1a0a', 3.5);
	outlined(c, `ROUND ${Math.min(SMOKE_ROUNDS, s.round + 1)} / ${SMOKE_ROUNDS}`, 54, 36, 8, '#fff', '#12060e', 2.5);
	if (s.phase === 'wait' || s.phase === 'hold' || (s.phase === 'blow' && s.cloud?.who === 'you')) lungMeter(c, s);

	const pill = (text: string, alpha = 1) => {
		c.font = `900 9px ${FONT}`;
		const tw = c.measureText(text).width + 22;
		c.globalAlpha = alpha;
		c.fillStyle = 'rgba(10,6,14,0.85)';
		c.strokeStyle = 'rgba(255,214,58,0.5)';
		c.lineWidth = 1;
		c.beginPath();
		c.roundRect(240 - tw / 2, 252, tw, 16, 8);
		c.fill();
		c.stroke();
		c.fillStyle = '#fff4d0';
		c.textAlign = 'center';
		c.fillText(text, 240, 263);
		c.globalAlpha = 1;
	};
	if (s.phase === 'intro') ribbon(c, 'SMOKE-OFF!', 'BIGGEST CLOUDS WIN · 3 ROUNDS', 92, ['#7dff8a', '#1f8a3a'], Math.min(1, s.t * 4));
	else if (s.phase === 'wait') pill('YOUR HIT: HOLD TO BREATHE IN · LET GO IN THE GREEN', 0.75 + Math.sin(t * 6) * 0.25);
	else if (s.phase === 'hold') pill('…HOLD IT… LET GO IN THE GREEN');
	else if (s.phase === 'result') ribbon(c, s.won ? 'CLOUD KING!' : 'OUT-SMOKED!', s.won ? 'SUPER SPEED + FIRE BULLETS + FULL HOLK' : '', 100, s.won ? ['#ffe27a', '#c48a10'] : ['#ff7a7a', '#a81a1a'], Math.min(1, s.turnT * 4));
}

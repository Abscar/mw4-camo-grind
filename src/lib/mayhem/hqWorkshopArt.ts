/**
 * Draws the Workshop (2026-11-29) and everything bought there (workshop.ts) on the HQ canvas: the workbench, the money
 * printer, the vault with its gold pile, trophies and statue, plus the upgrades, looks and showpieces in the other rooms,
 * the pet that follows you, the squad mates on their bunks and the light modes. Our own drawings.
 * hqRender.ts calls these: the `still*` ones go into its cached room pictures, the `live*` ones every frame.
 */
import { CEILS, FLOORS, PILE_X, VAULT_X, floorOf, type Hq, type Room } from './hq.ts';
import { paintFigure, type Look } from './painter.ts';
import type { WsDeco } from './workshop.ts';

type Ctx = CanvasRenderingContext2D;

export interface HqMate {
	look: Look;
	name: string;
	line: string;
}

const lv = (d: WsDeco | null, id: string) => d?.lv[id] ?? 0;
const has = (d: WsDeco | null, id: string) => (id.startsWith('mhb-') ? !!d?.burgers.includes(id) : lv(d, id) > 0);

// ---------------------------------------------------------------------------------------------------------------------
// helpers (the same little ones hqRender.ts has)

const rnd = (i: number) => {
	const r = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
	return r - Math.floor(r);
};
function grad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function hgrad(c: Ctx, x0: number, x1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, 0, x1, 0);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}
function round(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}
function box(c: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, edge?: string) {
	c.fillStyle = fill;
	c.fillRect(x, y, w, h);
	if (edge) {
		c.strokeStyle = edge;
		c.lineWidth = 1;
		c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
	}
}
function stencil(c: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left') {
	c.font = `900 ${size}px "Bahnschrift", "Arial Narrow", sans-serif`;
	c.textAlign = align;
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}
function hexA(hex: string, a: number) {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function glow(c: Ctx, x: number, y: number, r: number, col: string, a: number) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, hexA(col, a));
	g.addColorStop(1, hexA(col, 0));
	c.fillStyle = g;
	c.fillRect(x - r, y - r, r * 2, r * 2);
}
function burgerIcon(c: Ctx, x: number, y: number, s: number) {
	// bun, lettuce, patty, cheese, bun
	c.fillStyle = '#e0a040';
	c.beginPath();
	c.ellipse(x, y - 4 * s, 10 * s, 6 * s, 0, Math.PI, 0);
	c.fill();
	c.fillStyle = '#5fc43a';
	c.fillRect(x - 10 * s, y - 4 * s, 20 * s, 2 * s);
	c.fillStyle = '#ffd23b';
	c.fillRect(x - 9 * s, y - 2 * s, 18 * s, 1.5 * s);
	c.fillStyle = '#6a3418';
	round(c, x - 10 * s, y - 0.5 * s, 20 * s, 4 * s, 2 * s);
	c.fill();
	c.fillStyle = '#d08a30';
	round(c, x - 9.5 * s, y + 3.5 * s, 19 * s, 3.5 * s, 2 * s);
	c.fill();
	c.fillStyle = '#fff3c8';
	for (let i = 0; i < 4; i++) c.fillRect(x - 6 * s + i * 4 * s, y - 7 * s + (i % 2) * s, 1.2 * s, 0.8 * s);
}

// ---------------------------------------------------------------------------------------------------------------------
// looks that touch every room

const PAINT: Record<string, { col: string; op: GlobalCompositeOperation; a: number }> = {
	'pt-olive': { col: '#6a7a30', op: 'color', a: 0.6 },
	'pt-navy': { col: '#2a4a9a', op: 'color', a: 0.65 },
	'pt-crimson': { col: '#a01c1c', op: 'color', a: 0.6 },
	'pt-arctic': { col: '#c8d8e4', op: 'screen', a: 0.22 },
	'pt-gold': { col: '#d4a52a', op: 'color', a: 0.7 }
};
/** the wall paint over a room's wall (the helipad's sky and the holo room stay as they are) */
export function stillPaint(c: Ctx, r: Room, top: number, bot: number, d: WsDeco | null) {
	if (!d?.paint || r.id === 'heli' || r.id === 'sim') return;
	const x0 = r.x0;
	const w = r.x1 - r.x0;
	c.save();
	if (d.paint === 'mhb-paint') {
		// ketchup + mustard stripes
		c.globalAlpha = 0.22;
		for (let x = x0, i = 0; x < r.x1; x += 18, i++) {
			c.fillStyle = i % 2 ? '#ffd23b' : '#d8261a';
			c.fillRect(x, top, 18, bot - top);
		}
	} else {
		const p = PAINT[d.paint];
		if (p) {
			c.globalCompositeOperation = p.op;
			c.globalAlpha = p.a;
			c.fillStyle = p.col;
			c.fillRect(x0, top, w, bot - top);
		}
	}
	c.restore();
}

/** the floor strip's look */
export function stillFloor(c: Ctx, r: Room, d: WsDeco | null) {
	if (!d?.floor || r.id === 'heli' || r.id === 'sim') return;
	const y = FLOORS[r.floor];
	const w = r.x1 - r.x0;
	if (d.floor === 'fl-check') {
		for (let x = r.x0, i = 0; x < r.x1; x += 8, i++)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = (i + j) % 2 ? '#e8e4d8' : '#16140f';
				c.fillRect(x, y + j * 4, 8, 4);
			}
	} else if (d.floor === 'fl-carpet') {
		c.fillStyle = grad(c, y, y + 8, [
			[0, '#b8201a'],
			[1, '#6a0e0a']
		]);
		c.fillRect(r.x0, y, w, 8);
		c.fillStyle = '#e0b040';
		c.fillRect(r.x0, y + 1, w, 1);
		c.fillRect(r.x0, y + 6, w, 1);
	} else if (d.floor === 'fl-gold') {
		c.fillStyle = grad(c, y, y + 8, [
			[0, '#ffe07a'],
			[1, '#9a6a10']
		]);
		c.fillRect(r.x0, y, w, 8);
		c.fillStyle = 'rgba(80,50,0,0.45)';
		for (let x = r.x0; x < r.x1; x += 16) c.fillRect(x, y, 1, 8);
		c.fillStyle = 'rgba(255,255,255,0.5)';
		c.fillRect(r.x0, y, w, 1);
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// the Workshop room itself (top floor, x 1440–2400: the bench on the left, the vault behind its door on the right)

export function stillWorkshopWall(c: Ctx, r: Room) {
	const top = CEILS[0];
	const bot = FLOORS[0];
	// brick in the workshop
	for (let y = top, row = 0; y < bot - 40; y += 11, row++)
		for (let x = r.x0 + (row % 2 ? -12 : 0); x < VAULT_X; x += 24) {
			c.fillStyle = rnd(x * 7 + y) > 0.5 ? '#3a2a22' : '#33241d';
			c.fillRect(x + 1, y + 1, 22, 9);
		}
	c.fillStyle = grad(c, bot - 40, bot, [
		[0, '#2a2420'],
		[1, '#1a1612']
	]);
	c.fillRect(r.x0, bot - 40, VAULT_X - r.x0, 40);
	c.fillStyle = '#5a4a3a';
	c.fillRect(r.x0, bot - 41, VAULT_X - r.x0, 2);
	// steel plates in the vault
	c.fillStyle = grad(c, top, bot, [
		[0, '#2a2e34'],
		[1, '#14171b']
	]);
	c.fillRect(VAULT_X, top, r.x1 - VAULT_X, bot - top);
	c.strokeStyle = 'rgba(0,0,0,0.5)';
	for (let x = VAULT_X; x < r.x1; x += 48) {
		c.beginPath();
		c.moveTo(x + 0.5, top);
		c.lineTo(x + 0.5, bot);
		c.stroke();
	}
	for (let y = top; y < bot; y += 46) {
		c.beginPath();
		c.moveTo(VAULT_X, y + 0.5);
		c.lineTo(r.x1, y + 0.5);
		c.stroke();
	}
	c.fillStyle = 'rgba(255,255,255,0.12)';
	for (let x = VAULT_X + 6; x < r.x1; x += 48) for (let y = top + 6; y < bot; y += 46) c.fillRect(x, y, 2, 2);
}

export function stillWorkshopProps(c: Ctx, d: WsDeco | null, goldLook: Look) {
	const bot = FLOORS[0];
	// pegboard with tools
	box(c, 1500, 58, 92, 74, '#5a4630', '#2a2014');
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let y = 64; y < 128; y += 7) for (let x = 1505; x < 1588; x += 7) c.fillRect(x, y, 1.5, 1.5);
	// wrench, hammer, saw, screwdrivers
	c.fillStyle = '#9aa4ac';
	c.fillRect(1510, 70, 4, 40);
	c.beginPath();
	c.arc(1512, 68, 6, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5a4630';
	c.fillRect(1510, 64, 4, 5);
	c.fillStyle = '#7a4a24';
	c.fillRect(1530, 74, 4, 38);
	c.fillStyle = '#3a4048';
	c.fillRect(1522, 70, 20, 8);
	c.fillStyle = '#c8ccd0';
	c.beginPath();
	c.moveTo(1552, 70);
	c.lineTo(1580, 74);
	c.lineTo(1580, 92);
	c.lineTo(1552, 86);
	c.fill();
	c.fillStyle = '#7a1c14';
	c.fillRect(1546, 70, 8, 16);
	for (let i = 0; i < 4; i++) {
		c.fillStyle = ['#ff6a1a', '#5dff7a', '#ffcf40', '#8a9cff'][i];
		c.fillRect(1552 + i * 9, 100, 5, 12);
		c.fillStyle = '#c8ccd0';
		c.fillRect(1553.5 + i * 9, 112, 2, 12);
	}
	stencil(c, 'TOOLS', 1546, 130, 7, '#ffcf7a', 'center');
	// the workbench with the blueprint (the station)
	c.fillStyle = grad(c, bot - 48, bot - 38, [
		[0, '#8a6a42'],
		[1, '#5a4024']
	]);
	c.fillRect(1600, bot - 48, 124, 10);
	c.fillStyle = '#3a2a1a';
	c.fillRect(1604, bot - 38, 7, 38);
	c.fillRect(1713, bot - 38, 7, 38);
	c.fillRect(1604, bot - 16, 116, 3);
	// drawers + a toolbox under it
	for (let i = 0; i < 2; i++) {
		box(c, 1620 + i * 46, bot - 34, 40, 14, '#4a3a28', '#2a1e12');
		c.fillStyle = '#c8a050';
		c.fillRect(1636 + i * 46, bot - 28, 8, 2);
	}
	c.fillStyle = '#b8261a';
	round(c, 1630, bot - 12, 30, 12, 2);
	c.fill();
	c.fillStyle = '#4a0e0a';
	c.fillRect(1640, bot - 15, 10, 3);
	// blueprint on the bench (it glows: live)
	c.fillStyle = '#123a6a';
	c.save();
	c.translate(1662, bot - 50);
	c.transform(1, 0, -0.5, 0.3, 0, 0);
	c.fillRect(-40, -40, 80, 40);
	c.restore();
	// the tool loft (a ledge) with crates
	c.fillStyle = '#3a2e22';
	c.fillRect(1820, 168, 110, 6);
	c.fillStyle = '#5a4a36';
	c.fillRect(1820, 168, 110, 1.5);
	c.fillStyle = '#2a2018';
	c.fillRect(1826, 174, 4, bot - 174);
	c.fillRect(1920, 174, 4, bot - 174);
	box(c, 1836, 140, 34, 28, '#6a5236', '#3a2a18');
	box(c, 1876, 150, 26, 18, '#5a4630', '#3a2a18');
	stencil(c, 'PARTS', 1853, 158, 7, '#ffcf7a', 'center');
	// the room sign
	box(c, 1446, 30, 140, 16, '#140e08', '#ffc46a');
	stencil(c, 'WORKSHOP', 1516, 42, 10, '#ffc46a', 'center');
	// the money printer (owned: a press with a counter; not yet: an empty spot)
	const press = lv(d, 'press');
	if (press) {
		const big = press >= 3;
		const w = big ? 66 : 54;
		const x = 1508;
		c.fillStyle = grad(c, bot - 70, bot, [
			[0, press >= 5 ? '#6a5a20' : '#4a5058'],
			[1, press >= 5 ? '#3a2e08' : '#22262c']
		]);
		round(c, x, bot - 70, w, 70, 4);
		c.fill();
		c.fillStyle = '#14171b';
		c.fillRect(x + 6, bot - 40, w - 12, 10);
		c.fillStyle = '#0a0c0e';
		c.fillRect(x + 8, bot - 64, w - 16, 16);
		c.fillStyle = '#2a2e34';
		c.beginPath();
		c.arc(x + w / 2, bot - 18, 9, 0, Math.PI * 2);
		c.fill();
		if (big) {
			c.fillStyle = '#3a4048';
			c.fillRect(x + w - 6, bot - 90, 6, 20);
		}
		stencil(c, '$$$', x + w / 2, bot - 4, 7, '#5dff7a', 'center');
	} else {
		c.strokeStyle = 'rgba(255,207,64,0.35)';
		c.setLineDash([4, 3]);
		c.strokeRect(1508.5, bot - 60.5, 54, 60);
		c.setLineDash([]);
		stencil(c, 'PRINTER?', 1535, bot - 26, 7, 'rgba(255,207,64,0.5)', 'center');
	}
	// showpieces in the workshop
	if (has(d, 'lx-arcade')) {
		const x = 1742;
		c.fillStyle = grad(c, bot - 92, bot, [
			[0, '#3a1a6a'],
			[1, '#1a0a34']
		]);
		c.beginPath();
		c.moveTo(x, bot);
		c.lineTo(x, bot - 80);
		c.lineTo(x + 8, bot - 92);
		c.lineTo(x + 40, bot - 92);
		c.lineTo(x + 40, bot);
		c.fill();
		c.fillStyle = '#ff3bd0';
		c.fillRect(x + 4, bot - 90, 34, 6);
		c.fillStyle = '#05060a';
		c.fillRect(x + 6, bot - 78, 30, 24);
		c.fillStyle = '#2a1450';
		c.fillRect(x, bot - 50, 40, 8);
		c.fillStyle = '#ff3b2f';
		c.beginPath();
		c.arc(x + 12, bot - 46, 2.5, 0, Math.PI * 2);
		c.arc(x + 24, bot - 46, 2.5, 0, Math.PI * 2);
		c.fill();
	}
	if (has(d, 'lx-jukebox')) {
		const x = 1792;
		c.fillStyle = grad(c, bot - 70, bot, [
			[0, '#8a3a14'],
			[1, '#3a1406']
		]);
		round(c, x, bot - 70, 40, 70, 18);
		c.fill();
		c.fillStyle = '#1a0a04';
		round(c, x + 7, bot - 60, 26, 24, 10);
		c.fill();
		c.fillStyle = '#c8a050';
		c.fillRect(x + 6, bot - 30, 28, 2);
		for (let i = 0; i < 4; i++) c.fillRect(x + 9 + i * 6, bot - 24, 3, 18);
	}
	if (has(d, 'mhb-truck')) {
		const x = 1940;
		box(c, x, bot - 46, 92, 46, '#b8261a', '#5a0e0a');
		c.fillStyle = '#ffd23b';
		c.fillRect(x, bot - 46, 92, 5);
		c.fillStyle = '#e8e0d0';
		c.fillRect(x - 4, bot - 50, 100, 5);
		// the awning
		for (let i = 0; i < 6; i++) {
			c.fillStyle = i % 2 ? '#fff3e0' : '#d8261a';
			c.beginPath();
			c.moveTo(x - 4 + i * 16.6, bot - 100);
			c.lineTo(x - 4 + (i + 1) * 16.6, bot - 100);
			c.lineTo(x - 4 + (i + 1) * 16.6, bot - 90);
			c.quadraticCurveTo(x - 4 + (i + 0.5) * 16.6, bot - 84, x - 4 + i * 16.6, bot - 90);
			c.fill();
		}
		c.fillStyle = '#3a3a3a';
		c.fillRect(x, bot - 100, 3, 50);
		c.fillRect(x + 89, bot - 100, 3, 50);
		burgerIcon(c, x + 20, bot - 60, 0.9);
		stencil(c, 'BURGI', x + 58, bot - 24, 11, '#ffd23b', 'center');
		stencil(c, 'BAR', x + 58, bot - 12, 8, '#fff3e0', 'center');
	}
	// the vault door in its wall
	const open = lv(d, 'vault') > 0;
	const doorTop = bot - 124;
	c.fillStyle = hgrad(c, VAULT_X - 12, VAULT_X + 12, [
		[0, '#1a1c1f'],
		[0.5, '#34383e'],
		[1, '#15171a']
	]);
	c.fillRect(VAULT_X - 12, CEILS[0], 24, doorTop - CEILS[0]);
	c.fillStyle = '#3a3e44';
	c.fillRect(VAULT_X - 14, doorTop - 6, 28, 6);
	if (open) {
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.fillRect(VAULT_X - 12, doorTop, 24, bot - doorTop);
		// the round door swung open against the vault wall
		c.fillStyle = grad(c, bot - 120, bot, [
			[0, '#6a7078'],
			[1, '#2a2e34']
		]);
		c.beginPath();
		c.ellipse(VAULT_X + 22, bot - 60, 9, 58, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#8a9098';
		c.stroke();
		stencil(c, 'VAULT', VAULT_X, doorTop - 12, 8, '#ffcf40', 'center');
	} else {
		c.fillStyle = grad(c, bot - 120, bot, [
			[0, '#7a8088'],
			[1, '#33373d']
		]);
		c.beginPath();
		c.arc(VAULT_X, bot - 60, 58, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#1a1c1f';
		c.lineWidth = 3;
		c.stroke();
		c.lineWidth = 1;
		c.fillStyle = '#4a4e56';
		c.beginPath();
		c.arc(VAULT_X, bot - 60, 40, 0, Math.PI * 2);
		c.fill();
		// the wheel
		c.strokeStyle = '#c8ccd2';
		c.lineWidth = 3;
		for (let i = 0; i < 3; i++) {
			const a = (i * Math.PI) / 3;
			c.beginPath();
			c.moveTo(VAULT_X - Math.cos(a) * 20, bot - 60 - Math.sin(a) * 20);
			c.lineTo(VAULT_X + Math.cos(a) * 20, bot - 60 + Math.sin(a) * 20);
			c.stroke();
		}
		c.lineWidth = 1;
		c.fillStyle = '#1a1c1f';
		for (let i = 0; i < 12; i++) {
			const a = (i * Math.PI) / 6;
			c.fillRect(VAULT_X + Math.cos(a) * 50 - 1.5, bot - 60 + Math.sin(a) * 50 - 1.5, 3, 3);
		}
		box(c, VAULT_X - 34, doorTop - 26, 68, 14, '#1a0806', '#ff3b2f');
		stencil(c, 'LOCKED', VAULT_X, doorTop - 15, 9, '#ff6a5a', 'center');
	}
	// inside the vault
	if (open) {
		// trophy cabinet
		const tx = 2060;
		box(c, tx, 50, 96, 112, '#2a1e12', '#5a4024');
		c.fillStyle = 'rgba(160,200,255,0.06)';
		c.fillRect(tx + 4, 54, 88, 104);
		for (let s = 0; s < 3; s++) {
			c.fillStyle = '#5a4024';
			c.fillRect(tx + 4, 86 + s * 34, 88, 3);
		}
		const tr = d?.trophies;
		if (tr) {
			// one cup per cleared level (up to 15), one medal per secret, the sim's best wave on a plate
			const cups = Math.min(15, tr.cleared);
			for (let i = 0; i < cups; i++) {
				const cx = tx + 12 + (i % 5) * 17;
				const cy = 84 + Math.floor(i / 5) * 34;
				c.fillStyle = i === tr.total - 1 ? '#e8f0ff' : '#e0b030';
				c.beginPath();
				c.moveTo(cx - 5, cy - 16);
				c.lineTo(cx + 5, cy - 16);
				c.lineTo(cx + 3, cy - 8);
				c.lineTo(cx - 3, cy - 8);
				c.fill();
				c.fillRect(cx - 1, cy - 8, 2, 5);
				c.fillRect(cx - 4, cy - 3, 8, 3);
			}
			for (let i = 0; i < Math.min(5, tr.secrets); i++) {
				const cx = tx + 12 + i * 17;
				c.fillStyle = '#c8261a';
				c.fillRect(cx - 1, 128, 2, 6);
				c.fillStyle = '#c8ccd2';
				c.beginPath();
				c.arc(cx, 137, 4, 0, Math.PI * 2);
				c.fill();
			}
			if (tr.sim > 0) {
				box(c, tx + 18, 146, 60, 10, '#c89a20');
				stencil(c, `SIM WAVE ${tr.sim}`, tx + 48, 154, 7, '#2a1e08', 'center');
			}
		}
		stencil(c, 'TROPHIES', tx + 48, 48, 8, '#ffcf40', 'center');
		if (has(d, 'mhb-throne')) {
			const x = 2100;
			c.fillStyle = '#c8901a';
			c.fillRect(x - 22, bot - 34, 44, 34);
			c.fillStyle = '#8a2a1a';
			c.fillRect(x - 18, bot - 40, 36, 8);
			c.fillStyle = '#e0a830';
			c.fillRect(x - 22, bot - 86, 44, 52);
			for (let i = 0; i < 3; i++) burgerIcon(c, x - 13 + i * 13, bot - 86, 0.6);
			c.fillStyle = '#ffe07a';
			c.fillRect(x - 20, bot - 82, 40, 1.5);
		}
		if (has(d, 'lx-statue')) {
			const x = 2185;
			// pedestal
			c.fillStyle = grad(c, bot - 40, bot, [
				[0, '#5a5048'],
				[1, '#2a2420']
			]);
			c.fillRect(x - 26, bot - 40, 52, 40);
			c.fillStyle = '#7a6a58';
			c.fillRect(x - 30, bot - 44, 60, 5);
			stencil(c, 'ABSCAR', x, bot - 18, 8, '#ffcf40', 'center');
			goldFigure(c, goldLook, x, bot - 44, 1.15);
		}
	}
}

/** a figure in solid gold (the statue): painted on its own little canvas, then gilded there, so only the figure turns gold */
function goldFigure(c: Ctx, look: Look, x: number, feet: number, s: number) {
	const k = 3;
	const w = 90;
	const h = 130;
	const cv = document.createElement('canvas');
	cv.width = w * k;
	cv.height = h * k;
	const g = cv.getContext('2d');
	if (!g) return;
	g.scale(k, k);
	paintFigure(g, look, w / 2, h - 4, s, { facing: 1, aim: 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: 0 }, 3, null);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.globalCompositeOperation = 'source-atop';
	g.globalAlpha = 0.62;
	g.fillStyle = grad(g, 0, h * k, [
		[0, '#fff0a0'],
		[0.45, '#e0b030'],
		[1, '#8a5a08']
	]);
	g.fillRect(0, 0, w * k, h * k);
	c.drawImage(cv, x - w / 2, feet - h + 4, w, h);
}

/** the gold pile in the vault: as big as your wallet (drawn every frame: it follows the ledge you stand on) */
function goldPile(c: Ctx, pile: number, t: number) {
	if (pile <= 0.02) return;
	const bot = FLOORS[0];
	const h = 12 + pile * 78;
	const half = 50 + pile * 30;
	c.fillStyle = grad(c, bot - h, bot, [
		[0, '#ffe07a'],
		[0.5, '#d4a020'],
		[1, '#7a5208']
	]);
	c.beginPath();
	c.moveTo(PILE_X - half, bot);
	c.quadraticCurveTo(PILE_X - half * 0.85, bot - h, PILE_X - 40, bot - h);
	c.lineTo(PILE_X + 40, bot - h);
	c.quadraticCurveTo(PILE_X + half * 0.85, bot - h, PILE_X + half, bot);
	c.closePath();
	c.fill();
	// coins and bars on it
	const n = Math.round(14 + pile * 40);
	for (let i = 0; i < n; i++) {
		const u = rnd(i * 3 + 1) * 2 - 1;
		const v = rnd(i * 5 + 2);
		const edge = 1 - Math.abs(u) ** 2;
		const x = PILE_X + u * half * 0.9;
		const y = bot - v * h * edge;
		if (i % 7 === 0) {
			c.fillStyle = '#f0c040';
			c.fillRect(x - 6, y - 3, 12, 5);
			c.fillStyle = '#ffe9a0';
			c.fillRect(x - 5, y - 3, 10, 1);
		} else {
			c.fillStyle = i % 2 ? '#ffd23b' : '#e8b020';
			c.beginPath();
			c.ellipse(x, y, 3.5, 1.6, 0, 0, Math.PI * 2);
			c.fill();
		}
	}
	// sparkles
	for (let i = 0; i < 5; i++) {
		const k = (t * 0.7 + i * 0.37) % 1;
		const a = Math.sin(k * Math.PI);
		const x = PILE_X + (rnd(i + Math.floor(t * 0.7 + i * 0.37) * 9) * 2 - 1) * half * 0.6;
		const y = bot - h * (0.3 + rnd(i * 11) * 0.65);
		c.fillStyle = `rgba(255,255,230,${a})`;
		c.fillRect(x - 0.5, y - 4, 1, 8);
		c.fillRect(x - 4, y - 0.5, 8, 1);
	}
}

export function liveWorkshop(c: Ctx, t: number, d: WsDeco | null, near: boolean) {
	const bot = FLOORS[0];
	// the blueprint glows; brighter when you stand there
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, 1662, bot - 58, near ? 60 : 40, '#3a8cff', near ? 0.3 : 0.16);
	c.restore();
	c.save();
	c.translate(1662, bot - 50);
	c.transform(1, 0, -0.5, 0.3, 0, 0);
	c.strokeStyle = `rgba(160,210,255,${0.55 + 0.25 * Math.sin(t * 2)})`;
	c.strokeRect(-36, -36, 72, 32);
	c.beginPath();
	c.moveTo(-30, -20);
	c.lineTo(10, -20);
	c.lineTo(10, -30);
	c.moveTo(-10, -36);
	c.lineTo(-10, -4);
	c.stroke();
	c.restore();
	// the printer: a sheet of cash rolls out, the counter shows what it holds
	const press = lv(d, 'press');
	if (press) {
		const w = press >= 3 ? 66 : 54;
		const x = 1508;
		const k = (t * 0.8) % 1;
		c.fillStyle = '#7ac46a';
		c.fillRect(x + 10, bot - 40 + k * 12, w - 20, 4);
		c.fillStyle = '#2a5a20';
		c.fillRect(x + w / 2 - 3, bot - 39 + k * 12, 6, 2);
		c.font = '900 10px "Bahnschrift", monospace';
		c.textAlign = 'center';
		c.fillStyle = '#5dff7a';
		c.fillText(`$${(d?.press ?? 0).toLocaleString('en-US')}`, x + w / 2, bot - 52);
		c.textAlign = 'left';
		const sa = t * 3;
		c.strokeStyle = '#8a9098';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(x + w / 2, bot - 18);
		c.lineTo(x + w / 2 + Math.cos(sa) * 7, bot - 18 + Math.sin(sa) * 7);
		c.stroke();
		c.lineWidth = 1;
		if ((d?.press ?? 0) > 0) glow(c, x + w / 2, bot - 55, 20, '#5dff7a', 0.15 + 0.1 * Math.sin(t * 4));
	}
	// the neon sign over the bench
	if (d?.neon) neonSign(c, 1662, 60, t, d.neon);
	if (has(d, 'lx-arcade')) {
		const x = 1742;
		const ph = Math.floor(t * 3) % 4;
		c.fillStyle = ['#0a1a3a', '#1a0a2a', '#0a2a1a', '#2a1a0a'][ph];
		c.fillRect(x + 6, bot - 78, 30, 24);
		c.fillStyle = '#ffcf40';
		c.fillRect(x + 8 + ((t * 20) % 24), bot - 64, 4, 4);
		c.fillStyle = '#ff3bd0';
		c.fillRect(x + 26 - ((t * 14) % 18), bot - 72, 3, 3);
		glow(c, x + 21, bot - 66, 22, '#ff3bd0', 0.12);
	}
	if (has(d, 'lx-jukebox')) {
		const x = 1812;
		const hue = (t * 60) % 360;
		c.fillStyle = `hsla(${hue},90%,60%,0.55)`;
		round(c, x - 13, bot - 60, 26, 24, 10);
		c.fill();
		for (let i = 0; i < 3; i++) {
			const k = (t * 0.5 + i / 3) % 1;
			c.fillStyle = `hsla(${(hue + i * 90) % 360},90%,70%,${1 - k})`;
			c.font = '12px sans-serif';
			c.fillText('♪', x + 10 + k * 18 + Math.sin(t * 3 + i) * 4, bot - 74 - k * 40);
		}
	}
	if (has(d, 'mhb-truck')) {
		for (let i = 0; i < 3; i++) {
			const k = (t * 0.4 + i / 3) % 1;
			c.fillStyle = `rgba(230,230,230,${0.25 * (1 - k)})`;
			c.beginPath();
			c.arc(1960 + i * 8 + Math.sin(t + i) * 3, bot - 64 - k * 30, 3 + k * 5, 0, Math.PI * 2);
			c.fill();
		}
	}
	if (has(d, 'lx-chandelier')) chandelier(c, 1880, t);
	if (lv(d, 'vault')) {
		goldPile(c, d?.pile ?? 0, t);
		if (has(d, 'lx-statue')) {
			c.save();
			c.globalCompositeOperation = 'lighter';
			glow(c, 2185, bot - 90, 60, '#ffcf40', 0.14 + 0.05 * Math.sin(t * 1.5));
			c.restore();
		}
	}
}

function neonSign(c: Ctx, x: number, y: number, t: number, id: string) {
	const flick = Math.sin(t * 17) > 0.96 ? 0.4 : 1;
	const col = id === 'ne-pink' ? '#ff4fd0' : id === 'ne-gold' ? '#ffcf40' : id === 'ne-green' ? '#5dff7a' : id === 'mhb-neon' ? '#ffb43a' : `hsl(${(t * 90) % 360},100%,60%)`;
	c.save();
	c.globalAlpha = flick;
	if (id === 'mhb-neon') {
		c.shadowColor = '#ff8a1a';
		c.shadowBlur = 12;
		c.strokeStyle = '#ffb43a';
		c.lineWidth = 2.5;
		c.beginPath();
		c.ellipse(x, y - 4, 26, 12, 0, Math.PI, 0);
		c.stroke();
		c.strokeStyle = '#5dff7a';
		c.beginPath();
		c.moveTo(x - 26, y + 1);
		c.lineTo(x + 26, y + 1);
		c.stroke();
		c.strokeStyle = '#ff6a3a';
		c.beginPath();
		c.moveTo(x - 24, y + 6);
		c.lineTo(x + 24, y + 6);
		c.stroke();
		c.strokeStyle = '#ffb43a';
		c.beginPath();
		c.moveTo(x - 24, y + 11);
		c.quadraticCurveTo(x, y + 16, x + 24, y + 11);
		c.stroke();
	} else {
		c.font = '900 20px "Bahnschrift", "Arial Narrow", sans-serif';
		c.textAlign = 'center';
		c.shadowColor = col;
		c.shadowBlur = 14;
		c.strokeStyle = col;
		c.lineWidth = 1.5;
		c.strokeText('ABSCAR HQ', x, y + 8);
		c.fillStyle = 'rgba(255,255,255,0.85)';
		c.fillText('ABSCAR HQ', x, y + 8);
		c.textAlign = 'left';
	}
	c.restore();
}

function chandelier(c: Ctx, x: number, t: number) {
	const top = CEILS[0];
	c.strokeStyle = '#8a6a20';
	c.beginPath();
	c.moveTo(x, top);
	c.lineTo(x, top + 22);
	c.stroke();
	c.fillStyle = '#d4a520';
	c.beginPath();
	c.ellipse(x, top + 30, 34, 7, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ffe07a';
	c.fillRect(x - 34, top + 29, 68, 1.5);
	for (let i = 0; i < 7; i++) {
		const dx = -30 + i * 10;
		c.fillStyle = 'rgba(220,240,255,0.85)';
		c.beginPath();
		c.moveTo(x + dx, top + 34);
		c.lineTo(x + dx + 3, top + 44);
		c.lineTo(x + dx, top + 50);
		c.lineTo(x + dx - 3, top + 44);
		c.fill();
		const a = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
		c.fillStyle = `rgba(255,255,255,${a})`;
		c.fillRect(x + dx - 0.5, top + 42, 1, 3);
	}
	for (const dx of [-24, 0, 24]) {
		c.fillStyle = '#fff3c8';
		c.fillRect(x + dx - 1.5, top + 18, 3, 6);
		glow(c, x + dx, top + 18, 14, '#ffd27a', 0.35);
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// the upgrades + showpieces in the other rooms

export function stillRoomExtras(c: Ctx, r: Room, d: WsDeco | null) {
	if (!d) return;
	const bot = FLOORS[r.floor];
	switch (r.id) {
		case 'locker': {
			if (has(d, 'lx-poster')) {
				// two squad posters over the lockers
				for (const [x, col, txt] of [
					[196, '#1a3a6a', 'SQUAD'],
					[300, '#5a1a3a', 'NO.1']
				] as const) {
					box(c, x, 62, 40, 50, '#120e0a', '#3a2a1a');
					c.fillStyle = grad(c, 64, 110, [
						[0, col],
						[1, '#0a0806']
					]);
					c.fillRect(x + 3, 65, 34, 44);
					c.fillStyle = '#d8d0c0';
					c.beginPath();
					c.arc(x + 20, 80, 7, 0, Math.PI * 2);
					c.fill();
					c.fillRect(x + 12, 88, 16, 12);
					stencil(c, txt, x + 20, 107, 7, '#ffcf7a', 'center');
				}
			}
			break;
		}
		case 'war': {
			const n = lv(d, 'up-war');
			if (n) {
				// the bounty board under the clock
				const x = 884;
				box(c, x, 74, 70, 56, n >= 2 ? '#06140c' : '#6a4a2a', n >= 2 ? '#5dff7a' : '#3a2a14');
				stencil(c, 'BOUNTY', x + 35, 84, 8, n >= 2 ? '#5dff7a' : '#ffe8b0', 'center');
				for (let i = 0; i < 2 + n; i++) {
					const px = x + 6 + (i % 3) * 21;
					const py = 90 + Math.floor(i / 3) * 18;
					c.fillStyle = n >= 2 ? 'rgba(93,255,122,0.3)' : '#e8dcc0';
					c.fillRect(px, py, 17, 14);
					c.fillStyle = n >= 2 ? '#5dff7a' : '#b8261a';
					c.fillRect(px + 7, py + 1, 3, 3);
					c.fillStyle = 'rgba(0,0,0,0.4)';
					c.fillRect(px + 3, py + 8, 11, 1);
				}
			}
			if (has(d, 'lx-aquarium')) {
				const x = 860;
				c.fillStyle = '#1a1c1f';
				c.fillRect(x - 3, 150, 96, bot - 150);
				c.fillStyle = grad(c, 156, bot - 18, [
					[0, '#1a6a9a'],
					[1, '#062a44']
				]);
				c.fillRect(x, 156, 90, bot - 174);
				c.fillStyle = '#c8b070';
				c.fillRect(x, bot - 26, 90, 8);
				for (let i = 0; i < 4; i++) {
					c.fillStyle = '#2a8a3a';
					c.fillRect(x + 10 + i * 22, bot - 46 + (i % 2) * 8, 3, 20 - (i % 2) * 8);
				}
				c.fillStyle = '#2a2e34';
				c.fillRect(x - 3, bot - 18, 96, 18);
			}
			break;
		}
		case 'armory': {
			const n = lv(d, 'up-armory');
			if (n) {
				// a knife wall over the ammo crates
				const x = 300;
				const glass = n >= 2;
				box(c, x, 330, 106, 80, n >= 3 ? '#0a0a0c' : glass ? '#14202a' : '#4a3a28', n >= 3 ? '#ff3b2f' : glass ? '#7ac8e8' : '#2a2014');
				const k = 3 + n * 3;
				for (let i = 0; i < k; i++) {
					const kx = x + 10 + (i % 6) * 16;
					const ky = 340 + Math.floor(i / 6) * 22;
					c.fillStyle = '#c8ccd2';
					c.beginPath();
					c.moveTo(kx, ky);
					c.lineTo(kx + 3, ky);
					c.lineTo(kx + 1.5, ky + 12);
					c.fill();
					c.fillStyle = '#3a2a1a';
					c.fillRect(kx, ky - 6, 3, 6);
				}
				if (glass) {
					c.fillStyle = 'rgba(160,220,255,0.08)';
					c.fillRect(x + 2, 332, 102, 76);
				}
				stencil(c, 'KNIVES', x + 53, 406, 7, n >= 3 ? '#ff6a5a' : '#ffb060', 'center');
			}
			break;
		}
		case 'lab': {
			const n = lv(d, 'up-lab');
			for (let i = 0; i < n; i++) {
				// server racks with cash counters
				const x = 500 + i * 30;
				box(c, x, 392, 26, bot - 392, '#0c1618', '#2a4a4c');
				for (let y = 398; y < bot - 6; y += 8) {
					c.fillStyle = '#1a2a2c';
					c.fillRect(x + 3, y, 20, 5);
				}
			}
			if (has(d, 'mhb-fountain')) {
				const x = 620;
				box(c, x, bot - 60, 36, 60, '#b8261a', '#5a0e0a');
				c.fillStyle = '#e8e0d0';
				c.fillRect(x + 3, bot - 56, 30, 14);
				stencil(c, 'SODA', x + 18, bot - 46, 8, '#b8261a', 'center');
				for (let i = 0; i < 3; i++) {
					c.fillStyle = '#3a3a3a';
					c.fillRect(x + 7 + i * 9, bot - 38, 4, 6);
				}
				c.fillStyle = '#1a0a08';
				c.fillRect(x + 3, bot - 24, 30, 12);
			}
			break;
		}
		case 'sim': {
			const n = lv(d, 'up-sim');
			for (let i = 0; i < n; i++) {
				const x = i === 0 ? 1462 : i === 1 ? 2300 : 1820;
				const y = i === 2 ? 330 : 322;
				c.fillStyle = '#03101a';
				c.fillRect(x, y, 70, 46);
				c.strokeStyle = '#3cdcff';
				c.strokeRect(x + 0.5, y + 0.5, 69, 45);
				c.fillStyle = 'rgba(60,220,255,0.3)';
				for (let k = 0; k < 4; k++) c.fillRect(x + 6, y + 8 + k * 9, 30 + rnd(i * 9 + k) * 30, 3);
			}
			break;
		}
		case 'heli': {
			// the comms upgrade: a dish on a bracket by the helipad door, bigger every level
			const n = lv(d, 'up-comms');
			if (n) {
				const x = 984;
				const y = 96;
				const s = 0.6 + n * 0.25;
				c.fillStyle = '#3a3e44';
				c.fillRect(960, y + 4, x - 960, 4);
				c.fillRect(x - 2, y - 10 * s, 4, 12 * s + 4);
				c.fillStyle = grad(c, y - 30 * s, y, [
					[0, '#e8ecf0'],
					[1, '#8a9098']
				]);
				c.beginPath();
				c.ellipse(x + 4, y - 14 * s, 20 * s, 9 * s, -0.6, 0, Math.PI);
				c.fill();
				c.strokeStyle = '#5a6068';
				c.beginPath();
				c.moveTo(x + 4, y - 14 * s);
				c.lineTo(x + 16 * s, y - 30 * s);
				c.stroke();
			}
			if (has(d, 'mhb-sign')) {
				c.fillStyle = '#3a3e44';
				c.fillRect(1398, 66, 42, 4);
				c.fillRect(1398, 66, 3, 12);
			}
			break;
		}
	}
}

export function liveRoomExtras(c: Ctx, r: Room, t: number, d: WsDeco | null) {
	if (!d) return;
	const bot = FLOORS[r.floor];
	switch (r.id) {
		case 'war': {
			if (has(d, 'lx-aquarium')) {
				const x = 860;
				// two sharks swim back and forth, bubbles rise
				for (let i = 0; i < 2; i++) {
					const k = (Math.sin(t * (0.35 + i * 0.12) + i * 2) + 1) / 2;
					const dir = Math.cos(t * (0.35 + i * 0.12) + i * 2) > 0 ? 1 : -1;
					const sx = x + 14 + k * 62;
					const sy = 178 + i * 22 + Math.sin(t * 1.3 + i) * 3;
					c.save();
					c.translate(sx, sy);
					c.scale(dir, 1);
					c.fillStyle = '#7a8a98';
					c.beginPath();
					c.ellipse(0, 0, 13, 4, 0, 0, Math.PI * 2);
					c.fill();
					c.beginPath();
					c.moveTo(-2, -3);
					c.lineTo(2, -9);
					c.lineTo(5, -3);
					c.fill();
					c.beginPath();
					c.moveTo(-12, 0);
					c.lineTo(-18, -5 + Math.sin(t * 8) * 1.5);
					c.lineTo(-18, 5 + Math.sin(t * 8) * 1.5);
					c.fill();
					c.fillStyle = '#e8e8e8';
					c.fillRect(2, 1, 9, 1.5);
					c.fillStyle = '#000';
					c.fillRect(8, -1.5, 1.5, 1.5);
					c.restore();
				}
				for (let i = 0; i < 6; i++) {
					const k = (t * 0.3 + i / 6) % 1;
					c.fillStyle = 'rgba(200,240,255,0.5)';
					c.beginPath();
					c.arc(x + 12 + i * 13, bot - 30 - k * 60, 1.5, 0, Math.PI * 2);
					c.fill();
				}
			}
			break;
		}
		case 'heli': {
			if (has(d, 'lx-tub')) {
				const x = 1000;
				c.fillStyle = '#5a3a24';
				round(c, x - 32, bot - 28, 64, 28, 6);
				c.fill();
				c.fillStyle = '#3ac8e8';
				c.beginPath();
				c.ellipse(x, bot - 26, 28, 4, 0, 0, Math.PI * 2);
				c.fill();
				for (let i = 0; i < 6; i++) {
					const k = (t * 0.8 + i / 6) % 1;
					c.fillStyle = `rgba(230,250,255,${0.7 * (1 - k)})`;
					c.beginPath();
					c.arc(x - 20 + i * 8, bot - 28 - k * 10, 1.5 + k * 1.5, 0, Math.PI * 2);
					c.fill();
				}
				for (let i = 0; i < 3; i++) {
					const k = (t * 0.25 + i / 3) % 1;
					c.fillStyle = `rgba(255,255,255,${0.15 * (1 - k)})`;
					c.beginPath();
					c.arc(x - 10 + i * 10 + Math.sin(t + i) * 4, bot - 36 - k * 34, 5 + k * 6, 0, Math.PI * 2);
					c.fill();
				}
			}
			if (has(d, 'mhb-sign')) {
				// a burger turning on its bracket off the workshop wall
				const s = Math.cos(t * 1.6);
				c.save();
				c.translate(1399, 92);
				c.scale(Math.max(0.12, Math.abs(s)), 1);
				burgerIcon(c, 0, 0, 1.5);
				c.restore();
				glow(c, 1399, 92, 30, '#ffb43a', 0.14);
			}
			if (has(d, 'mhb-grill')) {
				const x = 1102;
				c.fillStyle = '#1a1a1a';
				c.beginPath();
				c.ellipse(x, bot - 30, 14, 9, 0, 0, Math.PI);
				c.fill();
				c.fillStyle = '#3a3a3a';
				c.fillRect(x - 15, bot - 31, 30, 2);
				c.fillRect(x - 10, bot - 22, 2, 22);
				c.fillRect(x + 8, bot - 22, 2, 22);
				c.fillStyle = '#6a3418';
				for (let i = 0; i < 3; i++) {
					round(c, x - 11 + i * 8, bot - 35, 7, 3, 1);
					c.fill();
				}
				glow(c, x, bot - 31, 14, '#ff6a1a', 0.3 + 0.15 * Math.sin(t * 9));
				for (let i = 0; i < 4; i++) {
					const k = (t * 0.5 + i / 4) % 1;
					c.fillStyle = `rgba(200,200,200,${0.3 * (1 - k)})`;
					c.beginPath();
					c.arc(x - 6 + i * 4 + Math.sin(t * 2 + i) * 4, bot - 40 - k * 40, 3 + k * 7, 0, Math.PI * 2);
					c.fill();
				}
			}
			break;
		}
		case 'lab': {
			const n = lv(d, 'up-lab');
			for (let i = 0; i < n; i++)
				for (let y = 400, j = 0; y < bot - 6; y += 8, j++) {
					const on = Math.sin(t * (3 + j) + i * 2 + j) > 0.2;
					c.fillStyle = on ? (j % 3 ? '#5dff7a' : '#ffcf40') : '#14301a';
					c.fillRect(500 + i * 30 + 20, y + 1, 2, 2);
				}
			break;
		}
		case 'sim': {
			if (lv(d, 'up-sim') >= 3) {
				c.save();
				c.globalCompositeOperation = 'lighter';
				const a = 0.08 + 0.05 * Math.sin(t * 2);
				c.strokeStyle = `rgba(60,220,255,${a * 4})`;
				for (let i = 0; i < 3; i++) {
					c.beginPath();
					c.ellipse(2050, 300 + i * 4, 120 + i * 30 + Math.sin(t + i) * 6, 6, 0, 0, Math.PI * 2);
					c.stroke();
				}
				c.restore();
			}
			break;
		}

	}
}

/** the helicopter's paint: the helipad upgrade, or solid gold */
export function heliPaint(d: WsDeco | null): { body: string; pods: boolean; gold: boolean; stripe: string | null; plates: boolean } {
	if (has(d, 'lx-jet')) return { body: '#c8a030', pods: true, gold: true, stripe: '#fff3c8', plates: false };
	const n = lv(d, 'up-heli');
	if (n >= 3) return { body: '#1c1f25', pods: true, gold: false, stripe: '#ff3b2f', plates: false };
	if (n >= 2) return { body: '#4a5058', pods: true, gold: false, stripe: null, plates: false };
	return { body: '#3a4630', pods: false, gold: false, stripe: null, plates: n >= 1 };
}

// ---------------------------------------------------------------------------------------------------------------------
// the squad mates on their bunks, the pet, the light modes

/** where mates stand (feet x, floor) */
export const MATE_SPOTS: { x: number; f: 0 | 1 }[] = [
	{ x: 398, f: 0 },
	{ x: 580, f: 0 },
	{ x: 395, f: 1 },
	{ x: 1305, f: 1 },
	{ x: 615, f: 1 },
	{ x: 1160, f: 0 },
	{ x: 1890, f: 0 }
];

export function drawMates(c: Ctx, hq: Hq, mates: HqMate[], t: number, vis: (x0: number, x1: number, y0: number, y1: number) => boolean) {
	const p = hq.p;
	const pf = floorOf(p.y);
	mates.slice(0, MATE_SPOTS.length).forEach((m, i) => {
		const s = MATE_SPOTS[i];
		const y = FLOORS[s.f];
		if (!vis(s.x - 40, s.x + 40, y - 140, y + 4)) return;
		const near = pf === s.f && Math.abs(p.x - s.x) < 80;
		const facing: 1 | -1 = p.x >= s.x || pf !== s.f ? 1 : -1;
		// idle: a small bob and now and then a look round
		const look = pf === s.f ? facing : Math.sin(t * 0.4 + i * 3) > 0 ? 1 : -1;
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.beginPath();
		c.ellipse(s.x, y, 16, 3.5, 0, 0, Math.PI * 2);
		c.fill();
		paintFigure(c, m.look, s.x, y, 0.92, { facing: look, aim: look > 0 ? 0.9 + Math.sin(t + i) * 0.05 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: t + i * 1.7 }, 11 + i, null);
		// the name over the head, a line when you come near
		c.font = '900 8px "Bahnschrift", "Arial Narrow", sans-serif';
		c.textAlign = 'center';
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillText(m.name.toUpperCase(), s.x + 0.5, y - 98.5);
		c.fillStyle = '#c8f0b0';
		c.fillText(m.name.toUpperCase(), s.x, y - 99);
		if (near) {
			c.font = '700 9px system-ui, sans-serif';
			const w = Math.min(190, c.measureText(m.line).width + 14);
			const bx = Math.max(s.x - w / 2, 4);
			round(c, bx, y - 128, w, 18, 6);
			c.fillStyle = 'rgba(250,250,240,0.95)';
			c.fill();
			c.beginPath();
			c.moveTo(s.x - 4, y - 110);
			c.lineTo(s.x + 4, y - 110);
			c.lineTo(s.x, y - 104);
			c.fill();
			c.fillStyle = '#1a1a14';
			c.fillText(m.line, bx + w / 2, y - 116, w - 10);
		}
		c.textAlign = 'left';
	});
}

let petX = 0;
let petAt = 0;
export function drawPet(c: Ctx, hq: Hq, t: number, d: WsDeco | null) {
	const id = d?.pet;
	if (!id) return;
	const p = hq.p;
	const fy = FLOORS[floorOf(p.y)];
	const want = p.x - p.facing * 34;
	const dt = petAt ? Math.min(0.05, Math.max(0, t - petAt)) : 0;
	petAt = t;
	if (!petX || Math.abs(want - petX) > 400) petX = want;
	petX += (want - petX) * Math.min(1, dt * 4);
	const moving = Math.abs(want - petX) > 3;
	const dir = want > petX ? 1 : p.facing;
	const hop = moving ? Math.abs(Math.sin(t * 12)) * 3 : 0;
	c.save();
	if (id === 'pet-drone') {
		const y = p.y - 112 + Math.sin(t * 3) * 4;
		c.translate(petX, y);
		c.fillStyle = '#2a2e34';
		round(c, -10, -4, 20, 8, 3);
		c.fill();
		c.fillStyle = '#5dff7a';
		c.fillRect(dir > 0 ? 5 : -7, -1, 2, 2);
		const w = 8 * Math.abs(Math.cos(t * 30));
		c.fillStyle = 'rgba(200,210,220,0.6)';
		c.fillRect(-14 - w, -7, w * 2, 1.5);
		c.fillRect(14 - w, -7, w * 2, 1.5);
		c.fillStyle = '#3a3e44';
		c.fillRect(-15, -7, 2, 4);
		c.fillRect(13, -7, 2, 4);
		glow(c, 0, 10, 10, '#5dff7a', 0.15);
	} else {
		c.translate(petX, fy - hop);
		c.scale(dir, 1);
		c.fillStyle = 'rgba(0,0,0,0.35)';
		c.beginPath();
		c.ellipse(0, hop, 11, 2.5, 0, 0, Math.PI * 2);
		c.fill();
		if (id === 'mhb-pet') {
			burgerIcon(c, 0, -12, 1);
			c.fillStyle = '#fff';
			c.beginPath();
			c.arc(3, -16, 2.2, 0, Math.PI * 2);
			c.arc(-3, -16, 2.2, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#000';
			c.fillRect(3.5, -16.5, 1.2, 1.2);
			c.fillRect(-2.5, -16.5, 1.2, 1.2);
			c.fillStyle = '#d08a30';
			const st = moving ? Math.sin(t * 12) * 2 : 0;
			c.fillRect(-5 + st, -4, 2, 4);
			c.fillRect(3 - st, -4, 2, 4);
		} else {
			const cat = id === 'pet-cat';
			const fur = cat ? '#3a3a40' : '#a0703a';
			const st = moving ? Math.sin(t * 12) * 2 : 0;
			c.fillStyle = fur;
			// legs, body, head, tail
			c.fillRect(-8 + st, -6, 2.5, 6);
			c.fillRect(5 - st, -6, 2.5, 6);
			round(c, -10, -14, 20, 9, 4);
			c.fill();
			c.beginPath();
			c.arc(11, -16, 5.5, 0, Math.PI * 2);
			c.fill();
			if (cat) {
				c.beginPath();
				c.moveTo(8, -20);
				c.lineTo(9, -25);
				c.lineTo(12, -21);
				c.moveTo(12, -21);
				c.lineTo(15, -25);
				c.lineTo(15, -19);
				c.fill();
				c.strokeStyle = fur;
				c.lineWidth = 2;
				c.beginPath();
				c.moveTo(-10, -11);
				c.quadraticCurveTo(-18, -14, -16, -24 + Math.sin(t * 3) * 2);
				c.stroke();
				c.fillStyle = '#9dff2e';
				c.fillRect(12, -17.5, 1.5, 1.5);
			} else {
				c.fillStyle = '#6a4420';
				c.beginPath();
				c.ellipse(9, -17, 2.2, 5, 0.3, 0, Math.PI * 2);
				c.fill();
				c.fillStyle = '#2a1a0a';
				c.fillRect(15.5, -16, 2, 2);
				c.fillRect(12, -18, 1.5, 1.5);
				c.strokeStyle = fur;
				c.lineWidth = 2;
				c.beginPath();
				c.moveTo(-10, -12);
				c.lineTo(-15, -17 + Math.sin(t * 14) * 3);
				c.stroke();
			}
			c.lineWidth = 1;
		}
	}
	c.restore();
}

/** night / red alert / disco over the whole view */
export function lightMode(c: Ctx, t: number, d: WsDeco | null, view: { x: number; y: number; w: number; h: number }) {
	const id = d?.light;
	if (!id) return;
	c.save();
	if (id === 'li-night') {
		c.fillStyle = 'rgba(4,8,30,0.42)';
		c.fillRect(view.x, view.y, view.w, view.h);
	} else if (id === 'li-alarm') {
		const a = 0.1 + 0.1 * Math.max(0, Math.sin(t * 5));
		c.fillStyle = `rgba(255,20,10,${a})`;
		c.fillRect(view.x, view.y, view.w, view.h);
		c.globalCompositeOperation = 'lighter';
		for (let x = 240; x < 2400; x += 480)
			for (const f of [0, 1] as const) {
				const y = CEILS[f] + 8;
				if (x < view.x - 120 || x > view.x + view.w + 120) continue;
				const ang = t * 4 + x;
				const g = c.createRadialGradient(x, y, 0, x, y, 140);
				g.addColorStop(0, 'rgba(255,40,20,0.3)');
				g.addColorStop(1, 'rgba(255,40,20,0)');
				c.fillStyle = g;
				c.beginPath();
				c.moveTo(x, y);
				c.arc(x, y, 140, ang - 0.3, ang + 0.3);
				c.fill();
				c.fillStyle = '#ff3b2f';
				c.fillRect(x - 4, y - 4, 8, 6);
			}
	} else if (id === 'li-disco') {
		c.fillStyle = 'rgba(10,0,20,0.25)';
		c.fillRect(view.x, view.y, view.w, view.h);
		c.globalCompositeOperation = 'lighter';
		for (let i = 0; i < 9; i++) {
			const x = view.x + ((Math.sin(t * (0.5 + i * 0.13) + i * 2) + 1) / 2) * view.w;
			const y = view.y + ((Math.cos(t * (0.4 + i * 0.11) + i) + 1) / 2) * view.h;
			const g = c.createRadialGradient(x, y, 0, x, y, 46);
			g.addColorStop(0, `hsla(${(i * 40 + t * 80) % 360},100%,60%,0.3)`);
			g.addColorStop(1, `hsla(${(i * 40 + t * 80) % 360},100%,60%,0)`);
			c.fillStyle = g;
			c.fillRect(x - 46, y - 46, 92, 92);
		}
	}
	c.restore();
}

/** Abscar in solid gold, for the statue */
export function goldLookOf(base: Look): Look {
	const g = '#d4a52a';
	return { ...base, skin: '#e0b440', top: g, vest: '#b8881a', pouch: '#9a7010', accent: '#fff0a0', pants: g, knee: '#e8c050', boot: '#a87a14', glove: '#c8981e', forearm: base.forearm ? '#e8c050' : undefined, camo: undefined, cape: base.cape ? '#c8981e' : undefined };
}


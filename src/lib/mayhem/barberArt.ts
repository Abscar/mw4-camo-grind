/**
 * Draws the HQ Barbershop (2026-11-29, the user: "en liten barbershop i headquartersen … så kan man gå in och göra
 * allting", outfit.ts) on the HQ canvas: the room at the far end of the basement, past the gym. A checkered floor tile
 * wainscot, a barber chair in front of a big bulb-lit mirror (the station), a spinning barber pole, a neon sign with
 * scissors, a shelf of mannequin heads wearing the cuts, a glass case of the bling you can buy and a waiting bench.
 * Our own drawings, no brand logos. hqRender.ts calls stillBarber (into its cached room picture) and liveBarber every frame.
 */
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';

type Ctx = CanvasRenderingContext2D;

const R = ROOM_BY_ID.get('barber')!;
const X0 = R.x0;
const X1 = R.x1;
const TOP = CEILS[1];
const BOT = FLOORS[1];
/** the barber chair (the station) */
const CHAIR = R.sx;
const POLE_X = X0 + 46;
const SIGN_X = X0 + 150;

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
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}
function stencil(c: Ctx, text: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left') {
	c.font = `900 ${size}px "Bahnschrift", "Arial Narrow", sans-serif`;
	c.textAlign = align;
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}

/** a mannequin head on the shelf wearing a cut: 0 mohawk, 1 afro, 2 flat-top, 3 bun */
function mannequin(c: Ctx, x: number, y: number, kind: number) {
	c.fillStyle = '#d8cbb8';
	c.beginPath();
	c.ellipse(x, y - 8, 6, 7, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#b8a890';
	c.fillRect(x - 2.4, y - 2, 4.8, 3);
	rr(c, x - 6, y + 1, 12, 3, 1);
	c.fill();
	const hairCol = ['#d8322b', '#2a1a10', '#f2c02a', '#3a2414'][kind];
	c.fillStyle = hairCol;
	c.beginPath();
	if (kind === 0) {
		c.moveTo(x - 4, y - 12);
		for (const [dx, dy] of [[-3, -22], [-1, -14], [1, -23], [3, -14], [5, -21], [5, -11]] as const) c.lineTo(x + dx, y + dy);
		c.closePath();
	} else if (kind === 1) c.ellipse(x, y - 12, 9, 7.5, 0, Math.PI * 0.95, Math.PI * 2.05);
	else if (kind === 2) c.rect(x - 6, y - 21, 12, 9);
	else {
		c.ellipse(x, y - 12, 6.4, 4, 0, Math.PI, Math.PI * 2);
		c.moveTo(x + 3.4, y - 18);
		c.ellipse(x, y - 18, 3.4, 3, 0, 0, Math.PI * 2);
	}
	c.fill();
}

// ---------------------------------------------------------------------------------------------------------------------
// the still room (drawn once into the cached picture)

export function stillBarber(c: Ctx) {
	const rw = X1 - X0;
	// upper wall: deep teal with thin gold pinstripes
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#14302e'],
		[1, '#0b1a19']
	]);
	c.fillRect(X0, TOP, rw, BOT - TOP);
	c.fillStyle = 'rgba(242,192,42,0.07)';
	for (let x = X0 + 8; x < X1; x += 16) c.fillRect(x, TOP, 1, BOT - TOP - 70);
	// checkered tile wainscot + a chrome rail
	const tH = 70;
	for (let y = BOT - tH, row = 0; y < BOT; y += 10, row++)
		for (let x = X0, col = 0; x < X1; x += 10, col++) {
			c.fillStyle = (row + col) % 2 ? '#e8e4da' : '#16181a';
			c.fillRect(x, y, 10, 10);
		}
	c.fillStyle = 'rgba(0,0,0,0.25)';
	c.fillRect(X0, BOT - tH, rw, tH);
	c.fillStyle = grad(c, BOT - tH - 4, BOT - tH, [
		[0, '#e6eaee'],
		[1, '#8a9098']
	]);
	c.fillRect(X0, BOT - tH - 4, rw, 4);

	// the big mirror behind the chair, framed in gold with bulbs round it (the bulbs glow in liveBarber)
	const mx = CHAIR - 50, my = TOP + 44, mw = 100, mh = 104;
	rr(c, mx - 7, my - 7, mw + 14, mh + 14, 6);
	c.fillStyle = '#7a5a1a';
	c.fill();
	rr(c, mx - 4, my - 4, mw + 8, mh + 8, 4);
	c.fillStyle = '#c9a23a';
	c.fill();
	c.fillStyle = grad(c, my, my + mh, [
		[0, '#5a7a86'],
		[0.5, '#2c4048'],
		[1, '#1a262c']
	]);
	c.fillRect(mx, my, mw, mh);
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.beginPath();
	c.moveTo(mx + 14, my);
	c.lineTo(mx + 36, my);
	c.lineTo(mx + 6, my + mh);
	c.lineTo(mx - 0, my + mh);
	c.lineTo(mx, my + 30);
	c.closePath();
	c.fill();
	// the counter under the mirror: clippers, a comb jar, bottles, a towel stack
	c.fillStyle = grad(c, BOT - 74, BOT - 66, [
		[0, '#e8e4da'],
		[1, '#9a968c']
	]);
	c.fillRect(CHAIR - 70, BOT - 74, 140, 8);
	c.fillStyle = '#3a2a1e';
	c.fillRect(CHAIR - 66, BOT - 66, 132, 6);
	for (const [bx, h, col] of [[CHAIR - 60, 16, '#3a8a5a'], [CHAIR - 50, 20, '#d8322b'], [CHAIR - 41, 13, '#3a78ac'], [CHAIR + 40, 18, '#f2c02a'], [CHAIR + 50, 14, '#7a2ab8']] as const) {
		rr(c, bx, BOT - 74 - h, 7, h, 1.5);
		c.fillStyle = col;
		c.fill();
		c.fillStyle = '#1a1a1a';
		c.fillRect(bx + 2, BOT - 77 - h, 3, 3);
		c.fillStyle = 'rgba(255,255,255,0.3)';
		c.fillRect(bx + 1, BOT - 72 - h, 1.2, h - 4);
	}
	// comb jar (blue disinfectant) with combs sticking out
	rr(c, CHAIR + 14, BOT - 92, 12, 18, 2);
	c.fillStyle = 'rgba(60,170,230,0.55)';
	c.fill();
	c.fillStyle = '#1a1a1a';
	for (let i = 0; i < 3; i++) c.fillRect(CHAIR + 15 + i * 3.6, BOT - 100 + i, 1.6, 14);
	// clippers on the counter
	rr(c, CHAIR - 26, BOT - 80, 18, 6, 2.4);
	c.fillStyle = '#2a2a30';
	c.fill();
	c.fillStyle = '#c8ccd2';
	c.fillRect(CHAIR - 28, BOT - 79, 3, 4);
	// towel stack
	for (let i = 0; i < 3; i++) {
		rr(c, CHAIR - 6 - i, BOT - 78 - i * 4, 16, 4, 1.6);
		c.fillStyle = i % 2 ? '#f4f1ea' : '#d8322b';
		c.fill();
	}

	// the barber chair (the station): a red leather seat on a chrome pump base
	const cy = BOT;
	c.fillStyle = grad(c, cy - 8, cy, [
		[0, '#e6eaee'],
		[1, '#6a7078']
	]);
	c.beginPath();
	c.ellipse(CHAIR, cy - 2, 22, 4, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = hgrad(c, CHAIR - 5, CHAIR + 5, [
		[0, '#8a9098'],
		[0.5, '#f4f6f8'],
		[1, '#6a7078']
	]);
	c.fillRect(CHAIR - 5, cy - 30, 10, 28);
	// foot rest
	c.fillStyle = '#c8ccd2';
	c.fillRect(CHAIR + 18, cy - 16, 18, 3);
	c.fillRect(CHAIR + 18, cy - 28, 3, 14);
	// seat + back + arm rests
	rr(c, CHAIR - 22, cy - 44, 44, 14, 5);
	c.fillStyle = grad(c, cy - 44, cy - 30, [
		[0, '#e04a3a'],
		[1, '#8a1a14']
	]);
	c.fill();
	rr(c, CHAIR - 26, cy - 92, 14, 52, 6);
	c.fill();
	rr(c, CHAIR - 24, cy - 104, 10, 12, 4);
	c.fillStyle = '#8a1a14';
	c.fill();
	c.fillStyle = '#c8ccd2';
	c.fillRect(CHAIR - 18, cy - 50, 34, 3);
	c.fillRect(CHAIR + 14, cy - 50, 3, 8);
	// tufting buttons
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (const [bx, by] of [[-19, -80], [-19, -66], [-19, -52], [-10, -37], [4, -37]] as const) {
		c.beginPath();
		c.arc(CHAIR + bx, cy + by, 1.2, 0, Math.PI * 2);
		c.fill();
	}

	// the shelf of mannequin heads on the left wall
	c.fillStyle = '#5a3a22';
	c.fillRect(X0 + 84, TOP + 96, 120, 5);
	c.fillStyle = '#3a2416';
	c.fillRect(X0 + 90, TOP + 101, 4, 8);
	c.fillRect(X0 + 194, TOP + 101, 4, 8);
	for (let i = 0; i < 4; i++) mannequin(c, X0 + 102 + i * 28, TOP + 92, i);

	// the glass case of bling you can buy (chains, a monocle, a top hat), with price tags
	const gx = X0 + 96, gy = BOT - 66, gw = 76, gh = 54;
	c.fillStyle = '#2a1c12';
	c.fillRect(gx - 3, gy + gh, gw + 6, 12);
	c.fillStyle = 'rgba(160,220,255,0.12)';
	c.fillRect(gx, gy, gw, gh);
	c.strokeStyle = 'rgba(200,235,255,0.5)';
	c.lineWidth = 1;
	c.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
	c.fillStyle = 'rgba(255,255,255,0.15)';
	c.fillRect(gx + 4, gy + 2, 3, gh - 4);
	c.fillStyle = '#3a2a1e';
	c.fillRect(gx + 2, gy + gh / 2, gw - 4, 2);
	// a gold chain and an iced chain on the top shelf
	c.strokeStyle = '#f2c02a';
	c.lineWidth = 1.6;
	c.beginPath();
	c.arc(gx + 20, gy + 10, 8, 0.2, Math.PI - 0.2);
	c.stroke();
	c.strokeStyle = '#dff4ff';
	c.beginPath();
	c.arc(gx + 52, gy + 10, 8, 0.2, Math.PI - 0.2);
	c.stroke();
	// a top hat and a monocle on the lower shelf
	c.fillStyle = '#1a1a1e';
	c.fillRect(gx + 14, gy + 34, 12, 14);
	c.fillRect(gx + 9, gy + 47, 22, 3);
	c.fillStyle = '#d8322b';
	c.fillRect(gx + 14, gy + 44, 12, 2);
	c.strokeStyle = '#f2c02a';
	c.lineWidth = 1.2;
	c.beginPath();
	c.arc(gx + 54, gy + 44, 5, 0, Math.PI * 2);
	c.stroke();
	// price tags
	for (const [tx, ty] of [[gx + 24, gy + 20], [gx + 58, gy + 20], [gx + 30, gy + 47], [gx + 62, gy + 47]] as const) {
		c.fillStyle = '#f4f1ea';
		c.fillRect(tx, ty, 9, 5);
		c.fillStyle = '#2a7a2a';
		c.font = 'bold 4px sans-serif';
		c.fillText('$', tx + 3, ty + 4);
	}

	// the waiting bench with a magazine on it (right side)
	c.fillStyle = '#5a3a22';
	c.fillRect(X1 - 92, BOT - 26, 72, 6);
	c.fillStyle = '#3a2416';
	c.fillRect(X1 - 88, BOT - 20, 4, 20);
	c.fillRect(X1 - 28, BOT - 20, 4, 20);
	rr(c, X1 - 92, BOT - 52, 72, 26, 4);
	c.fillStyle = '#8a1a14';
	c.fill();
	c.fillStyle = '#f2c02a';
	c.fillRect(X1 - 66, BOT - 29, 14, 3);
	c.fillStyle = '#3a78ac';
	c.fillRect(X1 - 64, BOT - 30, 10, 1.5);

	// a poster of the cuts (our own little drawings)
	const px = X1 - 84, py = TOP + 50;
	c.fillStyle = '#f4ecd8';
	c.fillRect(px, py, 56, 72);
	c.strokeStyle = '#c9a23a';
	c.lineWidth = 1.5;
	c.strokeRect(px + 0.75, py + 0.75, 54.5, 70.5);
	stencil(c, 'FRESH CUTS', px + 28, py + 11, 7, '#8a1a14', 'center');
	for (let i = 0; i < 4; i++) {
		const hx = px + 15 + (i % 2) * 26, hy = py + 34 + Math.floor(i / 2) * 26;
		c.save();
		c.translate(hx, hy);
		c.scale(0.7, 0.7);
		mannequin(c, 0, 6, i);
		c.restore();
	}

	// the scissors sign's backing board (the neon is in liveBarber)
	rr(c, SIGN_X - 54, TOP + 20, 108, 40, 6);
	c.fillStyle = 'rgba(4,10,10,0.85)';
	c.fill();
	c.strokeStyle = 'rgba(242,192,42,0.35)';
	c.lineWidth = 1;
	c.stroke();

	// the barber pole's caps (the stripes spin in liveBarber)
	c.fillStyle = hgrad(c, POLE_X - 9, POLE_X + 9, [
		[0, '#8a9098'],
		[0.5, '#f4f6f8'],
		[1, '#6a7078']
	]);
	rr(c, POLE_X - 9, TOP + 64, 18, 8, 3);
	c.fill();
	rr(c, POLE_X - 9, TOP + 140, 18, 8, 3);
	c.fill();
	c.beginPath();
	c.arc(POLE_X, TOP + 62, 6, Math.PI, 0);
	c.fill();
	c.fillStyle = '#3a3e44';
	c.fillRect(POLE_X - 2, TOP + 148, 4, 10);
}

// ---------------------------------------------------------------------------------------------------------------------
// the moving parts (every frame)

export function liveBarber(c: Ctx, t: number) {
	// the barber pole: red, white and blue stripes rolling up the glass
	const top = TOP + 72, h = 68, w = 14;
	c.save();
	c.beginPath();
	c.rect(POLE_X - w / 2, top, w, h);
	c.clip();
	c.fillStyle = '#f4f4f4';
	c.fillRect(POLE_X - w / 2, top, w, h);
	const off = (t * 18) % 24;
	for (let y = top - 24 + off - 24; y < top + h + 24; y += 24) {
		for (const [dy, col] of [[0, '#d8322b'], [12, '#2a5ab8']] as const) {
			c.fillStyle = col;
			c.beginPath();
			c.moveTo(POLE_X - w / 2, y + dy + 10);
			c.lineTo(POLE_X + w / 2, y + dy);
			c.lineTo(POLE_X + w / 2, y + dy + 5);
			c.lineTo(POLE_X - w / 2, y + dy + 15);
			c.closePath();
			c.fill();
		}
	}
	c.fillStyle = hgrad(c, POLE_X - w / 2, POLE_X + w / 2, [
		[0, 'rgba(0,0,0,0.35)'],
		[0.35, 'rgba(255,255,255,0.35)'],
		[1, 'rgba(0,0,0,0.4)']
	]);
	c.fillRect(POLE_X - w / 2, top, w, h);
	c.restore();

	// the neon sign: scissors that snip, and the words, with a flicker now and then
	const flick = Math.sin(t * 23) > 0.96 ? 0.35 : 1;
	c.save();
	c.globalAlpha = flick;
	c.shadowColor = '#ff4fa8';
	c.shadowBlur = 8;
	c.strokeStyle = '#ff7ac0';
	c.lineWidth = 1.6;
	const sx = SIGN_X - 34, sy = TOP + 40;
	const snip = Math.abs(Math.sin(t * 3)) * 0.35;
	for (const k of [-1, 1]) {
		c.save();
		c.translate(sx, sy);
		c.rotate(k * (0.18 + snip));
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(22, 0);
		c.stroke();
		c.beginPath();
		c.arc(-5, 0, 3.6, 0, Math.PI * 2);
		c.stroke();
		c.restore();
	}
	c.shadowColor = '#3cdcff';
	c.fillStyle = '#bff4ff';
	c.font = '900 13px "Bahnschrift", "Arial Narrow", sans-serif';
	c.textAlign = 'center';
	c.fillText('BARBER', SIGN_X + 12, TOP + 38);
	c.font = '900 8px "Bahnschrift", "Arial Narrow", sans-serif';
	c.fillStyle = '#ffe680';
	c.shadowColor = '#f2c02a';
	c.fillText('CUTS · DRIP · BLING', SIGN_X + 12, TOP + 51);
	c.textAlign = 'left';
	c.restore();

	// the mirror's bulbs, gently glowing in turn
	const mx = CHAIR - 50, my = TOP + 44, mw = 100, mh = 104;
	const bulbs: [number, number][] = [];
	for (let i = 0; i <= 6; i++) bulbs.push([mx + (mw * i) / 6, my - 6]);
	for (let i = 1; i <= 4; i++) bulbs.push([mx - 6, my + (mh * i) / 5], [mx + mw + 6, my + (mh * i) / 5]);
	c.save();
	c.globalCompositeOperation = 'lighter';
	bulbs.forEach(([bx, by], i) => {
		const k = 0.65 + 0.35 * Math.sin(t * 2 + i * 0.7);
		const g = c.createRadialGradient(bx, by, 0, bx, by, 7);
		g.addColorStop(0, `rgba(255,236,180,${(0.55 * k).toFixed(2)})`);
		g.addColorStop(1, 'rgba(255,236,180,0)');
		c.fillStyle = g;
		c.fillRect(bx - 7, by - 7, 14, 14);
	});
	c.restore();
	c.fillStyle = '#fff4d0';
	for (const [bx, by] of bulbs) {
		c.beginPath();
		c.arc(bx, by, 2, 0, Math.PI * 2);
		c.fill();
	}

	// the bling in the glass case twinkles
	const gx = X0 + 96, gy = BOT - 66;
	for (let i = 0; i < 3; i++) {
		const k = (Math.sin(t * 3 + i * 2) + 1) / 2;
		if (k < 0.6) continue;
		const [x, y] = [[gx + 20, gy + 18], [gx + 52, gy + 17], [gx + 54, gy + 39]][i];
		c.strokeStyle = `rgba(255,255,255,${((k - 0.6) * 2.4).toFixed(2)})`;
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(x - 3, y);
		c.lineTo(x + 3, y);
		c.moveTo(x, y - 3);
		c.lineTo(x, y + 3);
		c.stroke();
	}
}

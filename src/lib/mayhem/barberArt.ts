/**
 * Draws the HQ Barbershop (2026-11-29, the user: "en liten barbershop i headquartersen … så kan man gå in och göra
 * allting", outfit.ts) on the HQ canvas: the room at the far end of the basement, past the gym. A checkered floor tile
 * wainscot, a barber chair in front of a big bulb-lit mirror (the station), a spinning barber pole, a neon sign with
 * scissors, a shelf of mannequin heads wearing the cuts, a glass case of the bling you can buy and a waiting bench.
 * 2026-11-30, war-film look (ritningar/art-style/STILGUIDE.md): a caged lamp on the left wall is the warm light, the
 * room keeps its deep teal and brass but muted, oxblood leather, chrome only on the chair, the pole caps and the rail.
 * The grade over it is roomFilm.ts's roomGrade (called from hqWorkshopArt's stillRoomExtras); the lamp's bulb and the
 * poster's letters glow over it (ROOM_GLOW).
 * Our own drawings, no brand logos. hqRender.ts calls stillBarber (into its cached room picture) and liveBarber every frame.
 */
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import { WF, WF_FONT, chromeGrad, CHROME_EDGE, groundShadow, lightGrad, litBox, memoGrad } from './warfilm.ts';
import { ROOM_GLOW, cageLamp, chromeBar, liveLampGlow, signPlate, stencilWF } from './roomFilm.ts';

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
/** the caged lamp on the left wall: the room's warm light */
const LAMP: [number, number] = [X0 + 22, TOP + 34];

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
/** fill the current path lit from the upper left (x0..x1 × y0..y1 = the shape's box) and give it the soft edge */
function shadeFill(c: Ctx, col: string, x0: number, y0: number, x1: number, y1: number, edge = true) {
	c.fillStyle = lightGrad(c, x0, y0, x1 - x0, y1 - y0, col);
	c.fill();
	if (edge) {
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.5;
		c.stroke();
	}
}

/** a mannequin head on the shelf wearing a cut: 0 mohawk, 1 afro, 2 flat-top, 3 bun */
function mannequin(c: Ctx, x: number, y: number, kind: number) {
	// the stand and its foot
	rr(c, x - 6, y + 1, 12, 3, 1);
	shadeFill(c, '#8a7c66', x - 6, y + 1, x + 6, y + 4);
	c.fillStyle = lightGrad(c, x - 2.4, y - 2, 4.8, 3, '#a89a80');
	c.fillRect(x - 2.4, y - 2, 4.8, 3);
	// the head: bone-white plaster lit from the upper left
	c.beginPath();
	c.ellipse(x, y - 8, 6, 7, 0, 0, Math.PI * 2);
	shadeFill(c, '#cbbfa8', x - 6, y - 15, x + 6, y - 1);
	const hairCol = ['#8a3a26', '#2e2016', '#b8963a', '#3a2818'][kind];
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
	shadeFill(c, hairCol, x - 9, y - 23, x + 9, y - 8);
}

// ---------------------------------------------------------------------------------------------------------------------
// the still room (drawn once into the cached picture)

export function stillBarber(c: Ctx) {
	const rw = X1 - X0;
	// upper wall: deep teal paint over plaster, thin brass pinstripes
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#22302c'],
		[0.6, '#1c2825'],
		[1, '#121a18']
	]);
	c.fillRect(X0, TOP, rw, BOT - TOP);
	c.fillStyle = 'rgba(200,160,80,0.07)';
	for (let x = X0 + 8; x < X1; x += 16) c.fillRect(x, TOP, 1, BOT - TOP - 70);
	// a picture rail under the ceiling
	c.fillStyle = grad(c, TOP + 14, TOP + 18, [
		[0, '#6a5034'],
		[1, '#2e2216']
	]);
	c.fillRect(X0, TOP + 14, rw, 4);
	c.fillStyle = 'rgba(255,215,160,0.2)';
	c.fillRect(X0, TOP + 14, rw, 0.6);
	// the checkered tile wainscot: bone and near-black tiles, each a little glazed, grime gathering low
	const tH = 70;
	for (let y = BOT - tH, row = 0; y < BOT; y += 10, row++)
		for (let x = X0, col = 0; x < X1; x += 10, col++) {
			const light = (row + col) % 2 === 1;
			c.fillStyle = light ? '#9e9580' : '#1e2220';
			c.fillRect(x, y, 10, 10);
			c.fillStyle = light ? 'rgba(255,240,210,0.16)' : 'rgba(200,220,210,0.06)';
			c.fillRect(x + 0.6, y + 0.6, 8.8, 0.8);
			c.fillStyle = 'rgba(8,10,10,0.25)';
			c.fillRect(x, y + 9.4, 10, 0.6);
		}
	const grime = c.createLinearGradient(0, BOT - tH, 0, BOT);
	grime.addColorStop(0, 'rgba(10,12,10,0.2)');
	grime.addColorStop(1, 'rgba(10,12,10,0.45)');
	c.fillStyle = grime;
	c.fillRect(X0, BOT - tH, rw, tH);
	chromeBar(c, X0, BOT - tH - 4, rw, 4, 0.5);

	// the big mirror behind the chair, framed in brass with bulbs round it (the bulbs glow in liveBarber)
	const mx = CHAIR - 50, my = TOP + 44, mw = 100, mh = 104;
	c.fillStyle = 'rgba(6,8,8,0.45)';
	rr(c, mx - 5, my - 4, mw + 14, mh + 14, 6);
	c.fill();
	rr(c, mx - 7, my - 7, mw + 14, mh + 14, 6);
	shadeFill(c, '#6a4c1e', mx - 7, my - 7, mx + mw + 7, my + mh + 7);
	rr(c, mx - 4, my - 4, mw + 8, mh + 8, 4);
	c.fillStyle = lightGrad(c, mx - 4, my - 4, mw + 8, mh + 8, '#a8823a');
	c.fill();
	c.fillStyle = 'rgba(255,230,170,0.35)';
	c.fillRect(mx - 2, my - 3.4, mw + 4, 0.7);
	// the glass: the dim room behind you, a warm reflection from the lamp on the left
	c.fillStyle = grad(c, my, my + mh, [
		[0, '#3c4e4c'],
		[0.5, '#24302e'],
		[1, '#161e1c']
	]);
	c.fillRect(mx, my, mw, mh);
	const mg = c.createRadialGradient(mx, my + 20, 2, mx, my + 20, 80);
	mg.addColorStop(0, 'rgba(255,190,120,0.22)');
	mg.addColorStop(1, 'rgba(255,190,120,0)');
	c.fillStyle = mg;
	c.fillRect(mx, my, mw, mh);
	c.fillStyle = 'rgba(255,240,220,0.1)';
	c.beginPath();
	c.moveTo(mx + 14, my);
	c.lineTo(mx + 36, my);
	c.lineTo(mx + 6, my + mh);
	c.lineTo(mx - 0, my + mh);
	c.lineTo(mx, my + 30);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,240,220,0.05)';
	c.beginPath();
	c.moveTo(mx + 44, my);
	c.lineTo(mx + 52, my);
	c.lineTo(mx + 22, my + mh);
	c.lineTo(mx + 14, my + mh);
	c.closePath();
	c.fill();
	// the counter under the mirror: a cream marble top, a dark wood front; clippers, a comb jar, bottles, towels
	c.fillStyle = grad(c, BOT - 74, BOT - 66, [
		[0, '#d8cdb4'],
		[0.4, '#b0a68e'],
		[1, '#6a6452']
	]);
	c.fillRect(CHAIR - 70, BOT - 74, 140, 8);
	c.fillStyle = 'rgba(255,240,210,0.4)';
	c.fillRect(CHAIR - 70, BOT - 74, 140, 0.6);
	c.fillStyle = grad(c, BOT - 66, BOT - 60, [
		[0, '#3a2a1c'],
		[1, '#1e150e']
	]);
	c.fillRect(CHAIR - 66, BOT - 66, 132, 6);
	for (const [bx, h, col] of [
		[CHAIR - 60, 16, '#5c6a44'],
		[CHAIR - 50, 20, '#8a3a26'],
		[CHAIR - 41, 13, '#46605e'],
		[CHAIR + 40, 18, '#a8865a'],
		[CHAIR + 50, 14, '#5a4256']
	] as const) {
		groundShadow(c, bx + 3.5, BOT - 74, 6, 0.4);
		rr(c, bx, BOT - 74 - h, 7, h, 1.5);
		shadeFill(c, col, bx, BOT - 74 - h, bx + 7, BOT - 74);
		c.fillStyle = '#1a1c1a';
		c.fillRect(bx + 2, BOT - 77 - h, 3, 3);
		c.fillStyle = 'rgba(255,235,200,0.32)';
		c.fillRect(bx + 1, BOT - 72 - h, 1, h - 4);
		// a label
		c.fillStyle = 'rgba(220,210,190,0.55)';
		c.fillRect(bx + 1, BOT - 74 - h * 0.6, 5, h * 0.25);
	}
	// comb jar (teal disinfectant) with combs sticking out
	c.fillStyle = '#1a1c1a';
	for (let i = 0; i < 3; i++) c.fillRect(CHAIR + 15 + i * 3.6, BOT - 100 + i, 1.6, 14);
	rr(c, CHAIR + 14, BOT - 92, 12, 18, 2);
	c.fillStyle = hgrad(c, CHAIR + 14, CHAIR + 26, [
		[0, 'rgba(120,180,170,0.6)'],
		[1, 'rgba(40,90,90,0.6)']
	]);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.3)';
	c.fillRect(CHAIR + 15.4, BOT - 90, 0.8, 14);
	// clippers on the counter
	rr(c, CHAIR - 26, BOT - 80, 18, 6, 2.4);
	shadeFill(c, '#2e302c', CHAIR - 26, BOT - 80, CHAIR - 8, BOT - 74);
	c.fillStyle = chromeGrad(c, BOT - 79, BOT - 75);
	c.fillRect(CHAIR - 28, BOT - 79, 3, 4);
	// towel stack
	for (let i = 0; i < 3; i++) {
		rr(c, CHAIR - 6 - i, BOT - 78 - i * 4, 16, 4, 1.6);
		shadeFill(c, i % 2 ? '#d8d0bc' : '#7a2a22', CHAIR - 6 - i, BOT - 78 - i * 4, CHAIR + 10 - i, BOT - 74 - i * 4, false);
	}

	// the barber chair (the station): oxblood leather on a chrome pump base
	const cy = BOT;
	groundShadow(c, CHAIR, cy, 34, 0.55);
	c.fillStyle = chromeGrad(c, cy - 7, cy + 1);
	c.beginPath();
	c.ellipse(CHAIR, cy - 2, 22, 4, 0, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	c.fillStyle = hgrad(c, CHAIR - 5, CHAIR + 5, [
		[0, '#f2f4f6'],
		[0.35, '#a9b2bc'],
		[0.6, '#3a3f47'],
		[1, '#8a6a52']
	]);
	c.fillRect(CHAIR - 5, cy - 30, 10, 28);
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.5;
	c.strokeRect(CHAIR - 5, cy - 30, 10, 28);
	// the pump lever and the foot rest
	chromeBar(c, CHAIR + 18, cy - 16, 18, 3, 1);
	chromeBar(c, CHAIR + 18, cy - 28, 3, 14, 1);
	// seat + back + head rest + arm rests
	rr(c, CHAIR - 22, cy - 44, 44, 14, 5);
	shadeFill(c, '#7a2a22', CHAIR - 22, cy - 44, CHAIR + 22, cy - 30);
	rr(c, CHAIR - 26, cy - 92, 14, 52, 6);
	shadeFill(c, '#7a2a22', CHAIR - 26, cy - 92, CHAIR - 12, cy - 40);
	rr(c, CHAIR - 24, cy - 104, 10, 12, 4);
	shadeFill(c, '#5a1e18', CHAIR - 24, cy - 104, CHAIR - 14, cy - 92);
	// the leather's sheen
	c.fillStyle = 'rgba(255,220,190,0.18)';
	c.fillRect(CHAIR - 24, cy - 88, 1.4, 44);
	c.fillRect(CHAIR - 18, cy - 43, 30, 1);
	chromeBar(c, CHAIR - 18, cy - 50, 34, 3, 1);
	chromeBar(c, CHAIR + 14, cy - 50, 3, 8, 1);
	// tufting buttons, each with a lit lip
	for (const [bx, by] of [[-19, -80], [-19, -66], [-19, -52], [-10, -37], [4, -37]] as const) {
		c.fillStyle = 'rgba(20,6,4,0.55)';
		c.beginPath();
		c.arc(CHAIR + bx, cy + by, 1.2, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,200,170,0.25)';
		c.fillRect(CHAIR + bx - 0.8, cy + by - 1.6, 1.2, 0.5);
	}

	// the shelf of mannequin heads on the left wall
	c.fillStyle = 'rgba(6,8,8,0.35)';
	c.fillRect(X0 + 86, TOP + 101, 120, 3);
	c.fillStyle = grad(c, TOP + 96, TOP + 101, [
		[0, '#7a5a3a'],
		[1, '#3a2818']
	]);
	c.fillRect(X0 + 84, TOP + 96, 120, 5);
	c.fillStyle = 'rgba(255,220,170,0.3)';
	c.fillRect(X0 + 84, TOP + 96, 120, 0.6);
	c.fillStyle = '#2e2014';
	c.fillRect(X0 + 90, TOP + 101, 4, 8);
	c.fillRect(X0 + 194, TOP + 101, 4, 8);
	for (let i = 0; i < 4; i++) mannequin(c, X0 + 102 + i * 28, TOP + 92, i);

	// the glass case of bling you can buy (chains, a monocle, a top hat), with price tags
	const gx = X0 + 96, gy = BOT - 66, gw = 76, gh = 54;
	groundShadow(c, gx + gw / 2, BOT, gw * 0.6, 0.5);
	litBox(c, gx - 3, gy + gh, gw + 6, 12, 1.5, '#4a3424');
	c.fillStyle = grad(c, gy, gy + gh, [
		[0, 'rgba(150,190,190,0.14)'],
		[1, 'rgba(60,90,90,0.22)']
	]);
	c.fillRect(gx, gy, gw, gh);
	c.strokeStyle = 'rgba(200,220,210,0.4)';
	c.lineWidth = 0.8;
	c.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
	c.fillStyle = 'rgba(255,240,220,0.14)';
	c.fillRect(gx + 4, gy + 2, 3, gh - 4);
	c.fillStyle = grad(c, gy + gh / 2, gy + gh / 2 + 2, [
		[0, '#6a5034'],
		[1, '#2e2216']
	]);
	c.fillRect(gx + 2, gy + gh / 2, gw - 4, 2);
	// a gold chain and an iced chain on the top shelf
	c.lineCap = 'round';
	c.strokeStyle = '#7a5a1e';
	c.lineWidth = 2;
	c.beginPath();
	c.arc(gx + 20, gy + 10, 8, 0.2, Math.PI - 0.2);
	c.stroke();
	c.strokeStyle = WF.gold;
	c.lineWidth = 1.2;
	c.stroke();
	c.strokeStyle = '#5a646c';
	c.lineWidth = 2;
	c.beginPath();
	c.arc(gx + 52, gy + 10, 8, 0.2, Math.PI - 0.2);
	c.stroke();
	c.strokeStyle = '#dfe6ea';
	c.lineWidth = 1.2;
	c.stroke();
	c.lineCap = 'butt';
	// a top hat and a monocle on the lower shelf
	rr(c, gx + 14, gy + 34, 12, 14, 1);
	shadeFill(c, '#26262a', gx + 14, gy + 34, gx + 26, gy + 48, false);
	rr(c, gx + 9, gy + 47, 22, 3, 1);
	shadeFill(c, '#26262a', gx + 9, gy + 47, gx + 31, gy + 50, false);
	c.fillStyle = '#7a2a22';
	c.fillRect(gx + 14, gy + 44, 12, 2);
	c.strokeStyle = WF.gold;
	c.lineWidth = 1.2;
	c.beginPath();
	c.arc(gx + 54, gy + 44, 5, 0, Math.PI * 2);
	c.stroke();
	// price tags
	for (const [tx, ty] of [[gx + 24, gy + 20], [gx + 58, gy + 20], [gx + 30, gy + 47], [gx + 62, gy + 47]] as const) {
		c.fillStyle = '#d8ccb0';
		c.fillRect(tx, ty, 9, 5);
		c.fillStyle = '#4a5a34';
		c.font = `700 4px ${WF_FONT}`;
		c.fillText('$', tx + 3, ty + 4);
	}

	// the waiting bench with a magazine on it (right side)
	groundShadow(c, X1 - 56, BOT, 44, 0.5);
	c.fillStyle = grad(c, BOT - 26, BOT - 20, [
		[0, '#6a4c30'],
		[1, '#3a2818']
	]);
	c.fillRect(X1 - 92, BOT - 26, 72, 6);
	c.fillStyle = '#2e2014';
	c.fillRect(X1 - 88, BOT - 20, 4, 20);
	c.fillRect(X1 - 28, BOT - 20, 4, 20);
	rr(c, X1 - 92, BOT - 52, 72, 26, 4);
	shadeFill(c, '#6a2620', X1 - 92, BOT - 52, X1 - 20, BOT - 26);
	c.strokeStyle = 'rgba(20,6,4,0.35)';
	c.lineWidth = 0.6;
	for (const sx of [X1 - 68, X1 - 44]) {
		c.beginPath();
		c.moveTo(sx, BOT - 50);
		c.lineTo(sx, BOT - 28);
		c.stroke();
	}
	c.fillStyle = '#a8865a';
	c.fillRect(X1 - 66, BOT - 29, 14, 3);
	c.fillStyle = '#46605e';
	c.fillRect(X1 - 64, BOT - 30, 10, 1.5);

	// a poster of the cuts (our own little drawings) on aged paper
	const px = X1 - 84, py = TOP + 50;
	c.fillStyle = 'rgba(6,8,8,0.4)';
	c.fillRect(px + 2, py + 3, 56, 72);
	c.fillStyle = lightGrad(c, px, py, 56, 72, '#cfc2a2');
	c.fillRect(px, py, 56, 72);
	c.strokeStyle = '#8a6a34';
	c.lineWidth = 1.2;
	c.strokeRect(px + 0.6, py + 0.6, 54.8, 70.8);
	// a curled corner
	c.fillStyle = 'rgba(40,30,20,0.3)';
	c.beginPath();
	c.moveTo(px + 56, py + 64);
	c.lineTo(px + 48, py + 72);
	c.lineTo(px + 56, py + 72);
	c.fill();
	for (let i = 0; i < 4; i++) {
		const hx = px + 15 + (i % 2) * 26, hy = py + 34 + Math.floor(i / 2) * 26;
		c.save();
		c.translate(hx, hy);
		c.scale(0.7, 0.7);
		mannequin(c, 0, 6, i);
		c.restore();
	}

	// the scissors sign's backing board (the neon is in liveBarber)
	signPlate(c, SIGN_X - 54, TOP + 20, 108, 40, 6, false);

	// the barber pole's chrome caps (the stripes spin in liveBarber)
	for (const cy2 of [TOP + 64, TOP + 140]) {
		rr(c, POLE_X - 9, cy2, 18, 8, 3);
		c.fillStyle = chromeGrad(c, cy2, cy2 + 8);
		c.fill();
		c.strokeStyle = CHROME_EDGE;
		c.lineWidth = 0.5;
		c.stroke();
	}
	c.beginPath();
	c.arc(POLE_X, TOP + 62, 6, Math.PI, 0);
	c.fillStyle = chromeGrad(c, TOP + 56, TOP + 64);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.stroke();
	c.fillStyle = '#2a2c2a';
	c.fillRect(POLE_X - 2, TOP + 148, 4, 10);
	// the lamp
	cageLamp(c, LAMP[0], LAMP[1]);
}

/** what glows over the grade: the lamp's bulb, the poster's lettering */
ROOM_GLOW.barber = (c: Ctx) => {
	const g = c.createRadialGradient(LAMP[0], LAMP[1] + 3, 0.5, LAMP[0], LAMP[1] + 3, 5);
	g.addColorStop(0, '#fff6dc');
	g.addColorStop(1, 'rgba(255,200,120,0)');
	c.fillStyle = g;
	c.fillRect(LAMP[0] - 5, LAMP[1] - 2, 10, 10);
	stencilWF(c, 'FRESH CUTS', X1 - 56, TOP + 61, 7, '#6a2620');
};

// ---------------------------------------------------------------------------------------------------------------------
// the moving parts (every frame)

export function liveBarber(c: Ctx, t: number) {
	// the barber pole: oxblood, bone and slate stripes rolling up the glass
	const top = TOP + 72, h = 68, w = 14;
	c.save();
	c.beginPath();
	c.rect(POLE_X - w / 2, top, w, h);
	c.clip();
	c.fillStyle = '#d8d0bc';
	c.fillRect(POLE_X - w / 2, top, w, h);
	const off = (t * 18) % 24;
	for (let y = top - 24 + off - 24; y < top + h + 24; y += 24) {
		for (const [dy, col] of [[0, '#8a2a22'], [12, '#3a5068']] as const) {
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
	// the glass tube: lit on the left, teal shadow on the right
	c.fillStyle = memoGrad(c, 'pole-glass', () =>
		hgrad(c, POLE_X - w / 2, POLE_X + w / 2, [
			[0, 'rgba(255,220,170,0.25)'],
			[0.28, 'rgba(255,245,230,0.4)'],
			[0.5, 'rgba(0,0,0,0)'],
			[1, 'rgba(14,34,40,0.55)']
		])
	);
	c.fillRect(POLE_X - w / 2, top, w, h);
	c.restore();

	// the neon sign: scissors that snip, and the words, with a flicker now and then
	const flick = Math.sin(t * 23) > 0.96 ? 0.35 : 1;
	c.save();
	c.globalAlpha = flick;
	c.shadowColor = '#ff5a3a';
	c.shadowBlur = 7;
	c.strokeStyle = '#ff9a7a';
	c.lineWidth = 1.5;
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
	c.shadowColor = '#4aa89a';
	c.fillStyle = '#d6f0e4';
	c.font = `700 13px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('BARBER', SIGN_X + 12, TOP + 38);
	c.font = `700 8px ${WF_FONT}`;
	c.fillStyle = '#ffd890';
	c.shadowColor = '#ff9a2a';
	c.fillText('CUTS · DRIP · BLING', SIGN_X + 12, TOP + 51);
	c.textAlign = 'left';
	c.restore();

	// the lamp on the left wall
	liveLampGlow(c, LAMP[0], LAMP[1], t, 40);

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
		g.addColorStop(0, `rgba(255,214,150,${(0.5 * k).toFixed(2)})`);
		g.addColorStop(1, 'rgba(255,200,130,0)');
		c.fillStyle = g;
		c.fillRect(bx - 7, by - 7, 14, 14);
	});
	c.restore();
	for (const [bx, by] of bulbs) {
		c.fillStyle = '#5a4420';
		c.beginPath();
		c.arc(bx + 0.4, by + 0.5, 2.1, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#ffeec8';
		c.beginPath();
		c.arc(bx, by, 1.8, 0, Math.PI * 2);
		c.fill();
	}

	// the bling in the glass case twinkles
	const gx = X0 + 96, gy = BOT - 66;
	for (let i = 0; i < 3; i++) {
		const k = (Math.sin(t * 3 + i * 2) + 1) / 2;
		if (k < 0.6) continue;
		const [x, y] = [[gx + 20, gy + 18], [gx + 52, gy + 17], [gx + 54, gy + 39]][i];
		c.strokeStyle = `rgba(255,240,210,${((k - 0.6) * 2.2).toFixed(2)})`;
		c.lineWidth = 0.7;
		c.beginPath();
		c.moveTo(x - 3, y);
		c.lineTo(x + 3, y);
		c.moveTo(x, y - 3);
		c.lineTo(x, y + 3);
		c.stroke();
	}
}

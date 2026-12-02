/**
 * Draws the HQ Brawl Club (2026-12-01, the user: "en boxningsring, ett gym eller någonting där man hänger för att göra
 * allt som har med Madness Brawl att göra"; hq.ts room `club`, brawlStory.ts) on the HQ canvas: a brick basement at
 * the very end, a fight ring under a work lamp (the station), a heavy bag, a fire barrel, the story ladder on a
 * chalkboard and the Madness Belt in a glass case once you've won it.
 * War-film look (ritningar/art-style/STILGUIDE.md): the caged lamp on the left wall is the warm light, muted brick,
 * oxblood canvas, chrome only on the ring posts and the belt. Built from the shared kit (warfilm.ts, roomFilm.ts).
 * 2026-12-01 the user: "gör det själv": the room is now a GPT-painted picture, `assets/mayhem/brawl-club.webp` (1920 × 872,
 * cropped so its floor line is the room's floor; order in ritningar/till-designer/11-brawl-club). While it exists the
 * drawing below is skipped; the live bits (neon on the empty sign plate, the ladder on the empty chalkboard, the belt
 * case) are drawn on top at the picture's spots (`PIC`). The drawing stays as the fallback (the picture failing to load).
 * hqRender.ts calls stillClub (into its cached room picture) and liveClub every frame.
 */
import { CEILS, FLOORS, ROOM_BY_ID } from './hq.ts';
import { WF_FONT, baked, chromeGrad, groundShadow, lightGrad, litBox } from './warfilm.ts';
import { drawSprite, miniPic } from './miniPics.ts';
import { ROOM_GLOW, cageLamp, fireBarrel, liveFireBarrel, liveLampGlow, signPlate, stencilWF, wfSign } from './roomFilm.ts';

type Ctx = CanvasRenderingContext2D;

const R = ROOM_BY_ID.get('club')!;
const X0 = R.x0;
const X1 = R.x1;
const TOP = CEILS[1];
const BOT = FLOORS[1];
/** the ring: its corner posts (the station stands in the middle) */
const RING_L = X0 + 168;
const RING_R = X0 + 452;
const APRON = 24;
const LAMP: [number, number] = [X0 + 22, TOP + 34];
const BAG_X = X0 + 96;
const BARREL_X = X0 + 140;
const BOARD = { x: X0 + 30, y: TOP + 70, w: 52, h: 66 };
/** where things are in the painted picture (room units): its empty chalkboard, its empty sign plate, a bare bit of wall for the belt */
const PIC = { board: { x: X0 + 39, y: TOP + 68, w: 54, h: 70 }, sign: { x: X0 + 320, y: TOP + 74 }, belt: { x: X0 + 162, y: TOP + 92 } };

/** the optional painted backdrop (a missing file just means the drawing below is used) */
const PAINTED = import.meta.glob('../assets/mayhem/brawl-club.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
let pic: HTMLImageElement | null = null;
function painted(): HTMLImageElement | null {
	const url = Object.values(PAINTED)[0];
	if (!url || typeof Image === 'undefined') return null;
	if (!pic) {
		pic = new Image();
		pic.src = url;
	}
	return pic.complete && pic.naturalWidth > 0 ? pic : null;
}
/** a painted picture exists (then the drawing below is skipped and the picture is blitted every frame: it may load late) */
const hasPainted = () => !!Object.values(PAINTED)[0];

function grad(c: Ctx, y0: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	for (const [s, col] of stops) g.addColorStop(s, col);
	return g;
}

// ---------------------------------------------------------------------------------------------------------------------
// the still picture

export function stillClub(c: Ctx) {
	if (hasPainted()) {
		c.fillStyle = '#140d0e';
		c.fillRect(X0, TOP, X1 - X0, BOT - TOP);
		return;
	}
	brick(c);
	// a band of old fight posters along the back wall
	poster(c, X0 + 214, TOP + 58, '#5a2a22', 'FRIDAY', 'NIGHT');
	poster(c, X0 + 404, TOP + 62, '#2e3a42', 'NO', 'RULES');
	signPlate(c, X0 + 252, TOP + 36, 140, 30, 4);
	board(c);
	ring(c);
	bagChain(c);
	fireBarrel(c, BARREL_X, BOT);
	bench(c, X0 + 18, BOT);
	cageLamp(c, LAMP[0], LAMP[1]);
}

/** dark brick with mortar lines, a damp stain, a concrete skirting */
function brick(c: Ctx) {
	c.fillStyle = grad(c, TOP, BOT, [
		[0, '#2c1e1a'],
		[0.6, '#22171a'],
		[1, '#140d0e']
	]);
	c.fillRect(X0, TOP, X1 - X0, BOT - TOP);
	c.fillStyle = 'rgba(0,0,0,0.28)';
	for (let y = TOP + 6, row = 0; y < BOT - 26; y += 9, row++) {
		c.fillRect(X0, y, X1 - X0, 1);
		for (let x = X0 + (row % 2 ? 0 : 11); x < X1; x += 22) c.fillRect(x, y - 8, 1, 8);
	}
	c.fillStyle = 'rgba(255,190,140,0.05)';
	for (let y = TOP + 7; y < BOT - 26; y += 9) c.fillRect(X0, y, X1 - X0, 0.6);
	const st = c.createRadialGradient(X0 + 330, TOP + 40, 4, X0 + 330, TOP + 40, 70);
	st.addColorStop(0, 'rgba(10,14,12,0.35)');
	st.addColorStop(1, 'rgba(10,14,12,0)');
	c.fillStyle = st;
	c.fillRect(X0 + 260, TOP, 140, 120);
	c.fillStyle = grad(c, BOT - 24, BOT, [
		[0, '#3a3632'],
		[1, '#1c1a18']
	]);
	c.fillRect(X0, BOT - 24, X1 - X0, 24);
	c.fillStyle = 'rgba(255,215,160,0.12)';
	c.fillRect(X0, BOT - 24, X1 - X0, 0.8);
}

function poster(c: Ctx, x: number, y: number, col: string, a: string, b: string) {
	c.save();
	c.translate(x, y);
	c.rotate(-0.04);
	c.fillStyle = 'rgba(6,8,8,0.45)';
	c.fillRect(2, 2, 34, 46);
	litBox(c, 0, 0, 34, 46, 1, '#2a2218');
	c.fillStyle = grad(c, 2, 44, [
		[0, col],
		[1, '#100c0a']
	]);
	c.fillRect(2.5, 2.5, 29, 41);
	// two fists, face to face
	c.fillStyle = lightGrad(c, 6, 14, 22, 10, '#b0453a');
	c.beginPath();
	c.roundRect(5, 14, 10, 9, 3);
	c.roundRect(19, 14, 10, 9, 3);
	c.fill();
	stencilWF(c, a, 17, 33, 6.5, '#e8d0a0');
	stencilWF(c, b, 17, 40, 6.5, '#e8d0a0');
	c.restore();
}

/** the chalkboard frame for the story ladder (its rows are live: they change as you win) */
function board(c: Ctx) {
	const { x, y, w, h } = BOARD;
	c.fillStyle = 'rgba(6,8,8,0.45)';
	c.fillRect(x + 2, y + 2, w, h);
	litBox(c, x - 3, y - 3, w + 6, h + 6, 2, '#4a3624');
	c.fillStyle = grad(c, y, y + h, [
		[0, '#1e2a24'],
		[1, '#121a16']
	]);
	c.fillRect(x, y, w, h);
	c.fillStyle = 'rgba(220,230,220,0.06)';
	c.fillRect(x + 4, y + 30, 30, 8);
	stencilWF(c, 'ROAD TO', x + w / 2, y + 9, 5.5, '#d8dccc');
	stencilWF(c, 'THE BELT', x + w / 2, y + 15.5, 5.5, '#d8dccc');
}

/** the ring: apron with its canvas skirt, the floor of the ring seen edge-on, posts with pads, three ropes */
function ring(c: Ctx) {
	const top = BOT - APRON;
	groundShadow(c, (RING_L + RING_R) / 2, BOT, (RING_R - RING_L) * 0.6, 0.5);
	// the skirt: oxblood canvas, lit from the left, a stencilled name
	c.fillStyle = (() => {
		const g = c.createLinearGradient(RING_L, 0, RING_R, 0);
		g.addColorStop(0, '#6a2a24');
		g.addColorStop(0.4, '#4a1c1a');
		g.addColorStop(1, '#2a1214');
		return g;
	})();
	c.fillRect(RING_L - 6, top, RING_R - RING_L + 12, APRON);
	c.fillStyle = 'rgba(0,0,0,0.22)';
	for (let x = RING_L + 18; x < RING_R; x += 36) c.fillRect(x, top + 2, 1, APRON - 2);
	stencilWF(c, 'BRADDAH', (RING_L + RING_R) / 2, top + 16, 9, '#d8b890');
	// the mat's edge
	c.fillStyle = grad(c, top - 4, top, [
		[0, '#cfc2a4'],
		[1, '#8a7c62']
	]);
	c.fillRect(RING_L - 8, top - 4, RING_R - RING_L + 16, 4);
	// posts + ropes
	const ropeY = [top - 18, top - 34, top - 50];
	for (const x of [RING_L, RING_R]) {
		c.beginPath();
		c.roundRect(x - 3, top - 62, 6, 62, 1.5);
		c.fillStyle = chromeGrad(c, top - 62, top);
		c.fill();
		c.strokeStyle = '#0e0805';
		c.lineWidth = 0.5;
		c.stroke();
		// corner pads: red on the left, blue-grey on the right
		const col = x === RING_L ? '#8a2a22' : '#3a4a5a';
		for (const ry of ropeY) litBox(c, x - 4.5, ry - 4, 9, 8, 2, col);
	}
	for (const [i, ry] of ropeY.entries()) {
		c.strokeStyle = i === 1 ? '#c8bca4' : '#a8302a';
		c.lineWidth = 1.6;
		c.beginPath();
		c.moveTo(RING_L + 4, ry);
		c.quadraticCurveTo((RING_L + RING_R) / 2, ry + 3, RING_R - 4, ry);
		c.stroke();
		c.strokeStyle = 'rgba(255,220,180,0.22)';
		c.lineWidth = 0.5;
		c.beginPath();
		c.moveTo(RING_L + 4, ry - 0.6);
		c.quadraticCurveTo((RING_L + RING_R) / 2, ry + 2.4, RING_R - 4, ry - 0.6);
		c.stroke();
	}
	// steps up to the left corner
	for (let i = 0; i < 3; i++) litBox(c, RING_L - 26 + i * 6, BOT - 7 - i * 7, 18 - i * 6, 7, 1, '#3a3632');
}

/** the chain the heavy bag hangs from (the bag itself swings: live) */
function bagChain(c: Ctx) {
	c.fillStyle = '#2a2c28';
	c.fillRect(BAG_X - 14, TOP + 4, 28, 3);
}

function bench(c: Ctx, x: number, bot: number) {
	groundShadow(c, x + 22, bot, 26, 0.4);
	litBox(c, x, bot - 14, 46, 4, 1, '#5a4430');
	c.fillStyle = '#26221e';
	c.fillRect(x + 4, bot - 10, 3, 10);
	c.fillRect(x + 39, bot - 10, 3, 10);
	// a towel and a pair of gloves on it
	litBox(c, x + 8, bot - 18, 14, 4, 1.5, '#c8c0b0');
	litBox(c, x + 28, bot - 20, 7, 6, 2.5, '#8a2a22');
	litBox(c, x + 34, bot - 19, 7, 5, 2.5, '#7a2420');
}

/** what glows over the grade: the wall lamp's bulb, the sign */
ROOM_GLOW.club = (c: Ctx) => {
	if (hasPainted()) return;
	const g = c.createRadialGradient(LAMP[0], LAMP[1] + 3, 0.5, LAMP[0], LAMP[1] + 3, 5);
	g.addColorStop(0, '#fff6dc');
	g.addColorStop(1, 'rgba(255,200,120,0)');
	c.fillStyle = g;
	c.fillRect(LAMP[0] - 5, LAMP[1] - 2, 10, 10);
	wfSign(c, 'BRADDAH CLUB', X0 + 322, TOP + 58, 17, '#ffb070', 'rgba(255,110,40,0.9)', 'center', 800, 0.14);
};

// ---------------------------------------------------------------------------------------------------------------------
// every frame

export interface ClubDraw {
	/** story chapters won (0 … 5) and how many there are */
	won: number;
	total: number;
	belt: boolean;
}

/** BRAWL CLUB in neon on the picture's empty sign plate (baked once with its glow, a faint flicker) */
function neon(c: Ctx, t: number) {
	const W = 150;
	const H = 30;
	const pic = baked('club-neon', W, H, 4, (b) => wfSign(b, 'BRADDAH CLUB', W / 2, H - 9, 17, '#ffb070', 'rgba(255,110,40,0.95)', 'center', 800, 0.14));
	if (!pic) return;
	c.save();
	c.globalAlpha = Math.sin(t * 13) > 0.985 ? 0.55 : 1;
	c.drawImage(pic, PIC.sign.x - W / 2, PIC.sign.y - H + 9, W, H);
	c.restore();
}

export function liveClub(c: Ctx, t: number, d: ClubDraw | null) {
	if (hasPainted()) {
		const img = painted();
		if (img) {
			c.drawImage(img, X0, TOP, X1 - X0, BOT - TOP);
			neon(c, t);
			if (d) ladder(c, d, PIC.board, true);
			if (d?.belt) belt(c, t, PIC.belt.x, PIC.belt.y);
			return;
		}
	}
	liveLampGlow(c, LAMP[0], LAMP[1], t);
	liveFireBarrel(c, BARREL_X, BOT, t, t > 0);
	bag(c, t);
	if (d) ladder(c, d, BOARD, false);
	if (d?.belt) belt(c, t, X1 - 22, TOP + 96);
}

/** the heavy bag on its chain, swinging a little */
function bag(c: Ctx, t: number) {
	const a = Math.sin(t * 1.6) * 0.05;
	c.save();
	c.translate(BAG_X, TOP + 6);
	c.rotate(a);
	c.strokeStyle = '#4a4c46';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(-6, 0);
	c.lineTo(0, 34);
	c.lineTo(6, 0);
	c.stroke();
	c.beginPath();
	c.roundRect(-11, 34, 22, 78, 8);
	c.fillStyle = lightGrad(c, -11, 34, 22, 78, '#6a2a22');
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.fillRect(-11, 50, 22, 1.4);
	c.fillRect(-11, 96, 22, 1.4);
	c.fillStyle = 'rgba(255,215,170,0.18)';
	c.fillRect(-8, 38, 2, 70);
	c.restore();
}

/** the story ladder: one chalk line per fight, ticked when won, the next one marked */
function ladder(c: Ctx, d: ClubDraw, b: { x: number; y: number; w: number }, title: boolean) {
	const { x, y, w } = b;
	c.save();
	if (title) {
		// the painted board is empty: chalk the heading on it too
		c.font = `700 5.5px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = 'rgba(222,226,212,0.85)';
		c.fillText('ROAD TO', x + w / 2, y + 9);
		c.fillText('THE BELT', x + w / 2, y + 15.5);
	}
	c.font = `700 5.5px ${WF_FONT}`;
	c.textAlign = 'left';
	for (let i = 0; i < d.total; i++) {
		const ry = y + 26 + i * 8;
		const won = i < d.won;
		const next = i === d.won;
		c.fillStyle = won ? 'rgba(200,230,170,0.9)' : next ? 'rgba(255,214,150,0.95)' : 'rgba(210,214,200,0.4)';
		c.fillText(`${i + 1}`, x + 5, ry);
		c.fillRect(x + 12, ry - 2, w - 26, 0.8);
		if (won) c.fillText('✓', x + w - 11, ry);
		else if (next) c.fillText('◀', x + w - 11, ry);
	}
	c.restore();
}

/** the Madness Belt in a glass case on the wall right of the ring (won the story) */
function belt(c: Ctx, t: number, x: number, y: number) {
	litBox(c, x - 14, y - 22, 28, 44, 2, '#2a2620');
	c.fillStyle = 'rgba(160,200,210,0.12)';
	c.fillRect(x - 12, y - 20, 24, 40);
	if (miniPic('club-belt')) {
		// the GPT-painted belt (2026-12-02 omgång 2), hung upright in the case
		c.save();
		c.translate(x, y);
		c.rotate(-Math.PI / 2);
		drawSprite(c, 'club-belt', 0, 0, 17, 0.5, 0.5);
		c.restore();
	} else {
		c.fillStyle = '#3a1a14';
		c.beginPath();
		c.roundRect(x - 5, y - 18, 10, 36, 3);
	c.fill();
	c.beginPath();
	c.ellipse(x, y, 9, 11, 0, 0, Math.PI * 2);
	c.fillStyle = chromeGrad(c, y - 11, y + 11);
	c.fill();
	c.fillStyle = '#ffc43c';
	c.beginPath();
	c.ellipse(x, y, 5, 6.5, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#8a2a1a';
	c.font = `800 6px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('M', x, y + 2.2);
	}
	// a glint across the glass
	const k = (t * 0.25) % 1;
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(x - 12 + k * 24, y - 20, 2, 40);
}

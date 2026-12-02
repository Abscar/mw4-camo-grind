/**
 * Abscars Madness: drawings for the four Madness arcade specials (madArcade.ts), our own. Each fills the whole canvas
 * (canvas pixels; `u` = one design pixel at 270 tall). Redrawn 2026-11-29 (the user: "kolla över dom visuellt och
 * snygga till ALLT"): richer scenes with light and depth, a shared title card (kicker, title, how to play, what you
 * win, a countdown ring), a shared HUD pill, result banners with rays, "+1" pops, a vignette.
 * Still parts of a scene (the western street, the terrain tile) are drawn once per canvas size into an
 * offscreen canvas.
 * - heli: farmland from a chopper's door (crop rows, a winding road, farmhouses, trees, a crater), the rotor's
 *   shadow sweeping over, soldiers from above (helmet, pack, rifle), tracers + muzzle flash from the door gun, a
 *   reticle that locks green over a target, the cabin frame.
 * - duel: a western street at dusk in perspective (saloon, bank, sheriff, water tower), letterbox bars, tumbleweed,
 *   outlaws with rim light, your revolver in first person, a bullet per round.
 * - trip: a flowing psychedelic sky, puffy red smoke columns, gold leaves, a smoke cloud with Abscar's red eyes and a
 *   trail.
 * - hack: green code rain behind a terminal window with keycaps, layer segments, a log, scanlines.
 * War-film frame (2026-11-30, STILGUIDE.md): the four games stay retro arcade screens inside, but they sit behind a
 * dark cabinet bezel lit from the left (rounded screen corners, a glass sheen), the farmland and the western street
 * are re-lit at dusk (muted fields, a burning farmhouse with smoke; a dusty dusk sky), the trip's colours are calmer,
 * the whole frame gets the film grade + grain, and the title card, HUD and result screen are war-film panels with
 * the thin yellow glow edge, Bahnschrift, fire-gradient titles and a slanted red → orange meter.
 */
import { drawBackdrop, drawSprite, miniPic } from './miniPics.ts';
import { LEAF_PATHS } from '../leaf.ts';
import { chromeGrad, fireGlow, flame, sideGrad, smokeColumn, WF, WF_FONT } from './warfilm.ts';
import { fireFill, gradeScreen, letterbox, slantBar, wfPanel, wfText } from './specialFilm.ts';
import {
	COL_W,
	DUEL_ROUNDS,
	HACK_LENGTHS,
	HACK_TIME,
	HELI_TARGET,
	READY,
	TRIP_R,
	TRIP_T,
	TRIP_X,
	type Arrow,
	type Duel,
	type HackRun,
	type HeliRun,
	type HolkTrip,
	type ArcGame
} from './madArcade.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = WF_FONT;

const INFO: Record<ArcGame['kind'], { title: string; how: string; prize: string; col: string; col2: string }> = {
	heli: { title: 'CHOPPER GUNNER', how: `Aim with the mouse, hold to shoot · ${HELI_TARGET} soldiers`, prize: 'Full health + 3 grenades', col: '#ff5a3a', col2: '#ffd23a' },
	duel: { title: 'QUICK DRAW', how: 'Wait for DRAW! … then click as fast as you can', prize: 'The 3 nearest drop · the rest run', col: '#ff7a2a', col2: '#ffd9a0' },
	trip: { title: 'HOLK TRIP', how: 'Click or jump to float up · dodge the red smoke', prize: '10 s slow-mo + full Holk Time', col: '#d04aff', col2: '#7dffb0' },
	hack: { title: 'HACK THE ENEMY', how: 'Type the arrows: arrow keys, WASD or ◀ ▲ ▼ ▶', prize: 'Nearby enemies fight for you', col: '#00ff6a', col2: '#b6ffcc' }
};
const WHY: Record<string, string> = {
	time: 'Out of time',
	early: 'Drew too early!',
	slow: 'Too slow, partner',
	smoke: 'Lost in the smoke',
	wrong: 'Wrong key · access denied'
};

// ---------- helpers ----------

const cache = new Map<string, HTMLCanvasElement>();
function cached(key: string, w: number, h: number, paint: (c: Ctx) => void) {
	const k = `${key}:${w}x${h}`;
	let cv = cache.get(k);
	if (!cv) {
		cv = document.createElement('canvas');
		cv.width = Math.max(1, Math.round(w));
		cv.height = Math.max(1, Math.round(h));
		paint(cv.getContext('2d')!);
		cache.set(k, cv);
		// keep a few sizes at most
		if (cache.size > 12) cache.delete(cache.keys().next().value!);
	}
	return cv;
}

function seeded(seed: number) {
	let s = (seed % 2147483646) + 1;
	return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}

function text(c: Ctx, s: string, x: number, y: number, size: number, fill: string | CanvasGradient, u: number, o: { align?: CanvasTextAlign; weight?: number; stroke?: number; glow?: string } = {}) {
	c.save();
	c.textAlign = o.align ?? 'center';
	c.textBaseline = 'alphabetic';
	c.font = `${o.weight ?? 900} ${size * u}px ${FONT}`;
	c.lineJoin = 'round';
	if (o.stroke !== 0) {
		// a soft dark drop shadow and a faint edge (war film: no thick cartoon outline)
		c.fillStyle = 'rgba(8,6,4,0.62)';
		c.fillText(s, x + size * 0.04 * u, y + size * 0.07 * u);
		c.lineWidth = Math.max(1, size * 0.07 * u);
		c.strokeStyle = 'rgba(10,8,6,0.55)';
		c.strokeText(s, x, y);
	}
	if (o.glow) {
		c.shadowColor = o.glow;
		c.shadowBlur = size * 0.45 * u;
	}
	c.fillStyle = fill;
	c.fillText(s, x, y);
	c.restore();
}

function grad(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	for (const [k, col] of stops) g.addColorStop(k, col);
	return g;
}

function vignette(c: Ctx, pw: number, ph: number, a = 0.55, col = '0,0,0') {
	const g = c.createRadialGradient(pw / 2, ph / 2, Math.min(pw, ph) * 0.35, pw / 2, ph / 2, Math.hypot(pw, ph) * 0.62);
	g.addColorStop(0, `rgba(${col},0)`);
	g.addColorStop(1, `rgba(${col},${a})`);
	c.fillStyle = g;
	c.fillRect(0, 0, pw, ph);
}

/** the HUD the game asked for this frame (drawn after the film grade, on top of everything) */
let pendingHud: { label: string; value: string; k: number } | null = null;
/** the HUD at the top (same box as before: it clears the page's pause buttons): a war-film panel, label · slanted meter · value */
function hud(_c: Ctx, _pw: number, _u: number, label: string, value: string, k: number, _colA: string, _colB: string) {
	pendingHud = { label, value, k };
}
function drawHud(c: Ctx, pw: number, u: number) {
	if (!pendingHud) return;
	const { label, value, k } = pendingHud;
	pendingHud = null;
	const w = Math.min(pw * 0.5, 300 * u), h = 22 * u, x = Math.max(8 * u, pw * 0.44 - w / 2), y = 8 * u;
	wfPanel(c, x, y, w, h, 4 * u, { alpha: 0.88 });
	const bx = x + 70 * u, bw = w - 140 * u;
	slantBar(c, bx, y + 7.5 * u, bw, 7 * u, k);
	wfText(c, label, x + 10 * u, y + h / 2 + 0.5 * u, 8.5 * u, WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 0.5 * u });
	wfText(c, value, x + w - 10 * u, y + h / 2 + 0.5 * u, 9 * u, 'fire', { align: 'right', weight: 700, shadow: false });
}

/** reduced motion asked for (the browser setting, or the game's screen-shake setting passed by render.ts): the grain stands still */
let still: boolean | undefined;
let motionOn = true;
function moving() {
	if (!motionOn) return false;
	if (still === undefined) {
		try {
			still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
		} catch {
			still = false;
		}
	}
	return !still;
}

/**
 * The arcade cabinet's bezel round the screen (drawn over the game's edge only, so nothing in the game moves): dark
 * metal lit from the left, rounded screen corners, a soft inner shadow and a faint glass sheen from the upper left.
 */
function bezel(c: Ctx, pw: number, ph: number, u: number) {
	const b = 5 * u, r = 14 * u;
	c.save();
	c.beginPath();
	c.rect(0, 0, pw, ph);
	c.roundRect(b, b, pw - b * 2, ph - b * 2, r);
	c.fillStyle = grad(c, 0, 0, pw, 0, [
		[0, '#4a4a40'],
		[0.12, '#2a2b25'],
		[0.88, '#1c1e1c'],
		[1, '#12191b']
	]);
	c.fill('evenodd');
	c.restore();
	c.save();
	c.beginPath();
	c.roundRect(b, b, pw - b * 2, ph - b * 2, r);
	c.clip();
	// the inner shadow the bezel throws on the glass
	c.shadowColor = 'rgba(0,0,0,0.75)';
	c.shadowBlur = 10 * u;
	c.lineWidth = 6 * u;
	c.strokeStyle = 'rgba(0,0,0,0.6)';
	c.beginPath();
	c.roundRect(b - 3 * u, b - 3 * u, pw - b * 2 + 6 * u, ph - b * 2 + 6 * u, r);
	c.stroke();
	c.shadowBlur = 0;
	// a faint glass sheen from the upper left
	c.fillStyle = grad(c, 0, 0, pw * 0.5, ph * 0.6, [
		[0, 'rgba(255,230,190,0.07)'],
		[0.5, 'rgba(255,230,190,0.02)'],
		[0.51, 'rgba(255,230,190,0)'],
		[1, 'rgba(255,230,190,0)']
	]);
	c.fillRect(0, 0, pw, ph);
	c.restore();
	// the bezel's lit inner lip (left and top warm, a thin yellow hot edge at the top)
	c.save();
	c.beginPath();
	c.roundRect(b + 0.5, b + 0.5, pw - b * 2 - 1, ph - b * 2 - 1, r);
	c.strokeStyle = grad(c, 0, 0, pw, 0, [
		[0, 'rgba(255,200,140,0.4)'],
		[0.5, 'rgba(255,196,60,0.25)'],
		[1, 'rgba(29,58,66,0.4)']
	]);
	c.lineWidth = 1 * u;
	c.stroke();
	c.restore();
}

/** the "+1" pops a game leaves (madArcade.ts `fx`) */
function pops(c: Ctx, m: ArcGame, pw: number, ph: number, u: number) {
	for (const f of m.fx) {
		const a = 1 - f.a / 0.9;
		c.save();
		c.globalAlpha = Math.max(0, a);
		const y = f.y * ph - f.a * 40 * u, size = 13 + (1 - a) * 4;
		text(c, f.text, f.x * pw, y, size, f.good ? fireFill(c, y - size * 0.35 * u + size * 0.3 * u, size * u) : WF.red, u, { glow: f.good ? 'rgba(255,120,24,0.8)' : 'rgba(255,42,20,0.8)' });
		c.restore();
	}
}

function rays(c: Ctx, x: number, y: number, r: number, t: number, col: string) {
	c.save();
	c.translate(x, y);
	c.rotate(t * 0.4);
	c.fillStyle = col;
	for (let i = 0; i < 14; i++) {
		c.rotate((Math.PI * 2) / 14);
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(r, -r * 0.12);
		c.lineTo(r, r * 0.12);
		c.closePath();
		c.fill();
	}
	c.restore();
}

export function drawArc(c: Ctx, m: ArcGame, pw: number, ph: number, motion = true) {
	motionOn = motion;
	const u = ph / 270;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.save();
	if (m.kind === 'heli') heli(c, m, pw, ph, u);
	else if (m.kind === 'duel') duel(c, m, pw, ph, u);
	else if (m.kind === 'trip') trip(c, m, pw, ph, u);
	else hack(c, m, pw, ph, u);
	c.restore();
	pops(c, m, pw, ph, u);
	// the bezel doesn't move: drawn once per canvas size
	c.drawImage(cached('bezel', pw, ph, (b) => bezel(b, pw, ph, u)), 0, 0);
	gradeScreen(c, pw, ph, moving());
	drawHud(c, pw, u);
	const I = INFO[m.kind];
	if (m.t < READY) titleCard(c, m, pw, ph, u, I);
	else if (m.over) result(c, m, pw, ph, u, I);
	c.textAlign = 'start';
	c.textBaseline = 'alphabetic';
}

function titleCard(c: Ctx, m: ArcGame, pw: number, ph: number, u: number, I: (typeof INFO)['heli']) {
	const k = m.t / READY;
	const out = Math.max(0, (m.t - (READY - 0.25)) / 0.25);
	const inn = Math.min(1, m.t / 0.25);
	c.save();
	c.globalAlpha = inn * (1 - out);
	c.fillStyle = 'rgba(6,5,4,0.55)';
	c.fillRect(0, 0, pw, ph);
	const w = Math.min(pw * 0.86, 420 * u), h = 132 * u, x = (pw - w) / 2, y = (ph - h) / 2 + (1 - inn) * 20 * u;
	wfPanel(c, x, y, w, h, 6 * u);
	// the game's own colour as a thin accent under the top edge (so each game keeps its identity)
	c.fillStyle = grad(c, x, 0, x + w, 0, [
		[0, 'rgba(0,0,0,0)'],
		[0.5, I.col],
		[1, 'rgba(0,0,0,0)']
	]);
	c.globalAlpha *= 0.6;
	c.fillRect(x + 12 * u, y + 3 * u, w - 24 * u, 1.2 * u);
	c.globalAlpha = inn * (1 - out);
	text(c, 'MADNESS SPECIAL', pw / 2, y + 22 * u, 8.5, WF.hudText, u, { weight: 600, stroke: 0 });
	text(c, I.title, pw / 2, y + 58 * u, 32, fireFill(c, y + 58 * u - 32 * 0.35 * u + 9.6 * u, 32 * u), u, { weight: 800, glow: 'rgba(255,90,26,0.8)' });
	text(c, I.how, pw / 2, y + 82 * u, 10.5, WF.hudText, u, { weight: 600, stroke: 0 });
	text(c, `WIN: ${I.prize.toUpperCase()}`, pw / 2, y + 104 * u, 9.5, WF.scoreMid, u, { weight: 700, stroke: 0 });
	// the countdown ring: a dark track with a thin yellow edge, burning down in the fire colours
	const rx = x + w - 26 * u, ry = y + 24 * u, r = 11 * u;
	c.lineWidth = 3.4 * u;
	c.strokeStyle = 'rgba(255,255,255,0.08)';
	c.beginPath();
	c.arc(rx, ry, r, 0, Math.PI * 2);
	c.stroke();
	c.lineWidth = 0.8 * u;
	c.strokeStyle = 'rgba(255,196,60,0.7)';
	c.beginPath();
	c.arc(rx, ry, r + 2.2 * u, 0, Math.PI * 2);
	c.stroke();
	c.lineWidth = 3 * u;
	c.strokeStyle = grad(c, rx - r, 0, rx + r, 0, [
		[0, WF.red],
		[1, WF.redHot]
	]);
	c.beginPath();
	c.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k));
	c.stroke();
	text(c, String(Math.max(1, Math.ceil(READY - m.t))), rx, ry + 3.6 * u, 10, WF.hudText, u, { stroke: 0 });
	c.restore();
}

function result(c: Ctx, m: ArcGame, pw: number, ph: number, u: number, I: (typeof INFO)['heli']) {
	const a = Math.min(1, m.hold / 0.2);
	const pop = 1 + Math.max(0, 0.25 - m.hold) * 2;
	c.save();
	c.globalAlpha = a;
	c.fillStyle = m.won ? 'rgba(20,12,4,0.5)' : 'rgba(26,6,4,0.58)';
	c.fillRect(0, 0, pw, ph);
	rays(c, pw / 2, ph * 0.44, Math.max(pw, ph) * 0.8, m.hold, m.won ? 'rgba(255,170,60,0.07)' : 'rgba(255,58,20,0.06)');
	c.translate(pw / 2, ph * 0.44);
	c.scale(pop, pop);
	text(
		c,
		m.won ? 'SUCCESS!' : 'FAILED!',
		0,
		0,
		44,
		m.won
			? fireFill(c, -44 * 0.35 * u + 13.2 * u, 44 * u)
			: grad(c, 0, -40 * u, 0, 0, [
					[0, '#ffb09a'],
					[0.5, WF.red],
					[1, '#8a1408']
				]),
		u,
		{ weight: 800, glow: m.won ? 'rgba(255,90,26,0.8)' : 'rgba(255,42,20,0.7)' }
	);
	c.restore();
	c.save();
	c.globalAlpha = a;
	const sub = m.won ? I.prize.toUpperCase() : `${WHY[m.why] ?? ''} · no reward`.toUpperCase();
	const w = Math.min(pw * 0.8, 320 * u), h = 24 * u, x = (pw - w) / 2, y = ph * 0.52;
	wfPanel(c, x, y, w, h, 4 * u, { edge: m.won });
	text(c, sub, pw / 2, y + 15.5 * u, 10, m.won ? WF.scoreMid : WF.hudText, u, { weight: 600, stroke: 0 });
	c.restore();
}

// ---------- heli ----------

function terrainTile(c: Ctx, w: number, h: number, u: number) {
	const r = seeded(42);
	c.fillStyle = '#4e5236';
	c.fillRect(0, 0, w, h);
	// fields with crop rows
	const cols = 4, rows = 2;
	const tints = ['#5a6038', '#4a5030', '#6a6a40', '#7a6e48', '#56603a', '#44492c', '#62683c', '#806e4a'];
	for (let j = 0; j < rows; j++)
		for (let i = 0; i < cols; i++) {
			const x = (i * w) / cols, y = (j * h) / rows, fw = w / cols, fh = h / rows;
			c.fillStyle = tints[(i + j * 3) % tints.length];
			c.fillRect(x + 2 * u, y + 2 * u, fw - 4 * u, fh - 4 * u);
			c.save();
			c.beginPath();
			c.rect(x + 2 * u, y + 2 * u, fw - 4 * u, fh - 4 * u);
			c.clip();
			c.strokeStyle = 'rgba(0,0,0,0.12)';
			c.lineWidth = 1.5 * u;
			const ang = (i + j) % 2 ? 0 : Math.PI / 2;
			for (let d = -fh; d < fw + fh; d += 6 * u) {
				c.beginPath();
				if (ang) {
					c.moveTo(x + d, y);
					c.lineTo(x + d, y + fh);
				} else {
					c.moveTo(x, y + d);
					c.lineTo(x + fw, y + d);
				}
				c.stroke();
			}
			c.restore();
			// hedge line
			c.strokeStyle = '#2e3420';
			c.lineWidth = 3 * u;
			c.strokeRect(x + 2 * u, y + 2 * u, fw - 4 * u, fh - 4 * u);
		}
	// the winding road (repeats every tile height)
	const roadX = (y: number) => w * 0.56 + Math.sin((y / h) * Math.PI * 2) * w * 0.08;
	for (const [wid, col] of [
		[30 * u, '#4e4232'],
		[24 * u, '#7e6c4e'],
		[2 * u, 'rgba(255,220,170,0.18)']
	] as const) {
		c.strokeStyle = col;
		c.lineWidth = wid;
		c.beginPath();
		for (let y = -10; y <= h + 10; y += 6) c.lineTo(roadX(y), y);
		c.stroke();
	}
	// farmhouses
	for (const [fx, fy] of [
		[0.18, 0.3],
		[0.8, 0.72]
	]) {
		const x = fx * w, y = fy * h, bw = 34 * u, bh = 24 * u;
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.fillRect(x - bw / 2 + 5 * u, y - bh / 2 + 5 * u, bw, bh);
		// the roof's two slopes: the left one catches the low sun
		c.fillStyle = '#8a5a44';
		c.fillRect(x - bw / 2, y - bh / 2, bw / 2, bh);
		c.fillStyle = '#5a3a30';
		c.fillRect(x, y - bh / 2, bw / 2, bh);
		c.fillStyle = '#3a2420';
		c.fillRect(x - 1 * u, y - bh / 2, 2 * u, bh);
	}
	// a crater
	const cx = w * 0.33, cy = h * 0.78;
	c.fillStyle = '#3a2e1e';
	c.beginPath();
	c.ellipse(cx, cy, 16 * u, 12 * u, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#241c12';
	c.beginPath();
	c.ellipse(cx + 2 * u, cy + 2 * u, 9 * u, 7 * u, 0, 0, Math.PI * 2);
	c.fill();
	// trees (inside the tile so it repeats cleanly)
	for (let i = 0; i < 22; i++) {
		const x = 20 * u + r() * (w - 40 * u), y = 20 * u + r() * (h - 40 * u);
		if (Math.abs(x - roadX(y)) < 26 * u) continue;
		const s = (7 + r() * 6) * u;
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.beginPath();
		c.arc(x + s * 0.5, y + s * 0.5, s, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#2c3820';
		c.beginPath();
		c.arc(x, y, s, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#44522c';
		c.beginPath();
		c.arc(x - s * 0.25, y - s * 0.25, s * 0.62, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,210,140,0.22)';
		c.beginPath();
		c.arc(x - s * 0.4, y - s * 0.4, s * 0.25, 0, Math.PI * 2);
		c.fill();
	}
}

/** where the burning farmhouse sits on the tile (fractions of the tile) */
const FARM_FIRE = [0.8, 0.72] as const;
function heliLight(c: Ctx, w: number, h: number) {
	c.fillStyle = grad(c, 0, 0, w, 0, [
		[0, 'rgba(255,190,120,0.14)'],
		[0.5, 'rgba(255,190,120,0)'],
		[1, 'rgba(29,58,66,0.24)']
	]);
	c.fillRect(0, 0, w, h);
	// scorched ground round the burning farmhouse
	const g = c.createRadialGradient(FARM_FIRE[0] * w, FARM_FIRE[1] * h, 0, FARM_FIRE[0] * w, FARM_FIRE[1] * h, w * 0.08);
	g.addColorStop(0, 'rgba(20,14,10,0.5)');
	g.addColorStop(1, 'rgba(20,14,10,0)');
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
}

/** the painted farmland as a tile that repeats top to bottom: the picture's top strip fades in over its bottom */
function heliPicTile(pw: number, th: number): HTMLCanvasElement | null {
	const img = miniPic('heli-terrain');
	if (!img) return null;
	return cached('heli-pic', pw, th, (t) => {
		t.drawImage(img, 0, 0, pw, th);
		const band = th * 0.14;
		const fade = document.createElement('canvas');
		fade.width = Math.ceil(pw);
		fade.height = Math.ceil(band);
		const f = fade.getContext('2d')!;
		f.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * 0.14, 0, 0, pw, band);
		f.globalCompositeOperation = 'destination-in';
		const g = f.createLinearGradient(0, 0, 0, band);
		g.addColorStop(0, 'rgba(0,0,0,0)');
		g.addColorStop(1, 'rgba(0,0,0,1)');
		f.fillStyle = g;
		f.fillRect(0, 0, pw, band);
		t.drawImage(fade, 0, th - band);
	});
}

function heli(c: Ctx, m: HeliRun, pw: number, ph: number, u: number) {
	const th = ph * 1.2;
	const tile = heliPicTile(pw, th) ?? cached('heli-wf', pw, th, (t) => {
		terrainTile(t, pw, th, u);
		heliLight(t, pw, th);
	});
	const off = (m.scroll * ph) % th;
	for (let y = off - th; y < ph; y += th) c.drawImage(tile, 0, y);
	// the burning farmhouse (one fire on screen), its smoke drifting with the chopper's wash
	for (let y = off - th; y < ph; y += th) {
		const fx = FARM_FIRE[0] * pw, fy = y + FARM_FIRE[1] * th;
		if (fy < -60 * u || fy > ph + 40 * u) continue;
		fireGlow(c, fx, fy, 60 * u, 0.4 + 0.06 * Math.sin(m.t * 11));
		flame(c, fx - 4 * u, fy + 6 * u, 16 * u, 18 * u, m.t, 2);
		smokeColumn(c, fx, fy - 6 * u, 120 * u, m.t, 3, moving(), 4);
	}
	// soldiers from above
	for (const s of m.soldiers) {
		const x = s.x * pw, y = s.y * ph, r = 9 * u;
		const ang = Math.atan2(s.vy + 0.06, s.vx);
		if (s.dead >= 0) {
			c.save();
			c.globalAlpha = Math.max(0, 1 - s.dead / 3);
			c.fillStyle = 'rgba(150,15,15,0.75)';
			c.beginPath();
			c.ellipse(x, y, r * (1.2 + Math.min(1, s.dead * 3)), r * 0.9, ang, 0, Math.PI * 2);
			c.fill();
			c.translate(x, y);
			c.rotate(ang + 1.2);
			c.fillStyle = '#4a4a30';
			c.fillRect(-r * 1.1, -r * 0.4, r * 2.2, r * 0.8);
			c.fillStyle = '#3c4a26';
			c.beginPath();
			c.arc(r * 1.2, 0, r * 0.45, 0, Math.PI * 2);
			c.fill();
			c.restore();
			continue;
		}
		c.save();
		c.translate(x + r * 0.45, y + r * 0.45);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.beginPath();
		c.ellipse(0, 0, r * 0.9, r * 1.1, ang, 0, Math.PI * 2);
		c.fill();
		c.restore();
		c.save();
		c.translate(x, y);
		c.rotate(ang);
		const step = Math.sin(m.t * 16 + s.x * 40) * r * 0.45;
		c.fillStyle = '#26261a';
		c.fillRect(-r * 0.3 + step, -r * 0.62, r * 0.55, r * 0.32);
		c.fillRect(-r * 0.3 - step, r * 0.3, r * 0.55, r * 0.32);
		// body + pack
		c.fillStyle = '#56603a';
		c.beginPath();
		c.ellipse(0, 0, r * 0.62, r * 0.95, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#3c4428';
		c.fillRect(-r * 0.7, -r * 0.42, r * 0.38, r * 0.84);
		// rifle forward
		c.fillStyle = '#151515';
		c.fillRect(r * 0.15, r * 0.28, r * 1.35, r * 0.18);
		c.fillStyle = '#6a4a2a';
		c.fillRect(r * 0.05, r * 0.26, r * 0.4, r * 0.22);
		// helmet
		c.fillStyle = '#44522c';
		c.beginPath();
		c.arc(r * 0.08, 0, r * 0.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.18)';
		c.beginPath();
		c.arc(-r * 0.05, -r * 0.15, r * 0.2, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	// the rotor's shadow sweeping across
	c.save();
	c.translate(pw * 0.55, ph * 0.45);
	c.rotate(m.t * 9);
	c.fillStyle = 'rgba(0,0,0,0.08)';
	for (let i = 0; i < 4; i++) {
		c.rotate(Math.PI / 2);
		c.fillRect(0, -5 * u, pw * 0.8, 10 * u);
	}
	c.restore();
	// impacts: dust + a spark; the newest gets a tracer from the gun
	const gx = pw * 0.07, gy = ph * 0.98;
	const target = Math.atan2(m.cy * ph - gy, m.cx * pw - gx);
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const h of m.hits) {
		const x = h.x * pw, y = h.y * ph;
		if (h.a < 0.05) {
			c.strokeStyle = 'rgba(255,220,120,0.9)';
			c.lineWidth = 2.2 * u;
			c.shadowColor = '#ffb030';
			c.shadowBlur = 8 * u;
			c.beginPath();
			c.moveTo(gx + Math.cos(target) * 90 * u, gy + Math.sin(target) * 90 * u);
			c.lineTo(x, y);
			c.stroke();
			c.shadowBlur = 0;
		}
		if (h.a < 0.08) {
			c.fillStyle = 'rgba(255,230,160,0.8)';
			c.beginPath();
			c.arc(x, y, 4 * u, 0, Math.PI * 2);
			c.fill();
		}
	}
	c.restore();
	for (const h of m.hits) {
		c.fillStyle = `rgba(190,165,120,${0.55 * (1 - h.a / 0.5)})`;
		c.beginPath();
		c.arc(h.x * pw, h.y * ph, (3 + h.a * 24) * u, 0, Math.PI * 2);
		c.fill();
	}
	// the reticle: locks green over a soldier
	const cx = m.cx * pw, cy = m.cy * ph, cr = 16 * u;
	const lock = m.soldiers.some((s) => s.dead < 0 && Math.hypot((s.x - m.cx) * pw, (s.y - m.cy) * ph) < cr * 1.1);
	const rc = lock ? '#5aff7a' : '#ff3a2a';
	c.save();
	c.strokeStyle = rc;
	c.shadowColor = rc;
	c.shadowBlur = 6 * u;
	c.lineWidth = 2 * u;
	const pulse = 1 + Math.sin(m.t * 10) * 0.06;
	c.beginPath();
	c.arc(cx, cy, cr * pulse, 0, Math.PI * 2);
	c.stroke();
	for (let i = 0; i < 4; i++) {
		const a = (i * Math.PI) / 2;
		c.beginPath();
		c.moveTo(cx + Math.cos(a) * cr * 0.45, cy + Math.sin(a) * cr * 0.45);
		c.lineTo(cx + Math.cos(a) * cr * 1.5, cy + Math.sin(a) * cr * 1.5);
		c.stroke();
	}
	c.fillStyle = rc;
	c.fillRect(cx - 1 * u, cy - 1 * u, 2 * u, 2 * u);
	c.restore();
	// the cabin: frame, a strap, the door gun
	c.fillStyle = grad(c, 0, 0, 28 * u, 0, [
		[0, '#14130f'],
		[1, '#34352c']
	]);
	c.fillRect(0, 0, 28 * u, ph);
	c.fillStyle = grad(c, pw - 22 * u, 0, pw, 0, [
		[0, '#22282a'],
		[1, '#0c1214']
	]);
	c.fillRect(pw - 22 * u, 0, 22 * u, ph);
	c.fillStyle = '#1c1d18';
	c.fillRect(0, 0, pw, 6 * u);
	c.fillRect(0, ph - 16 * u, pw, 16 * u);
	c.fillStyle = 'rgba(255,196,60,0.3)';
	c.fillRect(0, ph - 16 * u, pw, 0.8 * u);
	c.fillStyle = '#8a8478';
	for (let y = 16 * u; y < ph; y += 26 * u) {
		c.beginPath();
		c.arc(18 * u, y, 1.6 * u, 0, Math.PI * 2);
		c.arc(pw - 11 * u, y, 1.6 * u, 0, Math.PI * 2);
		c.fill();
	}
	c.save();
	c.translate(gx, gy);
	c.rotate(target);
	c.fillStyle = grad(c, 0, -9 * u, 0, 9 * u, [
		[0, '#4a4f53'],
		[0.4, '#2a2e31'],
		[1, '#14171a']
	]);
	c.fillRect(-14 * u, -9 * u, 46 * u, 18 * u);
	c.fillStyle = grad(c, 0, -4 * u, 0, 4 * u, [
		[0, '#5a6064'],
		[1, '#22262a']
	]);
	c.fillRect(30 * u, -4 * u, 60 * u, 8 * u);
	c.fillStyle = '#111';
	c.fillRect(84 * u, -2.5 * u, 18 * u, 5 * u);
	c.fillStyle = '#4a5560';
	c.fillRect(6 * u, -12 * u, 16 * u, 4 * u);
	if (m.hits.some((h) => h.a < 0.04)) {
		c.globalCompositeOperation = 'lighter';
		c.fillStyle = 'rgba(255,200,90,0.9)';
		c.beginPath();
		c.moveTo(102 * u, 0);
		c.lineTo(118 * u, -7 * u);
		c.lineTo(126 * u, 0);
		c.lineTo(118 * u, 7 * u);
		c.closePath();
		c.fill();
	}
	c.restore();
	vignette(c, pw, ph, 0.3);
	hud(c, pw, u, `${Math.ceil(m.left)} s LEFT`, `${m.kills} / ${HELI_TARGET} DOWN`, m.kills / HELI_TARGET, '#ff3a2a', '#ffd23a');
}

// ---------- duel ----------

function westernStreet(c: Ctx, w: number, h: number, u: number) {
	const hor = h * 0.56;
	c.fillStyle = grad(c, 0, 0, 0, hor, [
		[0, WF.skyTop],
		[0.5, WF.skyMid],
		[0.82, WF.skyLow],
		[1, WF.skyHorizon]
	]);
	c.fillRect(0, 0, w, hor);
	// sun glow
	const sg = c.createRadialGradient(w / 2, hor, 0, w / 2, hor, h * 0.5);
	sg.addColorStop(0, 'rgba(255,220,160,0.85)');
	sg.addColorStop(0.2, 'rgba(255,190,120,0.35)');
	sg.addColorStop(1, 'rgba(255,170,100,0)');
	c.fillStyle = sg;
	c.fillRect(0, 0, w, hor);
	c.fillStyle = '#ffe2b0';
	c.beginPath();
	c.arc(w / 2, hor, 34 * u, Math.PI, 0);
	c.fill();
	// cloud streaks
	c.fillStyle = 'rgba(255,190,140,0.18)';
	for (const [x, y, l] of [
		[0.15, 0.18, 0.3],
		[0.6, 0.12, 0.35],
		[0.4, 0.3, 0.25],
		[0.8, 0.26, 0.2]
	]) {
		rr(c, x * w, y * h, l * w, 4 * u, 2 * u);
		c.fill();
	}
	// mesas
	c.fillStyle = '#4a4440';
	c.beginPath();
	c.moveTo(0, hor);
	c.lineTo(w * 0.04, hor - 40 * u);
	c.lineTo(w * 0.2, hor - 42 * u);
	c.lineTo(w * 0.24, hor - 10 * u);
	c.lineTo(w * 0.3, hor);
	c.moveTo(w * 0.68, hor);
	c.lineTo(w * 0.73, hor - 50 * u);
	c.lineTo(w * 0.9, hor - 52 * u);
	c.lineTo(w * 0.94, hor - 20 * u);
	c.lineTo(w, hor - 18 * u);
	c.lineTo(w, hor);
	c.fill();
	// the street in perspective
	c.fillStyle = grad(c, 0, hor, 0, h, [
		[0, '#c09a6a'],
		[0.4, '#a08458'],
		[1, '#54422e']
	]);
	c.fillRect(0, hor, w, h - hor);
	c.strokeStyle = 'rgba(80,40,10,0.18)';
	c.lineWidth = 1.5 * u;
	for (let i = -6; i <= 6; i++) {
		c.beginPath();
		c.moveTo(w / 2 + i * 6 * u, hor);
		c.lineTo(w / 2 + i * w * 0.18, h);
		c.stroke();
	}
	// buildings on both sides (perspective boxes)
	const fronts: [string, string][] = [
		['SALOON', '#5e4630'],
		['BANK', '#585044'],
		['SHERIFF', '#56402c'],
		['HOTEL', '#604a34']
	];
	for (const side of [-1, 1]) {
		for (let i = 0; i < 2; i++) {
			const [name, col] = fronts[i + (side > 0 ? 2 : 0)];
			const near = i === 0;
			const x0 = w / 2 + side * (near ? w * 0.5 : w * 0.3);
			const x1 = w / 2 + side * (near ? w * 0.3 : w * 0.16);
			const top0 = near ? h * 0.06 : h * 0.26, top1 = near ? h * 0.26 : h * 0.38;
			const bot0 = near ? h * 1.0 : h * 0.78, bot1 = near ? h * 0.78 : h * 0.66;
			// the left side of the street faces the sun a little (warmer), the right side sits in teal shade
			c.fillStyle = side < 0 ? sideGrad(c, Math.min(x0, x1), Math.max(x0, x1), col) : grad(c, Math.min(x0, x1), 0, Math.max(x0, x1), 0, [
				[0, col],
				[1, '#2a3034']
			]);
			c.beginPath();
			c.moveTo(x0, top0);
			c.lineTo(x1, top1);
			c.lineTo(x1, bot1);
			c.lineTo(x0, bot0);
			c.closePath();
			c.fill();
			// planks
			c.strokeStyle = 'rgba(0,0,0,0.18)';
			c.lineWidth = 1 * u;
			for (let k = 1; k < 8; k++) {
				const f = k / 8;
				c.beginPath();
				c.moveTo(x0, top0 + (bot0 - top0) * f);
				c.lineTo(x1, top1 + (bot1 - top1) * f);
				c.stroke();
			}
			// lit windows
			for (const f of [0.3, 0.65]) {
				const wx = x0 + (x1 - x0) * f, wtop = top0 + (top1 - top0) * f, wbot = bot0 + (bot1 - bot0) * f;
				const wh = (wbot - wtop) * 0.18, wy = wtop + (wbot - wtop) * 0.32;
				c.fillStyle = '#e8a456';
				c.fillRect(wx - side * 2 * u, wy, side * -Math.abs(x1 - x0) * 0.12, wh);
			}
			// porch roof + posts
			c.fillStyle = 'rgba(40,20,10,0.6)';
			c.beginPath();
			c.moveTo(x0, top0 + (bot0 - top0) * 0.55);
			c.lineTo(x1, top1 + (bot1 - top1) * 0.55);
			c.lineTo(x1 - side * 10 * u, top1 + (bot1 - top1) * 0.6);
			c.lineTo(x0 - side * 26 * u, top0 + (bot0 - top0) * 0.62);
			c.closePath();
			c.fill();
			// the sign
			const sx = (x0 + x1) / 2, sy = (top0 + top1) / 2 + 6 * u;
			c.save();
			c.font = `900 ${(near ? 11 : 7) * u}px ${FONT}`;
			c.textAlign = 'center';
			c.fillStyle = '#221a12';
			const tw = c.measureText(name).width + 10 * u;
			c.fillRect(sx - tw / 2, sy - (near ? 11 : 7) * u, tw, (near ? 14 : 9) * u);
			c.fillStyle = 'rgba(255,196,60,0.5)';
			c.fillRect(sx - tw / 2, sy - (near ? 11 : 7) * u, tw, 0.7 * u);
			c.fillStyle = WF.hudText;
			c.fillText(name, sx, sy);
			c.restore();
		}
	}
	// a water tower far away
	const wx = w * 0.62, wy = hor - 30 * u;
	c.fillStyle = '#2e2c2a';
	c.fillRect(wx - 10 * u, wy - 10 * u, 20 * u, 12 * u);
	c.fillRect(wx - 9 * u, wy + 2 * u, 2 * u, 28 * u);
	c.fillRect(wx + 7 * u, wy + 2 * u, 2 * u, 28 * u);
}

function outlaw(c: Ctx, x: number, y: number, h: number, t: number, down: number, draw: boolean, front: boolean) {
	c.save();
	c.translate(x, y);
	if (down > 0) c.rotate(Math.min(1.45, down * 3.5));
	else c.rotate(Math.sin(t * 2.2) * 0.012);
	const body = front ? '#1a0d08' : '#2a1610';
	// shadow on the street
	c.fillStyle = 'rgba(40,15,5,0.35)';
	c.beginPath();
	c.ellipse(h * 0.1, 0, h * 0.28, h * 0.04, 0, 0, Math.PI * 2);
	c.fill();
	// the GPT-painted outlaw (miniPics.ts, 2026-12-02) when it has loaded
	if (drawSprite(c, draw ? 'duel-outlaw-draw' : 'duel-outlaw', 0, h * 0.01, h * 1.06)) {
		c.restore();
		return;
	}
	c.fillStyle = body;
	// boots + legs
	c.fillRect(-h * 0.11, -h * 0.42, h * 0.08, h * 0.4);
	c.fillRect(h * 0.03, -h * 0.42, h * 0.08, h * 0.4);
	c.fillRect(-h * 0.14, -h * 0.04, h * 0.12, h * 0.04);
	c.fillRect(h * 0.02, -h * 0.04, h * 0.12, h * 0.04);
	// poncho
	c.beginPath();
	c.moveTo(-h * 0.24, -h * 0.4);
	c.lineTo(-h * 0.12, -h * 0.76);
	c.lineTo(h * 0.12, -h * 0.76);
	c.lineTo(h * 0.24, -h * 0.4);
	c.closePath();
	c.fill();
	// belt + holster
	c.fillStyle = '#5a3416';
	c.fillRect(-h * 0.14, -h * 0.45, h * 0.28, h * 0.035);
	c.fillStyle = '#3a200c';
	if (!draw) c.fillRect(h * 0.1, -h * 0.44, h * 0.06, h * 0.12);
	c.fillStyle = body;
	if (draw) {
		c.save();
		c.translate(h * 0.14, -h * 0.66);
		c.rotate(-1.35);
		c.fillRect(0, -h * 0.03, h * 0.3, h * 0.06);
		c.fillStyle = '#555';
		c.fillRect(h * 0.26, -h * 0.025, h * 0.12, h * 0.05);
		c.restore();
		c.fillStyle = 'rgba(255,220,120,0.9)';
		c.beginPath();
		c.arc(h * 0.12, -h * 1.05, h * 0.06, 0, Math.PI * 2);
		c.fill();
	}
	// head, bandana, hat
	c.fillStyle = body;
	c.beginPath();
	c.arc(0, -h * 0.84, h * 0.075, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#8a1a14';
	c.fillRect(-h * 0.07, -h * 0.82, h * 0.14, h * 0.04);
	c.fillStyle = body;
	const hatUp = down > 0 ? -down * h * 0.6 : 0;
	c.beginPath();
	c.ellipse(0, -h * 0.9 + hatUp, h * 0.2, h * 0.03, 0, 0, Math.PI * 2);
	c.fill();
	rr(c, -h * 0.09, -h * 1.0 + hatUp, h * 0.18, h * 0.1, h * 0.03);
	c.fill();
	// rim light from the sun behind
	if (front) {
		c.strokeStyle = 'rgba(255,170,80,0.55)';
		c.lineWidth = Math.max(1, h * 0.012);
		c.beginPath();
		c.moveTo(-h * 0.24, -h * 0.4);
		c.lineTo(-h * 0.12, -h * 0.76);
		c.lineTo(h * 0.12, -h * 0.76);
		c.lineTo(h * 0.24, -h * 0.4);
		c.stroke();
	}
	c.restore();
}

function revolver(c: Ctx, pw: number, ph: number, u: number, kick: number, flash: boolean) {
	c.save();
	c.translate(pw * 0.7, ph + 8 * u);
	c.rotate(-0.15 - kick * 0.5);
	if (drawSprite(c, 'duel-revolver', 22 * u, 14 * u, 160 * u, 0.5, 1)) {
		if (flash) {
			c.globalCompositeOperation = 'lighter';
			const g = c.createRadialGradient(10 * u, -150 * u, 0, 10 * u, -150 * u, 34 * u);
			g.addColorStop(0, 'rgba(255,240,170,1)');
			g.addColorStop(0.4, 'rgba(255,138,26,0.8)');
			g.addColorStop(1, 'rgba(255,58,18,0)');
			c.fillStyle = g;
			c.beginPath();
			c.arc(10 * u, -150 * u, 34 * u, 0, Math.PI * 2);
			c.fill();
		}
		c.restore();
		return;
	}
	// glove + sleeve
	c.fillStyle = sideGrad(c, -22 * u, 22 * u, WF.clothDark);
	rr(c, -22 * u, -40 * u, 44 * u, 60 * u, 8 * u);
	c.fill();
	c.fillStyle = sideGrad(c, -16 * u, 14 * u, WF.glove);
	rr(c, -16 * u, -52 * u, 30 * u, 26 * u, 6 * u);
	c.fill();
	// grip + frame
	c.fillStyle = sideGrad(c, -8 * u, 8 * u, WF.wood);
	rr(c, -8 * u, -70 * u, 16 * u, 28 * u, 4 * u);
	c.fill();
	c.fillStyle = grad(c, -8 * u, 0, 8 * u, 0, [
		[0, '#f6f8fa'],
		[0.4, '#a9b2bc'],
		[0.6, '#3a3f47'],
		[1, '#6e625a']
	]);
	c.fillRect(-7 * u, -96 * u, 14 * u, 30 * u);
	// cylinder with flutes
	c.fillStyle = chromeGrad(c, -94 * u, -76 * u);
	rr(c, -10 * u, -94 * u, 20 * u, 18 * u, 5 * u);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (let i = -1; i <= 1; i++) c.fillRect(i * 6 * u - 1 * u, -92 * u, 2 * u, 14 * u);
	// barrel
	c.fillStyle = grad(c, -4 * u, 0, 4 * u, 0, [
		[0, '#e8ecf0'],
		[0.45, '#8a929a'],
		[1, '#2a2e34']
	]);
	c.fillRect(-4 * u, -138 * u, 8 * u, 46 * u);
	c.fillStyle = '#222';
	c.fillRect(-2 * u, -140 * u, 4 * u, 4 * u);
	if (flash) {
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(0, -150 * u, 0, 0, -150 * u, 30 * u);
		g.addColorStop(0, 'rgba(255,240,170,1)');
		g.addColorStop(0.4, 'rgba(255,138,26,0.8)');
		g.addColorStop(1, 'rgba(255,58,18,0)');
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, -150 * u, 30 * u, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

function duel(c: Ctx, m: Duel, pw: number, ph: number, u: number) {
	if (!drawBackdrop(c, 'duel-back', pw, ph))
		c.drawImage(
			cached('west', pw, ph, (t) => westernStreet(t, pw, ph, u)),
			0,
			0
		);
	// tumbleweed + dust
	const tx = ((m.t * 0.12) % 1.4) * pw - pw * 0.2, ty = ph * 0.86 - Math.abs(Math.sin(m.t * 5)) * 10 * u;
	c.save();
	c.translate(tx, ty);
	c.rotate(m.t * 6);
	c.strokeStyle = '#6a5434';
	c.lineWidth = 1.5 * u;
	for (let i = 0; i < 6; i++) {
		c.beginPath();
		c.ellipse(0, 0, 10 * u, 6 * u, (i * Math.PI) / 6, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
	c.fillStyle = 'rgba(255,220,170,0.28)';
	for (let i = 0; i < 16; i++) {
		const x = ((i * 0.137 + m.t * 0.03 * (1 + (i % 3))) % 1) * pw, y = ph * (0.45 + ((i * 37) % 50) / 100);
		c.fillRect(x, y, 1.5 * u, 1.5 * u);
	}
	// the outlaws: the one you face in front, the others behind
	for (let i = DUEL_ROUNDS - 1; i >= 0; i--) {
		if (i < m.round) continue;
		const front = i === m.round;
		const x = pw / 2 + (front ? 0 : (i - m.round === 1 ? -1 : 1) * 62 * u);
		const h = (front ? 132 : 72) * u;
		outlaw(c, x, ph * (front ? 0.86 : 0.68), h, m.t + i, front && m.phase === 'down' ? m.pt : 0, front && m.lost && m.why === 'slow', front);
	}
	const shot = (m.phase === 'down' && m.pt < 0.1) || (m.won && m.hold < 0.1);
	revolver(c, pw, ph, u, m.phase === 'down' || m.won ? Math.max(0, 0.3 - m.pt) : 0, shot);
	if (shot) {
		c.fillStyle = 'rgba(255,240,190,0.35)';
		c.fillRect(0, 0, pw, ph);
	}
	if (m.lost && m.why === 'slow') {
		c.fillStyle = 'rgba(180,20,10,0.25)';
		c.fillRect(0, 0, pw, ph);
	}
	vignette(c, pw, ph, 0.4, '20,8,2');
	// letterbox bars with the thin warm line
	letterbox(c, pw, ph, 18 * u, 14 * u);
	// the call-outs
	if (m.playing) {
		if (m.phase === 'wait') {
			const dots = '.'.repeat(1 + (Math.floor(m.t * 3) % 3));
			text(c, `WAIT FOR IT${dots}`, pw / 2, ph * 0.3, 24, WF.hudText, u, { weight: 700 });
		} else if (m.phase === 'draw') {
			const sx = (Math.random() - 0.5) * 6 * u;
			text(c, 'DRAW!', pw / 2 + sx, ph * 0.33, 64, grad(c, 0, ph * 0.2, 0, ph * 0.34, [
				[0, WF.scoreTop],
				[0.5, WF.scoreMid],
				[1, WF.scoreBot]
			]), u, { weight: 800, glow: 'rgba(255,90,26,0.85)' });
		} else text(c, `${(m.times[m.times.length - 1] ?? 0).toFixed(2)} s`, pw / 2, ph * 0.3, 22, fireFill(c, ph * 0.3 - 22 * 0.35 * u + 6.6 * u, 22 * u), u, { weight: 700, glow: 'rgba(255,120,24,0.7)' });
	}
	// a bullet per outlaw: gold = down
	for (let i = 0; i < DUEL_ROUNDS; i++) {
		const x = pw / 2 - 20 * u + i * 20 * u, y = 13 * u;
		c.fillStyle = i < m.times.length ? sideGrad(c, x - 3 * u, x + 3 * u, WF.gold) : 'rgba(216,210,196,0.22)';
		rr(c, x - 3 * u, y - 8 * u, 6 * u, 12 * u, 3 * u);
		c.fill();
	}
}

// ---------- trip ----------

let leafPaths: Path2D[] | null = null;
function leaf(c: Ctx, x: number, y: number, s: number, t: number) {
	leafPaths ??= LEAF_PATHS.map((d) => new Path2D(d));
	c.save();
	c.translate(x, y);
	c.rotate(Math.sin(t * 3) * 0.3);
	c.scale(s / 12, s / 12);
	c.translate(-12, -14);
	c.shadowColor = '#fff3a0';
	c.shadowBlur = 10;
	c.fillStyle = '#ffd23a';
	for (const p of leafPaths) c.fill(p);
	c.shadowBlur = 0;
	c.strokeStyle = '#b8860b';
	c.lineWidth = 0.5;
	for (const p of leafPaths) c.stroke(p);
	c.restore();
}

function trip(c: Ctx, m: HolkTrip, pw: number, ph: number, u: number) {
	const sky = miniPic('trip-sky');
	if (sky) {
		// the painted sky drifts slowly (a little zoomed so the edges never show)
		const k = 1.12 + 0.04 * Math.sin(m.t * 0.4);
		const dw = pw * k, dh = ph * k;
		c.drawImage(sky, (pw - dw) / 2 + Math.sin(m.t * 0.23) * pw * 0.04, (ph - dh) / 2 + Math.cos(m.t * 0.31) * ph * 0.03, dw, dh);
	} else tripSky(c, m, pw, ph, u);
	tripRest(c, m, pw, ph, u, !!sky);
}

function tripSky(c: Ctx, m: HolkTrip, pw: number, ph: number, u: number) {
	// a flowing psychedelic sky
	const h0 = (m.t * 40) % 360;
	c.fillStyle = grad(c, 0, 0, pw * 0.3, ph, [
		[0, `hsl(${h0},45%,44%)`],
		[0.35, `hsl(${(h0 + 70) % 360},48%,46%)`],
		[0.7, `hsl(${(h0 + 150) % 360},45%,42%)`],
		[1, `hsl(${(h0 + 220) % 360},45%,36%)`]
	]);
	c.fillRect(0, 0, pw, ph);
	// a slow spiral of soft rings
	c.save();
	c.translate(pw * 0.62, ph * 0.5);
	c.rotate(m.t * 0.3);
	for (let i = 9; i > 0; i--) {
		c.strokeStyle = `hsla(${(h0 + i * 40) % 360},55%,70%,0.14)`;
		c.lineWidth = 10 * u;
		c.beginPath();
		c.ellipse(0, 0, i * 30 * u + Math.sin(m.t * 2 + i) * 6 * u, i * 20 * u, 0, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
	// wavy light bands
	c.fillStyle = 'rgba(255,255,255,0.1)';
	for (let k = 0; k < 3; k++) {
		c.beginPath();
		c.moveTo(0, ph);
		for (let x = 0; x <= pw; x += 12 * u) c.lineTo(x, ph * (0.35 + k * 0.2) + Math.sin(x / (40 * u) + m.t * (1.5 + k * 0.4)) * 14 * u);
		c.lineTo(pw, ph);
		c.fill();
	}
}

function tripRest(c: Ctx, m: HolkTrip, pw: number, ph: number, u: number, painted: boolean) {
	// red smoke columns, puffy, darker inside (painted cloud puffs stacked up when there are pictures)
	const puffs = [miniPic('trip-cloud-1'), miniPic('trip-cloud-2'), miniPic('trip-cloud-3')];
	for (const col of m.cols) {
		if (painted && puffs.every(Boolean)) {
			const x = col.x * pw, w = COL_W * pw * 1.5;
			for (const [y0, y1] of [
				[-20 * u, (col.gap - col.half) * ph],
				[(col.gap + col.half) * ph, ph + 20 * u]
			] as const) {
				const step = w * 0.5;
				const n = Math.max(1, Math.ceil((y1 - y0) / step));
				for (let i = 0; i <= n; i++) {
					const img = puffs[(i + Math.round(col.x * 7)) % 3]!;
					const y = y0 + ((y1 - y0) * i) / n;
					const h = (w * img.naturalHeight) / img.naturalWidth;
					const wob = Math.sin(y / (14 * u) + m.t * 2) * 3 * u;
					c.drawImage(img, x - w / 2 + wob, y - h / 2, w, h);
				}
			}
			if (col.leaf) leaf(c, x, col.gap * ph, 17 * u, m.t);
			continue;
		}
		const x = col.x * pw, w = COL_W * pw;
		const g = grad(c, x - w, 0, x + w, 0, [
			[0, '#c45a46'],
			[0.5, '#6a1c18'],
			[1, '#c45a46']
		]);
		for (const [y0, y1, dir] of [
			[-20 * u, (col.gap - col.half) * ph, 1],
			[(col.gap + col.half) * ph, ph + 20 * u, -1]
		] as const) {
			c.fillStyle = g;
			c.fillRect(x - w / 2, y0, w, y1 - y0);
			for (let y = y0; y < y1; y += 12 * u) {
				const wob = Math.sin(y / (10 * u) + m.t * 2) * 3 * u;
				c.beginPath();
				c.arc(x - w * 0.4 + wob, y, w * 0.36, 0, Math.PI * 2);
				c.arc(x + w * 0.4 - wob, y + 6 * u, w * 0.36, 0, Math.PI * 2);
				c.fill();
			}
			// the puffy end facing the gap
			const ey = dir > 0 ? y1 : y0;
			c.fillStyle = '#c86a54';
			for (const ox of [-0.35, 0.05, 0.4]) {
				c.beginPath();
				c.arc(x + ox * w, ey, w * 0.42, 0, Math.PI * 2);
				c.fill();
			}
			c.fillStyle = 'rgba(255,215,180,0.32)';
			c.beginPath();
			c.arc(x - w * 0.15, ey - dir * w * 0.12, w * 0.18, 0, Math.PI * 2);
			c.fill();
		}
		if (col.leaf) leaf(c, x, col.gap * ph, 17 * u, m.t);
	}
	// you: a fluffy smoke cloud with red eyes, a trail behind
	const x = TRIP_X * pw, y = m.y * ph, r = TRIP_R * ph * 1.55;
	for (let k = 1; k <= 5; k++) {
		c.fillStyle = `rgba(245,245,250,${0.32 - k * 0.055})`;
		c.beginPath();
		c.arc(x - k * 12 * u, y - m.vy * k * 10 * u, r * (0.75 - k * 0.09), 0, Math.PI * 2);
		c.fill();
	}
	const tilt = Math.max(-0.4, Math.min(0.4, m.vy * 0.5));
	c.save();
	c.translate(x, y);
	c.rotate(tilt);
	c.shadowColor = 'rgba(0,0,0,0.25)';
	c.shadowBlur = 6 * u;
	for (const [ox, oy, k, col] of [
		[-0.7, 0.2, 0.7, '#d8d8e4'],
		[0.7, 0.15, 0.75, '#dcdce8'],
		[0, 0, 1, '#f4f4fa'],
		[0.25, -0.55, 0.65, '#ffffff']
	] as const) {
		c.fillStyle = col;
		c.beginPath();
		c.arc(ox * r, oy * r, r * k, 0, Math.PI * 2);
		c.fill();
	}
	c.shadowBlur = 0;
	c.fillStyle = '#ff1a1a';
	c.shadowColor = '#ff1a1a';
	c.shadowBlur = 8 * u;
	c.beginPath();
	c.ellipse(-r * 0.25, -r * 0.05, r * 0.13, r * 0.09, 0, 0, Math.PI * 2);
	c.ellipse(r * 0.25, -r * 0.05, r * 0.13, r * 0.09, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	// danger haze at the top and bottom edges
	for (const [y0, y1] of [
		[0, ph * 0.06],
		[ph, ph * 0.94]
	]) {
		c.fillStyle = grad(c, 0, y0, 0, y1, [
			[0, 'rgba(255,30,30,0.45)'],
			[1, 'rgba(255,30,30,0)']
		]);
		c.fillRect(0, Math.min(y0, y1), pw, Math.abs(y1 - y0));
	}
	vignette(c, pw, ph, 0.35, '20,6,24');
	hud(c, pw, u, `${Math.ceil(m.left)} s LEFT`, m.leaves === 1 ? '1 LEAF' : `${m.leaves} LEAVES`, 1 - m.left / TRIP_T, '#7dff8a', '#ffd23a');
}

// ---------- hack ----------

const ARROW: Record<Arrow, number> = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };

function hack(c: Ctx, m: HackRun, pw: number, ph: number, u: number) {
	if (!drawBackdrop(c, 'hack-screen', pw, ph)) {
		c.fillStyle = '#010804';
		c.fillRect(0, 0, pw, ph);
	}
	// code rain
	c.font = `700 ${10 * u}px Consolas, monospace`;
	c.textAlign = 'center';
	const cols = Math.floor(pw / (12 * u));
	for (let i = 0; i < cols; i++) {
		const speed = 40 + ((i * 53) % 60);
		const head = ((m.t * speed * u + i * 97 * u) % (ph + 120 * u)) - 60 * u;
		for (let k = 0; k < 11; k++) {
			c.fillStyle = k === 0 ? 'rgba(210,255,220,0.95)' : `rgba(0,255,90,${0.5 - k * 0.042})`;
			c.fillText(String.fromCharCode(0x30a0 + ((i * 7 + k * 13 + Math.floor(m.t * 8)) % 90)), i * 12 * u + 6 * u, head - k * 12 * u);
		}
	}
	// the terminal window (shakes red on a wrong key)
	const bad = m.lost && m.hold < 0.4;
	const jx = bad ? (Math.random() - 0.5) * 8 * u : 0;
	const w = Math.min(pw * 0.8, 400 * u), h = ph * 0.62, x = (pw - w) / 2 + jx, y = ph * 0.2;
	const col = bad ? '#ff3a2a' : '#00ff6a';
	c.save();
	rr(c, x, y, w, h, 8 * u);
	c.fillStyle = 'rgba(0,14,6,0.92)';
	c.fill();
	c.strokeStyle = col;
	c.shadowColor = col;
	c.shadowBlur = 14 * u;
	c.lineWidth = 1.5 * u;
	c.stroke();
	c.restore();
	// title bar
	c.fillStyle = bad ? 'rgba(255,40,40,0.2)' : 'rgba(0,255,106,0.14)';
	c.fillRect(x + 1, y + 1, w - 2, 16 * u);
	for (const [i, cc] of [
		[0, '#ff5a4a'],
		[1, '#ffd23a'],
		[2, '#3aff6a']
	] as const) {
		c.fillStyle = cc;
		c.beginPath();
		c.arc(x + 10 * u + i * 9 * u, y + 8 * u, 2.6 * u, 0, Math.PI * 2);
		c.fill();
	}
	c.font = `700 ${8 * u}px Consolas, monospace`;
	c.textAlign = 'left';
	c.fillStyle = col;
	c.fillText('root@abscar:~# breach --enemy-comms', x + 40 * u, y + 11 * u);
	// layer segments
	const segW = (w - 40 * u) / HACK_LENGTHS.length;
	for (let i = 0; i < HACK_LENGTHS.length; i++) {
		const done = i < m.round || (m.won && i === m.round);
		c.fillStyle = done ? '#00ff6a' : i === m.round ? 'rgba(0,255,106,0.35)' : 'rgba(0,255,106,0.1)';
		c.fillRect(x + 20 * u + i * segW, y + 26 * u, segW - 4 * u, 4 * u);
	}
	c.textAlign = 'center';
	c.font = `700 ${9 * u}px Consolas, monospace`;
	c.fillStyle = '#b6ffcc';
	c.fillText(bad ? '!! ACCESS DENIED !!' : m.won ? '>> ACCESS GRANTED <<' : `LAYER ${Math.min(m.round + 1, HACK_LENGTHS.length)} / ${HACK_LENGTHS.length} · ENTER THE SEQUENCE`, pw / 2 + jx, y + 46 * u);
	// keycaps
	const code = m.code, n = code.length, size = Math.min(34 * u, (w - 60 * u) / n - 6 * u), gap = 6 * u;
	const x0 = pw / 2 + jx - (n * size + (n - 1) * gap) / 2, ky = y + h * 0.42;
	for (let i = 0; i < n; i++) {
		const kx = x0 + i * (size + gap);
		const done = i < m.at || m.won, next = i === m.at && m.playing;
		const press = done ? 3 * u : 0;
		c.fillStyle = done ? '#006a28' : '#0a2a14';
		rr(c, kx, ky + 4 * u, size, size, 6 * u);
		c.fill();
		c.fillStyle = done ? '#00e05a' : next ? '#1a5a30' : '#123a20';
		rr(c, kx, ky + press, size, size - 1 * u, 6 * u);
		c.fill();
		c.strokeStyle = next ? '#b6ffcc' : 'rgba(0,255,106,0.6)';
		c.lineWidth = (next ? 2 + Math.sin(m.t * 10) : 1) * u;
		c.stroke();
		c.save();
		c.translate(kx + size / 2, ky + press + size / 2);
		c.rotate(ARROW[code[i]]);
		c.fillStyle = done ? '#002a10' : '#b6ffcc';
		c.beginPath();
		c.moveTo(size * 0.28, 0);
		c.lineTo(-size * 0.06, -size * 0.24);
		c.lineTo(-size * 0.06, -size * 0.09);
		c.lineTo(-size * 0.28, -size * 0.09);
		c.lineTo(-size * 0.28, size * 0.09);
		c.lineTo(-size * 0.06, size * 0.09);
		c.lineTo(-size * 0.06, size * 0.24);
		c.closePath();
		c.fill();
		c.restore();
	}
	// the timer + a log
	if (m.playing) {
		const k = m.timeLeft / HACK_TIME;
		const bw = w - 80 * u, bx = pw / 2 - bw / 2 + jx, by = y + h * 0.76;
		c.fillStyle = 'rgba(0,255,106,0.12)';
		c.fillRect(bx, by, bw, 5 * u);
		c.fillStyle = k < 0.3 ? '#ff3a2a' : '#00ff6a';
		c.fillRect(bx, by, bw * k, 5 * u);
	}
	c.textAlign = 'left';
	c.font = `700 ${7.5 * u}px Consolas, monospace`;
	c.fillStyle = 'rgba(0,255,106,0.7)';
	const log = [`> handshake ... ok`, `> layer ${m.round + 1} keys: ${m.at}/${n}`, m.won ? '> uplink: enemies now friendly' : '> _'];
	log.forEach((l, i) => c.fillText(l, x + 16 * u, y + h - 26 * u + i * 9 * u));
	// scanlines + a green glow
	c.fillStyle = 'rgba(0,0,0,0.18)';
	for (let yy = 0; yy < ph; yy += 3 * u) c.fillRect(0, yy, pw, 1 * u);
	vignette(c, pw, ph, 0.6, '0,20,8');
}

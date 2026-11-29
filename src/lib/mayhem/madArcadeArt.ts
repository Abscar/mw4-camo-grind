/**
 * Abscars Madness: drawings for the five Madness minigames (madArcade.ts), our own. Each fills the whole canvas
 * (canvas pixels; `u` = one design pixel at 270 tall). Redrawn 2026-11-29 (the user: "kolla över dom visuellt och
 * snygga till ALLT"): richer scenes with light and depth, a shared title card (kicker, title, how to play, what you
 * win, a countdown ring), a shared HUD pill, result banners with rays, "+1" pops, a vignette.
 * Still parts of a scene (the kitchen, the western street, the terrain tile) are drawn once per canvas size into an
 * offscreen canvas.
 * - heli: farmland from a chopper's door (crop rows, a winding road, farmhouses, trees, a crater), the rotor's
 *   shadow sweeping over, soldiers from above (helmet, pack, rifle), tracers + muzzle flash from the door gun, a
 *   reticle that locks green over a target, the cabin frame.
 * - burger: a Burgi Burgers kitchen (subway tiles, a neon sign, steel hood, shelves, a grill), burgers with cheese
 *   drips, burnt ones smoking with embers, a red tray with a checkered liner that stacks what you catch.
 * - duel: a western street at dusk in perspective (saloon, bank, sheriff, water tower), letterbox bars, tumbleweed,
 *   outlaws with rim light, your revolver in first person, a bullet per round.
 * - trip: a flowing psychedelic sky, puffy red smoke columns, gold leaves, a smoke cloud with Abscar's red eyes and a
 *   trail.
 * - hack: green code rain behind a terminal window with keycaps, layer segments, a log, scanlines.
 */
import { LEAF_PATHS } from '../leaf.ts';
import {
	BURGER_STRIKES,
	BURGER_TARGET,
	COL_W,
	DUEL_ROUNDS,
	HACK_LENGTHS,
	HACK_TIME,
	HELI_TARGET,
	READY,
	TRAY_HALF,
	TRAY_Y,
	TRIP_R,
	TRIP_T,
	TRIP_X,
	type Arrow,
	type BurgerRain,
	type Duel,
	type HackRun,
	type HeliRun,
	type HolkTrip,
	type ArcGame
} from './madArcade.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, "Arial Black", sans-serif';

const INFO: Record<ArcGame['kind'], { title: string; how: string; prize: string; col: string; col2: string }> = {
	heli: { title: 'CHOPPER GUNNER', how: `Aim with the mouse, hold to shoot · ${HELI_TARGET} soldiers`, prize: 'Full health + 3 grenades', col: '#ff5a3a', col2: '#ffd23a' },
	burger: { title: 'BURGER RAIN', how: `Move the tray · catch ${BURGER_TARGET} burgers, dodge the burnt ones`, prize: '+$150 + 6 s god mode', col: '#ffb02e', col2: '#ffe98a' },
	duel: { title: 'QUICK DRAW', how: 'Wait for DRAW! … then click as fast as you can', prize: 'The 3 nearest drop · the rest run', col: '#ff7a2a', col2: '#ffd9a0' },
	trip: { title: 'HOLK TRIP', how: 'Click or jump to float up · dodge the red smoke', prize: '10 s slow-mo + full Holk Time', col: '#d04aff', col2: '#7dffb0' },
	hack: { title: 'HACK THE ENEMY', how: 'Type the arrows: arrow keys, WASD or ◀ ▲ ▼ ▶', prize: 'Nearby enemies fight for you', col: '#00ff6a', col2: '#b6ffcc' }
};
const WHY: Record<string, string> = {
	time: 'Out of time',
	burnt: 'Three burnt burgers',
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
		c.lineWidth = (o.stroke ?? Math.max(2, size * 0.18)) * u;
		c.strokeStyle = 'rgba(0,0,0,0.88)';
		c.strokeText(s, x, y);
	}
	if (o.glow) {
		c.shadowColor = o.glow;
		c.shadowBlur = size * 0.6 * u;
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

/** the HUD pill at the top: label · bar · value */
function hud(c: Ctx, pw: number, u: number, label: string, value: string, k: number, colA: string, colB: string) {
	const w = Math.min(pw * 0.5, 300 * u), h = 22 * u, x = Math.max(8 * u, pw * 0.44 - w / 2), y = 8 * u;
	c.save();
	rr(c, x, y, w, h, h / 2);
	c.fillStyle = 'rgba(8,10,14,0.72)';
	c.fill();
	c.strokeStyle = 'rgba(255,255,255,0.22)';
	c.lineWidth = 1 * u;
	c.stroke();
	const bx = x + 70 * u, bw = w - 140 * u, by = y + 8 * u, bh = 6 * u;
	rr(c, bx, by, bw, bh, bh / 2);
	c.fillStyle = 'rgba(255,255,255,0.1)';
	c.fill();
	const kk = Math.max(0, Math.min(1, k));
	if (kk > 0) {
		rr(c, bx, by, Math.max(bh, bw * kk), bh, bh / 2);
		c.fillStyle = grad(c, bx, 0, bx + bw, 0, [
			[0, colA],
			[1, colB]
		]);
		c.shadowColor = colB;
		c.shadowBlur = 6 * u;
		c.fill();
	}
	c.restore();
	text(c, label, x + 12 * u, y + 15 * u, 9, '#fff', u, { align: 'left', weight: 800, stroke: 0 });
	text(c, value, x + w - 12 * u, y + 15 * u, 9, colB, u, { align: 'right', weight: 800, stroke: 0 });
}

/** the "+1" pops a game leaves (madArcade.ts `fx`) */
function pops(c: Ctx, m: ArcGame, pw: number, ph: number, u: number) {
	for (const f of m.fx) {
		const a = 1 - f.a / 0.9;
		c.save();
		c.globalAlpha = Math.max(0, a);
		text(c, f.text, f.x * pw, f.y * ph - f.a * 40 * u, 13 + (1 - a) * 4, f.good ? '#7dff8a' : '#ff4a30', u, { glow: f.good ? '#3aff6a' : '#ff2a1a' });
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

export function drawArc(c: Ctx, m: ArcGame, pw: number, ph: number) {
	const u = ph / 270;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.save();
	if (m.kind === 'heli') heli(c, m, pw, ph, u);
	else if (m.kind === 'burger') burger(c, m, pw, ph, u);
	else if (m.kind === 'duel') duel(c, m, pw, ph, u);
	else if (m.kind === 'trip') trip(c, m, pw, ph, u);
	else hack(c, m, pw, ph, u);
	c.restore();
	pops(c, m, pw, ph, u);
	const I = INFO[m.kind];
	if (m.t < READY) titleCard(c, m, pw, ph, u, I);
	else if (m.over) result(c, m, pw, ph, u, I);
	c.textAlign = 'start';
}

function titleCard(c: Ctx, m: ArcGame, pw: number, ph: number, u: number, I: (typeof INFO)['heli']) {
	const k = m.t / READY;
	const out = Math.max(0, (m.t - (READY - 0.25)) / 0.25);
	const inn = Math.min(1, m.t / 0.25);
	c.save();
	c.globalAlpha = inn * (1 - out);
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.fillRect(0, 0, pw, ph);
	const w = Math.min(pw * 0.86, 420 * u), h = 132 * u, x = (pw - w) / 2, y = (ph - h) / 2 + (1 - inn) * 20 * u;
	rr(c, x, y, w, h, 12 * u);
	c.fillStyle = 'rgba(12,10,18,0.92)';
	c.fill();
	c.lineWidth = 1.5 * u;
	c.strokeStyle = I.col;
	c.shadowColor = I.col;
	c.shadowBlur = 16 * u;
	c.stroke();
	c.shadowBlur = 0;
	c.fillStyle = grad(c, x, 0, x + w, 0, [
		[0, I.col],
		[1, I.col2]
	]);
	c.fillRect(x + 12 * u, y, w - 24 * u, 3 * u);
	text(c, 'MADNESS SPECIAL', pw / 2, y + 22 * u, 9, I.col2, u, { weight: 800, stroke: 0 });
	text(
		c,
		I.title,
		pw / 2,
		y + 58 * u,
		32,
		grad(c, 0, y + 30 * u, 0, y + 60 * u, [
			[0, '#fff'],
			[1, I.col2]
		]),
		u,
		{ glow: I.col }
	);
	text(c, I.how, pw / 2, y + 82 * u, 10.5, '#e8e8f0', u, { weight: 700, stroke: 0 });
	text(c, `WIN: ${I.prize.toUpperCase()}`, pw / 2, y + 104 * u, 9.5, I.col, u, { weight: 800, stroke: 0 });
	// the countdown ring
	const rx = x + w - 26 * u, ry = y + 24 * u, r = 11 * u;
	c.lineWidth = 3 * u;
	c.strokeStyle = 'rgba(255,255,255,0.15)';
	c.beginPath();
	c.arc(rx, ry, r, 0, Math.PI * 2);
	c.stroke();
	c.strokeStyle = I.col2;
	c.beginPath();
	c.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k));
	c.stroke();
	text(c, String(Math.max(1, Math.ceil(READY - m.t))), rx, ry + 4 * u, 10, '#fff', u, { stroke: 0 });
	c.restore();
}

function result(c: Ctx, m: ArcGame, pw: number, ph: number, u: number, I: (typeof INFO)['heli']) {
	const a = Math.min(1, m.hold / 0.2);
	const pop = 1 + Math.max(0, 0.25 - m.hold) * 2;
	c.save();
	c.globalAlpha = a;
	c.fillStyle = m.won ? 'rgba(0,30,10,0.45)' : 'rgba(40,0,0,0.5)';
	c.fillRect(0, 0, pw, ph);
	rays(c, pw / 2, ph * 0.44, Math.max(pw, ph) * 0.8, m.hold, m.won ? 'rgba(125,255,138,0.08)' : 'rgba(255,74,48,0.07)');
	c.translate(pw / 2, ph * 0.44);
	c.scale(pop, pop);
	const col = m.won ? '#7dff8a' : '#ff4a30';
	text(
		c,
		m.won ? 'SUCCESS!' : 'FAILED!',
		0,
		0,
		44,
		grad(c, 0, -40 * u, 0, 0, [
			[0, '#fff'],
			[1, col]
		]),
		u,
		{ glow: col }
	);
	c.restore();
	c.save();
	c.globalAlpha = a;
	const sub = m.won ? I.prize.toUpperCase() : `${WHY[m.why] ?? ''} · no reward`;
	const w = Math.min(pw * 0.8, 320 * u), h = 24 * u, x = (pw - w) / 2, y = ph * 0.52;
	rr(c, x, y, w, h, h / 2);
	c.fillStyle = 'rgba(0,0,0,0.7)';
	c.fill();
	c.strokeStyle = m.won ? I.col : '#ff4a30';
	c.lineWidth = 1.2 * u;
	c.stroke();
	text(c, sub, pw / 2, y + 16 * u, 10.5, m.won ? I.col2 : '#fff', u, { weight: 800, stroke: 0 });
	c.restore();
}

// ---------- heli ----------

function terrainTile(c: Ctx, w: number, h: number, u: number) {
	const r = seeded(42);
	c.fillStyle = '#566f30';
	c.fillRect(0, 0, w, h);
	// fields with crop rows
	const cols = 4, rows = 2;
	const tints = ['#5f7d33', '#4c6628', '#6e8a3a', '#7a7a3e', '#58743a', '#465f26', '#6b8636', '#807a44'];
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
			c.strokeStyle = '#33461c';
			c.lineWidth = 3 * u;
			c.strokeRect(x + 2 * u, y + 2 * u, fw - 4 * u, fh - 4 * u);
		}
	// the winding road (repeats every tile height)
	const roadX = (y: number) => w * 0.56 + Math.sin((y / h) * Math.PI * 2) * w * 0.08;
	for (const [wid, col] of [
		[30 * u, '#6b5638'],
		[24 * u, '#9c8256'],
		[2 * u, 'rgba(255,240,200,0.25)']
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
		c.fillStyle = '#8a3a2a';
		c.fillRect(x - bw / 2, y - bh / 2, bw / 2, bh);
		c.fillStyle = '#a8503a';
		c.fillRect(x, y - bh / 2, bw / 2, bh);
		c.fillStyle = '#5a241a';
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
		c.fillStyle = '#2a4418';
		c.beginPath();
		c.arc(x, y, s, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#3e6424';
		c.beginPath();
		c.arc(x - s * 0.25, y - s * 0.25, s * 0.62, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(160,210,90,0.35)';
		c.beginPath();
		c.arc(x - s * 0.4, y - s * 0.4, s * 0.25, 0, Math.PI * 2);
		c.fill();
	}
}

function heli(c: Ctx, m: HeliRun, pw: number, ph: number, u: number) {
	const th = ph * 1.2;
	const tile = cached('heli', pw, th, (t) => terrainTile(t, pw, th, u));
	const off = (m.scroll * ph) % th;
	for (let y = off - th; y < ph; y += th) c.drawImage(tile, 0, y);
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
		[0, '#0e1114'],
		[1, '#262c32']
	]);
	c.fillRect(0, 0, 28 * u, ph);
	c.fillStyle = grad(c, pw - 22 * u, 0, pw, 0, [
		[0, '#262c32'],
		[1, '#0e1114']
	]);
	c.fillRect(pw - 22 * u, 0, 22 * u, ph);
	c.fillStyle = '#1a1f24';
	c.fillRect(0, 0, pw, 6 * u);
	c.fillRect(0, ph - 16 * u, pw, 16 * u);
	c.fillStyle = '#7a8088';
	for (let y = 16 * u; y < ph; y += 26 * u) {
		c.beginPath();
		c.arc(18 * u, y, 1.6 * u, 0, Math.PI * 2);
		c.arc(pw - 11 * u, y, 1.6 * u, 0, Math.PI * 2);
		c.fill();
	}
	c.save();
	c.translate(gx, gy);
	c.rotate(target);
	c.fillStyle = '#20252a';
	c.fillRect(-14 * u, -9 * u, 46 * u, 18 * u);
	c.fillStyle = '#353c44';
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
	vignette(c, pw, ph, 0.45);
	hud(c, pw, u, `${Math.ceil(m.left)} s LEFT`, `${m.kills} / ${HELI_TARGET} DOWN`, m.kills / HELI_TARGET, '#ff3a2a', '#ffd23a');
}

// ---------- burger ----------

function kitchen(c: Ctx, w: number, h: number, u: number) {
	c.fillStyle = grad(c, 0, 0, 0, h, [
		[0, '#f6efe2'],
		[1, '#e2d6c0']
	]);
	c.fillRect(0, 0, w, h);
	// subway tiles
	c.strokeStyle = 'rgba(120,100,80,0.18)';
	c.lineWidth = 1 * u;
	const tw = 22 * u, thh = 11 * u;
	for (let y = h * 0.16, row = 0; y < h * 0.9; y += thh, row++) {
		c.beginPath();
		c.moveTo(0, y);
		c.lineTo(w, y);
		c.stroke();
		for (let x = (row % 2) * (tw / 2); x < w; x += tw) {
			c.beginPath();
			c.moveTo(x, y);
			c.lineTo(x, y + thh);
			c.stroke();
		}
	}
	// a red stripe
	c.fillStyle = '#c42a2a';
	c.fillRect(0, h * 0.5, w, 5 * u);
	// shelves with sauce bottles
	for (const sx of [0.08, 0.72]) {
		const x = sx * w, y = h * 0.38, sw = w * 0.2;
		c.fillStyle = '#8a8f96';
		c.fillRect(x, y, sw, 3 * u);
		c.fillStyle = 'rgba(0,0,0,0.12)';
		c.fillRect(x, y + 3 * u, sw, 3 * u);
		const cols = ['#d42a1a', '#f2c230', '#3a9a3a', '#d42a1a', '#7a3a1a'];
		for (let i = 0; i < 5; i++) {
			const bx = x + 6 * u + i * (sw / 5.4), bh = (16 + (i % 2) * 4) * u;
			c.fillStyle = cols[i];
			rr(c, bx, y - bh, 9 * u, bh, 3 * u);
			c.fill();
			c.fillStyle = '#fff';
			c.fillRect(bx + 2 * u, y - bh * 0.6, 5 * u, 4 * u);
		}
	}
	// the steel hood
	c.fillStyle = grad(c, 0, 0, 0, h * 0.14, [
		[0, '#6e757d'],
		[0.6, '#b8bfc6'],
		[1, '#8e959c']
	]);
	c.fillRect(0, 0, w, h * 0.14);
	c.fillStyle = 'rgba(0,0,0,0.25)';
	for (let x = 10 * u; x < w; x += 14 * u) c.fillRect(x, h * 0.03, 8 * u, 2 * u);
	c.fillStyle = 'rgba(0,0,0,0.2)';
	c.fillRect(0, h * 0.14, w, 4 * u);
	// the counter + grill
	c.fillStyle = grad(c, 0, h * 0.9, 0, h, [
		[0, '#9aa1a8'],
		[0.12, '#5a6068'],
		[0.2, '#7a5236'],
		[1, '#4e3220']
	]);
	c.fillRect(0, h * 0.9, w, h * 0.1);
	c.fillStyle = 'rgba(255,255,255,0.35)';
	c.fillRect(0, h * 0.9, w, 1.5 * u);
}

function burgerPic(c: Ctx, x: number, y: number, r: number, burnt: boolean, spin: number, t: number) {
	c.save();
	c.translate(x, y);
	c.rotate(spin);
	c.fillStyle = 'rgba(0,0,0,0.18)';
	c.beginPath();
	c.ellipse(r * 0.15, r * 0.65, r * 0.95, r * 0.18, 0, 0, Math.PI * 2);
	c.fill();
	if (burnt) {
		c.fillStyle = grad(c, 0, -r, 0, r * 0.6, [
			[0, '#3a2a20'],
			[1, '#0a0605']
		]);
		c.beginPath();
		c.ellipse(0, -r * 0.25, r, r * 0.65, 0, Math.PI, 0);
		c.fill();
		c.fillStyle = '#050302';
		c.fillRect(-r, -r * 0.25, r * 2, r * 0.42);
		c.fillStyle = '#1e140e';
		rr(c, -r, r * 0.17, r * 2, r * 0.36, r * 0.16);
		c.fill();
		// embers
		c.fillStyle = `rgba(255,${120 + Math.floor(Math.sin(t * 12) * 60)},30,0.9)`;
		for (const [ex, ey] of [
			[-0.5, -0.1],
			[0.3, 0.05],
			[0.6, -0.15]
		])
			c.fillRect(ex * r, ey * r, r * 0.14, r * 0.1);
	} else {
		c.fillStyle = '#c8833a';
		rr(c, -r, r * 0.2, r * 2, r * 0.36, r * 0.18);
		c.fill();
		c.fillStyle = '#5a2e16';
		rr(c, -r * 1.02, -r * 0.08, r * 2.04, r * 0.32, r * 0.12);
		c.fill();
		// cheese with drips
		c.fillStyle = '#ffc72a';
		c.beginPath();
		c.moveTo(-r, -r * 0.12);
		c.lineTo(r, -r * 0.12);
		c.lineTo(r * 0.8, r * 0.1);
		c.lineTo(r * 0.55, -r * 0.02);
		c.lineTo(r * 0.2, r * 0.22);
		c.lineTo(-r * 0.1, -r * 0.02);
		c.lineTo(-r * 0.6, r * 0.14);
		c.lineTo(-r * 0.8, -r * 0.02);
		c.closePath();
		c.fill();
		// lettuce wave
		c.fillStyle = '#5cc23a';
		c.beginPath();
		c.moveTo(-r * 1.08, -r * 0.2);
		for (let i = 0; i <= 8; i++) c.lineTo(-r * 1.08 + (i * r * 2.16) / 8, -r * (i % 2 ? 0.08 : 0.24));
		c.lineTo(r * 1.08, -r * 0.28);
		c.lineTo(-r * 1.08, -r * 0.28);
		c.fill();
		c.fillStyle = grad(c, 0, -r, 0, -r * 0.2, [
			[0, '#f2b45a'],
			[1, '#c8783a']
		]);
		c.beginPath();
		c.ellipse(0, -r * 0.27, r, r * 0.66, 0, Math.PI, 0);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.3)';
		c.beginPath();
		c.ellipse(-r * 0.35, -r * 0.65, r * 0.35, r * 0.12, -0.3, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#fff6d8';
		for (const [sx, sy] of [
			[-0.5, -0.5],
			[-0.1, -0.75],
			[0.3, -0.55],
			[0.6, -0.4],
			[0.05, -0.4]
		]) {
			c.beginPath();
			c.ellipse(sx * r, sy * r, r * 0.07, r * 0.04, 0.4, 0, Math.PI * 2);
			c.fill();
		}
	}
	c.restore();
}

function burger(c: Ctx, m: BurgerRain, pw: number, ph: number, u: number) {
	c.drawImage(
		cached('kitchen', pw, ph, (t) => kitchen(t, pw, ph, u)),
		0,
		0
	);
	// the neon sign flickers now and then
	const on = Math.sin(m.t * 23) > -0.95;
	text(c, 'BURGI BURGERS', pw / 2, ph * 0.29, 22, on ? '#ffde5a' : '#8a6a2a', u, { glow: on ? '#ff5a1a' : undefined, stroke: 3 });
	// grill flames along the counter
	for (let i = 0; i < 18; i++) {
		const x = (i + 0.5) * (pw / 18), hgt = (6 + Math.sin(m.t * 9 + i * 1.7) * 3) * u;
		c.fillStyle = 'rgba(255,120,20,0.7)';
		c.beginPath();
		c.moveTo(x - 6 * u, ph * 0.9);
		c.quadraticCurveTo(x, ph * 0.9 - hgt * 2, x + 6 * u, ph * 0.9);
		c.fill();
	}
	// falling food (burnt ones smoke)
	for (const f of m.items) {
		const x = f.x * pw, y = f.y * ph;
		if (f.burnt)
			for (let k = 0; k < 3; k++) {
				const a = (m.t * 2 + k * 0.33) % 1;
				c.fillStyle = `rgba(70,70,74,${0.35 * (1 - a)})`;
				c.beginPath();
				c.arc(x + Math.sin(m.t * 5 + k) * 4 * u, y - 14 * u - a * 22 * u, (4 + a * 6) * u, 0, Math.PI * 2);
				c.fill();
			}
		burgerPic(c, x, y, 13 * u, f.burnt, f.spin * m.t, m.t);
	}
	// the tray: red plastic, a checkered liner, the burgers caught so far
	const tx = m.tray * pw, ty = TRAY_Y * ph, tw = TRAY_HALF * pw;
	c.fillStyle = 'rgba(0,0,0,0.2)';
	c.beginPath();
	c.ellipse(tx, ph * 0.905, tw * 1.05, 4 * u, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = grad(c, 0, ty, 0, ty + 10 * u, [
		[0, '#e8402a'],
		[1, '#9a1a10']
	]);
	rr(c, tx - tw - 4 * u, ty, tw * 2 + 8 * u, 9 * u, 4 * u);
	c.fill();
	c.save();
	rr(c, tx - tw + 2 * u, ty - 2 * u, tw * 2 - 4 * u, 5 * u, 2 * u);
	c.clip();
	for (let i = 0; i < 30; i++) {
		c.fillStyle = i % 2 ? '#fff' : '#d8382a';
		c.fillRect(tx - tw + 2 * u + i * 5 * u, ty - 2 * u, 5 * u, 5 * u);
	}
	c.restore();
	for (let i = 0; i < Math.min(m.caught, 5); i++) burgerPic(c, tx + (i % 2 ? 4 : -4) * u, ty - 9 * u - i * 7 * u, 9 * u, false, (i % 2 ? 0.08 : -0.06), m.t);
	vignette(c, pw, ph, 0.3, '60,30,10');
	hud(c, pw, u, `${Math.ceil(m.left)} s LEFT`, `${m.caught} / ${BURGER_TARGET} BURGERS`, m.caught / BURGER_TARGET, '#e09a3a', '#ffd23a');
	// strikes: burnt burgers, crossed when caught
	for (let i = 0; i < BURGER_STRIKES; i++) {
		const x = pw * 0.44 - 22 * u + i * 22 * u, y = 44 * u;
		c.globalAlpha = i < m.strikes ? 1 : 0.35;
		burgerPic(c, x, y, 7 * u, true, 0, 0);
		c.globalAlpha = 1;
		if (i < m.strikes) {
			c.strokeStyle = '#ff3a2a';
			c.lineWidth = 2.5 * u;
			c.beginPath();
			c.moveTo(x - 7 * u, y - 7 * u);
			c.lineTo(x + 7 * u, y + 5 * u);
			c.moveTo(x + 7 * u, y - 7 * u);
			c.lineTo(x - 7 * u, y + 5 * u);
			c.stroke();
		}
	}
}

// ---------- duel ----------

function westernStreet(c: Ctx, w: number, h: number, u: number) {
	const hor = h * 0.56;
	c.fillStyle = grad(c, 0, 0, 0, hor, [
		[0, '#241338'],
		[0.45, '#7a2a4a'],
		[0.8, '#e0602a'],
		[1, '#ffb050']
	]);
	c.fillRect(0, 0, w, hor);
	// sun glow
	const sg = c.createRadialGradient(w / 2, hor, 0, w / 2, hor, h * 0.5);
	sg.addColorStop(0, 'rgba(255,230,150,0.9)');
	sg.addColorStop(0.2, 'rgba(255,170,80,0.45)');
	sg.addColorStop(1, 'rgba(255,120,60,0)');
	c.fillStyle = sg;
	c.fillRect(0, 0, w, hor);
	c.fillStyle = '#fff0b0';
	c.beginPath();
	c.arc(w / 2, hor, 34 * u, Math.PI, 0);
	c.fill();
	// cloud streaks
	c.fillStyle = 'rgba(255,170,120,0.35)';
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
	c.fillStyle = '#5a2430';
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
		[0, '#d8a060'],
		[1, '#a06a38']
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
		['SALOON', '#7a4a28'],
		['BANK', '#6a5a48'],
		['SHERIFF', '#6a3a22'],
		['HOTEL', '#7a5030']
	];
	for (const side of [-1, 1]) {
		for (let i = 0; i < 2; i++) {
			const [name, col] = fronts[i + (side > 0 ? 2 : 0)];
			const near = i === 0;
			const x0 = w / 2 + side * (near ? w * 0.5 : w * 0.3);
			const x1 = w / 2 + side * (near ? w * 0.3 : w * 0.16);
			const top0 = near ? h * 0.06 : h * 0.26, top1 = near ? h * 0.26 : h * 0.38;
			const bot0 = near ? h * 1.0 : h * 0.78, bot1 = near ? h * 0.78 : h * 0.66;
			c.fillStyle = col;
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
				c.fillStyle = '#ffcf6a';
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
			c.fillStyle = '#2a1608';
			const tw = c.measureText(name).width + 10 * u;
			c.fillRect(sx - tw / 2, sy - (near ? 11 : 7) * u, tw, (near ? 14 : 9) * u);
			c.fillStyle = '#ffd890';
			c.fillText(name, sx, sy);
			c.restore();
		}
	}
	// a water tower far away
	const wx = w * 0.62, wy = hor - 30 * u;
	c.fillStyle = '#3a1a20';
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
	// glove + sleeve
	c.fillStyle = '#4a2a14';
	rr(c, -22 * u, -40 * u, 44 * u, 60 * u, 8 * u);
	c.fill();
	c.fillStyle = '#6a3a1a';
	rr(c, -16 * u, -52 * u, 30 * u, 26 * u, 6 * u);
	c.fill();
	// grip + frame
	c.fillStyle = '#7a4a24';
	rr(c, -8 * u, -70 * u, 16 * u, 28 * u, 4 * u);
	c.fill();
	c.fillStyle = grad(c, -8 * u, 0, 8 * u, 0, [
		[0, '#5a6068'],
		[0.5, '#b8c0c8'],
		[1, '#4a5058']
	]);
	c.fillRect(-7 * u, -96 * u, 14 * u, 30 * u);
	// cylinder with flutes
	c.fillStyle = '#8a929a';
	rr(c, -10 * u, -94 * u, 20 * u, 18 * u, 5 * u);
	c.fill();
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (let i = -1; i <= 1; i++) c.fillRect(i * 6 * u - 1 * u, -92 * u, 2 * u, 14 * u);
	// barrel
	c.fillStyle = grad(c, -4 * u, 0, 4 * u, 0, [
		[0, '#3a4048'],
		[0.5, '#9aa2aa'],
		[1, '#3a4048']
	]);
	c.fillRect(-4 * u, -138 * u, 8 * u, 46 * u);
	c.fillStyle = '#222';
	c.fillRect(-2 * u, -140 * u, 4 * u, 4 * u);
	if (flash) {
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(0, -150 * u, 0, 0, -150 * u, 30 * u);
		g.addColorStop(0, 'rgba(255,255,220,1)');
		g.addColorStop(0.4, 'rgba(255,190,80,0.8)');
		g.addColorStop(1, 'rgba(255,90,20,0)');
		c.fillStyle = g;
		c.beginPath();
		c.arc(0, -150 * u, 30 * u, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

function duel(c: Ctx, m: Duel, pw: number, ph: number, u: number) {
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
	c.strokeStyle = '#8a6a3a';
	c.lineWidth = 1.5 * u;
	for (let i = 0; i < 6; i++) {
		c.beginPath();
		c.ellipse(0, 0, 10 * u, 6 * u, (i * Math.PI) / 6, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
	c.fillStyle = 'rgba(255,220,170,0.35)';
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
		c.fillStyle = 'rgba(200,0,0,0.25)';
		c.fillRect(0, 0, pw, ph);
	}
	vignette(c, pw, ph, 0.5, '40,10,0');
	// letterbox bars
	c.fillStyle = '#000';
	c.fillRect(0, 0, pw, 18 * u);
	c.fillRect(0, ph - 14 * u, pw, 14 * u);
	// the call-outs
	if (m.playing) {
		if (m.phase === 'wait') {
			const dots = '.'.repeat(1 + (Math.floor(m.t * 3) % 3));
			text(c, `WAIT FOR IT${dots}`, pw / 2, ph * 0.3, 24, '#fff2d8', u);
		} else if (m.phase === 'draw') {
			const sx = (Math.random() - 0.5) * 6 * u;
			text(c, 'DRAW!', pw / 2 + sx, ph * 0.33, 64, grad(c, 0, ph * 0.2, 0, ph * 0.34, [
				[0, '#fff3a0'],
				[1, '#ff3a1a']
			]), u, { glow: '#ff2a00' });
		} else text(c, `${(m.times[m.times.length - 1] ?? 0).toFixed(2)} s`, pw / 2, ph * 0.3, 22, '#7dff8a', u, { glow: '#2aff5a' });
	}
	// a bullet per outlaw: gold = down
	for (let i = 0; i < DUEL_ROUNDS; i++) {
		const x = pw / 2 - 20 * u + i * 20 * u, y = 13 * u;
		c.fillStyle = i < m.times.length ? '#ffd23a' : 'rgba(255,255,255,0.25)';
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
	// a flowing psychedelic sky
	const h0 = (m.t * 40) % 360;
	c.fillStyle = grad(c, 0, 0, pw * 0.3, ph, [
		[0, `hsl(${h0},80%,55%)`],
		[0.35, `hsl(${(h0 + 70) % 360},85%,58%)`],
		[0.7, `hsl(${(h0 + 150) % 360},80%,55%)`],
		[1, `hsl(${(h0 + 220) % 360},80%,50%)`]
	]);
	c.fillRect(0, 0, pw, ph);
	// a slow spiral of soft rings
	c.save();
	c.translate(pw * 0.62, ph * 0.5);
	c.rotate(m.t * 0.3);
	for (let i = 9; i > 0; i--) {
		c.strokeStyle = `hsla(${(h0 + i * 40) % 360},90%,75%,0.18)`;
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
	// red smoke columns, puffy, darker inside
	for (const col of m.cols) {
		const x = col.x * pw, w = COL_W * pw;
		const g = grad(c, x - w, 0, x + w, 0, [
			[0, '#ff5a4a'],
			[0.5, '#a8101e'],
			[1, '#ff5a4a']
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
			c.fillStyle = '#ff6a5a';
			for (const ox of [-0.35, 0.05, 0.4]) {
				c.beginPath();
				c.arc(x + ox * w, ey, w * 0.42, 0, Math.PI * 2);
				c.fill();
			}
			c.fillStyle = 'rgba(255,220,210,0.45)';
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
	vignette(c, pw, ph, 0.35, '40,0,60');
	hud(c, pw, u, `${Math.ceil(m.left)} s LEFT`, m.leaves === 1 ? '1 LEAF' : `${m.leaves} LEAVES`, 1 - m.left / TRIP_T, '#7dff8a', '#ffd23a');
}

// ---------- hack ----------

const ARROW: Record<Arrow, number> = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };

function hack(c: Ctx, m: HackRun, pw: number, ph: number, u: number) {
	c.fillStyle = '#010804';
	c.fillRect(0, 0, pw, ph);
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

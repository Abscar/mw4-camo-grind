/**
 * Abscars Madness: pictures for the minigame specials (madMinis.ts), all our own drawings, on a 480 × 270 picture
 * stretched to the canvas (like the breach):
 * - Burgi Drive-Thru: the view out of the Burgi booth's window at night, the car at the window with its order in a
 *   speech bubble, the patience bar, four big item buttons (◀ ▼ ▶ ▲).
 * - Madness Slot: a neon one-armed bandit with three reels (burger, skull, cash, gun, leaf, bomb), the lever, the prize.
 * - Who Mekkar Fastest?: a table seen from above with the grinder, the paper and its thin spots, the arrows to press,
 *   the lick meter; the buddy's face and progress bar racing yours.
 */
import { BH, BW } from './breach.ts';
import { BTN_HH, BTN_HW, BTN_X, BTN_Y, DRIVE_T, ITEMS, ROLL_KEYS, SEAL_HALF, SEAL_MID, SERVE_WIN, SPOTS, type AnyMini, type Arrow, type DriveThru, type Item, type RollRace, type SlotSpin, type Sym } from './madMinis.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, Arial Black, sans-serif';
const KEY_GLYPH: Record<Item, string> = { burger: '◀', fries: '▼', soda: '▶', shake: '▲' };

export function drawMini(c: Ctx, m: AnyMini, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	if (m.kind === 'drive') drive(c, m);
	else if (m.kind === 'slot') slot(c, m);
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

// ---------- food icons (our own) ----------
export function food(c: Ctx, it: Item, x: number, y: number, s: number) {
	c.save();
	c.translate(x, y);
	c.scale(s, s);
	if (it === 'burger') {
		c.fillStyle = '#d9962e';
		c.beginPath();
		c.ellipse(0, -4, 11, 6, 0, Math.PI, 0);
		c.fill();
		c.fillStyle = '#6bbf3a';
		c.fillRect(-11, -4, 22, 2.5);
		c.fillStyle = '#6a3a1e';
		c.fillRect(-11, -1.5, 22, 4);
		c.fillStyle = '#ffd23a';
		c.fillRect(-10, 2.5, 20, 1.5);
		c.fillStyle = '#d9962e';
		c.beginPath();
		c.roundRect(-11, 4, 22, 4, 2);
		c.fill();
		c.fillStyle = '#fff6d0';
		for (const sx of [-5, 0, 5]) c.fillRect(sx, -7, 1.4, 1);
	} else if (it === 'fries') {
		c.fillStyle = '#ffd23a';
		for (let k = -3; k <= 3; k++) c.fillRect(k * 2.4 - 1, -10 + Math.abs(k) * 1.2, 2, 10);
		c.fillStyle = '#d8262c';
		c.beginPath();
		c.moveTo(-9, -2);
		c.lineTo(9, -2);
		c.lineTo(6, 9);
		c.lineTo(-6, 9);
		c.closePath();
		c.fill();
		c.fillStyle = '#fff';
		c.font = `800 6px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('B', 0, 6);
	} else if (it === 'soda') {
		c.fillStyle = '#2a7ad8';
		c.beginPath();
		c.moveTo(-7, -7);
		c.lineTo(7, -7);
		c.lineTo(5, 10);
		c.lineTo(-5, 10);
		c.closePath();
		c.fill();
		c.fillStyle = '#eee';
		c.fillRect(-8, -9, 16, 3);
		c.fillStyle = '#d8262c';
		c.fillRect(1, -16, 2, 8);
		c.fillStyle = 'rgba(255,255,255,0.4)';
		c.fillRect(-4, -4, 2, 11);
	} else {
		c.fillStyle = '#ff9ac8';
		c.beginPath();
		c.moveTo(-7, -4);
		c.lineTo(7, -4);
		c.lineTo(5, 10);
		c.lineTo(-5, 10);
		c.closePath();
		c.fill();
		c.fillStyle = '#fff';
		c.beginPath();
		c.arc(-3, -6, 4, 0, Math.PI * 2);
		c.arc(3, -6, 4, 0, Math.PI * 2);
		c.arc(0, -9, 4, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#d8262c';
		c.beginPath();
		c.arc(0, -13, 2, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

const CAR_COL = ['#ff7a1a', '#5ab8f0', '#9be03a', '#d9c9a0', '#7a3ad0', '#ff2a8a'];

function drive(c: Ctx, g: DriveThru) {
	// night outside, the lane, the booth's window frame
	const sky = c.createLinearGradient(0, 0, 0, 170);
	sky.addColorStop(0, '#0d0820');
	sky.addColorStop(1, '#3a1840');
	c.fillStyle = sky;
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = '#26232a';
	c.fillRect(0, 150, BW, 120);
	c.fillStyle = '#ffd23a';
	for (let x = 0; x < BW; x += 40) c.fillRect(x, 196, 20, 3);
	// a lit Burgi sign out there
	c.save();
	c.shadowColor = '#ffb43a';
	c.shadowBlur = 14;
	c.fillStyle = '#ffb43a';
	c.font = `800 16px ${FONT}`;
	c.textAlign = 'center';
	c.fillText('BURGI DRIVE-THRU', 360, 46);
	c.restore();
	const car = g.car;
	// the car: in from the left, out to the right
	const cx = car.happy !== null ? 220 + car.outT * 360 : -160 + car.inT * 380;
	const shake = car.wrongT > 0 ? Math.sin(g.t * 60) * 2 : 0;
	sideCar(c, cx + shake, 182, CAR_COL[car.tone % CAR_COL.length]);
	// the driver's order bubble
	if (car.inT >= 1 && car.happy === null) {
		const n = car.order.length;
		const bw = 30 + n * 30, bx = cx - bw / 2 + 20, by = 54;
		c.fillStyle = '#fff';
		c.beginPath();
		c.roundRect(bx, by, bw, 40, 10);
		c.fill();
		c.beginPath();
		c.moveTo(cx + 6, by + 40);
		c.lineTo(cx + 20, by + 40);
		c.lineTo(cx + 4, by + 56);
		c.fill();
		car.order.forEach((it, k) => {
			c.globalAlpha = k < car.served ? 0.25 : 1;
			food(c, it, bx + 30 + k * 30, by + 22, 1);
			if (k === car.served) {
				c.strokeStyle = '#ff2aa8';
				c.lineWidth = 2;
				c.strokeRect(bx + 16 + k * 30, by + 6, 28, 28);
			}
			c.globalAlpha = 1;
		});
		// patience
		const k = Math.max(0, car.patience / car.max);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillRect(bx, by - 9, bw, 5);
		c.fillStyle = k > 0.5 ? '#3bff6a' : k > 0.25 ? '#ffd23a' : '#ff3b3b';
		c.fillRect(bx, by - 9, bw * k, 5);
	}
	if (car.happy !== null && car.outT < 0.6) big(c, car.happy ? 'THANKS!' : 'TOO SLOW!', car.happy ? '#3bff6a' : '#ff3b3b', 80, 18);
	// the window frame + counter
	c.fillStyle = '#5a2a26';
	c.fillRect(0, 0, BW, 6);
	c.fillRect(0, 0, 6, BH);
	c.fillRect(BW - 6, 0, 6, BH);
	c.fillStyle = '#8a8f96';
	c.fillRect(0, 206, BW, 8);
	c.fillStyle = '#3a2420';
	c.fillRect(0, 214, BW, 56);
	// the buttons
	ITEMS.forEach((it, k) => {
		const x = BTN_X[k] * BW, y = BTN_Y * BH, w = BTN_HW * BW * 2, h = BTN_HH * BH * 2;
		const on = g.lit === it && g.litT > 0;
		c.fillStyle = on ? '#ffd23a' : '#d8262c';
		c.beginPath();
		c.roundRect(x - w / 2, y - h / 2, w, h, 8);
		c.fill();
		c.fillStyle = 'rgba(0,0,0,0.25)';
		c.fillRect(x - w / 2, y + h / 2 - 5, w, 5);
		food(c, it, x - 8, y + 1, 1.05);
		c.fillStyle = '#fff';
		c.font = `800 12px ${FONT}`;
		c.textAlign = 'center';
		c.fillText(KEY_GLYPH[it], x + 22, y + 5);
	});
	title(c, 'DRIVE-THRU RUSH', '#ffb43a', `SERVED ${g.servedCars} / ${SERVE_WIN} · +$${g.cash}`);
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(BW / 2 - 90, 10, 180, 7);
	c.fillStyle = '#ffd23a';
	c.fillRect(BW / 2 - 89, 11, 178 * Math.max(0, 1 - g.t / DRIVE_T), 5);
	if (g.t < 2.5 && !g.done) big(c, 'SERVE THE ORDERS!', '#fff', 140, 14);
	if (g.done) big(c, g.won ? 'EMPLOYEE OF THE MONTH!' : 'FIRED!', g.won ? '#3bff6a' : '#ff3b3b', 130, 24);
}

/** a car from the side at the window (a little drift coupé), facing right */
function sideCar(c: Ctx, x: number, y: number, col: string) {
	c.save();
	c.translate(x, y);
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.beginPath();
	c.ellipse(0, 22, 90, 6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = col;
	c.beginPath();
	c.moveTo(-88, 16);
	c.lineTo(-88, -6);
	c.lineTo(-40, -12);
	c.lineTo(-20, -40);
	c.lineTo(32, -40);
	c.lineTo(56, -12);
	c.lineTo(92, -6);
	c.lineTo(96, 16);
	c.closePath();
	c.fill();
	c.fillStyle = '#16202c';
	c.beginPath();
	c.moveTo(-14, -12);
	c.lineTo(-6, -34);
	c.lineTo(28, -34);
	c.lineTo(46, -12);
	c.closePath();
	c.fill();
	// the driver's face at the window
	c.fillStyle = '#d9a77c';
	c.beginPath();
	c.arc(12, -22, 8, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#111';
	c.fillRect(14, -24, 2, 2);
	c.fillRect(18, -24, 2, 2);
	c.fillStyle = '#121214';
	c.fillRect(-90, -16, 3, 10);
	c.fillRect(-96, -18, 16, 3);
	for (const wx of [-52, 58]) {
		c.fillStyle = '#0a0a0a';
		c.beginPath();
		c.arc(wx, 14, 14, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#b58a3a';
		c.beginPath();
		c.arc(wx, 14, 8, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

// ---------- the slot ----------
function symbol(c: Ctx, s: Sym, x: number, y: number, k: number) {
	c.save();
	c.translate(x, y);
	c.scale(k, k);
	if (s === 'burger') food(c, 'burger', 0, 0, 1.4);
	else if (s === 'skull') {
		c.fillStyle = '#e8e8ee';
		c.beginPath();
		c.arc(0, -2, 11, 0, Math.PI * 2);
		c.fill();
		c.fillRect(-6, 6, 12, 6);
		c.fillStyle = '#ff2020';
		c.beginPath();
		c.arc(-4, -2, 3, 0, Math.PI * 2);
		c.arc(4, -2, 3, 0, Math.PI * 2);
		c.fill();
	} else if (s === 'cash') {
		c.fillStyle = '#2f8a3a';
		c.fillRect(-14, -8, 28, 16);
		c.fillStyle = '#9ad48a';
		c.fillRect(-14, -2, 28, 4);
		c.fillStyle = '#1a4a1e';
		c.font = `900 12px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('$', 0, 5);
	} else if (s === 'gun') {
		c.fillStyle = '#2a2d32';
		c.fillRect(-14, -5, 26, 7);
		c.fillRect(-6, 2, 6, 9);
		c.fillRect(12, -4, 4, 3);
		c.fillStyle = '#ffd23a';
		c.fillRect(-12, -3, 8, 2);
	} else if (s === 'leaf') {
		c.fillStyle = '#5fd06a';
		for (let i = -2; i <= 2; i++) {
			c.save();
			c.rotate(i * 0.42);
			c.beginPath();
			c.ellipse(0, -7, 3, 9, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		}
		c.fillRect(-0.7, 0, 1.4, 9);
	} else {
		c.fillStyle = '#16161a';
		c.beginPath();
		c.arc(0, 2, 10, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#c9b48a';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(4, -6);
		c.quadraticCurveTo(10, -14, 14, -10);
		c.stroke();
		c.fillStyle = '#ffb43a';
		c.beginPath();
		c.arc(14, -11, 2.5, 0, Math.PI * 2);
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

function slot(c: Ctx, g: SlotSpin) {
	const bg = c.createLinearGradient(0, 0, 0, BH);
	bg.addColorStop(0, '#1a0a24');
	bg.addColorStop(1, '#0a0410');
	c.fillStyle = bg;
	c.fillRect(0, 0, BW, BH);
	// the cabinet
	const x0 = 120, y0 = 30, w = 240, h = 220;
	c.fillStyle = '#5a1020';
	c.beginPath();
	c.roundRect(x0, y0, w, h, 16);
	c.fill();
	c.save();
	c.shadowColor = '#ff2aa8';
	c.shadowBlur = 14;
	c.strokeStyle = '#ff2aa8';
	c.lineWidth = 3;
	c.beginPath();
	c.roundRect(x0, y0, w, h, 16);
	c.stroke();
	c.restore();
	c.fillStyle = '#ffd23a';
	c.font = `800 18px ${FONT}`;
	c.textAlign = 'center';
	c.fillText('MADNESS SLOT', BW / 2, y0 + 28);
	// reels
	for (let k = 0; k < 3; k++) {
		const rx = x0 + 22 + k * 68, ry = y0 + 46, rw = 60, rh = 96;
		c.fillStyle = '#f2efe6';
		c.fillRect(rx, ry, rw, rh);
		c.save();
		c.beginPath();
		c.rect(rx, ry, rw, rh);
		c.clip();
		const strip = g.strips[k];
		const pos = g.pos[k];
		const base = Math.floor(pos);
		const frac = pos - base;
		for (let d = -2; d <= 2; d++) {
			const sIdx = (((base + d) % strip.length) + strip.length) % strip.length;
			const sy = ry + rh / 2 + (d - frac) * 40;
			symbol(c, strip[sIdx], rx + rw / 2, sy, g.stopped[k] ? 1.15 : 1);
		}
		c.restore();
		// the middle line
		c.fillStyle = 'rgba(255,42,168,0.5)';
		c.fillRect(rx, ry + rh / 2 - 1, rw, 2);
		if (g.phase === 'spin' && g.stopped.indexOf(false) === k) {
			c.strokeStyle = '#ffd23a';
			c.lineWidth = 2;
			c.strokeRect(rx - 2, ry - 2, rw + 4, rh + 4);
		}
	}
	// the lever on the right
	const lx = x0 + w + 14, pull = g.lever;
	c.fillStyle = '#8a8f96';
	c.fillRect(lx - 3, y0 + 60, 6, 70);
	c.fillStyle = '#d8262c';
	c.beginPath();
	c.arc(lx, y0 + 50 + pull * 60, 10, 0, Math.PI * 2);
	c.fill();
	// lights along the bottom
	for (let i = 0; i < 9; i++) {
		c.fillStyle = Math.floor(g.t * 6 + i) % 2 ? '#ffd23a' : '#7a3a10';
		c.beginPath();
		c.arc(x0 + 24 + i * 24, y0 + h - 22, 4, 0, Math.PI * 2);
		c.fill();
	}
	title(c, 'MADNESS SLOT', '#ff2aa8');
	if (g.phase === 'ready') big(c, 'CLICK / PRESS TO PULL', '#fff', y0 + 170, 14);
	else if (g.phase === 'spin') big(c, 'CLICK / PRESS TO STOP', '#fff', y0 + 170, 14);
	else if (g.prize) {
		const p = g.prize;
		const [b, s] = p.sym ? PRIZE_TEXT[p.sym] : ['NO MATCH', '+$25'];
		big(c, p.big ? b : p.sym ? s : b, p.big ? '#ffd23a' : p.sym ? '#3bff6a' : '#ff8a8a', y0 + 172, p.big ? 22 : 18);
		if (!p.sym) big(c, s, '#fff', y0 + 190, 12);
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

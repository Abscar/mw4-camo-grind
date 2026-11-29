/**
 * Abscars Madness: drawings for the car run (carRun.ts), our own:
 * - `drawArrivingCar`: a Japanese-style drift coupé that slides in from the side in the level (side view);
 * - `drawCarRun`: the road dash seen from behind the car: a night highway into a city skyline (pseudo-3D rows,
 *   bending road, red/white kerbs, lane dashes), parked cars / barrel stacks / concrete barriers / cash in the
 *   lanes, the car from behind with Abscar's red eyes in the rear window, a progress strip, GO / CRASHED / FINISH.
 * Everything in `drawCarRun` is in canvas pixels (it fills the whole canvas).
 */
import { bendAt, CarRun, RUN_LENGTH, VMAX, type Blocker } from './carRun.ts';
import { drawRevolver } from './showdownArt.ts';

type Ctx = CanvasRenderingContext2D;

/** parked drift cars' paint: midnight blue, champagne, lime, sky, hot orange, purple pearl */
const TONES = ['#22306e', '#d9c9a0', '#9be03a', '#5ab8f0', '#ff7a1a', '#7a3ad0'];

// ---------- the car arriving in the level (side view, world units; wheels on y) ----------

/**
 * A Japanese-style drift coupé (2026-11-29, the user: "alla bilarna … ska vara japanska, ser ut som japanska
 * driftingbilar"), our own drawing: long low body, wide arches, a big wing on stilts, a front lip, deep-dish bronze
 * wheels, a white livery with a pink slash and a katakana sticker; it slides in sideways with tyre smoke.
 */
export function drawArrivingCar(c: Ctx, x: number, y: number, t: number, moving: boolean) {
	c.save();
	c.translate(x, y);
	// tyre smoke behind it while it slides in
	if (moving)
		for (let i = 0; i < 6; i++) {
			const k = (t * 2.2 + i / 6) % 1;
			c.fillStyle = `rgba(235,235,240,${0.35 * (1 - k)})`;
			c.beginPath();
			c.arc(-40 - k * 70, -8 - k * 26, 8 + k * 22, 0, Math.PI * 2);
			c.fill();
		}
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(0, -1, 50, 4, 0, 0, Math.PI * 2);
	c.fill();
	const bounce = moving ? Math.sin(t * 40) * 0.5 : 0;
	c.translate(0, bounce);
	// body: low and long, a sloping roof, a short boot
	const body = c.createLinearGradient(0, -32, 0, -5);
	body.addColorStop(0, '#ffffff');
	body.addColorStop(0.55, '#e4e6ea');
	body.addColorStop(1, '#a9adb4');
	c.fillStyle = body;
	c.strokeStyle = '#1a1a1a';
	c.lineWidth = 1.1;
	c.beginPath();
	c.moveTo(-48, -8);
	c.lineTo(-48, -18);
	c.lineTo(-42, -21);
	c.lineTo(-22, -22);
	c.lineTo(-12, -31);
	c.lineTo(10, -32);
	c.lineTo(22, -22);
	c.lineTo(46, -19);
	c.lineTo(51, -13);
	c.lineTo(52, -7);
	c.closePath();
	c.fill();
	c.stroke();
	// wide arches
	c.fillStyle = '#d6d9de';
	for (const wx of [-30, 32]) {
		c.beginPath();
		c.arc(wx, -8, 11.5, Math.PI, 0);
		c.fill();
		c.stroke();
	}
	// windows (tinted)
	c.fillStyle = '#1c2634';
	c.beginPath();
	c.moveTo(-18, -22);
	c.lineTo(-10, -29.5);
	c.lineTo(0, -30);
	c.lineTo(0, -22);
	c.closePath();
	c.moveTo(3, -22);
	c.lineTo(3, -30);
	c.lineTo(9, -30);
	c.lineTo(18, -22);
	c.closePath();
	c.fill();
	// livery: a pink slash, a black stripe, a katakana sticker on the door
	c.fillStyle = '#ff2a8a';
	c.beginPath();
	c.moveTo(-44, -12);
	c.lineTo(-10, -20);
	c.lineTo(-4, -20);
	c.lineTo(-38, -10);
	c.closePath();
	c.fill();
	c.fillStyle = '#111';
	c.fillRect(-46, -11, 96, 1.6);
	c.font = '700 6px "Yu Gothic", "Meiryo", "MS Gothic", sans-serif';
	c.fillStyle = '#111';
	c.textAlign = 'center';
	c.fillText('ドリフト', 10, -14);
	// the wing on two stilts, the front lip
	c.fillStyle = '#16161a';
	c.fillRect(-44, -30, 2, 9);
	c.fillRect(-36, -30, 2, 9);
	c.fillRect(-50, -32, 20, 3);
	c.fillRect(42, -7, 12, 1.8);
	// lights
	c.fillStyle = '#fff6c8';
	c.fillRect(47, -17, 4, 3);
	c.fillStyle = '#ff2020';
	c.beginPath();
	c.arc(-46.5, -16, 1.8, 0, Math.PI * 2);
	c.fill();
	if (moving) {
		const beam = c.createLinearGradient(52, 0, 124, 0);
		beam.addColorStop(0, 'rgba(255,245,200,0.45)');
		beam.addColorStop(1, 'rgba(255,245,200,0)');
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(51, -16);
		c.lineTo(124, -28);
		c.lineTo(124, -2);
		c.closePath();
		c.fill();
	}
	// deep-dish bronze wheels, low profile tyres
	for (const wx of [-30, 32]) {
		c.fillStyle = '#0a0a0a';
		c.beginPath();
		c.arc(wx, -8, 8.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#b58a3a';
		c.beginPath();
		c.arc(wx, -8, 6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#6e5220';
		c.beginPath();
		c.arc(wx, -8, 3.2, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#d8b062';
		c.lineWidth = 1;
		const a = moving ? t * 30 : 0;
		c.beginPath();
		for (let k = 0; k < 6; k++) {
			c.moveTo(wx + Math.cos(a + (k * Math.PI) / 3) * 3.2, -8 + Math.sin(a + (k * Math.PI) / 3) * 3.2);
			c.lineTo(wx + Math.cos(a + (k * Math.PI) / 3) * 6, -8 + Math.sin(a + (k * Math.PI) / 3) * 6);
		}
		c.stroke();
	}
	c.restore();
}

// ---------- the road dash ----------

/** the camera: a horizon line, how big a road unit is at a depth, where the car sits */
const Z_NEAR = 4;
const Z_FAR = 170;
const CAR_Z = 4.7;

function rowColour(a: string, b: string, k: number) {
	// blend two #rrggbb colours (k = 0 … 1)
	const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
	const m = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k);
	return `rgb(${m(1)},${m(3)},${m(5)})`;
}

export function drawCarRun(c: Ctx, run: CarRun, pw: number, ph: number, shake: boolean) {
	const u = ph / 270; // one design pixel
	const hor = ph * 0.4;
	const P = Z_NEAR * (ph - hor);
	// lateral: the whole road (3.4 lanes) spans the canvas width at the bottom row
	const LW = pw / (3.4 * (ph - hor));
	const camX = run.x * 0.65;
	const crashShake = run.crashed && run.hold < 0.5 && shake ? (0.5 - run.hold) * 14 * u : 0;
	const ox = crashShake ? (Math.random() - 0.5) * crashShake : 0;
	const oy = crashShake ? (Math.random() - 0.5) * crashShake : 0;
	const bendNow = bendAt(run.dist);
	const bend = (z: number) => bendNow * (z / Z_FAR) ** 2 * 5;
	const sx = (lat: number, z: number) => pw / 2 + ox + (lat - camX + bend(z)) * LW * (P / z);
	const sy = (z: number) => hor + oy + P / z;

	c.setTransform(1, 0, 0, 1, 0, 0);
	// sky: deep purple night going orange at the city
	const sky = c.createLinearGradient(0, 0, 0, hor);
	sky.addColorStop(0, '#0c0420');
	sky.addColorStop(0.6, '#3a0f4a');
	sky.addColorStop(1, '#ff6a2a');
	c.fillStyle = sky;
	c.fillRect(0, 0, pw, hor + oy + 1);
	// stars (twinkle a little)
	for (let i = 0; i < 40; i++) {
		const x = ((i * 0.6180339) % 1) * pw, y = ((i * 0.381966 * 7) % 1) * hor * 0.75;
		c.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(run.t * 3 + i)})`;
		c.fillRect(x, y, 1.2 * u, 1.2 * u);
	}
	// moon with a glow
	const mg = c.createRadialGradient(pw * 0.8, hor * 0.32, 0, pw * 0.8, hor * 0.32, 40 * u);
	mg.addColorStop(0, 'rgba(255,240,210,0.35)');
	mg.addColorStop(1, 'rgba(255,240,210,0)');
	c.fillStyle = mg;
	c.fillRect(pw * 0.8 - 40 * u, hor * 0.32 - 40 * u, 80 * u, 80 * u);
	c.fillStyle = 'rgba(255,240,210,0.9)';
	c.beginPath();
	c.arc(pw * 0.8, hor * 0.32, 14 * u, 0, Math.PI * 2);
	c.fill();
	// the skyline: slides sideways with the bend, two layers
	const drift = -bendNow * 60 * u - camX * 20 * u;
	for (const [k, col, hMax] of [
		[0.5, '#24103a', 70],
		[1, '#12081e', 46]
	] as const) {
		c.fillStyle = col;
		let x = ((drift * k) % (60 * u)) - 60 * u;
		let i = 0;
		while (x < pw + 60 * u) {
			const w = (22 + ((i * 37) % 30)) * u;
			const h = (18 + ((i * 53 + k * 17) % hMax)) * u;
			c.fillRect(x, hor + oy - h, w - 2 * u, h + 1);
			// lit windows
			if (k === 1) {
				c.fillStyle = 'rgba(255,200,90,0.55)';
				for (let wy = hor + oy - h + 4 * u; wy < hor + oy - 4 * u; wy += 6 * u) for (let wx = x + 3 * u; wx < x + w - 5 * u; wx += 5 * u) if ((Math.floor(wx + wy * 3) / u) % 3 < 1) c.fillRect(wx, wy, 2 * u, 2 * u);
				c.fillStyle = col;
			}
			x += w;
			i++;
		}
	}

	// the road, row by row from the bottom up
	const step = Math.max(1, Math.round(u));
	for (let y = ph; y > hor + oy + 1; y -= step) {
		const z = P / (y - hor - oy);
		if (z > Z_FAR) break;
		const fog = Math.min(1, z / Z_FAR) ** 1.4;
		const d = run.dist + z;
		const band = Math.floor(d / 5) % 2;
		const scale = LW * (P / z);
		const cx = sx(0, z);
		const half = 1.7 * scale;
		const kerb = half * 0.1;
		c.fillStyle = rowColour(band ? '#0f2a12' : '#143516', '#3a1a3a', fog);
		c.fillRect(0, y - step, pw, step);
		c.fillStyle = rowColour(band ? '#d82020' : '#f2f2f2', '#3a1a3a', fog);
		c.fillRect(cx - half - kerb, y - step, kerb, step);
		c.fillRect(cx + half, y - step, kerb, step);
		c.fillStyle = rowColour(band ? '#3a3a40' : '#34343a', '#3a1a3a', fog);
		c.fillRect(cx - half, y - step, half * 2, step);
		if (Math.floor(d / 3.5) % 2) {
			c.fillStyle = rowColour('#e8e2c0', '#3a1a3a', fog);
			const dw = Math.max(1, scale * 0.06);
			c.fillRect(sx(-0.5, z) - dw / 2, y - step, dw, step);
			c.fillRect(sx(0.5, z) - dw / 2, y - step, dw, step);
		}
	}
	// the finish line across the road
	const fz = RUN_LENGTH - run.dist;
	if (fz > Z_NEAR && fz < Z_FAR) {
		const y = sy(fz);
		const l = sx(-1.7, fz), r = sx(1.7, fz);
		const n = 12, w = (r - l) / n, h = Math.max(2, (P / fz) * 0.05 * LW * 3);
		for (let i = 0; i < n; i++)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = (i + j) % 2 ? '#111' : '#fff';
				c.fillRect(l + i * w, y - h * (j + 1), w + 1, h);
			}
	}

	// things in the lanes, far to near
	type Thing = { z: number; draw: () => void };
	const things: Thing[] = [];
	for (const b of run.blockers) {
		const z = b.z - run.dist;
		if (z > Z_NEAR * 0.8 && z < Z_FAR) things.push({ z, draw: () => blocker(c, b, sx(b.lane, z), sy(z), LW * (P / z)) });
	}
	for (const k of run.cash) {
		const z = k.z - run.dist;
		if (!k.taken && z > Z_NEAR * 0.8 && z < Z_FAR) things.push({ z, draw: () => cashStack(c, sx(k.lane, z), sy(z), LW * (P / z), run.t) });
	}
	const lampStep = 26;
	for (let z0 = Math.ceil(run.dist / lampStep) * lampStep; z0 < run.dist + Z_FAR; z0 += lampStep) {
		const z = z0 - run.dist;
		if (z < Z_NEAR * 0.8) continue;
		for (const side of [-1, 1]) things.push({ z, draw: () => lamp(c, sx(side * 2.05, z), sy(z), LW * (P / z), side) });
	}
	things.sort((a, b) => b.z - a.z);
	for (const t of things) t.draw();

	// the car from behind
	const carW = LW * (P / CAR_Z) * 0.82;
	carBack(c, sx(run.x, CAR_Z), sy(CAR_Z), carW, run);

	// speed lines at the edges when it's fast
	const fast = Math.max(0, (run.v - 50) / (VMAX - 50));
	if (fast > 0 && !run.crashed) {
		c.strokeStyle = `rgba(255,255,255,${0.12 + fast * 0.2})`;
		c.lineWidth = 1.5 * u;
		for (let i = 0; i < 10; i++) {
			const a = (i / 10) * Math.PI * 2 + run.t * 0.7;
			const r0 = (0.35 + ((run.t * 3 + i * 0.37) % 1) * 0.5) * pw;
			const x0 = pw / 2 + Math.cos(a) * r0, y0 = hor + Math.sin(a) * r0 * 0.6;
			c.beginPath();
			c.moveTo(x0, y0);
			c.lineTo(x0 + Math.cos(a) * 24 * u, y0 + Math.sin(a) * 14 * u);
			c.stroke();
		}
	}

	const vg = c.createRadialGradient(pw / 2, ph * 0.55, ph * 0.35, pw / 2, ph * 0.55, Math.hypot(pw, ph) * 0.6);
	vg.addColorStop(0, 'rgba(0,0,0,0)');
	vg.addColorStop(1, 'rgba(10,0,20,0.55)');
	c.fillStyle = vg;
	c.fillRect(0, 0, pw, ph);
	// HUD: progress strip with a flag, speed, the call-outs
	const bw = Math.min(pw * 0.42, 260 * u), bx = (pw - bw) / 2, by = 10 * u;
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.fillRect(bx - 2 * u, by - 2 * u, bw + 4 * u, 10 * u);
	const prog = Math.min(1, run.dist / RUN_LENGTH);
	const pg = c.createLinearGradient(bx, 0, bx + bw, 0);
	pg.addColorStop(0, '#ff3cc8');
	pg.addColorStop(1, '#ffd23a');
	c.fillStyle = pg;
	c.fillRect(bx, by, bw * prog, 6 * u);
	c.fillStyle = '#fff';
	c.font = `800 ${9 * u}px Bahnschrift, Arial Black, sans-serif`;
	c.textAlign = 'right';
	c.fillText('🏁', bx + bw + 16 * u, by + 7 * u);
	c.textAlign = 'center';
	c.fillText("ABSCAR'S MADNESS RUN · DON'T CRASH", pw / 2, by + 20 * u);
	c.textAlign = 'left';
	c.fillText(`${Math.round(run.v * 3)} KM/H`, 10 * u, ph - 10 * u);
	if (run.cashTaken) {
		c.textAlign = 'right';
		c.fillStyle = '#7dff8a';
		c.fillText(`+$${run.cashTaken}`, pw - 10 * u, ph - 10 * u);
	}
	const big = (text: string, col: string, size: number, y = ph * 0.3) => {
		c.textAlign = 'center';
		c.font = `900 ${size * u}px Bahnschrift, Arial Black, sans-serif`;
		c.lineWidth = 5 * u;
		c.strokeStyle = 'rgba(0,0,0,0.85)';
		c.strokeText(text, pw / 2, y);
		c.fillStyle = col;
		c.fillText(text, pw / 2, y);
	};
	if (run.t < 1.1 && !run.crashed) big(run.t < 0.55 ? 'READY…' : 'GO!', '#ffd23a', 34);
	if (run.crashed) {
		big('CRASHED!', '#ff4a30', 40);
		big('no reward this time', '#fff', 12, ph * 0.3 + 22 * u);
	} else if (run.finished) {
		big('FINISH!', '#7dff8a', 40);
		big('SUPER SPEED + FIRE BULLETS', '#ff3cc8', 14, ph * 0.3 + 24 * u);
	}
	c.textAlign = 'start';
}

function blocker(c: Ctx, b: Blocker, x: number, y: number, lane: number) {
	const w = lane * 0.8;
	c.save();
	c.translate(x, y);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(-w / 2, -w * 0.04, w, w * 0.06);
	if (b.kind === 'car') {
		// a parked drift car from behind
		parkedCar(c, w, b.tone);
	} else if (b.kind === 'barrels') {
		// three red barrels with a hazard band
		const r = w * 0.17;
		for (const [bx, row] of [
			[-0.3, 0],
			[0.3, 0],
			[0, 1]
		] as const) {
			const cx = bx * w, top = -(row + 1) * r * 2.6;
			c.fillStyle = '#c4161c';
			c.fillRect(cx - r, top, r * 2, r * 2.6);
			c.fillStyle = '#ffd23a';
			c.fillRect(cx - r, top + r * 1, r * 2, r * 0.45);
			c.fillStyle = 'rgba(255,255,255,0.25)';
			c.fillRect(cx - r * 0.7, top, r * 0.35, r * 2.6);
		}
	} else {
		// a concrete barrier with black/yellow stripes
		const h = w * 0.34;
		c.fillStyle = '#b8b2a6';
		c.beginPath();
		c.moveTo(-w / 2, 0);
		c.lineTo(-w * 0.44, -h);
		c.lineTo(w * 0.44, -h);
		c.lineTo(w / 2, 0);
		c.closePath();
		c.fill();
		c.save();
		c.clip();
		for (let i = -6; i < 6; i++) {
			c.fillStyle = i % 2 ? '#111' : '#f2c020';
			c.beginPath();
			c.moveTo(i * w * 0.12, -h * 0.85);
			c.lineTo(i * w * 0.12 + w * 0.06, -h * 0.85);
			c.lineTo(i * w * 0.12 + w * 0.12, -h * 0.35);
			c.lineTo(i * w * 0.12 + w * 0.06, -h * 0.35);
			c.closePath();
			c.fill();
		}
		c.restore();
		// blinking warning light
		c.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ff8a1a' : '#5a2a08';
		c.beginPath();
		c.arc(0, -h - w * 0.04, w * 0.04, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

/** a street lamp at the road's edge: pole, arm over the road, a warm light and a pool on the asphalt */
function lamp(c: Ctx, x: number, y: number, lane: number, side: number) {
	const h = lane * 1.5;
	c.save();
	c.globalCompositeOperation = 'lighter';
	const pool = c.createRadialGradient(x - side * lane * 0.4, y, 0, x - side * lane * 0.4, y, lane * 0.9);
	pool.addColorStop(0, 'rgba(255,200,120,0.22)');
	pool.addColorStop(1, 'rgba(255,200,120,0)');
	c.fillStyle = pool;
	c.beginPath();
	c.ellipse(x - side * lane * 0.4, y, lane * 0.9, lane * 0.25, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	c.strokeStyle = '#1a1424';
	c.lineWidth = Math.max(1, lane * 0.05);
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x, y - h);
	c.lineTo(x - side * lane * 0.35, y - h);
	c.stroke();
	c.save();
	c.globalCompositeOperation = 'lighter';
	const g = c.createRadialGradient(x - side * lane * 0.35, y - h, 0, x - side * lane * 0.35, y - h, lane * 0.35);
	g.addColorStop(0, 'rgba(255,230,170,0.95)');
	g.addColorStop(1, 'rgba(255,180,90,0)');
	c.fillStyle = g;
	c.beginPath();
	c.arc(x - side * lane * 0.35, y - h, lane * 0.35, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

function cashStack(c: Ctx, x: number, y: number, lane: number, t: number) {
	const w = lane * 0.3;
	const hop = Math.abs(Math.sin(t * 5)) * w * 0.25;
	c.save();
	c.translate(x, y - w * 0.3 - hop);
	c.shadowColor = 'rgba(255,220,80,0.8)';
	c.shadowBlur = w * 0.4;
	c.fillStyle = '#2f8a3a';
	c.fillRect(-w / 2, -w * 0.32, w, w * 0.32);
	c.fillStyle = '#5fd06a';
	c.fillRect(-w / 2, -w * 0.4, w, w * 0.1);
	c.shadowBlur = 0;
	c.fillStyle = '#f2e6b0';
	c.fillRect(-w * 0.1, -w * 0.32, w * 0.2, w * 0.32);
	c.fillStyle = '#1a4a1e';
	c.font = `900 ${w * 0.28}px Arial Black, sans-serif`;
	c.textAlign = 'center';
	c.fillText('$', 0, -w * 0.08);
	c.restore();
}

/** a parked drift car from behind: three body styles (wing coupé, boxy sedan, hatch), round or bar tail lights,
 * cambered wheels sticking out of wide arches */
function parkedCar(c: Ctx, w: number, tone: number) {
	const h = w * 0.52;
	const style = tone % 3;
	const col = TONES[tone % TONES.length];
	// cambered tyres: tilted in at the top
	c.fillStyle = '#060606';
	for (const s of [-1, 1]) {
		c.save();
		c.translate(s * w * 0.42, -h * 0.12);
		c.rotate(s * -0.18);
		c.fillRect(-w * 0.07, -h * 0.16, w * 0.14, h * 0.3);
		c.restore();
	}
	c.fillStyle = col;
	c.beginPath();
	c.roundRect(-w * 0.5, -h * 0.58, w, h * 0.5, w * 0.04);
	c.fill();
	// cabin: low coupé / tall boxy sedan / round hatch
	const cabW = style === 1 ? 0.7 : 0.62, cabH = style === 1 ? 0.46 : 0.38;
	c.beginPath();
	c.roundRect(-w * cabW * 0.5, -h * (0.58 + cabH), w * cabW, h * cabH + 1, style === 2 ? w * 0.12 : w * 0.04);
	c.fill();
	c.fillStyle = '#141c26';
	c.fillRect(-w * cabW * 0.42, -h * (0.54 + cabH), w * cabW * 0.84, h * cabH * 0.62);
	// tail lights: two round pairs (coupé), a red bar (sedan), squares (hatch)
	c.fillStyle = '#ff2a2a';
	c.shadowColor = '#ff2a2a';
	c.shadowBlur = w * 0.03;
	if (style === 0)
		for (const s of [-1, 1])
			for (const k of [0.36, 0.24]) {
				c.beginPath();
				c.arc(s * w * k, -h * 0.44, w * 0.045, 0, Math.PI * 2);
				c.fill();
			}
	else if (style === 1) c.fillRect(-w * 0.44, -h * 0.48, w * 0.88, h * 0.07);
	else {
		c.fillRect(-w * 0.46, -h * 0.5, w * 0.12, h * 0.12);
		c.fillRect(w * 0.34, -h * 0.5, w * 0.12, h * 0.12);
	}
	c.shadowBlur = 0;
	// a wing on the coupé, a roof spoiler on the hatch
	c.fillStyle = '#121214';
	if (style === 0) {
		c.fillRect(-w * 0.3, -h * 0.7, w * 0.025, h * 0.13);
		c.fillRect(w * 0.275, -h * 0.7, w * 0.025, h * 0.13);
		c.fillRect(-w * 0.46, -h * 0.74, w * 0.92, h * 0.05);
	} else if (style === 2) c.fillRect(-w * 0.32, -h * (0.58 + cabH) - h * 0.03, w * 0.64, h * 0.05);
	// plate, a little sticker strip, the diffuser
	c.fillStyle = '#eee';
	c.fillRect(-w * 0.09, -h * 0.3, w * 0.18, h * 0.09);
	c.fillStyle = 'rgba(255,255,255,0.55)';
	c.fillRect(-w * cabW * 0.4, -h * (0.54 + cabH), w * cabW * 0.8, h * 0.05);
	c.fillStyle = '#0c0c0c';
	c.fillRect(-w * 0.44, -h * 0.12, w * 0.88, h * 0.05);
}

/** the car from behind: a white drift coupé with a big wing, quad round tail lights, cambered wheels, a fat exhaust,
 * Abscar's red eyes in the rear window and a katakana banner over it; tyre smoke pours off when you steer hard */
function carBack(c: Ctx, x: number, y: number, w: number, run: CarRun) {
	const h = w * 0.5;
	const tilt = run.crashed ? 0 : Math.max(-0.12, Math.min(0.12, run.vx * 0.03));
	c.save();
	c.translate(x, y);
	// drift smoke off the rear tyres
	const slide = run.crashed ? 0 : Math.min(1, Math.abs(run.vx) / 3.5);
	if (slide > 0.2)
		for (let i = 0; i < 8; i++) {
			const k = (run.t * 2.5 + i / 8) % 1;
			const side = i % 2 ? 1 : -1;
			c.fillStyle = `rgba(230,230,236,${0.4 * slide * (1 - k)})`;
			c.beginPath();
			c.arc(side * w * (0.45 + k * 0.25) - run.vx * w * 0.05 * k, -h * (0.05 + k * 0.6), w * (0.08 + k * 0.22), 0, Math.PI * 2);
			c.fill();
		}
	c.rotate(tilt);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.ellipse(0, 0, w * 0.58, w * 0.06, 0, 0, Math.PI * 2);
	c.fill();
	// cambered tyres in wide arches
	c.fillStyle = '#060606';
	for (const s of [-1, 1]) {
		c.save();
		c.translate(s * w * 0.42, -h * 0.13);
		c.rotate(s * -0.2);
		c.fillRect(-w * 0.085, -h * 0.17, w * 0.17, h * 0.32);
		c.restore();
	}
	// body: wide at the arches, low roof
	const body = c.createLinearGradient(0, -h, 0, 0);
	body.addColorStop(0, '#ffffff');
	body.addColorStop(0.5, '#dfe2e6');
	body.addColorStop(1, '#9ea3aa');
	c.fillStyle = body;
	c.beginPath();
	c.moveTo(-w * 0.52, -h * 0.12);
	c.lineTo(-w * 0.53, -h * 0.42);
	c.lineTo(-w * 0.4, -h * 0.58);
	c.lineTo(-w * 0.27, -h * 0.9);
	c.lineTo(w * 0.27, -h * 0.9);
	c.lineTo(w * 0.4, -h * 0.58);
	c.lineTo(w * 0.53, -h * 0.42);
	c.lineTo(w * 0.52, -h * 0.12);
	c.closePath();
	c.fill();
	// a pink stripe up the middle
	c.fillStyle = '#ff2a8a';
	c.fillRect(-w * 0.05, -h * 0.9, w * 0.1, h * 0.3);
	c.fillRect(-w * 0.05, -h * 0.42, w * 0.1, h * 0.12);
	// rear window: the katakana banner along the top, Abscar's head under it
	c.fillStyle = '#1a2533';
	c.beginPath();
	c.moveTo(-w * 0.33, -h * 0.6);
	c.lineTo(-w * 0.24, -h * 0.86);
	c.lineTo(w * 0.24, -h * 0.86);
	c.lineTo(w * 0.33, -h * 0.6);
	c.closePath();
	c.fill();
	c.fillStyle = '#ff2a8a';
	c.fillRect(-w * 0.24, -h * 0.86, w * 0.48, h * 0.08);
	c.fillStyle = '#fff';
	c.font = `700 ${h * 0.065}px "Yu Gothic", "Meiryo", "MS Gothic", sans-serif`;
	c.textAlign = 'center';
	c.fillText('アブスカー', 0, -h * 0.8);
	c.fillStyle = '#0a0a0c';
	c.beginPath();
	c.ellipse(-w * 0.04, -h * 0.68, w * 0.08, h * 0.12, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ff1a1a';
	c.shadowColor = '#ff1a1a';
	c.shadowBlur = w * 0.04;
	c.fillRect(-w * 0.085, -h * 0.72, w * 0.03, h * 0.035);
	c.fillRect(-w * 0.025, -h * 0.72, w * 0.03, h * 0.035);
	c.shadowBlur = 0;
	// the big wing on two stilts
	c.fillStyle = '#121214';
	c.fillRect(-w * 0.3, -h * 0.74, w * 0.03, h * 0.18);
	c.fillRect(w * 0.27, -h * 0.74, w * 0.03, h * 0.18);
	c.fillRect(-w * 0.52, -h * 0.8, w * 1.04, h * 0.07);
	c.fillRect(-w * 0.53, -h * 0.86, w * 0.03, h * 0.14);
	c.fillRect(w * 0.5, -h * 0.86, w * 0.03, h * 0.14);
	// quad round tail lights (brighter on the crash)
	c.fillStyle = '#ff2020';
	c.shadowColor = '#ff2020';
	c.shadowBlur = w * (run.crashed ? 0.12 : 0.05);
	for (const s of [-1, 1])
		for (const k of [0.4, 0.27]) {
			c.beginPath();
			c.arc(s * w * k, -h * 0.4, w * 0.05, 0, Math.PI * 2);
			c.fill();
		}
	c.shadowBlur = 0;
	// plate + diffuser
	c.fillStyle = '#f2e6b0';
	c.fillRect(-w * 0.12, -h * 0.28, w * 0.24, h * 0.11);
	c.fillStyle = '#111';
	c.font = `900 ${h * 0.085}px Bahnschrift, Arial Black, sans-serif`;
	c.fillText('ABSCAR', 0, -h * 0.195);
	c.fillStyle = '#18181b';
	c.fillRect(-w * 0.4, -h * 0.13, w * 0.8, h * 0.06);
	for (let i = -3; i <= 3; i++) c.fillRect(i * w * 0.1 - w * 0.008, -h * 0.13, w * 0.016, h * 0.1);
	// one fat exhaust on the right: flames while driving, smoke + fire after a crash
	c.fillStyle = '#8a8f96';
	c.beginPath();
	c.arc(w * 0.3, -h * 0.09, w * 0.045, 0, Math.PI * 2);
	c.fill();
	if (!run.crashed) {
		const f = 0.6 + Math.random() * 0.7;
		const fl = c.createRadialGradient(w * 0.3, -h * 0.09, 0, w * 0.3, -h * 0.09, w * 0.09 * f);
		fl.addColorStop(0, 'rgba(200,230,255,0.95)');
		fl.addColorStop(0.45, 'rgba(90,140,255,0.8)');
		fl.addColorStop(1, 'rgba(255,60,0,0)');
		c.fillStyle = fl;
		c.beginPath();
		c.arc(w * 0.3, -h * 0.09, w * 0.09 * f, 0, Math.PI * 2);
		c.fill();
	} else {
		for (let i = 0; i < 6; i++) {
			const sy = -h - ((run.hold * 60 + i * 18) % 90) * (w / 200);
			c.fillStyle = `rgba(40,40,44,${0.55 - i * 0.07})`;
			c.beginPath();
			c.arc(Math.sin(i * 2 + run.hold * 3) * w * 0.12, sy, w * (0.08 + i * 0.02), 0, Math.PI * 2);
			c.fill();
		}
		c.fillStyle = `rgba(255,${120 + Math.floor(Math.random() * 80)},20,0.85)`;
		c.beginPath();
		c.moveTo(-w * 0.2, -h * 0.6);
		c.quadraticCurveTo(-w * 0.1, -h * (1.1 + Math.random() * 0.2), 0, -h * 0.6);
		c.quadraticCurveTo(w * 0.1, -h * (1.2 + Math.random() * 0.2), w * 0.2, -h * 0.6);
		c.closePath();
		c.fill();
	}
	c.restore();
}

// ---------- the MADNESS BAR FULL title card (2026-11-29): screen units (vw × vh), t = seconds into it ----------
/**
 * The user: "en liten kul snabb title screen … Madness bar full … nu let's fucking go … bilen som kommer inkörande …
 * över hela skärmen så det verkligen syns". A white flash, black bars slam in, a tilted pink-and-yellow band with
 * MADNESS BAR FULL, then LET'S FUCKING GO!, and the car (huge) tears across the whole screen. About 2 seconds.
 */
export function drawMadnessCard(c: Ctx, t: number, vw: number, vh: number, total: number, shake: boolean, next: 'car' | 'showdown' | 'drift' | 'munchies' = 'car') {
	const fadeOut = Math.max(0, Math.min(1, (total - t) / 0.25));
	const sx = shake && t < 1.6 ? (Math.random() - 0.5) * 4 : 0;
	const sy = shake && t < 1.6 ? (Math.random() - 0.5) * 4 : 0;
	c.save();
	c.globalAlpha = fadeOut;
	// the world goes dark and purple behind it
	c.fillStyle = 'rgba(20,0,24,0.6)';
	c.fillRect(0, 0, vw, vh);
	// black bars slam in from top and bottom
	const bar = Math.min(1, t / 0.18) * vh * 0.17;
	c.fillStyle = '#000';
	c.fillRect(0, 0, vw, bar);
	c.fillRect(0, vh - bar, vw, bar);
	// the tilted band with moving stripes
	c.save();
	c.translate(vw / 2 + sx, vh / 2 + sy);
	c.rotate(-0.08);
	const bw = Math.min(1, t / 0.22);
	const bh = 120;
	c.beginPath();
	c.rect(-vw * 0.7 * bw, -bh / 2, vw * 1.4 * bw, bh);
	c.clip();
	c.fillStyle = '#e0218a';
	c.fillRect(-vw, -bh / 2, vw * 2, bh);
	c.fillStyle = 'rgba(255,210,58,0.35)';
	const off = (t * 220) % 40;
	for (let x = -vw - 40; x < vw + 40; x += 40) {
		c.beginPath();
		c.moveTo(x + off, -bh / 2);
		c.lineTo(x + off + 20, -bh / 2);
		c.lineTo(x + off - 10, bh / 2);
		c.lineTo(x + off - 30, bh / 2);
		c.fill();
	}
	c.fillStyle = '#ffd23a';
	c.fillRect(-vw, -bh / 2, vw * 2, 5);
	c.fillRect(-vw, bh / 2 - 5, vw * 2, 5);
	// the words: slam in big, settle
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
		c.strokeStyle = '#1a0010';
		c.strokeText(txt, 0, 0);
		c.fillStyle = fill;
		c.fillText(txt, 0, 0);
		c.restore();
	};
	slam('MADNESS BAR FULL', -22, 36, 0.12, '#ffffff');
	const wob = t > 0.75 ? Math.sin(t * 40) * 1.5 : 0;
	c.rotate(wob * 0.01);
	slam("LET'S FUCKING GO!", 26, 30, 0.7, '#ffd23a');
	c.restore();
	// the car tears across the whole screen, with speed lines
	const ct = (t - 0.95) / 0.85;
	if (ct > 0 && ct < 1.2) {
		const scale = 3.4;
		const x = -200 + (vw + 400) * ct;
		const y = vh - bar + 4;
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
		c.save();
		c.translate(x, y);
		c.scale(scale, scale);
		// the Showdown is next: a giant spinning six-shooter instead of the car
		if (next === 'showdown') drawRevolver(c, Math.sin(t * 9) * 0.25);
		else if (next === 'munchies') drawBigBurger(c, Math.sin(t * 7) * 0.2);
		else drawArrivingCar(c, 0, 0, t, true);
		c.restore();
		// a burst of flame and smoke off the back
		for (let i = 0; i < 6; i++) {
			c.fillStyle = i % 2 ? 'rgba(255,140,40,0.7)' : 'rgba(255,230,120,0.7)';
			c.beginPath();
			c.arc(x - 165 - Math.random() * 40, y - 25 - Math.random() * 20, 6 + Math.random() * 8, 0, Math.PI * 2);
			c.fill();
		}
	}
	// the first white flash
	if (t < 0.16) {
		c.globalAlpha = (1 - t / 0.16) * 0.85;
		c.fillStyle = '#fff';
		c.fillRect(0, 0, vw, vh);
	}
	c.restore();
}

/** a burger (about 44 wide, 30 tall, bottom at 0): the giant one on the Munchies card */
export function drawBigBurger(c: Ctx, tilt = 0) {
	c.save();
	c.rotate(tilt);
	c.translate(0, -2);
	c.fillStyle = '#d8913a';
	c.beginPath();
	c.ellipse(0, -4, 22, 5, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5a2e14';
	c.fillRect(-21, -12, 42, 6);
	c.fillStyle = '#ffd23a';
	c.beginPath();
	c.moveTo(-22, -12);
	c.lineTo(22, -12);
	c.lineTo(16, -8);
	c.lineTo(8, -12);
	c.lineTo(-4, -7);
	c.lineTo(-12, -12);
	c.closePath();
	c.fill();
	c.fillStyle = '#5ab83a';
	c.fillRect(-22, -15, 44, 3);
	c.fillStyle = '#e8a04a';
	c.beginPath();
	c.moveTo(-22, -15);
	c.quadraticCurveTo(-22, -32, 0, -32);
	c.quadraticCurveTo(22, -32, 22, -15);
	c.fill();
	c.fillStyle = '#fff3c8';
	for (const [x, y] of [
		[-10, -24],
		[-2, -28],
		[7, -25],
		[13, -20],
		[-15, -19]
	])
		c.fillRect(x, y, 2.4, 1.4);
	c.restore();
}

/** the Munchies on the screen: seconds left, burgers eaten, a hungry orange rim */
export function drawMunchHud(c: Ctx, left: number, ate: number, vw: number, vh: number, t: number) {
	const pulse = 0.1 + Math.sin(t * 6) * 0.04;
	const rim = c.createRadialGradient(vw / 2, vh / 2, vh * 0.4, vw / 2, vh / 2, vh);
	rim.addColorStop(0, 'rgba(255,150,40,0)');
	rim.addColorStop(1, `rgba(255,150,40,${pulse + 0.15})`);
	c.fillStyle = rim;
	c.fillRect(0, 0, vw, vh);
	c.save();
	c.translate(vw / 2 - 70, 54);
	c.scale(0.55, 0.55);
	drawBigBurger(c, Math.sin(t * 8) * 0.15);
	c.restore();
	c.font = '900 14px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.textBaseline = 'middle';
	c.lineWidth = 4;
	c.strokeStyle = 'rgba(0,0,0,0.8)';
	const txt = `MUNCHIES ${Math.ceil(left)}s · ${ate} EATEN`;
	c.strokeText(txt, vw / 2 + 10, 46);
	c.fillStyle = '#ffd23a';
	c.fillText(txt, vw / 2 + 10, 46);
}

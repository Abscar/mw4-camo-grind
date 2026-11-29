/**
 * Abscars Madness: drawings for the car run (carRun.ts), our own:
 * - `drawArrivingCar`: the black muscle car with flames that drives in from the side in the level (side view);
 * - `drawCarRun`: the road dash seen from behind the car: a night highway into a city skyline (pseudo-3D rows,
 *   bending road, red/white kerbs, lane dashes), parked cars / barrel stacks / concrete barriers / cash in the
 *   lanes, the car from behind with Abscar's red eyes in the rear window, a progress strip, GO / CRASHED / FINISH.
 * Everything in `drawCarRun` is in canvas pixels (it fills the whole canvas).
 */
import { bendAt, CarRun, RUN_LENGTH, VMAX, type Blocker } from './carRun.ts';
import { drawRevolver } from './showdownArt.ts';

type Ctx = CanvasRenderingContext2D;

const TONES = ['#2f6fd6', '#d8d8d8', '#e0b020', '#3aa860', '#9a3ad0'];

// ---------- the car arriving in the level (side view, world units; wheels on y) ----------

export function drawArrivingCar(c: Ctx, x: number, y: number, t: number, moving: boolean) {
	c.save();
	c.translate(x, y);
	// shadow
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(0, -1, 46, 4, 0, 0, Math.PI * 2);
	c.fill();
	const bounce = moving ? Math.sin(t * 40) * 0.6 : 0;
	c.translate(0, bounce);
	// body
	const body = c.createLinearGradient(0, -30, 0, -6);
	body.addColorStop(0, '#3a3a44');
	body.addColorStop(0.5, '#141418');
	body.addColorStop(1, '#050506');
	c.fillStyle = body;
	c.strokeStyle = '#000';
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(-46, -9);
	c.lineTo(-46, -20);
	c.lineTo(-40, -23);
	c.lineTo(-18, -25);
	c.lineTo(-8, -36);
	c.lineTo(16, -36);
	c.lineTo(26, -25);
	c.lineTo(44, -22);
	c.lineTo(48, -16);
	c.lineTo(48, -9);
	c.closePath();
	c.fill();
	c.stroke();
	// windows
	c.fillStyle = '#5a8fb8';
	c.beginPath();
	c.moveTo(-14, -25);
	c.lineTo(-6, -34);
	c.lineTo(3, -34);
	c.lineTo(3, -25);
	c.closePath();
	c.moveTo(6, -25);
	c.lineTo(6, -34);
	c.lineTo(15, -34);
	c.lineTo(23, -25);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.35)';
	c.fillRect(-4, -33, 3, 7);
	// hot-rod flames on the side
	c.fillStyle = '#ff5a14';
	c.beginPath();
	c.moveTo(36, -18);
	for (let i = 0; i < 5; i++) {
		const fx = 30 - i * 11;
		c.quadraticCurveTo(fx - 2, -23 + (i % 2) * 2, fx - 8, -17);
		c.quadraticCurveTo(fx - 4, -15, fx - 9, -12);
	}
	c.lineTo(36, -12);
	c.closePath();
	c.fill();
	c.fillStyle = '#ffcf3a';
	c.beginPath();
	c.moveTo(36, -16);
	for (let i = 0; i < 4; i++) {
		const fx = 30 - i * 11;
		c.quadraticCurveTo(fx - 2, -19, fx - 6, -16);
		c.quadraticCurveTo(fx - 3, -15, fx - 7, -13);
	}
	c.lineTo(36, -13);
	c.closePath();
	c.fill();
	// head + tail lights
	c.fillStyle = '#fff6c8';
	c.fillRect(44, -20, 4, 4);
	c.fillStyle = '#ff2020';
	c.fillRect(-46, -19, 3, 4);
	if (moving) {
		const beam = c.createLinearGradient(48, 0, 120, 0);
		beam.addColorStop(0, 'rgba(255,245,200,0.45)');
		beam.addColorStop(1, 'rgba(255,245,200,0)');
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(48, -19);
		c.lineTo(120, -30);
		c.lineTo(120, -2);
		c.closePath();
		c.fill();
	}
	// wheels
	for (const wx of [-30, 30]) {
		c.fillStyle = '#0a0a0a';
		c.beginPath();
		c.arc(wx, -8, 8, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#9aa0a8';
		c.beginPath();
		c.arc(wx, -8, 4, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#333';
		c.lineWidth = 1.2;
		const a = moving ? t * 30 : 0;
		c.beginPath();
		for (let k = 0; k < 3; k++) {
			c.moveTo(wx, -8);
			c.lineTo(wx + Math.cos(a + (k * Math.PI * 2) / 3) * 4, -8 + Math.sin(a + (k * Math.PI * 2) / 3) * 4);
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
	// moon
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
		// a parked car from behind
		const h = w * 0.55;
		c.fillStyle = TONES[b.tone % TONES.length];
		c.beginPath();
		c.roundRect(-w / 2, -h * 0.62, w, h * 0.62, w * 0.06);
		c.fill();
		c.beginPath();
		c.roundRect(-w * 0.36, -h, w * 0.72, h * 0.42, w * 0.08);
		c.fill();
		c.fillStyle = '#1b2733';
		c.fillRect(-w * 0.3, -h * 0.93, w * 0.6, h * 0.3);
		c.fillStyle = '#ff2a2a';
		c.fillRect(-w * 0.46, -h * 0.5, w * 0.16, h * 0.1);
		c.fillRect(w * 0.3, -h * 0.5, w * 0.16, h * 0.1);
		c.fillStyle = '#eee';
		c.fillRect(-w * 0.1, -h * 0.3, w * 0.2, h * 0.09);
		c.fillStyle = '#0a0a0a';
		c.fillRect(-w * 0.48, -h * 0.08, w * 0.16, h * 0.1);
		c.fillRect(w * 0.32, -h * 0.08, w * 0.16, h * 0.1);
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

/** the car from behind: wide black body, tail lights, plate, Abscar's red eyes in the rear window */
function carBack(c: Ctx, x: number, y: number, w: number, run: CarRun) {
	const h = w * 0.5;
	const tilt = run.crashed ? 0 : Math.max(-0.12, Math.min(0.12, run.vx * 0.03));
	c.save();
	c.translate(x, y);
	c.rotate(tilt);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.ellipse(0, 0, w * 0.55, w * 0.06, 0, 0, Math.PI * 2);
	c.fill();
	// tyres
	c.fillStyle = '#060606';
	c.fillRect(-w * 0.5, -h * 0.28, w * 0.18, h * 0.3);
	c.fillRect(w * 0.32, -h * 0.28, w * 0.18, h * 0.3);
	// body
	const body = c.createLinearGradient(0, -h, 0, 0);
	body.addColorStop(0, '#3c3c46');
	body.addColorStop(0.45, '#16161a');
	body.addColorStop(1, '#050506');
	c.fillStyle = body;
	c.beginPath();
	c.moveTo(-w * 0.5, -h * 0.12);
	c.lineTo(-w * 0.5, -h * 0.5);
	c.lineTo(-w * 0.36, -h * 0.62);
	c.lineTo(-w * 0.26, -h * 0.98);
	c.lineTo(w * 0.26, -h * 0.98);
	c.lineTo(w * 0.36, -h * 0.62);
	c.lineTo(w * 0.5, -h * 0.5);
	c.lineTo(w * 0.5, -h * 0.12);
	c.closePath();
	c.fill();
	// rear window with Abscar's head: dark skull, two red eyes
	c.fillStyle = '#1e2c3c';
	c.beginPath();
	c.moveTo(-w * 0.31, -h * 0.64);
	c.lineTo(-w * 0.23, -h * 0.92);
	c.lineTo(w * 0.23, -h * 0.92);
	c.lineTo(w * 0.31, -h * 0.64);
	c.closePath();
	c.fill();
	c.fillStyle = '#0a0a0c';
	c.beginPath();
	c.ellipse(-w * 0.04, -h * 0.72, w * 0.08, h * 0.16, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ff1a1a';
	c.shadowColor = '#ff1a1a';
	c.shadowBlur = w * 0.04;
	c.fillRect(-w * 0.085, -h * 0.79, w * 0.03, h * 0.035);
	c.fillRect(-w * 0.025, -h * 0.79, w * 0.03, h * 0.035);
	c.shadowBlur = 0;
	// spoiler
	c.fillStyle = '#0c0c0e';
	c.fillRect(-w * 0.46, -h * 0.66, w * 0.92, h * 0.06);
	// flames along the boot
	c.fillStyle = '#ff5a14';
	c.beginPath();
	c.moveTo(-w * 0.44, -h * 0.3);
	for (let i = 0; i <= 8; i++) c.lineTo(-w * 0.44 + (i * w * 0.88) / 8, -h * (i % 2 ? 0.48 : 0.36));
	c.lineTo(w * 0.44, -h * 0.3);
	c.closePath();
	c.fill();
	// tail lights (brighter on the crash)
	c.fillStyle = '#ff2020';
	c.shadowColor = '#ff2020';
	c.shadowBlur = w * (run.crashed ? 0.12 : 0.05);
	c.fillRect(-w * 0.48, -h * 0.46, w * 0.15, h * 0.1);
	c.fillRect(w * 0.33, -h * 0.46, w * 0.15, h * 0.1);
	c.shadowBlur = 0;
	// plate
	c.fillStyle = '#f2e6b0';
	c.fillRect(-w * 0.12, -h * 0.26, w * 0.24, h * 0.11);
	c.fillStyle = '#111';
	c.font = `900 ${h * 0.085}px Bahnschrift, Arial Black, sans-serif`;
	c.textAlign = 'center';
	c.fillText('ABSCAR', 0, -h * 0.175);
	// exhaust flames while driving, smoke + fire after a crash
	if (!run.crashed) {
		const f = 0.6 + Math.random() * 0.6;
		for (const ex of [-0.2, 0.2]) {
			const fl = c.createRadialGradient(w * ex, -h * 0.06, 0, w * ex, -h * 0.06, w * 0.07 * f);
			fl.addColorStop(0, 'rgba(255,240,170,0.95)');
			fl.addColorStop(0.5, 'rgba(255,120,30,0.8)');
			fl.addColorStop(1, 'rgba(255,40,0,0)');
			c.fillStyle = fl;
			c.beginPath();
			c.arc(w * ex, -h * 0.06, w * 0.07 * f, 0, Math.PI * 2);
			c.fill();
		}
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
export function drawMadnessCard(c: Ctx, t: number, vw: number, vh: number, total: number, shake: boolean, next: 'car' | 'showdown' | 'drift' = 'car') {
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

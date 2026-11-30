/**
 * Abscars Madness: drawings for the car run (carRun.ts), our own:
 * - `drawArrivingCar`: a Japanese-style drift coupé that slides in from the side in the level before the drift run
 *   (side view; the car run itself picks you up in the sedan, sedanArt.ts);
 * - `drawCarRun`: the road dash seen from behind the car: a highway into a ruined city at dusk (pseudo-3D rows,
 *   bending road, red/white kerbs, lane dashes), parked cars / barrel stacks / concrete barriers / cash in the
 *   lanes, the car from behind (the boxy sedan from sedanArt.ts since 2026-11-30) with Abscar's red eyes in the rear
 *   window, a progress strip, GO / CRASHED / FINISH.
 * Everything in `drawCarRun` is in canvas pixels (it fills the whole canvas).
 * War-film look (2026-11-30, ritningar/art-style/STILGUIDE.md): a dusk sky with the low sun on the left, a ruined
 * skyline with two burning ruins and their smoke, a helicopter with a searchlight, a muted road fading into the warm
 * haze, rusty drums / jersey barriers / dusty parked cars and wrecks lit from the left, shot-out street lamps, the
 * film grade + grain, and the HUD in letterbox bars (slanted meters, fire-gradient call-outs).
 */
import { bendAt, CarRun, RUN_LENGTH, VMAX, type Blocker } from './carRun.ts';
import { drawSedanBack, SEDAN_BACK_H } from './sedanArt.ts';
import type { RideDraw } from './garage.ts';
import { drawRideBack } from './rideArt.ts';
import { chromeGrad, drawRuins, duskSky, fireGlow, fireSource, flame, groundShadow, hotEdge, makeRuins, memoGrad, mix, baked, sideGrad, smokeBall, smokeColumn, sparks, topGrad, WF, WF_FONT } from './warfilm.ts';
import { dustPuff, gradeScreen, heliSilhouette, letterbox, slantBar, wfPanel, wfText } from './specialFilm.ts';

type Ctx = CanvasRenderingContext2D;


// ---------- the car arriving in the level (side view, world units; wheels on y) ----------

/** the coupé's paint: a dusty bone-white pearl (war film, 2026-11-30), shaded warm on the left, teal on the right */
const COUPE = '#d8d2c2';

function coupeBody(c: Ctx) {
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
}

/**
 * A Japanese-style drift coupé (2026-11-29, the user: "alla bilarna … ska vara japanska, ser ut som japanska
 * driftingbilar"), our own drawing: long low body, wide arches, a big wing on stilts, a front lip, deep-dish bronze
 * wheels, a pearl livery with a pink slash and a katakana sticker; it slides in sideways with tyre smoke.
 * War-film look (2026-11-30): lit from the left, soft edges instead of black outlines, chrome trim, a warm headlight.
 */
export function drawArrivingCar(c: Ctx, x: number, y: number, t: number, moving: boolean) {
	c.save();
	c.translate(x, y);
	// dusty tyre smoke behind it while it slides in
	if (moving)
		for (let i = 0; i < 6; i++) {
			const k = (t * 2.2 + i / 6) % 1;
			dustPuff(c, -40 - k * 70, -8 - k * 26, 10 + k * 26, 0.42 * (1 - k));
		}
	groundShadow(c, 0, -1, 54, 0.55);
	const bounce = moving ? Math.sin(t * 40) * 0.5 : 0;
	c.translate(0, bounce);
	// body: lit from the left (warm), teal shadow on the right, a darker sill
	coupeBody(c);
	c.fillStyle = memoGrad(c, 'coupe-side', () => sideGrad(c, -48, 52, COUPE));
	c.fill();
	c.save();
	coupeBody(c);
	c.clip();
	c.fillStyle = memoGrad(c, 'coupe-top', () => {
		const g = c.createLinearGradient(0, -32, 0, -6);
		g.addColorStop(0, 'rgba(255,230,190,0.22)');
		g.addColorStop(0.5, 'rgba(255,230,190,0)');
		g.addColorStop(1, 'rgba(20,40,46,0.4)');
		return g;
	});
	c.fillRect(-50, -34, 104, 30);
	c.restore();
	coupeBody(c);
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.6;
	c.lineJoin = 'round';
	c.stroke();
	// the lit roof line and shoulder (the hot edge of the sun)
	c.strokeStyle = 'rgba(255,215,160,0.55)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(-11, -30.6);
	c.lineTo(9.6, -31.5);
	c.moveTo(-41, -20.5);
	c.lineTo(-23, -21.4);
	c.stroke();
	// wide arches (darker wells)
	for (const wx of [-30, 32]) {
		c.fillStyle = '#1a1c1a';
		c.beginPath();
		c.arc(wx, -8, 11.5, Math.PI, 0);
		c.fill();
		c.strokeStyle = 'rgba(255,215,160,0.3)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.arc(wx, -8, 11.8, Math.PI * 1.1, Math.PI * 1.6);
		c.stroke();
	}
	// windows (tinted, a soft reflection)
	c.fillStyle = memoGrad(c, 'coupe-glass', () => {
		const g = c.createLinearGradient(0, -30, 0, -22);
		g.addColorStop(0, '#34404a');
		g.addColorStop(1, '#141c22');
		return g;
	});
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
	c.fillStyle = 'rgba(220,230,235,0.16)';
	c.beginPath();
	c.moveTo(-12, -22);
	c.lineTo(-6, -29.6);
	c.lineTo(-3, -29.7);
	c.lineTo(-9, -22);
	c.closePath();
	c.fill();
	// chrome window trim
	c.strokeStyle = 'rgba(214,220,226,0.75)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(-18.5, -21.8);
	c.lineTo(18.5, -21.8);
	c.stroke();
	// livery: a dusty pink slash, a dark stripe, a katakana sticker on the door
	c.fillStyle = '#b8486a';
	c.beginPath();
	c.moveTo(-44, -12);
	c.lineTo(-10, -20);
	c.lineTo(-4, -20);
	c.lineTo(-38, -10);
	c.closePath();
	c.fill();
	c.fillStyle = '#232523';
	c.fillRect(-46, -11, 96, 1.6);
	c.font = '700 6px "Yu Gothic", "Meiryo", "MS Gothic", sans-serif';
	c.fillStyle = '#1e201e';
	c.textAlign = 'center';
	c.fillText('ドリフト', 10, -14);
	// the wing on two stilts, the front lip (dark, lit on top)
	c.fillStyle = '#1e201e';
	c.fillRect(-44, -30, 2, 9);
	c.fillRect(-36, -30, 2, 9);
	c.fillRect(-50, -32, 20, 3);
	c.fillRect(42, -7, 12, 1.8);
	c.fillStyle = 'rgba(255,215,160,0.35)';
	c.fillRect(-50, -32, 20, 0.6);
	// lights: a warm headlight, the red tail lamp
	c.fillStyle = '#ffe2a8';
	c.fillRect(47, -17, 4, 3);
	c.fillStyle = '#d42a1a';
	c.beginPath();
	c.arc(-46.5, -16, 1.8, 0, Math.PI * 2);
	c.fill();
	if (moving) {
		const beam = c.createLinearGradient(52, 0, 124, 0);
		beam.addColorStop(0, 'rgba(255,220,160,0.4)');
		beam.addColorStop(1, 'rgba(255,220,160,0)');
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(51, -16);
		c.lineTo(124, -28);
		c.lineTo(124, -2);
		c.closePath();
		c.fill();
	}
	// deep-dish bronze wheels with a chrome lip, low profile tyres
	for (const wx of [-30, 32]) {
		c.fillStyle = '#121312';
		c.beginPath();
		c.arc(wx, -8, 8.5, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = chromeGrad(c, -14, -2);
		c.beginPath();
		c.arc(wx, -8, 6.4, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = sideGrad(c, wx - 6, wx + 6, '#9a7838');
		c.beginPath();
		c.arc(wx, -8, 5.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#4e3a1c';
		c.beginPath();
		c.arc(wx, -8, 3.2, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#c8a462';
		c.lineWidth = 0.9;
		const a = moving ? t * 30 : 0;
		c.beginPath();
		for (let k = 0; k < 6; k++) {
			c.moveTo(wx + Math.cos(a + (k * Math.PI) / 3) * 3.2, -8 + Math.sin(a + (k * Math.PI) / 3) * 3.2);
			c.lineTo(wx + Math.cos(a + (k * Math.PI) / 3) * 5.6, -8 + Math.sin(a + (k * Math.PI) / 3) * 5.6);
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

/** the road's colours (war film, 2026-11-30): muted asphalt, a dusty verge, worn kerbs, everything fading into the
 * warm haze at the horizon. Each pair = the two alternating bands. */
const ROAD = {
	verge: ['#3b3a2e', '#353428'],
	kerb: ['#8a3a2a', '#b9b09a'],
	asphalt: ['#3c3d37', '#383933'],
	dash: '#cfc6a4',
	haze: '#8c7152'
};
const FOG_STEPS = 24;
/** every colour fades towards the haze in FOG_STEPS steps, worked out once (the road is drawn row by row) */
const FOGGED = new Map<string, string[]>();
function fogged(col: string, k: number) {
	let row = FOGGED.get(col);
	if (!row) {
		row = Array.from({ length: FOG_STEPS + 1 }, (_, i) => mix(col, ROAD.haze, i / FOG_STEPS));
		FOGGED.set(col, row);
	}
	return row[Math.round(Math.min(1, k) * FOG_STEPS)];
}
const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};

/** the ruined skyline strip, in design units (270 tall screen): wide enough to slide sideways with the bend */
const STRIP = 960;
const FAR_RUINS = makeRuins(57, -8, STRIP + 40, 64, 22, 16, 22);
const NEAR_RUINS = makeRuins(91, -10, STRIP + 40, 80, 16, 24, 22);
/** the two ruins that burn (a fire on their broken top), picked away from the strip's seam */
const BURNING = [NEAR_RUINS[4], NEAR_RUINS[Math.floor(NEAR_RUINS.length * 0.62)]];

export function drawCarRun(c: Ctx, run: CarRun, pw: number, ph: number, shake: boolean, ride: RideDraw | null = null) {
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
	const t = run.t;

	c.setTransform(1, 0, 0, 1, 0, 0);
	// the dusk sky with the low sun on the left (still: baked once per size)
	const sky = baked(`carsky:${pw}x${ph}`, pw, hor + 2, 1, (d) => {
		duskSky(d, 0, 0, pw, hor + 2, pw * 0.16, hor * 0.95);
		// a warmer glow low over the burning city
		const fg = d.createRadialGradient(pw * 0.42, hor, 10, pw * 0.42, hor, pw * 0.5);
		fg.addColorStop(0, "rgba(255,110,30,0.3)");
		fg.addColorStop(1, "rgba(255,80,20,0)");
		d.fillStyle = fg;
		d.fillRect(0, 0, pw, hor + 2);
	});
	if (sky) c.drawImage(sky, 0, oy);
	else duskSky(c, 0, oy, pw, hor + 2);
	// the skyline slides sideways with the bend: far ruins (hazy), smoke, the helicopter, near ruins, fire
	const drift = (-bendNow * 60 * u - camX * 20 * u) / u;
	const strip = (key: string, list: typeof FAR_RUINS, near: boolean) =>
		baked(`carruins:${key}:${ph}`, STRIP, 120, u, (d) => {
			d.translate(0, -(108 - 120));
			drawRuins(d, list, 109, near);
		});
	const farS = strip('far', FAR_RUINS, false), nearS = strip('near', NEAR_RUINS, true);
	const stripAt = (img: HTMLCanvasElement | null, k: number) => {
		if (!img) return;
		const off = ((((drift * k) % STRIP) + STRIP) % STRIP) - STRIP;
		for (let x = off; x < 480; x += STRIP) c.drawImage(img, x * u + ox, hor + oy - 120 * u, STRIP * u, 120 * u);
	};
	stripAt(farS, 0.5);
	c.save();
	c.translate(ox, oy);
	c.scale(u, u);
	const nearOff = ((((drift % STRIP) + STRIP) % STRIP) - STRIP);
	// smoke columns rise from the burning ruins, behind the near row
	for (const b of BURNING)
		for (let rep = 0; rep < 2; rep++) {
			const bx = b.x + b.w * 0.45 + nearOff + rep * STRIP;
			if (bx > -60 && bx < 540) smokeColumn(c, bx, b.top + 4, 110, t, b.x, shake, 4);
		}
	// a helicopter crossing far off, its searchlight sweeping the ruins
	const hx = ((t * 14) % (480 + 140)) - 70, hy = 40 + Math.sin(t * 0.7) * 3;
	heliSilhouette(c, hx, hy, 1, t, 108, shake);
	c.restore();
	stripAt(nearS, 1);
	c.save();
	c.translate(ox, oy);
	c.scale(u, u);
	// a warm glow low over the city where it burns
	for (const b of BURNING)
		for (let rep = 0; rep < 2; rep++) {
			const bx = b.x + b.w * 0.45 + nearOff + rep * STRIP;
			if (bx < -30 || bx > 510) continue;
			fireSource(c, bx, b.top + 3, b.w * 0.5, 13, t, b.x);
		}
	c.restore();

	// the far end of the road melts into the haze (the rows below stop before the horizon)
	c.fillStyle = ROAD.haze;
	c.fillRect(0, hor + oy, pw, P / Z_FAR + 2 * u);
	// the road, row by row from the bottom up
	const step = Math.max(1, Math.round(u));
	for (let y = ph; y > hor + oy + 1; y -= step) {
		const z = P / (y - hor - oy);
		if (z > Z_FAR) break;
		const fog = Math.min(1, z / Z_FAR) ** 1.25;
		const d = run.dist + z;
		const band = Math.floor(d / 5) % 2;
		const scale = LW * (P / z);
		const cx = sx(0, z);
		const half = 1.7 * scale;
		const kerb = half * 0.1;
		c.fillStyle = fogged(ROAD.verge[band], fog);
		c.fillRect(0, y - step, pw, step);
		c.fillStyle = fogged(ROAD.kerb[band], fog);
		c.fillRect(cx - half - kerb, y - step, kerb, step);
		c.fillRect(cx + half, y - step, kerb, step);
		c.fillStyle = fogged(ROAD.asphalt[band], fog);
		c.fillRect(cx - half, y - step, half * 2, step);
		// patched, cracked asphalt here and there, and a lighter worn track in each lane
		const patch = Math.floor(d / 2.2);
		if (hash(patch) < 0.12) {
			c.fillStyle = `rgba(14,15,12,${0.16 * (1 - fog)})`;
			const px = (hash(patch + 9) - 0.5) * 2.4;
			c.fillRect(sx(px - 0.35, z), y - step, scale * (0.2 + hash(patch + 3) * 0.3), step);
		}
		// rubble and dry tufts on the verge, a few per stretch of road
		const rub = Math.floor(d * 0.9);
		if (hash(rub + 0.5) < 0.3) {
			const side = hash(rub + 7) < 0.5 ? -1 : 1;
			const lat = side * (2.1 + hash(rub + 11) * 2.2);
			c.fillStyle = fogged(hash(rub + 5) < 0.5 ? "#2a2a22" : "#5a5644", fog);
			c.fillRect(sx(lat, z), y - step * 2, Math.max(1, scale * 0.12 * (0.4 + hash(rub + 2))), step * 2);
		}
		if (Math.floor(d / 3.5) % 2) {
			c.fillStyle = fogged(ROAD.dash, fog);
			const dw = Math.max(1, scale * 0.06);
			c.fillRect(sx(-0.5, z) - dw / 2, y - step, dw, step);
			c.fillRect(sx(0.5, z) - dw / 2, y - step, dw, step);
		}
	}
	// the ground darkens towards the camera (lit far off by the low sun, in shadow close by)
	c.fillStyle = memoGrad(c, `carground:${ph}`, () => {
		const g = c.createLinearGradient(0, hor, 0, ph);
		g.addColorStop(0, "rgba(12,12,10,0)");
		g.addColorStop(1, "rgba(12,12,10,0.4)");
		return g;
	});
	c.fillRect(0, hor + oy, pw, ph - hor);
	// the thin warm line where the road meets the city (the hot edge)
	hotEdge(c, 0, pw, hor + oy + 0.5, 0.35);
	// the finish line across the road
	const fz = RUN_LENGTH - run.dist;
	if (fz > Z_NEAR && fz < Z_FAR) {
		const y = sy(fz);
		const l = sx(-1.7, fz), r = sx(1.7, fz);
		const n = 12, w = (r - l) / n, h = Math.max(2, (P / fz) * 0.05 * LW * 3);
		const fog = Math.min(1, fz / Z_FAR) ** 1.25;
		for (let i = 0; i < n; i++)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = fogged((i + j) % 2 ? '#1c1d19' : '#d8d0b8', fog);
				c.fillRect(l + i * w, y - h * (j + 1), w + 1, h);
			}
	}

	// things in the lanes, far to near
	type Thing = { z: number; draw: () => void };
	const things: Thing[] = [];
	for (const b of run.blockers) {
		const z = b.z - run.dist;
		if (z > Z_NEAR * 0.8 && z < Z_FAR) things.push({ z, draw: () => blocker(c, b, sx(b.lane, z), sy(z), LW * (P / z), z, t) });
	}
	for (const k of run.cash) {
		const z = k.z - run.dist;
		if (!k.taken && z > Z_NEAR * 0.8 && z < Z_FAR) things.push({ z, draw: () => cashStack(c, sx(k.lane, z), sy(z), LW * (P / z), t, z) });
	}
	const lampStep = 26;
	for (let z0 = Math.ceil(run.dist / lampStep) * lampStep; z0 < run.dist + Z_FAR; z0 += lampStep) {
		const z = z0 - run.dist;
		if (z < Z_NEAR * 0.8) continue;
		// every third lamp is shot out (war film), the rest burn warm
		const out = Math.floor(z0 / lampStep) % 3 === 1;
		for (const side of [-1, 1]) things.push({ z, draw: () => lamp(c, sx(side * 2.05, z), sy(z), LW * (P / z), side, out, z) });
	}
	things.sort((a, b) => b.z - a.z);
	for (const th of things) th.draw();

	// the car from behind
	const carW = LW * (P / CAR_Z) * 0.82;
	if (ride) drawRideBack(c, ride, sx(run.x, CAR_Z), sy(CAR_Z), carW, run);
	else carBack(c, sx(run.x, CAR_Z), sy(CAR_Z), carW, run, shake);

	// speed lines at the edges when it's fast (dusty, not white)
	const fast = Math.max(0, (run.v - 50) / (VMAX - 50));
	if (fast > 0 && !run.crashed && shake) {
		c.strokeStyle = `rgba(230,210,180,${0.08 + fast * 0.16})`;
		c.lineWidth = 1.3 * u;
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
	// a few embers drifting over the road from the fires
	sparks(c, 0, hor - 30 * u, pw, ph * 0.5, t, 10, 5, shake);

	// the film look over the picture, then the HUD in the letterbox bars on top
	gradeScreen(c, pw, ph, shake);
	const bar = Math.round(ph * 0.07);
	letterbox(c, pw, ph, bar);
	// top bar: the progress meter with a little chequered flag at its end
	const bw = Math.min(pw * 0.42, 260 * u), bx = (pw - bw) / 2;
	const prog = Math.min(1, run.dist / RUN_LENGTH);
	slantBar(c, bx, bar * 0.3, bw, bar * 0.4, prog);
	const fx = bx + bw + 10 * u, fy = bar * 0.22;
	c.fillStyle = '#6a6e6a';
	c.fillRect(fx - 0.6 * u, fy, 1.2 * u, bar * 0.6);
	for (let i = 0; i < 4; i++)
		for (let j = 0; j < 3; j++) {
			c.fillStyle = (i + j) % 2 ? '#1c1d19' : '#d8d2c4';
			c.fillRect(fx + 0.6 * u + i * 2.2 * u, fy + j * 2.2 * u, 2.2 * u, 2.2 * u);
		}
	wfText(c, 'RUN', bx - 8 * u, bar * 0.52, 7 * u, WF.hudText, { align: 'right', weight: 600, shadow: false, spacing: 1 * u });
	// bottom bar: speed + its meter on the left, the line in the middle, cash on the right
	const by = ph - bar / 2;
	wfText(c, `${Math.round(run.v * 3)} KM/H`, 12 * u, by, 7.5 * u, WF.hudText, { align: 'left', weight: 600, shadow: false });
	slantBar(c, 56 * u, by - bar * 0.2, 54 * u, bar * 0.4, run.v / VMAX);
	wfText(c, "ABSCAR'S MADNESS RUN · DON'T CRASH", pw / 2, by, 6.5 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.6 * u });
	if (run.cashTaken) wfText(c, `+$${run.cashTaken}`, pw - 12 * u, by, 9 * u, 'fire', { align: 'right', glow: true, shadow: false });
	// the call-outs
	const big = (text: string, fill: string, size: number, y = ph * 0.3) => wfText(c, text, pw / 2, y, size * u, fill, { weight: 800, glow: fill === 'fire', spacing: size * 0.04 * u });
	if (run.t < 1.1 && !run.crashed) big(run.t < 0.55 ? 'READY…' : 'GO!', 'fire', 34);
	if (run.crashed) {
		big('CRASHED!', 'fire', 40);
		big('NO REWARD THIS TIME', WF.hudText, 11, ph * 0.3 + 24 * u);
	} else if (run.finished) {
		big('FINISH!', 'fire', 40);
		big('SUPER SPEED + FIRE BULLETS', WF.hudText, 13, ph * 0.3 + 26 * u);
	}
	c.textAlign = 'start';
	c.textBaseline = 'alphabetic';
}

/** how much a thing at depth z has faded into the haze (0 near … 1 at the horizon) */
const fogAt = (z: number) => Math.min(1, z / Z_FAR) ** 1.25;

function blocker(c: Ctx, b: Blocker, x: number, y: number, lane: number, z: number, t: number) {
	const w = lane * 0.8;
	const fog = fogAt(z);
	c.save();
	c.translate(x, y);
	groundShadow(c, -w * 0.05, 0, w * 0.62, 0.5);
	if (b.kind === 'car') parkedCar(c, w, b.tone);
	else if (b.kind === 'barrels') {
		// three rusty oil drums with a worn hazard band, lit from the left
		const r = w * 0.17;
		for (const [bx, row] of [
			[-0.3, 0],
			[0.3, 0],
			[0, 1]
		] as const) {
			const cx = bx * w, top = -(row + 1) * r * 2.6, h = r * 2.6;
			c.fillStyle = sideGrad(c, cx - r, cx + r, '#7a3a24');
			c.beginPath();
			c.roundRect(cx - r, top, r * 2, h, r * 0.18);
			c.fill();
			// rings, the band, the lid
			c.fillStyle = 'rgba(20,10,6,0.45)';
			c.fillRect(cx - r, top + h * 0.3, r * 2, Math.max(0.6, h * 0.04));
			c.fillRect(cx - r, top + h * 0.7, r * 2, Math.max(0.6, h * 0.04));
			c.fillStyle = sideGrad(c, cx - r, cx + r, '#b8963a');
			c.fillRect(cx - r, top + h * 0.42, r * 2, h * 0.16);
			c.fillStyle = 'rgba(30,14,8,0.35)';
			c.fillRect(cx - r * 0.2, top + h * 0.42, r * 0.5, h * 0.16);
			c.fillStyle = topGrad(c, top - r * 0.2, top + r * 0.2, '#6a3420');
			c.beginPath();
			c.ellipse(cx, top, r, r * 0.22, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = 'rgba(255,200,140,0.22)';
			c.fillRect(cx - r * 0.75, top + r * 0.2, r * 0.22, h - r * 0.4);
		}
	} else {
		// a concrete jersey barrier with worn black/yellow chevrons and a blinking lamp
		const h = w * 0.34;
		c.beginPath();
		c.moveTo(-w / 2, 0);
		c.lineTo(-w * 0.46, -h * 0.35);
		c.lineTo(-w * 0.42, -h);
		c.lineTo(w * 0.42, -h);
		c.lineTo(w * 0.46, -h * 0.35);
		c.lineTo(w / 2, 0);
		c.closePath();
		c.fillStyle = sideGrad(c, -w / 2, w / 2, '#8a8676');
		c.fill();
		c.save();
		c.clip();
		for (let i = -6; i < 6; i++) {
			c.fillStyle = i % 2 ? 'rgba(28,28,24,0.9)' : 'rgba(196,160,58,0.9)';
			c.beginPath();
			c.moveTo(i * w * 0.12, -h * 0.85);
			c.lineTo(i * w * 0.12 + w * 0.06, -h * 0.85);
			c.lineTo(i * w * 0.12 + w * 0.12, -h * 0.4);
			c.lineTo(i * w * 0.12 + w * 0.06, -h * 0.4);
			c.closePath();
			c.fill();
		}
		// chipped concrete + the lit top lip
		c.fillStyle = 'rgba(20,20,16,0.25)';
		c.fillRect(-w / 2, -h * 0.35, w, h * 0.35);
		c.fillStyle = 'rgba(255,215,160,0.3)';
		c.fillRect(-w * 0.42, -h, w * 0.84, Math.max(0.8, h * 0.05));
		c.restore();
		const on = Math.floor(t * 3.3) % 2 === 1;
		if (on) fireGlow(c, 0, -h - w * 0.04, w * 0.22, 0.5);
		c.fillStyle = on ? '#ffb43a' : '#4a2a10';
		c.beginPath();
		c.arc(0, -h - w * 0.04, w * 0.04, 0, Math.PI * 2);
		c.fill();
	}
	// far things melt into the haze
	if (fog > 0.05) {
		c.globalAlpha = fog * 0.85;
		c.fillStyle = ROAD.haze;
		c.fillRect(-w * 0.6, -w * 0.75, w * 1.2, w * 0.8);
	}
	c.restore();
}

/** a street lamp at the road's edge: pole, arm over the road, a warm light and a pool on the asphalt (or shot out) */
function lamp(c: Ctx, x: number, y: number, lane: number, side: number, out: boolean, z: number) {
	const h = lane * 1.5;
	const hx = x - side * lane * 0.35;
	if (!out) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const px = x - side * lane * 0.4;
		const pool = c.createRadialGradient(px, y, 0, px, y, lane * 0.9);
		pool.addColorStop(0, 'rgba(255,180,100,0.16)');
		pool.addColorStop(1, 'rgba(255,180,100,0)');
		c.fillStyle = pool;
		c.beginPath();
		c.ellipse(px, y, lane * 0.9, lane * 0.25, 0, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	const lw = Math.max(1, lane * 0.05);
	c.strokeStyle = fogged('#1e201d', fogAt(z));
	c.lineWidth = lw;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(x, y);
	c.lineTo(x, y - h);
	c.lineTo(hx, y - h);
	c.stroke();
	// the pole's lit left edge
	if (lane > 6) {
		c.strokeStyle = 'rgba(255,200,140,0.28)';
		c.lineWidth = lw * 0.35;
		c.beginPath();
		c.moveTo(x - lw * 0.3, y);
		c.lineTo(x - lw * 0.3, y - h);
		c.stroke();
	}
	c.lineCap = 'butt';
	if (out) {
		c.fillStyle = '#2a2b27';
		c.fillRect(hx - lane * 0.07, y - h, lane * 0.14, Math.max(1, lane * 0.04));
		return;
	}
	c.save();
	c.globalCompositeOperation = 'lighter';
	const g = c.createRadialGradient(hx, y - h, 0, hx, y - h, lane * 0.32);
	g.addColorStop(0, 'rgba(255,214,150,0.85)');
	g.addColorStop(0.35, 'rgba(255,160,70,0.3)');
	g.addColorStop(1, 'rgba(255,140,60,0)');
	c.fillStyle = g;
	c.fillRect(hx - lane * 0.32, y - h - lane * 0.32, lane * 0.64, lane * 0.64);
	c.restore();
}

/** a bundle of cash in a free lane: muted green notes with a gold glow, hopping a little */
function cashStack(c: Ctx, x: number, y: number, lane: number, t: number, z: number) {
	const w = lane * 0.3;
	const hop = Math.abs(Math.sin(t * 5)) * w * 0.25;
	c.save();
	c.translate(x, y - w * 0.3 - hop);
	fireGlow(c, 0, -w * 0.2, w * 0.9, 0.35 * (1 - fogAt(z)));
	c.fillStyle = sideGrad(c, -w / 2, w / 2, '#4a7040');
	c.beginPath();
	c.roundRect(-w / 2, -w * 0.32, w, w * 0.32, w * 0.04);
	c.fill();
	c.fillStyle = topGrad(c, -w * 0.42, -w * 0.3, '#7aa060');
	c.fillRect(-w / 2, -w * 0.4, w, w * 0.1);
	c.fillStyle = WF.gold;
	c.fillRect(-w * 0.1, -w * 0.4, w * 0.2, w * 0.4);
	if (w > 6) {
		c.fillStyle = '#2a3a22';
		c.font = `800 ${w * 0.26}px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillText('$', w * 0.3, -w * 0.08);
	}
	c.restore();
}

/** parked cars' paint: muted, dusty war-film colours (olive, sand, oxblood, slate, rust, gunmetal) */
const TONES = ['#4c5240', '#7a6e56', '#5a3228', '#3e4a50', '#6a5034', '#45433d'];

/** a parked car from behind: a low coupé with a wing, a boxy sedan, or a burnt-out wreck; lit from the left */
function parkedCar(c: Ctx, w: number, tone: number) {
	const h = w * 0.52;
	const style = tone % 3;
	const wreck = style === 2;
	const col = wreck ? '#3a2e26' : TONES[tone % TONES.length];
	// cambered tyres: tilted in at the top
	c.fillStyle = '#121312';
	for (const s of [-1, 1]) {
		c.save();
		c.translate(s * w * 0.42, -h * 0.12);
		c.rotate(s * -0.18);
		c.fillRect(-w * 0.07, -h * 0.16, w * 0.14, h * 0.3);
		c.restore();
	}
	c.fillStyle = sideGrad(c, -w / 2, w / 2, col);
	c.beginPath();
	c.roundRect(-w * 0.5, -h * 0.58, w, h * 0.5, w * 0.04);
	c.fill();
	// cabin: low coupé / tall boxy sedan / the wreck's caved-in roof
	const cabW = style === 1 ? 0.7 : 0.62, cabH = style === 1 ? 0.46 : wreck ? 0.3 : 0.38;
	c.fillStyle = sideGrad(c, -w * cabW * 0.5, w * cabW * 0.5, col);
	c.beginPath();
	c.roundRect(-w * cabW * 0.5, -h * (0.58 + cabH), w * cabW, h * cabH + 1, w * 0.04);
	c.fill();
	// glass (the wreck: an empty hole)
	c.fillStyle = wreck ? '#0e0d0b' : '#1a2228';
	c.fillRect(-w * cabW * 0.42, -h * (0.54 + cabH), w * cabW * 0.84, h * cabH * 0.62);
	if (!wreck) {
		c.fillStyle = 'rgba(200,215,225,0.14)';
		c.fillRect(-w * cabW * 0.42, -h * (0.54 + cabH), w * cabW * 0.3, h * cabH * 0.62);
	}
	// the lit top edges
	c.fillStyle = 'rgba(255,215,160,0.22)';
	c.fillRect(-w * cabW * 0.45, -h * (0.58 + cabH), w * cabW * 0.9, Math.max(0.6, h * 0.02));
	c.fillRect(-w * 0.48, -h * 0.58, w * 0.96, Math.max(0.6, h * 0.02));
	if (wreck) {
		// soot and rust streaks, a dead tail light
		c.fillStyle = 'rgba(12,10,8,0.5)';
		c.fillRect(-w * 0.3, -h * 0.58, w * 0.25, h * 0.3);
		c.fillStyle = 'rgba(140,70,30,0.35)';
		c.fillRect(w * 0.1, -h * 0.5, w * 0.22, h * 0.12);
		c.fillStyle = '#3a1a14';
		c.fillRect(-w * 0.46, -h * 0.5, w * 0.12, h * 0.1);
		c.fillRect(w * 0.34, -h * 0.5, w * 0.12, h * 0.1);
	} else {
		// tail lights: two round pairs (coupé), a red bar (sedan)
		c.fillStyle = '#c42a1c';
		if (style === 0)
			for (const s of [-1, 1])
				for (const k of [0.36, 0.24]) {
					c.beginPath();
					c.arc(s * w * k, -h * 0.44, w * 0.045, 0, Math.PI * 2);
					c.fill();
				}
		else c.fillRect(-w * 0.44, -h * 0.48, w * 0.88, h * 0.07);
		c.fillStyle = 'rgba(255,170,130,0.5)';
		c.fillRect(-w * 0.44, -h * 0.48, w * 0.88, Math.max(0.5, h * 0.015));
	}
	// a wing on the coupé
	if (style === 0) {
		c.fillStyle = '#1e1f1c';
		c.fillRect(-w * 0.3, -h * 0.7, w * 0.025, h * 0.13);
		c.fillRect(w * 0.275, -h * 0.7, w * 0.025, h * 0.13);
		c.fillRect(-w * 0.46, -h * 0.74, w * 0.92, h * 0.05);
	}
	// plate and the dark sill
	c.fillStyle = wreck ? '#5a5448' : '#bdb6a2';
	c.fillRect(-w * 0.09, -h * 0.3, w * 0.18, h * 0.09);
	c.fillStyle = '#161714';
	c.fillRect(-w * 0.44, -h * 0.12, w * 0.88, h * 0.05);
}

/** the car from behind: the boxy sedan (sedanArt.ts) with Abscar's red eyes in the rear window, one exhaust with a
 * flame; dusty tyre smoke pours off when you steer hard, smoke and fire after a crash */
function carBack(c: Ctx, x: number, y: number, w: number, run: CarRun, moving: boolean) {
	const h = w * SEDAN_BACK_H;
	const tilt = run.crashed ? 0 : Math.max(-0.12, Math.min(0.12, run.vx * 0.03));
	c.save();
	c.translate(x, y);
	// drift smoke off the rear tyres
	const slide = run.crashed ? 0 : Math.min(1, Math.abs(run.vx) / 3.5);
	if (slide > 0.2)
		for (let i = 0; i < 8; i++) {
			const k = (run.t * 2.5 + i / 8) % 1;
			const side = i % 2 ? 1 : -1;
			dustPuff(c, side * w * (0.45 + k * 0.25) - run.vx * w * 0.05 * k, -h * (0.05 + k * 0.5), w * (0.1 + k * 0.26), 0.5 * slide * (1 - k));
		}
	c.rotate(tilt);
	groundShadow(c, 0, 0, w * 0.62, 0.6);
	drawSedanBack(c, w, run.crashed);
	// Abscar at the wheel, seen through the rear window: a dark head, the red eyes with a small glow
	c.fillStyle = 'rgba(8,9,10,0.85)';
	c.beginPath();
	c.ellipse(-w * 0.1, -h * 0.72, w * 0.075, h * 0.1, 0, 0, Math.PI * 2);
	c.fill();
	c.fillRect(-w * 0.2, -h * 0.66, w * 0.2, h * 0.03);
	const eg = c.createRadialGradient(-w * 0.1, -h * 0.738, 0, -w * 0.1, -h * 0.738, w * 0.06);
	eg.addColorStop(0, 'rgba(255,60,30,0.6)');
	eg.addColorStop(1, 'rgba(255,40,20,0)');
	c.fillStyle = eg;
	c.fillRect(-w * 0.16, -h * 0.8, w * 0.12, h * 0.12);
	c.fillStyle = '#ff2a14';
	c.fillRect(-w * 0.14, -h * 0.75, w * 0.028, h * 0.025);
	c.fillRect(-w * 0.085, -h * 0.75, w * 0.028, h * 0.025);
	c.fillStyle = '#ffe2d6';
	c.fillRect(-w * 0.132, -h * 0.745, w * 0.01, h * 0.012);
	c.fillRect(-w * 0.077, -h * 0.745, w * 0.01, h * 0.012);
	// one exhaust under the bumper on the left: a short fire flame while driving, smoke + fire after a crash
	const ex = -w * 0.3, ey = -h * 0.12;
	c.fillStyle = chromeGrad(c, ey - w * 0.025, ey + w * 0.025);
	c.beginPath();
	c.ellipse(ex, ey, w * 0.035, w * 0.025, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#1a1b1e';
	c.beginPath();
	c.ellipse(ex, ey, w * 0.022, w * 0.015, 0, 0, Math.PI * 2);
	c.fill();
	if (!run.crashed) {
		const f = moving ? 0.6 + Math.random() * 0.7 : 0.9;
		fireGlow(c, ex, ey, w * 0.09 * f, 0.5);
		c.save();
		c.translate(ex, ey);
		c.rotate(Math.PI / 2);
		flame(c, 0, 0, w * 0.035, w * 0.07 * f, run.t, 3);
		c.restore();
	} else {
		for (let i = 0; i < 6; i++) {
			const sy = -h - ((run.hold * 60 + i * 18) % 90) * (w / 200);
			smokeBall(c, Math.sin(i * 2 + run.hold * 3) * w * 0.14, sy, w * (0.16 + i * 0.05), 0.7 - i * 0.08);
		}
		fireGlow(c, 0, -h * 0.75, w * 0.45, 0.45);
		flame(c, 0, -h * 0.6, w * 0.4, h * 0.5, run.t, 2);
	}
	c.restore();
}

// (the MADNESS BAR FULL title card moved to madnessCardArt.ts, 2026-11-29)

/** a burger (about 44 wide, 30 tall, bottom at 0): the giant one on the Munchies card; lit from the upper left */
export function drawBigBurger(c: Ctx, tilt = 0) {
	c.save();
	c.rotate(tilt);
	c.translate(0, -2);
	// bottom bun
	c.fillStyle = memoGrad(c, 'burger-bun-lo', () => sideGrad(c, -22, 22, '#b87a3a'));
	c.beginPath();
	c.ellipse(0, -4, 22, 5, 0, 0, Math.PI * 2);
	c.fill();
	// the patty, the cheese, the lettuce
	c.fillStyle = memoGrad(c, 'burger-patty', () => sideGrad(c, -21, 21, '#4a2a16'));
	c.beginPath();
	c.roundRect(-21, -12, 42, 6, 2.5);
	c.fill();
	c.fillStyle = memoGrad(c, 'burger-cheese', () => sideGrad(c, -22, 22, '#e0aa3a'));
	c.beginPath();
	c.moveTo(-22, -12);
	c.lineTo(22, -12);
	c.lineTo(16, -8);
	c.lineTo(8, -12);
	c.lineTo(-4, -7);
	c.lineTo(-12, -12);
	c.closePath();
	c.fill();
	c.fillStyle = memoGrad(c, 'burger-leaf', () => sideGrad(c, -22, 22, '#6a8a3a'));
	c.beginPath();
	c.roundRect(-22, -15, 44, 3, 1.5);
	c.fill();
	// the top bun: a warm dome, darker on the right, a light on the upper left
	c.fillStyle = memoGrad(c, 'burger-bun', () => {
		const g = c.createLinearGradient(-22, -32, 18, -15);
		g.addColorStop(0, '#f0b874');
		g.addColorStop(0.5, '#c88440');
		g.addColorStop(1, '#7a4a28');
		return g;
	});
	c.beginPath();
	c.moveTo(-22, -15);
	c.quadraticCurveTo(-22, -32, 0, -32);
	c.quadraticCurveTo(22, -32, 22, -15);
	c.closePath();
	c.fill();
	c.strokeStyle = 'rgba(10,14,14,0.45)';
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(255,235,200,0.35)';
	c.beginPath();
	c.ellipse(-9, -26, 6, 2.2, -0.4, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#f2e2b8';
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

/** the Munchies on the screen (screen units vw × vh): a hungry warm rim, and a war-film panel with the burger, the
 * seconds left and the burgers eaten in the fire colours */
export function drawMunchHud(c: Ctx, left: number, ate: number, vw: number, vh: number, t: number) {
	const pulse = 0.08 + Math.sin(t * 6) * 0.03;
	const rim = c.createRadialGradient(vw / 2, vh / 2, vh * 0.42, vw / 2, vh / 2, vh);
	rim.addColorStop(0, 'rgba(255,120,30,0)');
	rim.addColorStop(1, `rgba(255,110,30,${pulse + 0.12})`);
	c.fillStyle = rim;
	c.fillRect(0, 0, vw, vh);
	const w = 168, h = 26, x = vw / 2 - w / 2, y = 33;
	// the panel itself doesn't change: drawn once per screen scale (its soft shadow + glow edge cost)
	const s = c.getTransform().a || 1;
	const panel = baked(`munch-panel:${s.toFixed(3)}`, w + 24, h + 24, s, (d) => wfPanel(d, 12, 12, w, h, 5));
	if (panel) c.drawImage(panel, x - 12, y - 12, w + 24, h + 24);
	else wfPanel(c, x, y, w, h, 5);
	c.save();
	c.translate(x + 17, y + h - 4);
	c.scale(0.42, 0.42);
	drawBigBurger(c, Math.sin(t * 8) * 0.15);
	c.restore();
	wfText(c, 'MUNCHIES', x + 34, y + h / 2 + 0.5, 8, WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 0.8 });
	wfText(c, `${Math.ceil(left)}s`, x + 96, y + h / 2 + 0.5, 12, left < 3 ? WF.redHot : 'fire', { weight: 700, shadow: false });
	wfText(c, `${ate} EATEN`, x + w - 9, y + h / 2 + 0.5, 9, 'fire', { align: 'right', weight: 700, shadow: false });
	c.textBaseline = 'alphabetic';
	c.textAlign = 'start';
}

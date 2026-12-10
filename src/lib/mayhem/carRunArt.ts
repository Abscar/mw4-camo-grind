/**
 * Abscars Madness: drawings for the car run (carRun.ts), our own:
 * - `drawArrivingCar`: a Japanese-style drift coupé that slides in from the side in the level before the drift run
 *   (side view; the car run itself picks you up in the sedan, sedanArt.ts);
 * - `drawCarRun`: the road dash seen from behind the car: a five-lane highway into a ruined city at dusk
 *   (pseudo-3D rows, bending road, concrete shoulders, lane dashes; 2026-12-01 a traffic weave), the traffic going
 *   your way (tail lights, blinkers when they change lanes), NEAR MISS call-outs, the car from behind (the boxy sedan from sedanArt.ts since 2026-11-30) with Abscar's red eyes in the rear
 *   window, a progress strip, GO / CRASHED / FINISH.
 * Everything in `drawCarRun` is in canvas pixels (it fills the whole canvas).
 * War-film look (2026-11-30, ritningar/art-style/STILGUIDE.md): a dusk sky with the low sun on the left, a ruined
 * skyline with two burning ruins and their smoke, a helicopter with a searchlight, a muted road fading into the warm
 * haze, rusty drums / jersey barriers / dusty parked cars and wrecks lit from the left, shot-out street lamps, the
 * film grade + grain, and the HUD in letterbox bars (slanted meters, fire-gradient call-outs).
 * Night run (2026-12-01, the user: "gör den så att den är på nattetid så det blir lite mer vibes"): the sky is the
 * title menu's GPT night painting (assets/mayhem/menu/far.webp: dark clouds, a burning city with searchlights),
 * mirrored side by side and sliding with the bend; the road is dark, lit by the street lamps' pools and your
 * headlights; the traffic is tinted for the night (each car baked once, so its own glows still sit in front of it);
 * the rivals glow neon underneath with their callsign over the roof; the handbrake swings the car's tail out.
 * Only light, smoke and the HUD are drawn here
 * (art comes from GPT).
 * A trip (2026-12-02, carRun.ts "A TRIP"): the same road with the navigator's thin white line on the asphalt, an
 * exit lane and its ramp on the right, a crash that only holds you up (CRASHED, then the car blinks back), the exit's sign (GPT, tripPics 'skylt', the place written on it), and the
 * navigator's words instead of the race's call-outs.
 * The police on a trip (carRun.ts "THE POLICE"): the patrol car is a GPT picture (tripPics 'polis-bak'), its blue
 * lights flash (light only: glows on the bar, on the road and in the corner of the screen it is coming from), a
 * warning mark on your side when it turns in, the chase's time as a bar, POLICE / PULLED OVER / YOU LOST THEM.
 */
import { bendAt, RAMP_LEN, CAR_FRONT, CarRun, LANE_WIDE, COMBO_T, fineFor, guideX, SPEED_LIMIT, SIGHT_T, BLOCK_SPAN, MAX_STARS, TRAFFIC_V, type Roadblock, PLAYER_LEN, rampWidth, rampX, RIVAL_LEN, RUN_LENGTH, TRIP_BOOST, TRIP_EXIT, TRIP_VMAX, UNIT_M, VMAX, type Cop, type Mate, type Rival, type Traffic, RESCUE_T, RESCUE_ZONE } from './carRun.ts';
import { tripPic } from './tripPics.ts';
import { drawSedanBack, SEDAN_BACK_H } from './sedanArt.ts';
import type { RideDraw } from './garage.ts';
import { drawRideBack } from './rideArt.ts';
import { canSpin } from './carViewsArt.ts';
import { chromeGrad, fireGlow, flame, groundShadow, hotEdge, memoGrad, mix, baked, sideGrad, smokeBall, topGrad, WF, WF_FONT } from './warfilm.ts';
import { dustPuff, gradeScreen, letterbox, slantBar, wfPanel, wfText } from './specialFilm.ts';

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
/** fast on a trip the view opens up (2026-12-10, the user: "när man kör riktigt fort så måste man se hela trafiken"):
 *  from the cruise to the top of the gas the horizon rises by HOR_LIFT of the screen (the road gets more of it) and the
 *  road is drawn VIEW_MORE further; set each frame (the HUD reads the horizon to keep its words above the traffic) */
const HOR_LIFT = 0.08;
const VIEW_MORE = 120;
let zFarNow = Z_FAR;
let horNow = 0;
/** the asphalt's half width (lateral units): five lanes of 1 = ±2.5, plus a little hard shoulder */
const HALF = 2.75;
/** the paved width including the hard shoulders (2026-12-04, the user: "bredare"), and the other carriageway beyond
 *  the barrier on the left (only its oncoming headlights are seen) */
const SHOULDER = 3.45;
const OTHER_L = 3.9;
const OTHER_R = 8.6;
/** a left exit: how far the barrier and the other carriageway have swung away from the road at a distance (they part
 *  before the exit lane opens and come back once its ramp has gone) */
function splitAt(d: number, exitAt: number) {
	const a = exitAt - RAMP_LEN - 70, b = exitAt + 300;
	if (d <= a || d >= b + 90) return 0;
	const k = d < a + 70 ? (d - a) / 70 : d > b ? 1 - (d - b) / 90 : 1;
	return 20 * k * k * (3 - 2 * k);
}
/** how many texture rows one road unit takes (the painted asphalt repeats every texture height / this units) */
const TEX_PER_UNIT = 90;

/** the road's colours (war film, 2026-11-30): muted asphalt, a dusty verge, worn kerbs, everything fading into the
 * warm haze at the horizon. Each pair = the two alternating bands. */
const ROAD = {
	verge: ['#15191a', '#121617'],
	kerb: ['#3a3d3c', '#4a4c49'],
	asphalt: ['#1d2022', '#1a1d1f'],
	/** the other carriageway beyond the barrier: darker, so the barrier reads */
	other: ['#121516', '#101314'],
	dash: '#a8a594',
	haze: '#1f2828'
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

/** the night sky (GPT, the title menu's): 1920 × 640, its city line at FAR_LINE of its height */
const FAR_URL = new URL('../assets/mayhem/menu/far.webp', import.meta.url).href;
const FAR_LINE = 0.69;
/** the evening behind the highway (GPT, trip/natt.webp; 2026-12-04 the user: "gråa kalla småland … en liten håla med
 *  några sketna höghus o en skylt "Henja""): where its houses stand, as a share of its height */
const NIGHT_LINE = 0.67;
let farImg: HTMLImageElement | null = null;
function farPic(): HTMLImageElement | null {
	if (typeof Image === 'undefined') return null;
	if (!farImg) {
		farImg = new Image();
		farImg.src = FAR_URL;
	}
	return farImg.complete && farImg.naturalWidth > 0 ? farImg : null;
}
/** the rivals' neon (underglow, name tag): pink, cyan, lime */
const RIVAL_GLOW: [number, number, number][] = [
	[255, 61, 139],
	[45, 224, 255],
	[157, 255, 60]
];
/** tyre smoke left on the road by the handbrake (screen pixels), and the clock it was last moved on */
const puffs: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
let puffClock = -1;

export function drawCarRun(c: Ctx, run: CarRun, pw: number, ph: number, shake: boolean, ride: RideDraw | null = null) {
	const u = ph / 270; // one design pixel
	const fastK = run.trip ? Math.max(0, Math.min(1, (run.v - TRIP_VMAX) / (TRIP_BOOST - TRIP_VMAX))) : 0;
	const hor = ph * (0.4 - HOR_LIFT * fastK);
	horNow = hor;
	zFarNow = Z_FAR + VIEW_MORE * fastK;
	const P = Z_NEAR * (ph - hor);
	// lateral: 4.6 lanes span the canvas width at the bottom row (the camera follows the car most of the way over);
	// the lanes are LANE_WIDE wider than that (2026-12-03) while the cars keep their size (CW)
	const LW = (pw / (4.6 * (ph - hor))) * LANE_WIDE;
	const CW = 1 / LANE_WIDE;
	const camX = run.x * 0.72;
	const crashShake = run.crashed && run.hold < 0.5 && shake ? (0.5 - run.hold) * 14 * u : 0;
	const ox = crashShake ? (Math.random() - 0.5) * crashShake : 0;
	const oy = crashShake ? (Math.random() - 0.5) * crashShake : 0;
	const bendNow = bendAt(run.dist);
	const bend = (z: number) => bendNow * (z / Z_FAR) ** 2 * 5;
	const sx = (lat: number, z: number) => pw / 2 + ox + (lat - camX + bend(z)) * LW * (P / z);
	const sy = (z: number) => hor + oy + P / z;
	const t = run.t;

	c.setTransform(1, 0, 0, 1, 0, 0);
	// the night sky: the painting, mirrored copies side by side, sliding with the bend; dark until it has loaded
	const drift = -bendNow * 60 * u - camX * 20 * u;
	c.fillStyle = '#121a1c';
	c.fillRect(0, 0, pw, hor + oy + 2);
	// (2026-12-04 the night-drive city, tripPics 'natt'; the old burning city until it has loaded)
	const city = tripPic('natt');
	const far = city ?? farPic();
	const line = city ? NIGHT_LINE : FAR_LINE;
	if (far) {
		const k = (hor + 4 * u) / (line * far.naturalHeight);
		const w = far.naturalWidth * k, h = far.naturalHeight * k;
		const top = hor + oy + 4 * u - line * h;
		if (city) {
			// (the Småland evening has the HENJA sign on it: repeated side by side, never mirrored; Henja starts in
			// the middle of the screen)
			const off = ((((drift * 0.5 + pw / 2 - w / 2) % w) + w) % w) - w + ox;
			for (let x = off; x < pw; x += w) c.drawImage(far, x, top, w + 1, h);
		} else {
			const off = ((((drift * 0.5) % (2 * w)) + 2 * w) % (2 * w)) - 2 * w + ox;
			for (let x = off; x < pw; x += 2 * w) {
				c.drawImage(far, x, top, w + 1, h);
				c.save();
				c.translate(x + 2 * w, top);
				c.scale(-1, 1);
				c.drawImage(far, 0, 0, w + 1, h);
				c.restore();
			}
		}
	}

	// the far end of the road melts into the haze (the rows below stop before the horizon)
	c.fillStyle = ROAD.haze;
	c.fillRect(0, hor + oy, pw, P / zFarNow + 2 * u);
	// the road, row by row from the bottom up
	const step = Math.max(1, Math.round(u));
	const tex = tripPic('asfalt');
	for (let y = ph; y > hor + oy + 1; y -= step) {
		const z = P / (y - hor - oy);
		if (z > zFarNow) break;
		const fog = Math.min(1, z / zFarNow) ** 1.25;
		const d = run.dist + z;
		const band = Math.floor(d / 5) % 2;
		const scale = LW * (P / z);
		const cx = sx(0, z);
		const half = HALF * scale;
		const kerb = scale * 0.2;
		c.fillStyle = fogged(ROAD.verge[band], fog);
		c.fillRect(0, y - step, pw, step);
		// (2026-12-04 wider: a paved hard shoulder on both sides, a concrete barrier along it, the other carriageway
		// beyond the barrier on the left)
		const wide = SHOULDER * scale;
		// (a left exit: the barrier and the other carriageway swing away to make room for its ramp)
		const away = run.trip && run.exitSide < 0 ? splitAt(d, run.exitAt) : 0;
		c.fillStyle = fogged(ROAD.other[band], fog);
		c.fillRect(sx(-OTHER_R - away, z), y - step, (OTHER_R - OTHER_L) * scale, step);
		c.fillStyle = fogged(ROAD.kerb[band], fog);
		if (away > 0) c.fillRect(sx(-SHOULDER - away, z) - kerb * 1.6, y - step, kerb * 1.6, step);
		else c.fillRect(cx - wide - kerb * 1.6, y - step, kerb * 1.6, step);
		c.fillRect(cx + wide, y - step, kerb, step);
		c.fillStyle = fogged(ROAD.asphalt[band], fog);
		c.fillRect(cx - wide, y - step, wide * 2, step);
		// the painted asphalt (GPT, trip/asfalt.webp) laid on in perspective, row by row, two tiles across
		if (tex) {
			const tv = Math.floor((((d * TEX_PER_UNIT) % tex.naturalHeight) + tex.naturalHeight) % tex.naturalHeight);
			c.globalAlpha = 1 - fog * 0.85;
			c.drawImage(tex, 0, tv, tex.naturalWidth, 1, cx - wide, y - step, wide, step);
			c.drawImage(tex, 0, tv, tex.naturalWidth, 1, cx, y - step, wide, step);
			c.globalAlpha = 1;
		}
		// patched, cracked asphalt here and there, and a lighter worn track in each lane
		const patch = Math.floor(d / 2.2);
		if (hash(patch) < 0.12) {
			c.fillStyle = `rgba(14,15,12,${0.16 * (1 - fog)})`;
			const px = (hash(patch + 9) - 0.5) * 4.4;
			c.fillRect(sx(px - 0.35, z), y - step, scale * (0.2 + hash(patch + 3) * 0.3), step);
		}
		// rubble and dry tufts on the verge, a few per stretch of road
		const rub = Math.floor(d * 0.9);
		if (hash(rub + 0.5) < 0.3) {
			const side = hash(rub + 7) < 0.5 ? -1 : 1;
			const lat = side * (HALF + 0.45 + hash(rub + 11) * 2.4);
			c.fillStyle = fogged(hash(rub + 5) < 0.5 ? "#2a2a22" : "#5a5644", fog);
			c.fillRect(sx(lat, z), y - step * 2, Math.max(1, scale * 0.12 * (0.4 + hash(rub + 2))), step * 2);
		}
		// solid lines along the edges, dashes between the five lanes
		c.fillStyle = fogged(ROAD.dash, fog);
		const dw = Math.max(1, scale * 0.06);
		c.fillRect(sx(-2.5, z) - dw / 2, y - step, dw, step);
		c.fillRect(sx(2.5, z) - dw / 2, y - step, dw, step);
		if (Math.floor(d / 3.5) % 2) for (const lx of [-1.5, -0.5, 0.5, 1.5]) c.fillRect(sx(lx, z) - dw / 2, y - step, dw, step);
		if (!run.trip) continue;
		// a trip: the exit lane beside the road, then its ramp swinging away (asphalt, a kerb, its own lines)
		// (drawn for the right side; a left exit (exitSide -1) mirrors every lateral: a strip from a to b)
		const rw = rampWidth(d, run.exitAt);
		if (rw > 0) {
			const s = run.exitSide;
			const strip = (a: number, b: number) => {
				const p = sx(s * a, z), q = sx(s * b, z);
				c.fillRect(Math.min(p, q), y - step, Math.max(1, Math.abs(q - p)), step);
			};
			const past = d > run.exitAt;
			const rc = rampX(d, run.exitAt);
			const l = past ? Math.max(HALF, rc - 0.55) : HALF;
			const r = past ? rc + 0.6 : 2.5 + rw * 1.15;
			const kl = kerb / scale, dl = dw / scale;
			c.fillStyle = fogged(ROAD.asphalt[band], fog);
			strip(l - 0.02, r);
			c.fillStyle = fogged(ROAD.kerb[band], fog);
			strip(r, r + kl);
			if (past && rc - 0.55 > HALF) strip(l - kl, l);
			c.fillStyle = fogged(ROAD.dash, fog);
			strip(r - dl * 1.5, r - dl * 0.5);
			// short thick dashes where the lane leaves the road; a solid line along the ramp's inner side after that
			if (past) strip(rc - 0.5, rc - 0.5 + dl);
			else if (Math.floor(d / 1.6) % 2) strip(2.5 - dl, 2.5 + dl);
		}
		// the navigator's line: thin and white with a soft halo, a slow pulse running along it towards the exit
		// (a free drive has no navigator: no line)
		if (run.trip.free || run.trip.mate?.rescue) continue;
		const gx = sx(run.exitSide * guideX(d, run.exitAt), z);
		const fresh = Math.min(1, run.navK === 'miss' ? run.navT / 0.9 : 1);
		const pulse = 0.78 + 0.22 * Math.sin(d / 7 - run.t * 7);
		const a = (1 - fog) ** 1.4 * fresh * pulse;
		const gw = Math.max(1.4, scale * 0.05);
		c.fillStyle = `rgba(214,236,255,${0.07 * a})`;
		c.fillRect(gx - gw * 2.4, y - step, gw * 4.8, step);
		c.fillStyle = `rgba(244,250,255,${0.7 * a})`;
		c.fillRect(gx - gw / 2, y - step, gw, step);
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
	if (!run.trip && fz > Z_NEAR && fz < zFarNow) {
		const y = sy(fz);
		const l = sx(-HALF, fz), r = sx(HALF, fz);
		const n = 18, w = (r - l) / n, h = Math.max(2, (P / fz) * 0.05 * LW * 3);
		const fog = Math.min(1, fz / zFarNow) ** 1.25;
		for (let i = 0; i < n; i++)
			for (let j = 0; j < 2; j++) {
				c.fillStyle = fogged((i + j) % 2 ? '#1c1d19' : '#d8d0b8', fog);
				c.fillRect(l + i * w, y - h * (j + 1), w + 1, h);
			}
	}

	// your headlights: two warm beams on the asphalt ahead (they swing with the tail in a slide)
	if (!run.crashed) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const aim = run.yaw * 3;
		for (const side of [-1, 1]) {
			const x0 = run.x + side * 0.3;
			const n0 = CAR_Z + 1.2, n1 = CAR_Z + 34;
			const a0 = sx(x0 - 0.18, n0), b0 = sx(x0 + 0.18, n0), y0 = sy(n0);
			const a1 = sx(x0 + aim - 1.1, n1), b1 = sx(x0 + aim + 1.1, n1), y1 = sy(n1);
			const g = c.createLinearGradient(0, y0, 0, y1);
			g.addColorStop(0, 'rgba(255,236,200,0.11)');
			g.addColorStop(0.45, 'rgba(255,230,190,0.04)');
			g.addColorStop(1, 'rgba(255,230,190,0)');
			c.fillStyle = g;
			c.beginPath();
			c.moveTo(a0, y0);
			c.lineTo(b0, y0);
			c.lineTo(b1, y1);
			c.lineTo(a1, y1);
			c.closePath();
			c.fill();
		}
		c.restore();
	}

	// things in the lanes, far to near
	type Thing = { z: number; draw: () => void };
	const things: Thing[] = [];
	for (const k of run.traffic) {
		const z = k.z - run.dist;
		if (z > 2.4 && z < zFarNow) {
			// (a patrol car cruising in the traffic: no lights until it comes after you)
			if (k.cop) things.push({ z, draw: () => copCar(c, { vx: 0, gone: true, braking: k.v !== undefined && k.v < TRAFFIC_V - 6 }, sx(k.x, z), sy(z), LW * CW * (P / z), z, run.t) });
			else things.push({ z, draw: () => trafficCar(c, k, sx(k.x, z), sy(z), LW * CW * (P / z), z) });
		}
	}
	for (const r of run.rivals) {
		const z = r.z - run.dist;
		if (z > 2.4 && z < zFarNow) things.push({ z, draw: () => rivalCar(c, r, sx(r.x, z), sy(z), LW * CW * (P / z), z, run.t) });
	}
	if (run.trip) {
		// the exit's signs: one in good time, one where the lane opens, one in the fork (lamps there stand further out)
		const name = (run.trip.free ? run.exitName : run.trip.name).toUpperCase();
		for (const [back, lat, what] of [
			[330, HALF + 1.5, '300 M'],
			[92, HALF + 2.3, 'EXIT'],
			[-14, HALF + 0.95, '']
		] as const) {
			const z = run.exitAt - back - run.dist;
			if (z > Z_NEAR * 0.8 && z < zFarNow) things.push({ z, draw: () => exitSign(c, sx(run.exitSide * lat, z), sy(z), LW * (P / z), name, what, z, run.exitSide < 0) });
		}
	}
	// the mate's car on the hard shoulder (Soppatorsk): hazards blinking, or a smoking wreck once someone hit it
	const mate = run.mate;
	if (mate) {
		const z = mate.z - run.dist;
		if (z > 2.4 && z < zFarNow) things.push({ z, draw: () => mateCar(c, mate, sx(mate.x, z), sy(z), LW * CW * (P / z), z, run.t) });
	}
	for (const k of run.cops) {
		const z = k.z - run.dist;
		if (z > 2.4 && z < zFarNow) things.push({ z, draw: () => copCar(c, k, sx(k.x, z), sy(z), LW * CW * (P / z), z, run.t) });
	}
	// roadblocks: patrol cars parked across the road (the painted side view), every light going
	for (const b of run.blocks) {
		const z = b.z - run.dist;
		if (z > 1.2 && z < zFarNow) b.cars.forEach((cx, i) => things.push({ z: z + i * 0.001, draw: () => blockCar(c, b, i, sx(cx, z), sy(z), LW * (P / z), z, run.t) }));
	}
	const cop = run.cop;
	const lampStep = 26;
	for (let z0 = Math.ceil(run.dist / lampStep) * lampStep; z0 < run.dist + zFarNow; z0 += lampStep) {
		const z = z0 - run.dist;
		if (z < Z_NEAR * 0.8) continue;
		// every third lamp is shot out (war film), the rest burn warm
		const out = Math.floor(z0 / lampStep) % 5 === 1;
		for (const side of [-1, 1]) {
			// (a trip: no lamp stands in the exit lane or on the ramp)
			if (run.trip && side === run.exitSide && (rampWidth(z0, run.exitAt) > 0 || (side < 0 && splitAt(z0, run.exitAt) > 0))) continue;
			things.push({ z, draw: () => lamp(c, sx(side * (SHOULDER + 0.35), z), sy(z), LW * (P / z), side, out, z) });
		}
	}
	// food billboards by the road now and then (GPT, trip/reklam-<n>.webp: our own made-up places)
	for (let z0 = Math.ceil(run.dist / BOARD_STEP) * BOARD_STEP; z0 < run.dist + zFarNow; z0 += BOARD_STEP) {
		const n = Math.floor(z0 / BOARD_STEP);
		if (hash(n * 3.1) < 0.25) continue;
		const z = z0 - run.dist;
		if (z < Z_NEAR * 0.8) continue;
		const side = hash(n + 0.7) < 0.5 ? -1 : 1;
		// (never over the exit's ramp)
		if (run.trip && side === run.exitSide && Math.abs(z0 - run.exitAt) < 260) continue;
		const which = Math.floor(hash(n * 7.3) * BOARDS);
		const lat = side * (side < 0 ? OTHER_R + 1.6 : SHOULDER + 3.2);
		things.push({ z, draw: () => billboard(c, sx(lat, z), sy(z), LW * (P / z), which, z, run.t) });
	}
	// the oncoming traffic on the other carriageway: only its headlights, sweeping past beyond the barrier
	const ONC = 23, oncV = 46;
	for (let k = Math.ceil((run.dist + run.t * oncV + 2) / ONC); k * ONC < run.dist + run.t * oncV + zFarNow; k++) {
		if (hash(k * 1.7) < 0.35) continue;
		const z = k * ONC - run.t * oncV - run.dist;
		const lat = -(OTHER_L + 1.1 + hash(k * 5.1) * 3) - (run.trip && run.exitSide < 0 ? splitAt(run.dist + z, run.exitAt) : 0);
		things.push({ z, draw: () => oncoming(c, sx(lat, z), sy(z), LW * (P / z), z) });
	}
	// the car from behind (in the same list: cars just beside you are drawn in front of it)
	const carW = LW * CW * (P / CAR_Z) * 0.82;
	things.push({
		z: CAR_Z,
		draw: () => {
			// the handbrake swings the tail out: the car turns a little about its rear wheels
			const px = sx(run.x, CAR_Z), py = sy(CAR_Z);
			c.save();
			// (a trip: just back on the road after a crash the car blinks while nothing can touch it)
			if (run.safeT > 0 && Math.floor(run.t * 9) % 2) c.globalAlpha = 0.35;
			c.translate(px, py);
			// (a car with pictures painted round it turns for real in drawRideBack: only a slight lean here)
			c.rotate(run.yaw * (ride && canSpin(ride.model, ride.tune) ? 0.1 : 0.45));
			c.translate(-px, -py);
			if (ride) drawRideBack(c, ride, px, py, carW, run);
			else carBack(c, px, py, carW, run, shake);
			// a trip: the brake lights while you brake, white reversing lights while you back up (light only)
			if (!run.crashed && (run.brake || run.v < -0.5)) {
				const rev = run.v < -0.5;
				c.globalCompositeOperation = 'lighter';
				for (const s of [-1, 1]) {
					const lx = px + s * carW * 0.36, ly = py - carW * 0.3, r = carW * (rev ? 0.22 : 0.3);
					const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
					g.addColorStop(0, rev ? 'rgba(255,250,240,0.85)' : 'rgba(255,50,35,0.9)');
					g.addColorStop(1, rev ? 'rgba(230,240,255,0)' : 'rgba(255,30,20,0)');
					c.fillStyle = g;
					c.fillRect(lx - r, ly - r, r * 2, r * 2);
				}
				c.globalCompositeOperation = 'source-over';
			}
			// parked on the hard shoulder: the hazard lights blink amber (light only)
			if (run.parked && run.t % 0.9 < 0.45) {
				c.globalCompositeOperation = 'lighter';
				for (const s of [-1, 1]) {
					const lx = px + s * carW * 0.4, ly = py - carW * 0.32, r = carW * 0.26;
					const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
					g.addColorStop(0, 'rgba(255,170,40,0.95)');
					g.addColorStop(1, 'rgba(255,130,20,0)');
					c.fillStyle = g;
					c.fillRect(lx - r, ly - r, r * 2, r * 2);
				}
				c.globalCompositeOperation = 'source-over';
			}
			c.restore();
			skidSmoke(c, run, px, py, carW, shake);
		}
	});
	things.sort((a, b) => b.z - a.z);
	for (const th of things) th.draw();

	// the police close by or behind you: their blue light sweeps in from that side of the screen
	if (cop && !cop.gone) {
		const z = cop.z - run.dist;
		const near = Math.max(0, Math.min(1, (60 - Math.abs(z - CAR_Z)) / 60));
		const side = cop.x < run.x ? 0 : pw;
		const beat = Math.floor(run.t * 5) % 2 ? 1 : 0.35;
		c.save();
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(side, ph * 0.86, 0, side, ph * 0.86, pw * 0.5);
		g.addColorStop(0, `rgba(40,110,255,${0.34 * near * beat})`);
		g.addColorStop(1, 'rgba(40,110,255,0)');
		c.fillStyle = g;
		c.fillRect(0, hor, pw, ph - hor);
		c.restore();
	}
	// speed lines at the edges when it's fast (dusty, not white)
	const top = run.trip ? TRIP_VMAX : VMAX;
	const fast = Math.max(0, (run.v - 50) / (VMAX - 50)) * (run.exiting ? 0 : 1);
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
	// (2026-12-04 a cold wet Småland evening: drizzle and sleet instead of the fires' embers, and a cold grey wash)
	drizzle(c, pw, ph, hor, t, Math.max(0, run.v), u, shake);
	c.fillStyle = 'rgba(40,52,62,0.12)';
	c.fillRect(0, 0, pw, ph);

	// the film look over the picture, then the HUD in the letterbox bars on top
	gradeScreen(c, pw, ph, shake);
	const bar = Math.round(ph * 0.07);
	letterbox(c, pw, ph, bar);
	// top bar: the progress meter with a little chequered flag at its end
	const bw = Math.min(pw * 0.42, 260 * u), bx = (pw - bw) / 2;
	const prog = run.trip ? (run.exiting ? 1 : Math.max(0, Math.min(1, 1 - (run.exitAt - run.at) / (run.missed ? 430 : TRIP_EXIT)))) : Math.min(1, run.dist / RUN_LENGTH);
	if (run.trip) {
		tripHud(c, run, pw, ph, u, bar, bx, bw, prog, top);
		c.textAlign = 'start';
		c.textBaseline = 'alphabetic';
		return;
	}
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
	wfText(c, run.nears ? `NEAR MISSES ${run.nears}` : run.t < 6 ? 'WEAVE, DON\'T CRASH · HOLD JUMP = HANDBRAKE' : "ABSCAR'S MADNESS RUN", pw / 2, by, 6.5 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.6 * u });
	// rivals coming up from behind: a marker over the bottom bar where they are
	for (const r of run.rivals) {
		const back = run.dist + CAR_FRONT - PLAYER_LEN - (r.z + RIVAL_LEN);
		if (back <= 0 || back > 40 || run.crashed) continue;
		const [cr, cg, cb] = RIVAL_GLOW[r.tone % 3];
		const mx = Math.max(30 * u, Math.min(pw - 30 * u, sx(r.x, CAR_Z)));
		const my = ph - bar - 7 * u;
		c.save();
		c.globalAlpha = 1 - back / 40;
		c.fillStyle = `rgb(${cr},${cg},${cb})`;
		c.beginPath();
		c.moveTo(mx, my - 5 * u);
		c.lineTo(mx - 4 * u, my);
		c.lineTo(mx + 4 * u, my);
		c.closePath();
		c.fill();
		wfText(c, r.name.toUpperCase(), mx, my - 10 * u, 5.5 * u, `rgb(${cr},${cg},${cb})`, { weight: 700, spacing: 0.5 * u });
		c.restore();
	}
	if (run.cashTaken) wfText(c, `+$${run.cashTaken}`, pw - 12 * u, by, 9 * u, 'fire', { align: 'right', glow: true, shadow: false });
	// the call-outs
	const big = (text: string, fill: string, size: number, y = ph * 0.3) => wfText(c, text, pw / 2, y, size * u, fill, { weight: 800, glow: fill === 'fire', spacing: size * 0.04 * u });
	if (run.t < 1.1 && !run.crashed) big(run.t < 0.55 ? 'READY…' : 'GO!', 'fire', 34);
	// a near miss: the call-out pops in and floats up; the combo grows it
	if (!run.crashed && !run.finished && run.nearT < 0.8) {
		const k = run.nearT / 0.8;
		const pop = 1 + Math.max(0, 0.25 - run.nearT) * 1.6;
		c.save();
		c.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
		const y = ph * 0.26 - k * 10 * u;
		const what = run.lastRival ? 'RIVAL PASS' : 'NEAR MISS';
		big(run.combo > 1 ? `${what} ×${run.combo}` : what, 'fire', Math.min(30, 19 + run.combo * 1.5) * pop, y);
		big([`+${run.lastNear}`, run.lastRival.toUpperCase(), run.lastClose ? 'CLOSE CALL ×2' : ''].filter(Boolean).join(' · '), WF.hudText, 10, y + 18 * u);
		c.restore();
	}
	// a drift paid when you let go of the handbrake
	if (!run.crashed && run.driftShow < 0.9) {
		c.save();
		c.globalAlpha = run.driftShow < 0.6 ? 1 : 1 - (run.driftShow - 0.6) / 0.3;
		big(`DRIFT +${run.lastDrift}`, 'fire', 16, ph * 0.42 - run.driftShow * 8 * u);
		c.restore();
	}
	if (!run.crashed && run.bumpT < 0.6) big('BUMP!', WF.hudText, 14, ph * 0.42);
	// the combo's time running out: a thin bar under the top bar
	if (run.combo > 1 && run.nearT < COMBO_T && !run.crashed && !run.finished) slantBar(c, pw / 2 - 30 * u, bar + 5 * u, 60 * u, 3 * u, 1 - run.nearT / COMBO_T);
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

/** a trip's HUD: the way to the exit along the top, speed and metres left along the bottom, the navigator's words */
function tripHud(c: Ctx, run: CarRun, pw: number, ph: number, u: number, bar: number, bx: number, bw: number, prog: number, top: number) {
	const name = run.trip!.name.toUpperCase();
	const by = ph - bar / 2;
	speedo(c, run, u, bar, by);
	wantedStars(c, run, u, bar);
	if (run.trip!.free) {
		freeHud(c, run, pw, ph, u, bar, by);
		copHud(c, run, pw, ph, u, bar);
		return;
	}
	if (run.trip!.mate?.rescue) {
		rescueHud(c, run, pw, ph, u, bar, bx, bw, by);
		return;
	}
	slantBar(c, bx, bar * 0.3, bw, bar * 0.4, prog, '#8fa4b0', '#eef6fb', false);
	wfText(c, 'GPS', bx - 8 * u, bar * 0.52, 7 * u, WF.hudText, { align: 'right', weight: 600, shadow: false, spacing: 1 * u });
	wfText(c, name, bx + bw + 8 * u, bar * 0.52, 7 * u, WF.hudText, { align: 'left', weight: 700, shadow: false, spacing: 0.8 * u });
	void top;
	const m = run.exitIn;
	const left = run.exiting ? 'ARRIVING' : m >= 1000 ? `EXIT IN ${(m / 1000).toFixed(1)} KM` : `EXIT IN ${Math.max(10, Math.round(m / 10) * 10)} M`;
	wfText(c, run.exiting ? '' : run.parked ? 'PARKED ON THE SHOULDER · UP = DRIVE OFF' : run.t < 7 && !run.missed ? (run.exitSide < 0 ? 'FOLLOW THE WHITE LINE · THE EXIT IS ON THE LEFT' : 'FOLLOW THE WHITE LINE · THE EXIT IS ON THE RIGHT') : run.exitAt - run.at < 420 ? (run.exitSide < 0 ? 'KEEP LEFT FOR THE EXIT' : 'KEEP RIGHT FOR THE EXIT') : 'FOLLOW THE WHITE LINE', pw / 2, by, 6.5 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.6 * u });
	wfText(c, left, pw - 12 * u, by, 7.5 * u, WF.hudText, { align: 'right', weight: 700, shadow: false, spacing: 0.6 * u });
	// what the navigator just said: a calm white line of text that fades by itself (never the race's fire)
	const say = (text: string, sub: string, hold: number, size = 20) => {
		if (run.navT > hold || run.crashed) return;
		const k = run.navT / hold;
		c.save();
		c.globalAlpha = k < 0.08 ? k / 0.08 : k > 0.8 ? (1 - k) / 0.2 : 1;
		const ny = Math.max(bar + 30 * u, horNow * 0.5);
		wfText(c, text, pw / 2, ny, size * 0.8 * u, '#f2f7fa', { weight: 800, spacing: size * 0.04 * u });
		if (sub) wfText(c, sub, pw / 2, ny + size * 0.78 * u, 9 * u, WF.hudText, { weight: 600, spacing: 0.8 * u });
		c.restore();
	};
	if (run.navK === 'start') say(name, 'ROUTE SET · FOLLOW THE WHITE LINE', 2.6, 24);
	else if (run.navK === 'soon') say(run.exitSide < 0 ? 'EXIT ON THE LEFT' : 'EXIT ON THE RIGHT', 'IN 300 METRES', 2.6);
	else if (run.navK === 'now') say('TAKE THE EXIT NOW', run.exitSide < 0 ? 'ALL THE WAY TO THE LEFT' : 'ALL THE WAY TO THE RIGHT', 2.4, 24);
	else if (run.navK === 'miss') say('MISSED THE EXIT', 'RECALCULATING · THE NEXT ONE IS COMING UP', 3);
	else if (run.navK === 'exit') say(name, 'YOU HAVE ARRIVED', 2.2, 26);
	copHud(c, run, pw, ph, u, bar);
}

/** the drive to the mate (Soppatorsk): his clock running out, how far to his car, and how it ended */
function rescueHud(c: Ctx, run: CarRun, pw: number, ph: number, u: number, bar: number, bx: number, bw: number, by: number) {
	const m = run.mate;
	const left = Math.max(0, RESCUE_T - run.t);
	const urgent = left < 8 && !run.rescued && !run.late;
	slantBar(c, bx, bar * 0.3, bw, bar * 0.4, left / RESCUE_T, urgent ? '#c0584a' : '#8fa4b0', urgent ? '#ffd2c4' : '#eef6fb', false);
	wfText(c, 'POLAREN', bx - 8 * u, bar * 0.52, 7 * u, WF.hudText, { align: 'right', weight: 700, shadow: false, spacing: 0.8 * u });
	const clock = `0:${String(Math.ceil(left)).padStart(2, '0')}`;
	wfText(c, clock, bx + bw + 8 * u, bar * 0.52, 7.5 * u, urgent && run.t % 0.6 < 0.3 ? '#ffb4a0' : WF.hudText, { align: 'left', weight: 800, shadow: false, spacing: 0.8 * u });
	const gap = m ? m.z - run.dist - CAR_FRONT : 0;
	const metres = Math.max(0, Math.round((gap * UNIT_M) / 10) * 10);
	const near = gap < 120;
	wfText(c, run.rescued || run.late ? '' : near ? (gap <= RESCUE_ZONE && run.x > 2 ? 'STOP HERE · BRAKE' : run.parked ? 'CLOSER · STOP RIGHT BEHIND HIS CAR' : 'ONTO THE HARD SHOULDER · STOP BEHIND HIM') : 'HE IS ON THE HARD SHOULDER · FLOOR IT', pw / 2, by, 6.5 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.6 * u });
	wfText(c, run.rescued || run.late ? '' : metres >= 1000 ? `${(metres / 1000).toFixed(1)} KM` : `${metres} M`, pw - 12 * u, by, 7.5 * u, WF.hudText, { align: 'right', weight: 700, shadow: false, spacing: 0.6 * u });
	const big = (text: string, sub: string, col: string) => {
		wfText(c, text, pw / 2, horNow * 0.5, 20 * u, col, { weight: 800, spacing: 1 * u });
		wfText(c, sub, pw / 2, horNow * 0.5 + 18 * u, 9 * u, WF.hudText, { weight: 600, spacing: 0.8 * u });
	};
	if (run.rescued) big('DIESEL DELIVERED!', 'SÄG TILL DOM, BROLLAN', '#f6e7b8');
	else if (run.late) big('TOO LATE', 'SOMEONE PLOUGHED INTO HIS CAR', '#ffb4a0');
	else if (run.t < 2.6) big('SOPPATORSK!', 'GET THE DIESEL TO POLAREN BEFORE SOMETHING HAPPENS', '#f2f7fa');
	copHud(c, run, pw, ph, u, bar);
}

/** the mate's car on the hard shoulder: the painted estate from behind, its hazard lights blinking amber (light only);
 * a wreck stands askew, darker, with fire for a few seconds and then smoke */
function mateCar(c: Ctx, m: Mate, x: number, y: number, lane: number, z: number, t: number) {
	const n = 1;
	const pic = tripPic(`trafik-${n}`);
	const w = lane * (pic ? PIC_W[n] : 0.8);
	const h = pic ? (w * pic.naturalHeight) / pic.naturalWidth : w * 0.52;
	const fog = fogAt(z);
	c.save();
	c.translate(x, y);
	if (m.wreck) c.rotate(0.28);
	groundShadow(c, 0, 0, w * 0.6, 0.5);
	c.globalAlpha = 1 - fog * 0.9;
	if (pic) {
		const bh = Math.round((TRAFFIC_BAKE * pic.naturalHeight) / pic.naturalWidth);
		const night = baked(m.wreck ? `mate:wreck` : `mate:${n}`, TRAFFIC_BAKE, bh, 1, (d) => {
			d.drawImage(pic, 0, 0, TRAFFIC_BAKE, bh);
			d.globalCompositeOperation = 'source-atop';
			d.fillStyle = m.wreck ? 'rgba(14,10,8,0.62)' : 'rgba(8,14,28,0.3)';
			d.fillRect(0, 0, TRAFFIC_BAKE, bh);
		});
		c.drawImage(night ?? pic, -w / 2, -h, w, h);
	} else nightCar(c, w, m.wreck ? 3 : 1, 1);
	c.globalAlpha = 1;
	const tail = pic ? tailOf(n, pic) : { x: 0.36, y: 0.45 };
	const ly = -h * tail.y;
	if (!m.wreck) {
		if (t % 0.9 < 0.45) {
			c.globalCompositeOperation = 'lighter';
			for (const s of [-1, 1]) {
				const r = w * 0.3;
				const g = c.createRadialGradient(s * w * 0.46, ly, 0, s * w * 0.46, ly, r);
				g.addColorStop(0, `rgba(255,180,50,${0.95 * (1 - fog * 0.4)})`);
				g.addColorStop(0.3, 'rgba(255,150,30,0.45)');
				g.addColorStop(1, 'rgba(255,130,20,0)');
				c.fillStyle = g;
				c.fillRect(s * w * 0.46 - r, ly - r, r * 2, r * 2);
			}
			// amber on the wet asphalt under it
			const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.1);
			g.addColorStop(0, `rgba(255,150,40,${0.18 * (1 - fog * 0.6)})`);
			g.addColorStop(1, 'rgba(255,150,40,0)');
			c.fillStyle = g;
			c.beginPath();
			c.ellipse(0, -w * 0.02, w * 1.1, w * 0.26, 0, 0, Math.PI * 2);
			c.fill();
			c.globalCompositeOperation = 'source-over';
		}
	} else {
		const hot = Math.max(0, 1 - m.hitT / 9);
		if (hot > 0) {
			fireGlow(c, 0, -h * 0.6, w * 0.55, 0.5 * hot);
			flame(c, -w * 0.1, -h * 0.5, w * 0.36 * (0.5 + hot * 0.5), h * 0.55, t, 2);
		}
		for (let i = 0; i < 3; i++) smokeBall(c, Math.sin(i * 2.1 + t * 0.8) * w * 0.12, -h * (1 + i * 0.45) - ((t * 0.3 + i * 0.3) % 1) * h * 0.3, w * (0.3 + i * 0.1), (0.42 - i * 0.1) * (1 - fog), [110, 112, 118]);
	}
	c.restore();
}

/** a free drive (no navigator): how far you have driven, and the next exit's spot when it is close */
function freeHud(c: Ctx, run: CarRun, pw: number, ph: number, u: number, bar: number, by: number) {
	wfText(c, 'JUST DRIVING', pw / 2, bar * 0.52, 7 * u, WF.hudText, { weight: 700, shadow: false, spacing: 1.2 * u });
	const left = run.exitAt - run.at;
	const spot = run.exitName.toUpperCase();
	const mid = run.exiting ? `TURNING OFF · ${spot}` : run.parked ? 'PARKED ON THE SHOULDER · UP = DRIVE OFF' : left < 420 && left > 0 ? (run.exitSide < 0 ? `EXIT ON THE LEFT: ${spot} · KEEP LEFT TO TAKE IT` : `EXIT ON THE RIGHT: ${spot} · KEEP RIGHT TO TAKE IT`) : run.t < 8 ? 'UP = GAS · DOWN = BRAKE / BACK UP · SPACE = HANDBRAKE' : 'EXITS TO HIDDEN SPOTS NOW AND THEN';
	wfText(c, mid, pw / 2, by, 6.5 * u, WF.hudText, { weight: 600, shadow: false, spacing: 0.6 * u });
	wfText(c, `${((Math.max(0, run.dist) * UNIT_M) / 1000).toFixed(1)} KM`, pw - 12 * u, by, 7.5 * u, WF.hudText, { align: 'right', weight: 700, shadow: false, spacing: 0.6 * u });
	void ph;
}

/** the speedometer in the bottom bar: the speed big (R backing up), KM/H, its meter with a mark at the speed limit;
 * over the limit it goes amber, and red with a patrol car close by (pass it like that and it comes after you) */
/** the painted speedometer's tick angles (degrees from straight up, clockwise) for 0, 20, … 400 km/h, measured off the
 *  GPT dial (2026-12-10, ritningar/till-designer/56-hastighetsmatare, .claude/testing/speedo/cut.mjs); not even steps */
const DIAL_DEG = [-138.8, -126.5, -113.9, -101.9, -90.1, -78.9, -62.9, -46.6, -30.6, -15.3, 0.3, 15.5, 30.9, 46.8, 62.9, 78.9, 90.1, 101.8, 113.9, 126, 138.6];
/** where the needle picture's cap centre is (fraction of the picture) */
const NEEDLE_PIVOT = [0.503, 0.504];
const dialDeg = (kmh: number) => {
	const f = Math.max(0, Math.min(DIAL_DEG.length - 1.001, kmh / 20));
	const i = Math.floor(f);
	return DIAL_DEG[i] + (DIAL_DEG[i + 1] - DIAL_DEG[i]) * (f - i);
};
/** the needle's shown speed: it swings after the real one with a little weight (frame clock = run.t) */
let needleKmh = 0;
let needleT = -1;

function speedo(c: Ctx, run: CarRun, u: number, bar: number, by: number) {
	const kmh = Math.round(Math.max(0, run.v) * 3);
	const over = run.v > SPEED_LIMIT;
	const at = run.dist + CAR_FRONT;
	const patrol = run.traffic.some((k) => k.cop && k.z - at < 170 && k.z - at > -12);
	const warn = over && patrol && !run.chasing;
	const dial = tripPic('speedo-dial');
	const needle = tripPic('speedo-needle');
	if (dial && needle) {
		// (2026-12-10, the user: "en målad hastighetsmätare som ser ut som en v70 2008") a round gauge in the bottom left
		// corner, standing up out of the bottom bar
		const d = 74 * u;
		const cx = 6 * u + d / 2, cy = by - d * 0.32 - 4 * u;
		const dt = needleT < 0 ? 1 : Math.max(0, Math.min(0.1, run.t - needleT));
		needleT = run.t;
		needleKmh += (Math.max(0, run.v) * 3 - needleKmh) * Math.min(1, dt * 9);
		c.save();
		// a soft dark disc under it so it sits on the road, and the red warning glow near a patrol when over the limit
		c.shadowColor = warn ? (Math.floor(run.t * 6) % 2 ? 'rgba(255,60,40,0.95)' : 'rgba(255,60,40,0.35)') : 'rgba(0,0,0,0.7)';
		c.shadowBlur = (warn ? 16 : 10) * u;
		c.fillStyle = '#05070a';
		c.beginPath();
		c.arc(cx, cy, d * 0.47, 0, Math.PI * 2);
		c.fill();
		c.restore();
		c.drawImage(dial, cx - d / 2, cy - d / 2, d, d);
		// the limit's mark on the rim (300 km/h): white, red near a patrol
		const lim = (dialDeg(SPEED_LIMIT * 3) * Math.PI) / 180;
		c.save();
		c.strokeStyle = patrol && !run.chasing ? '#ff6a55' : '#eef6fb';
		c.lineWidth = 1.6 * u;
		c.lineCap = 'round';
		c.shadowColor = c.strokeStyle;
		c.shadowBlur = 4 * u;
		c.beginPath();
		c.moveTo(cx + Math.sin(lim) * d * 0.47, cy - Math.cos(lim) * d * 0.47);
		c.lineTo(cx + Math.sin(lim) * d * 0.39, cy - Math.cos(lim) * d * 0.39);
		c.stroke();
		c.restore();
		// the digits in the dial's lower middle, over "km/h"
		const fill = warn ? (Math.floor(run.t * 6) % 2 ? '#ff5a46' : '#ffb0a0') : over ? '#ffd9a0' : '#f2f7fa';
		wfText(c, run.v < -0.5 ? 'R' : `${kmh}`, cx, cy + d * 0.2, 8.5 * u, fill, { weight: 800, shadow: false, glow: over });
		// the needle, turned round its cap
		c.save();
		c.translate(cx, cy);
		c.rotate((dialDeg(needleKmh) * Math.PI) / 180);
		c.shadowColor = 'rgba(0,0,0,0.6)';
		c.shadowBlur = 3 * u;
		c.shadowOffsetX = 1 * u;
		c.shadowOffsetY = 1.5 * u;
		c.drawImage(needle, -NEEDLE_PIVOT[0] * d, -NEEDLE_PIVOT[1] * d, d, d);
		c.restore();
		return;
	}
	const fill = warn ? (Math.floor(run.t * 6) % 2 ? '#ff5a46' : '#ffb0a0') : over ? '#ffd9a0' : WF.hudText;
	wfText(c, run.v < -0.5 ? 'R' : `${kmh}`, 36 * u, by + 0.5 * u, 12 * u, fill, { align: 'right', weight: 800, shadow: false });
	wfText(c, 'KM/H', 38.5 * u, by + 1.5 * u, 5 * u, WF.hudText, { align: 'left', weight: 600, shadow: false, spacing: 0.4 * u });
	const mx = 60 * u, mw = 54 * u;
	slantBar(c, mx, by - bar * 0.2, mw, bar * 0.4, Math.max(0, run.v) / TRIP_BOOST, over ? '#c9781e' : undefined, over ? '#ffd9a0' : undefined);
	// the limit's mark on the meter
	const lx = mx + (SPEED_LIMIT / TRIP_BOOST) * mw;
	c.fillStyle = patrol && !run.chasing ? '#ff6a55' : '#eef6fb';
	c.fillRect(lx - 0.6 * u, by - bar * 0.32, 1.2 * u, bar * 0.64);
}

/** the wanted level in the top bar's left end: WANTED and five stars (only once there is any heat, or in a chase) */
function wantedStars(c: Ctx, run: CarRun, u: number, bar: number) {
	const n = run.wanted;
	if (!n && !run.heat && !run.chasing) return;
	const y = bar * 0.52;
	wfText(c, 'WANTED', 12 * u, y, 6 * u, n ? '#ffd27a' : WF.hudText, { align: 'left', weight: 700, shadow: false, spacing: 0.8 * u });
	const pulse = run.starUp && run.copMsgT < 2.4 && Math.floor(run.copMsgT * 6) % 2 === 0;
	for (let i = 0; i < MAX_STARS; i++) {
		const on = i < n;
		wfText(c, on ? '★' : '☆', 52 * u + i * 8.5 * u, y + 0.5 * u, 8.5 * u, on ? (pulse && i === n - 1 ? '#ffffff' : '#ffc23a') : 'rgba(220,226,232,0.45)', { weight: 700, shadow: false, glow: on && pulse });
	}
}

/** the police on a trip: how many are after you, how far you are from losing them, where the ones behind you are, a
 * roadblock coming up, a patrol ahead, what happened */
function copHud(c: Ctx, run: CarRun, pw: number, ph: number, u: number, bar: number) {
	const rear = run.dist + CAR_FRONT - PLAYER_LEN;
	const on = run.cops.filter((k) => !k.gone);
	if (on.length && !run.busted) {
		const w = 70 * u;
		wfText(c, on.length > 1 ? `POLICE ×${on.length}` : 'POLICE', pw / 2 - w / 2 - 6 * u, bar + 9 * u, 6.5 * u, '#9cc4ff', { align: 'right', weight: 700, spacing: 0.8 * u });
		// the meter fills while they can't see you (full = lost)
		slantBar(c, pw / 2 - w / 2, bar + 6.5 * u, w, 5 * u, run.lostT / SIGHT_T, '#1f5fe0', '#8fc0ff', false);
		wfText(c, run.lostT > 0 ? 'LOSING THEM' : 'ON YOU', pw / 2 + w / 2 + 6 * u, bar + 9 * u, 6 * u, run.lostT > 0 ? '#f2f7fa' : '#9cc4ff', { align: 'left', weight: 700, spacing: 0.8 * u });
		// the ones behind you: blue markers over the bottom bar on their side
		for (const k of on) {
			const back = rear - (k.z + RIVAL_LEN);
			if (back <= 0 || back > 80) continue;
			const mx = Math.max(34 * u, Math.min(pw - 34 * u, pw / 2 + (k.x - run.x) * pw * 0.2));
			const my = ph - bar - 7 * u;
			c.save();
			c.globalAlpha = (Math.floor(run.t * 5) % 2 ? 1 : 0.6) * (1 - back / 95);
			c.fillStyle = '#6aa8ff';
			c.beginPath();
			c.moveTo(mx, my - 5 * u);
			c.lineTo(mx - 4 * u, my);
			c.lineTo(mx + 4 * u, my);
			c.closePath();
			c.fill();
			c.restore();
		}
		// the one in front is about to brake on you: a red warning above it
		const lead = on.find((k) => k.braking && k.z > rear + PLAYER_LEN);
		if (lead && !run.crashed && Math.floor(run.t * 10) % 2) wfText(c, 'BRAKING!', pw / 2, horNow * 0.88, 9 * u, WF.redHot, { weight: 800, spacing: 1 * u });
	}
	// a roadblock coming up: how far, find the gap
	const block = run.blocks.find((b) => !b.passed && b.z > rear);
	if (block && !run.busted) {
		const m = Math.max(0, Math.round(((block.z - rear - PLAYER_LEN) * UNIT_M) / 10) * 10);
		if (Math.floor(run.t * 4) % 2 || m < 120) wfText(c, `ROADBLOCK ${m} M · AIM FOR THE GAP`, pw / 2, bar + 22 * u, 7.5 * u, '#ffb27a', { weight: 800, spacing: 0.9 * u });
	}
	// a patrol car ahead (no chase yet): keep it under the limit
	if (!on.length && !run.busted && !block) {
		const at = rear + PLAYER_LEN;
		const patrol = run.traffic.some((k) => k.cop && !k.passed && k.z - at < 170 && k.z - at > -2);
		if (patrol) wfText(c, run.wanted >= 2 ? 'PATROL AHEAD · THEY KNOW YOUR CAR' : `PATROL AHEAD · PASS IT UNDER ${SPEED_LIMIT * 3} KM/H`, pw / 2, bar + 10 * u, 6.5 * u, '#9cc4ff', { weight: 700, spacing: 0.8 * u });
	}
	const copSay = (text: string, sub: string, hold: number, fill: string) => {
		if (run.copMsgT > hold) return;
		const k = run.copMsgT / hold;
		c.save();
		c.globalAlpha = k < 0.06 ? k / 0.06 : k > 0.8 ? (1 - k) / 0.2 : 1;
		const cy = horNow * 0.7;
		wfText(c, text, pw / 2, cy, 18 * u, fill, { weight: 800, spacing: 1 * u });
		if (sub) wfText(c, sub, pw / 2, cy + 15 * u, 7 * u, WF.hudText, { weight: 600, spacing: 0.8 * u });
		c.restore();
	};
	if (!run.crashed) {
		const star = run.starUp ? 'WANTED LEVEL UP' : '';
		const k = run.copK;
		if (k === 'on') copSay('POLICE!', "DON'T TOUCH THEM · LOSE THEM IN THE TRAFFIC · OR SLIP OFF AT AN EXIT", 3.2, '#9cc4ff');
		else if (k === 'more') copSay('BACKUP!', '', 1.4, '#9cc4ff');
		else if (k === 'busted') copSay('BUSTED', `FINE $${fineFor(run.wanted)}`, 2.6, '#9cc4ff');
		else if (k === 'free') copSay('FINED', 'THE HEAT IS OFF', 1.6, '#f2f7fa');
		else if (k === 'lost') copSay('YOU LOST THEM', star, 2.4, '#f2f7fa');
		else if (k === 'slip') copSay('SLIPPED AWAY', star || 'THEY NEVER SAW YOU TURN OFF', 2.4, '#f2f7fa');
		else if (k === 'tailed') copSay('THEY SAW YOU TURN OFF', 'NO ESCAPE THIS TIME', 2.4, '#9cc4ff');
		else if (k === 'gaveup') copSay('THEY GAVE UP', star, 2.4, '#f2f7fa');
		else if (k === 'wreck') copSay('THEY CRASHED!', star || 'YOU LOST THEM', 2.6, '#f2f7fa');
		else if (k === 'down') copSay('COP DOWN!', '', 1.6, '#f2f7fa');
		else if (k === 'block') copSay('ROADBLOCK AHEAD', 'FIND THE GAP', 2, '#ffb27a');
		else if (k === 'threaded') copSay('THREADED IT!', '', 1.6, '#f2f7fa');
	}
	if (run.crashed) {
		wfText(c, 'CRASHED', pw / 2, horNow * 0.7, 18 * u, 'fire', { weight: 800, glow: true, spacing: 1 * u });
		wfText(c, 'BACK ON THE ROAD IN A SECOND', pw / 2, horNow * 0.7 + 15 * u, 7 * u, WF.hudText, { weight: 600, spacing: 0.8 * u });
	}
}

/** the exit's sign at the roadside: the painted one (tripPics 'skylt': a board on two posts, its board in the upper
 * SIGN_BOARD part) with the place written on it, lit by your headlights; until it has loaded a plain dark board */
const SIGN_BOARD = { x: 0.06, y: 0.03, w: 0.88, h: 0.32 };
const SIGN_BAKE = 420;
function exitSign(c: Ctx, x: number, y: number, lane: number, name: string, what: string, z: number, left = false) {
	const fog = fogAt(z);
	const w = lane * 1.9;
	const pic = tripPic('skylt');
	const h = pic ? (w * pic.naturalHeight) / pic.naturalWidth : w * 0.95;
	c.save();
	c.translate(x, y);
	c.globalAlpha = 1 - fog * 0.85;
	// (the painting is lit like dusk: baked once with the night laid over it, like the traffic)
	const night = pic
		? baked('tripsign', SIGN_BAKE, Math.round((SIGN_BAKE * pic.naturalHeight) / pic.naturalWidth), 1, (d) => {
			const bh = Math.round((SIGN_BAKE * pic.naturalHeight) / pic.naturalWidth);
			d.drawImage(pic, 0, 0, SIGN_BAKE, bh);
			d.globalCompositeOperation = 'source-atop';
			d.fillStyle = 'rgba(8,14,26,0.4)';
			d.fillRect(0, 0, SIGN_BAKE, bh);
		})
		: null;
	if (pic) c.drawImage(night ?? pic, -w / 2, -h, w, h);
	else {
		c.fillStyle = '#23272a';
		c.fillRect(-w * 0.36, -h, w * 0.05, h);
		c.fillRect(w * 0.31, -h, w * 0.05, h);
		c.fillStyle = '#1d3a34';
		c.beginPath();
		c.roundRect(-w * 0.46, -h, w * 0.92, h * 0.55, w * 0.03);
		c.fill();
	}
	// the words (only when it is big enough to read)
	if (w > 34) {
		const bx = -w / 2 + SIGN_BOARD.x * w, bw = SIGN_BOARD.w * w;
		const by = -h + SIGN_BOARD.y * h, bh = SIGN_BOARD.h * h;
		c.fillStyle = '#eef3f0';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		let size = bh * (what ? 0.3 : 0.36);
		c.font = `700 ${size}px ${WF_FONT}`;
		const tw = c.measureText(name).width;
		if (tw > bw * 0.86) {
			size *= (bw * 0.86) / tw;
			c.font = `700 ${size}px ${WF_FONT}`;
		}
		c.fillText(name, bx + bw / 2, by + bh * (what ? 0.36 : 0.5));
		if (what) {
			c.font = `600 ${bh * 0.2}px ${WF_FONT}`;
			c.fillText(what === 'EXIT' ? (left ? '\u2196  EXIT' : 'EXIT  \u2197') : what, bx + bw / 2, by + bh * 0.72);
		}
	}
	c.restore();
	c.textAlign = 'start';
	c.textBaseline = 'alphabetic';
}

/** the patrol car from behind: the painted one (tripPics 'polis-bak', baked once with the night over it), its blue
 * lights flashing on the bar and spilling on the road; the rival's shape until the picture has loaded */
const COP_BAKE = 360;
type CopLook = Pick<Cop, 'vx' | 'gone'> & { wreck?: boolean; braking?: boolean };
function copCar(c: Ctx, cop: CopLook, x: number, y: number, lane: number, z: number, t: number) {
	const w = lane * 0.9;
	const fog = fogAt(z);
	const pic = tripPic('polis-bak');
	const ph = pic ? Math.round((COP_BAKE * pic.naturalHeight) / pic.naturalWidth) : 0;
	const night = pic
		? baked('tripcop', COP_BAKE, ph, 1, (d) => {
				d.drawImage(pic, 0, 0, COP_BAKE, ph);
				d.globalCompositeOperation = 'source-atop';
				d.fillStyle = 'rgba(8,14,28,0.38)';
				d.fillRect(0, 0, COP_BAKE, ph);
			})
		: null;
	const h = pic ? (w * pic.naturalHeight) / pic.naturalWidth : w * 0.6;
	c.save();
	c.translate(x, y);
	// (in a wreck it stands askew and smokes, its lights still turning)
	c.rotate(cop.wreck ? 0.42 : Math.max(-0.1, Math.min(0.1, cop.vx * 0.02)));
	groundShadow(c, 0, 0, w * 0.6, 0.5);
	if (cop.wreck) smokeBall(c, w * 0.05, -w * 0.55 - Math.sin(t * 3) * w * 0.05, w * 0.42, 0.35 * (1 - fog), [120, 124, 130]);
	// blue on the road around it
	const on = !cop.gone || !!cop.wreck;
	const phase = Math.floor(t * 6) % 2;
	if (on) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.3);
		g.addColorStop(0, `rgba(40,110,255,${0.3 * (1 - fog * 0.6)})`);
		g.addColorStop(1, 'rgba(40,110,255,0)');
		c.fillStyle = g;
		c.beginPath();
		c.ellipse(0, -w * 0.02, w * 1.3, w * 0.3, 0, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	c.globalAlpha = 1 - fog * 0.8;
	if (pic) c.drawImage(night ?? pic, -w / 2, -h, w, h);
	else {
		c.scale(1, 1.15);
		parkedCar(c, w, 3);
	}
	c.globalAlpha = 1;
	// its brake lights (the one in front of you brakes on you: they come on first)
	if (cop.braking && !cop.wreck) {
		c.globalCompositeOperation = 'lighter';
		for (const s of [-1, 1]) {
			const lx = s * w * 0.36, ly = -h * 0.42, r = w * 0.3;
			const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
			g.addColorStop(0, `rgba(255,50,35,${0.95 * (1 - fog * 0.6)})`);
			g.addColorStop(1, 'rgba(255,30,20,0)');
			c.fillStyle = g;
			c.fillRect(lx - r, ly - r, r * 2, r * 2);
		}
		c.globalCompositeOperation = 'source-over';
	}
	if (on) {
		// the light bar: the two ends flash in turn
		c.globalCompositeOperation = 'lighter';
		for (const s of [-1, 1]) {
			const lit = (s < 0) === !!phase ? 1 : 0.25;
			const lx = s * w * 0.2, ly = -h * 0.93, r = w * 0.34;
			const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
			g.addColorStop(0, `rgba(150,200,255,${0.95 * lit})`);
			g.addColorStop(0.25, `rgba(50,120,255,${0.6 * lit})`);
			g.addColorStop(1, 'rgba(40,100,255,0)');
			c.fillStyle = g;
			c.fillRect(lx - r, ly - r, r * 2, r * 2);
		}
	}
	c.restore();
}

/** one car of a roadblock: the painted side view (tripPics 'polis-sida', GPT, the same car as polis-bak), parked across
 * the road, every other one facing the other way, a little skewed, its light bar flashing; the rear view turned
 * sideways is not right, so until the picture has loaded it is a dark slab with the lights */
const BLOCK_BAKE = 420;
/** where the light bar is on the side picture (fractions of it) */
const SIDE_BAR = { x: 0.42, y: 0.05 };
function blockCar(c: Ctx, b: Roadblock, i: number, x: number, y: number, lane: number, z: number, t: number) {
	const fog = fogAt(z);
	const w = lane * BLOCK_SPAN * 0.98;
	const pic = tripPic('polis-sida');
	const bh = pic ? Math.round((BLOCK_BAKE * pic.naturalHeight) / pic.naturalWidth) : 0;
	const night = pic
		? baked('tripcopside', BLOCK_BAKE, bh, 1, (d) => {
				d.drawImage(pic, 0, 0, BLOCK_BAKE, bh);
				d.globalCompositeOperation = 'source-atop';
				d.fillStyle = 'rgba(8,14,28,0.4)';
				d.fillRect(0, 0, BLOCK_BAKE, bh);
			})
		: null;
	const h = pic ? (w * pic.naturalHeight) / pic.naturalWidth : w * 0.36;
	// (seen a little from above: the far side of the car is the BLOCK_DEPTH behind its front, so it sits a bit higher)
	const flip = i % 2 ? -1 : 1;
	c.save();
	c.translate(x, y);
	groundShadow(c, 0, 0, w * 0.52, 0.55);
	// blue on the road around it
	c.save();
	c.globalCompositeOperation = 'lighter';
	const beat = Math.floor(t * 6 + i) % 2 ? 1 : 0.45;
	const g0 = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.9);
	g0.addColorStop(0, `rgba(40,110,255,${0.28 * beat * (1 - fog * 0.6)})`);
	g0.addColorStop(1, 'rgba(40,110,255,0)');
	c.fillStyle = g0;
	c.beginPath();
	c.ellipse(0, 0, w * 0.9, w * 0.16, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	c.rotate(b.tilt[i] ?? 0);
	c.scale(flip, 1);
	c.globalAlpha = 1 - fog * 0.8;
	if (pic) c.drawImage(night ?? pic, -w / 2, -h, w, h);
	else {
		c.fillStyle = '#1b2230';
		c.beginPath();
		c.roundRect(-w / 2, -h, w, h * 0.8, h * 0.2);
		c.fill();
	}
	c.globalAlpha = 1;
	// the light bar: blue and white in turn
	c.globalCompositeOperation = 'lighter';
	const lx = -w / 2 + SIDE_BAR.x * w, ly = -h + SIDE_BAR.y * h;
	for (const s of [-1, 1]) {
		const lit = (s < 0) === !!(Math.floor(t * 7 + i * 1.5) % 2) ? 1 : 0.2;
		const px = lx + s * w * 0.06, r = w * 0.2;
		const g = c.createRadialGradient(px, ly, 0, px, ly, r);
		g.addColorStop(0, `rgba(160,205,255,${0.95 * lit})`);
		g.addColorStop(0.25, `rgba(50,120,255,${0.6 * lit})`);
		g.addColorStop(1, 'rgba(40,100,255,0)');
		c.fillStyle = g;
		c.fillRect(px - r, ly - r, r * 2, r * 2);
	}
	c.restore();
}

/** how much a thing at depth z has faded into the haze (0 near … 1 at the horizon) */
const fogAt = (z: number) => Math.min(1, z / zFarNow) ** 1.25;

/** the traffic's paint: the coupé and boxy sedan styles of parkedCar (never its wrecks; style = tone % 3) */
const TRAFFIC_TONES = [0, 1, 3, 4, 7, 9];

/** a parked-car drawing at night, baked once (BAKE_W wide) and tinted dark blue so only its own lights stand out */
const BAKE_W = 160;
function nightCar(c: Ctx, w: number, tone: number, tall: number) {
	const img = baked(`nightcar:${tone}:${tall}`, BAKE_W * 1.2, BAKE_W * tall, 1, (d) => {
		d.translate(BAKE_W * 0.6, BAKE_W * tall - 2);
		d.scale(1, tall);
		parkedCar(d, BAKE_W, tone);
		d.setTransform(1, 0, 0, 1, 0, 0);
		d.globalCompositeOperation = 'source-atop';
		const g = d.createLinearGradient(0, 0, 0, BAKE_W * tall);
		g.addColorStop(0, 'rgba(10,16,30,0.62)');
		g.addColorStop(1, 'rgba(6,10,20,0.5)');
		d.fillStyle = g;
		d.fillRect(0, 0, BAKE_W * 1.2, BAKE_W * tall);
	});
	if (!img) {
		c.save();
		c.scale(1, tall);
		parkedCar(c, w, tone);
		c.restore();
		return;
	}
	const k = w / BAKE_W;
	c.drawImage(img, -BAKE_W * 0.6 * k, -(BAKE_W * tall - 2) * k, BAKE_W * 1.2 * k, BAKE_W * tall * k);
}

/** a rival from behind: a low coupé with neon underneath, bright tail lights (brake lights when it brakes), its name */
function rivalCar(c: Ctx, r: Rival, x: number, y: number, lane: number, z: number, t: number) {
	const w = lane * 0.8;
	const h = w * 0.52;
	const fog = fogAt(z);
	const [cr, cg, cb] = RIVAL_GLOW[r.tone % 3];
	c.save();
	c.translate(x, y);
	c.rotate(Math.max(-0.12, Math.min(0.12, r.vx * 0.025)));
	// the neon underglow on the road
	c.save();
	c.globalCompositeOperation = 'lighter';
	const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.8);
	const pulse = 0.85 + Math.sin(t * 9 + r.tone) * 0.15;
	g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.55 * pulse * (1 - fog * 0.7)})`);
	g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
	c.fillStyle = g;
	c.beginPath();
	c.ellipse(0, -w * 0.02, w * 0.8, w * 0.2, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	nightCar(c, w, [0, 3, 9][r.tone % 3], 1);
	// tail lights (a wide bright bar when it brakes)
	const ly = -h * 0.44;
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (const s of [-1, 1]) {
		const rr = w * (r.braking ? 0.3 : 0.2);
		const tg = c.createRadialGradient(s * w * 0.3, ly, 0, s * w * 0.3, ly, rr);
		tg.addColorStop(0, `rgba(255,50,40,${(r.braking ? 1 : 0.75) * (1 - fog * 0.5)})`);
		tg.addColorStop(1, 'rgba(255,40,30,0)');
		c.fillStyle = tg;
		c.fillRect(s * w * 0.3 - rr, ly - rr, rr * 2, rr * 2);
	}
	c.restore();
	// the callsign over the roof (close enough to read)
	if (z < 80) {
		c.globalAlpha = Math.min(1, (80 - z) / 25);
		wfText(c, r.name.toUpperCase(), 0, -h * 1.35, Math.max(5, Math.min(13, w * 0.11)), `rgb(${cr},${cg},${cb})`, { weight: 800, spacing: 0.5 });
	}
	c.restore();
}

/** tyre smoke left on the road while the handbrake slides (it falls behind and spreads) */
function skidSmoke(c: Ctx, run: CarRun, x: number, y: number, w: number, moving: boolean) {
	const dt = puffClock < 0 || run.real < puffClock ? 0 : Math.min(0.1, run.real - puffClock);
	puffClock = run.real;
	if (!moving) {
		puffs.length = 0;
		return;
	}
	if (run.skid > 0.25 && puffs.length < 60)
		for (const s of [-1, 1]) puffs.push({ x: x + s * w * 0.38, y: y - w * 0.05, vx: s * w * 0.4 - run.vx * w * 0.1, vy: w * 0.6, r: w * 0.07, life: 0.9 });
	for (let i = puffs.length - 1; i >= 0; i--) {
		const p = puffs[i];
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.r += w * 0.5 * dt;
		p.life -= dt;
		if (p.life <= 0) puffs.splice(i, 1);
		else smokeBall(c, p.x, p.y, p.r, 0.2 * (p.life / 0.9) ** 1.5, [150, 158, 170]);
	}
}

/** the traffic painted from behind (GPT, 2026-12-04, trip/trafik-<n>.webp): hatchback, estate, saloon, SUV for the
 *  cars, the van, the lorry; how wide each is next to a lane */
const TRAFFIC_PICS = 6;
const PIC_W = [0.76, 0.8, 0.8, 0.86, 0.9, 0.98];
const TRAFFIC_BAKE = 220;
/** where a painted car's tail lights are (found once on the picture: its reddest bright pixels), as shares of its
 *  width / height from the middle / the bottom */
const TAILS = new Map<number, { x: number; y: number }>();
function tailOf(n: number, pic: HTMLImageElement) {
	let t = TAILS.get(n);
	if (t) return t;
	t = { x: 0.36, y: 0.45 };
	try {
		const W = 96, H = Math.round((96 * pic.naturalHeight) / pic.naturalWidth);
		const cv = document.createElement('canvas');
		cv.width = W;
		cv.height = H;
		const g = cv.getContext('2d', { willReadFrequently: true });
		if (g) {
			g.drawImage(pic, 0, 0, W, H);
			const d = g.getImageData(0, 0, W, H).data;
			let sy = 0, sx = 0, n2 = 0;
			for (let yy = 0; yy < H; yy++)
				for (let xx = 0; xx < W; xx++) {
					const i = (yy * W + xx) * 4;
					if (d[i + 3] > 200 && d[i] > 190 && d[i + 1] < 90 && d[i + 2] < 90) {
						sy += yy;
						sx += Math.abs(xx - W / 2);
						n2++;
					}
				}
			if (n2 > 3) t = { x: sx / n2 / W, y: 1 - sy / n2 / H };
		}
	} catch {
		/* the guess above */
	}
	TAILS.set(n, t);
	return t;
}
/** which painted vehicle a traffic car is */
const picOf = (k: Traffic) => (k.kind === 'truck' ? 5 : k.kind === 'van' ? 4 : k.tone % 4);

/** a car in the traffic from behind: lit tail lights with a red glow, the blinker on the side it's moving to */
function trafficCar(c: Ctx, k: Traffic, x: number, y: number, lane: number, z: number) {
	const n = picOf(k);
	const pic = tripPic(`trafik-${n}`);
	if (pic) {
		paintedTraffic(c, k, pic, n, x, y, lane, z);
		return;
	}
	// vans and lorries: the boxy sedan, bigger and taller
	const w = lane * (k.kind === 'truck' ? 0.94 : k.kind === 'van' ? 0.86 : 0.8);
	const tall = k.kind === 'truck' ? 1.45 : k.kind === 'van' ? 1.18 : 1;
	const tone = k.kind === 'car' ? TRAFFIC_TONES[k.tone % TRAFFIC_TONES.length] : [1, 4, 7][k.tone % 3];
	const h = w * 0.52;
	const fog = fogAt(z);
	c.save();
	c.translate(x, y);
	groundShadow(c, -w * 0.05, 0, w * 0.62, 0.5);
	// far off it melts into the dark (its tail lights stay longer)
	c.globalAlpha = 1 - fog * 0.9;
	nightCar(c, w, tone, tall);
	c.globalAlpha = 1;
	const ly = -h * (tone % 3 === 0 ? 0.44 : 0.455) * tall;
	c.save();
	c.globalCompositeOperation = 'lighter';
	// the tail lights glow (the lamps themselves are in parkedCar)
	for (const s of [-1, 1]) {
		const g = c.createRadialGradient(s * w * 0.36, ly, 0, s * w * 0.36, ly, w * 0.2);
		g.addColorStop(0, `rgba(255,60,40,${0.8 * (1 - fog * 0.55)})`);
		g.addColorStop(1, 'rgba(255,40,30,0)');
		c.fillStyle = g;
		c.fillRect(s * w * 0.36 - w * 0.2, ly - w * 0.2, w * 0.4, w * 0.4);
	}
	// the blinker on the side it moves to (a lane change)
	if (k.to !== null && k.chg >= 0 && k.chg < 1.8 && Math.floor(k.chg * 3.4) % 2 === 0) {
		const bx = Math.sign(k.to - k.lane) * w * 0.47;
		const g = c.createRadialGradient(bx, ly, 0, bx, ly, w * 0.28);
		g.addColorStop(0, 'rgba(255,190,60,0.95)');
		g.addColorStop(0.3, 'rgba(255,150,30,0.45)');
		g.addColorStop(1, 'rgba(255,130,20,0)');
		c.fillStyle = g;
		c.fillRect(bx - w * 0.28, ly - w * 0.28, w * 0.56, w * 0.56);
	}
	c.restore();
	c.restore();
}

/** a painted traffic car: baked once with the night over it, its tail lights glowing (brighter when it brakes) */
function paintedTraffic(c: Ctx, k: Traffic, pic: HTMLImageElement, n: number, x: number, y: number, lane: number, z: number) {
	const w = lane * PIC_W[n];
	const h = (w * pic.naturalHeight) / pic.naturalWidth;
	const bh = Math.round((TRAFFIC_BAKE * pic.naturalHeight) / pic.naturalWidth);
	const night = baked(`traffic:${n}`, TRAFFIC_BAKE, bh, 1, (d) => {
		d.drawImage(pic, 0, 0, TRAFFIC_BAKE, bh);
		d.globalCompositeOperation = 'source-atop';
		d.fillStyle = 'rgba(8,14,28,0.3)';
		d.fillRect(0, 0, TRAFFIC_BAKE, bh);
	});
	const fog = fogAt(z);
	const tail = tailOf(n, pic);
	c.save();
	c.translate(x, y);
	groundShadow(c, 0, 0, w * 0.6, 0.5);
	c.globalAlpha = 1 - fog * 0.9;
	c.drawImage(night ?? pic, -w / 2, -h, w, h);
	c.globalAlpha = 1;
	c.globalCompositeOperation = 'lighter';
	const ly = -h * tail.y;
	const braking = k.v !== undefined && k.v < 36;
	for (const s of [-1, 1]) {
		const r = w * (braking ? 0.27 : 0.19);
		const g = c.createRadialGradient(s * w * tail.x, ly, 0, s * w * tail.x, ly, r);
		g.addColorStop(0, `rgba(255,60,40,${(braking ? 0.95 : 0.6) * (1 - fog * 0.55)})`);
		g.addColorStop(1, 'rgba(255,40,30,0)');
		c.fillStyle = g;
		c.fillRect(s * w * tail.x - r, ly - r, r * 2, r * 2);
	}
	if (k.to !== null && k.chg >= 0 && k.chg < 1.8 && Math.floor(k.chg * 3.4) % 2 === 0) {
		const bx = Math.sign(k.to - k.lane) * w * 0.47;
		const g = c.createRadialGradient(bx, ly, 0, bx, ly, w * 0.28);
		g.addColorStop(0, 'rgba(255,190,60,0.95)');
		g.addColorStop(0.3, 'rgba(255,150,30,0.45)');
		g.addColorStop(1, 'rgba(255,130,20,0)');
		c.fillStyle = g;
		c.fillRect(bx - w * 0.28, ly - w * 0.28, w * 0.56, w * 0.56);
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
		const pool = c.createRadialGradient(px, y, 0, px, y, lane * 1.8);
		pool.addColorStop(0, 'rgba(255,170,90,0.2)');
		pool.addColorStop(0.5, 'rgba(255,160,80,0.07)');
		pool.addColorStop(1, 'rgba(255,180,100,0)');
		c.fillStyle = pool;
		c.beginPath();
		c.ellipse(px, y, lane * 1.8, lane * 0.4, 0, 0, Math.PI * 2);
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

/** drizzle and the odd wet flake of sleet over the picture: thin slanted streaks falling faster the faster you
 *  drive (light and movement only; still when moving effects are off) */
function drizzle(c: Ctx, pw: number, ph: number, hor: number, t: number, v: number, u: number, moving: boolean) {
	const n = 90;
	const tt = moving ? t : 0;
	const lean = 0.22 + Math.min(0.35, v * 0.003);
	c.save();
	c.lineCap = 'round';
	c.strokeStyle = 'rgba(196,210,222,0.16)';
	c.lineWidth = Math.max(1, 0.55 * u);
	c.beginPath();
	for (let i = 0; i < n; i++) {
		const fall = ph * (1.5 + hash(i + 3) * 0.9) * (1 + v / 160);
		const y = ((hash(i + 7) * ph * 1.2 + tt * fall) % (ph * 1.2)) - ph * 0.1;
		const x = ((((hash(i) * pw * 1.3 - y * lean - tt * v * 0.6 * u) % (pw * 1.3)) + pw * 1.3) % (pw * 1.3)) - pw * 0.15;
		const len = (7 + hash(i + 5) * 12) * u * (1 + v / 120);
		c.moveTo(x, y);
		c.lineTo(x - len * lean, y + len);
	}
	c.stroke();
	// a few wet flakes (sleet), drifting slower
	c.fillStyle = 'rgba(225,232,238,0.28)';
	for (let i = 0; i < 14; i++) {
		const y = ((hash(i * 3.3) * ph + tt * ph * 0.35) % ph) * 0.95 + hor * 0.05;
		const x = ((((hash(i * 9.1) * pw + Math.sin(tt * 1.3 + i) * 6 * u - tt * v * 0.3 * u) % pw) + pw) % pw);
		c.beginPath();
		c.arc(x, y, (0.8 + hash(i + 2)) * u, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

/** a car on the other carriageway at night: two headlights and their glow on the asphalt (light only) */
function oncoming(c: Ctx, x: number, y: number, lane: number, z: number) {
	const fog = fogAt(z);
	const a = (1 - fog * 0.7) * Math.min(1, z / 8);
	if (a <= 0.02) return;
	c.save();
	c.globalCompositeOperation = 'lighter';
	const pool = c.createRadialGradient(x, y, 0, x, y, lane * 1.6);
	pool.addColorStop(0, `rgba(220,230,255,${0.12 * a})`);
	pool.addColorStop(1, 'rgba(220,230,255,0)');
	c.fillStyle = pool;
	c.beginPath();
	c.ellipse(x, y, lane * 1.6, lane * 0.35, 0, 0, Math.PI * 2);
	c.fill();
	for (const s of [-1, 1]) {
		const hx = x + s * lane * 0.28, hy = y - lane * 0.22, r = lane * 0.3 + 1;
		const g = c.createRadialGradient(hx, hy, 0, hx, hy, r);
		g.addColorStop(0, `rgba(255,250,235,${0.95 * a})`);
		g.addColorStop(0.3, `rgba(220,230,255,${0.35 * a})`);
		g.addColorStop(1, 'rgba(200,220,255,0)');
		c.fillStyle = g;
		c.fillRect(hx - r, hy - r, r * 2, r * 2);
	}
	c.restore();
}

/** the food billboards: how many there are, how often one stands by the road (road units) */
const BOARDS = 4;
const BOARD_STEP = 150;
const BOARD_BAKE = 520;
const BOARD_LIFT = 0.42;
/** a billboard on its pole (the painted one, lit a little warmer at night, and a cone of light on it from its lamps) */
function billboard(c: Ctx, x: number, y: number, lane: number, which: number, z: number, t: number) {
	const pic = tripPic(`reklam-${which}`);
	if (!pic) return;
	const fog = fogAt(z);
	const w = lane * 4.4;
	const h = (w * pic.naturalHeight) / pic.naturalWidth;
	const bh = Math.round((BOARD_BAKE * pic.naturalHeight) / pic.naturalWidth);
	const night = baked(`board:${which}`, BOARD_BAKE, bh, 1, (d) => {
		d.drawImage(pic, 0, 0, BOARD_BAKE, bh);
		d.globalCompositeOperation = 'source-atop';
		d.fillStyle = 'rgba(10,16,30,0.18)';
		d.fillRect(0, 0, BOARD_BAKE, bh);
	});
	// (the painted pole is short: its last rows are drawn on down to the ground, so the board stands about 8 m up)
	const lift = w * BOARD_LIFT;
	const src = night ?? pic;
	const sw = night ? BOARD_BAKE : pic.naturalWidth, shh = night ? bh : pic.naturalHeight;
	c.save();
	c.globalAlpha = 1 - fog * 0.8;
	groundShadow(c, x, y, w * 0.12, 0.4);
	c.drawImage(src, 0, shh - 3, sw, 2, x - w / 2, y - lift - 1, w, lift + 1);
	c.drawImage(src, x - w / 2, y - lift - h, w, h);
	// its own glow in the dark (a slow flicker on one in four)
	c.globalCompositeOperation = 'lighter';
	const flick = which === 2 && Math.sin(t * 13) > 0.92 ? 0.4 : 1;
	const gy = y - lift - h * 0.65;
	const g = c.createRadialGradient(x, gy, 0, x, gy, w * 0.7);
	g.addColorStop(0, `rgba(255,210,150,${0.13 * flick * (1 - fog)})`);
	g.addColorStop(1, 'rgba(255,200,140,0)');
	c.fillStyle = g;
	c.fillRect(x - w * 0.7, gy - w * 0.7, w * 1.4, w * 1.4);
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

/** the car from behind: the boxy sedan (sedanArt.ts) with Abscar's red eyes in the rear window and one exhaust (its
 * flame taken out, 2026-12-02, the user); dusty tyre smoke pours off when you steer hard, smoke and fire after a crash */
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
	// one exhaust under the bumper on the left; smoke + fire after a crash
	const ex = -w * 0.3, ey = -h * 0.12;
	c.fillStyle = chromeGrad(c, ey - w * 0.025, ey + w * 0.025);
	c.beginPath();
	c.ellipse(ex, ey, w * 0.035, w * 0.025, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#1a1b1e';
	c.beginPath();
	c.ellipse(ex, ey, w * 0.022, w * 0.015, 0, 0, Math.PI * 2);
	c.fill();
	if (run.crashed) {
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

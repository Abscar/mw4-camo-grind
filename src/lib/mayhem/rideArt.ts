/**
 * Your own car in the car minigames (2026-11-30, the user: "de bilarna man köper kan man byta … så att du kan använda
 * dem i alla framtida bilrelaterade minigames"). When the garage (garage.ts) has an active car, these replace the game's
 * own car in:
 * - the car / drift special's arrival in the level (side view), `drawRideArriving`;
 * - the car run's road dash (from behind), `drawRideBack`;
 * - the drift oval (from above), `drawRideTop`.
 * The page sets `game.ride` (engine.ts) when a level starts; render.ts / carRunArt.ts / driftArt.ts call these.
 * War-film look (2026-11-30): dusty tyre smoke, a warm headlight beam, a short fire tongue from the exhaust, dark
 * soft crash smoke with real fire, a soft contact shadow. The car itself is drawn by carModelsArt / carViewsArt.
 */
import { CAR_MODELS, drawCarModel, STOCK_TUNE } from './carModelsArt.ts';
import { fireGlow, flame, groundShadow, smokeBall } from './warfilm.ts';
import { dustPuff } from './specialFilm.ts';
import { drawCarModelBack, drawCarModelTop, drawCarPart, drawCarSpin, spinSize } from './carViewsArt.ts';
import { slideDeg, wreckDeg, wreckParts, wreckSlide } from './carSpin.ts';
import type { RideDraw } from './garage.ts';

type Ctx = CanvasRenderingContext2D;

/**
 * The car special (arrival + the road dash) always uses Abscar's own V70 as it is, his rear picture included
 * (2026-11-30, the user: "använd bara denna i minigamet"). The drift run still uses your garage car.
 */
export const CAR_RIDE: RideDraw = { model: CAR_MODELS.find((m) => m.id === 'v70p2')!, tune: { ...STOCK_TUNE } };

/** the drift run's car when you have no garage car (2026-12-01, the user: the old drawn coupé was "pruttiful" and tiny): the
 *  GPT-painted late-90s drift coupé (Kaze 15), drawn to your size like the V70 */
export const DRIFT_RIDE: RideDraw = { model: CAR_MODELS.find((m) => m.id === 's15')!, tune: { ...STOCK_TUNE } };

/** world units per cm at size 1: a 1.43 m tall saloon beside the 91 unit (≈ 1.8 m) operator */
export const RIDE_SCALE = 0.46;

/**
 * Side view, wheels on y, sliding in with tyre smoke. `size` = how big the game draws the car next to you (the
 * engine's carSize when it has one); without one, the small scale the old arrival coupé used.
 */
export function drawRideArriving(c: Ctx, ride: RideDraw, x: number, y: number, t: number, moving: boolean, size?: number) {
	const scale = size ? RIDE_SCALE * size : 0.21;
	const half = (ride.model.length / 2) * scale;
	c.save();
	if (moving)
		for (let i = 0; i < 6; i++) {
			const k = (t * 2.2 + i / 6) % 1;
			dustPuff(c, x - half * 0.8 - k * half * 1.4, y - 8 - k * 26, (10 + k * 26) * (half / 50), 0.42 * (1 - k));
		}
	const bounce = moving ? Math.sin(t * 40) * 0.5 : 0;
	if (moving) {
		const beam = c.createLinearGradient(x + half, 0, x + half * 2.5, 0);
		beam.addColorStop(0, 'rgba(255,222,165,0.42)');
		beam.addColorStop(1, 'rgba(255,222,165,0)');
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(x + half, y - half * 0.32);
		c.lineTo(x + half * 2.5, y - half * 0.56);
		c.lineTo(x + half * 2.5, y - half * 0.04);
		c.closePath();
		c.fill();
	}
	drawCarModel(c, ride.model, x, y + bounce, { scale, tune: ride.tune, t, spin: moving ? t * 30 : 0 });
	c.restore();
}

/**
 * From behind for the road dash: smoke when sliding, a lean when steering, the shadow, the car (no driver in the rear glass: the user, 2026-11-30), crash smoke and
 * fire (no exhaust flame any more, 2026-12-02). (x, y) = where its wheels touch the road, `w` = its width in canvas pixels.
 */
export function drawRideBack(c: Ctx, ride: RideDraw, x: number, y: number, w: number, run: { t: number; vx: number; crashed: boolean; hold: number; yaw?: number; spinDir?: number }) {
	const tilt = run.crashed ? 0 : Math.max(-0.12, Math.min(0.12, run.vx * 0.03));
	// a car with pictures painted round it (carSpin.ts) turns for real: the tail swings out in a slide, a wreck spins
	const way = run.spinDir ?? 1;
	const deg = run.crashed ? wreckDeg(run.hold, way) : slideDeg(run.yaw ?? 0, run.vx);
	c.save();
	c.translate(x + (run.crashed ? wreckSlide(run.hold, way) * w : 0), y);
	const slide = run.crashed ? 0 : Math.min(1, Math.abs(run.vx) / 3.5);
	const h0 = w * 0.8;
	if (slide > 0.2)
		for (let i = 0; i < 8; i++) {
			const k = (run.t * 2.5 + i / 8) % 1;
			const side = i % 2 ? 1 : -1;
			dustPuff(c, side * w * (0.45 + k * 0.25) - run.vx * w * 0.05 * k, -h0 * (0.05 + k * 0.4), w * (0.1 + k * 0.26), 0.5 * slide * (1 - k));
		}
	const turned = spinSize(ride.model, w, deg, ride.tune);
	// (turned for real it only leans a little: the picture already shows the angle)
	c.rotate(turned ? tilt * 0.4 : tilt);
	groundShadow(c, 0, 0, turned ? turned.half * 1.05 : w * 0.6, 0.6);
	if (turned) drawCarSpin(c, ride.model, w, deg, { tune: ride.tune, t: run.t });
	const h = turned ? turned.h : drawCarModelBack(c, ride.model, w, { tune: ride.tune, glow: run.crashed, t: run.t });
	// a slammed car (coilovers, the garage's lowering) scrapes under the rear tyre on the side it leans to in a hard turn
	const low = (ride.model.lower ?? 0) + Math.max(0, Math.min(3, ride.tune.drop)) * 1.6;
	if (!run.crashed && low >= 4 && Math.abs(run.vx) > 0.8) {
		const side = run.vx > 0 ? 1 : -1;
		const k = Math.min(1, (Math.abs(run.vx) - 0.8) / 2.5);
		const sx = side * w * 0.36;
		for (let i = 0; i < 14 + Math.round(k * 14); i++) {
			const a = -Math.PI / 2 + side * (0.5 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.5;
			const len = w * (0.07 + Math.random() * 0.2) * (0.7 + k);
			const x0 = sx + (Math.random() - 0.5) * w * 0.06;
			const y0 = -w * 0.01;
			const g = c.createLinearGradient(x0, y0, x0 + Math.cos(a) * len, y0 - Math.abs(Math.sin(a)) * len * 0.6);
			g.addColorStop(0, 'rgba(255,250,210,1)');
			g.addColorStop(0.4, 'rgba(255,190,60,0.95)');
			g.addColorStop(1, 'rgba(255,90,0,0)');
			c.strokeStyle = g;
			c.lineWidth = Math.max(1.2, w * 0.008);
			c.lineCap = 'round';
			c.beginPath();
			c.moveTo(x0, y0);
			c.lineTo(x0 + Math.cos(a) * len, y0 - Math.abs(Math.sin(a)) * len * 0.6);
			c.stroke();
		}
		const glow = c.createRadialGradient(sx, 0, 0, sx, 0, w * 0.12);
		glow.addColorStop(0, `rgba(255,200,90,${0.5 + k * 0.3})`);
		glow.addColorStop(1, 'rgba(255,120,0,0)');
		c.fillStyle = glow;
		c.beginPath();
		c.arc(sx, 0, w * 0.12, 0, Math.PI * 2);
		c.fill();
	}
	// smoke + fire after a crash (the exhaust flame while driving was taken out, 2026-12-02, the user)
	if (run.crashed) {
		// (a spinning wreck: the smoke and the fire come once it slows down)
		const lit = turned ? Math.max(0, Math.min(1, (run.hold - 0.45) / 0.4)) : 1;
		c.save();
		c.globalAlpha = lit;
		for (let i = 0; i < 6; i++) {
			const sy = -h - ((run.hold * 60 + i * 18) % 90) * (w / 200);
			smokeBall(c, Math.sin(i * 2 + run.hold * 3) * w * 0.14, sy, w * (0.16 + i * 0.05), (0.7 - i * 0.08) * lit);
		}
		if (lit > 0 && turned) {
			// (it has stopped nose toward you: the fire sits low on the bonnet, not in the glass)
			fireGlow(c, 0, -h * 0.5, w * 0.5, 0.4 * lit);
			flame(c, way * w * 0.06, -h * 0.5, w * 0.22 * lit, h * 0.3 * lit, run.t, 2);
		} else if (lit > 0) {
			fireGlow(c, 0, -h * 0.85, w * 0.45, 0.45 * lit);
			flame(c, 0, -h * 0.72, w * 0.4 * lit, h * 0.5 * lit, run.t, 2);
		}
		c.restore();
	}
	c.restore();
	// the parts it throws: bumper, a wheel, a mirror, glass (from where it was hit, over the car)
	if (run.crashed && turned)
		for (const p of wreckParts(run.hold, way)) {
			c.save();
			c.translate(x + p.x * w, y - p.y * w - p.size * w * 0.12);
			c.rotate(p.rot);
			c.globalAlpha = p.alpha;
			drawCarPart(c, ride.model, p.part, p.size * w);
			c.restore();
		}
}

/** From above on the drift oval, at the drift car's spot and heading (the same 1.3 zoom the old coupé had). */
export function drawRideTop(c: Ctx, ride: RideDraw, d: { x: number; y: number; h: number; steer: number; t: number }) {
	c.save();
	c.translate(d.x, d.y);
	c.rotate(d.h);
	c.scale(1.3, 1.3);
	drawCarModelTop(c, ride.model, { tune: ride.tune, steer: d.steer, t: d.t });
	c.restore();
}

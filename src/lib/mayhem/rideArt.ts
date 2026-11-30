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
import { drawCarModel } from './carModelsArt.ts';
import { fireGlow, flame, groundShadow, smokeBall } from './warfilm.ts';
import { dustPuff } from './specialFilm.ts';
import { drawCarModelBack, drawCarModelTop } from './carViewsArt.ts';
import type { RideDraw } from './garage.ts';

type Ctx = CanvasRenderingContext2D;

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
 * From behind for the road dash: smoke when sliding, a lean when steering, the shadow, the car, the exhaust flame (or
 * crash smoke and fire). (x, y) = where its wheels touch the road, `w` = its width in canvas pixels.
 */
export function drawRideBack(c: Ctx, ride: RideDraw, x: number, y: number, w: number, run: { t: number; vx: number; crashed: boolean; hold: number }) {
	const tilt = run.crashed ? 0 : Math.max(-0.12, Math.min(0.12, run.vx * 0.03));
	c.save();
	c.translate(x, y);
	const slide = run.crashed ? 0 : Math.min(1, Math.abs(run.vx) / 3.5);
	const h0 = w * 0.8;
	if (slide > 0.2)
		for (let i = 0; i < 8; i++) {
			const k = (run.t * 2.5 + i / 8) % 1;
			const side = i % 2 ? 1 : -1;
			dustPuff(c, side * w * (0.45 + k * 0.25) - run.vx * w * 0.05 * k, -h0 * (0.05 + k * 0.4), w * (0.1 + k * 0.26), 0.5 * slide * (1 - k));
		}
	c.rotate(tilt);
	groundShadow(c, 0, 0, w * 0.6, 0.6);
	const h = drawCarModelBack(c, ride.model, w, { tune: ride.tune, glow: run.crashed, eyes: true, t: run.t });
	// exhaust: flames while driving, smoke + fire after a crash
	const ex = w * 0.275;
	const ey = -w * 0.1;
	if (!run.crashed) {
		const f = 0.6 + Math.random() * 0.7;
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
		fireGlow(c, 0, -h * 0.85, w * 0.45, 0.45);
		flame(c, 0, -h * 0.72, w * 0.4, h * 0.5, run.t, 2);
	}
	c.restore();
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

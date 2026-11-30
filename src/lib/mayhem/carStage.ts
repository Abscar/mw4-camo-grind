/**
 * The studio stage the car dealer and garage panels show a car on (MadnessCarDealer / MadnessGarage): a dark studio
 * wall, a spotlight, a glossy floor with the car's reflection. Every car uses the same scale, so a short hatch looks
 * short next to a long estate, like in real life.
 */
import { drawCarModel, type CarModel, type CarTune } from './carModelsArt.ts';

type Ctx = CanvasRenderingContext2D;

/** the longest car (cm) fills this share of the stage width */
const FILL = 0.84;
const LONGEST = 495;

export function drawCarStage(c: Ctx, W: number, H: number, m: CarModel, o: { tune?: Partial<CarTune>; t?: number; spin?: number; dir?: number; accent?: string } = {}) {
	const floor = H * 0.8;
	// wall
	const wall = c.createLinearGradient(0, 0, 0, floor);
	wall.addColorStop(0, '#0c0f16');
	wall.addColorStop(1, '#1d2330');
	c.fillStyle = wall;
	c.fillRect(0, 0, W, floor);
	// spotlight on the wall
	const acc = o.accent ?? '#6ec8ff';
	const n = parseInt(acc.slice(1), 16);
	const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
	const sp = c.createRadialGradient(W / 2, floor * 0.55, 10, W / 2, floor * 0.55, W * 0.5);
	sp.addColorStop(0, `rgba(${rgb},0.22)`);
	sp.addColorStop(1, `rgba(${rgb},0)`);
	c.fillStyle = sp;
	c.fillRect(0, 0, W, floor);
	// floor
	const fl = c.createLinearGradient(0, floor, 0, H);
	fl.addColorStop(0, '#2a303c');
	fl.addColorStop(1, '#0a0c10');
	c.fillStyle = fl;
	c.fillRect(0, floor, W, H - floor);
	c.fillStyle = `rgba(${rgb},0.35)`;
	c.fillRect(0, floor, W, 1);
	const s = (W * FILL) / LONGEST;
	const opts = { scale: s, tune: o.tune, t: o.t ?? 0, spin: o.spin ?? 0, dir: o.dir ?? 1 };
	// reflection
	c.save();
	c.beginPath();
	c.rect(0, floor, W, H - floor);
	c.clip();
	c.globalAlpha = 0.18;
	c.translate(0, floor * 2);
	c.scale(1, -1);
	drawCarModel(c, m, W / 2, floor, { ...opts, shadow: false });
	c.restore();
	drawCarModel(c, m, W / 2, floor, opts);
	// a soft vignette
	const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
	v.addColorStop(0, 'rgba(0,0,0,0)');
	v.addColorStop(1, 'rgba(0,0,0,0.45)');
	c.fillStyle = v;
	c.fillRect(0, 0, W, H);
}

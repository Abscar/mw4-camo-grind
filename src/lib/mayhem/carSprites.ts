/**
 * Loads the painted car side pictures (src/lib/assets/cars/<id>-side.webp + <id>-wheel.webp, made by the private
 * script ritningar/bilar/gpt-bilar.mjs) and hands them to carModelsArt.ts (`setCarSide`). Every place that shows a car
 * from the side calls `loadCarSprites()` (MayhemPage, the HQ, the dealer and garage panels); it loads once.
 * Pictures arrive as plain asset urls (hashed files on the site, data: urls in the offline file / desktop game).
 * Not imported by Node tests (import.meta.glob is Vite's).
 */
import { setCarSide, warmCarSide, type CarTune } from './carModelsArt.ts';
import { setCarSprite } from './carViewsArt.ts';

const PICS = import.meta.glob('../assets/cars/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

/** the pictures round a car (carSpin.ts): carspin/<id>-<deg>.webp and its loose wreck parts <id>-del-<part>.webp */
const SPIN_PICS = import.meta.glob('../assets/carspin/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

let started: Promise<void> | null = null;

/** starts loading (once) and resolves when every car picture has loaded (or failed: those cars keep the drawing) */
export function loadCarSprites(): Promise<void> {
	if (started) return started;
	if (typeof Image === 'undefined') return (started = Promise.resolve());
	for (const [path, url] of Object.entries(SPIN_PICS)) {
		const m = /\/([^/]+)-(\d+|del-[a-z]+)\.webp$/.exec(path);
		if (!m) continue;
		const img = new Image();
		img.decoding = 'async';
		img.src = url;
		setCarSprite(/^\d/.test(m[2]) ? `${m[1]}-spin-${m[2]}` : `${m[1]}-${m[2]}`, img);
	}
	const byId = new Map<string, { side?: string; wheel?: string }>();
	for (const [path, url] of Object.entries(PICS)) {
		// the rear pictures (<id>-back.webp) go to carViewsArt: the road games draw them (they load by themselves)
		const back = /\/([^/]+)-back\.webp$/.exec(path);
		if (back) {
			const img = new Image();
			img.decoding = 'async';
			img.src = url;
			setCarSprite(back[1] + '-back', img);
			continue;
		}
		const m = /\/([^/]+)-(side|wheel)\.webp$/.exec(path);
		if (!m) continue;
		const e = byId.get(m[1]) ?? {};
		e[m[2] as 'side' | 'wheel'] = url;
		byId.set(m[1], e);
	}
	const waits: Promise<unknown>[] = [];
	for (const [id, e] of byId) {
		if (!e.side || !e.wheel) continue;
		const body = new Image();
		const wheel = new Image();
		body.decoding = wheel.decoding = 'async';
		const done = (i: HTMLImageElement) => new Promise((r) => {
			i.onload = i.onerror = r;
		});
		waits.push(done(body), done(wheel));
		body.src = e.side;
		wheel.src = e.wheel;
		setCarSide(id, body, wheel);
	}
	started = Promise.all(waits).then(() => undefined);
	// the factory looks, one car per idle moment
	started.then(() => {
		const ids = [...byId.keys()];
		const next = () => {
			const id = ids.shift();
			if (!id) return;
			warmCarSide(id);
			idle(next);
		};
		idle(next);
	});
	return started;
}

const idle = (f: () => void) => {
	if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 2000 });
	else setTimeout(f, 200);
};

/** get one car's look ready in an idle moment (your own car before it drives into a level) */
export function warmCar(id: string, tune?: Partial<CarTune>) {
	loadCarSprites().then(() => idle(() => warmCarSide(id, tune)));
}

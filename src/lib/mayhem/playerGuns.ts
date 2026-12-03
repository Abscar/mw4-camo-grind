/**
 * The player's guns as GPT-painted cartoons (2026-12-02, the user: "Även alla vapen behöver lite kärlek, de behöver
 * absolut inte se realistiska ut, de kan vara åt de tecknade hållet"). One cut-out per weapon id,
 * `assets/mayhem/guns/<weapon id>.webp` (side view, muzzle right), cut from the sheets in ritningar/till-designer/29-vapen
 * (private) with .claude/testing/hq-art/sheet-cut.mjs. MayhemPage uses the picture in the hands instead of the
 * site's WeaponIcon cartoon once it has loaded; a missing file keeps the WeaponIcon.
 *
 * GRIP = where the fist sits (top of the pistol grip) as 0–1 of the picture's width / height, measured by eye on each
 * cut-out. The muzzle is found on load (the right-most opaque column, at the barrel's height). LEN = the gun's length
 * in world units per kind (the figure is 91 tall; a pistol about a head wide).
 * The camo (gold, platinum …) is laid over the painted gun: the gun is greyed and lit, then the camo's colours are
 * multiplied on, keeping the painted shading and wear (a cached copy per gun + camo).
 */
import type { GunKind } from './guns.ts';
import type { IconCamo } from '../data/camos.ts';

let FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob and gets no pictures)
	FILES = import.meta.glob('../assets/mayhem/guns/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* no pictures */
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));

export const LEN: Record<Exclude<GunKind, 'melee'>, number> = { pistol: 14, smg: 30, ar: 42, shotgun: 40, lmg: 46, marksman: 46, sniper: 52, launcher: 46 };

/** the fist's spot per gun (0–1 of the cut-out), by eye; guns not listed use their kind's default */
export const GRIP: Record<string, [number, number]> = {
	'han-86': [0.34, 0.49],
	m4: [0.31, 0.52],
	'hyeon-burst': [0.565, 0.55],
	'patriot-xmr': [0.28, 0.58],
	'kastov-762': [0.31, 0.5],
	oden: [0.55, 0.56],
	axion: [0.27, 0.62],
	'cronen-squall': [0.26, 0.64],
	'cronen-osprey': [0.29, 0.6],
	'iso-nightshade': [0.36, 0.61],
	'vel-46': [0.39, 0.56],
	'wz-55-striga': [0.42, 0.51],
	'ppsh-41': [0.39, 0.56],
	'x-58-nyx': [0.36, 0.52],
	'csg-35': [0.36, 0.59],
	'rezi-12': [0.36, 0.49],
	warlord: [0.41, 0.52],
	'finn-lmg': [0.25, 0.58],
	'type-73': [0.28, 0.58],
	'apoc-338': [0.29, 0.57],
	'mar-9': [0.26, 0.65],
	'oris-8-6': [0.31, 0.68],
	'mosin-nagant': [0.34, 0.45],
	'kg-7-vulcan': [0.26, 0.68],
	'astaroth-57': [0.3, 0.58],
	'signal-50': [0.41, 0.58],
	'sang-9mm': [0.27, 0.5],
	'krait-p68': [0.25, 0.5],
	'50-gs': [0.25, 0.5],
	'mojave-357': [0.24, 0.5],
	pila: [0.43, 0.62],
	'rpg-8': [0.42, 0.6],
	jokr: [0.42, 0.64],
	'pm-40-anvil': [0.3, 0.61],
	'jak-12': [0.29, 0.63]
};
const GRIP_KIND: Record<Exclude<GunKind, 'melee'>, [number, number]> = {
	pistol: [0.3, 0.5],
	smg: [0.4, 0.5],
	ar: [0.36, 0.5],
	shotgun: [0.32, 0.5],
	lmg: [0.33, 0.5],
	marksman: [0.32, 0.5],
	sniper: [0.3, 0.5],
	launcher: [0.42, 0.55]
};

// the camos as colour stops (WeaponIcon.svelte's, so the gun reads the same as on the site)
const CAMO: Record<IconCamo, { stops: string[]; lift: number }> = {
	gold: { stops: ['#b07a1c', '#ffd979', '#d29e3a', '#fff0b8', '#a4741a'], lift: 2 },
	platinum: { stops: ['#646c74', '#dfe5ea', '#8e969e', '#f7f9fb', '#555c63'], lift: 1.6 },
	harmonicBreak: { stops: ['#1c0408', '#8e0f22', '#ff3b5c', '#1c0408', '#e8203f'], lift: 1.25 },
	divergence: { stops: ['#eef3ff', '#97a5c2', '#ffc4ee', '#a3f5e6', '#eef3ff'], lift: 1.6 },
	mercurialDrift: { stops: ['#ff3d96', '#ffc0d8', '#e09a84', '#c79bff', '#ff5aa8'], lift: 1.5 },
	polyatomicReforged: { stops: ['#2a1e78', '#5866ff', '#9b6bff', '#3a2ea6', '#d6c6ff'], lift: 1.35 },
	orionReforged: { stops: ['#07030f', '#b43cff', '#07030f', '#e0284c', '#1a0a2a'], lift: 1.3 }
};

interface Loaded {
	img: HTMLImageElement;
	/** the muzzle tip as 0–1 of the picture */
	tip: [number, number];
}
const loaded = new Map<string, Loaded | 'loading'>();
const camoed = new Map<string, HTMLCanvasElement>();

export const hasGunPic = (id: string) => URLS.has(id);

function load(id: string, onload: () => void): Loaded | null {
	const hit = loaded.get(id);
	if (hit === 'loading') return null;
	if (hit) return hit;
	const url = URLS.get(id);
	if (!url || typeof Image === 'undefined') return null;
	loaded.set(id, 'loading');
	const img = new Image();
	img.onload = () => {
		// the muzzle: the right-most column with paint, at the middle of its painted run
		const cv = document.createElement('canvas');
		cv.width = img.naturalWidth;
		cv.height = img.naturalHeight;
		const c = cv.getContext('2d', { willReadFrequently: true })!;
		c.drawImage(img, 0, 0);
		const { data, width, height } = c.getImageData(0, 0, cv.width, cv.height);
		let tip: [number, number] = [1, 0.4];
		for (let x = width - 1; x > width * 0.5; x--) {
			let y0 = -1;
			let y1 = -1;
			for (let y = 0; y < height; y++)
				if (data[(y * width + x) * 4 + 3] > 140) {
					if (y0 < 0) y0 = y;
					y1 = y;
				}
			if (y0 >= 0) {
				tip = [x / width, (y0 + y1) / 2 / height];
				break;
			}
		}
		loaded.set(id, { img, tip });
		onload();
	};
	img.onerror = () => loaded.delete(id);
	img.src = url;
	return null;
}

function withCamo(id: string, img: HTMLImageElement, camo: IconCamo): HTMLCanvasElement {
	const key = id + ':' + camo;
	let cv = camoed.get(key);
	if (cv) return cv;
	const k = CAMO[camo];
	cv = document.createElement('canvas');
	cv.width = img.naturalWidth;
	cv.height = img.naturalHeight;
	const c = cv.getContext('2d')!;
	// the painted gun, greyed and lifted (its shading and wear stay)
	c.filter = `grayscale(1) brightness(${k.lift}) contrast(1.15)`;
	c.drawImage(img, 0, 0);
	c.filter = 'none';
	// the camo's colours in diagonal bands, multiplied on, only where the gun is
	const g = c.createLinearGradient(0, 0, cv.width * 0.22, cv.height * 0.6);
	k.stops.forEach((s, i) => g.addColorStop(i / (k.stops.length - 1), s));
	const band = document.createElement('canvas');
	band.width = cv.width;
	band.height = cv.height;
	const b = band.getContext('2d')!;
	// repeat the band across the gun (reflecting, like the site's spreadMethod="reflect")
	const step = cv.width * 0.22;
	for (let x = -cv.height; x < cv.width + cv.height; x += step * 2) {
		b.save();
		b.translate(x, 0);
		b.fillStyle = g;
		b.fillRect(0, 0, step, cv.height);
		b.translate(step * 2, 0);
		b.scale(-1, 1);
		b.fillRect(0, 0, step, cv.height);
		b.restore();
	}
	c.globalCompositeOperation = 'multiply';
	c.drawImage(band, 0, 0);
	// keep only the gun's own outline
	c.globalCompositeOperation = 'destination-in';
	c.drawImage(img, 0, 0);
	camoed.set(key, cv);
	return cv;
}

export interface PlayerGunPic {
	img: CanvasImageSource;
	w: number;
	h: number;
	px: number;
	py: number;
	/** the muzzle from the fist, [ahead, down] in world units */
	tip: [number, number];
}

const urls = new Map<string, string>();
/** the painted gun as a picture URL for the menus (in its camo), null until loaded / when there is none */
export function playerGunUrl(id: string, kind: GunKind, camo: IconCamo | null, onload: () => void): string | null {
	const key = id + ':' + (camo ?? '-');
	const hit = urls.get(key);
	if (hit) return hit;
	const p = playerGunPic(id, kind, camo, onload);
	if (!p) return null;
	let url: string;
	if (p.img instanceof HTMLImageElement) url = p.img.src;
	else url = (p.img as HTMLCanvasElement).toDataURL('image/webp', 0.9);
	urls.set(key, url);
	return url;
}

/** the painted gun for a weapon id in its camo (null until loaded / when there is none) */
export function playerGunPic(id: string, kind: GunKind, camo: IconCamo | null, onload: () => void): PlayerGunPic | null {
	if (kind === 'melee') return null;
	const l = load(id, onload);
	if (!l) return null;
	const iw = l.img.naturalWidth;
	const ih = l.img.naturalHeight;
	const w = LEN[kind];
	const h = (w * ih) / iw;
	const [gx, gy] = GRIP[id] ?? GRIP_KIND[kind];
	const px = gx * w;
	const py = gy * h;
	return { img: camo ? withCamo(id, l.img, camo) : l.img, w, h, px, py, tip: [l.tip[0] * w - px, l.tip[1] * h - py] };
}

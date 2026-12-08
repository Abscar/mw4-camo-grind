/**
 * How the melee weapons (melee.ts) look: our own cartoon drawings, one SVG each, used everywhere: in hands (the painter
 * gets it as a picture, `meleePic`), lying on the floor, in the Armory and the starting-weapon picker (MeleeIcon.svelte),
 * plus the canvas effects of a swing (`drawMeleeFx`: trails, the whip's lash, the katana's guard, smoke, dizzy stars,
 * a plunger on a face). Each drawing points right with the grip on the left; `gx, gy` = where the fist holds it.
 */
import type { Mayhem } from './engine.ts';
import type { GunPic } from './painter.ts';
import { MELEE_BY_ID, type MeleeKey, type MeleeKit } from './melee.ts';

type Ctx = CanvasRenderingContext2D;

/** world units per drawing unit (the guns' pictures: 54 world units for 64) */
const K = 0.84;
const O = 'stroke="#15161a" stroke-width=".8" stroke-linejoin="round"';

interface Art {
	w: number;
	h: number;
	gx: number;
	gy: number;
	/** the drawing; `u` makes its gradient ids unique */
	svg: (u: string) => string;
	/** a finished picture (PICS below) that the canvas loads instead of the SVG */
	pic?: string;
}

const lin = (id: string, stops: [number, string][], x2 = 0, y2 = 1) =>
	`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const ART: Record<MeleeKey, Art> = {
	// the combat knife (slot 3, 2026-12-08): only the GPT picture in PICS below, no drawing of our own
	knife: { w: 30, h: 8, gx: 6, gy: 4, svg: () => '' },
	katana: {
		w: 86,
		h: 14,
		gx: 11,
		gy: 7,
		svg: (u) => `<defs>${lin(`${u}b`, [[0, '#ffffff'], [0.5, '#cfd8e2'], [1, '#7a8693']])}</defs>
<path d="M25 5 Q56 4.4 85 1.8 Q72 7.6 56 8.4 Q40 9.1 25 8.9 Z" fill="url(#${u}b)" ${O}/>
<path d="M27 7.7 Q33 6.5 39 7.5 T51 7 T63 6.4 T76 4.6" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".9"/>
<path d="M30 5.6 Q56 5 80 3" fill="none" stroke="#8d99a6" stroke-width=".4"/>
<rect x="23" y="4.4" width="2.8" height="5" rx=".6" fill="#e0b84c" ${O}/>
<ellipse cx="21.6" cy="7" rx="1.8" ry="5.4" fill="#2b2b30" ${O}/>
<rect x="2.4" y="4.7" width="18" height="4.6" rx="1.8" fill="#1d2546" ${O}/>
<path d="M4 5 l1.8 2 l-1.8 2 l-1.6 -2 Z M8 5 l1.8 2 l-1.8 2 l-1.6 -2 Z M12 5 l1.8 2 l-1.8 2 l-1.6 -2 Z M16 5 l1.8 2 l-1.8 2 l-1.6 -2 Z" fill="#e8ecf4" opacity=".85"/>
<rect x="0.8" y="5.1" width="2.2" height="3.8" rx=".9" fill="#c9a23a" ${O}/>`
	},
	banhammer: {
		w: 68,
		h: 36,
		gx: 10,
		gy: 18,
		svg: (u) => `<defs>${lin(`${u}h`, [[0, '#5a606a'], [0.5, '#2a2e35'], [1, '#14161a']])}${lin(`${u}w`, [[0, '#a8743e'], [1, '#5e3a1a']])}</defs>
<rect x="2" y="15.6" width="46" height="4.8" rx="2" fill="url(#${u}w)" ${O}/>
<path d="M4 15.8 l3 4.4 M8 15.8 l3 4.4 M12 15.8 l3 4.4 M16 15.8 l3 4.4" stroke="#1a1a1a" stroke-width="1.1" opacity=".7"/>
<rect x="44" y="2" width="22" height="32" rx="3" fill="url(#${u}h)" ${O}/>
<rect x="44" y="2" width="22" height="4" rx="2" fill="#8a909a" opacity=".6"/>
<circle cx="55" cy="18" r="7.4" fill="#ffffff" stroke="#e01818" stroke-width="2.6"/>
<path d="M50 13 L60 23" stroke="#e01818" stroke-width="2.6"/>
<rect x="41.6" y="13" width="3.6" height="10" rx="1" fill="#3a3f47" ${O}/>`
	},
	chainsaw: {
		w: 76,
		h: 28,
		gx: 9,
		gy: 19,
		svg: (u) => `<defs>${lin(`${u}o`, [[0, '#ffb43a'], [1, '#d4620e']])}${lin(`${u}s`, [[0, '#d7dce2'], [1, '#7e8792']])}</defs>
<path d="M28 9.6 H70 Q75 14 70 18.4 H28 Z" fill="url(#${u}s)" ${O}/>
<path d="M28 9.6 H70 Q75 14 70 18.4 H28" fill="none" stroke="#2a2a2a" stroke-width="1.6" stroke-dasharray="2 1.4"/>
<path d="M32 14 H66" stroke="#5c646e" stroke-width=".6"/>
<path d="M4 8 Q6 2 16 2 H26 Q32 2 32 8 V22 Q32 25 28 25 H10 Q4 25 4 20 Z" fill="url(#${u}o)" ${O}/>
<path d="M8 22 Q4 22 4 17 V12 H9 Z" fill="#1d1d20" ${O}/>
<rect x="12" y="6" width="14" height="6" rx="1.5" fill="#2a2a2e" ${O}/>
<path d="M14 8 h10 M14 10 h10" stroke="#555" stroke-width=".6"/>
<path d="M10 2.4 Q18 -3 26 2.4" fill="none" stroke="#1d1d20" stroke-width="2.2"/>
<circle cx="22" cy="18.5" r="2.4" fill="#ffdd66" ${O}/>`
	},
	bat: {
		w: 76,
		h: 14,
		gx: 9,
		gy: 7,
		svg: (u) => `<defs>${lin(`${u}w`, [[0, '#f2cf92'], [0.55, '#c9934e'], [1, '#8a5a26']])}</defs>
<path d="M4 5.6 L30 5.4 Q50 3 70 2.2 Q75 2.2 75 7 Q75 11.8 70 11.8 Q50 11 30 8.6 L4 8.4 Z" fill="url(#${u}w)" ${O}/>
<path d="M40 4.6 Q56 3.4 70 3.4" fill="none" stroke="#fff3d6" stroke-width=".9" opacity=".8"/>
<rect x="5" y="5.2" width="17" height="3.6" fill="#1d1d22" ${O}/>
<path d="M7 5.2 l2 3.6 M11 5.2 l2 3.6 M15 5.2 l2 3.6 M19 5.2 l2 3.6" stroke="#4a4a52" stroke-width=".7"/>
<ellipse cx="3.4" cy="7" rx="2" ry="3.2" fill="#c9934e" ${O}/>
<path d="M58 4 l2 6 M63 3.6 l1.6 6.6" stroke="#7a1a1a" stroke-width=".8" opacity=".55"/>`
	},
	pan: {
		w: 62,
		h: 32,
		gx: 9,
		gy: 16,
		svg: (u) => `<defs>${lin(`${u}p`, [[0, '#4a4f58'], [1, '#17191d']])}</defs>
<rect x="2" y="13.6" width="27" height="4.8" rx="2.4" fill="#1d1e22" ${O}/>
<circle cx="5.6" cy="16" r="1.2" fill="#55595f"/>
<ellipse cx="45" cy="16" rx="15.6" ry="14.6" fill="url(#${u}p)" ${O}/>
<ellipse cx="45" cy="16" rx="11.8" ry="11" fill="#2c3037" stroke="#0f1013" stroke-width=".6"/>
<path d="M37 11 Q44 6 52 9 Q55 14 51 20 Q45 25 39 21 Q34 16 37 11 Z" fill="#fbfbf6" ${O}/>
<circle cx="45" cy="15.4" r="3.6" fill="#ffc21a" stroke="#d48a0a" stroke-width=".6"/>
<path d="M33 7 Q40 3 48 3.6" fill="none" stroke="#9aa0a8" stroke-width="1" opacity=".7"/>`
	},
	whip: {
		w: 52,
		h: 30,
		gx: 7,
		gy: 9,
		svg: () => `<path d="M2 7 H18 Q20 9 18 11 H2 Z" fill="#6a3f1c" ${O}/>
<path d="M4 7 l2 4 M8 7 l2 4 M12 7 l2 4" stroke="#3a210c" stroke-width=".8"/>
<rect x="0.6" y="6.4" width="2.4" height="5.2" rx="1" fill="#2a1a0c" ${O}/>
<path d="M18 9 Q30 8 32 14 Q34 22 24 24 Q12 25 16 17 Q20 11 32 13 Q46 16 44 24 Q42 29 36 27" fill="none" stroke="#3a2210" stroke-width="3.4" stroke-linecap="round"/>
<path d="M18 9 Q30 8 32 14 Q34 22 24 24 Q12 25 16 17 Q20 11 32 13 Q46 16 44 24 Q42 29 36 27" fill="none" stroke="#a8743e" stroke-width="2" stroke-linecap="round"/>
<path d="M36 27 Q42 29 50 26" fill="none" stroke="#c9934e" stroke-width="1" stroke-linecap="round"/>`
	},
	pitchfork: {
		w: 106,
		h: 24,
		gx: 14,
		gy: 12,
		svg: (u) => `<defs>${lin(`${u}w`, [[0, '#c99356'], [1, '#7a4c22']])}${lin(`${u}m`, [[0, '#d6dce2'], [1, '#6e7782']])}</defs>
<rect x="2" y="10.2" width="80" height="3.6" rx="1.8" fill="url(#${u}w)" ${O}/>
<path d="M78 9 Q82 7 84 9 V15 Q82 17 78 15 Z" fill="url(#${u}m)" ${O}/>
<path d="M84 3 Q83 12 84 21" fill="none" stroke="#15161a" stroke-width="3.6" stroke-linecap="round"/>
<path d="M84 3 Q83 12 84 21" fill="none" stroke="#9aa3ad" stroke-width="2" stroke-linecap="round"/>
<path d="M84 3.6 H101 L104.6 3.6 L101 2.2 M84 12 H101 L105 12 L101 10.6 M84 20.4 H101 L104.6 20.4 L101 19" fill="none" stroke="#15161a" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M84 3.6 H102 M84 12 H102.6 M84 20.4 H102" fill="none" stroke="#c9d0d8" stroke-width="1.2"/>
<path d="M20 10.4 l0 3.2 M24 10.4 l0 3.2" stroke="#3a2210" stroke-width=".8"/>`
	},
	scythe: {
		w: 90,
		h: 46,
		gx: 12,
		gy: 34,
		svg: (u) => `<defs>${lin(`${u}b`, [[0, '#f4ecff'], [0.5, '#b9a6d8'], [1, '#4a3a6a']])}</defs>
<path d="M2 33 Q40 36.4 84 34" fill="none" stroke="#15161a" stroke-width="4.4" stroke-linecap="round"/>
<path d="M2 33 Q40 36.4 84 34" fill="none" stroke="#3b2a1e" stroke-width="2.8" stroke-linecap="round"/>
<rect x="22" y="30" width="3" height="8" rx="1.2" fill="#2a1e14" ${O}/>
<path d="M80 33 Q90 14 64 2 Q58 0.6 50 3 Q70 8 74 34 Z" fill="url(#${u}b)" ${O}/>
<path d="M52 3.4 Q72 9 76 30" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".85"/>
<path d="M50 3 Q46 4 44 7" fill="none" stroke="#b98cff" stroke-width="1.2"/>
<circle cx="80" cy="34" r="2.6" fill="#b98cff" ${O}/>`
	},
	gloves: {
		w: 30,
		h: 26,
		gx: 5,
		gy: 13,
		svg: (u) => `<defs>${lin(`${u}r`, [[0, '#ff6a5a'], [0.6, '#d11a1a'], [1, '#7a0808']])}</defs>
<rect x="1" y="7" width="9" height="12" rx="2" fill="#f4f4f4" ${O}/>
<path d="M2.6 9 h6 M2.6 12 h6 M2.6 15 h6" stroke="#c22" stroke-width=".7"/>
<path d="M9 5 Q14 1 22 2.4 Q29 4 29 13 Q29 22 22 23.6 Q14 25 9 21 Z" fill="url(#${u}r)" ${O}/>
<path d="M11 16 Q12 21 18 21 Q21 20 21 17" fill="#b81414" ${O}/>
<path d="M14 4.6 Q21 3.4 25 6" fill="none" stroke="#ffd0c8" stroke-width="1.1" opacity=".8"/>`
	},
	holkclub: {
		w: 78,
		h: 26,
		gx: 9,
		gy: 13,
		svg: (u) => `<defs>${lin(`${u}p`, [[0, '#ffffff'], [0.6, '#e9e4d8'], [1, '#b9b1a0']])}<radialGradient id="${u}e" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#ff7a1a"/><stop offset="1" stop-color="#b8160c"/></radialGradient></defs>
<path d="M14 9.8 L66 2.8 Q72 13 66 23.2 L14 16.2 Z" fill="url(#${u}p)" ${O}/>
<path d="M3 10 H15 V16 H3 Z" fill="#d9c49a" ${O}/>
<path d="M5 10 v6 M8 10 v6 M11 10 v6" stroke="#8a6a3a" stroke-width=".7"/>
<g fill="#4caf3a" opacity=".75"><circle cx="30" cy="11" r=".9"/><circle cx="38" cy="15" r="1"/><circle cx="46" cy="8" r=".9"/><circle cx="52" cy="17" r="1.1"/><circle cx="58" cy="11" r=".9"/><circle cx="24" cy="14" r=".7"/></g>
<path d="M28 9 L28 17" stroke="#e01818" stroke-width="1.4" opacity=".8"/>
<ellipse cx="68" cy="13" rx="4.4" ry="10.4" fill="#8a8a8a" ${O}/>
<ellipse cx="69.6" cy="13" rx="3.6" ry="8.6" fill="url(#${u}e)"/>
<path d="M66 6 l3 -2 M67 20 l3 2" stroke="#ffd36a" stroke-width=".8"/>`
	},
	plunger: {
		w: 66,
		h: 28,
		gx: 9,
		gy: 14,
		svg: (u) => `<defs>${lin(`${u}r`, [[0, '#ff7a6a'], [0.6, '#d4201a'], [1, '#7a0a08']])}${lin(`${u}w`, [[0, '#e2b878'], [1, '#9a6a34']])}</defs>
<rect x="2" y="12" width="44" height="4" rx="2" fill="url(#${u}w)" ${O}/>
<path d="M44 10 Q50 10 52 4 Q58 2 64 3 Q65 14 64 25 Q58 26 52 24 Q50 18 44 18 Z" fill="url(#${u}r)" ${O}/>
<path d="M55 5 Q57 14 55 23" fill="none" stroke="#ffb0a6" stroke-width="1" opacity=".7"/>
<path d="M63.6 3.6 Q64.6 14 63.6 24.4" fill="none" stroke="#5a0606" stroke-width="1.4"/>`
	}
};

/**
 * The designer's pictures (2026-11-29, the user: "de alla är betydligt bättre och du kan byta ut allihopa", and the
 * katana becomes a laser sword): transparent webps in src/lib/assets/mayhem/sprites/, sized so each lies where the old
 * drawing did (same width, the grip at the same spot). They replace the SVG drawings above everywhere (MeleeIcon shows
 * them through an <image>, the canvas loads them straight). The Big Holk Club got its GPT picture on 2026-12-03. The SVGs stay as the
 * record of the old look; `new URL` (not an import) so the Node tests can still load this module.
 */
const PICS: Partial<Record<MeleeKey, { url: string; w: number; h: number; gx: number; gy: number }>> = {
	katana: { url: new URL('../assets/mayhem/sprites/melee-katana.webp', import.meta.url).href, w: 85, h: 19, gx: 13.3, gy: 9.5 },
	banhammer: { url: new URL('../assets/mayhem/sprites/melee-banhammer.webp', import.meta.url).href, w: 64.8, h: 32.2, gx: 8.4, gy: 16.1 },
	chainsaw: { url: new URL('../assets/mayhem/sprites/melee-chainsaw.webp', import.meta.url).href, w: 69.7, h: 28.3, gx: 5.4, gy: 21.2 },
	bat: { url: new URL('../assets/mayhem/sprites/melee-bat.webp', import.meta.url).href, w: 74.4, h: 15.4, gx: 8, gy: 7.7 },
	pan: { url: new URL('../assets/mayhem/sprites/melee-pan.webp', import.meta.url).href, w: 59.4, h: 29.4, gx: 7.4, gy: 14.7 },
	whip: { url: new URL('../assets/mayhem/sprites/melee-whip.webp', import.meta.url).href, w: 50.3, h: 24.4, gx: 6.8, gy: 11.5 },
	pitchfork: { url: new URL('../assets/mayhem/sprites/melee-pitchfork.webp', import.meta.url).href, w: 104.4, h: 24.4, gx: 12.4, gy: 12.3 },
	scythe: { url: new URL('../assets/mayhem/sprites/melee-scythe.webp', import.meta.url).href, w: 86.2, h: 39.6, gx: 12, gy: 34.9 },
	gloves: { url: new URL('../assets/mayhem/sprites/melee-gloves.webp', import.meta.url).href, w: 28.8, h: 21.6, gx: 4.4, gy: 10.8 },
	plunger: { url: new URL('../assets/mayhem/sprites/melee-plunger.webp', import.meta.url).href, w: 63.3, h: 25.3, gx: 7.4, gy: 12.6 },
	// GPT-painted 2026-12-03 (ritningar/till-designer/41-prylar-vapen); held at the mouthpiece, smoke curls off the ember
	holkclub: { url: new URL('../assets/mayhem/sprites/melee-holkclub.webp', import.meta.url).href, w: 84, h: 40, gx: 6, gy: 30.8 },
	// GPT-painted 2026-12-08 (ritningar/till-designer/52-kniv): the combat knife of slot 3, held round the middle of the grip
	knife: { url: new URL('../assets/mayhem/sprites/melee-knife.webp', import.meta.url).href, w: 28, h: 6.8, gx: 5.9, gy: 3.4 }
};
for (const [key, p] of Object.entries(PICS) as [MeleeKey, NonNullable<(typeof PICS)[MeleeKey]>][]) {
	ART[key] = { w: p.w, h: p.h, gx: p.gx, gy: p.gy, pic: p.url, // (href written without quotes round a ${…}: the offline-file check reads `href="…"` in the code as a link)
		svg: () => `<image width="${p.w}" height="${p.h}" preserveAspectRatio="none" href=${JSON.stringify(p.url)}/>` };
}

/**
 * How an operator holds each weapon (2026-12-01, the user: "kolla på hur operators håller i alla meele vapen"; they
 * were all held at arm's length like a pistol, the other arm hanging). `rest` = how far the weapon tips up (radians)
 * while you're not swinging, held in front of the chest; `two` = where the second hand grips, in drawing units from the
 * fist's spot (two-handed weapons, the hands stay on the handle through the swing too); `glove` = a glove on both fists.
 */
const HOLD: Record<MeleeKey, { rest: number; two?: [number, number]; glove?: boolean }> = {
	katana: { rest: 0.95, two: [-7, 0] },
	banhammer: { rest: 1.2, two: [9.5, 0] },
	chainsaw: { rest: 0.3, two: [9.5, -18.6] },
	bat: { rest: 1.05, two: [7, 0] },
	pan: { rest: 0.6 },
	whip: { rest: 0.35 },
	pitchfork: { rest: 0.32, two: [22, 0] },
	scythe: { rest: 1.0, two: [10.7, -3.6] },
	gloves: { rest: 0.25, glove: true },
	holkclub: { rest: 0.8 },
	plunger: { rest: 0.7 },
	knife: { rest: 0.35 }
};

/** the drawing's size and grip in its own units (MeleeIcon sizes itself by it) */
export function meleeBox(id: string) {
	const info = MELEE_BY_ID.get(id);
	return info ? ART[info.key] : null;
}

/** the whole SVG markup of a melee weapon's drawing (inner part only = for an <svg> you already have) */
export function meleeInner(id: string, u = 'm'): string {
	const a = meleeBox(id);
	return a ? a.svg(u) : '';
}

function fullSvg(id: string, scale = 4): string {
	const a = meleeBox(id)!;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a.w} ${a.h}" width="${a.w * scale}" height="${a.h * scale}">${a.svg('p')}</svg>`;
}

const pics = new Map<string, GunPic | 'loading'>();
/**
 * The drawing as a picture for the canvas (browser only): null until it has loaded; `onReady` is called once it has.
 */
export function meleePic(id: string | null | undefined, onReady?: () => void): GunPic | null {
	if (!id || typeof Image === 'undefined') return null;
	const a = meleeBox(id);
	if (!a) return null;
	const hit = pics.get(id);
	if (hit && hit !== 'loading') return hit;
	if (!hit) {
		pics.set(id, 'loading');
		const img = new Image();
		img.onload = () => {
			const h = HOLD[MELEE_BY_ID.get(id)!.key];
			pics.set(id, { img, w: a.w * K, h: a.h * K, px: a.gx * K, py: a.gy * K, hold: { rest: h.rest, two: h.two && [h.two[0] * K, h.two[1] * K], glove: h.glove } });
			onReady?.();
		};
		img.onerror = () => pics.delete(id);
		img.src = a.pic ?? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fullSvg(id));
	}
	return null;
}

// ---------- the canvas effects ----------

function trails(c: Ctx, kit: MeleeKit) {
	for (const t of kit.trails) {
		const k = 1 - t.t / t.max;
		c.save();
		c.globalCompositeOperation = 'lighter';
		c.strokeStyle = t.col;
		c.lineCap = 'round';
		if (t.kind === 'arc') {
			const full = Math.abs(t.a1 - t.a0) >= Math.PI * 1.9;
			// the trail grows along the swing, then fades
			const grow = Math.min(1, (t.t / t.max) * 2.4);
			const a1 = full ? t.a0 + (t.a1 - t.a0) * grow : t.a0 + (t.a1 - t.a0) * grow;
			for (let i = 0; i < 3; i++) {
				c.globalAlpha = k * (0.55 - i * 0.15);
				c.lineWidth = 6 - i * 2;
				c.beginPath();
				const lo = Math.min(t.a0, a1), hi = Math.max(t.a0, a1);
				c.arc(t.x, t.y, t.r - i * 5, lo, hi);
				c.stroke();
			}
		} else if (t.kind === 'thrust') {
			c.globalAlpha = k * 0.8;
			c.lineWidth = 3;
			c.beginPath();
			c.moveTo(t.x + Math.cos(t.a0) * 20, t.y + Math.sin(t.a0) * 20);
			c.lineTo(t.x + Math.cos(t.a0) * t.r, t.y + Math.sin(t.a0) * t.r);
			c.stroke();
			for (const o of [-6, 6]) {
				c.globalAlpha = k * 0.4;
				c.lineWidth = 1.4;
				c.beginPath();
				const nx = -Math.sin(t.a0) * o, ny = Math.cos(t.a0) * o;
				c.moveTo(t.x + Math.cos(t.a0) * 40 + nx, t.y + Math.sin(t.a0) * 40 + ny);
				c.lineTo(t.x + Math.cos(t.a0) * (t.r - 6) + nx, t.y + Math.sin(t.a0) * (t.r - 6) + ny);
				c.stroke();
			}
		} else if (t.kind === 'pow') {
			c.globalAlpha = k;
			c.lineWidth = 2;
			const r = t.r * (1.4 - k * 0.4);
			c.beginPath();
			for (let i = 0; i < 8; i++) {
				const a = (i / 8) * Math.PI * 2;
				c.moveTo(t.x + Math.cos(a) * r * 0.5, t.y + Math.sin(a) * r * 0.5);
				c.lineTo(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r);
			}
			c.stroke();
		} else {
			// the Ban Hammer's shockwave: two rings sliding out along the floor
			const p = t.t / t.max;
			for (const off of [0, 0.25]) {
				const q = Math.min(1, p + off * (1 - p));
				c.globalAlpha = (1 - q) * 0.8;
				c.lineWidth = 4;
				c.beginPath();
				c.ellipse(t.x, t.y - 2, t.r * q, 12 * (1 - q * 0.5), 0, Math.PI, Math.PI * 2);
				c.stroke();
			}
		}
		c.restore();
	}
}

function lashes(c: Ctx, kit: MeleeKit) {
	for (const l of kit.lashes) {
		const p = l.t / l.max;
		// out fast, back slower: how far along the line the tip is
		const reach = p < 0.4 ? p / 0.4 : 1 - (p - 0.4) / 0.6;
		const ex = l.x0 + (l.x1 - l.x0) * reach, ey = l.y0 + (l.y1 - l.y0) * reach;
		const mx = (l.x0 + ex) / 2, my = (l.y0 + ey) / 2 + 14 * (1 - reach) + Math.sin(p * 20) * 4;
		c.save();
		c.lineCap = 'round';
		c.strokeStyle = '#2a1608';
		c.lineWidth = 3;
		c.beginPath();
		c.moveTo(l.x0, l.y0);
		c.quadraticCurveTo(mx, my, ex, ey);
		c.stroke();
		c.strokeStyle = '#b07a42';
		c.lineWidth = 1.6;
		c.stroke();
		if (p > 0.3 && p < 0.5) {
			// the crack at the tip
			c.globalCompositeOperation = 'lighter';
			c.strokeStyle = '#fff4d0';
			c.lineWidth = 1.4;
			c.beginPath();
			for (let i = 0; i < 6; i++) {
				const a = (i / 6) * Math.PI * 2;
				c.moveTo(ex + Math.cos(a) * 3, ey + Math.sin(a) * 3);
				c.lineTo(ex + Math.cos(a) * 9, ey + Math.sin(a) * 9);
			}
			c.stroke();
		}
		c.restore();
	}
}

function fx(c: Ctx, kit: MeleeKit) {
	for (const f of kit.fx) {
		const k = Math.max(0, f.life / f.max);
		c.save();
		if (f.kind === 'puff') {
			c.globalAlpha = k * 0.55;
			const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
			g.addColorStop(0, f.col);
			g.addColorStop(1, 'rgba(120,255,150,0)');
			c.fillStyle = g;
			c.beginPath();
			c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
			c.fill();
		} else if (f.kind === 'spark') {
			c.globalCompositeOperation = 'lighter';
			// a small square ember (war-film sparks)
			c.globalAlpha = k;
			c.fillStyle = f.col;
			const sz = Math.min(2.6, f.r * 1.2);
			c.fillRect(f.x - sz / 2, f.y - sz / 2, sz, sz);
		} else {
			c.globalAlpha = Math.min(1, k * 2);
			c.fillStyle = f.col;
			c.translate(f.x, f.y);
			c.rotate(f.life * f.spin);
			c.fillRect(-f.r, -f.r * 0.7, f.r * 2, f.r * 1.4);
		}
		c.restore();
	}
}

function star(c: Ctx, x: number, y: number, r: number) {
	c.beginPath();
	for (let i = 0; i < 10; i++) {
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		const q = i % 2 ? r * 0.45 : r;
		c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
	}
	c.closePath();
	c.fill();
}

/** the swings, lashes, smoke and the katana's guard (after the fighters); dizzy stars + plungers on faces */
export function drawMeleeFx(c: Ctx, g: Mayhem, t: number) {
	const kit = g.melee;
	const p = g.player;
	// the katana's guard: a cold shimmer in front of you
	if (kit.guard && p.hp > 0) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const x = p.x + p.facing * 16;
		const grd = c.createLinearGradient(x - p.facing * 6, 0, x + p.facing * 10, 0);
		grd.addColorStop(0, 'rgba(160,220,255,0)');
		grd.addColorStop(1, `rgba(170,225,255,${0.28 + Math.sin(t * 18) * 0.08})`);
		c.fillStyle = grd;
		c.beginPath();
		c.ellipse(x, p.y - 50, 12, 52, 0, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	for (const e of g.enemies) {
		if ((e.dizzy ?? 0) > 0) {
			c.save();
			c.fillStyle = '#ffd25a';
			const hy = e.y - 98 * e.scale;
			for (let i = 0; i < 3; i++) {
				const a = t * 5 + (i * Math.PI * 2) / 3;
				star(c, e.x + Math.cos(a) * 12, hy + Math.sin(a) * 3.5, 3.2);
			}
			c.restore();
		}
		if ((e.plunger ?? 0) > 0) {
			// stuck on the face: a wooden stick poking out of a red rubber cup
			const hx = e.x + e.facing * 7 * e.scale, hy = e.y - 82 * e.scale;
			const wob = Math.sin(t * 9 + e.uid) * 0.15;
			c.save();
			c.translate(hx, hy);
			c.scale(e.facing * e.scale, e.scale);
			c.rotate(-0.2 + wob);
			c.fillStyle = '#c9934e';
			c.strokeStyle = '#15161a';
			c.lineWidth = 0.8;
			c.beginPath();
			c.rect(4, -1.4, 26, 2.8);
			c.fill();
			c.stroke();
			c.fillStyle = '#d4201a';
			c.beginPath();
			c.moveTo(6, -2);
			c.quadraticCurveTo(2, -9, -3, -9);
			c.lineTo(-3, 9);
			c.quadraticCurveTo(2, 9, 6, 2);
			c.closePath();
			c.fill();
			c.stroke();
			c.restore();
		}
	}
	trails(c, kit);
	lashes(c, kit);
	fx(c, kit);
}

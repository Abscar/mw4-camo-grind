/**
 * The Helipad's landing platform and the Burger Clicker's big screen (2026-12-02, the user: "Ställ istället den
 * [helikoptern] på en stor platform på fötter så att en stor skärm med antal burgers man har klickat fram").
 * The platform is one GPT picture (`assets/mayhem/hq/heli-pad.webp`: deck on legs, the empty scoreboard hanging under
 * it, the burger button's pedestal on the left, the stairs on the right; order in ritningar/till-designer/
 * 29-burgarklickare). Only what the screen shows (the burger floating in its light, the count under it) and a little light are drawn here. hq.ts PAD = where the deck is.
 */
import { FLOORS } from './hq.ts';
import { rateText, shortNum } from './burgerClicker.ts';
import { roomPic } from './roomPics.ts';
import { WF_FONT } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

/** the clicker's GPT burger (the same picture as the panel's), shown on the big screen */
const BURGER_URL = Object.values(import.meta.glob('../assets/mayhem/clicker/burger.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)[0];
let burgerImg: HTMLImageElement | null = null;
function burgerPic(): HTMLImageElement | null {
	if (!BURGER_URL || typeof Image === 'undefined') return null;
	if (!burgerImg) {
		burgerImg = new Image();
		burgerImg.src = BURGER_URL;
	}
	return burgerImg.complete && burgerImg.naturalWidth > 0 ? burgerImg : null;
}

/** the picture: world units per picture pixel, and the world x of its left edge (its bottom edge is the floor) */
const U = 0.2;
const PIC_X = 1026;
/** the scoreboard's glass in the picture (world units) */
export const PAD_SCREEN = { x0: 1123, x1: 1287, y0: FLOORS[0] - 94.4, y1: FLOORS[0] - 28.4 } as const;
/** the chopper up on the deck: how much smaller it is drawn, and its station x for helicopter() (its body's middle + 10) */
export const HELI_K = 0.8;
export const HELI_X = 1229;
/** the burger button on its pedestal (the glow when you stand at it) */
const BUTTON = { x: 1092, y: FLOORS[0] - 37 } as const;

/** what the screen shows: burgers in the bank right now and what the kitchens make a second (null = never played) */
export interface PadInfo {
	n: number;
	rate: number;
}

/** the platform picture (behind the chopper), the screen's numbers, the button's glow */
export function landingPad(c: Ctx, t: number, info: PadInfo | null, atButton: boolean, reduce: boolean) {
	const pic = roomPic('heli-pad');
	if (!pic) return;
	const w = pic.naturalWidth * U;
	const h = pic.naturalHeight * U;
	c.drawImage(pic, PIC_X, FLOORS[0] - h, w, h);

	const S = PAD_SCREEN;
	const cx = (S.x0 + S.x1) / 2;
	const sw = S.x1 - S.x0;
	const sh = S.y1 - S.y0;
	const k = c.getTransform().a;
	const flick = reduce ? 1 : 0.94 + 0.06 * Math.sin(t * 13) * Math.sin(t * 3.7);
	c.save();
	c.beginPath();
	c.rect(S.x0, S.y0, sw, sh);
	c.clip();
	// the glass wakes up: a warm wash, brighter in the middle
	const wash = c.createRadialGradient(cx, S.y0 + sh * 0.5, 4, cx, S.y0 + sh * 0.5, sw * 0.6);
	wash.addColorStop(0, `rgba(255,150,50,${(0.16 * flick).toFixed(3)})`);
	wash.addColorStop(1, 'rgba(255,120,30,0)');
	c.fillStyle = wash;
	c.fillRect(S.x0, S.y0, sw, sh);

	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	const led = (text: string, y: number, size: number, weight: number, alpha: number, maxW: number) => {
		c.font = `${weight} ${size}px ${WF_FONT}`;
		const tw = c.measureText(text).width;
		const sx = tw > maxW ? maxW / tw : 1;
		c.save();
		c.translate(cx, y);
		c.scale(sx, 1);
		c.shadowColor = `rgba(255,140,40,${(0.9 * alpha * flick).toFixed(3)})`;
		c.shadowBlur = size * 0.45 * k;
		const g = c.createLinearGradient(0, -size * 0.8, 0, 0);
		g.addColorStop(0, `rgba(255,236,170,${alpha})`);
		g.addColorStop(0.55, `rgba(255,186,74,${alpha})`);
		g.addColorStop(1, `rgba(255,128,36,${alpha})`);
		c.fillStyle = g;
		c.fillText(text, 0, 0);
		c.restore();
	};
	const n = Math.max(0, Math.floor(info?.n ?? 0));
	// the burger (2026-12-02, the user: "en snygg animation på en burgare och under burgaren står det antal"): the GPT
	// burger from the clicker's panel, floating over turning light rays, rocking and breathing, steam curling off it,
	// sparks drifting up; faster kitchens = a livelier burger. Under it the count, then what the kitchens make.
	const bx = cx;
	const by = S.y0 + 23.5;
	const live = Math.min(1, Math.log10(1 + (info?.rate ?? 0)) / 5); // 0 (no kitchens) … 1 (100 000 a second)
	const tt = reduce ? 0 : t;
	c.save();
	c.globalCompositeOperation = 'lighter';
	// light rays turning slowly behind it
	c.translate(bx, by);
	c.rotate(tt * (0.25 + live * 0.5));
	const RAYS = 12;
	for (let i = 0; i < RAYS; i++) {
		const a0 = (i / RAYS) * Math.PI * 2;
		const len = 62 + 10 * Math.sin(tt * 2.1 + i * 1.7);
		const rg = c.createLinearGradient(0, 0, Math.cos(a0) * len, Math.sin(a0) * len);
		rg.addColorStop(0, `rgba(255,190,80,${((i % 2 ? 0.4 : 0.2) * flick).toFixed(3)})`);
		rg.addColorStop(1, 'rgba(255,120,30,0)');
		c.fillStyle = rg;
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(Math.cos(a0 - 0.13) * len, Math.sin(a0 - 0.13) * len);
		c.lineTo(Math.cos(a0 + 0.13) * len, Math.sin(a0 + 0.13) * len);
		c.fill();
	}
	c.restore();
	// a warm halo that breathes
	c.save();
	c.globalCompositeOperation = 'lighter';
	const hr = 27 + 2.5 * Math.sin(tt * 2.6);
	const halo = c.createRadialGradient(bx, by, 2, bx, by, hr);
	halo.addColorStop(0, `rgba(255,170,70,${(0.42 * flick).toFixed(3)})`);
	halo.addColorStop(1, 'rgba(255,120,30,0)');
	c.fillStyle = halo;
	c.fillRect(bx - hr, by - hr, hr * 2, hr * 2);
	c.restore();
	const burger = burgerPic();
	if (burger) {
		const bh = 36;
		const bw = (bh * burger.naturalWidth) / burger.naturalHeight;
		// floats up and down, rocks a little, squashes as it lands
		const bob = Math.sin(tt * 2.2);
		const sq = 1 + 0.035 * Math.sin(tt * 4.4 + 0.6);
		c.save();
		c.translate(bx, by + bob * 1.6 + bh / 2);
		c.rotate(Math.sin(tt * 1.3) * 0.07);
		c.scale(sq, 2 - sq);
		c.shadowColor = 'rgba(255,130,30,0.75)';
		c.shadowBlur = 9 * k;
		c.drawImage(burger, -bw / 2, -bh, bw, bh);
		c.restore();
		if (!reduce) {
			c.save();
			c.globalCompositeOperation = 'lighter';
			// steam curling off the bun
			for (let i = 0; i < 3; i++) {
				const u = (t * 0.45 + i / 3) % 1;
				const sx = bx - 9 + i * 9 + Math.sin(t * 1.7 + i * 2.3 + u * 5) * 3.2;
				const sy = by - 15 - u * 13;
				const r = 2.4 + u * 4.2;
				const sg = c.createRadialGradient(sx, sy, 0, sx, sy, r);
				sg.addColorStop(0, `rgba(255,226,180,${(0.3 * Math.sin(u * Math.PI)).toFixed(3)})`);
				sg.addColorStop(1, 'rgba(255,200,150,0)');
				c.fillStyle = sg;
				c.fillRect(sx - r, sy - r, r * 2, r * 2);
			}
			// sparks drifting up either side (more of them the faster the kitchens run)
			const SP = 6 + Math.round(live * 10);
			for (let i = 0; i < SP; i++) {
				const u = (t * (0.35 + (i % 4) * 0.09) + i * 0.377) % 1;
				const side = i % 2 ? 1 : -1;
				const px = bx + side * (25 + ((i * 37) % 44)) + Math.sin(t * 2 + i) * 2;
				const py = S.y0 + 46 - u * 44;
				const al = Math.sin(u * Math.PI) * 0.9;
				c.fillStyle = `rgba(255,${200 - ((i * 23) % 70)},90,${al.toFixed(3)})`;
				c.fillRect(px, py, 1.4, 1.4);
			}
			c.restore();
		}
	}
	led(n < 1e9 ? n.toLocaleString('en-US') : shortNum(n), S.y1 - 9.5, 15.5, 700, 1, sw - 14);
	led(info && info.rate > 0 ? `+${rateText(info.rate)} / SEC` : 'TAP THE BURGER', S.y1 - 2.6, 5.4, 600, 0.8, sw - 16);

	// LED rows over everything on the glass
	c.fillStyle = 'rgba(8,4,2,0.22)';
	for (let y = S.y0 + 0.4; y < S.y1; y += 2) c.fillRect(S.x0, y, sw, 0.7);
	c.restore();

	// the burger button breathes, brighter while you stand at it
	c.save();
	c.globalCompositeOperation = 'lighter';
	const a = (atButton ? 0.3 : 0.12) + (reduce ? 0 : (atButton ? 0.12 : 0.05) * Math.sin(t * (atButton ? 5 : 2.2)));
	const bg = c.createRadialGradient(BUTTON.x, BUTTON.y, 0, BUTTON.x, BUTTON.y, 22);
	bg.addColorStop(0, `rgba(255,170,70,${a.toFixed(3)})`);
	bg.addColorStop(1, 'rgba(255,140,40,0)');
	c.fillStyle = bg;
	c.fillRect(BUTTON.x - 22, BUTTON.y - 22, 44, 44);
	c.restore();
}

/** the DEPLOY sign over the foot of the stairs */
export function deploySign(c: Ctx, x: number, y: number, top: string, mid: string, bot: string) {
	c.font = `700 11px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = 'rgba(10,6,2,0.6)';
	c.fillText('DEPLOY', x + 1, y + 1);
	const fg = c.createLinearGradient(0, y - 9, 0, y + 1);
	fg.addColorStop(0, top);
	fg.addColorStop(0.5, mid);
	fg.addColorStop(1, bot);
	c.fillStyle = fg;
	c.fillText('DEPLOY', x, y);
	c.textAlign = 'left';
}

/**
 * The Helipad's landing platform and the Burger Clicker's big screen (2026-12-02, the user: "Ställ istället den
 * [helikoptern] på en stor platform på fötter så att en stor skärm med antal burgers man har klickat fram").
 * The platform is one GPT picture (`assets/mayhem/hq/heli-pad.webp`: deck on legs, the empty scoreboard hanging under
 * it, the burger button's pedestal on the left, the stairs on the right; order in ritningar/till-designer/
 * 29-burgarklickare). Only the numbers on the screen and a little light are drawn here. hq.ts PAD = where the deck is.
 */
import { FLOORS } from './hq.ts';
import { rateText, shortNum } from './burgerClicker.ts';
import { roomPic } from './roomPics.ts';
import { WF_FONT } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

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
	led('BURGERS', S.y0 + 13, 8, 700, 0.8, sw - 16);
	led(n < 1e9 ? n.toLocaleString('en-US') : shortNum(n), S.y0 + sh * 0.5 + 12.5, 30, 700, 1, sw - 14);
	led(info && info.rate > 0 ? `+${rateText(info.rate)} / SEC` : 'TAP THE BURGER', S.y1 - 6.5, 7, 600, 0.75, sw - 16);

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

/**
 * Abscars Madness: the user's two cats live in the Admin room (2026-12-09, "i adminrummet vill jag lägga till mina 2
 * katter … Tobers och Zelda"). GPT pictures painted from his own photos (order ritningar/till-designer/39-katter):
 * `hq/admin-tobers.webp` = Tobers standing straight up on his hind legs ("så gör han alltid": his standard pose),
 * `hq/admin-zelda.webp` = Zelda curled up asleep. Drawn on top of the room's picture, behind you, breathing a little.
 * Sizes against the operator (about 100 units tall): Tobers upright ≈ 34, Zelda's ball ≈ 34 wide.
 */
import { roomPic } from './roomPics.ts';
import { contactShadow } from './painter.ts';

type Ctx = CanvasRenderingContext2D;
/** where they are in the room (units from its left edge) and how big; `breath` = how much the breathing moves them */
export const ADMIN_CATS = [
	{ id: 'tobers', pic: 'admin-tobers', name: 'Tobers', x: 96, h: 34, breath: 0.012, rate: 1.7 },
	{ id: 'zelda', pic: 'admin-zelda', name: 'Zelda', x: 384, h: 22, breath: 0.03, rate: 1.1 }
] as const;

/** `x0` = the room's left edge, `bot` = its floor (art space) */
export function drawAdminCats(c: Ctx, x0: number, bot: number, t: number) {
	for (const k of ADMIN_CATS) {
		const img = roomPic(k.pic);
		if (!img) continue;
		const w = (k.h * img.naturalWidth) / img.naturalHeight;
		const x = x0 + k.x;
		contactShadow(c, x, bot, k.h / 60, 0);
		// breathing: the body swells a hair, feet still on the floor
		const s = 1 + Math.sin(t * k.rate) * k.breath;
		c.drawImage(img, x - w / 2, bot - k.h * s + 0.6, w, k.h * s);
	}
}

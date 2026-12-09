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
/**
 * Where they are in the room (units from its left edge, `up` = above the floor) and how big; `breath` = how much the
 * breathing moves them. The user, 2026-12-09 (with a photo of her doing just that): Zelda lies on the desk BEHIND the
 * keyboard, under the monitor; Tobers stands in the doorway. `front` = a piece of the room's own picture painted again
 * on top of her ([x, y, w, h] in the picture's px, 4 per unit): the keyboard she lies behind.
 */
export const ADMIN_CATS: readonly { id: string; pic: 'admin-tobers' | 'admin-zelda'; name: string; x: number; up: number; h: number; breath: number; rate: number; front?: readonly [number, number, number, number] }[] = [
	{ id: 'tobers', pic: 'admin-tobers', name: 'Tobers', x: 53, up: 0, h: 34, breath: 0.012, rate: 1.7 },
	{ id: 'zelda', pic: 'admin-zelda', name: 'Zelda', x: 211, up: 41.5, h: 17, breath: 0.03, rate: 1.1, front: [776, 688, 136, 26] }
];

/** `x0` = the room's left edge, `bot` = its floor (art space) */
export function drawAdminCats(c: Ctx, x0: number, bot: number, t: number) {
	for (const k of ADMIN_CATS) {
		const img = roomPic(k.pic);
		if (!img) continue;
		const w = (k.h * img.naturalWidth) / img.naturalHeight;
		const x = x0 + k.x;
		const y = bot - k.up;
		if (!k.up) contactShadow(c, x, y, k.h / 60, 0);
		// breathing: the body swells a hair, feet still where they are
		const s = 1 + Math.sin(t * k.rate) * k.breath;
		c.drawImage(img, x - w / 2, y - k.h * s + 0.6, w, k.h * s);
		const room = k.front ? roomPic('admin') : null;
		if (room && k.front) {
			const [fx, fy, fw, fh] = k.front, u = 480 / room.naturalWidth;
			c.drawImage(room, fx, fy, fw, fh, x0 + fx * u, bot - (room.naturalHeight - fy) * u, fw * u, fh * u);
		}
	}
}

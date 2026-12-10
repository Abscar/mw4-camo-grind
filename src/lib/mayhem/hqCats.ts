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

/**
 * When you sit in the chair (hqChill.ts, 2026-12-10, the user: "kan katterna komma och sätta sig bredvid mig när jag
 * sitter?"): Tobers hops over from the doorway and stands up beside the chair, Zelda jumps down off the desk and curls up
 * on the floor under your legs. When you get up they go back. `sit` = where they go (units from the room's left edge).
 */
const SIT_SPOT: Record<string, { x: number; up: number; wait: number }> = {
	tobers: { x: 326, up: 0, wait: 0.5 },
	zelda: { x: 248, up: 0, wait: 1.6 }
};
/** how far along each cat is between its own spot (0) and its spot by the chair (1), and when the last frame was */
const along: Record<string, number> = { tobers: 0, zelda: 0 };
const waited: Record<string, number> = { tobers: 0, zelda: 0 };
let lastT = -1;

/** `x0` = the room's left edge, `bot` = its floor (art space), `sit` = you sit in the chair */
export function drawAdminCats(c: Ctx, x0: number, bot: number, t: number, sit = false) {
	const dt = lastT < 0 ? 0 : Math.min(0.1, Math.max(0, t - lastT));
	lastT = t;
	for (const k of ADMIN_CATS) {
		const img = roomPic(k.pic);
		if (!img) continue;
		const to = SIT_SPOT[k.id];
		let f = along[k.id] ?? 0;
		if (to) {
			// (a moment before they notice; Tobers walks, about 70 units a second, Zelda jumps in under a second)
			waited[k.id] = sit ? waited[k.id] + dt : 0;
			const go = k.id === 'zelda' ? dt / 0.9 : (dt * 70) / Math.max(1, Math.abs(to.x - k.x));
			if (sit && waited[k.id] >= to.wait) f = Math.min(1, f + go);
			else if (!sit) f = Math.max(0, f - go);
			along[k.id] = f;
		}
		const moving = f > 0 && f < 1;
		const e = f * f * (3 - 2 * f);
		const kx = to ? k.x + (to.x - k.x) * e : k.x;
		let up = to ? k.up + (to.up - k.up) * e : k.up;
		// Zelda jumps (an arc), Tobers bobs along on his hind legs
		if (to && moving) up += k.id === 'zelda' ? Math.sin(f * Math.PI) * 14 : Math.abs(Math.sin(f * Math.abs(to.x - k.x) * 0.25)) * 2.2;
		const w = (k.h * img.naturalWidth) / img.naturalHeight;
		const x = x0 + kx;
		const y = bot - up;
		if (up < 1) contactShadow(c, x, bot, k.h / 60, 0);
		// breathing: the body swells a hair, feet still where they are
		const s = 1 + Math.sin(t * k.rate) * k.breath;
		// walking to the right he turns that way (the picture looks a little left)
		const flip = moving && to && (sit ? to.x > k.x : to.x < k.x);
		c.save();
		if (flip) {
			c.translate(x, 0);
			c.scale(-1, 1);
			c.translate(-x, 0);
		}
		c.drawImage(img, x - w / 2, y - k.h * s + 0.6, w, k.h * s);
		c.restore();
		// (the keyboard she lies behind: only while she is there)
		const room = k.front && f === 0 ? roomPic('admin') : null;
		if (room && k.front) {
			const [fx, fy, fw, fh] = k.front, u = 480 / room.naturalWidth;
			c.drawImage(room, fx, fy, fw, fh, x0 + fx * u, bot - (room.naturalHeight - fy) * u, fw * u, fh * u);
		}
	}
}

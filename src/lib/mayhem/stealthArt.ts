/**
 * Stealth's pictures (stealth.ts): the hiding spots, the guards' flashlights, the searchlights and the JAG SER DIG
 * meter. Stand-ins in the level props' war-film paint (levelPropsArt box / crate) until the Lagret layout gets its
 * GPT art. The lights are soft additive fans; the hiding spots draw in front of the player and go see-through while
 * you're hidden in one.
 */
import { WF, alpha } from './warfilm.ts';
import { box, crate, glow, hintText, lamp } from './levelPropsArt.ts';
import { popupFont } from './fxArt.ts';
import { FLOOR, type Fighter } from './engine.ts';
import { STEALTH, beamAngle, hideAt, torchOf, type HideSpot, type StealthRun } from './stealth.ts';

type Ctx = CanvasRenderingContext2D;

/** a soft fan of light from (x, y) towards `ang`: bright at the lamp, fading out at the far end */
function fan(c: Ctx, x: number, y: number, ang: number, len: number, spread: number, col: string, a: number) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const g = c.createRadialGradient(x, y, 0, x, y, len);
	g.addColorStop(0, alpha(col, 0.55 * a));
	g.addColorStop(0.55, alpha(col, 0.22 * a));
	g.addColorStop(1, alpha(col, 0));
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x, y);
	c.arc(x, y, len, ang - spread / 2, ang + spread / 2);
	c.closePath();
	c.fill();
	c.restore();
}

/** the guards' flashlights and the searchlights (world space, over the fighters) */
export function drawStealthLights(c: Ctx, s: StealthRun, enemies: readonly Fighter[], t: number, inView: (x0: number, x1: number) => boolean) {
	const red = s.alarm !== null;
	for (const e of enemies) {
		if (e.hp <= 0 || !inView(e.x - STEALTH.torchLen, e.x + STEALTH.torchLen)) continue;
		const tc = torchOf(e);
		fan(c, tc.x, tc.y, tc.ang, STEALTH.torchLen, STEALTH.torchSpread, red ? '#ff6a4a' : '#ffe2a0', e.asleep ? 0.8 : 0.55);
		glow(c, tc.x, tc.y, 7, 7, '#fff1c8', 0.7);
	}
	for (const l of s.def.lights) {
		if (!inView(l.x - l.len, l.x + l.len)) continue;
		const a = beamAngle(l, t);
		fan(c, l.x, l.y, a, l.len, l.spread, red ? '#ff5a3a' : '#dff0ff', 1);
		// where the beam meets the floor: a bright oval
		const hit = (FLOOR - l.y) / Math.max(0.2, Math.sin(a));
		if (hit < l.len) glow(c, l.x + Math.cos(a) * hit, FLOOR - 2, 46, 9, red ? '#ff7a5a' : '#eaf6ff', 0.55);
		// the lamp on its ceiling bracket
		box(c, l.x - 3, 40, 6, l.y - 44, 1, WF.steelDark, false);
		c.save();
		c.translate(l.x, l.y);
		c.rotate(a);
		box(c, -10, -9, 22, 18, 4, WF.steel);
		c.restore();
		lamp(c, l.x + Math.cos(a) * 12, l.y + Math.sin(a) * 12, red ? '#ff5a3a' : '#f4fbff', 1, 3);
	}
}

function shelf(c: Ctx, h: HideSpot, y: number) {
	const top = y - h.h;
	// two steel uprights and three shelves of boxes
	box(c, h.x, top, 7, h.h, 1, WF.steelDark, false);
	box(c, h.x + h.w - 7, top, 7, h.h, 1, WF.steelDark, false);
	const rows = 3;
	for (let r = 0; r < rows; r++) {
		const sy = top + (h.h / rows) * (r + 1) - 5;
		box(c, h.x + 2, sy, h.w - 4, 5, 1, WF.steel);
		// boxes on this shelf (a fixed pattern per shelf so nothing flickers)
		let bx = h.x + 9;
		for (let k = 0; bx < h.x + h.w - 18; k++) {
			const bw = 16 + ((r * 7 + k * 11 + Math.round(h.x)) % 3) * 6;
			const bh = h.h / rows - 14 - ((k + r) % 2) * 6;
			if (bx + bw > h.x + h.w - 9) break;
			box(c, bx, sy - bh, bw, bh, 1.5, (k + r) % 3 ? '#9a8058' : '#7d6a4c');
			bx += bw + 3;
		}
	}
}

/** the hiding spots, drawn in front of the player (see-through while you're hidden in one) */
export function drawHideSpots(c: Ctx, s: StealthRun, p: Pick<Fighter, 'x' | 'y'>, inView: (x0: number, x1: number) => boolean) {
	const mine = s.hidden ? hideAt(s.def.hides, p.x, p.y) : null;
	for (const h of s.def.hides) {
		if (!inView(h.x, h.x + h.w)) continue;
		const y = h.y ?? FLOOR;
		c.save();
		if (h === mine) c.globalAlpha = 0.5;
		if (h.look === 'shelf') shelf(c, h, y);
		else {
			// a stack of crates: a row at the bottom, a smaller one on top
			const n = Math.max(1, Math.round(h.w / 52));
			const cw = h.w / n;
			const ch = h.h * 0.58;
			for (let k = 0; k < n; k++) crate(c, { x: h.x + k * cw, y: y - ch, w: cw - 2, h: ch });
			crate(c, {
				x: h.x + cw * 0.25,
				y: y - h.h,
				w: Math.min(cw, h.w * 0.6),
				h: h.h - ch
			});
		}
		c.restore();
		if (h === mine) hintText(c, 'HIDDEN', h.x + h.w / 2, y - h.h - 12, '#bfe8ff', 8);
	}
}

/** an alarm door's sign: red ALARM while shut (open ones keep the usual green OPEN) */
export function alarmDoorLook(s: StealthRun | null, b: { id: string; open: boolean }) {
	return s && !b.open && s.isAlarmDoor(b.id) ? { col: '#ff3b3b', sign: 'ALARM', field: '#ff4a3a' } : undefined;
}

/** the JAG SER DIG meter at the top of the screen; the alarm turns it into a flashing red banner with the doors' clock */
export function drawStealthHud(c: Ctx, s: StealthRun, VW: number, VH: number, t: number) {
	// under the level's hint banner at the top
	const w = 168,
		h = 9,
		x = VW / 2 - w / 2,
		y = 60;
	c.save();
	if (s.alarm !== null) {
		const blink = 0.5 + 0.5 * Math.sin(t * 9);
		// a red pulse round the edges of the screen
		const g = c.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.65);
		g.addColorStop(0, 'rgba(255,30,10,0)');
		g.addColorStop(1, `rgba(255,30,10,${0.16 + blink * 0.14})`);
		c.fillStyle = g;
		c.fillRect(0, 0, VW, VH);
	}
	c.fillStyle = 'rgba(8,10,10,0.6)';
	c.beginPath();
	c.roundRect(x - 3, y - 3, w + 6, h + 6, 5);
	c.fill();
	const k = s.alarm !== null ? 1 : s.meter;
	if (k > 0) {
		const g = c.createLinearGradient(x, 0, x + w, 0);
		g.addColorStop(0, '#ffd23a');
		g.addColorStop(0.6, '#ff8a2a');
		g.addColorStop(1, '#ff3a24');
		c.fillStyle = g;
		c.globalAlpha = s.seen || s.alarm !== null ? 1 : 0.7;
		c.beginPath();
		c.roundRect(x, y, w * k, h, 3);
		c.fill();
		c.globalAlpha = 1;
	}
	c.font = popupFont(9);
	c.textAlign = 'center';
	c.lineWidth = 3;
	c.strokeStyle = 'rgba(0,0,0,0.8)';
	const label = s.alarm !== null ? `ALARM · DOORS LOCKED ${s.doorsLeft}s` : 'JAG SER DIG';
	c.strokeText(label, VW / 2, y + h + 13);
	c.fillStyle = s.alarm !== null ? '#ff5a3a' : s.hidden ? '#bfe8ff' : s.meter > 0.6 ? '#ff8a5a' : '#f0e6cc';
	c.fillText(label, VW / 2, y + h + 13);
	c.restore();
}

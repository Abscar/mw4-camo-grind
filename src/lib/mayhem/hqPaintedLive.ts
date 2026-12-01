/**
 * The moving / changing bits drawn over a painted HQ room (roomPics.ts, 2026-12-01). The picture itself is the still
 * room; this file only puts back what moves or shows live data, at the spots where the painter put those things.
 * Spots are written in the GPT picture's own pixels (`P`: its size as delivered) and mapped onto the room, so a room
 * can be re-ordered at another size by changing only its `P`.
 */
import { CEILS, FLOORS, ROOM_BY_ID, roomW, type Room, type RoomId } from './hq.ts';
import type { HqDrawOpts } from './hqRender.ts';
import { WF_FONT } from './warfilm.ts';
import { liveLampGlow } from './roomFilm.ts';
import { roomPic } from './roomPics.ts';

type Ctx = CanvasRenderingContext2D;

/** the size each room's picture had when GPT delivered it (the spots below are in those pixels) */
const P: Partial<Record<RoomId, [number, number]>> = {
	barber: [1861, 845]
};

/** a picture pixel → world units in that room */
function at(id: RoomId, px: number, py: number): [number, number] {
	const r = ROOM_BY_ID.get(id)!;
	const [w, h] = P[id]!;
	const top = id === 'heli' ? -40 : CEILS[r.floor];
	return [r.x0 + (px / w) * roomW(r), top + (py / h) * (FLOORS[r.floor] - top)];
}
/** world units per picture pixel in that room */
function unit(id: RoomId): number {
	const r = ROOM_BY_ID.get(id)!;
	return roomW(r) / P[id]![0];
}

/** soft warm glows that breathe in turn (bulbs, LEDs) */
function bulbs(c: Ctx, pts: [number, number][], t: number, rad: number, rgb = '255,214,150', a = 0.45) {
	c.save();
	c.globalCompositeOperation = 'lighter';
	pts.forEach(([x, y], i) => {
		const k = 0.6 + 0.4 * Math.sin(t * 2 + i * 0.7);
		const g = c.createRadialGradient(x, y, 0, x, y, rad);
		g.addColorStop(0, `rgba(${rgb},${(a * k).toFixed(2)})`);
		g.addColorStop(1, `rgba(${rgb},0)`);
		c.fillStyle = g;
		c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
	});
	c.restore();
}
/** little four-point glints that come and go (bling, chrome) */
function glints(c: Ctx, pts: [number, number][], t: number) {
	pts.forEach(([x, y], i) => {
		const k = (Math.sin(t * 3 + i * 2) + 1) / 2;
		if (k < 0.6) return;
		c.strokeStyle = `rgba(255,240,210,${((k - 0.6) * 2.2).toFixed(2)})`;
		c.lineWidth = 0.7;
		c.beginPath();
		c.moveTo(x - 3, y);
		c.lineTo(x + 3, y);
		c.moveTo(x, y - 3);
		c.lineTo(x, y + 3);
		c.stroke();
	});
}

// ---------------------------------------------------------------------------------------------------------------------
// the Barbershop

function barber(c: Ctx, t: number) {
	const id = 'barber';
	const img = roomPic(id);
	if (!img) return;
	// the pole: the painted stripes roll upwards (two stripe turns of the picture, tiled and slid)
	const s = img.naturalWidth / P[id]![0];
	const tube = { x0: 150, x1: 210, y0: 277, y1: 540, period: 90 };
	const [tx0, ty0] = at(id, tube.x0, tube.y0);
	const [tx1, ty1] = at(id, tube.x1, tube.y1);
	const u = unit(id);
	const tileH = tube.period * 2 * u;
	const off = t > 0 ? (t * 9) % tileH : 0;
	c.save();
	c.beginPath();
	c.rect(tx0, ty0, tx1 - tx0, ty1 - ty0);
	c.clip();
	for (let y = ty0 - off; y < ty1; y += tileH) c.drawImage(img, tube.x0 * s, (tube.y0 + 20) * s, (tube.x1 - tube.x0) * s, tube.period * 2 * s, tx0, y, tx1 - tx0, tileH);
	c.restore();

	// the neon on the painted empty sign plate: scissors that snip, BARBER, and a flicker now and then
	const [sx, sy] = at(id, 574, 152);
	const flick = Math.sin(t * 23) > 0.96 ? 0.35 : 1;
	c.save();
	c.globalAlpha = flick;
	c.shadowColor = '#ff5a3a';
	c.shadowBlur = 7;
	c.strokeStyle = '#ff9a7a';
	c.lineWidth = 1.5;
	const snip = Math.abs(Math.sin(t * 3)) * 0.35;
	for (const k of [-1, 1]) {
		c.save();
		c.translate(sx - 40, sy - 2);
		c.rotate(k * (0.18 + snip));
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(22, 0);
		c.stroke();
		c.beginPath();
		c.arc(-5, 0, 3.6, 0, Math.PI * 2);
		c.stroke();
		c.restore();
	}
	c.shadowColor = '#4aa89a';
	c.fillStyle = '#d6f0e4';
	c.font = `700 14px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('BARBER', sx + 14, sy - 1);
	c.font = `700 8px ${WF_FONT}`;
	c.fillStyle = '#ffd890';
	c.shadowColor = '#ff9a2a';
	c.fillText('CUTS · DRIP · BLING', sx + 14, sy + 11);
	c.textAlign = 'left';
	c.restore();

	// the caged lamp, the mirror's bulbs breathing, the bling glinting
	const [lx, ly] = at(id, 88, 122);
	liveLampGlow(c, lx, ly, t, 36);
	const mirror: [number, number][] = [];
	for (const x of [853, 917, 981, 1046, 1111, 1176, 1240]) mirror.push(at(id, x, 148));
	for (const y of [248, 330, 412]) mirror.push(at(id, 829, y), at(id, 1263, y));
	bulbs(c, mirror, t, 6);
	glints(c, [at(id, 447, 640), at(id, 573, 640), at(id, 578, 742), at(id, 1110, 650)], t);
}

const ROOMS_LIVE: Partial<Record<RoomId, (c: Ctx, t: number, o: HqDrawOpts) => void>> = {
	barber
};

/** a painted room's live layer (rooms without an entry are just their picture) */
export function livePainted(c: Ctx, r: Room, t: number, o: HqDrawOpts) {
	ROOMS_LIVE[r.id]?.(c, t, o);
}

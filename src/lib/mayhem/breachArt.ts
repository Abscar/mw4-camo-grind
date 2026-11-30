/**
 * Abscars Madness: the breach special's pictures (breach.ts). All our own drawings:
 * - `drawBreachDoor`: the reinforced door that appears in the level with a charge and a 3-2-1 on it (world coords).
 * - `drawBreach`: the first-person room (back wall, floor, desks / crates / sofas, gunmen popping up, the hostage with
 *   a DON'T SHOOT tag), your own gun in the corner (its camo picture), tracers, the crosshair, slow motion and hits.
 * - `drawLootRush`: the vault minigame: loot raining, the bag, alarm bombs, the timer.
 * The two full-screen ones draw on a 480 × 270 picture stretched to the canvas (the same shape as the game's view),
 * so the hit test in breach.ts and the picture agree.
 */
import { BAG_Y, BH, BREACH_HP, BW, KICK_T, LOOT_T, STRIKES, targetBox, type BreachRoom, type LootRush, type Target } from './breach.ts';
import type { GunPic } from './painter.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, Arial Black, sans-serif';

/** the door that turns up in the level: steel, red hazard bands, a charge with a blinking light and a countdown */
export function drawBreachDoor(c: Ctx, x: number, foot: number, t: number, total: number) {
	const k = Math.min(1, t / 0.3);
	const h = 138, w = 46;
	c.save();
	c.globalAlpha = k;
	// frame
	c.fillStyle = '#15181b';
	c.fillRect(x - w / 2 - 6, foot - h - 8, w + 12, h + 8);
	const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
	g.addColorStop(0, '#4b5258');
	g.addColorStop(0.5, '#7d868c');
	g.addColorStop(1, '#3d4347');
	c.fillStyle = g;
	c.fillRect(x - w / 2, foot - h, w, h);
	// rivets + hazard band
	c.fillStyle = 'rgba(0,0,0,0.45)';
	for (let yy = foot - h + 10; yy < foot - 6; yy += 22) {
		c.fillRect(x - w / 2 + 4, yy, 3, 3);
		c.fillRect(x + w / 2 - 7, yy, 3, 3);
	}
	for (let i = 0; i < 6; i++) {
		c.fillStyle = i % 2 ? '#1a1a1a' : '#d8262c';
		c.fillRect(x - w / 2 + (i * w) / 6, foot - 58, w / 6, 10);
	}
	// the charge
	const blink = Math.floor(t * (t > total * 0.66 ? 10 : 4)) % 2 === 0;
	c.fillStyle = '#c9b48a';
	c.fillRect(x - 11, foot - 92, 22, 14);
	c.fillStyle = '#5a4a32';
	c.fillRect(x - 11, foot - 86, 22, 2);
	c.fillStyle = blink ? '#ff2a2a' : '#4a0a0a';
	c.beginPath();
	c.arc(x + 7, foot - 89, 2.2, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#2a2a2a';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x - 11, foot - 85);
	c.quadraticCurveTo(x - 22, foot - 70, x - 30, foot - 66);
	c.stroke();
	// the countdown
	const left = Math.max(1, Math.ceil(((total - t) / total) * 3));
	c.font = `800 26px ${FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#fff';
	c.shadowColor = '#ff2aa8';
	c.shadowBlur = 12;
	c.fillText(String(left), x, foot - h - 16);
	c.restore();
	// the last moment: white-out
	if (t > total - 0.18) {
		c.save();
		c.fillStyle = `rgba(255,250,235,${Math.min(1, (t - (total - 0.18)) / 0.18)})`;
		c.fillRect(x - 2000, foot - 2000, 4000, 4000);
		c.restore();
	}
}

const VEST = ['#4a5a36', '#34404e', '#5a4632', '#2e3036'];
const MASK = ['#1c1c1e', '#2c3024', '#3a2c22', '#1e2430'];
const INK = '#0a0b0d';
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
function rg(c: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
	const g = c.createRadialGradient(x, y, 0, x, y, r);
	for (const [o, col] of stops) g.addColorStop(o, col);
	return g;
}
function outlined(c: Ctx, s: string, x: number, y: number, size: number, fill: string | CanvasGradient, stroke = '#0a0508', lw = 3) {
	c.font = `900 ${size}px ${FONT}`;
	c.textAlign = 'center';
	c.lineJoin = 'round';
	c.lineWidth = lw;
	c.strokeStyle = stroke;
	c.strokeText(s, x, y);
	c.fillStyle = fill;
	c.fillText(s, x, y);
}

function gunman(c: Ctx, o: Target, t: number) {
	const b = targetBox(o);
	const s = b.s;
	const fall = o.dead ? Math.min(1, o.deadT / 0.45) : 0;
	c.save();
	// nothing below the floor line (a gunman ducking sinks behind the cover, not through the floor)
	c.beginPath();
	c.rect(b.cx - 80 * s, 0, 160 * s, b.foot + (fall ? 30 * s : 0));
	c.clip();
	c.translate(b.cx, b.top + 30 * s);
	if (fall) {
		c.rotate(fall * (o.id % 2 ? 0.9 : -0.9));
		c.translate(0, fall * 26 * s);
		c.globalAlpha = 1 - fall * 0.55;
	}
	c.translate(0, -30 * s);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	c.strokeStyle = INK;
	c.lineWidth = Math.max(0.6, 1 * s);
	const hr = b.headR;
	if (o.kind === 'hostage') {
		// a civilian: white shirt and a tie, hands up, scared
		c.fillStyle = lg(c, 0, 64 * s, 0, 104 * s, [[0, '#3e4660'], [1, '#262a3a']]);
		c.beginPath();
		c.roundRect(-12 * s, 62 * s, 11 * s, 42 * s, 3 * s);
		c.roundRect(1 * s, 62 * s, 11 * s, 42 * s, 3 * s);
		c.fill();
		c.stroke();
		const wave = Math.sin(t * 7 + o.id) * 3 * s;
		for (const sx of [-1, 1]) {
			const arm = () => {
				c.beginPath();
				c.moveTo(sx * 12 * s, 26 * s);
				c.lineTo(sx * 22 * s, 8 * s);
				c.lineTo(sx * 20 * s - sx * wave, -8 * s);
			};
			c.strokeStyle = INK;
			c.lineWidth = 7.5 * s;
			arm();
			c.stroke();
			c.strokeStyle = '#ecebe4';
			c.lineWidth = 5.5 * s;
			arm();
			c.stroke();
		}
		c.lineWidth = Math.max(0.6, 1 * s);
		c.strokeStyle = INK;
		c.fillStyle = lg(c, -14 * s, 0, 14 * s, 0, [[0, '#d0ccc2'], [0.45, '#f6f4ee'], [1, '#c4c0b6']]);
		c.beginPath();
		c.moveTo(-14 * s, 64 * s);
		c.lineTo(-14 * s, 24 * s);
		c.quadraticCurveTo(-13 * s, 18 * s, -6 * s, 18 * s);
		c.lineTo(6 * s, 18 * s);
		c.quadraticCurveTo(13 * s, 18 * s, 14 * s, 24 * s);
		c.lineTo(14 * s, 64 * s);
		c.closePath();
		c.fill();
		c.stroke();
		// collar + tie
		c.fillStyle = '#fff';
		c.beginPath();
		c.moveTo(-6 * s, 18 * s);
		c.lineTo(0, 25 * s);
		c.lineTo(-2 * s, 18 * s);
		c.moveTo(6 * s, 18 * s);
		c.lineTo(0, 25 * s);
		c.lineTo(2 * s, 18 * s);
		c.fill();
		c.fillStyle = '#b81e2a';
		c.beginPath();
		c.moveTo(-1.6 * s, 22 * s);
		c.lineTo(1.6 * s, 22 * s);
		c.lineTo(2.6 * s, 42 * s);
		c.lineTo(0, 46 * s);
		c.lineTo(-2.6 * s, 42 * s);
		c.closePath();
		c.fill();
		for (const sx of [-1, 1]) {
			c.fillStyle = '#e0ac80';
			c.beginPath();
			c.arc(sx * 20 * s - sx * wave, -10 * s, 4 * s, 0, Math.PI * 2);
			c.fill();
			c.stroke();
		}
		// head: wide eyes, open mouth
		c.fillStyle = lg(c, 0, 0, 0, hr * 2, [[0, '#f0c098'], [1, '#c8906a']]);
		c.beginPath();
		c.arc(0, hr, hr, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.fillStyle = '#4a2c18';
		c.beginPath();
		c.moveTo(-hr, hr * 0.9);
		c.quadraticCurveTo(-hr, -hr * 0.2, 0, -hr * 0.05);
		c.quadraticCurveTo(hr * 1.1, -hr * 0.1, hr, hr * 0.8);
		c.quadraticCurveTo(hr * 0.3, hr * 0.3, -hr, hr * 0.9);
		c.fill();
		c.fillStyle = '#fff';
		c.beginPath();
		c.arc(-hr * 0.38, hr * 1.02, hr * 0.22, 0, Math.PI * 2);
		c.arc(hr * 0.38, hr * 1.02, hr * 0.22, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#111';
		c.beginPath();
		c.arc(-hr * 0.38, hr * 1.04, hr * 0.1, 0, Math.PI * 2);
		c.arc(hr * 0.38, hr * 1.04, hr * 0.1, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#4a1010';
		c.beginPath();
		c.ellipse(0, hr * 1.55, hr * 0.2, hr * 0.26, 0, 0, Math.PI * 2);
		c.fill();
		if (!o.dead) {
			c.font = `900 ${Math.max(7, 8 * s)}px ${FONT}`;
			const tw = c.measureText("DON'T SHOOT").width + 8 * s;
			c.fillStyle = 'rgba(10,40,16,0.85)';
			c.strokeStyle = '#3bff6a';
			c.lineWidth = Math.max(0.6, 1 * s);
			c.beginPath();
			c.roundRect(-tw / 2, -30 * s, tw, 13 * s, 6 * s);
			c.fill();
			c.stroke();
			c.textAlign = 'center';
			c.fillStyle = '#7dff9a';
			c.fillText("DON'T SHOOT", 0, -20.5 * s);
		}
		c.restore();
		return;
	}
	const vest = VEST[o.tone % VEST.length];
	const aimY = (o.up >= 1 ? 36 : 40) * s;
	// legs with knee pads
	c.fillStyle = lg(c, 0, 62 * s, 0, 104 * s, [[0, '#2c3034'], [1, '#18191c']]);
	c.beginPath();
	c.roundRect(-12 * s, 62 * s, 10.5 * s, 42 * s, 3 * s);
	c.roundRect(1.5 * s, 62 * s, 10.5 * s, 42 * s, 3 * s);
	c.fill();
	c.stroke();
	c.fillStyle = '#121316';
	c.beginPath();
	c.roundRect(-12 * s, 78 * s, 10.5 * s, 7 * s, 2 * s);
	c.roundRect(1.5 * s, 78 * s, 10.5 * s, 7 * s, 2 * s);
	c.fill();
	// torso
	c.fillStyle = lg(c, -16 * s, 0, 16 * s, 0, [[0, '#24272c'], [0.5, '#3c4048'], [1, '#202328']]);
	c.beginPath();
	c.moveTo(-16 * s, 64 * s);
	c.lineTo(-17 * s, 26 * s);
	c.quadraticCurveTo(-15 * s, 18 * s, -6 * s, 18 * s);
	c.lineTo(6 * s, 18 * s);
	c.quadraticCurveTo(15 * s, 18 * s, 17 * s, 26 * s);
	c.lineTo(16 * s, 64 * s);
	c.closePath();
	c.fill();
	c.stroke();
	// plate carrier with pouches
	c.fillStyle = lg(c, 0, 24 * s, 0, 58 * s, [[0, vest], [1, '#1a1c16']]);
	c.beginPath();
	c.roundRect(-13 * s, 24 * s, 26 * s, 34 * s, 4 * s);
	c.fill();
	c.stroke();
	c.fillStyle = vest;
	c.fillRect(-11 * s, 18 * s, 5 * s, 7 * s);
	c.fillRect(6 * s, 18 * s, 5 * s, 7 * s);
	for (let i = 0; i < 3; i++) {
		c.fillStyle = lg(c, 0, 44 * s, 0, 54 * s, [[0, vest], [1, '#14160f']]);
		c.beginPath();
		c.roundRect((-11.5 + i * 8) * s, 44 * s, 7 * s, 10 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.strokeStyle = 'rgba(0,0,0,0.5)';
		c.beginPath();
		c.moveTo((-11.5 + i * 8) * s, 47 * s);
		c.lineTo((-4.5 + i * 8) * s, 47 * s);
		c.stroke();
		c.strokeStyle = INK;
	}
	// radio antenna
	c.strokeStyle = '#111';
	c.lineWidth = Math.max(0.5, 0.8 * s);
	c.beginPath();
	c.moveTo(-12 * s, 22 * s);
	c.lineTo(-15 * s, 4 * s);
	c.stroke();
	c.lineWidth = Math.max(0.6, 1 * s);
	c.strokeStyle = INK;
	// arms around the rifle
	c.fillStyle = '#2c3036';
	c.beginPath();
	c.moveTo(-17 * s, 28 * s);
	c.quadraticCurveTo(-18 * s, aimY + 4 * s, -8 * s, aimY + 4 * s);
	c.lineTo(-6 * s, aimY - 2 * s);
	c.quadraticCurveTo(-11 * s, aimY - 4 * s, -11 * s, 28 * s);
	c.closePath();
	c.fill();
	c.stroke();
	c.beginPath();
	c.moveTo(17 * s, 28 * s);
	c.quadraticCurveTo(18 * s, aimY + 6 * s, 9 * s, aimY + 6 * s);
	c.lineTo(7 * s, aimY);
	c.quadraticCurveTo(12 * s, aimY - 2 * s, 11 * s, 28 * s);
	c.closePath();
	c.fill();
	c.stroke();
	// the rifle pointed at you, foreshortened: handguard, optic, mag, the muzzle
	c.fillStyle = lg(c, 0, aimY - 6 * s, 0, aimY + 8 * s, [[0, '#2e3236'], [1, '#101113']]);
	c.beginPath();
	c.roundRect(-7 * s, aimY - 5 * s, 15 * s, 12 * s, 2 * s);
	c.fill();
	c.stroke();
	c.fillStyle = '#18191c';
	c.beginPath();
	c.roundRect(-3 * s, aimY - 10 * s, 7 * s, 5 * s, 1 * s);
	c.fill();
	c.stroke();
	c.fillStyle = '#ff3030';
	c.beginPath();
	c.arc(0.5 * s, aimY - 7.5 * s, 1.2 * s, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#16171a';
	c.beginPath();
	c.moveTo(-1 * s, aimY + 7 * s);
	c.lineTo(4 * s, aimY + 7 * s);
	c.lineTo(5 * s, aimY + 17 * s);
	c.lineTo(0, aimY + 17 * s);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = rg(c, 0.5 * s, aimY + 1 * s, 5 * s, [[0, '#000'], [0.6, '#0a0a0c'], [1, '#3a3e44']]);
	c.beginPath();
	c.arc(0.5 * s, aimY + 1 * s, 5 * s, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	// gloves
	c.fillStyle = '#141518';
	c.beginPath();
	c.arc(-7 * s, aimY + 3 * s, 3.4 * s, 0, Math.PI * 2);
	c.arc(8 * s, aimY + 5 * s, 3.4 * s, 0, Math.PI * 2);
	c.fill();
	// head: balaclava, an eye slit with red eyes, a helmet with a night-vision mount
	c.fillStyle = lg(c, 0, 0, 0, hr * 2, [[0, MASK[o.tone % MASK.length]], [1, '#0a0a0c']]);
	c.beginPath();
	c.arc(0, hr, hr, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = '#0a0a0c';
	c.beginPath();
	c.roundRect(-hr * 0.8, hr * 0.85, hr * 1.6, hr * 0.48, hr * 0.2);
	c.fill();
	for (const ex of [-0.38, 0.38]) {
		c.fillStyle = o.dead ? '#444' : rg(c, ex * hr, hr * 1.08, hr * 0.32, [[0, '#ffb0b0'], [0.4, '#ff2a2a'], [1, 'rgba(255,0,0,0)']]);
		c.beginPath();
		c.arc(ex * hr, hr * 1.08, hr * 0.32, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = lg(c, 0, -hr * 0.2, 0, hr, [[0, '#5a6444'], [1, '#2a3020']]);
	c.beginPath();
	c.moveTo(-hr * 1.12, hr * 0.85);
	c.bezierCurveTo(-hr * 1.15, -hr * 0.35, hr * 1.15, -hr * 0.35, hr * 1.12, hr * 0.85);
	c.lineTo(hr * 1.2, hr * 0.95);
	c.lineTo(-hr * 1.2, hr * 0.95);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#1a1c18';
	c.beginPath();
	c.roundRect(-hr * 0.3, hr * 0.05, hr * 0.6, hr * 0.35, hr * 0.08);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.beginPath();
	c.ellipse(-hr * 0.45, hr * 0.2, hr * 0.35, hr * 0.14, -0.4, 0, Math.PI * 2);
	c.fill();
	// muzzle flash
	if (o.flash > 0 && !o.dead) {
		const mx = 0.5 * s, my = aimY + 1 * s;
		c.fillStyle = rg(c, mx, my, 22 * s, [[0, 'rgba(255,255,230,0.95)'], [0.3, 'rgba(255,200,80,0.85)'], [1, 'rgba(255,120,20,0)']]);
		c.beginPath();
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2 + t * 20;
			const r = (i % 2 ? 7 : 20) * s;
			c.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
		}
		c.closePath();
		c.fill();
	}
	if (o.hitT > 0) {
		c.fillStyle = `rgba(200,20,30,${Math.min(1, o.hitT * 4)})`;
		for (let i = 0; i < 5; i++) {
			c.beginPath();
			c.arc((i - 2) * 4 * s, (o.headDead ? hr : 40 * s) + Math.sin(i * 2) * 4 * s, (6 - Math.abs(i - 2)) * s, 0, Math.PI * 2);
			c.fill();
		}
	}
	c.restore();
}

function cover(c: Ctx, o: Target) {
	if (o.cover === 'none') return;
	const b = targetBox(o);
	const s = b.s;
	const x0 = b.cx - b.coverHalfW, w = b.coverHalfW * 2, top = b.coverTop, hh = b.foot - b.coverTop;
	c.lineJoin = 'round';
	c.strokeStyle = INK;
	c.lineWidth = Math.max(0.6, 1 * s);
	// a soft shadow on the floor
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(b.cx, b.foot, w * 0.6, 4 * s, 0, 0, Math.PI * 2);
	c.fill();
	if (o.cover === 'desk') {
		// a monitor and a mug on top
		c.fillStyle = '#16181c';
		c.fillRect(x0 + w * 0.18 + 7 * s, top - 4 * s, 6 * s, 4 * s);
		c.beginPath();
		c.roundRect(x0 + w * 0.1, top - 19 * s, 22 * s, 15 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, top - 17 * s, 0, top - 6 * s, [[0, '#4a9ae0'], [1, '#1a4a8a']]);
		c.fillRect(x0 + w * 0.1 + 2 * s, top - 17 * s, 18 * s, 11 * s);
		c.fillStyle = 'rgba(255,255,255,0.25)';
		for (let i = 0; i < 3; i++) c.fillRect(x0 + w * 0.1 + 4 * s, top - 15 * s + i * 3 * s, (8 + i * 3) * s, 1 * s);
		c.fillStyle = '#e8e4da';
		c.beginPath();
		c.roundRect(x0 + w * 0.72, top - 7 * s, 5 * s, 7 * s, 1 * s);
		c.fill();
		c.stroke();
		// the top slab + the body with drawers
		c.fillStyle = lg(c, 0, top, 0, top + 7 * s, [[0, '#8a6a48'], [1, '#5a4430']]);
		c.beginPath();
		c.roundRect(x0, top, w, 7 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, top + 7 * s, 0, b.foot, [[0, '#5a4430'], [1, '#3a2a1e']]);
		c.fillRect(x0 + 3 * s, top + 7 * s, w - 6 * s, hh - 7 * s);
		c.strokeRect(x0 + 3 * s, top + 7 * s, w - 6 * s, hh - 7 * s);
		for (let i = 0; i < 3; i++) {
			const dy = top + 10 * s + i * ((hh - 13 * s) / 3);
			c.strokeStyle = 'rgba(0,0,0,0.45)';
			c.strokeRect(x0 + w * 0.56, dy, w * 0.36, (hh - 16 * s) / 3);
			c.fillStyle = '#c9a46a';
			c.fillRect(x0 + w * 0.7, dy + 3 * s, w * 0.08, 1.5 * s);
		}
		c.strokeStyle = INK;
	} else if (o.cover === 'crate') {
		const planks = 3;
		for (let i = 0; i < planks; i++) {
			const py = top + (hh / planks) * i;
			c.fillStyle = lg(c, 0, py, 0, py + hh / planks, i % 2 ? [[0, '#9a7444'], [1, '#6a4c28']] : [[0, '#a87e4a'], [1, '#76542e']]);
			c.fillRect(x0, py, w, hh / planks);
			c.fillStyle = 'rgba(0,0,0,0.4)';
			c.fillRect(x0, py + hh / planks - 1 * s, w, 1 * s);
		}
		c.strokeStyle = '#4a3218';
		c.lineWidth = 4 * s;
		c.beginPath();
		c.moveTo(x0 + 4 * s, top + 4 * s);
		c.lineTo(x0 + w - 4 * s, b.foot - 4 * s);
		c.stroke();
		c.strokeStyle = 'rgba(255,220,160,0.25)';
		c.lineWidth = 1 * s;
		c.stroke();
		c.strokeStyle = INK;
		c.lineWidth = Math.max(0.6, 1 * s);
		c.strokeRect(x0, top, w, hh);
		c.fillStyle = '#5a5e66';
		for (const [cx, cy] of [[x0, top], [x0 + w - 6 * s, top], [x0, b.foot - 6 * s], [x0 + w - 6 * s, b.foot - 6 * s]]) c.fillRect(cx, cy, 6 * s, 6 * s);
		c.fillStyle = 'rgba(30,14,4,0.4)';
		c.font = `900 ${Math.max(4, 6 * s)}px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('FRAGILE', b.cx, top + hh * 0.36);
	} else {
		c.fillStyle = lg(c, 0, top, 0, b.foot, [[0, '#8a3444'], [1, '#4a1420']]);
		c.beginPath();
		c.roundRect(x0, top + 6 * s, w, hh - 6 * s, 6 * s);
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, top + 22 * s, 0, b.foot, [[0, '#a8445a'], [1, '#5a1a2a']]);
		c.beginPath();
		c.roundRect(x0 + 6 * s, top + 22 * s, w - 12 * s, hh - 24 * s, 4 * s);
		c.fill();
		c.stroke();
		for (const ax of [x0 - 5 * s, x0 + w - 7 * s]) {
			c.fillStyle = lg(c, ax, 0, ax + 12 * s, 0, [[0, '#6a2232'], [0.5, '#9a3a4e'], [1, '#5a1a2a']]);
			c.beginPath();
			c.roundRect(ax, top, 12 * s, hh, 5 * s);
			c.fill();
			c.stroke();
		}
		c.fillStyle = 'rgba(0,0,0,0.35)';
		for (let i = 1; i < 4; i++) {
			c.beginPath();
			c.arc(x0 + (w * i) / 4, top + 14 * s, 1.2 * s, 0, Math.PI * 2);
			c.fill();
		}
	}
}

/** the room around the targets: ceiling lights, side walls, the back wall with lit blinds, a tiled floor */
function room(c: Ctx, t: number) {
	const vx = BW / 2, back = { x0: 78, x1: 402, y0: 34, y1: 160 };
	// ceiling with tiles and two light panels
	c.fillStyle = lg(c, 0, 0, 0, back.y0, [[0, '#121418'], [1, '#22252b']]);
	c.fillRect(0, 0, BW, back.y0 + 1);
	c.strokeStyle = 'rgba(255,255,255,0.05)';
	c.lineWidth = 1;
	c.beginPath();
	for (let i = -4; i <= 4; i++) (c.moveTo(vx + i * 40, back.y0), c.lineTo(vx + i * 120, 0));
	for (const y of [12, 24]) (c.moveTo(0, y), c.lineTo(BW, y));
	c.stroke();
	for (const lx of [-1, 1]) {
		c.fillStyle = 'rgba(230,240,255,0.85)';
		c.beginPath();
		c.moveTo(vx + lx * 70, 22);
		c.lineTo(vx + lx * 130, 22);
		c.lineTo(vx + lx * 150, 10);
		c.lineTo(vx + lx * 80, 10);
		c.closePath();
		c.fill();
	}
	// side walls with seams, a picture left, an extinguisher right
	c.fillStyle = lg(c, 0, 0, back.x0, 0, [[0, '#1e2126'], [1, '#353941']]);
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(back.x0, back.y0);
	c.lineTo(back.x0, back.y1);
	c.lineTo(0, BH);
	c.fill();
	c.fillStyle = lg(c, BW, 0, back.x1, 0, [[0, '#1e2126'], [1, '#353941']]);
	c.beginPath();
	c.moveTo(BW, 0);
	c.lineTo(back.x1, back.y0);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	for (const k of [0.3, 0.62]) {
		c.moveTo(back.x0 * k, back.y0 * k);
		c.lineTo(back.x0 * k, BH - (BH - back.y1) * k);
		c.moveTo(BW - (BW - back.x1) * k, back.y0 * k);
		c.lineTo(BW - (BW - back.x1) * k, BH - (BH - back.y1) * k);
	}
	c.stroke();
	c.fillStyle = '#6a4a2a';
	c.beginPath();
	c.moveTo(22, 52);
	c.lineTo(50, 60);
	c.lineTo(50, 100);
	c.lineTo(22, 102);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 24, 56, 48, 98, [[0, '#2a6a8a'], [1, '#d08a4a']]);
	c.beginPath();
	c.moveTo(25, 56);
	c.lineTo(47, 62);
	c.lineTo(47, 97);
	c.lineTo(25, 99);
	c.closePath();
	c.fill();
	c.fillStyle = lg(c, 444, 0, 454, 0, [[0, '#a8101e'], [0.5, '#ff4a4a'], [1, '#8a0a14']]);
	c.beginPath();
	c.roundRect(442, 120, 12, 30, 4);
	c.fill();
	c.fillStyle = '#1a1a1a';
	c.fillRect(444, 114, 8, 7);
	// the floor: tiles going into the distance with a sheen
	c.fillStyle = lg(c, 0, back.y1, 0, BH, [[0, '#3a332c'], [1, '#5a4a3a']]);
	c.beginPath();
	c.moveTo(back.x0, back.y1);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.lineTo(0, BH);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.32)';
	c.beginPath();
	for (let i = -6; i <= 6; i++) (c.moveTo(vx + i * 27, back.y1), c.lineTo(vx + i * 80, BH));
	for (const y of [172, 190, 214, 246]) (c.moveTo(0, y), c.lineTo(BW, y));
	c.stroke();
	c.fillStyle = rg(c, vx, 210, 160, [[0, 'rgba(255,240,210,0.12)'], [1, 'rgba(255,240,210,0)']]);
	c.fillRect(0, back.y1, BW, BH - back.y1);
	// the back wall: panels, a baseboard, two windows with lit blinds, the sign, a clock
	c.fillStyle = lg(c, 0, back.y0, 0, back.y1, [[0, '#4e535c'], [1, '#3a3e46']]);
	c.fillRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
	c.strokeStyle = 'rgba(0,0,0,0.18)';
	c.beginPath();
	for (let x = back.x0 + 54; x < back.x1; x += 54) (c.moveTo(x, back.y0), c.lineTo(x, back.y1));
	c.stroke();
	c.fillStyle = '#22252a';
	c.fillRect(back.x0, back.y1 - 6, back.x1 - back.x0, 6);
	for (const wx of [104, 300]) {
		c.fillStyle = '#2a2e36';
		c.fillRect(wx - 3, 51, 82, 56);
		c.fillStyle = lg(c, 0, 54, 0, 104, [[0, '#2a4a8a'], [1, '#0e1a36']]);
		c.fillRect(wx, 54, 76, 50);
		for (let y = 55; y < 104; y += 4) {
			c.fillStyle = 'rgba(220,226,236,0.75)';
			c.fillRect(wx, y, 76, 2.2);
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(wx, y + 2.2, 76, 0.6);
		}
		c.strokeStyle = '#8a8e96';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(wx + 20, 52);
		c.lineTo(wx + 20, 104);
		c.moveTo(wx + 56, 52);
		c.lineTo(wx + 56, 104);
		c.stroke();
	}
	c.fillStyle = '#7a0e14';
	c.beginPath();
	c.roundRect(211, 57, 58, 24, 2);
	c.fill();
	c.fillStyle = lg(c, 0, 59, 0, 79, [[0, '#ff4a4a'], [1, '#c41a1e']]);
	c.beginPath();
	c.roundRect(213, 59, 54, 20, 2);
	c.fill();
	c.fillStyle = '#ddd';
	for (const [bx, by] of [[216, 62], [264, 62], [216, 76], [264, 76]]) c.fillRect(bx - 0.8, by - 0.8, 1.6, 1.6);
	outlined(c, 'NO ENTRY', 240, 73, 10, '#fff', '#5a0408', 2);
	c.fillStyle = '#e8e8ec';
	c.beginPath();
	c.arc(240, 118, 9, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#1a1a1e';
	c.lineWidth = 1.5;
	c.stroke();
	c.beginPath();
	c.moveTo(240, 118);
	c.lineTo(240, 112);
	c.moveTo(240, 118);
	c.lineTo(244, 120);
	c.stroke();
	// a hanging lamp, swinging after the blast, with its cone of light
	const sw = Math.sin(t * 3) * 0.25 * Math.max(0, 1 - t / 6);
	c.save();
	c.translate(240, 0);
	c.rotate(sw);
	c.globalCompositeOperation = 'lighter';
	c.fillStyle = lg(c, 0, 28, 0, 170, [[0, 'rgba(255,230,170,0.18)'], [1, 'rgba(255,230,170,0)']]);
	c.beginPath();
	c.moveTo(-10, 30);
	c.lineTo(10, 30);
	c.lineTo(70, 170);
	c.lineTo(-70, 170);
	c.closePath();
	c.fill();
	c.globalCompositeOperation = 'source-over';
	c.strokeStyle = '#111';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0, 22);
	c.stroke();
	c.fillStyle = lg(c, -12, 0, 12, 0, [[0, '#1a1a1a'], [0.5, '#4a4a4e'], [1, '#1a1a1a']]);
	c.beginPath();
	c.moveTo(-12, 30);
	c.lineTo(12, 30);
	c.lineTo(5, 22);
	c.lineTo(-5, 22);
	c.fill();
	c.fillStyle = '#fff6d0';
	c.beginPath();
	c.ellipse(0, 30, 6, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	c.fillStyle = rg(c, 240, 40, 220, [[0, 'rgba(255,230,170,0.2)'], [1, 'rgba(255,230,170,0)']]);
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = rg(c, BW / 2, BH / 2, 300, [[0.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.5)']]);
	c.fillRect(0, 0, BW, BH);
}

/** your gun in the bottom right corner (the camo picture when there is one), kicking back as it fires */
function myGun(c: Ctx, room: BreachRoom, pic: GunPic | null) {
	const kick = room.recoil * 7;
	const bob = Math.sin(room.t * 2.2) * 1.5;
	// it leans toward where you aim
	const lean = (room.ax - 0.5) * 0.25;
	c.save();
	c.translate(372 + (room.ax - 0.5) * 30 + kick * 0.6, 250 + kick + bob);
	c.rotate(-0.32 + lean);
	if (pic) {
		const sc = 150 / pic.w;
		c.drawImage(pic.img, -pic.px * sc, -pic.py * sc, pic.w * sc, pic.h * sc);
	} else {
		c.fillStyle = '#1c1f22';
		c.fillRect(-40, -12, 150, 18);
		c.fillRect(-60, -8, 30, 26);
		c.fillRect(10, 6, 14, 26);
		c.fillStyle = '#2c3034';
		c.fillRect(-20, -18, 60, 8);
	}
	// a gloved hand on the grip
	c.fillStyle = '#1a1c1e';
	c.beginPath();
	c.ellipse(4, 10, 13, 9, 0.3, 0, Math.PI * 2);
	c.fill();
	c.restore();
	// muzzle flash at the end of the barrel
	if (room.recoil > 0.6) {
		const mx = 372 + (room.ax - 0.5) * 30 - 118, my = 214;
		c.fillStyle = rg(c, mx, my, 16, [[0, `rgba(255,255,230,${room.recoil})`], [0.4, `rgba(255,200,90,${room.recoil * 0.8})`], [1, 'rgba(255,140,40,0)']]);
		c.beginPath();
		c.arc(mx, my, 12 + Math.random() * 5, 0, Math.PI * 2);
		c.fill();
	}
}

/** the door blowing in: a fireball, steel shards flying at you, smoke, then white */
function doorBlast(c: Ctx, k: number) {
	room(c, 0);
	c.fillStyle = rg(c, BW / 2, BH / 2, 60 + k * 260, [[0, `rgba(255,255,230,${1 - k * 0.5})`], [0.25, `rgba(255,180,60,${0.9 - k * 0.5})`], [0.6, `rgba(200,60,10,${0.6 - k * 0.5})`], [1, 'rgba(60,20,10,0)']]);
	c.fillRect(0, 0, BW, BH);
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2 + 0.3;
		const d = k * (180 + (i % 3) * 50);
		const sc = 0.5 + k * 2.2;
		c.save();
		c.translate(BW / 2 + Math.cos(a) * d, BH / 2 + Math.sin(a) * d * 0.7);
		c.rotate(k * (i % 2 ? 3.2 : -2.6) + i);
		c.scale(sc, sc);
		c.fillStyle = lg(c, -20, -16, 20, 16, [[0, '#9aa2aa'], [0.5, '#5d666d'], [1, '#2a3036']]);
		c.strokeStyle = '#121418';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(-22, -14);
		c.lineTo(18, -18);
		c.lineTo(24, 4);
		c.lineTo(6, 16);
		c.lineTo(-18, 12);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = '#2a2e34';
		for (const [rx, ry] of [[-14, -8], [10, -11], [12, 6]]) {
			c.beginPath();
			c.arc(rx, ry, 1.6, 0, Math.PI * 2);
			c.fill();
		}
		c.fillStyle = 'rgba(255,140,40,0.6)';
		c.fillRect(16, -16, 6, 3);
		c.restore();
	}
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		const d = 30 + k * 160;
		c.fillStyle = `rgba(70,64,60,${0.55 * (1 - k)})`;
		c.beginPath();
		c.arc(BW / 2 + Math.cos(a) * d, BH / 2 + Math.sin(a) * d * 0.6, 26 + k * 40, 0, Math.PI * 2);
		c.fill();
	}
	c.strokeStyle = `rgba(255,220,120,${1 - k})`;
	c.lineWidth = 1.5;
	c.beginPath();
	for (let i = 0; i < 18; i++) {
		const a = (i / 18) * Math.PI * 2 + 0.17;
		const r0 = 20 + k * 200, r1 = r0 + 18;
		c.moveTo(BW / 2 + Math.cos(a) * r0, BH / 2 + Math.sin(a) * r0);
		c.lineTo(BW / 2 + Math.cos(a) * r1, BH / 2 + Math.sin(a) * r1);
	}
	c.stroke();
	c.fillStyle = `rgba(255,250,235,${Math.max(0, 1 - k * 1.4)})`;
	c.fillRect(0, 0, BW, BH);
}

/** a little skull for the enemies-left row */
function skullIcon(c: Ctx, x: number, y: number, alive: boolean) {
	c.fillStyle = alive ? '#ff4a4a' : 'rgba(255,255,255,0.22)';
	c.beginPath();
	c.arc(x, y - 1, 4, 0, Math.PI * 2);
	c.fill();
	c.fillRect(x - 2.5, y + 1.5, 5, 3);
	c.fillStyle = alive ? '#2a0406' : 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.arc(x - 1.6, y - 1, 1.1, 0, Math.PI * 2);
	c.arc(x + 1.6, y - 1, 1.1, 0, Math.PI * 2);
	c.fill();
}

function pill(c: Ctx, x: number, y: number, w: number, h: number, edge = 'rgba(255,255,255,0.15)') {
	c.fillStyle = 'rgba(8,8,12,0.78)';
	c.strokeStyle = edge;
	c.lineWidth = 1;
	c.beginPath();
	c.roundRect(x, y, w, h, h / 2);
	c.fill();
	c.stroke();
}

export function drawBreach(c: Ctx, r: BreachRoom, pw: number, ph: number, pic: GunPic | null, shake: boolean) {
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#000';
	c.fillRect(0, 0, pw, ph);
	const hurtShake = shake && r.hurtT > 0 ? r.hurtT * 10 : 0;
	const ox = hurtShake ? (Math.random() - 0.5) * hurtShake : 0, oy = hurtShake ? (Math.random() - 0.5) * hurtShake : 0;
	c.setTransform(pw / BW, 0, 0, ph / BH, (ox * pw) / BW, (oy * ph) / BH);

	if (r.t < KICK_T) {
		doorBlast(c, r.t / KICK_T);
		return;
	}
	room(c, r.t);
	// the dead lie behind their cover
	for (const row of [0, 1, 2] as const) {
		const inRow = r.targets.filter((o) => o.row === row);
		for (const o of inRow) gunman(c, o, r.t);
		for (const o of inRow) cover(c, o);
	}
	// shots: a tracer from your muzzle, a spark or blood where it lands
	for (const s of r.shots) {
		const a = 1 - s.t / 0.25;
		if (s.t < 0.06) {
			c.strokeStyle = `rgba(255,240,170,${a})`;
			c.lineWidth = 1.5;
			c.beginPath();
			c.moveTo(372 + (r.ax - 0.5) * 30 - 118, 214);
			c.lineTo(s.x, s.y);
			c.stroke();
		}
		const blood = s.hit === 'head' || s.hit === 'body';
		c.fillStyle = blood ? `rgba(200,20,30,${a})` : `rgba(255,220,120,${a})`;
		for (let i = 0; i < (blood ? 4 : 3); i++) {
			const ang = i * 2.1 + s.x;
			c.beginPath();
			c.arc(s.x + Math.cos(ang) * s.t * 30, s.y + Math.sin(ang) * s.t * 30, (blood ? 2.4 : 1.4) * (1 - s.t * 2), 0, Math.PI * 2);
			c.fill();
		}
		if (s.hit === 'wall' || s.hit === 'cover') {
			c.fillStyle = 'rgba(20,16,12,0.7)';
			c.beginPath();
			c.arc(s.x, s.y, 1.6, 0, Math.PI * 2);
			c.fill();
		}
	}
	myGun(c, r, pic);

	// slow motion: a cold tint and a label
	if (r.slow) {
		c.fillStyle = 'rgba(40,90,160,0.16)';
		c.fillRect(0, 0, BW, BH);
		pill(c, 10, 30, 62, 14, 'rgba(140,200,255,0.6)');
		c.fillStyle = '#b8e0ff';
		c.font = `900 8px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('SLOW-MO', 41, 40);
	}
	// hit: red edges
	const hurt = r.hurtT / 0.35;
	const low = 1 - r.hp / BREACH_HP;
	if (hurt > 0 || low > 0.5) {
		const v = c.createRadialGradient(BW / 2, BH / 2, 90, BW / 2, BH / 2, 280);
		v.addColorStop(0, 'rgba(200,0,0,0)');
		v.addColorStop(1, `rgba(200,0,0,${Math.min(0.75, hurt * 0.6 + Math.max(0, low - 0.5) * 0.6)})`);
		c.fillStyle = v;
		c.fillRect(0, 0, BW, BH);
	}

	// crosshair: four ticks, a ring, a red dot
	const cx = r.ax * BW, cy = r.ay * BH;
	c.strokeStyle = 'rgba(0,0,0,0.6)';
	c.lineWidth = 2.6;
	c.beginPath();
	for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) (c.moveTo(cx + dx * 4, cy + dy * 4), c.lineTo(cx + dx * 10, cy + dy * 10));
	c.stroke();
	c.strokeStyle = 'rgba(255,255,255,0.95)';
	c.lineWidth = 1.2;
	c.stroke();
	c.strokeStyle = 'rgba(255,255,255,0.35)';
	c.beginPath();
	c.arc(cx, cy, 7, 0, Math.PI * 2);
	c.stroke();
	c.fillStyle = '#ff2a3a';
	c.beginPath();
	c.arc(cx, cy, 1.5, 0, Math.PI * 2);
	c.fill();

	// HUD: the enemies left as skulls, your breach health
	const foes = r.targets.filter((o) => o.kind === 'enemy');
	pill(c, 10, 9, 62 + foes.length * 11, 16, 'rgba(255,42,168,0.6)');
	c.fillStyle = '#ff4ab8';
	c.font = `900 9px ${FONT}`;
	c.textAlign = 'left';
	c.fillText('BREACH', 18, 20.5);
	foes.forEach((o, i) => skullIcon(c, 68 + i * 11, 17, !o.dead));
	pill(c, 10, BH - 22, 126, 14);
	c.fillStyle = '#ff4a5a';
	c.fillRect(17, BH - 17.5, 6, 2);
	c.fillRect(19, BH - 19.5, 2, 6);
	c.fillStyle = 'rgba(255,255,255,0.1)';
	c.beginPath();
	c.roundRect(28, BH - 18.5, 102, 6, 3);
	c.fill();
	c.fillStyle = r.hp > 40 ? lg(c, 28, 0, 130, 0, [[0, '#2fae4a'], [1, '#7dff8a']]) : lg(c, 28, 0, 130, 0, [[0, '#a81a1a'], [1, '#ff5a5a']]);
	c.beginPath();
	c.roundRect(28, BH - 18.5, Math.max(3, 102 * Math.min(1, r.hp / BREACH_HP)), 6, 3);
	c.fill();
	if (r.t < KICK_T + 1.6 && !r.cleared && !r.failed) {
		const a = Math.min(1, (KICK_T + 1.6 - r.t) * 2);
		c.globalAlpha = a;
		pill(c, 180, 18, 120, 18, 'rgba(255,214,58,0.6)');
		c.fillStyle = '#fff4d0';
		c.font = `900 10px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('SHOOT THEM ALL!', 240, 31);
		c.globalAlpha = 1;
	}
	if (r.cleared || r.failed) {
		const head = r.hostageHit ? 'HOSTAGE DOWN!' : r.failed ? 'BREACH FAILED' : 'ROOM CLEAR';
		c.save();
		c.translate(240, BH / 2 - 6);
		c.rotate(-0.04);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.beginPath();
		c.moveTo(-150, -18);
		c.lineTo(154, -20);
		c.lineTo(150, r.cleared ? 30 : 20);
		c.lineTo(-154, r.cleared ? 28 : 18);
		c.closePath();
		c.fill();
		c.fillStyle = r.failed ? lg(c, 0, -22, 0, 20, [[0, '#ff7a7a'], [1, '#a81a1a']]) : lg(c, 0, -22, 0, 26, [[0, '#ff7ad8'], [1, '#a8106a']]);
		c.beginPath();
		c.moveTo(-154, -22);
		c.lineTo(150, -24);
		c.lineTo(154, r.cleared ? 24 : 14);
		c.lineTo(-150, r.cleared ? 22 : 12);
		c.closePath();
		c.fill();
		c.strokeStyle = '#0a0508';
		c.lineWidth = 2;
		c.stroke();
		outlined(c, head, 0, r.cleared ? 2 : 5, 21, '#fff', '#0a0508', 4.5);
		if (r.cleared) outlined(c, `${r.kills} DOWN · ${r.heads} HEADSHOTS · +$${r.cash}`, 0, 17, 8.5, '#ffe27a', '#0a0508', 2.5);
		c.restore();
	}
}

// ===================== loot rush (redrawn 2026-11-29) =====================
// A steel vault: riveted wall panels, deposit boxes on the sides, the open round vault door with its spoke wheel,
// shelves of gold bars and cash bundles, a grate floor, a light from above. Gold bars in 3D, cash bundles with a
// band, alarm bombs with a flashing dome, a canvas sack with a rope, red beacons when an alarm goes off.

function goldBar(c: Ctx, x: number, y: number, rot: number, s = 1) {
	c.save();
	c.translate(x, y);
	c.rotate(rot);
	c.scale(s, s);
	c.strokeStyle = '#5a3a06';
	c.lineWidth = 0.8;
	c.lineJoin = 'round';
	c.fillStyle = lg(c, 0, -7, 0, 6, [[0, '#ffe98a'], [1, '#d8a020']]);
	c.beginPath();
	c.moveTo(-9, -6);
	c.lineTo(9, -6);
	c.lineTo(13, 0);
	c.lineTo(-13, 0);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = lg(c, 0, 0, 0, 6, [[0, '#d8a020'], [1, '#8a5a0a']]);
	c.beginPath();
	c.rect(-13, 0, 26, 6);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.6)';
	c.fillRect(-7, -5, 9, 1.2);
	c.restore();
}

function cashBundle(c: Ctx, x: number, y: number, rot: number) {
	c.save();
	c.translate(x, y);
	c.rotate(rot);
	c.lineJoin = 'round';
	for (let i = 2; i >= 0; i--) {
		c.fillStyle = lg(c, 0, -6 + i, 0, 6 + i, [[0, '#6fd47a'], [1, '#2a7a34']]);
		c.strokeStyle = '#103a16';
		c.lineWidth = 0.8;
		c.beginPath();
		c.roundRect(-12, -6 + i * 1.6, 24, 12, 1.5);
		c.fill();
		c.stroke();
	}
	c.fillStyle = '#dcf7cc';
	c.beginPath();
	c.ellipse(3, 0, 4.5, 4, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#1a5a22';
	c.font = `900 7px ${FONT}`;
	c.textAlign = 'center';
	c.fillText('$', 3, 2.6);
	c.fillStyle = lg(c, -8, 0, -4, 0, [[0, '#ffe27a'], [1, '#c48a10']]);
	c.fillRect(-8, -6, 4, 12);
	c.restore();
}

function alarmBomb(c: Ctx, x: number, y: number, t: number) {
	const on = Math.floor(t * 8) % 2 === 0;
	if (on) {
		c.fillStyle = rg(c, x, y - 7, 18, [[0, 'rgba(255,40,40,0.45)'], [1, 'rgba(255,40,40,0)']]);
		c.fillRect(x - 18, y - 25, 36, 36);
	}
	c.strokeStyle = '#000';
	c.lineWidth = 0.8;
	c.fillStyle = rg(c, x - 3, y - 2, 12, [[0, '#6a6a76'], [0.4, '#2a2a32'], [1, '#08080a']]);
	c.beginPath();
	c.arc(x, y, 9, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = on ? rg(c, x - 1, y - 9, 6, [[0, '#ffb0b0'], [0.5, '#ff2a2a'], [1, '#8a0a0a']]) : '#5a0a0a';
	c.beginPath();
	c.arc(x, y - 7, 5, Math.PI, 0);
	c.fill();
	c.stroke();
	c.strokeStyle = '#8a8e96';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x + 5, y - 5);
	c.lineTo(x + 9, y - 13);
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.35)';
	c.beginPath();
	c.ellipse(x - 3.5, y - 1, 2.6, 1.6, -0.6, 0, Math.PI * 2);
	c.fill();
}

function vault(c: Ctx, t: number) {
	c.fillStyle = lg(c, 0, 0, 0, BH, [[0, '#2e343c'], [1, '#14171b']]);
	c.fillRect(0, 0, BW, BH);
	// riveted panels
	for (let x = 0; x < BW; x += 48) {
		c.fillStyle = lg(c, x, 0, x + 48, 0, [[0, 'rgba(255,255,255,0.05)'], [0.5, 'rgba(255,255,255,0.02)'], [1, 'rgba(0,0,0,0.15)']]);
		c.fillRect(x, 0, 48, BH);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.fillRect(x + 47, 0, 1.2, BH);
		c.fillStyle = 'rgba(255,255,255,0.18)';
		for (let y = 8; y < BH; y += 30) {
			c.beginPath();
			c.arc(x + 5, y, 1.1, 0, Math.PI * 2);
			c.arc(x + 43, y, 1.1, 0, Math.PI * 2);
			c.fill();
		}
	}
	// deposit boxes on both sides
	for (const x0 of [0, 400]) {
		for (let i = 0; i < 4; i++)
			for (let j = 0; j < 7; j++) {
				const bx = x0 + 4 + i * 19, by = 40 + j * 22;
				c.fillStyle = lg(c, 0, by, 0, by + 20, [[0, '#8a7a5a'], [1, '#5a4a32']]);
				c.fillRect(bx, by, 17, 20);
				c.strokeStyle = 'rgba(0,0,0,0.5)';
				c.lineWidth = 0.8;
				c.strokeRect(bx, by, 17, 20);
				c.fillStyle = '#2a2418';
				c.beginPath();
				c.arc(bx + 12, by + 10, 1.6, 0, Math.PI * 2);
				c.fill();
			}
	}
	// the open round vault door behind
	const cx = BW / 2, cy = 112;
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.arc(cx + 4, cy + 6, 80, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = rg(c, cx - 25, cy - 25, 110, [[0, '#a8aeb6'], [0.6, '#5d646c'], [1, '#2a2e34']]);
	c.beginPath();
	c.arc(cx, cy, 78, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#c8ccd4';
	for (let i = 0; i < 24; i++) {
		const a = (i / 24) * Math.PI * 2;
		c.beginPath();
		c.arc(cx + Math.cos(a) * 71, cy + Math.sin(a) * 71, 2.4, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = rg(c, cx - 15, cy - 15, 70, [[0, '#8a9098'], [1, '#3a4048']]);
	c.beginPath();
	c.arc(cx, cy, 60, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.45)';
	c.lineWidth = 1.5;
	for (const r of [48, 36]) {
		c.beginPath();
		c.arc(cx, cy, r, 0, Math.PI * 2);
		c.stroke();
	}
	// the spoke wheel, turning slowly
	c.save();
	c.translate(cx, cy);
	c.rotate(t * 0.3);
	for (let i = 0; i < 6; i++) {
		c.rotate(Math.PI / 3);
		c.strokeStyle = '#14161a';
		c.lineWidth = 6;
		c.lineCap = 'round';
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(34, 0);
		c.stroke();
		c.strokeStyle = '#d8dce4';
		c.lineWidth = 3.4;
		c.stroke();
		c.fillStyle = '#f2f4f8';
		c.beginPath();
		c.arc(34, 0, 3.6, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = rg(c, -3, -3, 12, [[0, '#fff'], [1, '#6a6e78']]);
	c.beginPath();
	c.arc(0, 0, 9, 0, Math.PI * 2);
	c.fill();
	c.restore();
	c.lineCap = 'butt';
	// shelves of gold and cash
	for (const sx of [84, 316]) {
		for (const sy of [70, 130]) {
			c.fillStyle = lg(c, 0, sy, 0, sy + 5, [[0, '#9aa0a8'], [1, '#3a3e46']]);
			c.fillRect(sx, sy, 80, 5);
			c.fillStyle = 'rgba(0,0,0,0.4)';
			c.fillRect(sx, sy + 5, 80, 3);
			for (let i = 0; i < 3; i++) goldBar(c, sx + 14 + i * 26, sy - 6, 0, 0.9);
			goldBar(c, sx + 27, sy - 12, 0, 0.9);
			goldBar(c, sx + 53, sy - 12, 0, 0.9);
		}
	}
	// the grate floor + a light from above
	const fy = BH * BAG_Y + 22;
	c.fillStyle = lg(c, 0, fy, 0, BH, [[0, '#24282e'], [1, '#101215']]);
	c.fillRect(0, fy, BW, BH - fy);
	c.strokeStyle = 'rgba(255,255,255,0.06)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = 0; x < BW; x += 10) (c.moveTo(x, fy), c.lineTo(x, BH));
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.fillRect(0, fy, BW, 1.5);
	c.globalCompositeOperation = 'lighter';
	c.fillStyle = lg(c, 0, 0, 0, BH, [[0, 'rgba(255,240,200,0.14)'], [1, 'rgba(255,240,200,0)']]);
	c.beginPath();
	c.moveTo(cx - 40, 0);
	c.lineTo(cx + 40, 0);
	c.lineTo(cx + 140, BH);
	c.lineTo(cx - 140, BH);
	c.closePath();
	c.fill();
	c.globalCompositeOperation = 'source-over';
}

function sack(c: Ctx, x: number, y: number, pop: number) {
	c.save();
	c.translate(x, y + 8);
	c.scale(pop, pop);
	c.fillStyle = 'rgba(0,0,0,0.45)';
	c.beginPath();
	c.ellipse(0, 22, 26, 4, 0, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#2a1e10';
	c.lineWidth = 1.2;
	c.lineJoin = 'round';
	c.fillStyle = lg(c, -26, 0, 26, 0, [[0, '#6a5432'], [0.45, '#a8885a'], [1, '#5a4428']]);
	c.beginPath();
	c.moveTo(-12, -10);
	c.quadraticCurveTo(-32, 0, -26, 14);
	c.quadraticCurveTo(-20, 24, 0, 23);
	c.quadraticCurveTo(20, 24, 26, 14);
	c.quadraticCurveTo(32, 0, 12, -10);
	c.closePath();
	c.fill();
	c.stroke();
	// the neck + rope
	c.fillStyle = lg(c, 0, -18, 0, -8, [[0, '#b8986a'], [1, '#6a5432']]);
	c.beginPath();
	c.moveTo(-12, -10);
	c.lineTo(-9, -18);
	c.quadraticCurveTo(0, -22, 9, -18);
	c.lineTo(12, -10);
	c.closePath();
	c.fill();
	c.stroke();
	c.strokeStyle = '#d8b86a';
	c.lineWidth = 2.4;
	c.beginPath();
	c.moveTo(-12, -11);
	c.quadraticCurveTo(0, -7, 12, -11);
	c.stroke();
	c.strokeStyle = 'rgba(0,0,0,0.25)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-14, -2);
	c.quadraticCurveTo(-16, 8, -10, 16);
	c.moveTo(14, -2);
	c.quadraticCurveTo(17, 8, 12, 17);
	c.stroke();
	c.fillStyle = '#ffd650';
	c.strokeStyle = '#4a3208';
	c.lineWidth = 2;
	c.font = `900 15px ${FONT}`;
	c.textAlign = 'center';
	c.strokeText('$', 0, 12);
	c.fillText('$', 0, 12);
	c.restore();
}

function beacon(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.globalCompositeOperation = 'lighter';
	const a = t * 9;
	c.fillStyle = 'rgba(255,40,40,0.28)';
	c.beginPath();
	c.moveTo(x, y);
	c.arc(x, y, 160, a, a + 0.5);
	c.closePath();
	c.fill();
	c.restore();
	c.fillStyle = '#2a2a2e';
	c.fillRect(x - 6, y - 2, 12, 4);
	c.fillStyle = rg(c, x, y - 4, 7, [[0, '#ffb0b0'], [0.5, '#ff2a2a'], [1, '#6a0a0a']]);
	c.beginPath();
	c.arc(x, y - 4, 5, Math.PI, 0);
	c.fill();
}

export function drawLootRush(c: Ctx, L: LootRush, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	vault(c, L.t);
	// the alarm going off
	if (L.alarmT > 0 || L.busted) {
		c.fillStyle = `rgba(255,20,30,${L.busted ? 0.22 + Math.sin(L.t * 12) * 0.08 : L.alarmT * 0.5})`;
		c.fillRect(0, 0, BW, BH);
		beacon(c, 20, 30, L.t);
		beacon(c, 460, 30, L.t + 1.5);
	}
	const X = (x: number) => BW / 2 + x * 210;
	for (const it of L.items) {
		const x = X(it.x), y = it.y * BH;
		if (it.kind === 'alarm') alarmBomb(c, x, y, L.t);
		else if (it.kind === 'gold') goldBar(c, x, y, L.t * it.spin);
		else cashBundle(c, x, y, L.t * it.spin);
	}
	sack(c, X(L.x), BAG_Y * BH, 1 + L.catchT * 0.6);
	// top: the timer, the cash, the alarms (clear of the page's buttons on the right)
	const pillAt = (x: number, y: number, w: number, h: number, edge: string) => {
		c.fillStyle = 'rgba(8,8,12,0.8)';
		c.strokeStyle = edge;
		c.lineWidth = 1;
		c.beginPath();
		c.roundRect(x, y, w, h, h / 2);
		c.fill();
		c.stroke();
	};
	pillAt(140, 8, 200, 12, 'rgba(255,214,80,0.4)');
	c.fillStyle = lg(c, 142, 0, 338, 0, [[0, '#ffe27a'], [1, '#e0900a']]);
	c.beginPath();
	c.roundRect(142, 10, Math.max(4, 196 * Math.max(0, 1 - L.t / LOOT_T)), 8, 4);
	c.fill();
	pillAt(10, 8, 96, 16, 'rgba(255,42,168,0.6)');
	c.fillStyle = '#ff4ab8';
	c.font = `900 9px ${FONT}`;
	c.textAlign = 'left';
	c.fillText('LOOT RUSH', 18, 19.5);
	pillAt(10, 28, 96, 16, 'rgba(125,255,138,0.5)');
	goldBar(c, 22, 37, 0, 0.55);
	c.fillStyle = '#9dffa8';
	c.font = `900 9px ${FONT}`;
	c.fillText(`+$${L.cash}`, 34, 39.5);
	pillAt(10, 48, 96, 16, 'rgba(255,80,80,0.5)');
	c.fillStyle = '#fff';
	c.font = `900 7px ${FONT}`;
	c.fillText('ALARMS', 18, 58.5);
	for (let i = 0; i < STRIKES; i++) {
		c.fillStyle = i < L.strikes ? '#ff2a2a' : 'rgba(255,255,255,0.18)';
		c.beginPath();
		c.arc(62 + i * 12, 56, 4, Math.PI, 0);
		c.fill();
		c.fillRect(57.5 + i * 12, 56, 9, 2);
	}
	if (L.t < 2 && !L.busted) {
		c.globalAlpha = Math.min(1, (2 - L.t) * 1.5);
		c.font = `900 10px ${FONT}`;
		const msg = 'GRAB THE LOOT! ◀ ▶ · DODGE THE ALARMS';
		const tw = c.measureText(msg).width + 22;
		pillAt(240 - tw / 2, 190, tw, 18, 'rgba(255,214,80,0.5)');
		c.fillStyle = '#fff4d0';
		c.textAlign = 'center';
		c.fillText(msg, 240, 202.5);
		c.globalAlpha = 1;
	}
	if (L.busted || L.finished) {
		c.save();
		c.translate(240, BH / 2 - 10);
		c.rotate(-0.04);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.beginPath();
		c.moveTo(-130, -16);
		c.lineTo(134, -18);
		c.lineTo(130, 20);
		c.lineTo(-134, 18);
		c.closePath();
		c.fill();
		c.fillStyle = L.busted ? lg(c, 0, -20, 0, 14, [[0, '#ff7a7a'], [1, '#a81a1a']]) : lg(c, 0, -20, 0, 14, [[0, '#ffe98a'], [1, '#c48a10']]);
		c.beginPath();
		c.moveTo(-134, -20);
		c.lineTo(130, -22);
		c.lineTo(134, 14);
		c.lineTo(-130, 12);
		c.closePath();
		c.fill();
		c.strokeStyle = '#0a0508';
		c.lineWidth = 2;
		c.stroke();
		outlined(c, L.busted ? 'BUSTED!' : 'GOT AWAY!', 0, 5, 22, '#fff', '#0a0508', 4.5);
		c.restore();
	}
}

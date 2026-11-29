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

const VEST = ['#3d4a2f', '#2d3540', '#4a3a2a', '#26282c'];
const MASK = ['#1a1a1a', '#2b2f22', '#3a2b20', '#1e2430'];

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
		c.globalAlpha = 1 - fall * 0.35;
	}
	c.translate(0, -30 * s);
	if (o.kind === 'hostage') {
		// a civilian in a white shirt, hands up, a tag over them
		c.fillStyle = '#e8e4da';
		c.fillRect(-13 * s, 20 * s, 26 * s, 44 * s);
		c.fillStyle = '#3a3f55';
		c.fillRect(-12 * s, 64 * s, 24 * s, 40 * s);
		c.strokeStyle = '#e8e4da';
		c.lineWidth = 6 * s;
		c.lineCap = 'round';
		const wave = Math.sin(t * 7 + o.id) * 3 * s;
		c.beginPath();
		c.moveTo(-12 * s, 26 * s);
		c.lineTo(-22 * s, 8 * s);
		c.lineTo(-20 * s + wave, -8 * s);
		c.moveTo(12 * s, 26 * s);
		c.lineTo(22 * s, 8 * s);
		c.lineTo(20 * s - wave, -8 * s);
		c.stroke();
		c.fillStyle = '#d9a77c';
		for (const sx of [-1, 1]) {
			c.beginPath();
			c.arc(sx * 20 * s + (sx < 0 ? wave : -wave), -10 * s, 4 * s, 0, Math.PI * 2);
			c.fill();
		}
		c.beginPath();
		c.arc(0, b.headR, b.headR, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#4a3020';
		c.fillRect(-b.headR, 0, b.headR * 2, b.headR * 0.7);
		c.fillStyle = '#111';
		c.fillRect(-4 * s, b.headR - 1 * s, 2 * s, 2 * s);
		c.fillRect(2 * s, b.headR - 1 * s, 2 * s, 2 * s);
		if (!o.dead) {
			c.font = `800 ${Math.max(7, 9 * s)}px ${FONT}`;
			c.textAlign = 'center';
			c.fillStyle = '#3bff6a';
			c.shadowColor = '#000';
			c.shadowBlur = 4;
			c.fillText("DON'T SHOOT", 0, -18 * s);
		}
		c.restore();
		return;
	}
	const vest = VEST[o.tone % VEST.length];
	// legs (mostly behind the cover), body, vest pouches
	c.fillStyle = '#23262a';
	c.fillRect(-12 * s, 62 * s, 10 * s, 42 * s);
	c.fillRect(2 * s, 62 * s, 10 * s, 42 * s);
	c.fillStyle = '#2f3338';
	c.fillRect(-15 * s, 20 * s, 30 * s, 44 * s);
	c.fillStyle = vest;
	c.fillRect(-13 * s, 24 * s, 26 * s, 34 * s);
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (let i = 0; i < 3; i++) c.fillRect((-11 + i * 8) * s, 42 * s, 6 * s, 9 * s);
	// the rifle pointed at you: a short foreshortened block with the muzzle facing out
	const aimUp = o.up >= 1 ? 1 : 0;
	c.fillStyle = '#16181a';
	c.fillRect(-6 * s, (34 - aimUp * 4) * s, 14 * s, 12 * s);
	c.fillStyle = '#0b0c0d';
	c.beginPath();
	c.arc(1 * s, (40 - aimUp * 4) * s, 4.5 * s, 0, Math.PI * 2);
	c.fill();
	// arms round the gun
	c.fillStyle = '#2f3338';
	c.fillRect(-15 * s, 28 * s, 9 * s, 16 * s);
	c.fillRect(6 * s, 28 * s, 9 * s, 16 * s);
	// head: balaclava, helmet, red eyes
	c.fillStyle = MASK[o.tone % MASK.length];
	c.beginPath();
	c.arc(0, b.headR, b.headR, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#3a4030';
	c.beginPath();
	c.arc(0, b.headR - 1 * s, b.headR * 1.08, Math.PI, 0);
	c.fill();
	c.fillStyle = o.dead ? '#444' : '#ff3030';
	c.fillRect(-5 * s, b.headR + 1 * s, 3 * s, 2 * s);
	c.fillRect(2 * s, b.headR + 1 * s, 3 * s, 2 * s);
	// muzzle flash
	if (o.flash > 0 && !o.dead) {
		const mx = 1 * s, my = (40 - aimUp * 4) * s;
		c.fillStyle = 'rgba(255,230,120,0.95)';
		c.beginPath();
		for (let i = 0; i < 10; i++) {
			const a = (i / 10) * Math.PI * 2;
			const r = (i % 2 ? 6 : 16) * s;
			c.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
		}
		c.closePath();
		c.fill();
	}
	if (o.hitT > 0) {
		c.fillStyle = `rgba(200,20,30,${o.hitT * 4})`;
		c.beginPath();
		c.arc(0, o.headDead ? b.headR : 40 * s, 10 * s, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

function cover(c: Ctx, o: Target) {
	if (o.cover === 'none') return;
	const b = targetBox(o);
	const s = b.s;
	const x0 = b.cx - b.coverHalfW, w = b.coverHalfW * 2, top = b.coverTop, hh = b.foot - b.coverTop;
	if (o.cover === 'desk') {
		c.fillStyle = '#5b4632';
		c.fillRect(x0, top, w, 7 * s);
		c.fillStyle = '#433223';
		c.fillRect(x0 + 3 * s, top + 7 * s, w - 6 * s, hh - 7 * s);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.fillRect(x0 + w * 0.55, top + 12 * s, w * 0.3, 3 * s);
		// a monitor on it
		c.fillStyle = '#16191c';
		c.fillRect(x0 + w * 0.1, top - 16 * s, 20 * s, 14 * s);
		c.fillStyle = '#2a6aa8';
		c.fillRect(x0 + w * 0.1 + 2 * s, top - 14 * s, 16 * s, 9 * s);
	} else if (o.cover === 'crate') {
		c.fillStyle = '#7a5a32';
		c.fillRect(x0, top, w, hh);
		c.strokeStyle = '#4a361e';
		c.lineWidth = 2.5 * s;
		c.strokeRect(x0 + 1.5 * s, top + 1.5 * s, w - 3 * s, hh - 3 * s);
		c.beginPath();
		c.moveTo(x0 + 2 * s, top + 2 * s);
		c.lineTo(x0 + w - 2 * s, top + hh - 2 * s);
		c.stroke();
	} else {
		c.fillStyle = '#6a2430';
		c.fillRect(x0, top + 8 * s, w, hh - 8 * s);
		c.fillStyle = '#7d2c3a';
		c.fillRect(x0 - 4 * s, top, 10 * s, hh);
		c.fillRect(x0 + w - 6 * s, top, 10 * s, hh);
		c.fillStyle = 'rgba(0,0,0,0.25)';
		c.fillRect(x0 + w / 2 - 1 * s, top + 10 * s, 2 * s, hh - 12 * s);
	}
}

/** the room around the targets: back wall, floor going into the distance, side walls, a lamp */
function room(c: Ctx, t: number) {
	const vx = BW / 2, back = { x0: 78, x1: 402, y0: 34, y1: 160 };
	// ceiling, side walls, floor
	c.fillStyle = '#1c1e22';
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = '#2a2d33';
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(back.x0, back.y0);
	c.lineTo(back.x0, back.y1);
	c.lineTo(0, BH);
	c.fill();
	c.beginPath();
	c.moveTo(BW, 0);
	c.lineTo(back.x1, back.y0);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.fill();
	const fl = c.createLinearGradient(0, back.y1, 0, BH);
	fl.addColorStop(0, '#2c2621');
	fl.addColorStop(1, '#4a3c30');
	c.fillStyle = fl;
	c.beginPath();
	c.moveTo(back.x0, back.y1);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.lineTo(0, BH);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.3)';
	c.lineWidth = 1;
	for (let i = -6; i <= 6; i++) {
		c.beginPath();
		c.moveTo(vx + i * 27, back.y1);
		c.lineTo(vx + i * 80, BH);
		c.stroke();
	}
	for (const y of [178, 204, 238]) {
		c.beginPath();
		c.moveTo(0, y);
		c.lineTo(BW, y);
		c.stroke();
	}
	// back wall with blinds and a sign
	c.fillStyle = '#3c4048';
	c.fillRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
	for (const wx of [104, 300]) {
		c.fillStyle = '#0e1626';
		c.fillRect(wx, 54, 76, 50);
		c.fillStyle = 'rgba(200,210,230,0.18)';
		for (let y = 56; y < 104; y += 5) c.fillRect(wx, y, 76, 2);
	}
	c.fillStyle = '#d8262c';
	c.fillRect(214, 60, 52, 18);
	c.font = `800 10px ${FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#fff';
	c.fillText('NO ENTRY', 240, 73);
	// a hanging lamp, swinging after the blast
	const sw = Math.sin(t * 3) * 0.25 * Math.max(0, 1 - t / 6);
	c.save();
	c.translate(240, 0);
	c.rotate(sw);
	c.strokeStyle = '#111';
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0, 22);
	c.stroke();
	c.fillStyle = '#2a2a2a';
	c.beginPath();
	c.moveTo(-12, 30);
	c.lineTo(12, 30);
	c.lineTo(5, 22);
	c.lineTo(-5, 22);
	c.fill();
	c.restore();
	const glow = c.createRadialGradient(240, 40, 4, 240, 120, 200);
	glow.addColorStop(0, 'rgba(255,230,170,0.22)');
	glow.addColorStop(1, 'rgba(255,230,170,0)');
	c.fillStyle = glow;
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
		c.fillStyle = `rgba(255,220,110,${room.recoil})`;
		c.beginPath();
		c.arc(mx, my, 9 + Math.random() * 5, 0, Math.PI * 2);
		c.fill();
	}
}

export function drawBreach(c: Ctx, r: BreachRoom, pw: number, ph: number, pic: GunPic | null, shake: boolean) {
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#000';
	c.fillRect(0, 0, pw, ph);
	const hurtShake = shake && r.hurtT > 0 ? r.hurtT * 10 : 0;
	const ox = hurtShake ? (Math.random() - 0.5) * hurtShake : 0, oy = hurtShake ? (Math.random() - 0.5) * hurtShake : 0;
	c.setTransform(pw / BW, 0, 0, ph / BH, (ox * pw) / BW, (oy * ph) / BH);

	// the door blowing in
	if (r.t < KICK_T) {
		room(c, 0);
		const k = r.t / KICK_T;
		// the door flies at you in pieces, then white
		c.fillStyle = '#5d666d';
		const spread = k * 260;
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2 + 0.4;
			c.save();
			c.translate(BW / 2 + Math.cos(a) * spread, BH / 2 + Math.sin(a) * spread * 0.7);
			c.rotate(k * (i % 2 ? 3 : -3));
			c.fillRect(-60, -40, 120, 80);
			c.restore();
		}
		c.fillStyle = `rgba(255,250,235,${1 - k})`;
		c.fillRect(0, 0, BW, BH);
		return;
	}
	room(c, r.t);
	// bullet holes / blood the room keeps from this breach: the dead lie behind their cover
	for (const row of [0, 1, 2] as const) {
		const inRow = r.targets.filter((o) => o.row === row);
		for (const o of inRow) gunman(c, o, r.t);
		for (const o of inRow) cover(c, o);
	}
	// shots: a tracer from your muzzle, a spark where it lands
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
		c.fillStyle = s.hit === 'head' || s.hit === 'body' ? `rgba(220,30,40,${a})` : `rgba(255,220,120,${a})`;
		c.beginPath();
		c.arc(s.x, s.y, 3 + s.t * 20, 0, Math.PI * 2);
		c.fill();
	}
	myGun(c, r, pic);

	// slow motion: a cold tint and a label
	if (r.slow) {
		c.fillStyle = 'rgba(40,90,160,0.16)';
		c.fillRect(0, 0, BW, BH);
		c.font = `800 11px ${FONT}`;
		c.textAlign = 'left';
		c.fillStyle = 'rgba(160,210,255,0.9)';
		c.fillText('SLOW-MO', 12, 36);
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

	// crosshair
	const cx = r.ax * BW, cy = r.ay * BH;
	c.strokeStyle = 'rgba(255,255,255,0.9)';
	c.lineWidth = 1.2;
	c.beginPath();
	for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
		c.moveTo(cx + dx * 4, cy + dy * 4);
		c.lineTo(cx + dx * 10, cy + dy * 10);
	}
	c.stroke();
	c.fillStyle = '#ff2a3a';
	c.beginPath();
	c.arc(cx, cy, 1.4, 0, Math.PI * 2);
	c.fill();

	// HUD: enemies left, your breach health
	c.textAlign = 'left';
	c.font = `800 11px ${FONT}`;
	c.fillStyle = '#ff2aa8';
	c.fillText('BREACH', 12, 20);
	const foes = r.targets.filter((o) => o.kind === 'enemy');
	foes.forEach((o, i) => {
		c.fillStyle = o.dead ? 'rgba(255,255,255,0.25)' : '#ff3b3b';
		c.fillRect(64 + i * 10, 12, 7, 9);
	});
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(12, BH - 20, 104, 9);
	c.fillStyle = r.hp > 40 ? '#3bff6a' : '#ff3b3b';
	c.fillRect(14, BH - 18, (100 * r.hp) / BREACH_HP, 5);
	c.font = `700 7px ${FONT}`;
	c.fillStyle = '#fff';
	c.fillText('HP', 120, BH - 12);
	if (r.t < KICK_T + 1.6 && !r.cleared && !r.failed) {
		c.textAlign = 'center';
		c.font = `800 13px ${FONT}`;
		c.fillStyle = `rgba(255,255,255,${Math.min(1, (KICK_T + 1.6 - r.t) * 2)})`;
		c.fillText('SHOOT THEM ALL!', BW / 2, 30);
	}
	if (r.cleared || r.failed) {
		c.textAlign = 'center';
		c.font = `800 30px ${FONT}`;
		c.shadowColor = '#000';
		c.shadowBlur = 8;
		c.fillStyle = r.failed ? '#ff3b3b' : '#ff2aa8';
		c.fillText(r.hostageHit ? 'HOSTAGE DOWN!' : r.failed ? 'BREACH FAILED' : 'ROOM CLEAR', BW / 2, BH / 2 - 10);
		if (r.cleared) {
			c.font = `800 13px ${FONT}`;
			c.fillStyle = '#ffd650';
			c.fillText(`${r.kills} DOWN · ${r.heads} HEADSHOTS · +$${r.cash}`, BW / 2, BH / 2 + 12);
		}
		c.shadowBlur = 0;
	}
}

// ===================== loot rush =====================

function cashBill(c: Ctx, x: number, y: number, rot: number, gold: boolean) {
	c.save();
	c.translate(x, y);
	c.rotate(rot);
	if (gold) {
		c.fillStyle = '#c99a1e';
		c.beginPath();
		c.moveTo(-13, 6);
		c.lineTo(13, 6);
		c.lineTo(9, -6);
		c.lineTo(-9, -6);
		c.fill();
		c.fillStyle = '#ffe07a';
		c.fillRect(-8, -5, 16, 3);
	} else {
		c.fillStyle = '#3f8a3a';
		c.fillRect(-12, -6, 24, 12);
		c.fillStyle = '#9ad48a';
		c.fillRect(-12, -1.5, 24, 3);
		c.fillStyle = '#1f4a1c';
		c.font = `800 7px ${FONT}`;
		c.textAlign = 'center';
		c.fillText('$', 0, 3);
	}
	c.restore();
}

function alarmBomb(c: Ctx, x: number, y: number, t: number) {
	c.fillStyle = '#2a2a2e';
	c.beginPath();
	c.arc(x, y, 9, 0, Math.PI * 2);
	c.fill();
	const on = Math.floor(t * 8) % 2 === 0;
	c.fillStyle = on ? '#ff2a2a' : '#6a1010';
	c.beginPath();
	c.arc(x, y - 7, 5, Math.PI, 0);
	c.fill();
	if (on) {
		c.fillStyle = 'rgba(255,40,40,0.25)';
		c.beginPath();
		c.arc(x, y - 7, 14, 0, Math.PI * 2);
		c.fill();
	}
}

export function drawLootRush(c: Ctx, L: LootRush, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	// the vault: steel walls, a big round door behind, shelves of gold
	const bg = c.createLinearGradient(0, 0, 0, BH);
	bg.addColorStop(0, '#2a2f36');
	bg.addColorStop(1, '#15181c');
	c.fillStyle = bg;
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = 'rgba(255,255,255,0.05)';
	for (let x = 0; x < BW; x += 40) c.fillRect(x, 0, 2, BH);
	c.fillStyle = '#4a5058';
	c.beginPath();
	c.arc(BW / 2, 112, 74, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#5d646c';
	c.beginPath();
	c.arc(BW / 2, 112, 60, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#2a2e33';
	c.lineWidth = 5;
	c.save();
	c.translate(BW / 2, 112);
	c.rotate(L.t * 0.3);
	for (let i = 0; i < 3; i++) {
		c.rotate(Math.PI / 3);
		c.beginPath();
		c.moveTo(-36, 0);
		c.lineTo(36, 0);
		c.stroke();
	}
	c.restore();
	for (const sx of [40, 360]) {
		c.fillStyle = '#3a3a3a';
		c.fillRect(sx, 70, 80, 4);
		c.fillRect(sx, 130, 80, 4);
		for (let i = 0; i < 4; i++) {
			cashBill(c, sx + 12 + i * 19, 64, 0, true);
			cashBill(c, sx + 12 + i * 19, 124, 0, true);
		}
	}
	c.fillStyle = '#1a1d21';
	c.fillRect(0, BH * BAG_Y + 22, BW, BH);
	// the alarm going off
	if (L.alarmT > 0 || L.busted) {
		c.fillStyle = `rgba(255,20,30,${L.busted ? 0.25 + Math.sin(L.t * 12) * 0.1 : L.alarmT * 0.6})`;
		c.fillRect(0, 0, BW, BH);
	}
	const X = (x: number) => BW / 2 + x * 210;
	for (const it of L.items) {
		const x = X(it.x), y = it.y * BH;
		if (it.kind === 'alarm') alarmBomb(c, x, y, L.t);
		else cashBill(c, x, y, L.t * it.spin, it.kind === 'gold');
	}
	// the bag
	const bx = X(L.x), by = BAG_Y * BH;
	const pop = 1 + L.catchT * 0.6;
	c.save();
	c.translate(bx, by + 8);
	c.scale(pop, pop);
	c.fillStyle = '#7a6440';
	c.beginPath();
	c.moveTo(-24, -6);
	c.quadraticCurveTo(-30, 22, 0, 22);
	c.quadraticCurveTo(30, 22, 24, -6);
	c.closePath();
	c.fill();
	c.fillStyle = '#5a4a30';
	c.fillRect(-26, -10, 52, 6);
	c.font = `800 14px ${FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#ffd650';
	c.fillText('$', 0, 13);
	c.restore();
	// top: timer, alarms, cash
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(BW / 2 - 100, 10, 200, 8);
	c.fillStyle = '#ffd650';
	c.fillRect(BW / 2 - 98, 12, 196 * Math.max(0, 1 - L.t / LOOT_T), 4);
	c.textAlign = 'left';
	c.font = `800 11px ${FONT}`;
	c.fillStyle = '#ff2aa8';
	c.fillText('LOOT RUSH', 12, 20);
	// alarms in the bag so far (under the cash, clear of the page's buttons on the right)
	c.font = `700 7px ${FONT}`;
	c.fillStyle = '#fff';
	c.fillText('ALARMS', 12, 50);
	for (let i = 0; i < STRIKES; i++) {
		c.fillStyle = i < L.strikes ? '#ff2a2a' : 'rgba(255,255,255,0.18)';
		c.beginPath();
		c.arc(48 + i * 11, 47.5, 3.6, 0, Math.PI * 2);
		c.fill();
	}
	c.textAlign = 'left';
	c.fillStyle = '#9ad48a';
	c.fillText(`+$${L.cash}`, 12, 36);
	c.textAlign = 'center';
	if (L.t < 2 && !L.busted) {
		c.font = `800 14px ${FONT}`;
		c.fillStyle = `rgba(255,255,255,${Math.min(1, (2 - L.t) * 1.5)})`;
		c.fillText('GRAB THE LOOT! ◀ ▶  DODGE THE ALARMS', BW / 2, 200);
	}
	if (L.busted || L.finished) {
		c.font = `800 30px ${FONT}`;
		c.shadowColor = '#000';
		c.shadowBlur = 8;
		c.fillStyle = L.busted ? '#ff3b3b' : '#ffd650';
		c.fillText(L.busted ? 'BUSTED!' : 'GOT AWAY!', BW / 2, BH / 2);
		c.shadowBlur = 0;
	}
}


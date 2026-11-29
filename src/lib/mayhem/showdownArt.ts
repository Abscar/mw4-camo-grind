/**
 * The Showdown's look (2026-11-29; engine.ts #showdown): our own western quick-draw. In the world: a target ring on
 * every enemy you can see, filling (gold → red) as the shot on them grows, a skull once it's enough to kill; the
 * hammer-fanned tracers. On the screen: a dusty sepia tint, a low sun, letterbox bars, DRAW! and a fuse that burns down.
 * `drawRevolver` is also the giant gun that crosses the MADNESS BAR FULL card when the Showdown is next.
 */
import { SHOWDOWN, type Mayhem } from './engine.ts';
import { drawSprite } from './sprites.ts';

type Ctx = CanvasRenderingContext2D;

/** a side-view six-shooter, muzzle to the right, about 60 × 26 units, the grip's bottom at (0, 0) */
export function drawRevolver(c: Ctx, spin = 0) {
	c.save();
	c.rotate(spin);
	// the designer's picture (sprites.ts), placed so its grip bottom and muzzle (46, -20.5) match the drawing below
	if (drawSprite(c, 'revolver', -7.35, -26.45, 56.2, 0, 0)) {
		c.restore();
		return;
	}
	c.fillStyle = '#2a2a30';
	c.strokeStyle = '#000';
	c.lineWidth = 1;
	// barrel + frame
	c.fillRect(-6, -24, 52, 7);
	c.strokeRect(-6, -24, 52, 7);
	c.fillRect(-14, -27, 18, 13);
	// the cylinder
	c.fillStyle = '#4a4a54';
	c.beginPath();
	c.ellipse(-4, -19, 8, 7, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = '#1a1a1e';
	for (let i = 0; i < 3; i++) c.fillRect(-9 + i * 4, -22, 2, 6);
	// hammer, trigger guard
	c.fillStyle = '#2a2a30';
	c.fillRect(-18, -31, 6, 6);
	c.strokeStyle = '#2a2a30';
	c.lineWidth = 2;
	c.beginPath();
	c.arc(-4, -10, 5, 0, Math.PI);
	c.stroke();
	// the wooden grip
	c.fillStyle = '#7a4a24';
	c.beginPath();
	c.moveTo(-14, -16);
	c.lineTo(-4, -16);
	c.lineTo(-8, 0);
	c.lineTo(-20, 0);
	c.closePath();
	c.fill();
	c.strokeStyle = '#000';
	c.lineWidth = 1;
	c.stroke();
	// a shine on the barrel
	c.fillStyle = 'rgba(255,255,255,0.3)';
	c.fillRect(2, -23, 40, 1.5);
	c.restore();
}

/** in the world (after the fighters): target rings and tracers */
export function drawShowdownWorld(c: Ctx, g: Mayhem) {
	const s = g.special;
	if (!s || s.kind !== 'showdown') return;
	for (const tg of s.targets ?? []) {
		const e = g.enemies.find((x) => x.uid === tg.uid);
		if (!e || e.hp <= 0) continue;
		const x = e.x, y = e.y - 72 * e.scale;
		const k = Math.min(1, tg.lock / e.hp);
		const dead = tg.lock >= e.hp;
		const r = 15 * e.scale;
		c.save();
		c.lineWidth = 2;
		c.strokeStyle = 'rgba(0,0,0,0.6)';
		c.beginPath();
		c.arc(x, y, r + 1.5, 0, Math.PI * 2);
		c.stroke();
		c.strokeStyle = dead ? '#ff3020' : '#ffd23a';
		c.lineWidth = 3;
		c.beginPath();
		c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
		c.stroke();
		// cross hairs
		c.lineWidth = 1.5;
		c.beginPath();
		for (const [dx, dy] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		]) {
			c.moveTo(x + dx * (r - 5), y + dy * (r - 5));
			c.lineTo(x + dx * (r + 5), y + dy * (r + 5));
		}
		c.stroke();
		if (dead) {
			// a little skull: enough to drop them
			c.fillStyle = '#ff3020';
			c.beginPath();
			c.arc(x, y - 1, 4.5, 0, Math.PI * 2);
			c.fill();
			c.fillRect(x - 3, y + 2, 6, 3);
			c.fillStyle = '#1a0806';
			c.fillRect(x - 3, y - 2, 2, 2);
			c.fillRect(x + 1, y - 2, 2, 2);
		}
		c.restore();
	}
	for (const sh of s.shots ?? []) {
		const a = 1 - sh.t / 0.18;
		c.save();
		c.globalCompositeOperation = 'lighter';
		c.strokeStyle = `rgba(255,230,140,${a})`;
		c.shadowColor = '#ffb040';
		c.shadowBlur = 10;
		c.lineWidth = 2.5;
		c.beginPath();
		c.moveTo(sh.x0, sh.y0);
		c.lineTo(sh.x1, sh.y1);
		c.stroke();
		c.restore();
	}
}

/** on the screen (screen units vw × vh): sepia, sun, bars, DRAW! and the fuse */
export function drawShowdownScreen(c: Ctx, g: Mayhem, vw: number, vh: number) {
	const s = g.special;
	if (!s || s.kind !== 'showdown') return;
	const aim = s.phase === 'aim';
	const fade = aim ? Math.min(1, s.t / 0.3) : Math.max(0, 1 - s.t / 0.9);
	c.save();
	c.globalAlpha = fade;
	c.globalCompositeOperation = 'multiply';
	c.fillStyle = '#e8b878';
	c.fillRect(0, 0, vw, vh);
	c.globalCompositeOperation = 'source-over';
	// a low sun
	const sun = c.createRadialGradient(vw * 0.78, vh * 0.3, 4, vw * 0.78, vh * 0.3, 70);
	sun.addColorStop(0, 'rgba(255,240,190,0.55)');
	sun.addColorStop(0.3, 'rgba(255,190,90,0.25)');
	sun.addColorStop(1, 'rgba(255,150,60,0)');
	c.fillStyle = sun;
	c.fillRect(0, 0, vw, vh);
	// bars
	const bar = vh * 0.1;
	c.fillStyle = '#000';
	c.fillRect(0, 0, vw, bar);
	c.fillRect(0, vh - bar, vw, bar);
	drawFpGun(c, g, s, vw, vh);
	if (aim) {
		// the opening line (2026-11-29, the user: "skriv I'm high.... noon..?"), then DRAW!
		const word = (txt: string, x: number, y: number, size: number, fill: string, k = 1) => {
			c.save();
			c.translate(x, y);
			c.scale(k, k);
			c.font = `900 ${size}px Bahnschrift, Arial Black, sans-serif`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.lineWidth = 6;
			c.strokeStyle = '#2a1404';
			c.strokeText(txt, 0, 0);
			c.fillStyle = fill;
			c.fillText(txt, 0, 0);
			c.restore();
		};
		if (s.t < SHOWDOWN.line) {
			const a = Math.min(1, s.t / 0.2);
			c.save();
			c.globalAlpha = fade * a * Math.min(1, (SHOWDOWN.line - s.t) / 0.2);
			word("I'M HIGH…", vw / 2 - (s.t >= 0.85 ? 46 : 0), bar + 30, 28, '#fff3d8');
			if (s.t >= 0.85) word('…NOON?', vw / 2 + 88, bar + 30, 28, '#ffd23a', 1 + Math.max(0, 0.25 - (s.t - 0.85)) * 2);
			c.restore();
		} else word('DRAW!', vw / 2, bar + 26, 30, '#ffd23a', 1 + Math.sin(s.t * 10) * 0.05);
		const n = s.targets?.length ?? 0;
		c.font = '800 10px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = '#fff3d8';
		c.fillText(n ? `${n} IN YOUR SIGHTS · CLICK TO FIRE` : 'NOBODY IN SIGHT…', vw / 2, bar + 52);
		// the fuse: when it burns out you fire anyway
		const left = Math.max(0, 1 - s.t / SHOWDOWN.aim);
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillRect(vw / 2 - 80, vh - bar + 6, 160, 5);
		c.fillStyle = left < 0.3 ? '#ff4a30' : '#ffb040';
		c.fillRect(vw / 2 - 80, vh - bar + 6, 160 * left, 5);
		c.fillStyle = '#fff3a8';
		c.beginPath();
		c.arc(vw / 2 - 80 + 160 * left, vh - bar + 8.5, 2.5 + Math.random() * 1.5, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

/**
 * First person (2026-11-29, the user: "showdown-duellen är i first person … delita min gubbe … man kan inte röra sig"):
 * your gloved hand and the six-shooter at the bottom of the screen, turning to whoever it's on and kicking up on
 * every shot. The engine's tracers start at its muzzle (cam + 0.6 vw, 0.78 vh).
 */
function drawFpGun(c: Ctx, g: Mayhem, s: NonNullable<Mayhem['special']>, vw: number, vh: number) {
	const list = s.targets ?? [];
	const idx = s.phase === 'fire' ? Math.max(0, Math.min(list.length - 1, (s.fired ?? 1) - 1)) : 0;
	const e = list[idx] ? g.enemies.find((x) => x.uid === list[idx].uid) ?? null : null;
	const px = vw * 0.68, py = vh * 0.98;
	const tx = e ? e.x - g.cam.x : vw * 0.5;
	const ty = e ? e.y - 72 * e.scale - g.cam.y : vh * 0.45;
	const last = (s.shots ?? []).reduce((m, x) => Math.min(m, x.t), 1);
	const kick = last < 0.12 ? 1 - last / 0.12 : 0;
	let ang = Math.atan2(ty - py, tx - px);
	const left = Math.abs(ang) > Math.PI / 2;
	ang -= (left ? -1 : 1) * kick * 0.45;
	c.save();
	c.translate(px - Math.cos(ang) * kick * 10, py - Math.sin(ang) * kick * 10);
	c.rotate(ang);
	if (left) c.scale(1, -1);
	// the sleeve and the glove
	c.fillStyle = '#26282c';
	c.fillRect(-90, -16, 80, 32);
	c.fillStyle = '#3a3d42';
	c.fillRect(-90, -16, 80, 5);
	c.fillStyle = '#1a1a1c';
	c.beginPath();
	c.ellipse(-4, 0, 18, 15, 0, 0, Math.PI * 2);
	c.fill();
	// the gun: drawRevolver's grip sits at its origin with the muzzle along +x, so stand it in the hand
	c.save();
	c.translate(4, 12);
	c.scale(1.5, 1.5);
	drawRevolver(c);
	c.restore();
	// thumb over the grip
	c.fillStyle = '#1a1a1c';
	c.beginPath();
	c.ellipse(4, -8, 10, 6, -0.4, 0, Math.PI * 2);
	c.fill();
	// muzzle flash
	if (kick > 0.4) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const mx = 4 + 46 * 1.5, my = 12 - 20.5 * 1.5;
		const fl = c.createRadialGradient(mx, my, 0, mx, my, 34);
		fl.addColorStop(0, 'rgba(255,250,210,0.95)');
		fl.addColorStop(0.4, 'rgba(255,180,60,0.6)');
		fl.addColorStop(1, 'rgba(255,120,30,0)');
		c.fillStyle = fl;
		c.fillRect(mx - 34, my - 34, 68, 68);
		c.restore();
	}
	c.restore();
}

/**
 * Run Home's look (2026-11-29; homeRun.ts). All our own: a suburb at night (moon, rooftops with lit windows,
 * streetlights), lawns, wooden fences, hedges, garden sheds, garden tables; Becknish's door with its neon sign at the
 * start, your house at the end (mum's window lights up when time is short); rakes, Lego, skateboards, sprinklers,
 * washing lines, gnomes; the dogs and their kennels; the bag in your hand or on the ground; the clock on the screen.
 */
import { FLOOR, type Mayhem, type Platform } from './engine.ts';
import { HOME_LEVEL, type HomeRun } from './homeRun.ts';

type Ctx = CanvasRenderingContext2D;
const hash = (a: number, b: number) => {
	let h = (a * 374761393 + b * 668265263) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function drawHomeBack(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number) {
	const sky = c.createLinearGradient(0, cy, 0, cy + vh);
	sky.addColorStop(0, '#0a0e24');
	sky.addColorStop(0.7, '#1c1f40');
	sky.addColorStop(1, '#2a2440');
	c.fillStyle = sky;
	c.fillRect(cx - 2, cy - 2, vw + 4, vh + 4);
	// stars and the moon (they barely move)
	c.fillStyle = 'rgba(255,255,240,0.7)';
	for (let i = 0; i < 40; i++) c.fillRect(cx + ((i * 97.3 + cx * 0.95) % vw), cy + ((i * 53.1) % 120) + 6, 1.2, 1.2);
	c.fillStyle = '#fff6d8';
	c.beginPath();
	c.arc(cx + vw * 0.82, cy + 40, 16, 0, Math.PI * 2);
	c.fill();
	// far houses (parallax): rooftops and lit windows
	const far = cx * 0.5;
	for (let i = Math.floor(far / 110) - 1; i < (far + vw) / 110 + 1; i++) {
		const x = cx + i * 110 - far;
		const h = 90 + hash(i, 3) * 50;
		c.fillStyle = '#0b0c1e';
		c.fillRect(x, FLOOR - 40 - h, 96, h + 40);
		c.beginPath();
		c.moveTo(x - 6, FLOOR - 40 - h);
		c.lineTo(x + 48, FLOOR - 76 - h);
		c.lineTo(x + 102, FLOOR - 40 - h);
		c.fill();
		for (let w = 0; w < 4; w++) {
			if (hash(i, w) < 0.45) continue;
			c.fillStyle = hash(w, i) < 0.5 ? 'rgba(255,210,120,0.75)' : 'rgba(150,190,255,0.6)';
			c.fillRect(x + 16 + (w % 2) * 46, FLOOR - 20 - h + Math.floor(w / 2) * 40, 16, 12);
			c.fillStyle = 'rgba(0,0,0,0.5)';
			c.fillRect(x + 23 + (w % 2) * 46, FLOOR - 20 - h + Math.floor(w / 2) * 40, 2, 12);
		}
	}
	// the ground: pavement, lawns
	c.fillStyle = '#3a3a44';
	c.fillRect(cx - 2, FLOOR, vw + 4, 60);
	const d = g.home!.def;
	for (const [a, b] of d.lawns) {
		if (b < cx - 10 || a > cx + vw + 10) continue;
		c.fillStyle = '#24502a';
		c.fillRect(a, FLOOR, b - a, 60);
		c.fillStyle = '#3a7a3a';
		c.fillRect(a, FLOOR, b - a, 4);
		c.strokeStyle = '#4a9a44';
		c.lineWidth = 1;
		for (let x = a + 3; x < b; x += 7) {
			c.beginPath();
			c.moveTo(x, FLOOR);
			c.lineTo(x + 1.5, FLOOR - 4 - hash(x, 1) * 4);
			c.stroke();
		}
	}
	// streetlights on the pavement bits
	for (let x = Math.floor(cx / 520) * 520 + 260; x < cx + vw + 60; x += 520) {
		c.fillStyle = '#2a2a30';
		c.fillRect(x, FLOOR - 150, 4, 150);
		c.fillRect(x - 16, FLOOR - 150, 20, 4);
		c.save();
		c.globalCompositeOperation = 'lighter';
		const gl = c.createRadialGradient(x - 14, FLOOR - 144, 0, x - 14, FLOOR - 144, 120);
		gl.addColorStop(0, 'rgba(255,200,120,0.3)');
		gl.addColorStop(1, 'rgba(255,200,120,0)');
		c.fillStyle = gl;
		c.fillRect(x - 134, FLOOR - 264, 240, 264);
		c.restore();
	}
}

/** fences (f…), hedges (h…) and sheds (s…) */
export function homeBlock(c: Ctx, b: { id: string; x: number; y: number; w: number; h: number }) {
	if (b.id.startsWith('h')) {
		c.fillStyle = '#1f4a24';
		c.beginPath();
		c.moveTo(b.x, FLOOR);
		c.lineTo(b.x, b.y + 10);
		for (let x = b.x; x <= b.x + b.w; x += 11) c.quadraticCurveTo(x + 5, b.y - 6, x + 11, b.y + 6);
		c.lineTo(b.x + b.w, FLOOR);
		c.fill();
		c.fillStyle = 'rgba(120,200,110,0.25)';
		for (let i = 0; i < b.h / 8; i++) c.fillRect(b.x + hash(i, b.x) * b.w, b.y + hash(b.x, i) * b.h, 3, 3);
		return;
	}
	if (b.id.startsWith('s')) {
		// a shed: planks, a door, a sloped roof you can stand on
		c.fillStyle = '#6a4a2c';
		c.fillRect(b.x, b.y, b.w, b.h);
		c.strokeStyle = 'rgba(0,0,0,0.3)';
		c.lineWidth = 1;
		for (let x = b.x + 10; x < b.x + b.w; x += 10) (c.beginPath(), c.moveTo(x, b.y), c.lineTo(x, b.y + b.h), c.stroke());
		c.fillStyle = '#4a321c';
		c.fillRect(b.x + b.w / 2 - 12, b.y + b.h - 50, 24, 50);
		c.fillStyle = '#8a2a22';
		c.fillRect(b.x - 6, b.y - 6, b.w + 12, 8);
		return;
	}
	// a wooden fence
	c.fillStyle = '#8a6a42';
	c.fillRect(b.x, b.y, b.w, b.h);
	c.fillStyle = '#6a4e2e';
	c.fillRect(b.x, b.y, 3, b.h);
	c.fillStyle = '#a07e52';
	c.beginPath();
	c.moveTo(b.x, b.y);
	c.lineTo(b.x + b.w / 2, b.y - 8);
	c.lineTo(b.x + b.w, b.y);
	c.fill();
	// the rails sticking out each side
	c.fillStyle = '#7a5a36';
	c.fillRect(b.x - 18, b.y + 12, b.w + 36, 5);
	c.fillRect(b.x - 18, b.y + b.h - 22, b.w + 36, 5);
}

export function homeTable(c: Ctx, p: Platform) {
	c.fillStyle = '#e8e8e8';
	c.fillRect(p.x, p.y, p.w, 5);
	c.fillStyle = '#c8c8c8';
	c.fillRect(p.x + 6, p.y + 5, 4, FLOOR - p.y - 5);
	c.fillRect(p.x + p.w - 10, p.y + 5, 4, FLOOR - p.y - 5);
	// a sunshade
	c.fillStyle = '#d83a3a';
	c.beginPath();
	c.moveTo(p.x - 20, p.y - 60);
	c.quadraticCurveTo(p.x + p.w / 2, p.y - 92, p.x + p.w + 20, p.y - 60);
	c.fill();
	c.fillStyle = '#ddd';
	c.fillRect(p.x + p.w / 2 - 1, p.y - 80, 2, 80);
}

function dog(c: Ctx, d: HomeRun['dogs'][number], t: number) {
	const s = d.big ? 1.45 : 1;
	const dir = d.vx < -5 ? -1 : d.vx > 5 ? 1 : 1;
	const leg = Math.sin(d.run * 6) * 5;
	c.save();
	c.translate(d.x, FLOOR);
	c.scale(dir * s, s);
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.beginPath();
	c.ellipse(0, 0, 18, 3, 0, 0, Math.PI * 2);
	c.fill();
	const col = d.big ? '#3a2a1e' : '#b8864a';
	c.strokeStyle = col;
	c.lineWidth = 4;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(-10, -12);
	c.lineTo(-10 - leg, 0);
	c.moveTo(10, -12);
	c.lineTo(10 + leg, 0);
	c.moveTo(-6, -12);
	c.lineTo(-6 + leg, 0);
	c.moveTo(6, -12);
	c.lineTo(6 - leg, 0);
	c.stroke();
	c.fillStyle = col;
	c.beginPath();
	c.ellipse(0, -16, 15, 7, 0, 0, Math.PI * 2);
	c.fill();
	// tail (wags when it's calm)
	c.beginPath();
	c.moveTo(-14, -18);
	c.lineTo(-22, -26 + (d.awake && d.bite <= 0.4 ? 0 : Math.sin(t * 14) * 4));
	c.stroke();
	// head, ear, snout
	c.beginPath();
	c.arc(15, -24, 7, 0, Math.PI * 2);
	c.fill();
	c.fillRect(17, -24, 9, 5);
	c.fillStyle = '#111';
	c.fillRect(25, -24, 2, 2);
	c.fillRect(16, -27, 2, 2);
	c.fillStyle = d.big ? '#2a1a10' : '#8a5a2a';
	c.beginPath();
	c.ellipse(11, -28, 3, 5, -0.4, 0, Math.PI * 2);
	c.fill();
	if (d.awake && d.bite <= 0.4) {
		// teeth
		c.fillStyle = '#fff';
		c.fillRect(20, -20, 6, 2);
	}
	if (d.big) {
		c.fillStyle = '#d02a2a';
		c.fillRect(8, -21, 10, 2);
	}
	c.restore();
	if (!d.awake && Math.abs(d.vx) < 5) {
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.fillStyle = 'rgba(220,220,255,0.7)';
		c.textAlign = 'center';
		c.fillText('z z', d.x + 10, FLOOR - 40 * s - Math.sin(t * 2) * 3);
	}
}

export function drawBag(c: Ctx, x: number, y: number) {
	c.fillStyle = '#f0f0f0';
	c.strokeStyle = '#999';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x - 7, y - 12);
	c.lineTo(x + 7, y - 12);
	c.lineTo(x + 9, y);
	c.lineTo(x - 9, y);
	c.closePath();
	c.fill();
	c.stroke();
	c.beginPath();
	c.arc(x, y - 13, 4, Math.PI, 0);
	c.stroke();
	c.fillStyle = '#2a8a3a';
	c.fillRect(x - 5, y - 8, 10, 3);
}

/** Becknish's door, your house, the traps, the dogs, the loose bag (world, after the blocks) */
export function drawHomeProps(c: Ctx, g: Mayhem, inView: (a: number, b: number) => boolean) {
	const h = g.home!;
	const d = h.def;
	const t = g.t;
	// Becknish's door: a little shop with a flickering neon sign
	if (inView(d.shop - 90, d.shop + 90)) {
		const x = d.shop;
		c.fillStyle = '#2a2430';
		c.fillRect(x - 80, FLOOR - 170, 160, 170);
		c.fillStyle = '#1a1420';
		c.fillRect(x - 18, FLOOR - 76, 36, 76);
		c.fillStyle = '#ffd23a';
		c.fillRect(x + 10, FLOOR - 40, 3, 3);
		const on = Math.sin(t * 17) > -0.85;
		c.font = '900 15px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.save();
		c.shadowColor = '#3fff9a';
		c.shadowBlur = on ? 12 : 0;
		c.fillStyle = on ? '#7dffb8' : '#2a5a40';
		c.fillText('BECKNISH', x, FLOOR - 140);
		c.restore();
		c.fillStyle = 'rgba(255,200,120,0.5)';
		c.fillRect(x - 64, FLOOR - 120, 34, 26);
		c.fillRect(x + 30, FLOOR - 120, 34, 26);
	}
	// your house: the door is the way in; mum's window lights up when time's short
	if (inView(d.house - 120, d.house + 200)) {
		const x = d.house;
		c.fillStyle = '#5a3a3a';
		c.fillRect(x - 40, FLOOR - 190, 220, 190);
		c.fillStyle = '#3a2224';
		c.beginPath();
		c.moveTo(x - 56, FLOOR - 190);
		c.lineTo(x + 70, FLOOR - 260);
		c.lineTo(x + 196, FLOOR - 190);
		c.fill();
		c.fillStyle = '#2a1a14';
		c.fillRect(x, FLOOR - 80, 44, 80);
		c.fillStyle = '#ffd23a';
		c.fillRect(x + 34, FLOOR - 42, 4, 4);
		const mum = h.timeLeft < 15 ? 0.5 + Math.sin(t * 6) * 0.3 : 0.08;
		c.fillStyle = `rgba(255,220,140,${mum})`;
		c.fillRect(x + 100, FLOOR - 170, 46, 36);
		c.strokeStyle = '#2a1a14';
		c.lineWidth = 3;
		c.strokeRect(x + 100, FLOOR - 170, 46, 36);
		c.font = '900 11px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = '#fff3d8';
		c.fillText('HOME', x + 22, FLOOR - 92);
		if (h.timeLeft < 15) {
			c.fillStyle = `rgba(255,90,60,${0.6 + Math.sin(t * 8) * 0.4})`;
			c.fillText('MUM IS WAKING UP…', x + 123, FLOOR - 180);
		}
	}
	d.traps.forEach((tr, i) => {
		if (!inView(tr.x - (tr.w ?? 30), tr.x + (tr.w ?? 30))) return;
		const sp = h.sprung.get(i) ?? 0;
		const x = tr.x;
		if (tr.kind === 'rake') {
			c.save();
			c.translate(x, FLOOR - 2);
			c.rotate(sp > 0 ? -1.1 : 0);
			c.fillStyle = '#7a5a36';
			c.fillRect(-22, -2, 30, 3);
			c.fillStyle = '#9aa2a8';
			c.fillRect(8, -5, 3, 9);
			for (let k = 0; k < 4; k++) c.fillRect(10, -5 + k * 3, 6, 1.5);
			c.restore();
		} else if (tr.kind === 'lego') {
			for (let k = 0; k < 3; k++) {
				c.fillStyle = ['#e02a2a', '#2a6ae0', '#ffd23a'][k];
				c.fillRect(x - 10 + k * 7, FLOOR - 4, 6, 4);
				c.fillRect(x - 9 + k * 7, FLOOR - 6, 2, 2);
				c.fillRect(x - 6 + k * 7, FLOOR - 6, 2, 2);
			}
		} else if (tr.kind === 'skate') {
			if (sp > 0) return;
			c.fillStyle = '#e04a9a';
			c.fillRect(x - 14, FLOOR - 7, 28, 4);
			c.fillStyle = '#222';
			c.beginPath();
			c.arc(x - 9, FLOOR - 2, 2.2, 0, Math.PI * 2);
			c.arc(x + 9, FLOOR - 2, 2.2, 0, Math.PI * 2);
			c.fill();
		} else if (tr.kind === 'sprinkler') {
			c.fillStyle = '#2a8a3a';
			c.fillRect(x - 3, FLOOR - 8, 6, 8);
			if (Math.sin(t * 2.2 + x) > 0) {
				c.strokeStyle = 'rgba(140,200,255,0.55)';
				c.lineWidth = 1.5;
				for (let k = -3; k <= 3; k++) {
					c.beginPath();
					c.moveTo(x, FLOOR - 8);
					c.quadraticCurveTo(x + k * 14, FLOOR - 110, x + k * (tr.w ?? 60) * 0.4, FLOOR);
					c.stroke();
				}
			}
		} else if (tr.kind === 'line') {
			const ly = FLOOR - (tr.h ?? 60);
			const w = tr.w ?? 120;
			c.fillStyle = '#9aa2a8';
			c.fillRect(x - w / 2 - 2, ly - 4, 3, FLOOR - ly + 4);
			c.fillRect(x + w / 2 - 1, ly - 4, 3, FLOOR - ly + 4);
			c.strokeStyle = '#ddd';
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(x - w / 2, ly);
			c.quadraticCurveTo(x, ly + 6 + (sp > 0 ? 10 : 0), x + w / 2, ly);
			c.stroke();
			// laundry
			const cols = ['#e04a4a', '#4a8ae0', '#f0f0f0', '#ffd23a'];
			for (let k = 0; k < 4; k++) {
				const lx = x - w / 2 + 16 + k * 26;
				c.fillStyle = cols[k];
				c.fillRect(lx, ly + 3, 14, 16 + Math.sin(t * 3 + k) * 2);
			}
		} else if (tr.kind === 'gnome') {
			c.save();
			c.translate(x, FLOOR);
			if (sp > 0) c.rotate(1.4);
			c.fillStyle = '#3a6ad8';
			c.fillRect(-5, -14, 10, 14);
			c.fillStyle = '#f0d0b0';
			c.fillRect(-4, -19, 8, 5);
			c.fillStyle = '#fff';
			c.fillRect(-4, -15, 8, 4);
			c.fillStyle = '#d82a2a';
			c.beginPath();
			c.moveTo(-6, -19);
			c.lineTo(0, -32);
			c.lineTo(6, -19);
			c.fill();
			c.restore();
		}
	});
	for (const dg of h.dogs) {
		if (inView(dg.home - 30, dg.home + 30)) {
			// the kennel
			c.fillStyle = '#7a3a2a';
			c.fillRect(dg.home - 22, FLOOR - 30, 44, 30);
			c.fillStyle = '#5a2a1a';
			c.beginPath();
			c.moveTo(dg.home - 28, FLOOR - 30);
			c.lineTo(dg.home, FLOOR - 48);
			c.lineTo(dg.home + 28, FLOOR - 30);
			c.fill();
			c.fillStyle = '#1a0e08';
			c.beginPath();
			c.arc(dg.home, FLOOR - 10, 9, Math.PI, 0);
			c.fillRect(dg.home - 9, FLOOR - 10, 18, 10);
			c.fill();
		}
		if (inView(dg.x - 40, dg.x + 40)) dog(c, dg, t);
	}
	if (h.loose && inView(h.loose.x - 20, h.loose.x + 20)) {
		drawBag(c, h.loose.x, h.loose.y);
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = `rgba(255,214,80,${0.6 + Math.sin(t * 7) * 0.4})`;
		c.fillText('THE BAG!', h.loose.x, h.loose.y - 22);
	}
}

/** the clock and the bag on the screen (screen units) */
export function drawHomeHud(c: Ctx, g: Mayhem, vw: number) {
	const h = g.home!;
	const left = h.timeLeft;
	const m = Math.floor(left / 60), s = Math.floor(left % 60);
	c.font = '900 13px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.lineWidth = 4;
	c.strokeStyle = 'rgba(0,0,0,0.8)';
	const txt = `MUM WAKES UP IN ${m}:${String(s).padStart(2, '0')}`;
	c.strokeText(txt, vw / 2, 48);
	c.fillStyle = left < 15 ? (Math.sin(g.t * 8) > 0 ? '#ff4a30' : '#ffd23a') : '#fff3d8';
	c.fillText(txt, vw / 2, 48);
	c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
	const bag = h.bag ? 'BAG ✓' : 'GO BACK FOR THE BAG!';
	c.strokeText(`${bag} · FLIPS ${h.flips}`, vw / 2, 61);
	c.fillStyle = h.bag ? '#9dff7a' : '#ff6a4a';
	c.fillText(`${bag} · FLIPS ${h.flips}`, vw / 2, 61);
	void HOME_LEVEL;
}

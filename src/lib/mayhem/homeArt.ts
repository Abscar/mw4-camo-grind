/**
 * Run Home's look (2026-11-29; homeRun.ts; war-film look 2026-11-30, STILGUIDE.md). All our own: a suburb at dusk
 * turning to night (a low warm glow where the far side of town burns, a muted moon, rooftops with lit windows,
 * sodium streetlights), lawns, wooden fences, hedges, garden sheds, garden tables; Becknish's door with its neon sign
 * at the start, your house at the end (mum's window lights up when time is short); rakes, Lego, skateboards,
 * sprinklers, gnomes; the dogs and their kennels; the bag in your hand; the clock on the screen.
 * Light from the LEFT on everything (warm left side, teal right side), no black outlines.
 */
import { FLOOR, type Mayhem, type Platform } from './engine.ts';
import { HOME_LEVEL, type HomeRun } from './homeRun.ts';
import { drawSprite, miniPic } from './miniPics.ts';
import { WF, WF_FONT, baked, fireGlow, hotEdge, litCol, mix, shadeCol, sideGrad, smokeBall, topGrad } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;
const hash = (a: number, b: number) => {
	let h = (a * 374761393 + b * 668265263) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const EDGE = 'rgba(10,14,14,0.5)';

/** the sky in screen space (it doesn't move), drawn once per view height into a small canvas */
let skyCv: HTMLCanvasElement | null = null;
let skyKey = '';
function sky(vw: number, vh: number, k: number): HTMLCanvasElement | null {
	const key = `${vw}x${vh}@${k}`;
	if (skyCv && skyKey === key) return skyCv;
	if (typeof document === 'undefined') return null;
	const cv = skyCv ?? document.createElement('canvas');
	cv.width = Math.ceil(vw * k);
	cv.height = Math.ceil(vh * k);
	const c = cv.getContext('2d')!;
	c.setTransform(k, 0, 0, k, 0, 0);
	const g = c.createLinearGradient(0, 0, 0, vh);
	g.addColorStop(0, '#121a1e');
	g.addColorStop(0.5, '#263034');
	g.addColorStop(0.82, '#4a4238');
	g.addColorStop(1, '#7a5638');
	c.fillStyle = g;
	c.fillRect(0, 0, vw, vh);
	// the last of the dusk low on the left
	const sun = c.createRadialGradient(vw * 0.08, vh * 0.92, 2, vw * 0.08, vh * 0.92, vw * 0.55);
	sun.addColorStop(0, 'rgba(255,200,140,0.35)');
	sun.addColorStop(0.3, 'rgba(255,170,100,0.12)');
	sun.addColorStop(1, 'rgba(255,170,100,0)');
	c.fillStyle = sun;
	c.fillRect(0, 0, vw, vh);
	// a few faint stars up high
	for (let i = 0; i < 26; i++) {
		c.fillStyle = `rgba(230,225,205,${0.15 + hash(i, 7) * 0.35})`;
		c.fillRect(hash(i, 1) * vw, hash(i, 2) * vh * 0.4 + 4, 1, 1);
	}
	// the moon, muted, with a haze around it
	const mx = vw * 0.82, my = 40;
	const mg = c.createRadialGradient(mx, my, 0, mx, my, 46);
	mg.addColorStop(0, 'rgba(235,222,190,0.25)');
	mg.addColorStop(1, 'rgba(235,222,190,0)');
	c.fillStyle = mg;
	c.fillRect(mx - 46, my - 46, 92, 92);
	const md = c.createLinearGradient(mx - 15, 0, mx + 15, 0);
	md.addColorStop(0, '#efe4c8');
	md.addColorStop(1, '#b8b09a');
	c.fillStyle = md;
	c.beginPath();
	c.arc(mx, my, 15, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(120,116,100,0.25)';
	c.beginPath();
	c.arc(mx + 4, my - 3, 3.4, 0, Math.PI * 2);
	c.arc(mx - 5, my + 5, 2.2, 0, Math.PI * 2);
	c.fill();
	skyCv = cv;
	skyKey = key;
	return cv;
}

export function drawHomeBack(c: Ctx, g: Mayhem, cx: number, cy: number, vw: number, vh: number) {
	const k = Math.max(1, Math.round(Math.abs(c.getTransform().a)));
	// the GPT-painted night sky and the row of far houses (miniPics.ts, 2026-12-02) when they have loaded
	const psky = miniPic('home-sky');
	const sk = psky ? null : sky(vw, vh, Math.min(k, 3));
	if (psky) c.drawImage(psky, cx, cy, vw, vh);
	else if (sk) c.drawImage(sk, cx, cy, vw, vh);
	const far = cx * 0.5;
	const pfar = miniPic('home-far');
	if (pfar) {
		// a strip that repeats sideways, its foot on the street, moving at half speed
		const fh = 230;
		const fw = (fh * pfar.naturalWidth) / pfar.naturalHeight;
		for (let x = cx - (far % fw) - fw; x < cx + vw + fw; x += fw) c.drawImage(pfar, x, FLOOR + 6 - fh, fw + 1, fh);
	}
	// far houses (parallax): dark rooftops with lit windows; every fifth one burns far off
	if (!pfar) for (let i = Math.floor(far / 110) - 1; i < (far + vw) / 110 + 1; i++) {
		const x = cx + i * 110 - far;
		const h = 90 + hash(i, 3) * 50;
		if (((i % 5) + 5) % 5 === 2) {
			fireGlow(c, x + 48, FLOOR - 76 - h, 80, 0.28);
			for (let q = 0; q < 4; q++) smokeBall(c, x + 50 + q * 10, FLOOR - 96 - h - q * 22, 14 + q * 7, 0.34 - q * 0.06);
		}
		c.fillStyle = '#161c1d';
		c.fillRect(x, FLOOR - 40 - h, 96, h + 40);
		c.beginPath();
		c.moveTo(x - 6, FLOOR - 40 - h);
		c.lineTo(x + 48, FLOOR - 76 - h);
		c.lineTo(x + 102, FLOOR - 40 - h);
		c.fill();
		// the low sun catching the roof's left slope
		c.strokeStyle = 'rgba(255,190,130,0.16)';
		c.lineWidth = 1;
		c.beginPath();
		c.moveTo(x - 6, FLOOR - 40.5 - h);
		c.lineTo(x + 48, FLOOR - 76.5 - h);
		c.stroke();
		for (let w = 0; w < 4; w++) {
			if (hash(i, w) < 0.45) continue;
			const fire = ((i % 5) + 5) % 5 === 2 && w === 0;
			c.fillStyle = fire ? 'rgba(255,130,50,0.75)' : hash(w, i) < 0.6 ? 'rgba(240,190,120,0.55)' : 'rgba(150,175,180,0.35)';
			c.fillRect(x + 16 + (w % 2) * 46, FLOOR - 20 - h + Math.floor(w / 2) * 40, 16, 12);
			c.fillStyle = 'rgba(10,14,14,0.5)';
			c.fillRect(x + 23 + (w % 2) * 46, FLOOR - 20 - h + Math.floor(w / 2) * 40, 2, 12);
		}
	}
	// the ground: pavement, lawns
	c.fillStyle = topGrad(c, FLOOR, FLOOR + 60, '#46463e');
	c.fillRect(cx - 2, FLOOR, vw + 4, 60);
	c.fillStyle = 'rgba(14,16,14,0.35)';
	for (let x = Math.floor(cx / 60) * 60; x < cx + vw + 60; x += 60) c.fillRect(x, FLOOR + 1, 0.8, 60);
	const d = g.home!.def;
	for (const [a, b] of d.lawns) {
		if (b < cx - 10 || a > cx + vw + 10) continue;
		c.fillStyle = topGrad(c, FLOOR, FLOOR + 60, '#36452c');
		c.fillRect(a, FLOOR, b - a, 60);
		c.fillStyle = '#4c5a34';
		c.fillRect(a, FLOOR, b - a, 3);
		c.strokeStyle = '#5c6a3c';
		c.lineWidth = 1;
		c.beginPath();
		for (let x = Math.max(a + 3, Math.floor((cx - 10 - a) / 7) * 7 + a + 3); x < Math.min(b, cx + vw + 10); x += 7) {
			c.moveTo(x, FLOOR);
			c.lineTo(x + 1.5, FLOOR - 4 - hash(x, 1) * 4);
		}
		c.stroke();
	}
	hotEdge(c, cx - 2, cx + vw + 2, FLOOR + 0.3, 0.45);
	// sodium streetlights on the pavement bits
	for (let x = Math.floor(cx / 520) * 520 + 260; x < cx + vw + 60; x += 520) {
		c.fillStyle = sideGrad(c, x, x + 4, '#3a3e3e');
		c.fillRect(x, FLOOR - 150, 4, 150);
		c.fillStyle = '#2e3232';
		c.fillRect(x - 16, FLOOR - 151, 20, 4);
		c.fillStyle = '#ffd890';
		c.fillRect(x - 15, FLOOR - 147, 10, 1.6);
		c.save();
		c.globalCompositeOperation = 'lighter';
		const gl = c.createRadialGradient(x - 10, FLOOR - 144, 0, x - 10, FLOOR - 144, 120);
		gl.addColorStop(0, 'rgba(255,180,100,0.26)');
		gl.addColorStop(1, 'rgba(255,180,100,0)');
		c.fillStyle = gl;
		c.fillRect(x - 130, FLOOR - 264, 240, 264);
		c.restore();
	}
}

/** fences (f…), hedges (h…) and sheds (s…) */
export function homeBlock(c: Ctx, b: { id: string; x: number; y: number; w: number; h: number }) {
	if (b.id.startsWith('h')) {
		c.fillStyle = sideGrad(c, b.x, b.x + b.w, '#2e3c26');
		c.beginPath();
		c.moveTo(b.x, FLOOR);
		c.lineTo(b.x, b.y + 10);
		for (let x = b.x; x <= b.x + b.w; x += 11) c.quadraticCurveTo(x + 5, b.y - 6, x + 11, b.y + 6);
		c.lineTo(b.x + b.w, FLOOR);
		c.fill();
		for (let i = 0; i < b.h / 8; i++) {
			const lx = b.x + hash(i, b.x) * b.w;
			c.fillStyle = lx < b.x + b.w * 0.5 ? 'rgba(170,180,110,0.25)' : 'rgba(40,70,60,0.35)';
			c.fillRect(lx, b.y + hash(b.x, i) * b.h, 3, 3);
		}
		return;
	}
	if (b.id.startsWith('s')) {
		// a shed: planks, a door, a sloped roof you can stand on
		c.fillStyle = sideGrad(c, b.x, b.x + b.w, '#6a4e32');
		c.fillRect(b.x, b.y, b.w, b.h);
		c.strokeStyle = 'rgba(20,14,8,0.3)';
		c.lineWidth = 1;
		c.beginPath();
		for (let x = b.x + 10; x < b.x + b.w; x += 10) (c.moveTo(x, b.y), c.lineTo(x, b.y + b.h));
		c.stroke();
		c.fillStyle = sideGrad(c, b.x + b.w / 2 - 12, b.x + b.w / 2 + 12, '#4a3420');
		c.fillRect(b.x + b.w / 2 - 12, b.y + b.h - 50, 24, 50);
		c.fillStyle = WF.gold;
		c.fillRect(b.x + b.w / 2 + 6, b.y + b.h - 26, 2, 2);
		c.fillStyle = topGrad(c, b.y - 6, b.y + 2, '#7a3428');
		c.fillRect(b.x - 6, b.y - 6, b.w + 12, 8);
		hotEdge(c, b.x - 6, b.x + b.w + 6, b.y - 5.6, 0.4);
		return;
	}
	// a wooden fence
	c.fillStyle = sideGrad(c, b.x, b.x + b.w, WF.wood);
	c.fillRect(b.x, b.y, b.w, b.h);
	c.fillStyle = 'rgba(255,215,160,0.22)';
	c.fillRect(b.x, b.y, 1.2, b.h);
	c.fillStyle = litCol(WF.wood);
	c.beginPath();
	c.moveTo(b.x, b.y);
	c.lineTo(b.x + b.w / 2, b.y - 8);
	c.lineTo(b.x + b.w, b.y);
	c.fill();
	c.fillStyle = shadeCol(WF.wood);
	c.beginPath();
	c.moveTo(b.x + b.w / 2, b.y - 8);
	c.lineTo(b.x + b.w, b.y);
	c.lineTo(b.x + b.w / 2, b.y);
	c.fill();
	// the rails sticking out each side
	for (const ry of [b.y + 12, b.y + b.h - 22]) {
		c.fillStyle = topGrad(c, ry, ry + 5, mix(WF.wood, WF.woodDark, 0.4));
		c.fillRect(b.x - 18, ry, b.w + 36, 5);
		c.fillStyle = 'rgba(10,14,14,0.3)';
		c.fillRect(b.x - 18, ry + 5, b.w + 36, 1);
	}
}

export function homeTable(c: Ctx, p: Platform) {
	c.fillStyle = topGrad(c, p.y, p.y + 5, '#c4c0b2');
	c.fillRect(p.x, p.y, p.w, 5);
	c.fillStyle = 'rgba(255,215,160,0.35)';
	c.fillRect(p.x, p.y, p.w, 0.7);
	for (const lx of [p.x + 6, p.x + p.w - 10]) {
		c.fillStyle = sideGrad(c, lx, lx + 4, '#9a9a90');
		c.fillRect(lx, p.y + 5, 4, FLOOR - p.y - 5);
	}
	// a sunshade, lit on its left half
	const sg = c.createLinearGradient(p.x - 20, 0, p.x + p.w + 20, 0);
	sg.addColorStop(0, litCol('#9a3a2e'));
	sg.addColorStop(0.5, '#9a3a2e');
	sg.addColorStop(1, shadeCol('#9a3a2e'));
	c.fillStyle = sg;
	c.beginPath();
	c.moveTo(p.x - 20, p.y - 60);
	c.quadraticCurveTo(p.x + p.w / 2, p.y - 92, p.x + p.w + 20, p.y - 60);
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = sideGrad(c, p.x + p.w / 2 - 1, p.x + p.w / 2 + 1, '#b8b4a8');
	c.fillRect(p.x + p.w / 2 - 1, p.y - 80, 2, 80);
}

/**
 * A dog (2026-11-29, redrawn: the user said the first one looked like it was made in Paint). Our own cartoon mutt:
 * a bean-shaped body with a lighter belly, legs in two parts with paws that gallop, a round head with a long snout,
 * a floppy ear that swings, a wagging tail and a collar with a tag. The big one is a dark guard dog with rust
 * markings and a studded collar. Asleep it lies curled up by its kennel. Fits dogBox() in homeRun.ts.
 */
/**
 * The GPT-painted dogs (2026-12-02 omgång 2, ritningar/till-designer/36-omgang2): asleep, standing, a two-frame
 * gallop, the bite. False while the pictures aren't there, and the drawing below takes over.
 */
function paintedDog(c: Ctx, d: HomeRun['dogs'][number], t: number, big: boolean, s: number, dir: number, run: boolean, sleep: boolean): boolean {
	const k = big ? 'dog-b-' : 'dog-s-';
	const fr = sleep ? 'sleep' : d.awake && d.bite > 0.4 ? 'bite' : run ? (Math.sin(d.run * 6) > 0 ? 'run1' : 'run2') : 'stand';
	if (!miniPic(k + fr)) return false;
	const h = (fr === 'sleep' ? 20 : fr === 'stand' ? 33 : 31) * s;
	c.save();
	c.translate(d.x, FLOOR);
	c.fillStyle = 'rgba(0,0,0,0.32)';
	c.beginPath();
	c.ellipse(0, 0, 21 * s, 3.5 * s, 0, 0, Math.PI * 2);
	c.fill();
	c.scale(dir, 1);
	const bob = run ? Math.abs(Math.sin(d.run * 6)) * -1.5 : 0;
	drawSprite(c, k + fr, 0, 1 + bob, h);
	c.restore();
	if (fr === 'sleep') {
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.fillStyle = 'rgba(220,220,255,0.7)';
		c.textAlign = 'center';
		c.fillText('z z', d.x + 14 * dir * s, FLOOR - 28 * s - Math.sin(t * 2) * 3);
	}
	return true;
}

function dog(c: Ctx, d: HomeRun['dogs'][number], t: number) {
	const big = !!d.big;
	const s = big ? 1.45 : 1;
	const dir = d.vx < -5 ? -1 : 1;
	const run = Math.abs(d.vx) > 30;
	const chase = d.awake && d.bite <= 0.4;
	const sleep = !d.awake && Math.abs(d.vx) < 5;
	if (paintedDog(c, d, t, big, s, dir, run, sleep)) return;
	const col = big ? { main: '#2e2622', dark: '#1a1512', belly: '#a8642a', ear: '#14100e', snout: '#a8642a' } : { main: '#c8914f', dark: '#9a6a34', belly: '#f0d7ad', ear: '#7a4a22', snout: '#e6c592' };
	c.save();
	c.translate(d.x, FLOOR);
	c.scale(dir * s, s);
	// shadow
	c.fillStyle = 'rgba(0,0,0,0.32)';
	c.beginPath();
	c.ellipse(0, 0, 21, 3.5, 0, 0, Math.PI * 2);
	c.fill();
	c.lineJoin = 'round';
	c.lineCap = 'round';
	if (sleep) {
		// curled up: a round body, the head on the paws, the tail around
		const breathe = Math.sin(t * 2) * 0.6;
		c.fillStyle = col.main;
		c.beginPath();
		c.ellipse(-2, -9 - breathe * 0.4, 17, 9 + breathe * 0.4, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = col.belly;
		c.beginPath();
		c.ellipse(4, -5, 9, 4, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = col.main;
		c.lineWidth = 4;
		c.beginPath();
		c.moveTo(-17, -6);
		c.quadraticCurveTo(-22, 2, -6, 0);
		c.stroke();
		c.fillStyle = col.main;
		c.beginPath();
		c.ellipse(13, -8, 7, 6, 0.2, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = col.snout;
		c.beginPath();
		c.ellipse(19, -6, 5, 3.4, 0.15, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#111';
		c.beginPath();
		c.arc(23.5, -6.5, 1.6, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#111';
		c.lineWidth = 1;
		c.beginPath();
		c.moveTo(12, -10);
		c.quadraticCurveTo(14, -8.6, 16, -10);
		c.stroke();
		c.fillStyle = col.ear;
		c.beginPath();
		c.ellipse(9, -9, 3, 5.5, -0.5, 0, Math.PI * 2);
		c.fill();
		c.restore();
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.fillStyle = 'rgba(220,220,255,0.7)';
		c.textAlign = 'center';
		c.fillText('z z', d.x + 14 * dir * s, FLOOR - 28 * s - Math.sin(t * 2) * 3);
		return;
	}
	const ph = d.run * 6;
	// one leg: hip at (hx, hy), swung by angle a, knee bent the other way; far legs darker
	const leg = (hx: number, hy: number, a: number, far: boolean, front: boolean) => {
		const k = front ? -0.5 : 0.7;
		const x1 = hx + Math.sin(a) * 9, y1 = hy + Math.cos(a) * 9;
		const x2 = x1 + Math.sin(a + k * (run ? 1 : 0.2)) * 9, y2 = Math.min(-1.5, y1 + Math.cos(a + k * (run ? 1 : 0.2)) * 9);
		c.strokeStyle = far ? col.dark : col.main;
		c.lineWidth = front ? 4.2 : 5;
		c.beginPath();
		c.moveTo(hx, hy);
		c.lineTo(x1, y1);
		c.lineTo(x2, y2);
		c.stroke();
		c.fillStyle = big ? col.belly : far ? col.dark : col.main;
		c.beginPath();
		c.ellipse(x2 + 1.5, y2 + 0.5, 3.2, 1.8, 0, 0, Math.PI * 2);
		c.fill();
	};
	const sw = run ? 0.75 : 0.08;
	// far legs first
	leg(-11, -17, Math.sin(ph + Math.PI) * sw, true, false);
	leg(10, -17, Math.sin(ph) * sw, true, true);
	// tail: wags when calm, straight out when chasing
	const wag = chase ? Math.sin(t * 6) * 0.15 : Math.sin(t * 14) * 0.6;
	c.strokeStyle = col.main;
	c.lineWidth = 3.4;
	c.beginPath();
	c.moveTo(-15, -22);
	c.quadraticCurveTo(-24, -26 + wag * 6, -27, -34 + wag * 10 + (chase ? 8 : 0));
	c.stroke();
	// body: a bean with a bounce
	const bob = run ? Math.abs(Math.sin(ph)) * -2 : 0;
	c.save();
	c.translate(0, bob);
	const body = c.createLinearGradient(0, -32, 0, -12);
	body.addColorStop(0, col.main);
	body.addColorStop(1, col.dark);
	c.fillStyle = body;
	c.beginPath();
	c.moveTo(-17, -20);
	c.bezierCurveTo(-18, -31, 8, -32, 15, -27);
	c.bezierCurveTo(20, -23, 18, -15, 11, -14);
	c.bezierCurveTo(2, -12, -8, -12, -14, -14);
	c.bezierCurveTo(-18, -15, -18, -18, -17, -20);
	c.fill();
	c.fillStyle = col.belly;
	c.beginPath();
	c.ellipse(1, -14.5, 10, 3, 0, 0, Math.PI * 2);
	c.fill();
	// collar + tag
	c.fillStyle = big ? '#151515' : '#d83030';
	c.save();
	c.translate(15, -27);
	c.rotate(-0.5);
	c.fillRect(-1.5, -4, 3.4, 9);
	if (big) {
		c.fillStyle = '#c8ccd0';
		for (let i = 0; i < 3; i++) c.fillRect(1.2, -3 + i * 3, 1.6, 1.6);
	}
	c.restore();
	if (!big) {
		c.fillStyle = '#ffd23a';
		c.beginPath();
		c.arc(17.5, -21, 1.8, 0, Math.PI * 2);
		c.fill();
	}
	// head: round skull, long snout, nose, eye, brow, ear
	c.fillStyle = col.main;
	c.beginPath();
	c.ellipse(19, -33, 7.5, 7, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = col.snout;
	c.beginPath();
	c.moveTo(22, -36);
	c.bezierCurveTo(30, -36, 32, -33, 31.5, -30.5);
	c.bezierCurveTo(31, -28, 26, -27.5, 21, -28.5);
	c.closePath();
	c.fill();
	c.fillStyle = '#111';
	c.beginPath();
	c.ellipse(31, -33.4, 2, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	// mouth: open with a tongue when chasing, a smile otherwise
	if (chase) {
		c.fillStyle = '#5a1a1a';
		c.beginPath();
		c.moveTo(23, -29);
		c.lineTo(31, -29.5);
		c.lineTo(27, -25);
		c.closePath();
		c.fill();
		c.fillStyle = '#ff7a8a';
		c.beginPath();
		c.ellipse(27, -25.5 + Math.sin(t * 20), 2.4, 3.4, 0.3, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#fff';
		c.fillRect(28.5, -29.5, 1.2, 1.6);
		c.fillRect(24.5, -29.2, 1.2, 1.6);
	} else {
		c.strokeStyle = '#3a2414';
		c.lineWidth = 0.9;
		c.beginPath();
		c.moveTo(24, -29.5);
		c.quadraticCurveTo(27, -27.5, 30, -29.6);
		c.stroke();
	}
	// eye with a highlight; angry brows on the big one / when chasing
	c.fillStyle = '#fff';
	c.beginPath();
	c.ellipse(21.5, -35.5, 2.2, 2.4, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#111';
	c.beginPath();
	c.arc(22.3, -35.3, 1.3, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#fff';
	c.fillRect(22.4, -36.3, 0.7, 0.7);
	if (big || chase) {
		c.strokeStyle = big ? col.belly : '#3a2414';
		c.lineWidth = 1.3;
		c.beginPath();
		c.moveTo(19, -39);
		c.lineTo(24, -37.4);
		c.stroke();
	}
	// the floppy ear swings with the run
	const flap = run ? Math.sin(ph * 2) * 0.4 : 0;
	c.fillStyle = col.ear;
	c.save();
	c.translate(15.5, -37);
	c.rotate(0.35 + flap - (chase ? 0.4 : 0));
	c.beginPath();
	c.moveTo(0, 0);
	c.bezierCurveTo(4, 2, 4, 10, 0.5, 11);
	c.bezierCurveTo(-3, 10, -3, 3, 0, 0);
	c.fill();
	c.restore();
	c.restore();
	// near legs over the body
	leg(-11, -17 + bob, Math.sin(ph) * sw, false, false);
	leg(10, -17 + bob, Math.sin(ph + Math.PI) * sw, false, true);
	c.restore();
	if (sleep) return;
}

export function drawBag(c: Ctx, x: number, y: number) {
	c.beginPath();
	c.moveTo(x - 7, y - 12);
	c.lineTo(x + 7, y - 12);
	c.lineTo(x + 9, y);
	c.lineTo(x - 9, y);
	c.closePath();
	c.fillStyle = sideGrad(c, x - 9, x + 9, '#d4d0c4');
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.stroke();
	c.strokeStyle = '#8a8a80';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(x, y - 13, 4, Math.PI, 0);
	c.stroke();
	c.fillStyle = '#4a7a44';
	c.fillRect(x - 5, y - 8, 10, 3);
	c.fillStyle = 'rgba(255,230,190,0.35)';
	c.fillRect(x - 6, y - 11.5, 1, 10);
}

/** a small shaded house front (walls lit left), roof with a lit left slope */
function houseFront(c: Ctx, x: number, y: number, w: number, h: number, wall: string, roof: string, peak: number) {
	c.fillStyle = sideGrad(c, x, x + w, wall);
	c.fillRect(x, y, w, h);
	c.fillStyle = 'rgba(10,14,14,0.18)';
	for (let yy = y + 8; yy < y + h; yy += 8) c.fillRect(x, yy, w, 0.6);
	c.beginPath();
	c.moveTo(x - 16, y);
	c.lineTo(x + w / 2, y - peak);
	c.lineTo(x + w + 16, y);
	c.closePath();
	c.fillStyle = sideGrad(c, x - 16, x + w + 16, roof);
	c.fill();
	c.strokeStyle = 'rgba(255,190,130,0.28)';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x - 16, y - 0.5);
	c.lineTo(x + w / 2, y - peak - 0.5);
	c.stroke();
}

/** Becknish's shop front (baked by drawHomeProps): brick, an awning, the door, warm windows, the neon sign */
function shopFront(c: Ctx, x: number, on: boolean) {
	c.fillStyle = sideGrad(c, x - 80, x + 80, '#34302c');
	c.fillRect(x - 80, FLOOR - 170, 160, 170);
	// brick courses, darker low down
	c.fillStyle = 'rgba(10,14,14,0.22)';
	for (let yy = FLOOR - 164; yy < FLOOR; yy += 7) c.fillRect(x - 80, yy, 160, 0.7);
	const low = c.createLinearGradient(0, FLOOR - 60, 0, FLOOR);
	low.addColorStop(0, 'rgba(10,14,14,0)');
	low.addColorStop(1, 'rgba(10,14,14,0.3)');
	c.fillStyle = low;
	c.fillRect(x - 80, FLOOR - 60, 160, 60);
	c.fillStyle = topGrad(c, FLOOR - 176, FLOOR - 168, '#4a4640');
	c.fillRect(x - 84, FLOOR - 176, 168, 8);
	c.fillStyle = sideGrad(c, x - 18, x + 18, '#221e1c');
	c.fillRect(x - 18, FLOOR - 76, 36, 76);
	c.fillStyle = WF.gold;
	c.fillRect(x + 10, FLOOR - 40, 3, 3);
	// a striped awning over the door
	for (let q = 0; q < 6; q++) {
		c.fillStyle = q % 2 ? '#6a2e26' : '#a8a090';
		c.beginPath();
		c.moveTo(x - 30 + q * 10, FLOOR - 92);
		c.lineTo(x - 20 + q * 10, FLOOR - 92);
		c.lineTo(x - 22 + q * 11, FLOOR - 80);
		c.lineTo(x - 33 + q * 11, FLOOR - 80);
		c.fill();
	}
	const aw = c.createLinearGradient(x - 33, 0, x + 33, 0);
	aw.addColorStop(0, 'rgba(255,200,140,0.12)');
	aw.addColorStop(1, 'rgba(14,32,38,0.4)');
	c.fillStyle = aw;
	c.fillRect(x - 33, FLOOR - 92, 66, 12);
	for (const wx of [x - 64, x + 30]) {
		const wg = c.createLinearGradient(0, FLOOR - 120, 0, FLOOR - 94);
		wg.addColorStop(0, 'rgba(255,200,130,0.6)');
		wg.addColorStop(1, 'rgba(255,160,90,0.45)');
		c.fillStyle = wg;
		c.fillRect(wx, FLOOR - 120, 34, 26);
		c.fillStyle = 'rgba(10,14,14,0.45)';
		c.fillRect(wx + 16, FLOOR - 120, 2, 26);
	}
	c.font = `700 15px ${WF_FONT}`;
	c.textAlign = 'center';
	c.save();
	c.shadowColor = '#3fd88a';
	c.shadowBlur = on ? 12 : 0;
	c.fillStyle = on ? '#9ae8b8' : '#2e4a3a';
	c.fillText('BECKNISH', x, FLOOR - 140);
	c.restore();
}

/** Becknish's door, your house, the traps, the dogs (world, after the blocks) */
export function drawHomeProps(c: Ctx, g: Mayhem, inView: (a: number, b: number) => boolean) {
	const h = g.home!;
	const d = h.def;
	const t = g.t;
	// the shop and the house don't move: baked once per scale (the neon's on / off states too)
	const k = Math.min(2.5, Math.max(1, Math.round(Math.abs(c.getTransform().a) * 2) / 2));
	// Becknish's door: a little shop with a flickering neon sign
	if (inView(d.shop - 90, d.shop + 90)) {
		const x = d.shop;
		const on = Math.sin(t * 17) > -0.85;
		const ps = miniPic('home-shop');
		if (ps) {
			// the painted kiosk, its blank neon sign lit by the shop's name
			const sh = 200;
			const sw = (sh * ps.naturalWidth) / ps.naturalHeight;
			c.drawImage(ps, x - sw / 2, FLOOR - sh, sw, sh);
			c.save();
			c.font = `700 15px ${WF_FONT}`;
			c.textAlign = 'center';
			c.shadowColor = '#ff5ad0';
			c.shadowBlur = on ? 12 : 0;
			c.fillStyle = on ? '#ffc4ef' : '#5a2e4e';
			c.fillText('BECKNISH', x, FLOOR - sh - 8);
			c.restore();
		}
		const pic = ps ? null : baked(`home-shop:${on ? 1 : 0}:${k}`, 184, 196, k, (b) => {
			b.translate(-(x - 92), -(FLOOR - 196));
			shopFront(b, x, on);
		});
		if (pic) c.drawImage(pic, x - 92, FLOOR - 196, 184, 196);
	}
	// your house: the door is the way in; mum's window lights up when time's short
	if (inView(d.house - 120, d.house + 200)) {
		const x = d.house;
		const pic = baked(`home-house:${k}`, 260, 270, k, (b) => {
			b.translate(-(x - 60), -(FLOOR - 270));
			houseFront(b, x - 40, FLOOR - 190, 220, 190, '#5a4238', '#3e2c28', 70);
			b.fillStyle = sideGrad(b, x, x + 44, '#2e2018');
			b.fillRect(x, FLOOR - 80, 44, 80);
			b.fillStyle = WF.gold;
			b.fillRect(x + 34, FLOOR - 42, 4, 4);
			b.fillStyle = 'rgba(255,210,140,0.08)';
			b.fillRect(x + 100, FLOOR - 170, 46, 36);
			b.strokeStyle = '#2a1e18';
			b.lineWidth = 3;
			b.strokeRect(x + 100, FLOOR - 170, 46, 36);
			b.font = `700 11px ${WF_FONT}`;
			b.textAlign = 'center';
			b.fillStyle = WF.hudText;
			b.fillText('HOME', x + 22, FLOOR - 92);
		});
		// the GPT-painted house (2026-12-02 omgång 2): its door lines up with the way in (x … x + 44), mum's window up right
		const painted = drawSprite(c, 'home-house', x - 45.3 + 132.2, FLOOR + 1.5, 263.5);
		if (painted) {
			c.font = `700 11px ${WF_FONT}`;
			c.textAlign = 'center';
			c.fillStyle = WF.hudText;
			c.fillText('HOME', x + 22, FLOOR - 121);
		} else if (pic) c.drawImage(pic, x - 60, FLOOR - 270, 260, 270);
		if (h.timeLeft < 15) {
			c.fillStyle = `rgba(255,210,140,${0.42 + Math.sin(t * 6) * 0.3})`;
			if (painted) c.fillRect(x + 98, FLOOR - 170.7, 61.6, 40.2);
			else c.fillRect(x + 101.5, FLOOR - 168.5, 43, 33);
			c.font = `700 11px ${WF_FONT}`;
			c.textAlign = 'center';
			c.fillStyle = `rgba(255,90,40,${0.6 + Math.sin(t * 8) * 0.4})`;
			c.fillText('MUM IS WAKING UP…', x + 123, painted ? FLOOR - 278 : FLOOR - 180);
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
			c.fillStyle = topGrad(c, -2, 1, WF.wood);
			c.fillRect(-22, -2, 30, 3);
			c.fillStyle = '#8a9094';
			c.fillRect(8, -5, 3, 9);
			for (let k = 0; k < 4; k++) c.fillRect(10, -5 + k * 3, 6, 1.5);
			c.restore();
		} else if (tr.kind === 'lego') {
			for (let k = 0; k < 3; k++) {
				const col = ['#b8382e', '#34589a', '#c8a03a'][k];
				c.fillStyle = sideGrad(c, x - 10 + k * 7, x - 4 + k * 7, col);
				c.fillRect(x - 10 + k * 7, FLOOR - 4, 6, 4);
				c.fillStyle = litCol(col);
				c.fillRect(x - 9 + k * 7, FLOOR - 6, 2, 2);
				c.fillRect(x - 6 + k * 7, FLOOR - 6, 2, 2);
			}
		} else if (tr.kind === 'skate') {
			if (sp > 0) return;
			c.fillStyle = sideGrad(c, x - 14, x + 14, '#9a4a74');
			c.fillRect(x - 14, FLOOR - 7, 28, 4);
			c.fillStyle = '#1e2222';
			c.beginPath();
			c.arc(x - 9, FLOOR - 2, 2.2, 0, Math.PI * 2);
			c.arc(x + 9, FLOOR - 2, 2.2, 0, Math.PI * 2);
			c.fill();
		} else if (tr.kind === 'sprinkler') {
			c.fillStyle = sideGrad(c, x - 3, x + 3, '#3e6a3a');
			c.fillRect(x - 3, FLOOR - 8, 6, 8);
			if (Math.sin(t * 2.2 + x) > 0) {
				c.strokeStyle = 'rgba(170,200,210,0.45)';
				c.lineWidth = 1.5;
				for (let k = -3; k <= 3; k++) {
					c.beginPath();
					c.moveTo(x, FLOOR - 8);
					c.quadraticCurveTo(x + k * 14, FLOOR - 110, x + k * (tr.w ?? 60) * 0.4, FLOOR);
					c.stroke();
				}
			}
		} else if (tr.kind === 'gnome') {
			c.save();
			c.translate(x, FLOOR);
			if (sp > 0) c.rotate(1.4);
			c.fillStyle = sideGrad(c, -5, 5, '#3a5a9a');
			c.fillRect(-5, -14, 10, 14);
			c.fillStyle = sideGrad(c, -4, 4, WF.skin);
			c.fillRect(-4, -19, 8, 5);
			c.fillStyle = '#d8d2c4';
			c.fillRect(-4, -15, 8, 4);
			c.fillStyle = sideGrad(c, -6, 6, '#a8382c');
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
			// the kennel (painted since 2026-12-02; the drawing is the fallback)
			if (!drawSprite(c, dg.big ? 'dog-b-kennel' : 'dog-s-kennel', dg.home, FLOOR + 1, dg.big ? 56 : 46)) {
			c.fillStyle = sideGrad(c, dg.home - 22, dg.home + 22, '#6a3e2c');
			c.fillRect(dg.home - 22, FLOOR - 30, 44, 30);
			c.fillStyle = sideGrad(c, dg.home - 28, dg.home + 28, '#4e2e20');
			c.beginPath();
			c.moveTo(dg.home - 28, FLOOR - 30);
			c.lineTo(dg.home, FLOOR - 48);
			c.lineTo(dg.home + 28, FLOOR - 30);
			c.fill();
			c.strokeStyle = 'rgba(255,190,130,0.25)';
			c.lineWidth = 0.8;
			c.beginPath();
			c.moveTo(dg.home - 28, FLOOR - 30.4);
			c.lineTo(dg.home, FLOOR - 48.4);
			c.stroke();
			c.fillStyle = '#140c08';
			c.beginPath();
			c.arc(dg.home, FLOOR - 10, 9, Math.PI, 0);
			c.fillRect(dg.home - 9, FLOOR - 10, 18, 10);
			c.fill();
			}
		}
		if (inView(dg.x - 40, dg.x + 40)) dog(c, dg, t);
	}
}

/** the clock and the bag on the screen (screen units): a dark plate with the hot edge, Bahnschrift (STILGUIDE §7) */
export function drawHomeHud(c: Ctx, g: Mayhem, vw: number) {
	const h = g.home!;
	const left = h.timeLeft;
	const m = Math.floor(left / 60), s = Math.floor(left % 60);
	// the Simulation room's lab can switch the clock off (simLab.ts NO_CLOCK = an hour): show the time run instead
	const txt = h.def.limit >= 3600 ? `NO CLOCK · ${Math.floor(g.time)} S` : `MUM WAKES UP IN ${m}:${String(s).padStart(2, '0')}`;
	const line = `BAG ✓ · HITS ${h.drops} · FLIPS ${h.flips}`;
	c.save();
	c.font = `700 13px ${WF_FONT}`;
	const tw = Math.max(c.measureText(txt).width, 120) + 28;
	const px = vw / 2 - tw / 2, py = 33;
	c.beginPath();
	c.roundRect(px, py, tw, 33, 4);
	const pg = c.createLinearGradient(0, py, 0, py + 33);
	pg.addColorStop(0, 'rgba(44,42,34,0.82)');
	pg.addColorStop(1, 'rgba(16,16,13,0.82)');
	c.save();
	c.translate(0, 1.6);
	c.fillStyle = 'rgba(0,0,0,0.28)';
	c.fill();
	c.restore();
	c.fillStyle = pg;
	c.fill();
	c.strokeStyle = 'rgba(255,196,60,0.6)';
	c.lineWidth = 0.7;
	c.stroke();
	c.fillStyle = 'rgba(255,230,190,0.12)';
	c.fillRect(px + 4, py + 1, tw - 8, 0.8);
	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	const urgent = left < 15;
	if (urgent) {
		const fg = c.createLinearGradient(0, py + 4, 0, py + 18);
		fg.addColorStop(0, WF.scoreTop);
		fg.addColorStop(0.5, WF.scoreMid);
		fg.addColorStop(1, WF.scoreBot);
		c.fillStyle = Math.sin(g.t * 8) > 0 ? fg : WF.red;
	} else c.fillStyle = WF.hudText;
	c.fillText(txt, vw / 2, py + 16);
	c.font = `600 9px ${WF_FONT}`;
	c.fillStyle = mix(WF.hudText, '#9a9484', 0.35);
	c.fillText(line, vw / 2, py + 28);
	c.restore();
	void HOME_LEVEL;
}

/**
 * Drawings for Abscars Madness' gadgets (gadgets.ts), our own little canvas cartoons: the glowing crates with an
 * icon per gadget, the projectiles (machete boomerang, disco ball, black hole orb, holk cloud can, burger, rubber
 * chicken), the fields (disco lights, the black hole's swirl, the green cloud), chain lightning, the bits, and a
 * small gadget readout at the bottom of the screen. render.ts calls these.
 */
import type { Fighter, Mayhem, Pickup } from './engine.ts';
import { GADGET_BY_ID, type Field, type GadgetId, type Gadgets, type Shot } from './gadgets.ts';
import { drawSprite } from './sprites.ts';
import { WF, WF_FONT, memoGrad, mix } from './warfilm.ts';
import { box, glow, lamp } from './levelPropsArt.ts';

type Ctx = CanvasRenderingContext2D;

function blade(c: Ctx, len: number) {
	c.fillStyle = '#dfe6ee';
	c.strokeStyle = '#3a4048';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(0, -1.4);
	c.lineTo(len, 0);
	c.lineTo(0, 1.6);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#2a2e35';
	c.fillRect(-4.5, -1.3, 4.5, 2.6);
}

function bunPath(c: Ctx, r: number) {
	c.beginPath();
	c.ellipse(0, 0, r, r * 0.62, 0, Math.PI, 0);
	c.closePath();
}

/** a burger, centred on (0,0), about 2r wide */
export function burgerShape(c: Ctx, r: number) {
	c.save();
	c.translate(0, -r * 0.1);
	bunPath(c, r);
	c.fillStyle = '#e09a3a';
	c.fill();
	c.strokeStyle = '#6a3a10';
	c.lineWidth = 0.8;
	c.stroke();
	c.fillStyle = '#fff4d0';
	for (const [x, y] of [[-0.4, -0.35], [0.1, -0.45], [0.45, -0.25], [-0.1, -0.2]]) c.fillRect(x * r, y * r, r * 0.12, r * 0.07);
	c.fillStyle = '#4caf3a';
	c.fillRect(-r * 1.02, 0, r * 2.04, r * 0.16);
	c.fillStyle = '#ffcf3a';
	c.beginPath();
	c.moveTo(-r * 0.9, r * 0.14);
	c.lineTo(r * 0.9, r * 0.14);
	c.lineTo(r * 0.5, r * 0.36);
	c.lineTo(r * 0.1, r * 0.2);
	c.closePath();
	c.fill();
	c.fillStyle = '#5a2a14';
	c.fillRect(-r * 0.95, r * 0.18, r * 1.9, r * 0.3);
	c.fillStyle = '#d58a34';
	c.beginPath();
	c.ellipse(0, r * 0.52, r * 0.95, r * 0.22, 0, 0, Math.PI);
	c.fill();
	c.restore();
}

function chickenShape(c: Ctx, s: number, t: number, flip: number) {
	c.save();
	c.scale(flip * s, s);
	// body
	c.fillStyle = '#ffe14a';
	c.strokeStyle = '#8a6a00';
	c.lineWidth = 0.7;
	c.beginPath();
	c.ellipse(0, -6, 7, 5, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	// long neck + head, bobbing
	const bob = Math.sin(t * 14) * 0.8;
	c.beginPath();
	c.moveTo(4, -8);
	c.quadraticCurveTo(7, -13 + bob, 6, -17 + bob);
	c.lineTo(9, -17 + bob);
	c.quadraticCurveTo(10, -12 + bob, 7, -7);
	c.closePath();
	c.fill();
	c.stroke();
	c.beginPath();
	c.arc(7.5, -18 + bob, 3, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	// beak (wide open: it's screaming), comb, eye
	c.fillStyle = '#ff8a1a';
	c.beginPath();
	c.moveTo(10, -19 + bob);
	c.lineTo(14, -20 + bob);
	c.lineTo(10.4, -18 + bob);
	c.lineTo(14, -16 + bob);
	c.lineTo(10, -17 + bob);
	c.closePath();
	c.fill();
	c.fillStyle = '#ff3b3b';
	c.beginPath();
	c.arc(6.6, -21 + bob, 1.3, 0, Math.PI * 2);
	c.arc(8.4, -21.4 + bob, 1.2, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#111';
	c.beginPath();
	c.arc(8.4, -18.6 + bob, 0.7, 0, Math.PI * 2);
	c.fill();
	// legs
	c.strokeStyle = '#ff8a1a';
	c.lineWidth = 1;
	const w = Math.sin(t * 16) * 2;
	c.beginPath();
	c.moveTo(-1, -1.5);
	c.lineTo(-1 + w, 0);
	c.moveTo(2, -1.5);
	c.lineTo(2 - w, 0);
	c.stroke();
	c.restore();
}

function discoBall(c: Ctx, r: number, t: number) {
	const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
	g.addColorStop(0, '#ffffff');
	g.addColorStop(0.5, '#b9c3cf');
	g.addColorStop(1, '#5a6470');
	c.fillStyle = g;
	c.beginPath();
	c.arc(0, 0, r, 0, Math.PI * 2);
	c.fill();
	c.save();
	c.clip();
	c.strokeStyle = 'rgba(40,50,60,0.55)';
	c.lineWidth = 0.6;
	for (let i = -3; i <= 3; i++) {
		c.beginPath();
		c.ellipse(0, 0, r, Math.abs(r * (i / 3.5)), 0, 0, Math.PI * 2);
		c.stroke();
	}
	const turn = (t * 1.5) % 1;
	for (let i = -4; i <= 4; i++) {
		const x = ((i + turn) / 4) * r;
		c.beginPath();
		c.ellipse(0, 0, Math.abs(x), r, 0, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
	// glints
	c.fillStyle = 'rgba(255,255,255,0.9)';
	for (let i = 0; i < 3; i++) {
		const a = t * 3 + i * 2.1;
		c.fillRect(Math.cos(a) * r * 0.6 - 0.8, Math.sin(a * 1.3) * r * 0.5 - 0.8, 1.6, 1.6);
	}
}

/** the gadget's icon, centred on (0,0), about 20 units wide */
export function gadgetIcon(c: Ctx, id: GadgetId, t = 0) {
	c.save();
	c.lineJoin = 'round';
	c.lineCap = 'round';
	switch (id) {
		case 'knives':
			if (drawSprite(c, 'knives', 0, 0, 23)) break;
			for (const a of [-0.5, 0, 0.5]) {
				c.save();
				c.translate(-4, 5);
				c.rotate(-Math.PI / 2 + a);
				blade(c, 13);
				c.restore();
			}
			c.fillStyle = '#c0392b';
			c.fillRect(-8, 3, 8, 3.5);
			break;
		case 'boots':
			if (drawSprite(c, 'boots', 0, 0, 24)) break;
			// a chunky red boot with fins and a flame from the sole
			c.fillStyle = '#ff7a2a';
			c.beginPath();
			c.moveTo(-2, 8);
			c.lineTo(2, 15 + Math.sin(t * 30) * 2);
			c.lineTo(6, 8);
			c.fill();
			c.fillStyle = '#d6332a';
			c.strokeStyle = '#4a0f0a';
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(-5, -9);
			c.lineTo(3, -9);
			c.lineTo(3, 1);
			c.lineTo(10, 3);
			c.lineTo(10, 8);
			c.lineTo(-5, 8);
			c.closePath();
			c.fill();
			c.stroke();
			c.fillStyle = '#c7ced6';
			c.fillRect(-5, 5, 15, 3);
			c.beginPath();
			c.moveTo(-5, -4);
			c.lineTo(-10, 2);
			c.lineTo(-5, 2);
			c.closePath();
			c.fill();
			c.fillStyle = '#ffd23a';
			c.fillRect(-4, -6, 6, 2);
			break;
		case 'boomerang':
			c.save();
			c.rotate(t * 14);
			if (drawSprite(c, 'boomerang', 0, 0, 23)) {
				c.restore();
				break;
			}
			c.strokeStyle = '#3a4048';
			c.fillStyle = '#e8edf2';
			c.lineWidth = 0.8;
			c.beginPath();
			c.moveTo(-10, 4);
			c.quadraticCurveTo(-2, -4, 0, -10);
			c.quadraticCurveTo(1, -2, 10, 4);
			c.quadraticCurveTo(0, 0, -10, 4);
			c.closePath();
			c.fill();
			c.stroke();
			c.fillStyle = '#ffd23a';
			c.beginPath();
			c.arc(0, -1.5, 2.2, 0, Math.PI * 2);
			c.fill();
			c.restore();
			break;
		case 'tesla':
			if (drawSprite(c, 'tesla', 0, 0, 26)) break;
			c.fillStyle = '#2f3a48';
			c.strokeStyle = '#0f141a';
			c.lineWidth = 0.9;
			c.beginPath();
			c.roundRect(-7, -3, 12, 12, 3);
			c.fill();
			c.stroke();
			for (let i = 0; i < 3; i++) c.fillRect(-6 + i * 3.6, -9, 2.8, 7);
			c.fillStyle = '#7ad8ff';
			c.shadowColor = '#7ad8ff';
			c.shadowBlur = 6;
			c.beginPath();
			c.moveTo(6, -10);
			c.lineTo(1, -1);
			c.lineTo(5, -1);
			c.lineTo(0, 10);
			c.lineTo(9, -3);
			c.lineTo(5, -3);
			c.lineTo(10, -10);
			c.closePath();
			c.fill();
			break;
		case 'disco':
			if (drawSprite(c, 'disco', 0, 0, 22)) break;
			discoBall(c, 8.5, t);
			c.fillStyle = '#ff5cd0';
			c.fillRect(-1, -12, 2, 4);
			break;
		case 'hole': {
			c.save();
			c.rotate(t * 3);
			if (drawSprite(c, 'hole', 0, 0, 24)) {
				c.restore();
				break;
			}
			for (let i = 0; i < 3; i++) {
				c.strokeStyle = ['#a070ff', '#5c2dbd', '#e0c8ff'][i];
				c.lineWidth = 1.6;
				c.beginPath();
				c.arc(0, 0, 9 - i * 2, i * 2, i * 2 + 4);
				c.stroke();
			}
			c.restore();
			c.fillStyle = '#05010c';
			c.beginPath();
			c.arc(0, 0, 4.5, 0, Math.PI * 2);
			c.fill();
			break;
		}
		case 'cloud':
			if (drawSprite(c, 'cloud', 0, 0, 25)) break;
			// a puff of holk haze: soft sage smoke lit from the upper left, a teal shade low right, no cartoon outline
			c.fillStyle = memoGrad(c, 'gi-cloud', () => {
				const g = c.createLinearGradient(-9, -8, 8, 8);
				g.addColorStop(0, '#d2d8a6');
				g.addColorStop(0.5, '#929f66');
				g.addColorStop(1, '#4c5a44');
				return g;
			});
			c.beginPath();
			c.arc(-5, 2, 5, 0, Math.PI * 2);
			c.arc(1, -2, 6.5, 0, Math.PI * 2);
			c.arc(6, 3, 4.5, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = 'rgba(10,14,14,0.5)';
			c.lineWidth = 0.5;
			c.stroke();
			// a warm rim where the light hits the top
			c.strokeStyle = 'rgba(255,224,170,0.45)';
			c.lineWidth = 0.7;
			c.beginPath();
			c.arc(1, -2, 6, Math.PI * 1.05, Math.PI * 1.6);
			c.stroke();
			c.fillStyle = WF.hudText;
			c.font = `800 6px ${WF_FONT}`;
			c.textAlign = 'center';
			c.fillText('420', 0, 4);
			break;
		case 'burger':
			if (drawSprite(c, 'burger', 0, 0, 21)) break;
			burgerShape(c, 9);
			break;
		case 'chicken':
			if (drawSprite(c, 'chicken', 0, 0, 21)) break;
			c.translate(-2, 10);
			chickenShape(c, 0.85, t, 1);
			break;
	}
	c.restore();
}

/** a gadget crate lying in the level: an olive supply case lit from the upper left, a lamp in the gadget's colour,
 * the icon floating over it in a soft glow, its name when you're close (war-film look, 2026-11-30) */
export function drawCrate(c: Ctx, k: Pickup, t: number, near: boolean, swapKey: string | null) {
	const info = GADGET_BY_ID.get(k.gadget!)!;
	const bob = Math.sin(t * 3 + k.uid) * 2;
	c.save();
	c.translate(k.x, k.y + 6);
	// its colour pooling on the floor
	glow(c, 0, -2, 30, 7, info.col, 0.4);
	// the case: olive steel, a darker lid band, two latches, a stencilled "?"
	c.fillStyle = 'rgba(10,12,10,0.4)';
	c.beginPath();
	c.ellipse(2, 0, 11, 1.8, 0, 0, Math.PI * 2);
	c.fill();
	box(c, -9, -14, 18, 14, 2, '#565a40');
	c.fillStyle = 'rgba(10,14,14,0.35)';
	c.fillRect(-9, -10, 18, 1);
	c.fillStyle = 'rgba(255,215,160,0.18)';
	c.fillRect(-9, -9, 18, 0.6);
	c.fillStyle = '#2a2c22';
	c.fillRect(-7, -11.5, 2.4, 3);
	c.fillRect(4.6, -11.5, 2.4, 3);
	c.globalAlpha = 0.8;
	c.font = `800 7px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = '#d8ccaa';
	c.fillText('?', -1, -2.5);
	c.globalAlpha = 1;
	lamp(c, 5, -4.5, info.col, 0.75 + 0.25 * Math.sin(t * 5 + k.uid), 1.2);
	// the icon above it
	c.translate(0, -28 + bob);
	glow(c, 0, 0, 16, 16, info.col, 0.45);
	c.scale(0.8, 0.8);
	gadgetIcon(c, info.id, t);
	c.restore();
	if (near) {
		c.save();
		c.font = `800 8px ${WF_FONT}`;
		c.textAlign = 'center';
		c.lineWidth = 3;
		c.lineJoin = 'round';
		c.strokeStyle = 'rgba(8,10,10,0.78)';
		c.fillStyle = mix(info.col, WF.hudText, 0.3);
		const line = swapKey ? `${swapKey}: SWAP FOR ${info.name.toUpperCase()}` : info.name.toUpperCase();
		c.strokeText(line, k.x, k.y - 40);
		c.fillText(line, k.x, k.y - 40);
		c.font = `600 7px ${WF_FONT}`;
		c.fillStyle = WF.hudText;
		c.strokeText(info.blurb, k.x, k.y - 31);
		c.fillText(info.blurb, k.x, k.y - 31);
		c.restore();
	}
}

/** fields under the fighters: disco lights, the black hole's swirl */
export function drawFieldsBack(c: Ctx, kit: Gadgets, t: number) {
	for (const f of kit.fields) {
		const fade = f.kind === 'hole' ? Math.min(1, f.t * 4) : Math.min(1, f.t * 3, (f.life - f.t) * 1.5);
		if (fade <= 0) continue;
		if (f.kind === 'disco') disco(c, f, t, fade);
		else if (f.kind === 'hole') hole(c, f, t, fade);
	}
}

const BEAMS = ['#ff5cd0', '#5ce1ff', '#ffd23a', '#6dff8a', '#ff6a3a', '#b98cff'];

function disco(c: Ctx, f: Field, t: number, a: number) {
	const bx = f.x, by = f.y - 150;
	c.save();
	c.globalCompositeOperation = 'lighter';
	// coloured spotlights sweeping the floor
	for (let i = 0; i < 6; i++) {
		const ang = Math.PI / 2 + Math.sin(t * (1.3 + i * 0.17) + i * 1.7) * 0.75;
		const len = 210;
		const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
		const w = 26;
		const gr = c.createLinearGradient(bx, by, ex, ey);
		gr.addColorStop(0, BEAMS[i] + '00');
		gr.addColorStop(1, BEAMS[i] + Math.round(a * 70).toString(16).padStart(2, '0'));
		c.fillStyle = gr;
		c.beginPath();
		c.moveTo(bx, by);
		c.lineTo(ex - Math.sin(ang) * w, ey + Math.cos(ang) * w);
		c.lineTo(ex + Math.sin(ang) * w, ey - Math.cos(ang) * w);
		c.closePath();
		c.fill();
		c.fillStyle = BEAMS[i] + Math.round(a * 90).toString(16).padStart(2, '0');
		c.beginPath();
		c.ellipse(ex, Math.min(ey, f.y), w, w * 0.25, 0, 0, Math.PI * 2);
		c.fill();
	}
	// a flashing dance floor under it
	for (let i = -5; i < 5; i++) {
		const on = (Math.floor(t * 2.4) + i) % 3 === 0;
		if (!on) continue;
		c.fillStyle = BEAMS[(i + 6) % 6] + Math.round(a * 60).toString(16).padStart(2, '0');
		c.fillRect(f.x + i * 26, f.y - 3, 24, 4);
	}
	c.restore();
	// the string and the ball
	c.strokeStyle = 'rgba(200,200,210,0.7)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(bx, by - 60);
	c.lineTo(bx, by - 11);
	c.stroke();
	c.save();
	c.translate(bx, by);
	c.globalAlpha = a;
	discoBall(c, 11, t);
	c.restore();
}

function hole(c: Ctx, f: Field, t: number, a: number) {
	const end = f.t > f.life - 0.3;
	const r = 30 + Math.sin(t * 20) * 2 + (end ? 20 : 0);
	c.save();
	c.globalAlpha = a;
	c.translate(f.x, f.y);
	// lensing halo
	const halo = c.createRadialGradient(0, 0, r * 0.5, 0, 0, f.r * 0.7);
	halo.addColorStop(0, 'rgba(120,60,255,0.45)');
	halo.addColorStop(0.5, 'rgba(60,20,140,0.18)');
	halo.addColorStop(1, 'rgba(20,0,60,0)');
	c.fillStyle = halo;
	c.beginPath();
	c.arc(0, 0, f.r * 0.7, 0, Math.PI * 2);
	c.fill();
	// the swirl
	c.lineCap = 'round';
	for (let i = 0; i < 9; i++) {
		const rr = r + 10 + i * 9;
		const sp = t * (6 - i * 0.45) + i;
		c.strokeStyle = i % 2 ? `rgba(200,170,255,${0.6 - i * 0.05})` : `rgba(140,80,255,${0.7 - i * 0.06})`;
		c.lineWidth = 2.4 - i * 0.18;
		c.beginPath();
		c.arc(0, 0, rr, sp, sp + 2.2);
		c.stroke();
	}
	// the event horizon
	c.fillStyle = '#000';
	c.shadowColor = '#b080ff';
	c.shadowBlur = 18;
	c.beginPath();
	c.arc(0, 0, r * 0.62, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

/** projectiles, lightning, the cloud's smoke, the bits (drawn over the fighters) */
export function drawGadgetsFront(c: Ctx, g: Mayhem, t: number) {
	const kit = g.kit;
	for (const s of kit.shots) shotArt(c, s, t);
	// chain lightning: a jagged double bolt, redrawn every frame
	for (const z of kit.zaps) {
		const a = Math.min(1, z.t * 5);
		c.save();
		c.globalCompositeOperation = 'lighter';
		c.lineJoin = 'round';
		for (const [w, col] of [[5, `rgba(80,180,255,${0.35 * a})`], [1.6, `rgba(230,250,255,${a})`]] as const) {
			c.strokeStyle = col;
			c.lineWidth = w === 5 ? 7 : w;
			c.beginPath();
			for (let i = 0; i < z.pts.length - 1; i++) {
				const p0 = z.pts[i], p1 = z.pts[i + 1];
				if (i === 0) c.moveTo(p0.x, p0.y);
				const n = 7;
				for (let j = 1; j <= n; j++) {
					const k = j / n;
					const jit = j === n ? 0 : (Math.random() - 0.5) * 18;
					c.lineTo(p0.x + (p1.x - p0.x) * k + jit * 0.4, p0.y + (p1.y - p0.y) * k + jit);
				}
			}
			c.stroke();
		}
		c.restore();
	}
	for (const q of kit.fx) {
		const k = Math.max(0, q.life / q.max);
		if (q.kind === 'puff') {
			c.fillStyle = q.col + Math.round(k * 0.33 * 255).toString(16).padStart(2, '0');
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
			c.fill();
		} else if (q.kind === 'flame') {
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.fillStyle = q.col;
			c.globalAlpha = k;
			c.beginPath();
			c.arc(q.x, q.y, q.r * (0.5 + k * 0.6), 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (q.kind === 'feather') {
			c.save();
			c.translate(q.x, q.y);
			c.rotate(Math.sin(q.life * 5 + q.spin) * 0.8);
			c.globalAlpha = Math.min(1, k * 2);
			c.fillStyle = q.col;
			c.beginPath();
			c.ellipse(0, 0, q.r, q.r * 0.38, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (q.kind === 'dot') {
			c.save();
			c.translate(q.x, q.y);
			c.rotate(q.life * q.spin);
			c.globalAlpha = Math.min(1, k * 3);
			c.fillStyle = q.col;
			c.fillRect(-q.r, -q.r * 0.5, q.r * 2, q.r);
			c.restore();
		} else {
			c.fillStyle = q.col;
			c.globalAlpha = k;
			c.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r);
			c.globalAlpha = 1;
		}
	}
	// the rocket boots' jets on the player's feet
	if (kit.thrust && g.player.hp > 0) {
		const p = g.player;
		c.save();
		c.globalCompositeOperation = 'lighter';
		const jet = c.createRadialGradient(p.x, p.y + 4, 1, p.x, p.y + 4, 26);
		jet.addColorStop(0, 'rgba(255,240,170,0.8)');
		jet.addColorStop(0.4, 'rgba(255,120,40,0.4)');
		jet.addColorStop(1, 'rgba(255,60,0,0)');
		c.fillStyle = jet;
		c.fillRect(p.x - 26, p.y - 22, 52, 52);
		c.restore();
	}
}

function shotArt(c: Ctx, s: Shot, t: number) {
	c.save();
	c.translate(s.x, s.y);
	switch (s.kind) {
		case 'boomerang':
			c.shadowColor = '#ffd23a';
			c.shadowBlur = 6;
			c.scale(1.1, 1.1);
			gadgetIcon(c, 'boomerang', t);
			break;
		case 'burger':
			c.rotate(s.vx * 0.004 * Math.sin(t * 10));
			if (!drawSprite(c, 'burger', 0, 0, 19)) burgerShape(c, 8);
			break;
		case 'chicken': {
			// the designer's chicken (sprites.ts), feet on the floor, facing where it runs, a small hop while it runs
			c.save();
			c.scale(s.dir, 1);
			const ok = drawSprite(c, 'chicken', 2, s.onGround ? -Math.abs(Math.sin(t * 14)) * 1.2 : 0, 24, 0.5, 0.95);
			c.restore();
			if (!ok) chickenShape(c, 1, s.onGround ? t : 0, s.dir);
		}
			if (s.onGround) {
				// a target sign over it: they are all aiming here
				c.strokeStyle = `rgba(255,60,60,${0.5 + Math.sin(t * 8) * 0.3})`;
				c.lineWidth = 1;
				c.beginPath();
				c.arc(0, -36, 5, 0, Math.PI * 2);
				c.moveTo(-8, -36);
				c.lineTo(8, -36);
				c.moveTo(0, -44);
				c.lineTo(0, -28);
				c.stroke();
			}
			break;
		case 'disco':
			discoBall(c, 6, t);
			break;
		case 'hole':
			c.rotate(t * 8);
			gadgetIcon(c, 'hole', t);
			break;
		case 'cloud':
			// a little green grenade can with a leaf, trailing smoke
			c.rotate(t * 10);
			c.fillStyle = '#2f8a3a';
			c.strokeStyle = '#0f3a14';
			c.lineWidth = 0.8;
			c.beginPath();
			c.roundRect(-4, -6, 8, 12, 2);
			c.fill();
			c.stroke();
			c.fillStyle = '#9dff8a';
			c.fillRect(-4, -1, 8, 2);
			break;
	}
	c.restore();
}

/** the green smoke of a Holk Cloud (over everyone, so they're hidden in it) */
export function drawClouds(c: Ctx, kit: Gadgets, t: number) {
	for (const f of kit.fields) {
		if (f.kind !== 'cloud') continue;
		const a = Math.min(1, f.t * 2, (f.life - f.t) / 1.5);
		if (a <= 0) continue;
		for (let i = 0; i < 16; i++) {
			const ang = i * 2.4 + t * 0.25 * (i % 2 ? 1 : -1);
			const rr = f.r * (0.25 + ((i * 37) % 10) / 14);
			const x = f.x + Math.cos(ang) * rr, y = f.y + Math.sin(ang) * rr * 0.5;
			const r = 34 + ((i * 13) % 20) + Math.sin(t + i) * 4;
			// one cached gradient scaled per puff (16 per cloud every frame); the Holk green, a little smokier
			glow(c, x, y, r, r, '#96e09e', 0.38 * a);
		}
	}
}

/** a dancing enemy bounces and sways on the beat (render.ts wraps drawEnemy in this) */
export function danceAround(c: Ctx, e: Fighter, t: number, draw: () => void) {
	if (!e.dance || e.dance <= 0) {
		draw();
		return;
	}
	const beat = Math.abs(Math.sin(t * Math.PI / 0.42 + e.uid));
	c.save();
	c.translate(e.x, e.y - beat * 6);
	c.rotate(Math.sin(t * Math.PI / 0.84 + e.uid) * 0.18);
	c.translate(-e.x, -e.y);
	draw();
	c.restore();
}

/** a HUD panel (STILGUIDE §7): dark war-grey with depth, a soft shadow, a light inner edge on top, the thin hot edge */
function hudPanel(c: Ctx, x: number, y: number, w: number, h: number) {
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.roundRect(x + 1, y + 2, w, h, 4);
	c.fill();
	const g = memoGrad(c, `gh-panel|${w}|${h}|${x}|${y}`, () => {
		const gr = c.createLinearGradient(0, y, 0, y + h);
		gr.addColorStop(0, 'rgba(46,48,40,0.92)');
		gr.addColorStop(1, 'rgba(18,19,16,0.92)');
		return gr;
	});
	c.beginPath();
	c.roundRect(x, y, w, h, 4);
	c.fillStyle = g;
	c.fill();
	c.strokeStyle = 'rgba(255,196,60,0.6)';
	c.lineWidth = 0.7;
	c.stroke();
	c.fillStyle = 'rgba(255,220,170,0.14)';
	c.fillRect(x + 3, y + 1, w - 6, 0.8);
}

/** the gadget readout at the bottom middle of the screen (screen space: VW × VH) */
export function drawGadgetHud(c: Ctx, kit: Gadgets, vw: number, vh: number, key: string, t: number) {
	const slot = kit.slot;
	const boots = kit.fuel > 0;
	if (!slot && !boots) return;
	const w = (slot ? 118 : 0) + (boots ? 62 : 0) + (slot && boots ? 6 : 0);
	let x = vw / 2 - w / 2;
	// sits just above the bottom film bar (MayhemPage letterbox HUD, ~6.6 % of the height)
	const y = vh - 48;
	c.save();
	c.textBaseline = 'middle';
	if (slot) {
		const info = GADGET_BY_ID.get(slot.id)!;
		hudPanel(c, x, y, 118, 24);
		// the icon in a dark well with the gadget's colour glowing faintly behind it
		c.fillStyle = 'rgba(6,8,8,0.55)';
		c.beginPath();
		c.roundRect(x + 3, y + 3, 20, 18, 3);
		c.fill();
		glow(c, x + 13, y + 12, 11, 10, info.col, 0.3);
		c.save();
		c.translate(x + 13, y + 12);
		c.scale(0.8, 0.8);
		gadgetIcon(c, slot.id, t);
		c.restore();
		c.textAlign = 'left';
		c.font = `700 8px ${WF_FONT}`;
		// the gadget's own colour, toned toward the film's off-white so a neon name (holk green, disco pink) sits in the palette
		c.fillStyle = mix(info.col, WF.hudText, 0.4);
		c.fillText(info.name.toUpperCase(), x + 27, y + 8.5);
		c.fillStyle = WF.hudText;
		c.font = `600 7px ${WF_FONT}`;
		c.fillText(slot.id === 'boomerang' ? `[${key}] THROW · COMES BACK` : `[${key}] USE · ×${slot.uses}`, x + 27, y + 17);
		x += 124;
	}
	if (boots) {
		hudPanel(c, x, y, 62, 24);
		c.save();
		c.translate(x + 11, y + 11);
		c.scale(0.6, 0.6);
		gadgetIcon(c, 'boots', t);
		c.restore();
		const info = GADGET_BY_ID.get('boots')!;
		// the fuel meter: slanted like the health meter, red → orange with a thin yellow edge
		const mx = x + 22, my = y + 13, mw = 34;
		c.beginPath();
		c.moveTo(mx + 1.5, my);
		c.lineTo(mx + mw + 1.5, my);
		c.lineTo(mx + mw, my + 4);
		c.lineTo(mx, my + 4);
		c.closePath();
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.fill();
		c.strokeStyle = 'rgba(255,196,60,0.7)';
		c.lineWidth = 0.5;
		c.stroke();
		const f = Math.max(0, Math.min(1, kit.fuel / info.max));
		c.fillStyle = memoGrad(c, `gh-fuel|${mx}|${kit.thrust}`, () => {
			const g = c.createLinearGradient(mx, 0, mx + mw, 0);
			g.addColorStop(0, kit.thrust ? WF.fire2 : WF.red);
			g.addColorStop(1, kit.thrust ? WF.fire3 : WF.redHot);
			return g;
		});
		c.beginPath();
		c.moveTo(mx + 1.8, my + 0.6);
		c.lineTo(mx + 1.8 + (mw - 0.6) * f, my + 0.6);
		c.lineTo(mx + 0.6 + (mw - 0.6) * f, my + 3.4);
		c.lineTo(mx + 0.6, my + 3.4);
		c.closePath();
		c.fill();
		c.textAlign = 'left';
		c.font = `700 7px ${WF_FONT}`;
		c.fillStyle = WF.hudText;
		c.fillText('BOOTS', x + 22, y + 7.5);
	}
	c.restore();
}

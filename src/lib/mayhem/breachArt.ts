/**
 * Abscars Madness: the breach special's pictures (breach.ts). All our own drawings, in the war-film look
 * (ritningar/art-style/STILGUIDE.md, redrawn 2026-11-30):
 * - `drawBreachDoor`: the reinforced door that appears in the level with a charge and a 3-2-1 on it (world coords).
 * - `drawBreach`: the first-person room at dusk (a broken window on the left lets the low sun in, a burning barrel,
 *   plaster walls, rubble, desks / crates / sofas, gunmen popping up, the hostage with a DON'T SHOOT tag), your own
 *   gun in the corner (its camo picture), tracers, the crosshair, slow motion and hits, letterbox bars + HUD.
 * - `drawLootRush`: the vault minigame: a chrome vault door under a caged work lamp, loot raining, the bag, alarm
 *   bombs, the timer.
 * The two full-screen ones draw on a 480 × 270 picture stretched to the canvas (the same shape as the game's view),
 * so the hit test in breach.ts and the picture agree: the art draws inside `targetBox`, never outside it.
 * Still layers are baked once per canvas size (warfilm `baked`); only fire, smoke, sparks, dust and people move.
 */
import { drawBackdrop, drawSprite, miniPic } from './miniPics.ts';
import { BAG_Y, BH, BREACH_HP, BW, KICK_T, LOOT_T, STRIKES, targetBox, type BreachRoom, type LootRush, type Target } from './breach.ts';
import type { GunPic } from './painter.ts';
import { CHROME_EDGE, WF, WF_FONT, baked, chromeGrad, dust, fireGlow, flame, lightGrad, litCol, memoGrad, mix, shadeCol, sideGrad, smokeBall, sparks } from './warfilm.ts';
import { fireText, hintPlate, hudPlate, hudText, letterbox, motionOK, roomGrade, roomGrain, slantBar, sparkBurst, wfBanner } from './roomFx.ts';

type Ctx = CanvasRenderingContext2D;
/** the soft dark edge the guide allows instead of black outlines */
const EDGE = 'rgba(10,14,14,0.5)';
/** the letterbox bars (≈ 6.5 % of the height); everything that matters sits between them */
const BAR = 17;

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
/** a remembered left → right warm / base / teal gradient (local coords, so a key per size is enough) */
function side(c: Ctx, key: string, x0: number, x1: number, col: string) {
	return memoGrad(c, `bs-${key}-${x0}-${x1}-${col}`, () => sideGrad(c, x0, x1, col));
}
const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return s - Math.floor(s);
};

// ===================== the door in the level =====================

/** the door that turns up in the level: a riveted steel door, worn hazard bands, a charge with a blinking light and a countdown */
export function drawBreachDoor(c: Ctx, x: number, foot: number, t: number, total: number) {
	const k = Math.min(1, t / 0.3);
	const h = 138, w = 46;
	c.save();
	c.globalAlpha = k;
	// the frame: dark concrete jambs, lit on the left
	c.fillStyle = sideGrad(c, x - w / 2 - 7, x + w / 2 + 7, WF.concreteDark);
	c.beginPath();
	c.roundRect(x - w / 2 - 7, foot - h - 9, w + 14, h + 9, [3, 3, 0, 0]);
	c.fill();
	// the door leaf: steel, warm on the left, teal on the right, a lit top lip
	c.fillStyle = sideGrad(c, x - w / 2, x + w / 2, WF.steel);
	c.fillRect(x - w / 2, foot - h, w, h);
	c.fillStyle = 'rgba(255,210,150,0.18)';
	c.fillRect(x - w / 2, foot - h, w, 1.2);
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.strokeRect(x - w / 2, foot - h, w, h);
	// two pressed panels
	for (const [py, ph] of [[foot - h + 10, 40], [foot - 44, 36]] as const) {
		c.fillStyle = 'rgba(0,0,0,0.18)';
		c.fillRect(x - w / 2 + 6, py, w - 12, ph);
		c.fillStyle = 'rgba(255,210,150,0.12)';
		c.fillRect(x - w / 2 + 6, py + ph - 1, w - 12, 1);
	}
	// rivets with a lit dot
	for (let yy = foot - h + 7; yy < foot - 4; yy += 16)
		for (const rx of [x - w / 2 + 3, x + w / 2 - 4]) {
			c.fillStyle = 'rgba(0,0,0,0.4)';
			c.fillRect(rx, yy, 2.2, 2.2);
			c.fillStyle = 'rgba(255,215,160,0.35)';
			c.fillRect(rx, yy, 1, 1);
		}
	// worn hazard band (muted)
	c.save();
	c.beginPath();
	c.rect(x - w / 2, foot - 60, w, 10);
	c.clip();
	c.fillStyle = '#2a2622';
	c.fillRect(x - w / 2, foot - 60, w, 10);
	c.fillStyle = '#b8862c';
	for (let i = -2; i < 8; i++) {
		c.beginPath();
		c.moveTo(x - w / 2 + i * 9, foot - 50);
		c.lineTo(x - w / 2 + i * 9 + 4.5, foot - 50);
		c.lineTo(x - w / 2 + i * 9 + 14.5, foot - 60);
		c.lineTo(x - w / 2 + i * 9 + 10, foot - 60);
		c.closePath();
		c.fill();
	}
	c.fillStyle = 'rgba(29,58,66,0.3)';
	c.fillRect(x, foot - 60, w / 2, 10);
	c.restore();
	// the charge: a putty brick taped on, a wire, a light
	const blink = Math.floor(t * (t > total * 0.66 ? 10 : 4)) % 2 === 0;
	c.fillStyle = lightGrad(c, x - 11, foot - 93, 22, 15, WF.sand);
	c.beginPath();
	c.roundRect(x - 11, foot - 93, 22, 15, 1.5);
	c.fill();
	c.strokeStyle = EDGE;
	c.stroke();
	c.fillStyle = WF.sandDark;
	c.fillRect(x - 11, foot - 87, 22, 2.4);
	c.fillStyle = WF.gunDark;
	c.fillRect(x + 3, foot - 92, 7, 5);
	if (blink) {
		c.fillStyle = rg(c, x + 6.5, foot - 89.5, 7, [[0, 'rgba(255,60,30,0.75)'], [1, 'rgba(255,40,20,0)']]);
		c.fillRect(x - 1, foot - 97, 15, 15);
	}
	c.fillStyle = blink ? '#ffe2d6' : '#5a140c';
	c.beginPath();
	c.arc(x + 6.5, foot - 89.5, 1.6, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#1c1a17';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x - 11, foot - 84);
	c.quadraticCurveTo(x - 22, foot - 70, x - 30, foot - 66);
	c.stroke();
	// the countdown, in the score's fire gradient
	const left = Math.max(1, Math.ceil(((total - t) / total) * 3));
	c.restore();
	c.save();
	c.globalAlpha = k;
	c.translate(x, foot - h - 16);
	fireText(c, String(left), 0, 0, 26, 'center');
	c.restore();
	// the last moment: a warm white-out
	if (t > total - 0.18) {
		c.save();
		c.fillStyle = `rgba(255,236,200,${Math.min(1, (t - (total - 0.18)) / 0.18)})`;
		c.fillRect(x - 2000, foot - 2000, 4000, 4000);
		c.restore();
	}
}

// ===================== the room's people =====================

const VEST = ['#5a5e40', '#4a4f4a', '#6a5e44', '#3e4236'];
const MASK = ['#1e211f', '#2a2c24', '#2e2620', '#1e2226'];

/** a limb as the guide draws arms: base stroke, a teal stroke on the shadow side, a warm highlight on the lit side */
function limb(c: Ctx, path: () => void, w: number, col: string) {
	c.strokeStyle = EDGE;
	c.lineWidth = w + 0.8;
	path();
	c.stroke();
	c.strokeStyle = col;
	c.lineWidth = w;
	path();
	c.stroke();
	c.save();
	c.translate(w * 0.22, w * 0.08);
	c.strokeStyle = shadeCol(col);
	c.lineWidth = w * 0.45;
	path();
	c.stroke();
	c.restore();
	c.save();
	c.translate(-w * 0.24, -w * 0.08);
	c.strokeStyle = litCol(col);
	c.lineWidth = w * 0.3;
	path();
	c.stroke();
	c.restore();
}

function hostage(c: Ctx, o: Target, s: number, hr: number, t: number) {
	// trousers
	for (const lx of [-12, 1]) {
		c.fillStyle = side(c, `hl${s}`, lx * s, (lx + 11) * s, '#3e4148');
		c.beginPath();
		c.roundRect(lx * s, 62 * s, 11 * s, 42 * s, 3 * s);
		c.fill();
		c.stroke();
	}
	// arms up, waving a little
	const wave = Math.sin(t * 7 + o.id) * 3 * s;
	for (const sx of [-1, 1])
		limb(
			c,
			() => {
				c.beginPath();
				c.moveTo(sx * 12 * s, 26 * s);
				c.lineTo(sx * 22 * s, 8 * s);
				c.lineTo(sx * 20 * s - sx * wave, -8 * s);
			},
			5.5 * s,
			'#cfc7b2'
		);
	c.lineWidth = Math.max(0.5, 0.6 * s);
	c.strokeStyle = EDGE;
	// the shirt
	c.fillStyle = side(c, `hs${s}`, -14 * s, 14 * s, '#d2cab6');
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
	// sweat-dark creases + the collar + a muted tie
	c.fillStyle = 'rgba(29,58,66,0.18)';
	c.fillRect(6 * s, 24 * s, 7 * s, 38 * s);
	c.fillStyle = '#ece4d0';
	c.beginPath();
	c.moveTo(-6 * s, 18 * s);
	c.lineTo(0, 25 * s);
	c.lineTo(-2 * s, 18 * s);
	c.moveTo(6 * s, 18 * s);
	c.lineTo(0, 25 * s);
	c.lineTo(2 * s, 18 * s);
	c.fill();
	c.fillStyle = side(c, `ht${s}`, -2.6 * s, 2.6 * s, '#8a2a24');
	c.beginPath();
	c.moveTo(-1.6 * s, 22 * s);
	c.lineTo(1.6 * s, 22 * s);
	c.lineTo(2.6 * s, 42 * s);
	c.lineTo(0, 46 * s);
	c.lineTo(-2.6 * s, 42 * s);
	c.closePath();
	c.fill();
	for (const sx of [-1, 1]) {
		c.fillStyle = side(c, `hh${s}`, -4 * s, 4 * s, WF.skin);
		c.save();
		c.translate(sx * 20 * s - sx * wave, -10 * s);
		c.beginPath();
		c.arc(0, 0, 4 * s, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.restore();
	}
	// the head: lit from the left, wide eyes, open mouth
	c.fillStyle = side(c, `hf${s}`, -hr, hr, '#c89474');
	c.beginPath();
	c.arc(0, hr, hr, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = '#3a2618';
	c.beginPath();
	c.moveTo(-hr, hr * 0.9);
	c.quadraticCurveTo(-hr, -hr * 0.2, 0, -hr * 0.05);
	c.quadraticCurveTo(hr * 1.1, -hr * 0.1, hr, hr * 0.8);
	c.quadraticCurveTo(hr * 0.3, hr * 0.3, -hr, hr * 0.9);
	c.fill();
	c.fillStyle = 'rgba(255,200,140,0.25)';
	c.beginPath();
	c.ellipse(-hr * 0.45, hr * 0.25, hr * 0.35, hr * 0.12, -0.4, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ece6d6';
	c.beginPath();
	c.arc(-hr * 0.38, hr * 1.02, hr * 0.22, 0, Math.PI * 2);
	c.arc(hr * 0.38, hr * 1.02, hr * 0.22, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#16120e';
	c.beginPath();
	c.arc(-hr * 0.38, hr * 1.04, hr * 0.1, 0, Math.PI * 2);
	c.arc(hr * 0.38, hr * 1.04, hr * 0.1, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#3a0e0a';
	c.beginPath();
	c.ellipse(0, hr * 1.55, hr * 0.2, hr * 0.26, 0, 0, Math.PI * 2);
	c.fill();
	if (!o.dead) {
		// the tag stays bright green: it's what tells you not to shoot
		const fs = Math.max(7, 8 * s);
		c.font = `800 ${fs}px ${WF_FONT}`;
		const tw = c.measureText("DON'T SHOOT").width + 10 * s;
		hintPlate(c, -tw / 2, -30 * s, tw, 13 * s, 'rgba(110,255,140,0.85)');
		c.textAlign = 'center';
		c.fillStyle = '#8dff9a';
		c.fillText("DON'T SHOOT", 0, -20.5 * s);
	}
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
	c.strokeStyle = EDGE;
	c.lineWidth = Math.max(0.5, 0.6 * s);
	const hr = b.headR;
	// the GPT-painted figures (miniPics.ts, 2026-12-02) when they have loaded
	const spr = o.kind === 'hostage' ? 'breach-hostage' : o.dead ? 'breach-thug-hit' : 'breach-thug';
	if (miniPic(spr)) {
		drawSprite(c, spr, 0, 104 * s, 112 * s, 0.5, 1);
		if (o.kind !== 'hostage') gunmanFx(c, o, s, hr, t, 34 * s);
		c.restore();
		return;
	}
	if (o.kind === 'hostage') {
		hostage(c, o, s, hr, t);
		c.restore();
		return;
	}
	const vest = VEST[o.tone % VEST.length];
	const aimY = (o.up >= 1 ? 36 : 40) * s;
	// legs with knee pads
	for (const lx of [-12, 1.5]) {
		c.fillStyle = side(c, `gl${s}`, lx * s, (lx + 10.5) * s, '#383a32');
		c.beginPath();
		c.roundRect(lx * s, 62 * s, 10.5 * s, 42 * s, 3 * s);
		c.fill();
		c.stroke();
		c.fillStyle = side(c, `gk${s}`, lx * s, (lx + 10.5) * s, '#22241f');
		c.beginPath();
		c.roundRect(lx * s, 78 * s, 10.5 * s, 7 * s, 2 * s);
		c.fill();
	}
	// torso
	c.fillStyle = side(c, `gt${s}`, -17 * s, 17 * s, '#3c3f36');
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
	// plate carrier with pouches (each lit from the upper left)
	c.fillStyle = side(c, `gv${s}`, -13 * s, 13 * s, vest);
	c.beginPath();
	c.roundRect(-13 * s, 24 * s, 26 * s, 34 * s, 4 * s);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(10,12,10,0.25)';
	c.fillRect(-13 * s, 50 * s, 26 * s, 8 * s);
	c.fillStyle = litCol(vest);
	c.fillRect(-11 * s, 18 * s, 5 * s, 7 * s);
	c.fillStyle = shadeCol(vest);
	c.fillRect(6 * s, 18 * s, 5 * s, 7 * s);
	const pouch = mix(vest, '#000000', 0.18);
	for (let i = 0; i < 3; i++) {
		const px = (-11.5 + i * 8) * s;
		c.fillStyle = side(c, `gp${s}${i}`, px, px + 7 * s, pouch);
		c.beginPath();
		c.roundRect(px, 44 * s, 7 * s, 10 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(255,215,160,0.16)';
		c.fillRect(px + 0.6 * s, 44.6 * s, 5.8 * s, 0.8 * s);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		c.fillRect(px, 47 * s, 7 * s, 0.7 * s);
	}
	// radio antenna
	c.strokeStyle = '#141614';
	c.lineWidth = Math.max(0.5, 0.8 * s);
	c.beginPath();
	c.moveTo(-12 * s, 22 * s);
	c.lineTo(-15 * s, 4 * s);
	c.stroke();
	c.lineWidth = Math.max(0.5, 0.6 * s);
	c.strokeStyle = EDGE;
	// arms around the rifle
	c.fillStyle = side(c, `ga${s}`, -18 * s, 18 * s, '#363930');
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
	c.fillStyle = lightGrad(c, -7 * s, aimY - 5 * s, 15 * s, 12 * s, WF.gun);
	c.beginPath();
	c.roundRect(-7 * s, aimY - 5 * s, 15 * s, 12 * s, 2 * s);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,215,160,0.18)';
	c.fillRect(-6 * s, aimY - 4.4 * s, 13 * s, 0.9 * s);
	c.fillStyle = WF.gunDark;
	c.beginPath();
	c.roundRect(-3 * s, aimY - 10 * s, 7 * s, 5 * s, 1 * s);
	c.fill();
	c.fillStyle = '#ff3a20';
	c.beginPath();
	c.arc(0.5 * s, aimY - 7.5 * s, 1.1 * s, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = side(c, `gm${s}`, -1 * s, 5 * s, WF.gunDark);
	c.beginPath();
	c.moveTo(-1 * s, aimY + 7 * s);
	c.lineTo(4 * s, aimY + 7 * s);
	c.lineTo(5 * s, aimY + 17 * s);
	c.lineTo(0, aimY + 17 * s);
	c.closePath();
	c.fill();
	c.fillStyle = rg(c, 0.5 * s, aimY + 1 * s, 5 * s, [[0, '#000'], [0.6, '#0b0c0c'], [1, '#3e4240']]);
	c.beginPath();
	c.arc(0.5 * s, aimY + 1 * s, 5 * s, 0, Math.PI * 2);
	c.fill();
	// gloves
	c.fillStyle = WF.glove;
	c.beginPath();
	c.arc(-7 * s, aimY + 3 * s, 3.4 * s, 0, Math.PI * 2);
	c.arc(8 * s, aimY + 5 * s, 3.4 * s, 0, Math.PI * 2);
	c.fill();
	// head: balaclava, an eye slit with red eyes (a small hot dot, the glow never fills the face), helmet + NVG mount
	c.fillStyle = side(c, `gh${s}${o.tone % MASK.length}`, -hr, hr, MASK[o.tone % MASK.length]);
	c.beginPath();
	c.arc(0, hr, hr, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = '#0a0b0b';
	c.beginPath();
	c.roundRect(-hr * 0.8, hr * 0.85, hr * 1.6, hr * 0.48, hr * 0.2);
	c.fill();
	for (const ex of [-0.38, 0.38]) {
		if (o.dead) {
			c.fillStyle = '#3a3a36';
			c.beginPath();
			c.arc(ex * hr, hr * 1.08, hr * 0.14, 0, Math.PI * 2);
			c.fill();
			continue;
		}
		c.fillStyle = rg(c, ex * hr, hr * 1.08, hr * 0.42, [[0, 'rgba(255,70,40,0.9)'], [0.45, 'rgba(255,40,20,0.35)'], [1, 'rgba(255,30,10,0)']]);
		c.fillRect(ex * hr - hr * 0.42, hr * 0.66, hr * 0.84, hr * 0.84);
		c.fillStyle = '#ffe2d6';
		c.beginPath();
		c.arc(ex * hr, hr * 1.08, hr * 0.11, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = lightGrad(c, -hr * 1.2, -hr * 0.35, hr * 2.4, hr * 1.3, WF.helmet);
	c.beginPath();
	c.moveTo(-hr * 1.12, hr * 0.85);
	c.bezierCurveTo(-hr * 1.15, -hr * 0.35, hr * 1.15, -hr * 0.35, hr * 1.12, hr * 0.85);
	c.lineTo(hr * 1.2, hr * 0.95);
	c.lineTo(-hr * 1.2, hr * 0.95);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = '#1e201c';
	c.beginPath();
	c.roundRect(-hr * 0.3, hr * 0.05, hr * 0.6, hr * 0.35, hr * 0.08);
	c.fill();
	c.fillStyle = 'rgba(255,214,160,0.22)';
	c.beginPath();
	c.ellipse(-hr * 0.5, hr * 0.18, hr * 0.32, hr * 0.12, -0.45, 0, Math.PI * 2);
	c.fill();
	gunmanFx(c, o, s, hr, t, aimY);
	c.restore();
}

/** a gunman's muzzle flash and the hit splash (the drawn and the painted ones) */
function gunmanFx(c: Ctx, o: Target, s: number, hr: number, t: number, aimY: number) {
	// muzzle flash: the fire's three colours, a quick star
	if (o.flash > 0 && !o.dead) {
		const mx = 0.5 * s, my = aimY + 1 * s;
		c.fillStyle = rg(c, mx, my, 24 * s, [[0, 'rgba(255,246,208,0.95)'], [0.25, 'rgba(255,216,90,0.9)'], [0.55, 'rgba(255,138,26,0.55)'], [1, 'rgba(255,58,18,0)']]);
		c.beginPath();
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2 + t * 20;
			const r = (i % 2 ? 7 : 21) * s;
			c.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
		}
		c.closePath();
		c.fill();
	}
	if (o.hitT > 0) {
		const a = Math.min(1, o.hitT * 4);
		for (let i = 0; i < 5; i++) {
			c.fillStyle = i % 2 ? `rgba(120,16,12,${a})` : `rgba(170,30,20,${a})`;
			c.beginPath();
			c.arc((i - 2) * 4 * s, (o.headDead ? hr : 40 * s) + Math.sin(i * 2) * 4 * s, (6 - Math.abs(i - 2)) * s, 0, Math.PI * 2);
			c.fill();
		}
	}
}

function cover(c: Ctx, o: Target) {
	if (o.cover === 'none') return;
	const b = targetBox(o);
	const s = b.s;
	const x0 = b.cx - b.coverHalfW, w = b.coverHalfW * 2, top = b.coverTop, hh = b.foot - b.coverTop;
	c.lineJoin = 'round';
	c.strokeStyle = EDGE;
	c.lineWidth = Math.max(0.5, 0.6 * s);
	// a soft contact shadow, pushed right (away from the window)
	c.fillStyle = rg(c, b.cx + w * 0.12, b.foot, w * 0.75, [[0, 'rgba(10,12,10,0.5)'], [1, 'rgba(10,12,10,0)']]);
	c.save();
	c.translate(b.cx + w * 0.12, b.foot);
	c.scale(1, 0.09);
	c.translate(-(b.cx + w * 0.12), -b.foot);
	c.fillRect(b.cx + w * 0.12 - w * 0.75, b.foot - w * 0.75, w * 1.5, w * 1.5);
	c.restore();
	// the painted cover piece (miniPics.ts) when it has loaded: as wide as the cover, standing on the floor line
	const cp = miniPic(`breach-cover-${o.cover}`);
	if (cp) {
		// tall enough to hide what the drawn cover hides; as wide as its own shape says
		const ch = hh * 1.14;
		const cw = Math.max(w * 0.9, (ch * cp.naturalWidth) / cp.naturalHeight);
		c.drawImage(cp, b.cx - cw / 2, b.foot - ch + 3 * s, cw, ch);
		return;
	}
	if (o.cover === 'desk') {
		// an old monitor with a dim green screen, and a mug
		const mx = x0 + w * 0.1;
		c.fillStyle = WF.gunDark;
		c.fillRect(mx + 7 * s, top - 4 * s, 6 * s, 4 * s);
		c.fillStyle = lightGrad(c, mx, top - 19 * s, 22 * s, 15 * s, '#3a3c38');
		c.beginPath();
		c.roundRect(mx, top - 19 * s, 22 * s, 15 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.fillStyle = lg(c, 0, top - 17 * s, 0, top - 6 * s, [[0, '#4a7a62'], [1, '#1c3a2c']]);
		c.fillRect(mx + 2 * s, top - 17 * s, 18 * s, 11 * s);
		c.fillStyle = 'rgba(180,255,200,0.22)';
		for (let i = 0; i < 3; i++) c.fillRect(mx + 4 * s, top - 15 * s + i * 3 * s, (8 + i * 3) * s, 0.9 * s);
		c.fillStyle = side(c, `dm${s}`, x0 + w * 0.72, x0 + w * 0.72 + 5 * s, '#d0c6b0');
		c.beginPath();
		c.roundRect(x0 + w * 0.72, top - 7 * s, 5 * s, 7 * s, 1 * s);
		c.fill();
		c.stroke();
		// the top slab + the body with drawers
		c.fillStyle = lightGrad(c, x0, top, w, 7 * s, WF.wood);
		c.beginPath();
		c.roundRect(x0, top, w, 7 * s, 1.5 * s);
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(255,200,130,0.25)';
		c.fillRect(x0 + 2 * s, top + 0.5, w * 0.6, 0.8 * s);
		c.fillStyle = side(c, `db${s}${w}`, x0 + 3 * s, x0 + w - 3 * s, WF.woodDark);
		c.fillRect(x0 + 3 * s, top + 7 * s, w - 6 * s, hh - 7 * s);
		c.strokeRect(x0 + 3 * s, top + 7 * s, w - 6 * s, hh - 7 * s);
		c.fillStyle = 'rgba(10,12,10,0.3)';
		c.fillRect(x0 + 3 * s, top + 7 * s, w - 6 * s, 2.5 * s);
		for (let i = 0; i < 3; i++) {
			const dy = top + 10 * s + i * ((hh - 13 * s) / 3);
			c.strokeStyle = 'rgba(10,12,10,0.45)';
			c.strokeRect(x0 + w * 0.56, dy, w * 0.36, (hh - 16 * s) / 3);
			c.fillStyle = '#a8864e';
			c.fillRect(x0 + w * 0.7, dy + 3 * s, w * 0.08, 1.4 * s);
		}
		c.strokeStyle = EDGE;
	} else if (o.cover === 'crate') {
		// a wooden supply crate: planks lit from the left, a brace, steel corners, a stencil
		const planks = 3;
		for (let i = 0; i < planks; i++) {
			const py = top + (hh / planks) * i;
			c.fillStyle = side(c, `cp${s}${i % 2}${w}`, x0, x0 + w, i % 2 ? '#7a5c3a' : '#866642');
			c.fillRect(x0, py, w, hh / planks);
			c.fillStyle = 'rgba(10,8,6,0.4)';
			c.fillRect(x0, py + hh / planks - 1 * s, w, 1 * s);
			c.fillStyle = 'rgba(255,210,150,0.12)';
			c.fillRect(x0, py + 0.4, w, 0.7 * s);
		}
		c.strokeStyle = WF.woodDark;
		c.lineWidth = 4 * s;
		c.beginPath();
		c.moveTo(x0 + 4 * s, top + 4 * s);
		c.lineTo(x0 + w - 4 * s, b.foot - 4 * s);
		c.stroke();
		c.strokeStyle = 'rgba(255,205,140,0.22)';
		c.lineWidth = 1 * s;
		c.stroke();
		c.strokeStyle = EDGE;
		c.lineWidth = Math.max(0.5, 0.6 * s);
		c.strokeRect(x0, top, w, hh);
		for (const [cx, cy] of [[x0, top], [x0 + w - 6 * s, top], [x0, b.foot - 6 * s], [x0 + w - 6 * s, b.foot - 6 * s]]) {
			c.fillStyle = side(c, `cc${s}`, 0, 6 * s, WF.steel);
			c.save();
			c.translate(cx, cy);
			c.fillRect(0, 0, 6 * s, 6 * s);
			c.restore();
			c.fillStyle = 'rgba(255,215,160,0.3)';
			c.fillRect(cx + 2.4 * s, cy + 2.4 * s, 1.2 * s, 1.2 * s);
		}
		c.fillStyle = 'rgba(24,16,8,0.42)';
		c.font = `800 ${Math.max(4, 6 * s)}px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillText('FRAGILE', b.cx, top + hh * 0.36);
	} else {
		// a worn oxblood leather sofa
		const LEATHER = '#5e2e28';
		c.fillStyle = lightGrad(c, x0, top + 6 * s, w, hh - 6 * s, LEATHER);
		c.beginPath();
		c.roundRect(x0, top + 6 * s, w, hh - 6 * s, 6 * s);
		c.fill();
		c.stroke();
		c.fillStyle = lightGrad(c, x0 + 6 * s, top + 22 * s, w - 12 * s, hh - 24 * s, mix(LEATHER, '#ffffff', 0.08));
		c.beginPath();
		c.roundRect(x0 + 6 * s, top + 22 * s, w - 12 * s, hh - 24 * s, 4 * s);
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(255,200,150,0.14)';
		c.beginPath();
		c.roundRect(x0 + 9 * s, top + 23 * s, (w - 18 * s) * 0.6, 3 * s, 1.5 * s);
		c.fill();
		for (const ax of [x0 - 5 * s, x0 + w - 7 * s]) {
			c.fillStyle = side(c, `sa${s}`, 0, 12 * s, mix(LEATHER, '#000000', 0.12));
			c.save();
			c.translate(ax, top);
			c.beginPath();
			c.roundRect(0, 0, 12 * s, hh, 5 * s);
			c.fill();
			c.stroke();
			c.restore();
		}
		c.fillStyle = 'rgba(10,8,6,0.35)';
		for (let i = 1; i < 4; i++) {
			c.beginPath();
			c.arc(x0 + (w * i) / 4, top + 14 * s, 1.2 * s, 0, Math.PI * 2);
			c.fill();
		}
	}
}

// ===================== the room =====================

const BACK = { x0: 78, x1: 402, y0: 34, y1: 160 };
const VX = BW / 2;
/** the window in the left wall (a perspective quad) and the burning barrel's spot */
const WIN: [number, number][] = [[14, 60], [56, 67], [56, 132], [14, 140]];
const BARREL = { x: 26, foot: 250, w: 22, h: 28 };

function quad(c: Ctx, q: [number, number][]) {
	c.beginPath();
	c.moveTo(q[0][0], q[0][1]);
	for (let i = 1; i < q.length; i++) c.lineTo(q[i][0], q[i][1]);
	c.closePath();
}

/** a dusk sky with a ruined skyline, for windows (x, y, w, h); `warm` = how much of the low sun is in it */
function duskView(c: Ctx, x: number, y: number, w: number, h: number, warm: number, seed: number) {
	c.fillStyle = lg(c, 0, y, 0, y + h, [[0, WF.skyTop], [0.45, WF.skyMid], [0.8, WF.skyLow], [1, WF.skyHorizon]]);
	c.fillRect(x, y, w, h);
	c.fillStyle = rg(c, x + w * 0.2, y + h * 0.82, h * 1.1, [[0, `rgba(255,220,160,${0.75 * warm})`], [0.3, `rgba(255,190,120,${0.3 * warm})`], [1, 'rgba(255,170,100,0)']]);
	c.fillRect(x, y, w, h);
	// far ruins (hazy) and near ruins (dark, a lit window or two)
	for (const [col, base, amp] of [[WF.ruinFar, 0.72, 0.18], [WF.ruinNear, 0.86, 0.22]] as const) {
		c.fillStyle = col;
		c.beginPath();
		c.moveTo(x, y + h);
		let xx = x;
		let i = 0;
		while (xx < x + w) {
			const bw = 5 + hash(seed + i * 3.1) * 9;
			const top = y + h * (base - hash(seed + i * 7.7) * amp);
			c.lineTo(xx, top + hash(seed + i) * 3);
			c.lineTo(xx + bw * 0.5, top);
			c.lineTo(xx + bw, top + hash(seed + i + 5) * 4);
			xx += bw + 1;
			i++;
		}
		c.lineTo(x + w, y + h);
		c.closePath();
		c.fill();
	}
}

/** everything in the room that doesn't move: baked once per canvas size */
function roomStatic(c: Ctx) {
	const back = BACK;
	// ceiling: a dark concrete slab, beams going into the distance, a pipe along the left
	c.fillStyle = lg(c, 0, 0, 0, back.y0, [[0, '#131715'], [1, '#2a2c27']]);
	c.fillRect(0, 0, BW, back.y0 + 1);
	c.strokeStyle = 'rgba(0,0,0,0.35)';
	c.lineWidth = 2;
	c.beginPath();
	for (let i = -4; i <= 4; i++) (c.moveTo(VX + i * 40, back.y0), c.lineTo(VX + i * 120, 0));
	c.stroke();
	c.strokeStyle = 'rgba(255,200,140,0.06)';
	c.lineWidth = 0.8;
	c.beginPath();
	for (let i = -4; i <= 4; i++) (c.moveTo(VX + i * 40 - 1.5, back.y0), c.lineTo(VX + i * 120 - 3, 0));
	c.stroke();
	c.strokeStyle = WF.steelDark;
	c.lineWidth = 5;
	c.beginPath();
	c.moveTo(0, 12);
	c.lineTo(back.x0 + 20, back.y0 - 6);
	c.lineTo(back.x1, back.y0 - 6);
	c.stroke();
	c.strokeStyle = 'rgba(255,205,150,0.25)';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(0, 10.2);
	c.lineTo(back.x0 + 20, back.y0 - 7.8);
	c.lineTo(back.x1, back.y0 - 7.8);
	c.stroke();
	// a dead fluorescent fixture hanging crooked on the right
	c.save();
	c.translate(338, 14);
	c.rotate(0.12);
	c.fillStyle = lightGrad(c, -30, -3, 60, 6, '#3a3c38');
	c.beginPath();
	c.roundRect(-30, -3, 60, 6, 2);
	c.fill();
	c.fillStyle = '#5a5e58';
	c.fillRect(-27, 2.2, 54, 1.4);
	c.restore();
	c.strokeStyle = '#1a1c1a';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(312, 0);
	c.lineTo(312, 11);
	c.moveTo(364, 0);
	c.lineTo(364, 18);
	c.stroke();

	// the left wall (its inside, in shadow apart from round the window), the window with the dusk outside
	c.fillStyle = lg(c, 0, 0, back.x0, 0, [[0, '#3c3a30'], [1, '#55513f']]);
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(back.x0, back.y0);
	c.lineTo(back.x0, back.y1);
	c.lineTo(0, BH);
	c.fill();
	c.fillStyle = rg(c, 35, 100, 70, [[0, 'rgba(255,190,120,0.22)'], [1, 'rgba(255,190,120,0)']]);
	c.fillRect(0, 20, back.x0, 180);
	c.save();
	quad(c, WIN);
	c.clip();
	duskView(c, 10, 56, 50, 88, 1, 3);
	c.globalCompositeOperation = 'screen';
	c.fillStyle = rg(c, 24, 128, 60, [[0, 'rgba(255,226,170,0.85)'], [0.35, 'rgba(255,190,120,0.4)'], [1, 'rgba(255,170,100,0)']]);
	c.fillRect(10, 56, 50, 88);
	c.restore();
	// broken glass: a few dark cracks, a missing pane's sharp edge
	c.strokeStyle = 'rgba(20,22,20,0.55)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(22, 72);
	c.lineTo(30, 86);
	c.lineTo(26, 100);
	c.moveTo(30, 86);
	c.lineTo(40, 90);
	c.moveTo(46, 110);
	c.lineTo(52, 124);
	c.stroke();
	// the frame: a sill and a cross, warm on their lit edges
	c.strokeStyle = '#2a241c';
	c.lineWidth = 3;
	quad(c, WIN);
	c.stroke();
	c.lineWidth = 1.8;
	c.beginPath();
	c.moveTo(35, 63.5);
	c.lineTo(35, 136);
	c.moveTo(14, 100);
	c.lineTo(56, 99.5);
	c.stroke();
	c.fillStyle = lightGrad(c, 10, 138, 50, 8, '#6a5e48');
	c.beginPath();
	c.moveTo(10, 140);
	c.lineTo(58, 131);
	c.lineTo(60, 136);
	c.lineTo(12, 146);
	c.closePath();
	c.fill();
	c.fillStyle = 'rgba(255,196,60,0.55)';
	c.beginPath();
	c.moveTo(10, 140);
	c.lineTo(58, 131);
	c.lineTo(58, 131.8);
	c.lineTo(10, 140.8);
	c.closePath();
	c.fill();

	// the right wall: cool, teal in the shadow, seams, an extinguisher, a hanging cable
	c.fillStyle = lg(c, BW, 0, back.x1, 0, [[0, '#262e2e'], [1, '#3e4442']]);
	c.beginPath();
	c.moveTo(BW, 0);
	c.lineTo(back.x1, back.y0);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.fill();
	c.strokeStyle = 'rgba(0,0,0,0.3)';
	c.lineWidth = 1;
	c.beginPath();
	for (const k of [0.3, 0.62]) {
		c.moveTo(back.x0 * k, back.y0 * k);
		c.lineTo(back.x0 * k, BH - (BH - back.y1) * k);
		c.moveTo(BW - (BW - back.x1) * k, back.y0 * k);
		c.lineTo(BW - (BW - back.x1) * k, BH - (BH - back.y1) * k);
	}
	c.stroke();
	c.fillStyle = sideGrad(c, 442, 454, '#8a2a20');
	c.beginPath();
	c.roundRect(442, 120, 12, 30, 4);
	c.fill();
	c.fillStyle = 'rgba(255,200,150,0.25)';
	c.fillRect(444, 123, 1.5, 22);
	c.fillStyle = '#1a1c1a';
	c.fillRect(444, 114, 8, 7);
	c.strokeStyle = '#141614';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(420, 30);
	c.quadraticCurveTo(428, 70, 418, 96);
	c.stroke();

	// the floor: worn concrete, seams into the distance, the warm side nearer the window, rubble along the walls
	c.fillStyle = lg(c, 0, back.y1, 0, BH, [[0, '#3c3a32'], [1, '#4c473a']]);
	c.beginPath();
	c.moveTo(back.x0, back.y1);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.lineTo(0, BH);
	c.fill();
	c.fillStyle = lg(c, 0, 0, BW, 0, [[0, 'rgba(255,190,120,0.08)'], [0.5, 'rgba(255,190,120,0)'], [1, 'rgba(29,58,66,0.28)']]);
	c.beginPath();
	c.moveTo(back.x0, back.y1);
	c.lineTo(back.x1, back.y1);
	c.lineTo(BW, BH);
	c.lineTo(0, BH);
	c.fill();
	c.strokeStyle = 'rgba(10,10,8,0.3)';
	c.lineWidth = 0.8;
	c.beginPath();
	for (let i = -6; i <= 6; i++) (c.moveTo(VX + i * 27, back.y1), c.lineTo(VX + i * 80, BH));
	for (const y of [172, 190, 214, 246]) (c.moveTo(0, y), c.lineTo(BW, y));
	c.stroke();
	// stains + cracks
	for (let i = 0; i < 7; i++) {
		const sx = 90 + hash(i + 40) * 300, sy = 175 + hash(i + 50) * 80, sr = 10 + hash(i + 60) * 22;
		c.fillStyle = rg(c, sx, sy, sr, [[0, 'rgba(14,14,10,0.22)'], [1, 'rgba(14,14,10,0)']]);
		c.save();
		c.translate(sx, sy);
		c.scale(1, 0.35);
		c.translate(-sx, -sy);
		c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
		c.restore();
	}
	c.strokeStyle = 'rgba(14,14,10,0.5)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(150, 222);
	c.lineTo(168, 230);
	c.lineTo(166, 244);
	c.moveTo(318, 180);
	c.lineTo(330, 184);
	c.lineTo(344, 196);
	c.stroke();
	// rubble and a few papers
	for (let i = 0; i < 26; i++) {
		const left = i < 13;
		const along = hash(i + 7);
		const ry = back.y1 + 3 + along * (BH - back.y1 - 10);
		const edge = left ? back.x0 - (back.x0 * (ry - back.y1)) / (BH - back.y1) : back.x1 + ((BW - back.x1) * (ry - back.y1)) / (BH - back.y1);
		const rx = edge + (left ? 1 : -1) * (3 + hash(i + 21) * 16);
		const sz = (1.2 + hash(i + 33) * 3) * (0.6 + (ry - back.y1) / 110);
		c.fillStyle = hash(i + 3) < 0.5 ? WF.concrete : WF.concreteDark;
		c.beginPath();
		c.moveTo(rx - sz, ry);
		c.lineTo(rx - sz * 0.3, ry - sz * 0.8);
		c.lineTo(rx + sz * 0.6, ry - sz * 0.5);
		c.lineTo(rx + sz, ry);
		c.closePath();
		c.fill();
		c.fillStyle = 'rgba(255,205,150,0.2)';
		c.fillRect(rx - sz * 0.3, ry - sz * 0.8, sz * 0.7, Math.max(0.4, sz * 0.15));
	}
	for (const [px, py, r] of [[118, 200, 0.4], [300, 236, -0.3], [372, 176, 0.9], [190, 252, 0.15]] as const) {
		c.save();
		c.translate(px, py);
		c.rotate(r);
		c.scale(1, 0.45);
		c.fillStyle = side(c, 'paper', -7, 7, '#b8ae96');
		c.fillRect(-7, -5, 14, 10);
		c.fillStyle = 'rgba(40,36,28,0.3)';
		for (let k = 0; k < 3; k++) c.fillRect(-5, -3 + k * 2.6, 9, 0.6);
		c.restore();
	}

	// the back wall: old plaster, warm on the left → teal on the right, stains, a dado, two windows with torn blinds
	c.fillStyle = lg(c, back.x0, 0, back.x1, 0, [[0, '#76694e'], [0.45, '#5c5644'], [1, '#3a4442']]);
	c.fillRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
	c.fillStyle = lg(c, 0, back.y0, 0, back.y1, [[0, 'rgba(10,10,8,0.25)'], [0.3, 'rgba(10,10,8,0)'], [1, 'rgba(10,10,8,0.2)']]);
	c.fillRect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
	for (let i = 0; i < 9; i++) {
		const sx = back.x0 + 10 + hash(i + 90) * (back.x1 - back.x0 - 20), sy = back.y0 + 8 + hash(i + 95) * 110, sr = 8 + hash(i + 99) * 18;
		c.fillStyle = rg(c, sx, sy, sr, [[0, 'rgba(30,26,18,0.2)'], [1, 'rgba(30,26,18,0)']]);
		c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
	}
	c.fillStyle = 'rgba(10,10,8,0.28)';
	c.fillRect(back.x0, 132, back.x1 - back.x0, back.y1 - 132);
	c.fillStyle = 'rgba(255,205,150,0.12)';
	c.fillRect(back.x0, 132, back.x1 - back.x0, 0.8);
	c.fillStyle = '#23241f';
	c.fillRect(back.x0, back.y1 - 6, back.x1 - back.x0, 6);
	c.fillStyle = 'rgba(255,196,60,0.35)';
	c.fillRect(back.x0, back.y1 - 6, (back.x1 - back.x0) * 0.45, 0.6);
	for (const [wx, warm] of [[104, 0.9], [300, 0.45]] as const) {
		c.fillStyle = '#26221c';
		c.fillRect(wx - 3, 51, 82, 56);
		duskView(c, wx, 54, 76, 50, warm, wx);
		// torn blinds: slats with a lit top, some hanging, a gap
		for (let y = 55, k = 0; y < 104; y += 4, k++) {
			if ((k > 3 && k < 8 && wx < 200) || (k > 5 && k < 9 && wx > 200) || k % 3 === 2) continue;
			const tilt = k > 8 ? (k - 8) * 2.2 : 0;
			c.save();
			c.translate(wx, y);
			c.rotate(wx < 200 ? 0 : tilt * 0.01);
			c.fillStyle = 'rgba(176,166,140,0.72)';
			c.fillRect(0, 0, 76 - (k === 9 ? 30 : 0), 2.2);
			c.fillStyle = 'rgba(255,214,160,0.28)';
			c.fillRect(0, 0, 76 - (k === 9 ? 30 : 0), 0.6);
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(0, 2.2, 76, 0.6);
			c.restore();
		}
		c.strokeStyle = '#7a7466';
		c.lineWidth = 0.5;
		c.beginPath();
		c.moveTo(wx + 20, 52);
		c.lineTo(wx + 20, 104);
		c.moveTo(wx + 56, 52);
		c.lineTo(wx + 56, 104);
		c.stroke();
		c.fillStyle = lightGrad(c, wx - 5, 106, 86, 4, '#5a5242');
		c.fillRect(wx - 5, 106, 86, 4);
		c.fillStyle = 'rgba(255,196,60,0.4)';
		c.fillRect(wx - 5, 106, 86 * warm, 0.6);
	}
	// the NO ENTRY plate: rusty red steel, a stencil in our font
	c.fillStyle = 'rgba(0,0,0,0.3)';
	c.beginPath();
	c.roundRect(213, 59, 58, 24, 2);
	c.fill();
	c.fillStyle = lightGrad(c, 211, 57, 58, 24, '#7a2a20');
	c.beginPath();
	c.roundRect(211, 57, 58, 24, 2);
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	c.fillStyle = 'rgba(70,40,20,0.5)';
	for (const [rx, ry, rr] of [[218, 74, 5], [258, 62, 4], [264, 77, 3]] as const) {
		c.beginPath();
		c.arc(rx, ry, rr, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = '#c8bca4';
	for (const [bx, by] of [[215, 60], [265, 60], [215, 78], [265, 78]]) c.fillRect(bx - 0.8, by - 0.8, 1.6, 1.6);
	c.font = `800 10px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = 'rgba(20,8,6,0.45)';
	c.fillText('NO ENTRY', 240.6, 73.6);
	c.fillStyle = '#e4d8bc';
	c.fillText('NO ENTRY', 240, 73);
	// a clock that stopped, its glass cracked
	c.fillStyle = side(c, 'clk', 231, 249, '#cfc6ae');
	c.beginPath();
	c.arc(240, 118, 9, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = '#26241e';
	c.lineWidth = 1.5;
	c.stroke();
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(240, 118);
	c.lineTo(240, 112);
	c.moveTo(240, 118);
	c.lineTo(244, 120);
	c.stroke();
	c.strokeStyle = 'rgba(40,36,30,0.5)';
	c.lineWidth = 0.4;
	c.beginPath();
	c.moveTo(234, 113);
	c.lineTo(243, 124);
	c.stroke();
	// bullet holes from before you got here
	for (const [hx, hy] of [[130, 46], [176, 92], [332, 120], [288, 44], [392, 90]]) {
		c.fillStyle = 'rgba(10,10,8,0.7)';
		c.beginPath();
		c.arc(hx, hy, 1.1, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,215,160,0.25)';
		c.beginPath();
		c.arc(hx - 0.5, hy - 0.5, 1.8, Math.PI, Math.PI * 1.6);
		c.fill();
	}

	// the low sun through the left window: a warm beam over the floor (screen, so it only lightens)
	c.save();
	c.globalCompositeOperation = 'screen';
	const px = c.getTransform().a;
	c.filter = `blur(${Math.max(1, Math.round(6 * px))}px)`;
	c.fillStyle = rg(c, 35, 100, 90, [[0, 'rgba(255,200,130,0.35)'], [1, 'rgba(255,190,120,0)']]);
	c.fillRect(0, 10, 140, 190);
	for (const [wx, warm] of [[142, 0.9], [338, 0.5]] as const) {
		c.fillStyle = rg(c, wx, 92, 80, [[0, `rgba(255,180,110,${0.22 * warm})`], [1, 'rgba(255,170,100,0)']]);
		c.fillRect(wx - 80, 12, 160, 160);
	}
	c.fillStyle = lg(c, 30, 0, 300, 0, [[0, 'rgba(255,200,130,0.34)'], [1, 'rgba(255,190,120,0)']]);
	c.beginPath();
	c.moveTo(14, 60);
	c.lineTo(56, 67);
	c.lineTo(330, 236);
	c.lineTo(180, 268);
	c.lineTo(14, 140);
	c.closePath();
	c.fill();
	c.fillStyle = rg(c, 160, 228, 110, [[0, 'rgba(255,200,130,0.18)'], [1, 'rgba(255,190,120,0)']]);
	c.save();
	c.translate(160, 228);
	c.scale(1.6, 0.4);
	c.translate(-160, -228);
	c.fillRect(50, 118, 220, 220);
	c.restore();
	c.filter = 'none';
	c.restore();

	// the barrel (its fire is drawn every frame)
	const { x, foot, w, h } = BARREL;
	c.fillStyle = rg(c, x + 6, foot, 26, [[0, 'rgba(10,12,10,0.55)'], [1, 'rgba(10,12,10,0)']]);
	c.save();
	c.translate(x + 6, foot);
	c.scale(1, 0.18);
	c.translate(-(x + 6), -foot);
	c.fillRect(x - 20, foot - 26, 52, 52);
	c.restore();
	c.fillStyle = sideGrad(c, x - w / 2, x + w / 2, '#5a4430');
	c.beginPath();
	c.roundRect(x - w / 2, foot - h, w, h, 2);
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.stroke();
	c.fillStyle = 'rgba(16,10,6,0.6)';
	c.fillRect(x - w / 2, foot - h + 7, w, 1.6);
	c.fillRect(x - w / 2, foot - 8, w, 1.6);
	c.fillStyle = 'rgba(255,190,90,0.5)';
	c.fillRect(x - w / 2 + 1, foot - h, w - 2, 0.8);
	c.fillStyle = 'rgba(120,60,24,0.5)';
	c.beginPath();
	c.ellipse(x + 3, foot - h + 16, 4, 2.4, 0.3, 0, Math.PI * 2);
	c.fill();
}

/** the parts that move: the swinging lamp, the barrel fire, sparks, dust in the sunbeam, the blast's smoke */
function roomLive(c: Ctx, t: number, moving: boolean) {
	const { x, foot, w, h } = BARREL;
	const tt = moving ? t : 0;
	// the fire in the barrel: its light on the left of the room
	fireGlow(c, x, foot - h - 4, 88, 0.3 + 0.05 * Math.sin(tt * 11));
	flame(c, x, foot - h + 1, w * 0.9, 22, tt, 7);
	sparks(c, x - 18, foot - h - 70, 44, 66, t, 9, 3, moving);
	// dust floating in the sunbeam
	dust(c, 40, 80, 230, 150, t, 22, 5, moving);
	// a bare bulb on a cord, swinging after the blast, a warm cone under it
	const sw = moving ? Math.sin(t * 3) * 0.25 * Math.max(0, 1 - t / 6) : 0;
	c.save();
	c.translate(240, 0);
	c.rotate(sw);
	c.globalCompositeOperation = 'screen';
	c.fillStyle = memoGrad(c, 'br-cone', () => lg(c, 0, 28, 0, 170, [[0, 'rgba(255,200,130,0.2)'], [1, 'rgba(255,200,130,0)']]));
	c.beginPath();
	c.moveTo(-9, 30);
	c.lineTo(9, 30);
	c.lineTo(66, 170);
	c.lineTo(-66, 170);
	c.closePath();
	c.fill();
	c.globalCompositeOperation = 'source-over';
	c.strokeStyle = '#141614';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0, 22);
	c.stroke();
	c.fillStyle = memoGrad(c, 'br-shade', () => sideGrad(c, -12, 12, '#3e423c'));
	c.beginPath();
	c.moveTo(-12, 30);
	c.lineTo(12, 30);
	c.lineTo(5, 22);
	c.lineTo(-5, 22);
	c.fill();
	c.fillStyle = 'rgba(255,210,150,0.35)';
	c.fillRect(-4.5, 22.4, 4, 0.8);
	c.fillStyle = memoGrad(c, 'br-bulb', () => rg(c, 0, 30, 14, [[0, 'rgba(255,214,150,0.55)'], [1, 'rgba(255,190,110,0)']]));
	c.fillRect(-14, 16, 28, 28);
	c.fillStyle = '#fff0c8';
	c.beginPath();
	c.ellipse(0, 30, 5.5, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
	// the blast's smoke hanging under the ceiling, thinning out over the first seconds
	const sm = Math.max(0, 1 - t / 5);
	if (sm > 0)
		for (let i = 0; i < 5; i++) {
			const px = 120 + i * 60 + (moving ? Math.sin(t * 0.4 + i) * 10 + t * 4 : 0);
			smokeBall(c, px, 30 + (i % 2) * 14, 46 + i * 4, 0.42 * sm, [44, 42, 38]);
		}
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
		c.fillStyle = lightGrad(c, -60, -18, 170, 50, WF.gun);
		c.fillRect(-40, -12, 150, 18);
		c.fillRect(-60, -8, 30, 26);
		c.fillRect(10, 6, 14, 26);
		c.fillStyle = WF.gunDark;
		c.fillRect(-20, -18, 60, 8);
		c.fillStyle = 'rgba(255,210,150,0.2)';
		c.fillRect(-40, -12, 150, 1.2);
	}
	// a gloved hand on the grip
	c.fillStyle = side(c, 'glove', -9, 17, WF.glove);
	c.beginPath();
	c.ellipse(4, 10, 13, 9, 0.3, 0, Math.PI * 2);
	c.fill();
	c.restore();
	// muzzle flash at the end of the barrel
	if (room.recoil > 0.6) {
		const mx = 372 + (room.ax - 0.5) * 30 - 118, my = 214;
		c.fillStyle = rg(c, mx, my, 18, [[0, `rgba(255,246,208,${room.recoil})`], [0.3, `rgba(255,216,90,${room.recoil * 0.85})`], [0.65, `rgba(255,138,26,${room.recoil * 0.4})`], [1, 'rgba(255,58,18,0)']]);
		c.beginPath();
		c.arc(mx, my, 13 + Math.random() * 5, 0, Math.PI * 2);
		c.fill();
	}
}

/** the room picture for this canvas: the still layer baked at the canvas's own resolution */
function roomPicture(c: Ctx, pw: number, ph: number) {
	// the GPT-painted room (miniPics.ts, 2026-12-02) when it has loaded
	if (drawBackdrop(c, 'breach-room', BW, BH)) return;
	const roomScale = Math.max(pw / BW, ph / BH);
	const cv = baked(`breach-room-${Math.round(roomScale * 100)}`, BW, BH, roomScale, roomStatic);
	if (cv) c.drawImage(cv, 0, 0, BW, BH);
	else roomStatic(c);
}

/** the door blowing in: a fireball in the fire's colours, steel shards flying at you, soft dark smoke, then white */
function doorBlast(c: Ctx, k: number, pw: number, ph: number, moving: boolean) {
	roomPicture(c, pw, ph);
	c.fillStyle = rg(c, BW / 2, BH / 2, 60 + k * 260, [[0, `rgba(255,246,208,${1 - k * 0.5})`], [0.2, `rgba(255,216,90,${0.9 - k * 0.5})`], [0.45, `rgba(255,138,26,${0.75 - k * 0.5})`], [0.7, `rgba(255,58,18,${Math.max(0, 0.45 - k * 0.4)})`], [1, 'rgba(40,24,16,0)']]);
	c.fillRect(0, 0, BW, BH);
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2 + 0.3;
		const d = k * (180 + (i % 3) * 50);
		const sc = 0.5 + k * 2.2;
		c.save();
		c.translate(BW / 2 + Math.cos(a) * d, BH / 2 + Math.sin(a) * d * 0.7);
		c.rotate(k * (i % 2 ? 3.2 : -2.6) + i);
		c.scale(sc, sc);
		c.fillStyle = memoGrad(c, 'br-shard', () => lightGrad(c, -22, -18, 46, 34, WF.steel));
		c.strokeStyle = EDGE;
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(-22, -14);
		c.lineTo(18, -18);
		c.lineTo(24, 4);
		c.lineTo(6, 16);
		c.lineTo(-18, 12);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(10,12,12,0.5)';
		for (const [rx, ry] of [[-14, -8], [10, -11], [12, 6]]) {
			c.beginPath();
			c.arc(rx, ry, 1.6, 0, Math.PI * 2);
			c.fill();
		}
		// a hot torn edge
		c.fillStyle = WF.hotEdge;
		c.fillRect(14, -17.6, 9, 1.2);
		c.restore();
	}
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		const d = 30 + k * 160;
		smokeBall(c, BW / 2 + Math.cos(a) * d, BH / 2 + Math.sin(a) * d * 0.6, 40 + k * 60, 0.6 * (1 - k * 0.6), [40, 36, 32]);
	}
	if (moving) sparkBurst(c, BW / 2, BH / 2, k, 22, 230, 3, 2.4);
	c.fillStyle = `rgba(255,240,215,${Math.max(0, 1 - k * 1.4)})`;
	c.fillRect(0, 0, BW, BH);
}

/** a little skull for the enemies-left row */
function skullIcon(c: Ctx, x: number, y: number, alive: boolean) {
	c.fillStyle = alive ? '#ff3a20' : 'rgba(216,210,196,0.22)';
	c.beginPath();
	c.arc(x, y - 1, 3.4, 0, Math.PI * 2);
	c.fill();
	c.fillRect(x - 2.1, y + 1.2, 4.2, 2.6);
	c.fillStyle = alive ? '#2a0806' : 'rgba(0,0,0,0.5)';
	c.beginPath();
	c.arc(x - 1.3, y - 1, 0.95, 0, Math.PI * 2);
	c.arc(x + 1.3, y - 1, 0.95, 0, Math.PI * 2);
	c.fill();
}

export function drawBreach(c: Ctx, r: BreachRoom, pw: number, ph: number, pic: GunPic | null, shake: boolean) {
	const moving = shake && motionOK();
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#000';
	c.fillRect(0, 0, pw, ph);
	const hurtShake = shake && r.hurtT > 0 ? r.hurtT * 10 : 0;
	const ox = hurtShake ? (Math.random() - 0.5) * hurtShake : 0, oy = hurtShake ? (Math.random() - 0.5) * hurtShake : 0;
	c.setTransform(pw / BW, 0, 0, ph / BH, (ox * pw) / BW, (oy * ph) / BH);

	if (r.t < KICK_T) {
		doorBlast(c, r.t / KICK_T, pw, ph, moving);
		roomGrade(c, BW, BH);
		roomGrain(c, pw, ph, moving);
		letterbox(c, BW, BH, BAR);
		return;
	}
	roomPicture(c, pw, ph);
	roomLive(c, r.t, moving);
	// the dead lie behind their cover
	for (const row of [0, 1, 2] as const) {
		const inRow = r.targets.filter((o) => o.row === row);
		for (const o of inRow) gunman(c, o, r.t);
		for (const o of inRow) cover(c, o);
	}
	// shots: a warm tracer from your muzzle, square sparks or blood where it lands
	for (const s of r.shots) {
		const a = 1 - s.t / 0.25;
		if (s.t < 0.06) {
			c.strokeStyle = `rgba(255,216,90,${a})`;
			c.lineWidth = 1.4;
			c.beginPath();
			c.moveTo(372 + (r.ax - 0.5) * 30 - 118, 214);
			c.lineTo(s.x, s.y);
			c.stroke();
		}
		const blood = s.hit === 'head' || s.hit === 'body';
		if (blood) {
			c.fillStyle = `rgba(150,22,16,${a})`;
			for (let i = 0; i < 4; i++) {
				const ang = i * 2.1 + s.x;
				c.beginPath();
				c.arc(s.x + Math.cos(ang) * s.t * 30, s.y + Math.sin(ang) * s.t * 30 + s.t * s.t * 40, 2.2 * (1 - s.t * 2), 0, Math.PI * 2);
				c.fill();
			}
		} else sparkBurst(c, s.x, s.y, Math.min(1, s.t / 0.25), 6, 18, s.x, 1.5);
		if (s.hit === 'wall' || s.hit === 'cover') {
			c.fillStyle = 'rgba(14,12,10,0.75)';
			c.beginPath();
			c.arc(s.x, s.y, 1.5, 0, Math.PI * 2);
			c.fill();
			smokeBall(c, s.x + s.t * 12, s.y - s.t * 16, 4 + s.t * 30, 0.35 * a, [150, 140, 120]);
		}
	}
	myGun(c, r, pic);

	// slow motion: the film's teal deepens
	if (r.slow) {
		c.fillStyle = 'rgba(30,70,90,0.1)';
		c.fillRect(0, 0, BW, BH);
	}
	// hit: dark red edges
	const hurt = r.hurtT / 0.35;
	const low = 1 - r.hp / BREACH_HP;
	if (hurt > 0 || low > 0.5) {
		const v = c.createRadialGradient(BW / 2, BH / 2, 90, BW / 2, BH / 2, 280);
		v.addColorStop(0, 'rgba(170,10,0,0)');
		v.addColorStop(1, `rgba(170,10,0,${Math.min(0.75, hurt * 0.6 + Math.max(0, low - 0.5) * 0.6)})`);
		c.fillStyle = v;
		c.fillRect(0, 0, BW, BH);
	}
	roomGrade(c, BW, BH);
	roomGrain(c, pw, ph, moving);
	letterbox(c, BW, BH, BAR);

	// HUD in the bars: BREACH + a skull per gunman (top left), SLOW-MO, health (bottom left). All left of x 350.
	const foes = r.targets.filter((o) => o.kind === 'enemy');
	c.textBaseline = 'middle';
	hudText(c, 'BREACH', 12, BAR / 2 + 0.5, 8, WF.hudText, 'left', 800);
	foes.forEach((o, i) => skullIcon(c, 56 + i * 10, BAR / 2 + 0.5, !o.dead));
	if (r.slow) hudText(c, 'SLOW-MO', 62 + foes.length * 10, BAR / 2 + 0.5, 7.5, '#9fd4d8', 'left', 800);
	hudText(c, 'HP', 12, BH - BAR / 2, 6.5, WF.hudText, 'left', 800);
	slantBar(c, 24, BH - BAR / 2 - 3.5, 110, 7, r.hp / BREACH_HP);
	c.textBaseline = 'alphabetic';
	if (r.t < KICK_T + 1.6 && !r.cleared && !r.failed) {
		const a = Math.min(1, (KICK_T + 1.6 - r.t) * 2);
		c.globalAlpha = a;
		hintPlate(c, 178, BAR + 6, 124, 17);
		fireText(c, 'SHOOT THEM ALL!', 240, BAR + 18, 10, 'center');
		c.globalAlpha = 1;
	}
	if (r.cleared || r.failed) {
		const head = r.hostageHit ? 'HOSTAGE DOWN!' : r.failed ? 'BREACH FAILED' : 'ROOM CLEAR';
		wfBanner(c, 240, BH / 2 - 6, head, r.cleared ? `${r.kills} DOWN · ${r.heads} HEADSHOTS · +$${r.cash}` : '', r.failed ? 'fail' : 'win');
	}

	// crosshair: four ticks, a ring, a red dot (drawn over everything so it never gets lost)
	const cx = r.ax * BW, cy = r.ay * BH;
	c.strokeStyle = 'rgba(0,0,0,0.6)';
	c.lineWidth = 2.6;
	c.beginPath();
	for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) (c.moveTo(cx + dx * 4, cy + dy * 4), c.lineTo(cx + dx * 10, cy + dy * 10));
	c.stroke();
	c.strokeStyle = 'rgba(246,238,220,0.95)';
	c.lineWidth = 1.2;
	c.stroke();
	c.strokeStyle = 'rgba(246,238,220,0.35)';
	c.beginPath();
	c.arc(cx, cy, 7, 0, Math.PI * 2);
	c.stroke();
	c.fillStyle = '#ff2a14';
	c.beginPath();
	c.arc(cx, cy, 1.5, 0, Math.PI * 2);
	c.fill();
}

// ===================== loot rush (war-film redraw 2026-11-30) =====================
// A steel vault at dusk-orange lamplight: riveted panels lit from a caged work lamp on the left, brass deposit
// boxes, the open round vault door in chrome (the special metal; the lamp's fire glows in its bottom edge), shelves
// of gold bars, a grate floor with a hot edge. Gold bars in 3D, worn cash bundles with a band, iron alarm bombs
// with a blinking dome, a canvas sack with a rope, red beacons when an alarm goes off.

function goldBar(c: Ctx, x: number, y: number, rot: number, s = 1) {
	c.save();
	c.translate(x, y);
	c.rotate(rot);
	c.scale(s, s);
	c.lineJoin = 'round';
	c.strokeStyle = 'rgba(70,40,6,0.6)';
	c.lineWidth = 0.6;
	c.fillStyle = memoGrad(c, 'gb-top', () => lg(c, -13, -7, 13, 0, [[0, WF.scoreTop], [0.55, '#f0c050'], [1, '#c48a24']]));
	c.beginPath();
	c.moveTo(-9, -6);
	c.lineTo(9, -6);
	c.lineTo(13, 0);
	c.lineTo(-13, 0);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = memoGrad(c, 'gb-front', () => lg(c, -13, 0, 13, 0, [[0, '#e0a83a'], [0.5, '#b87a1c'], [1, '#7a5216']]));
	c.beginPath();
	c.rect(-13, 0, 26, 6);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(255,120,40,0.45)';
	c.fillRect(-13, 5, 26, 1);
	c.fillStyle = 'rgba(255,250,220,0.6)';
	c.fillRect(-7, -5, 9, 1);
	c.restore();
}

function cashBundle(c: Ctx, x: number, y: number, rot: number) {
	c.save();
	c.translate(x, y);
	c.rotate(rot);
	c.lineJoin = 'round';
	for (let i = 2; i >= 0; i--) {
		c.fillStyle = memoGrad(c, 'cb-note', () => lightGrad(c, -12, -6, 24, 12, '#6a8a52'));
		c.strokeStyle = 'rgba(14,30,12,0.6)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.roundRect(-12, -6 + i * 1.6, 24, 12, 1.5);
		c.fill();
		c.stroke();
	}
	c.fillStyle = '#c8d0b0';
	c.beginPath();
	c.ellipse(3, 0, 4.5, 4, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#2a4a22';
	c.font = `800 7px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('$', 3, 2.6);
	c.fillStyle = memoGrad(c, 'cb-band', () => lg(c, -8, 0, -4, 0, [[0, '#f0c050'], [1, '#a87420']]));
	c.fillRect(-8, -6, 4, 12);
	c.restore();
}

function alarmBomb(c: Ctx, x: number, y: number, t: number) {
	const on = Math.floor(t * 8) % 2 === 0;
	if (on) {
		c.fillStyle = rg(c, x, y - 7, 18, [[0, 'rgba(255,50,30,0.45)'], [1, 'rgba(255,40,20,0)']]);
		c.fillRect(x - 18, y - 25, 36, 36);
	}
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.fillStyle = rg(c, x - 3.5, y - 3, 13, [[0, '#7a786c'], [0.35, '#3a3a34'], [1, '#0e0f0d']]);
	c.beginPath();
	c.arc(x, y, 9, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(29,58,66,0.35)';
	c.beginPath();
	c.arc(x, y, 9, -0.6, 1.4);
	c.fill();
	c.fillStyle = on ? rg(c, x - 1, y - 9, 6, [[0, '#ffe2d6'], [0.45, '#ff3a20'], [1, '#7a1008']]) : '#4a100a';
	c.beginPath();
	c.arc(x, y - 7, 5, Math.PI, 0);
	c.fill();
	c.stroke();
	c.strokeStyle = '#8a8270';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(x + 5, y - 5);
	c.lineTo(x + 9, y - 13);
	c.stroke();
	c.fillStyle = 'rgba(255,214,160,0.35)';
	c.beginPath();
	c.ellipse(x - 3.5, y - 1.5, 2.6, 1.6, -0.6, 0, Math.PI * 2);
	c.fill();
}

const LAMP = { x: 40, y: 28 };
/** the vault's still layer (the wheel turns, the lamp flickers: those are drawn per frame) */
function vaultStatic(c: Ctx) {
	c.fillStyle = lg(c, 0, 0, BW, 0, [[0, '#4a4a40'], [0.45, '#34363a'], [1, '#22292b']]);
	c.fillRect(0, 0, BW, BH);
	c.fillStyle = lg(c, 0, 0, 0, BH, [[0, 'rgba(10,10,8,0.3)'], [0.4, 'rgba(10,10,8,0)'], [1, 'rgba(10,10,8,0.35)']]);
	c.fillRect(0, 0, BW, BH);
	// riveted panels, lit on their left edge
	for (let x = 0; x < BW; x += 48) {
		c.fillStyle = 'rgba(255,210,150,0.06)';
		c.fillRect(x + 1, 0, 1, BH);
		c.fillStyle = 'rgba(0,0,0,0.38)';
		c.fillRect(x + 47, 0, 1.2, BH);
		for (let y = 8; y < BH; y += 30)
			for (const rx of [x + 5, x + 43]) {
				c.fillStyle = 'rgba(0,0,0,0.4)';
				c.beginPath();
				c.arc(rx + 0.4, y + 0.4, 1.2, 0, Math.PI * 2);
				c.fill();
				c.fillStyle = 'rgba(255,215,160,0.22)';
				c.beginPath();
				c.arc(rx - 0.3, y - 0.3, 0.7, 0, Math.PI * 2);
				c.fill();
			}
	}
	// deposit boxes on both sides: brass, lit from the upper left
	for (const x0 of [0, 400]) {
		for (let i = 0; i < 4; i++)
			for (let j = 0; j < 7; j++) {
				const bx = x0 + 4 + i * 19, by = 40 + j * 22;
				c.fillStyle = side(c, `db${x0 < 200 ? 'l' : 'r'}`, 0, 17, x0 < 200 ? '#86744e' : '#6a6048');
				c.save();
				c.translate(bx, by);
				c.fillRect(0, 0, 17, 20);
				c.restore();
				c.strokeStyle = 'rgba(10,10,8,0.5)';
				c.lineWidth = 0.7;
				c.strokeRect(bx, by, 17, 20);
				c.fillStyle = 'rgba(255,215,160,0.18)';
				c.fillRect(bx + 0.5, by + 0.5, 16, 0.7);
				c.fillStyle = '#2a2418';
				c.beginPath();
				c.arc(bx + 12, by + 10, 1.5, 0, Math.PI * 2);
				c.fill();
			}
	}
	c.fillStyle = 'rgba(29,58,66,0.28)';
	c.fillRect(400, 0, 80, BH);
	// the open round vault door: chrome, the bottom edge catching the lamp's fire
	const cx = BW / 2, cy = 112;
	c.fillStyle = rg(c, cx + 8, cy + 10, 96, [[0.6, 'rgba(8,8,6,0.55)'], [1, 'rgba(8,8,6,0)']]);
	c.fillRect(cx - 110, cy - 100, 220, 220);
	c.fillStyle = chromeGrad(c, cy - 78, cy + 78);
	c.beginPath();
	c.arc(cx, cy, 78, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.9;
	c.stroke();
	c.fillStyle = lg(c, cx - 78, 0, cx + 78, 0, [[0, 'rgba(255,200,140,0.18)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(29,58,66,0.35)']]);
	c.beginPath();
	c.arc(cx, cy, 78, 0, Math.PI * 2);
	c.fill();
	for (let i = 0; i < 24; i++) {
		const a = (i / 24) * Math.PI * 2;
		const bx = cx + Math.cos(a) * 71, by = cy + Math.sin(a) * 71;
		c.fillStyle = 'rgba(14,10,8,0.55)';
		c.beginPath();
		c.arc(bx + 0.5, by + 0.6, 2.4, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = chromeGrad(c, by - 2.4, by + 2.4);
		c.beginPath();
		c.arc(bx, by, 2.2, 0, Math.PI * 2);
		c.fill();
	}
	c.fillStyle = chromeGrad(c, cy - 60, cy + 60);
	c.beginPath();
	c.arc(cx, cy, 60, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = lg(c, 0, cy - 60, 0, cy + 60, [[0, 'rgba(20,22,26,0.15)'], [1, 'rgba(20,22,26,0.45)']]);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.8;
	c.stroke();
	c.strokeStyle = 'rgba(14,10,8,0.45)';
	c.lineWidth = 1.4;
	for (const r of [48, 36]) {
		c.beginPath();
		c.arc(cx, cy, r, 0, Math.PI * 2);
		c.stroke();
	}
	c.strokeStyle = 'rgba(255,255,255,0.7)';
	c.lineWidth = 1;
	c.beginPath();
	c.arc(cx, cy, 75, -2.6, -1.8);
	c.stroke();
	// shelves of gold
	for (const sx of [84, 316]) {
		for (const sy of [70, 130]) {
			c.fillStyle = lightGrad(c, sx, sy, 80, 5, WF.steel);
			c.fillRect(sx, sy, 80, 5);
			c.fillStyle = 'rgba(255,196,60,0.35)';
			c.fillRect(sx, sy, 80, 0.6);
			c.fillStyle = 'rgba(0,0,0,0.4)';
			c.fillRect(sx, sy + 5, 80, 3);
			for (let i = 0; i < 3; i++) goldBar(c, sx + 14 + i * 26, sy - 6, 0, 0.9);
			goldBar(c, sx + 27, sy - 12, 0, 0.9);
			goldBar(c, sx + 53, sy - 12, 0, 0.9);
		}
	}
	// the grate floor with a hot edge where the light catches it
	const fy = BH * BAG_Y + 22;
	c.fillStyle = lg(c, 0, fy, 0, BH, [[0, '#2c2c26'], [1, '#121310']]);
	c.fillRect(0, fy, BW, BH - fy);
	c.strokeStyle = 'rgba(255,210,150,0.06)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = 0; x < BW; x += 10) (c.moveTo(x, fy), c.lineTo(x, BH));
	c.stroke();
	c.fillStyle = lg(c, 0, 0, BW, 0, [[0, 'rgba(255,196,60,0.7)'], [0.6, 'rgba(255,196,60,0.25)'], [1, 'rgba(255,196,60,0.1)']]);
	c.fillRect(0, fy - 0.4, BW, 0.8);
	// the work lamp's warm beam, softened once here
	c.save();
	c.globalCompositeOperation = 'screen';
	c.filter = `blur(${Math.max(1, Math.round(5 * c.getTransform().a))}px)`;
	c.fillStyle = lg(c, LAMP.x, 0, 300, 0, [[0, 'rgba(255,190,110,0.32)'], [1, 'rgba(255,170,90,0)']]);
	c.beginPath();
	c.moveTo(LAMP.x - 6, LAMP.y + 8);
	c.lineTo(LAMP.x + 6, LAMP.y + 8);
	c.lineTo(300, BH);
	c.lineTo(0, BH);
	c.lineTo(0, 60);
	c.closePath();
	c.fill();
	c.filter = 'none';
	c.restore();
	// the caged work lamp on the left wall
	c.strokeStyle = '#1c1c18';
	c.lineWidth = 1.2;
	c.beginPath();
	c.moveTo(LAMP.x, 0);
	c.lineTo(LAMP.x, LAMP.y - 8);
	c.stroke();
	c.fillStyle = sideGrad(c, LAMP.x - 9, LAMP.x + 9, WF.steelDark);
	c.beginPath();
	c.moveTo(LAMP.x - 9, LAMP.y);
	c.lineTo(LAMP.x + 9, LAMP.y);
	c.lineTo(LAMP.x + 4, LAMP.y - 8);
	c.lineTo(LAMP.x - 4, LAMP.y - 8);
	c.closePath();
	c.fill();
	c.strokeStyle = '#26241e';
	c.lineWidth = 0.6;
	c.beginPath();
	for (const dx of [-6, 0, 6]) (c.moveTo(LAMP.x + dx * 0.8, LAMP.y), c.lineTo(LAMP.x + dx, LAMP.y + 8));
	c.stroke();
	c.beginPath();
	c.ellipse(LAMP.x, LAMP.y + 8, 7, 2, 0, 0, Math.PI * 2);
	c.stroke();
}

function sack(c: Ctx, x: number, y: number, pop: number) {
	c.save();
	c.translate(x, y + 8);
	c.scale(pop, pop);
	c.save();
	c.translate(4, 22);
	c.scale(1, 0.16);
	c.fillStyle = memoGrad(c, 'sack-shadow', () => rg(c, 0, 0, 28, [[0, 'rgba(10,12,10,0.55)'], [1, 'rgba(10,12,10,0)']]));
	c.fillRect(-28, -28, 56, 56);
	c.restore();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.7;
	c.lineJoin = 'round';
	c.fillStyle = memoGrad(c, 'sack-body', () => sideGrad(c, -28, 28, '#8a7652'));
	c.beginPath();
	c.moveTo(-12, -10);
	c.quadraticCurveTo(-32, 0, -26, 14);
	c.quadraticCurveTo(-20, 24, 0, 23);
	c.quadraticCurveTo(20, 24, 26, 14);
	c.quadraticCurveTo(32, 0, 12, -10);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = 'rgba(10,12,10,0.22)';
	c.beginPath();
	c.ellipse(4, 17, 20, 6, 0, 0, Math.PI * 2);
	c.fill();
	// the neck + rope
	c.fillStyle = memoGrad(c, 'sack-neck', () => sideGrad(c, -12, 12, '#9a845c'));
	c.beginPath();
	c.moveTo(-12, -10);
	c.lineTo(-9, -18);
	c.quadraticCurveTo(0, -22, 9, -18);
	c.lineTo(12, -10);
	c.closePath();
	c.fill();
	c.stroke();
	c.strokeStyle = '#b89a5a';
	c.lineWidth = 2.4;
	c.beginPath();
	c.moveTo(-12, -11);
	c.quadraticCurveTo(0, -7, 12, -11);
	c.stroke();
	c.strokeStyle = 'rgba(255,220,160,0.4)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(-12, -11.8);
	c.quadraticCurveTo(0, -7.8, 4, -9);
	c.stroke();
	c.strokeStyle = 'rgba(10,10,8,0.25)';
	c.lineWidth = 0.8;
	c.beginPath();
	c.moveTo(-14, -2);
	c.quadraticCurveTo(-16, 8, -10, 16);
	c.moveTo(14, -2);
	c.quadraticCurveTo(17, 8, 12, 17);
	c.stroke();
	// a stencilled $ in faded gold
	c.font = `800 15px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = 'rgba(30,20,8,0.45)';
	c.fillText('$', 0.6, 12.8);
	c.fillStyle = '#e8b84a';
	c.fillText('$', 0, 12);
	c.restore();
}

function beacon(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.globalCompositeOperation = 'screen';
	const a = t * 9;
	c.fillStyle = 'rgba(255,50,30,0.3)';
	c.beginPath();
	c.moveTo(x, y);
	c.arc(x, y, 160, a, a + 0.5);
	c.closePath();
	c.fill();
	c.restore();
	c.fillStyle = WF.steelDark;
	c.fillRect(x - 6, y - 2, 12, 4);
	c.fillStyle = rg(c, x, y - 4, 7, [[0, '#ffe2d6'], [0.45, '#ff3a20'], [1, '#6a0a06']]);
	c.beginPath();
	c.arc(x, y - 4, 5, Math.PI, 0);
	c.fill();
}

export function drawLootRush(c: Ctx, L: LootRush, pw: number, ph: number) {
	const moving = motionOK();
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	const sc = Math.max(pw / BW, ph / BH);
	const cv = drawBackdrop(c, 'breach-vault', BW, BH) ? null : baked(`vault-${Math.round(sc * 100)}`, BW, BH, sc, vaultStatic);
	if (cv) c.drawImage(cv, 0, 0, BW, BH);
	else if (!miniPic('breach-vault')) vaultStatic(c);
	const tt = moving ? L.t : 0;
	// the work lamp's warm light (flickering a little) and its fire in the chrome's bottom edge
	const fl = 0.85 + 0.15 * Math.sin(tt * 13) * Math.sin(tt * 3.1);
	c.fillStyle = memoGrad(c, 'v-bulb', () => rg(c, LAMP.x, LAMP.y + 5, 40, [[0, 'rgba(255,220,150,0.7)'], [0.25, 'rgba(255,170,80,0.28)'], [1, 'rgba(255,140,60,0)']]));
	c.globalAlpha = fl;
	c.fillRect(LAMP.x - 40, LAMP.y - 35, 80, 80);
	c.globalAlpha = 1;
	c.fillStyle = '#fff0c8';
	c.beginPath();
	c.ellipse(LAMP.x, LAMP.y + 3, 3.4, 3, 0, 0, Math.PI * 2);
	c.fill();
	// the spoke wheel on the vault door, turning slowly (chrome)
	const cx = BW / 2, cy = 112;
	c.save();
	c.translate(cx, cy);
	c.rotate(tt * 0.3);
	c.lineCap = 'round';
	for (let i = 0; i < 6; i++) {
		c.rotate(Math.PI / 3);
		c.strokeStyle = CHROME_EDGE;
		c.lineWidth = 6;
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(34, 0);
		c.stroke();
		c.strokeStyle = '#8a929c';
		c.lineWidth = 4.4;
		c.stroke();
		c.strokeStyle = '#f2f5f8';
		c.lineWidth = 1.2;
		c.beginPath();
		c.moveTo(0, -0.9);
		c.lineTo(34, -0.9);
		c.stroke();
		c.fillStyle = '#d8dee4';
		c.beginPath();
		c.arc(34, 0, 3.6, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
	c.lineCap = 'butt';
	c.fillStyle = chromeGrad(c, cy - 9, cy + 9);
	c.beginPath();
	c.arc(cx, cy, 9, 0, Math.PI * 2);
	c.fill();
	c.strokeStyle = CHROME_EDGE;
	c.lineWidth = 0.7;
	c.stroke();
	// the alarm going off
	if (L.alarmT > 0 || L.busted) {
		c.fillStyle = `rgba(200,24,14,${L.busted ? 0.2 + Math.sin(L.t * 12) * 0.07 : L.alarmT * 0.45})`;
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
	if (L.catchT > 0) sparkBurst(c, X(L.x), BAG_Y * BH - 12, 1 - L.catchT / 0.25, 8, 26, 2, 1.6);
	roomGrade(c, BW, BH);
	roomGrain(c, pw, ph, moving);
	// HUD (all left of x 350, the page's buttons are on the right): the timer, the cash, the alarms
	hudPlate(c, 8, 7, 112, 15);
	c.textBaseline = 'middle';
	hudText(c, 'LOOT RUSH', 18, 15, 8, WF.hudText, 'left', 800);
	fireText(c, `+$${L.cash}`, 112, 15.5, 10, 'right');
	hudPlate(c, 8, 26, 112, 13);
	hudText(c, 'ALARMS', 18, 33, 6.5, WF.hudText, 'left', 800);
	for (let i = 0; i < STRIKES; i++) {
		const hit = i < L.strikes;
		const ax = 66 + i * 14;
		if (hit) {
			c.fillStyle = rg(c, ax, 32, 8, [[0, 'rgba(255,50,30,0.55)'], [1, 'rgba(255,40,20,0)']]);
			c.fillRect(ax - 8, 24, 16, 16);
		}
		c.fillStyle = hit ? '#ff3a20' : 'rgba(216,210,196,0.2)';
		c.beginPath();
		c.arc(ax, 34, 4, Math.PI, 0);
		c.fill();
		c.fillRect(ax - 4.5, 34, 9, 1.8);
	}
	slantBar(c, 140, 10, 196, 8, 1 - L.t / LOOT_T, ['#ff8a1a', WF.fire3]);
	c.textBaseline = 'alphabetic';
	if (L.t < 2 && !L.busted) {
		c.globalAlpha = Math.min(1, (2 - L.t) * 1.5);
		c.font = `800 10px ${WF_FONT}`;
		const msg = 'GRAB THE LOOT! ◀ ▶ · DODGE THE ALARMS';
		const tw = c.measureText(msg).width + 22;
		hintPlate(c, 240 - tw / 2, 190, tw, 18);
		hudText(c, msg, 240, 202.5, 10, '#f2e6c8', 'center', 800);
		c.globalAlpha = 1;
	}
	if (L.busted || L.finished) wfBanner(c, 240, BH / 2 - 10, L.busted ? 'BUSTED!' : 'GOT AWAY!', '', L.busted ? 'fail' : 'gold', 1, 22, 132);
}

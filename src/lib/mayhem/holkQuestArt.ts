/**
 * Operation Holk (holkQuest.ts): the props drawn in the HQ, all our own drawings. The hidden zipbag (only a faint
 * glint gives it away), then for the step you're on: who's there, their prop and a bouncing gold arrow. Drawn in
 * world units with the HQ camera already set (hqRender.ts calls `under` before the squad and `over` after you).
 * 2026-11-30 war-film look (STILGUIDE.md): props lit from the left, muted colours, soft edges, Bahnschrift labels.
 */

/** the warm lit lip on a prop's top edge */
function lip(c: Ctx, x: number, y: number, w: number) {
	c.fillStyle = 'rgba(255,215,160,0.28)';
	c.fillRect(x, y, w, 0.7);
}
/** the soft contact shadow, nudged right (away from the light) */
function foot(c: Ctx, x: number, y: number, w: number) {
	c.fillStyle = 'rgba(10,12,10,0.42)';
	c.beginPath();
	c.ellipse(x + 3, y, w, 2.2, 0, 0, Math.PI * 2);
	c.fill();
}
import { LOOKS, paintFigure } from './painter.ts';
import { STEPS, type Step } from './holkQuest.ts';
import { WF, WF_FONT, sideGrad } from './warfilm.ts';
import { drawSprite } from './miniPics.ts';

type Ctx = CanvasRenderingContext2D;

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}

function label(c: Ctx, text: string, x: number, y: number, col: string) {
	c.font = `700 7px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}

/** the zipbag with its little brown lump, lying on the tool loft */
function zipbag(c: Ctx, x: number, y: number, t: number) {
	c.save();
	if (drawSprite(c, 'hq-zipbag', x, y + 0.5, 9)) {
		c.translate(x, y);
		glint(c, t);
		c.restore();
		return;
	}
	c.translate(x, y);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(0, 0, 8, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	// the bag: see-through plastic, a red zip strip on top
	c.fillStyle = 'rgba(220,235,240,0.32)';
	c.strokeStyle = 'rgba(235,245,250,0.7)';
	c.lineWidth = 0.6;
	box(c, -6, -7, 12, 7, 1.2);
	c.fill();
	c.stroke();
	c.fillStyle = '#c8433a';
	c.fillRect(-6, -7, 12, 1.2);
	// the bit
	c.fillStyle = '#6b4a24';
	c.beginPath();
	c.ellipse(0.5, -2.6, 3, 1.8, 0.2, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#8a6430';
	c.fillRect(-1, -3.6, 1.6, 0.8);
	glint(c, t);
	c.restore();
}

/** a glint now and then over the bag: the only hint */
function glint(c: Ctx, t: number) {
	const g = (t % 4.2) / 4.2;
	if (g < 0.12) {
		const k = Math.sin((g / 0.12) * Math.PI);
		c.strokeStyle = `rgba(255,250,220,${0.9 * k})`;
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(3, -10 - 3 * k);
		c.lineTo(3, -10 + 3 * k);
		c.moveTo(3 - 3 * k, -10);
		c.lineTo(3 + 3 * k, -10);
		c.stroke();
	}
}

function kiosk(c: Ctx, x: number, y: number) {
	foot(c, x, y, 26);
	c.fillStyle = sideGrad(c, x - 22, x + 22, '#4e3e2a');
	box(c, x - 22, y - 38, 44, 38, 2);
	c.fill();
	c.fillStyle = sideGrad(c, x - 24, x + 24, '#6a5434');
	c.fillRect(x - 24, y - 40, 48, 4);
	lip(c, x - 24, y - 40, 48);
	// papers fanned out on the counter
	for (let i = 0; i < 4; i++) {
		c.fillStyle = i % 2 ? '#d8d0bc' : '#c8bea6';
		c.fillRect(x - 15 + i * 7, y - 46, 6, 6);
	}
	c.fillStyle = '#1b1610';
	box(c, x - 18, y - 62, 36, 12, 2);
	c.fill();
	label(c, 'PAPERS', x, y - 53.5, '#e4c278');
}

function cigMachine(c: Ctx, x: number, y: number, t: number) {
	foot(c, x, y, 18);
	c.fillStyle = sideGrad(c, x - 15, x + 15, '#3a3c3a');
	box(c, x - 15, y - 72, 30, 72, 3);
	c.fill();
	lip(c, x - 13, y - 72, 26);
	c.fillStyle = `rgba(220,200,150,${0.7 + Math.sin(t * 3) * 0.06})`;
	c.fillRect(x - 11, y - 66, 22, 9);
	label(c, 'CIGS', x, y - 59.5, '#2a2216');
	// packs behind the glass
	for (let r = 0; r < 3; r++)
		for (let k = 0; k < 3; k++) {
			c.fillStyle = (r + k) % 2 ? '#d0ccc0' : '#5a8a5e';
			c.fillRect(x - 10 + k * 7, y - 52 + r * 9, 5, 7);
		}
	c.fillStyle = '#11141c';
	c.fillRect(x - 9, y - 18, 18, 6);
}

function pizzaBox(c: Ctx, x: number, y: number) {
	foot(c, x, y, 20);
	c.fillStyle = sideGrad(c, x - 18, x + 18, '#3b3328');
	c.fillRect(x - 18, y - 16, 36, 16);
	c.fillStyle = sideGrad(c, x - 16, x + 16, '#b8966a');
	c.fillRect(x - 16, y - 22, 32, 6);
	c.fillStyle = '#b48c52';
	c.fillRect(x - 16, y - 23, 32, 1.5);
	c.fillStyle = 'rgba(120,70,20,0.55)';
	c.beginPath();
	c.ellipse(x + 5, y - 19, 5, 1.6, 0, 0, Math.PI * 2);
	c.fill();
	label(c, 'PIZZA', x - 6, y - 17.5, '#7a2a1a');
}

function rollMat(c: Ctx, x: number, y: number) {
	foot(c, x, y, 22);
	c.fillStyle = sideGrad(c, x - 20, x + 20, '#3a3128');
	c.fillRect(x - 20, y - 26, 40, 26);
	c.fillStyle = sideGrad(c, x - 22, x + 22, '#4e4232');
	c.fillRect(x - 22, y - 28, 44, 3);
	lip(c, x - 22, y - 28, 44);
	c.fillStyle = '#d8d0bc';
	c.fillRect(x - 12, y - 31, 14, 3);
	c.fillStyle = '#6b4a24';
	c.fillRect(x + 5, y - 31, 3, 2.5);
}

function chair(c: Ctx, x: number, y: number) {
	c.strokeStyle = '#7e8078';
	c.lineWidth = 1.6;
	c.beginPath();
	c.moveTo(x - 10, y);
	c.lineTo(x + 8, y - 16);
	c.moveTo(x + 8, y);
	c.lineTo(x - 8, y - 16);
	c.stroke();
	c.fillStyle = sideGrad(c, x - 11, x + 11, '#4a6270');
	c.fillRect(x - 11, y - 18, 22, 4);
	c.fillRect(x + 6, y - 34, 4, 17);
	lip(c, x - 11, y - 18, 22);
}

/** the gold arrow over the spot you're headed for */
function arrow(c: Ctx, x: number, y: number, t: number) {
	const b = Math.sin(t * 4) * 3;
	c.save();
	c.translate(x, y + b);
	const halo = c.createRadialGradient(0, -4, 0, 0, -4, 14);
	halo.addColorStop(0, 'rgba(255,120,24,0.3)');
	halo.addColorStop(1, 'rgba(255,120,24,0)');
	c.fillStyle = halo;
	c.fillRect(-14, -18, 28, 28);
	const g = c.createLinearGradient(0, -12, 0, 4);
	g.addColorStop(0, WF.scoreTop);
	g.addColorStop(0.5, WF.scoreMid);
	g.addColorStop(1, WF.scoreBot);
	c.fillStyle = g;
	c.strokeStyle = 'rgba(10,14,14,0.5)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(-6, -12);
	c.lineTo(6, -12);
	c.lineTo(6, -6);
	c.lineTo(10, -6);
	c.lineTo(0, 4);
	c.lineTo(-10, -6);
	c.lineTo(-6, -6);
	c.closePath();
	c.fill();
	c.stroke();
	c.restore();
}

function vendor(c: Ctx, s: Step, px: number, t: number) {
	if (!s.who) return;
	const look = LOOKS[s.who] ?? LOOKS.abscar;
	const x = s.x + (s.id === 'cigs' ? -30 : 30);
	const facing: 1 | -1 = px >= x ? 1 : -1;
	c.fillStyle = 'rgba(10,12,10,0.45)';
	c.beginPath();
	c.ellipse(x + 3, s.y, 15, 3.4, 0, 0, Math.PI * 2);
	c.fill();
	paintFigure(c, look, x, s.y, 0.9, { facing, aim: facing > 0 ? 0.9 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: t + 3 }, 31, null);
}

/** each step's painted prop (miniPics name, height in world units); the old drawing stays as the fallback */
const PROP_PIC: Partial<Record<string, [string, number]>> = {
	papers: ['hq-kiosk', 66],
	cigs: ['hq-cigs', 76],
	crutch: ['hq-pizza', 28],
	roll: ['hq-rolltable', 32],
	light: ['hq-chair', 36]
};

/** the props: the hidden bag (step 0) or the step you're on, behind the squad and you */
export function drawQuestUnder(c: Ctx, step: number, t: number, px: number) {
	const s = STEPS[step];
	if (!s) return;
	if (s.id === 'bag') {
		zipbag(c, s.x, s.y, t);
		return;
	}
	const pic = PROP_PIC[s.id];
	const px0 = s.x + (s.id === 'light' ? 22 : 0);
	if (pic && drawSprite(c, pic[0], px0, s.y + 1, pic[1])) {
		/* the GPT-painted prop (2026-12-02 omgång 2, ritningar/till-designer/36-omgang2) */
	} else if (s.id === 'papers') kiosk(c, s.x, s.y);
	else if (s.id === 'cigs') cigMachine(c, s.x, s.y, t);
	else if (s.id === 'crutch') pizzaBox(c, s.x, s.y);
	else if (s.id === 'roll') rollMat(c, s.x, s.y);
	else if (s.id === 'light') chair(c, s.x + 22, s.y);
	vendor(c, s, px, t);
}

/** over you: the arrow, and the holk itself while it burns in the finale (lit = seconds since lighting) */
export function drawQuestOver(c: Ctx, step: number, t: number, me: { x: number; y: number; facing: 1 | -1 }, lit: number | null) {
	const s = STEPS[step];
	if (s && s.id !== 'bag' && lit === null) arrow(c, s.x, s.y - 112, t);
	if (lit === null) return;
	// the holk in your mouth: a white cone, a glowing tip, smoke going up
	const f = me.facing;
	const mx = me.x + f * 9;
	const my = me.y - 74;
	c.save();
	c.strokeStyle = '#f4efe2';
	c.lineWidth = 2.4;
	c.lineCap = 'round';
	c.beginPath();
	c.moveTo(mx, my);
	c.lineTo(mx + f * 11, my - 2);
	c.stroke();
	const tip = { x: mx + f * 12, y: my - 2 };
	const glow = 0.6 + Math.sin(t * 9) * 0.25;
	c.fillStyle = `rgba(255,120,40,${glow})`;
	c.beginPath();
	c.arc(tip.x, tip.y, 1.9, 0, Math.PI * 2);
	c.fill();
	// the lighter's flame for the first moment
	if (lit < 0.7) {
		c.fillStyle = 'rgba(255,200,80,0.9)';
		c.beginPath();
		c.ellipse(tip.x + f * 2, tip.y + 3, 1.8, 4, 0, 0, Math.PI * 2);
		c.fill();
	}
	for (let i = 0; i < 7; i++) {
		const k = ((t * 0.5 + i / 7) % 1 + 1) % 1;
		c.fillStyle = `rgba(196,190,176,${0.38 * (1 - k)})`;
		c.beginPath();
		c.arc(tip.x + Math.sin(k * 6 + i) * 6 * k + f * 4 * k, tip.y - k * 46, 2 + k * 9, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

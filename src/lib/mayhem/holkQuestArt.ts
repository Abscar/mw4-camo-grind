/**
 * Operation Holk (holkQuest.ts): the props drawn in the HQ, all our own drawings. The hidden zipbag (only a faint
 * glint gives it away), then for the step you're on: who's there, their prop and a bouncing gold arrow. Drawn in
 * world units with the HQ camera already set (hqRender.ts calls `under` before the squad and `over` after you).
 */
import { LOOKS, paintFigure } from './painter.ts';
import { STEPS, type Step } from './holkQuest.ts';

type Ctx = CanvasRenderingContext2D;

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
	c.beginPath();
	c.roundRect(x, y, w, h, r);
}

function label(c: Ctx, text: string, x: number, y: number, col: string) {
	c.font = '900 7px "Bahnschrift", "Arial Narrow", sans-serif';
	c.textAlign = 'center';
	c.fillStyle = col;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}

/** the zipbag with its little brown lump, lying on the tool loft */
function zipbag(c: Ctx, x: number, y: number, t: number) {
	c.save();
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
	// a glint now and then: the only hint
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
	c.restore();
}

function kiosk(c: Ctx, x: number, y: number) {
	c.fillStyle = '#4a3a26';
	box(c, x - 22, y - 38, 44, 38, 2);
	c.fill();
	c.fillStyle = '#6a5434';
	c.fillRect(x - 24, y - 40, 48, 4);
	// papers fanned out on the counter
	for (let i = 0; i < 4; i++) {
		c.fillStyle = i % 2 ? '#f1ead8' : '#e3d9c0';
		c.fillRect(x - 15 + i * 7, y - 46, 6, 6);
	}
	c.fillStyle = '#1b1610';
	box(c, x - 18, y - 62, 36, 12, 2);
	c.fill();
	label(c, 'PAPERS', x, y - 53.5, '#ffd76a');
}

function cigMachine(c: Ctx, x: number, y: number, t: number) {
	c.fillStyle = '#2b3140';
	box(c, x - 15, y - 72, 30, 72, 3);
	c.fill();
	c.fillStyle = `rgba(140,200,255,${0.75 + Math.sin(t * 3) * 0.08})`;
	c.fillRect(x - 11, y - 66, 22, 9);
	label(c, 'CIGS', x, y - 59.5, '#0c1830');
	// packs behind the glass
	for (let r = 0; r < 3; r++)
		for (let k = 0; k < 3; k++) {
			c.fillStyle = (r + k) % 2 ? '#e8e8e8' : '#3fae6a';
			c.fillRect(x - 10 + k * 7, y - 52 + r * 9, 5, 7);
		}
	c.fillStyle = '#11141c';
	c.fillRect(x - 9, y - 18, 18, 6);
}

function pizzaBox(c: Ctx, x: number, y: number) {
	c.fillStyle = '#3b3328';
	c.fillRect(x - 18, y - 16, 36, 16);
	c.fillStyle = '#c9a46a';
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
	c.fillStyle = '#2d2620';
	c.fillRect(x - 20, y - 26, 40, 26);
	c.fillStyle = '#4a3d30';
	c.fillRect(x - 22, y - 28, 44, 3);
	c.fillStyle = '#f1ead8';
	c.fillRect(x - 12, y - 31, 14, 3);
	c.fillStyle = '#6b4a24';
	c.fillRect(x + 5, y - 31, 3, 2.5);
}

function chair(c: Ctx, x: number, y: number) {
	c.strokeStyle = '#9aa3ad';
	c.lineWidth = 1.6;
	c.beginPath();
	c.moveTo(x - 10, y);
	c.lineTo(x + 8, y - 16);
	c.moveTo(x + 8, y);
	c.lineTo(x - 8, y - 16);
	c.stroke();
	c.fillStyle = '#3d8fd6';
	c.fillRect(x - 11, y - 18, 22, 4);
	c.fillRect(x + 6, y - 34, 4, 17);
}

/** the gold arrow over the spot you're headed for */
function arrow(c: Ctx, x: number, y: number, t: number) {
	const b = Math.sin(t * 4) * 3;
	c.save();
	c.translate(x, y + b);
	c.fillStyle = 'rgba(255,215,90,0.22)';
	c.beginPath();
	c.arc(0, -4, 10, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#ffd25a';
	c.strokeStyle = '#3a2a08';
	c.lineWidth = 1;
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
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.beginPath();
	c.ellipse(x, s.y, 15, 3.4, 0, 0, Math.PI * 2);
	c.fill();
	paintFigure(c, look, x, s.y, 0.9, { facing, aim: facing > 0 ? 0.9 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: t + 3 }, 31, null);
}

/** the props: the hidden bag (step 0) or the step you're on, behind the squad and you */
export function drawQuestUnder(c: Ctx, step: number, t: number, px: number) {
	const s = STEPS[step];
	if (!s) return;
	if (s.id === 'bag') {
		zipbag(c, s.x, s.y, t);
		return;
	}
	if (s.id === 'papers') kiosk(c, s.x, s.y);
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
		c.fillStyle = `rgba(210,215,205,${0.38 * (1 - k)})`;
		c.beginPath();
		c.arc(tip.x + Math.sin(k * 6 + i) * 6 * k + f * 4 * k, tip.y - k * 46, 2 + k * 9, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

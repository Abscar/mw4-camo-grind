/**
 * Level pieces and props in the "Krigsfilm + Abscar" look (ritningar/art-style/STILGUIDE.md, round 2 2026-11-30):
 * platforms, walls, doors / gates / portals / room exits, room backs, barricades, crates, barrels, lasers, switches,
 * key cards, flags, the EXIT, the secret vent, movers, pads, spikes, sludge, belts, planks, presses, cash and burgers.
 * Same boxes as before (the engine owns every hit box); only the paint changed: shaded from the upper LEFT, muted
 * metal / wood / concrete, a soft dark edge instead of black outlines, small glowing lamps instead of neon slabs, and
 * a thin warm hot edge on some tops. Gameplay colours keep their meaning (key red / blue / yellow, purple = room,
 * green = open, red laser = danger, the green EXIT).
 * Most of this draws every frame: gradients are built once per size / colour in local coordinates (`memoGrad` +
 * translate) and glows are one cached unit gradient scaled into place; no shadowBlur.
 */
import { WF, WF_FONT, alpha, baked, flame, litCol, memoGrad, mix, shadeCol, toneOf } from './warfilm.ts';
import { CRUMBLE_T, CRUSHER_HEAD, FLOOR, H, PAD_W, SPIKE_H, type Arena, type Crumble, type Crusher, type Fighter, type Platform } from './engine.ts';
import { DOOR_H, type PortalStyle } from './levels.ts';

type Ctx = CanvasRenderingContext2D;
type Theme = Arena['id'];
const TAU = Math.PI * 2;
const EDGE = 'rgba(10,14,14,0.5)';

// ---------- small cached painters ----------

/** a vertical gradient 0..h in local space (lit top → base → teal-shaded bottom), cached per colour + height */
function vg(c: Ctx, h: number, col: string, top = 0.3, bot = 0.42): CanvasGradient {
	return memoGrad(c, `lp-vg|${col}|${h}|${top}|${bot}`, () => {
		const g = c.createLinearGradient(0, 0, 0, h);
		g.addColorStop(0, mix(col, WF.warm, top));
		g.addColorStop(0.4, col);
		g.addColorStop(1, mix(col, WF.cool, bot));
		return g;
	});
}
/** a horizontal gradient 0..w in local space: warm left → base → cool right (STILGUIDE §4 "Ytor") */
function hg(c: Ctx, w: number, col: string): CanvasGradient {
	return memoGrad(c, `lp-hg|${col}|${w}`, () => {
		const g = c.createLinearGradient(0, 0, w, 0);
		g.addColorStop(0, litCol(col));
		g.addColorStop(0.45, col);
		g.addColorStop(1, shadeCol(col));
		return g;
	});
}
/** a diagonal "light from the upper left" gradient over a w × h box in local space */
function dg(c: Ctx, w: number, h: number, col: string): CanvasGradient {
	return memoGrad(c, `lp-dg|${col}|${w}|${h}`, () => {
		const g = c.createLinearGradient(0, 0, w, h * 0.6);
		g.addColorStop(0, litCol(col));
		g.addColorStop(0.5, col);
		g.addColorStop(1, shadeCol(col));
		return g;
	});
}
/** a shaded rounded box at (x, y): light from the upper left, the soft dark edge, a thin lit lip on top */
export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, col: string, lip = true) {
	c.save();
	c.translate(x, y);
	c.beginPath();
	c.roundRect(0, 0, w, h, r);
	c.fillStyle = dg(c, Math.round(w), Math.round(h), col);
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.stroke();
	if (lip) {
		c.fillStyle = 'rgba(255,215,160,0.18)';
		c.fillRect(r * 0.6, 0.4, Math.max(0, w - r * 1.2), Math.min(1, h * 0.2));
	}
	c.restore();
}
/** a soft round glow (one cached unit gradient per colour, scaled): no shadowBlur */
export function glow(c: Ctx, x: number, y: number, rx: number, ry: number, col: string, a = 1) {
	if (a <= 0.01 || rx <= 0 || ry <= 0) return;
	const g = memoGrad(c, 'lp-glow|' + col, () => {
		const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
		gr.addColorStop(0, alpha(col, 0.9));
		gr.addColorStop(0.3, alpha(col, 0.32));
		gr.addColorStop(1, alpha(col, 0));
		return gr;
	});
	c.save();
	c.translate(x, y);
	c.scale(rx, ry);
	c.globalAlpha *= Math.min(1, a);
	c.fillStyle = g;
	c.fillRect(-1, -1, 2, 2);
	c.restore();
}
/** a small signal lamp: a dark housing, a coloured bulb with a white glint and a soft glow when lit */
export function lamp(c: Ctx, x: number, y: number, col: string, on = 1, r = 1.8) {
	if (on > 0) glow(c, x, y, r * 5.5, r * 5.5, col, 0.6 * on);
	c.fillStyle = '#16191a';
	c.beginPath();
	c.arc(x, y, r + 0.8, 0, TAU);
	c.fill();
	c.fillStyle = on > 0 ? mix(col, '#ffffff', 0.18 * on) : mix(col, '#1a1d1e', 0.7);
	c.beginPath();
	c.arc(x, y, r, 0, TAU);
	c.fill();
	c.fillStyle = on > 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.14)';
	c.fillRect(x - r * 0.55, y - r * 0.6, r * 0.55, r * 0.45);
}
/** a stencilled word in the Bahnschrift font (signs keep their words, restyled) */
function stencil(c: Ctx, text: string, x: number, y: number, size: number, col: string, weight = 800) {
	c.font = `${weight} ${size}px ${WF_FONT}`;
	c.textAlign = 'center';
	c.textBaseline = 'alphabetic';
	c.fillStyle = col;
	c.fillText(text, x, y);
}
/** text widths per font size (measureText every frame for the same few signs is wasted work) */
const TEXT_W = new Map<string, number>();
function textW(c: Ctx, text: string, size: number, weight = 800): number {
	const key = `${weight}|${size}|${text}`;
	let w = TEXT_W.get(key);
	if (w === undefined) {
		c.font = `${weight} ${size}px ${WF_FONT}`;
		w = c.measureText(text).width;
		TEXT_W.set(key, w);
	}
	return w;
}
/**
 * A sign over a doorway: a steel frame holding a backlit lightbox in the lock colour with the word stencilled dark on
 * it (as bright and readable as the old neon slab), a signal lamp on the frame at each end when there is room.
 * cx = centre, y = top, w × h is the plate's usual size; it grows up to `maxW` to fit the word (a long word on a narrow
 * wall), then drops the lamps, then shrinks the letters, so the word always fits inside the light and the lamps never
 * sit on a letter (fix-lvl 2026-11-30: "CLEAR AREA" used to read "•LEAR ARE•").
 */
function signPlate(c: Ctx, cx: number, y: number, w: number, h: number, text: string, col: string, t: number, size = 6, maxW = w + 10) {
	const FRAME = 1.3, PAD = 2.2, LAMP = 4.6;
	let fs = size;
	let tw = textW(c, text, fs);
	let lamps = true;
	let need = tw + PAD * 2 + FRAME * 2 + LAMP * 2;
	if (need > maxW) {
		lamps = false;
		need = tw + PAD * 2 + FRAME * 2;
	}
	if (need > maxW) {
		fs = Math.max(4, Math.floor(size * ((maxW - PAD * 2 - FRAME * 2) / tw) * 4) / 4);
		tw = textW(c, text, fs);
		need = maxW;
	}
	const pw = Math.ceil(Math.max(w, need) * 2) / 2;
	const x0 = cx - pw / 2;
	const pulse = 0.88 + 0.12 * Math.sin(t * 5);
	// the light spilling onto the wall round the sign
	glow(c, cx, y + h / 2, pw * 0.7, h * 1.5, col, 0.5 * pulse);
	box(c, x0, y, pw, h, 1.6, '#30353a');
	// the lightbox: lit from inside, a touch brighter at the top, the colour kept strong (it's the lock's meaning)
	const lx = lamps ? x0 + FRAME + LAMP : x0 + FRAME, lw = lamps ? pw - (FRAME + LAMP) * 2 : pw - FRAME * 2;
	const lh = h - FRAME * 2;
	c.save();
	c.translate(lx, y + FRAME);
	c.fillStyle = memoGrad(c, `lp-signbox|${col}|${lh}`, () => {
		const g = c.createLinearGradient(0, 0, 0, lh);
		g.addColorStop(0, mix(col, '#fff2dc', 0.32));
		g.addColorStop(0.45, mix(col, '#ffd8b0', 0.08));
		g.addColorStop(1, mix(col, '#1a0806', 0.32));
		return g;
	});
	c.globalAlpha = pulse;
	c.beginPath();
	c.roundRect(0, 0, lw, lh, 0.8);
	c.fill();
	c.globalAlpha = 1;
	// a thin bright tube line along the top inside edge, a soft shade at the foot
	c.fillStyle = 'rgba(255,250,235,0.45)';
	c.fillRect(0.6, 0.35, lw - 1.2, 0.5);
	c.fillStyle = 'rgba(10,6,4,0.22)';
	c.fillRect(0, lh - 1, lw, 1);
	c.restore();
	// the word: dark stencil on the light, a faint lit lip under each letter so it sits in the glass
	const ty = y + h / 2 + fs * 0.36;
	stencil(c, text, cx, ty + 0.35, fs, alpha(mix(col, '#ffffff', 0.6), 0.45));
	stencil(c, text, cx, ty, fs, '#1a1010');
	if (lamps) {
		lamp(c, x0 + FRAME + LAMP / 2, y + h / 2, col, pulse, 1.15);
		lamp(c, x0 + pw - FRAME - LAMP / 2, y + h / 2, col, pulse, 1.15);
	}
}
/** warning stripes in muted war-film paint (worn ochre and soot instead of bright yellow and black) */
function stripes(c: Ctx, x: number, y: number, w: number, h: number, step = 8) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	c.fillStyle = '#1e1f1b';
	c.fillRect(x, y, w, h);
	c.fillStyle = '#b48f34';
	for (let sx = x - h; sx < x + w + h; sx += step * 2) {
		c.beginPath();
		c.moveTo(sx, y + h);
		c.lineTo(sx + step, y + h);
		c.lineTo(sx + step + h, y);
		c.lineTo(sx + h, y);
		c.fill();
	}
	// light from above, wear at the bottom
	c.fillStyle = 'rgba(255,220,160,0.14)';
	c.fillRect(x, y, w, Math.min(1.2, h * 0.25));
	c.fillStyle = 'rgba(10,14,14,0.3)';
	c.fillRect(x, y + h - Math.min(1.5, h * 0.3), w, Math.min(1.5, h * 0.3));
	c.restore();
}
/** the thin warm hot edge along a top (the Abscar detail), cheap: two flat lines, no gradient */
function warmEdge(c: Ctx, x: number, y: number, w: number, a = 0.5) {
	c.fillStyle = `rgba(255,120,24,${a * 0.22})`;
	c.fillRect(x, y - 1.2, w, 2.4);
	c.fillStyle = `rgba(255,196,60,${a})`;
	c.fillRect(x, y - 0.35, w, 0.7);
}
/** a row of rivets catching the light on their upper left */
function rivets(c: Ctx, x0: number, x1: number, y: number, step: number, r = 0.9) {
	for (let x = x0; x <= x1; x += step) {
		c.fillStyle = 'rgba(10,14,14,0.55)';
		c.fillRect(x - r + 0.4, y - r + 0.4, r * 2, r * 2);
		c.fillStyle = 'rgba(255,220,170,0.4)';
		c.fillRect(x - r, y - r, r * 1.2, r * 1.2);
	}
}
/** a soft dark shadow band under a ledge (light from above-left → it falls a little to the right) */
function underShadow(c: Ctx, x: number, y: number, w: number, h = 10, a = 0.38) {
	const g = memoGrad(c, `lp-us|${h}|${a}`, () => {
		const gr = c.createLinearGradient(0, 0, 0, h);
		gr.addColorStop(0, `rgba(8,12,12,${a})`);
		gr.addColorStop(1, 'rgba(8,12,12,0)');
		return gr;
	});
	c.save();
	c.translate(x + 3, y);
	c.fillStyle = g;
	c.fillRect(0, 0, w, h);
	c.restore();
}

// ---------- platforms ----------

/** each arena's platform kept to its identity, muted: base colour of the deck */
const DECK: Record<string, string> = { office: '#5c6460', diner: '#6e3a32', tower: '#4f565a', sim: '#2c4a52', factory: '#4a5054', docks: '#6e5236', depths: '#5e4a34' };

export function platform(c: Ctx, theme: Theme, p: Platform) {
	const w = Math.round(p.w);
	c.save();
	c.translate(p.x, p.y);
	if (theme === 'office') {
		// a mezzanine walkway: concrete deck, a dark steel girder under it, a tube railing lit from the left
		underShadow(c, 0, 22, w, 12);
		c.fillStyle = vg(c, 8, DECK.office);
		c.fillRect(0, 0, w, 8);
		c.fillStyle = vg(c, 14, '#2a3032', 0.15, 0.3);
		c.fillRect(0, 8, w, 14);
		c.fillStyle = 'rgba(255,215,160,0.12)';
		c.fillRect(0, 21, w, 1);
		rivets(c, 8, w - 6, 15, 24);
		// railing: posts and a top rail, warm highlight on the lit side
		c.lineCap = 'round';
		c.strokeStyle = '#7a8284';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(1, -21);
		c.lineTo(w - 1, -21);
		for (let x = 4; x < w; x += 22) {
			c.moveTo(x, -21);
			c.lineTo(x, 0);
		}
		c.stroke();
		c.strokeStyle = 'rgba(255,214,160,0.55)';
		c.lineWidth = 0.7;
		c.beginPath();
		c.moveTo(1, -21.6);
		c.lineTo(w - 1, -21.6);
		for (let x = 4; x < w; x += 22) {
			c.moveTo(x - 0.6, -21);
			c.lineTo(x - 0.6, 0);
		}
		c.stroke();
		c.lineCap = 'butt';
		warmEdge(c, 0, 0, w, 0.32);
	} else if (theme === 'diner') {
		// a counter top: worn red laminate, a brushed steel trim, a dark kick panel
		underShadow(c, 8, 32, w - 16, 8);
		c.fillStyle = vg(c, 9, DECK.diner);
		c.fillRect(0, 0, w, 9);
		c.fillStyle = vg(c, 3, '#9a9c98', 0.4, 0.3);
		c.fillRect(0, 9, w, 3);
		c.fillStyle = hg(c, w - 16, '#4a1c1a');
		c.fillRect(8, 12, w - 16, 20);
		c.fillStyle = 'rgba(10,14,14,0.3)';
		for (let x = 30; x < w - 16; x += 34) c.fillRect(x, 13, 1, 18);
		warmEdge(c, 0, 0, w, 0.3);
	} else if (theme === 'tower') {
		// a steel I-beam with rivets, lit on top, teal under the flange
		underShadow(c, 0, 23, w, 10);
		c.fillStyle = vg(c, 6, '#6e767a');
		c.fillRect(0, 0, w, 6);
		c.fillStyle = hg(c, w, '#353b3f');
		c.fillRect(4, 6, w - 8, 12);
		c.fillStyle = vg(c, 5, '#4c5357', 0.2, 0.5);
		c.fillRect(0, 18, w, 5);
		rivets(c, 8, w - 6, 11.5, 18, 1.1);
		c.fillStyle = 'rgba(120,60,30,0.18)';
		for (let x = 20; x < w - 10; x += 47) c.fillRect(x, 6, 6, 12);
		warmEdge(c, 0, 0, w, 0.45);
	} else if (theme === 'sim') {
		// a hard-light platform (the simulation keeps its light), toned down to fit the film
		const g = memoGrad(c, 'lp-sim', () => {
			const gr = c.createLinearGradient(0, 0, 0, 46);
			gr.addColorStop(0, 'rgba(90,200,220,0.18)');
			gr.addColorStop(1, 'rgba(90,200,220,0)');
			return gr;
		});
		c.fillStyle = g;
		c.fillRect(0, 8, w, 38);
		c.fillStyle = vg(c, 8, DECK.sim, 0.2, 0.5);
		c.fillRect(0, 0, w, 8);
		c.fillStyle = '#a8e4ee';
		c.fillRect(0, 0, w, 1.4);
		c.fillStyle = 'rgba(168,228,238,0.4)';
		for (let x = 10; x < w - 6; x += 20) c.fillRect(x, 4, 8, 1.2);
	} else if (theme === 'factory') {
		// a steel grate catwalk with a worn ochre kick plate and hanging struts
		underShadow(c, 0, 12, w, 10);
		stripes(c, 0, 0, w, 4, 6);
		c.fillStyle = vg(c, 8, DECK.factory);
		c.fillRect(0, 4, w, 8);
		c.fillStyle = 'rgba(8,10,10,0.55)';
		for (let x = 4; x < w - 4; x += 8) c.fillRect(x, 6, 4, 4);
		c.fillStyle = 'rgba(255,215,160,0.16)';
		for (let x = 4; x < w - 4; x += 8) c.fillRect(x, 6, 4, 0.7);
		c.lineCap = 'round';
		c.strokeStyle = '#6c7376';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(6, 12);
		c.lineTo(6, 30);
		c.moveTo(w - 6, 12);
		c.lineTo(w - 6, 30);
		c.stroke();
		c.strokeStyle = 'rgba(255,214,160,0.45)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(5.4, 12);
		c.lineTo(5.4, 30);
		c.moveTo(w - 6.6, 12);
		c.lineTo(w - 6.6, 30);
		c.stroke();
		c.lineCap = 'butt';
		warmEdge(c, 0, 0, w, 0.35);
	} else if (theme === 'docks') {
		// a weathered plank walkway on posts
		underShadow(c, 0, 15, w, 10);
		c.fillStyle = vg(c, 9, DECK.docks);
		c.fillRect(0, 0, w, 9);
		c.fillStyle = vg(c, 6, WF.woodDark, 0.15, 0.4);
		c.fillRect(0, 9, w, 6);
		c.fillStyle = 'rgba(10,14,14,0.38)';
		for (let x = 18; x < w; x += 20) c.fillRect(x, 0, 1.2, 9);
		c.fillStyle = 'rgba(255,215,160,0.14)';
		for (let x = 19.2; x < w; x += 20) c.fillRect(x, 0, 0.8, 9);
		box(c, 4, 15, 6, 18, 1, '#3e2c1c', false);
		box(c, w - 10, 15, 6, 18, 1, '#3e2c1c', false);
		warmEdge(c, 0, 0, w, 0.3);
	} else if (theme === 'depths') {
		// a rusty grate over the sewer, its sick green glow from below kept (the depths' identity), dimmer
		const g = memoGrad(c, 'lp-depths', () => {
			const gr = c.createLinearGradient(0, 0, 0, 40);
			gr.addColorStop(0, 'rgba(110,200,90,0.14)');
			gr.addColorStop(1, 'rgba(110,200,90,0)');
			return gr;
		});
		c.fillStyle = g;
		c.fillRect(0, 10, w, 30);
		c.fillStyle = vg(c, 10, DECK.depths);
		c.fillRect(0, 0, w, 10);
		c.fillStyle = 'rgba(14,12,8,0.75)';
		for (let x = 5; x < w - 6; x += 12) c.fillRect(x, 3, 6, 4);
		c.fillStyle = 'rgba(150,80,40,0.25)';
		for (let x = 9; x < w - 10; x += 31) c.fillRect(x, 1, 7, 8);
		warmEdge(c, 0, 0, w, 0.25);
	} else {
		// the warehouse: a pallet stack / plank shelf, wood lit from the upper left with a cross brace
		underShadow(c, 0, 30, w, 8);
		c.fillStyle = dg(c, w, 30, WF.wood);
		c.fillRect(0, 0, w, 30);
		c.fillStyle = 'rgba(10,14,14,0.3)';
		c.fillRect(0, 9, w, 1);
		c.fillRect(0, 19, w, 1);
		c.strokeStyle = WF.woodDark;
		c.lineWidth = 3;
		c.strokeRect(1.5, 1.5, w - 3, 27);
		c.beginPath();
		c.moveTo(2, 2);
		c.lineTo(w - 2, 28);
		c.stroke();
		c.strokeStyle = 'rgba(255,214,160,0.22)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(2, 0.8);
		c.lineTo(w - 2, 0.8);
		c.moveTo(0.6, 2);
		c.lineTo(0.6, 28);
		c.stroke();
		c.fillStyle = 'rgba(10,14,14,0.32)';
		c.fillRect(w - 2.5, 0, 2.5, 30);
		warmEdge(c, 0, 0, w, 0.3);
	}
	c.restore();
}

/** a moving platform: worn warning stripes along its edge and two green lamps blinking so you can tell it moves */
export function moverDeco(c: Ctx, m: Platform, t: number) {
	stripes(c, m.x, m.y - 3, m.w, 4, 6);
	const on = Math.sin(t * 6) > 0 ? 1 : 0.15;
	lamp(c, m.x + 5, m.y + 8, '#58e07a', on, 1.6);
	lamp(c, m.x + m.w - 5, m.y + 8, '#58e07a', on, 1.6);
}

// ---------- pits, walls ----------

/**
 * A gap in the ground. Its danger has to read right at the floor line, above the HUD's bottom film bar (≈ FLOOR+22
 * at the floor camera; fix-lvl 2026-11-30, QA #3b): the docks get harbour water a little below the pier with a lit
 * surface line, moving glints and the posts' dark reflections; other pits a lit broken lip, worn warning paint on the
 * edge faces and a faint glow from the deep. Per frame, cheap: cached gradients, a handful of rects.
 */
export function pit(c: Ctx, x0: number, x1: number, theme?: Theme, t = 0) {
	const w = x1 - x0;
	if (theme === 'docks') {
		const SURF = FLOOR + 5;
		// the shadow under the planks' cut ends, then the water
		c.fillStyle = '#080d0e';
		c.fillRect(x0, FLOOR - 1, w, SURF - FLOOR + 1);
		c.fillStyle = memoGrad(c, 'lp-water2', () => {
			const g = c.createLinearGradient(0, SURF, 0, H);
			g.addColorStop(0, '#34484a');
			g.addColorStop(0.12, '#1c2e31');
			g.addColorStop(0.5, '#0c1618');
			g.addColorStop(1, '#040809');
			return g;
		});
		c.fillRect(x0, SURF, w, H - SURF);
		// the warm dusk on the surface, a lit surface line
		c.fillStyle = 'rgba(214,150,90,0.18)';
		c.fillRect(x0, SURF, w, 3);
		c.fillStyle = 'rgba(232,226,206,0.5)';
		c.fillRect(x0, SURF, w, 0.8);
		// glints rocking on the swell (warm from the fires, cool from the sky), all in the first 16 units
		for (let x = x0 + 6, i = 0; x < x1 - 12; x += 17, i++) {
			const k = ((x * 0.137) % 1 + 1) % 1;
			const sx = x + Math.sin(t * 1.6 + x) * 4, sy = SURF + 2.5 + ((i * 5) % 13);
			c.fillStyle = i % 3 ? 'rgba(255,192,124,0.34)' : 'rgba(160,206,204,0.3)';
			c.fillRect(sx, sy, 6 + k * 9, 0.9);
		}
		// the pier posts at the edges, lit on top, their dark reflections on the water
		for (const x of [x0 - 2, x1 - 8]) {
			box(c, x, FLOOR - 4, 10, H - FLOOR + 4, 1.5, '#3e2c1c');
			warmEdge(c, x, FLOOR - 4, 10, 0.45);
			c.fillStyle = 'rgba(4,8,9,0.45)';
			c.fillRect(x + (x === x0 - 2 ? 10 : -6), SURF + 1, 6, 14);
		}
		return;
	}
	c.fillStyle = memoGrad(c, 'lp-pit', () => {
		const gr = c.createLinearGradient(0, FLOOR, 0, H);
		gr.addColorStop(0, '#0c0e0d');
		gr.addColorStop(0.5, '#060707');
		gr.addColorStop(1, '#020202');
		return gr;
	});
	c.fillRect(x0, FLOOR - 1, w, H - FLOOR + 2);
	// a faint warm glow far down: the drop reads as deep right under the lip
	c.fillStyle = memoGrad(c, 'lp-pitglow', () => {
		const gr = c.createLinearGradient(0, FLOOR + 4, 0, FLOOR + 30);
		gr.addColorStop(0, 'rgba(255,90,30,0)');
		gr.addColorStop(1, 'rgba(255,90,30,0.09)');
		return gr;
	});
	c.fillRect(x0 + 6, FLOOR + 4, w - 12, 26);
	// broken concrete lips with rebar, worn warning paint on the edge faces, the lip's top catching the light
	for (const [x, side] of [[x0, 1], [x1 - 6, -1]] as const) {
		stripes(c, x, FLOOR, 6, 22, 5);
		c.fillStyle = side > 0 ? 'rgba(255,214,160,0.18)' : 'rgba(29,58,66,0.35)';
		c.fillRect(x, FLOOR, 6, 22);
		warmEdge(c, x, FLOOR + 0.4, 6, 0.6);
		c.strokeStyle = 'rgba(120,70,40,0.7)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(x + (side > 0 ? 6 : 0), FLOOR + 6);
		c.lineTo(x + (side > 0 ? 11 : -5), FLOOR + 9);
		c.moveTo(x + (side > 0 ? 6 : 0), FLOOR + 14);
		c.lineTo(x + (side > 0 ? 10 : -4), FLOOR + 19);
		c.stroke();
	}
	// a far fire glow deep down
	c.fillStyle = 'rgba(255,90,30,0.08)';
	c.fillRect(x0 + 6, H - 40, w - 12, 40);
}

const WALL: Partial<Record<Theme, string>> = { office: '#4e5552', diner: '#5a302a', tower: '#40464a', depths: '#2c3530', factory: '#43494c', docks: '#43382c', sim: '#2e3e44' };
const CONTAINER = ['#7a3a2a', '#3a5260', '#4f5a3a', '#8a6a34', '#5a3e48'];

/** a shipping container's face (w × h at the origin): faded paint, corrugation lit from the left, rust at the foot */
function container(c: Ctx, w: number, h: number, col: string) {
	c.fillStyle = hg(c, w, col);
	c.fillRect(0, 0, w, h);
	for (let x = 6; x < w - 4; x += 9) {
		c.fillStyle = 'rgba(10,14,14,0.26)';
		c.fillRect(x + 1.5, 5, 2, h - 10);
		c.fillStyle = 'rgba(255,215,160,0.12)';
		c.fillRect(x, 5, 1.2, h - 10);
	}
	c.fillStyle = vg(c, 4, toneOf(col, -0.2));
	c.fillRect(0, 0, w, 4);
	c.fillRect(0, h - 4, w, 4);
	c.fillStyle = 'rgba(110,50,20,0.3)';
	c.fillRect(0, h - 10, w, 6);
	warmEdge(c, 0, 0, w, 0.35);
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.strokeRect(0.25, 0.25, w - 0.5, h - 0.5);
}

export function wallBlock(c: Ctx, theme: Theme, b: { x: number; y: number; w: number; h: number; kind: string }) {
	const w = Math.round(b.w), h = Math.round(b.h);
	c.save();
	c.translate(b.x, b.y);
	if (theme === 'docks' && b.kind === 'wall' && b.w >= 60) {
		// a shipping container in faded paint: corrugated, lit from the left, rust at the foot. Still, so it's baked
		// once per size / colour / scale and stamped (fix-lvl perf: ~30 fills a container a frame before)
		const col = CONTAINER[Math.abs(Math.round(b.x / 37 + b.y / 53)) % CONTAINER.length];
		const sc = Math.min(3, Math.round(c.getTransform().a * 4) / 4);
		const spr = baked(`lp-cont|${w}|${h}|${col}|${sc}`, w, h, sc, (d) => container(d, w, h, col));
		if (spr) c.drawImage(spr, 0, 0, w, h);
		else container(c, w, h, col);
		c.restore();
		return;
	}
	if (b.kind === 'shelf') {
		// a steel shelving unit: dark frame, lit shelves with boxes
		c.fillStyle = hg(c, w, '#33383a');
		c.fillRect(0, 0, w, h);
		for (let y = 0; y < h; y += 30) {
			c.fillStyle = vg(c, 4, '#5a6062');
			c.fillRect(0, y, w, 4);
			for (let x = 6; x < w - 18; x += 26) box(c, x, y + 10, 16, 20 - ((x * 3) % 6), 1, (x / 26) % 2 ? WF.wood : '#6a6448', false);
		}
		warmEdge(c, 0, 0, w, 0.4);
		c.restore();
		return;
	}
	// a block of the arena's wall: shaded left → right, cast concrete lines, a lit top lip and the hot edge
	const base = WALL[theme] ?? '#5a4a36';
	c.fillStyle = hg(c, w, base);
	c.fillRect(0, 0, w, h);
	c.fillStyle = 'rgba(10,14,14,0.28)';
	for (let y = 14; y < h; y += 18) c.fillRect(0, y, w, 1);
	c.fillStyle = 'rgba(255,215,160,0.08)';
	for (let y = 15; y < h; y += 18) c.fillRect(0, y, w, 0.7);
	// chips and stains (seeded by position so they hold still)
	for (let i = 0, s = Math.abs(Math.round(b.x * 3 + b.y * 7)); i < Math.min(8, (w * h) / 900); i++) {
		s = (s * 1103515245 + 12345) & 0x7fffffff;
		const px = (s % 1000) / 1000 * (w - 6), py = ((s >> 10) % 1000) / 1000 * (h - 6);
		c.fillStyle = 'rgba(10,14,14,0.3)';
		c.fillRect(px + 0.8, py + 0.8, 3, 2);
		c.fillStyle = 'rgba(255,215,160,0.12)';
		c.fillRect(px, py, 2.4, 0.8);
	}
	c.fillStyle = vg(c, 4, toneOf(base, 0.12));
	c.fillRect(0, 0, w, 4);
	warmEdge(c, 0, 0, w, 0.45);
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.strokeRect(0.25, 0.25, w - 0.5, h - 0.5);
	c.restore();
}

/** a weak wall: old brick, cracked top to bottom, "WEAK" sprayed on in worn ochre */
export function cracked(c: Ctx, b: { x: number; y: number; w: number; h: number }) {
	c.save();
	c.translate(b.x, b.y);
	const w = Math.round(b.w), h = Math.round(b.h);
	c.fillStyle = hg(c, w, '#5e5246');
	c.fillRect(0, 0, w, h);
	c.beginPath();
	c.rect(0, 0, w, h);
	c.clip();
	for (let y = 0; y < h; y += 14)
		for (let x = (y / 14) % 2 ? -8 : 0; x < w; x += 17) {
			const v = (x * 7 + y * 3) % 5;
			c.fillStyle = v === 0 ? '#73655a' : v === 1 ? '#5a4e44' : '#685a4e';
			c.fillRect(x + 1, y + 1, 15, 12);
			c.fillStyle = 'rgba(255,215,160,0.12)';
			c.fillRect(x + 1, y + 1, 15, 0.8);
			c.fillStyle = 'rgba(29,58,66,0.25)';
			c.fillRect(x + 14, y + 1, 2, 12);
		}
	// the shading over the bricks (left warm, right teal)
	c.fillStyle = memoGrad(c, `lp-crk|${w}`, () => {
		const g = c.createLinearGradient(0, 0, w, 0);
		g.addColorStop(0, 'rgba(255,207,150,0.12)');
		g.addColorStop(1, 'rgba(29,58,66,0.3)');
		return g;
	});
	c.fillRect(0, 0, w, h);
	// the crack: a dark split with a lit lower lip
	const cx = w / 2;
	const crack = () => {
		c.beginPath();
		c.moveTo(cx - 6, 40);
		c.lineTo(cx + 5, 130);
		c.lineTo(cx - 4, 220);
		c.lineTo(cx + 7, 300);
		c.lineTo(cx - 3, 400);
		c.moveTo(cx + 5, 130);
		c.lineTo(w, 170);
		c.moveTo(cx - 4, 300);
		c.lineTo(0, 340);
	};
	c.lineJoin = 'round';
	crack();
	c.strokeStyle = 'rgba(255,214,160,0.18)';
	c.lineWidth = 2;
	c.translate(0.8, 0.8);
	c.stroke();
	c.translate(-0.8, -0.8);
	crack();
	c.strokeStyle = 'rgba(18,14,12,0.85)';
	c.lineWidth = 1.3;
	c.stroke();
	c.restore();
	c.save();
	c.translate(b.x + cx + 3, FLOOR - 90);
	c.rotate(-Math.PI / 2);
	c.globalAlpha = 0.9;
	stencil(c, 'WEAK', 0, 0, 9, '#c8a040');
	c.restore();
}

// ---------- doors, gates, portals ----------

export const KEY_COL = { red: '#ff3b3b', blue: '#3b8bff', yellow: '#ffd23b' } as const;
/** the key colours as worn paint on a door (still clearly red / blue / yellow) */
const KEY_PAINT = { red: '#a8352c', blue: '#3a6aa8', yellow: '#c49a2e' } as const;

/** what each lock looks like: the lamp's colour, the sign over the doorway */
function lockLook(lock: unknown, open: boolean) {
	const L = lock as { key?: keyof typeof KEY_COL; kill?: string; sw?: string } | undefined;
	if (open) return { col: '#3bff6a', sign: 'OPEN', L };
	if (L?.key) return { col: KEY_COL[L.key], sign: `${L.key.toUpperCase()} KEY`, L };
	// Boot Camp's step gates (tutorial.ts): they open when you've done the move on the card
	if (L?.sw?.startsWith('tg-')) return { col: '#ffb43a', sign: 'TRAINING', L };
	if (L?.sw) return { col: '#3be8ff', sign: 'SWITCH', L };
	return { col: '#ff3b3b', sign: 'CLEAR AREA', L };
}

/** the shimmer in an open doorway / a portal: a deep glow in the door's colour with soft rings drifting out */
export function portalField(c: Ctx, x: number, y: number, w: number, h: number, col: string, t: number, a = 1) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	c.fillStyle = '#07090a';
	c.fillRect(x, y, w, h);
	const cx = x + w / 2, cy = y + h * 0.55;
	c.globalAlpha = a;
	glow(c, cx, cy, w * 0.9, h * 0.62, col, 0.85);
	glow(c, cx, cy, w * 0.32, h * 0.26, '#ffe6c0', 0.35);
	c.strokeStyle = mix(col, '#ffffff', 0.45);
	c.lineWidth = 1;
	for (let i = 0; i < 3; i++) {
		const k = (t * 0.6 + i / 3) % 1;
		c.globalAlpha = (1 - k) * 0.55 * a;
		c.beginPath();
		c.ellipse(cx, cy, w * 0.6 * k + 1, h * 0.55 * k + 1, Math.sin(t + i) * 0.2, 0, TAU);
		c.stroke();
	}
	// the floor of the doorway catches the colour
	c.globalAlpha = 0.5 * a;
	c.fillStyle = col;
	c.fillRect(x, y + h - 1.5, w, 1.5);
	c.restore();
}

/** a heavy steel frame round a doorway (x, top, w, h): lintel, jambs, lit on the left, teal on the right */
function frame(c: Ctx, x: number, top: number, w: number, h: number) {
	box(c, x - 3, top - 6, w + 6, 6, 1, '#3e4447');
	c.fillStyle = vg(c, h, '#33393c', 0.25, 0.3);
	c.fillRect(x - 3, top, 3, h);
	c.fillRect(x + w, top, 3, h);
	c.fillStyle = 'rgba(255,214,160,0.28)';
	c.fillRect(x - 3, top, 0.8, h);
	c.fillStyle = 'rgba(29,58,66,0.5)';
	c.fillRect(x + w + 2.2, top, 0.8, h);
	rivets(c, x + 1, x + w - 1, top - 3, Math.max(6, (w - 2) / 3), 0.7);
}

/**
 * A door in a solid wall (2026-11-29): a thick wall from the ceiling to the floor in the arena's colours, with a
 * doorway at the bottom. The door's look tells the lock: a steel blast door (clear the area), a key-painted security
 * door with a card reader, a roll-up shutter (a switch). Open = the panel slides up into the wall and the doorway
 * shimmers like a portal. `over` = a gate's own colour + sign (purple ROOM / green OPEN).
 */
export function wallDoor(c: Ctx, theme: Theme, b: { x: number; y: number; w: number; h: number; openT: number; lock?: unknown }, t: number, over?: { col: string; sign: string; field: string }) {
	const wx = b.x - 10, ww = b.w + 20;
	const dTop = b.y + b.h - DOOR_H;
	const base = WALL[theme] ?? '#4d402e';
	// the wall: cast blocks shaded from the left, mortar, a few chips
	c.save();
	c.translate(wx, b.y);
	c.fillStyle = hg(c, ww, base);
	c.fillRect(0, 0, ww, b.h);
	for (let y = 16, i = 0; y < dTop - b.y - 4; y += 16, i++) {
		c.fillStyle = 'rgba(10,14,14,0.3)';
		c.fillRect(0, y, ww, 1.2);
		c.fillRect(i % 2 ? ww / 2 : ww / 4, y - 16, 1.2, 16);
		c.fillStyle = 'rgba(255,215,160,0.1)';
		c.fillRect(0, y + 1.2, ww, 0.7);
	}
	c.fillStyle = 'rgba(255,214,160,0.2)';
	c.fillRect(0, 0, 1.2, b.h);
	c.fillStyle = 'rgba(29,58,66,0.45)';
	c.fillRect(ww - 1.5, 0, 1.5, b.h);
	// darker up under the ceiling, away from the light
	c.fillStyle = memoGrad(c, 'lp-ceilshade', () => {
		const g = c.createLinearGradient(0, 0, 0, 140);
		g.addColorStop(0, 'rgba(8,12,12,0.45)');
		g.addColorStop(1, 'rgba(8,12,12,0)');
		return g;
	});
	c.fillRect(0, 0, ww, Math.min(140, b.h));
	c.restore();
	// the doorway: a dark opening
	const look = lockLook(b.lock, b.openT > 0);
	const { L } = look;
	const col = over?.col ?? look.col, sign = over?.sign ?? look.sign;
	c.fillStyle = '#07090a';
	c.fillRect(b.x - 4, dTop, b.w + 8, DOOR_H);
	if (b.openT > 0.05) portalField(c, b.x - 4, dTop, b.w + 8, DOOR_H, over?.field ?? (L?.key ? KEY_COL[L.key] : L?.sw ? '#3be8ff' : '#ff4a8a'), t, Math.min(1, b.openT * 1.5));
	// the panel, sliding up into the wall
	const ph = DOOR_H * (1 - b.openT);
	if (ph > 1) {
		const px = b.x - 3, pw = b.w + 6;
		c.save();
		c.beginPath();
		c.rect(px, dTop, pw, ph);
		c.clip();
		const y0 = dTop - (DOOR_H - ph);
		c.translate(px, y0);
		if (L?.sw) {
			// roll-up shutter: corrugated slats lit from above, a cyan lamp strip at the foot
			c.fillStyle = hg(c, pw, '#5e676c');
			c.fillRect(0, 0, pw, DOOR_H);
			for (let y = 6; y < DOOR_H; y += 7) {
				c.fillStyle = 'rgba(10,14,14,0.38)';
				c.fillRect(0, y, pw, 1.6);
				c.fillStyle = 'rgba(255,215,160,0.16)';
				c.fillRect(0, y + 1.6, pw, 0.8);
			}
			c.fillStyle = '#2a2f31';
			c.fillRect(0, DOOR_H - 7, pw, 5);
			glow(c, pw / 2, DOOR_H - 4.5, pw * 0.7, 4, '#3be8ff', 0.45);
			c.fillStyle = '#7fe6f2';
			c.fillRect(2, DOOR_H - 5.2, pw - 4, 1.4);
		} else if (L?.key) {
			// security door: steel, two bands of worn key paint, a card reader with a glowing slot
			const kp = KEY_PAINT[L.key], kc = KEY_COL[L.key];
			c.fillStyle = hg(c, pw, '#41474b');
			c.fillRect(0, 0, pw, DOOR_H);
			c.fillStyle = hg(c, pw, kp);
			c.fillRect(0, 20, pw, 6);
			c.fillRect(0, DOOR_H - 34, pw, 6);
			c.fillStyle = 'rgba(255,215,160,0.2)';
			c.fillRect(0, 20, pw, 0.8);
			c.fillRect(0, DOOR_H - 34, pw, 0.8);
			box(c, pw / 2 - 4, 50, 8, 20, 1.2, '#232729');
			c.fillStyle = '#0b0d0d';
			c.fillRect(pw / 2 - 1, 54, 2, 9);
			lamp(c, pw / 2, 66, kc, 0.8 + 0.2 * Math.sin(t * 4), 1.3);
			rivets(c, 3, pw - 3, 8, (pw - 6) / 2, 0.8);
		} else {
			// steel blast door: lit plate, horizontal ribs, worn warning foot
			c.fillStyle = hg(c, pw, '#5e666a');
			c.fillRect(0, 0, pw, DOOR_H);
			for (let y = 24; y < DOOR_H - 12; y += 30) {
				c.fillStyle = 'rgba(10,14,14,0.35)';
				c.fillRect(0, y + 2, pw, 2);
				c.fillStyle = 'rgba(255,215,160,0.22)';
				c.fillRect(0, y, pw, 1);
			}
			rivets(c, 3, pw - 3, 8, (pw - 6) / 2, 0.8);
			stripes(c, 0, DOOR_H - 10, pw, 10, 6);
		}
		c.restore();
	}
	frame(c, b.x - 4, dTop, b.w + 8, DOOR_H);
	if (b.openT > 0.05) glow(c, b.x + b.w / 2, b.y + b.h - 1, b.w + 34, 7, over?.field ?? col, 0.45 * Math.min(1, b.openT * 1.5));
	signPlate(c, b.x + b.w / 2, dTop - 23, ww - 4, 13, sign, col, t, 6, ww + 12);
}

const PORTAL_COL: Record<PortalStyle, string> = { stash: '#3bff6a', vault: '#ffcf3b', back: '#b46bff' };
const PORTAL_SIGN: Record<PortalStyle, string> = { stash: 'STASH', vault: 'VAULT', back: 'BACK' };

/** a stone arch on the floor (portals, room exits): rough blocks lit from the left around an opening x0..x0+w */
function arch(c: Ctx, x0: number, y0: number, w: number, h: number) {
	box(c, x0 - 6, y0 - 8, w + 12, h + 8, 2, '#3c3f3c');
	c.fillStyle = 'rgba(10,14,14,0.32)';
	for (let y = y0 + 8; y < y0 + h; y += 14) {
		c.fillRect(x0 - 6, y, 6, 1);
		c.fillRect(x0 + w, y + 7, 6, 1);
	}
	warmEdge(c, x0 - 6, y0 - 8, w + 12, 0.35);
}

/** a portal door (levels.ts `portals`): a stone arch standing on the floor with a swirling field inside */
export function portalDoor(c: Ctx, o: { x: number; y: number; style: PortalStyle }, t: number, near: string | null) {
	const w = 34, h = 96, x0 = o.x - w / 2, y0 = o.y - h;
	const col = PORTAL_COL[o.style];
	arch(c, x0, y0, w, h);
	portalField(c, x0, y0, w, h, col, t + o.x * 0.01);
	c.strokeStyle = alpha(col, 0.28);
	c.lineWidth = 0.8;
	c.strokeRect(x0 - 0.4, y0 - 0.4, w + 0.8, h + 0.8);
	glow(c, o.x, o.y - 1, w * 1.3, 6, col, 0.3);
	signPlate(c, o.x, y0 - 22, w + 10, 12, PORTAL_SIGN[o.style], col, t, 7);
	if (near) hintText(c, `${near}: ENTER`, o.x, y0 - 27, '#f2ead8');
}

/** floating hint words over a piece: Bahnschrift with a soft dark backing */
export function hintText(c: Ctx, text: string, x: number, y: number, col: string, size = 9) {
	c.font = `800 ${size}px ${WF_FONT}`;
	c.textAlign = 'center';
	c.lineWidth = 3;
	c.lineJoin = 'round';
	c.strokeStyle = 'rgba(8,10,10,0.75)';
	c.strokeText(text, x, y);
	c.fillStyle = col;
	c.fillText(text, x, y);
}

/** a room's EXIT: a door at the room's way out; a shut red-lit steel door until the room is clear, then a green portal */
export function roomExit(c: Ctx, x: number, y: number, open: boolean, t: number, near: boolean) {
	const w = 34, h = 96, x0 = x - w / 2, y0 = y - h;
	const col = open ? '#3bff6a' : '#ff3b3b';
	box(c, x0 - 6, y0 - 8, w + 12, h + 8, 1.5, '#2c3133');
	if (open) portalField(c, x0, y0, w, h, col, t);
	else {
		c.save();
		c.translate(x0, y0);
		c.fillStyle = hg(c, w, '#5a3330');
		c.fillRect(0, 0, w, h);
		for (let yy = 12; yy < h; yy += 14) {
			c.fillStyle = 'rgba(10,14,14,0.35)';
			c.fillRect(0, yy + 1, w, 1.6);
			c.fillStyle = 'rgba(255,215,160,0.14)';
			c.fillRect(0, yy, w, 0.8);
		}
		c.restore();
	}
	signPlate(c, x, y0 - 22, w + 12, 12, open ? 'EXIT' : 'CLEAR ROOM', col, t, 6.5);
	if (near && !open) hintText(c, 'CLEAR THE ROOM FIRST', x, y0 - 30, '#f2ead8');
}

/** a room's back wall: darker than the level, its name painted big and faint, warm work lamps along the ceiling */
export function roomBack(c: Ctx, r: { x0: number; x1: number; top: number; name: string }, n: number) {
	const rw = r.x1 - r.x0;
	if (r.top < 40) {
		// a tall room: above the arena's picture (which ends at the ceiling) its own wall of panels, pipes and lamps
		const top = r.top - 200;
		c.save();
		c.translate(r.x0, top);
		c.fillStyle = vg(c, 40 - top, '#2e2f2a', 0.12, 0.3);
		c.fillRect(0, 0, rw, 40 - top);
		c.restore();
		c.fillStyle = 'rgba(10,14,14,0.3)';
		for (let x = r.x0 + 60; x < r.x1; x += 120) c.fillRect(x, top, 2, 40 - top);
		c.fillStyle = 'rgba(255,215,160,0.06)';
		for (let x = r.x0 + 58; x < r.x1; x += 120) c.fillRect(x, top, 1, 40 - top);
		c.fillStyle = 'rgba(10,14,14,0.3)';
		for (let y = 40 - 90; y > top; y -= 90) c.fillRect(r.x0, y, rw, 1.5);
		// a pipe along the ceiling
		c.save();
		c.translate(r.x0, r.top + 14);
		c.fillStyle = vg(c, 6, '#4a5052');
		c.fillRect(0, 0, rw, 6);
		c.restore();
		for (let x = r.x0 + 140; x < r.x1 - 60; x += 260) {
			c.fillStyle = '#121515';
			c.fillRect(x - 0.8, r.top + 20, 1.6, 18);
			box(c, x - 10, r.top + 36, 20, 5, 2, '#3a3e3e');
			c.fillStyle = '#ffe2b0';
			c.fillRect(x - 8, r.top + 40, 16, 1.6);
			// the warm cone of light
			c.save();
			c.translate(x, r.top + 42);
			c.fillStyle = memoGrad(c, 'lp-cone', () => {
				const g = c.createLinearGradient(0, 0, 0, 200);
				g.addColorStop(0, 'rgba(255,200,130,0.26)');
				g.addColorStop(1, 'rgba(255,200,130,0)');
				return g;
			});
			c.beginPath();
			c.moveTo(-9, 0);
			c.lineTo(9, 0);
			c.lineTo(80, 200);
			c.lineTo(-80, 200);
			c.closePath();
			c.fill();
			c.restore();
		}
	}
	c.fillStyle = 'rgba(8,12,12,0.32)';
	c.fillRect(r.x0, 40, rw, FLOOR - 40);
	const midY = Math.max(r.top + 80, 120);
	c.globalAlpha = 0.09;
	stencil(c, `ROOM ${n} · ${r.name.toUpperCase()}`, (r.x0 + r.x1) / 2, midY, 34, '#e8dcc0');
	c.globalAlpha = 1;
}

/** a small door / hatch (not in a wall): a steel slab with a lock lamp strip over it */
export function door(c: Ctx, b: { x: number; y: number; w: number; h: number; openT: number; lock?: unknown }, t: number) {
	const hh = b.h * (1 - b.openT);
	box(c, b.x - 4, b.y, b.w + 8, 8, 1, '#33393c');
	if (hh > 1) {
		c.save();
		c.translate(b.x, b.y);
		c.beginPath();
		c.rect(0, 0, b.w, hh);
		c.clip();
		const w = Math.round(b.w);
		c.fillStyle = b.w > b.h ? vg(c, Math.round(b.h), '#565d61') : hg(c, w, '#5c6468');
		c.fillRect(0, 0, b.w, hh);
		for (let y = 30; y < hh; y += 40) {
			c.fillStyle = 'rgba(10,14,14,0.35)';
			c.fillRect(0, y + 2, b.w, 2);
			c.fillStyle = 'rgba(255,215,160,0.2)';
			c.fillRect(0, y, b.w, 1);
		}
		c.fillStyle = 'rgba(255,214,160,0.25)';
		c.fillRect(0, 0, 0.8, hh);
		stripes(c, 0, hh - 10, b.w, 10, 6);
		c.restore();
	}
	// the lock lamp: key colour, red = clear the area, cyan = a switch, green = open
	const L = b.lock as { key?: keyof typeof KEY_COL; kill?: string; sw?: string } | undefined;
	const col = b.openT > 0 ? '#3bff6a' : L?.key ? KEY_COL[L.key] : L?.sw ? '#3be8ff' : '#ff3b3b';
	const ly = b.w > b.h ? b.y - 12 : b.y + b.h - 120;
	const label = b.openT === 0 && L ? (L.key ? 'KEY' : L.sw ? 'SW' : 'CLEAR') : '';
	if (label) signPlate(c, b.x + b.w / 2, ly, Math.max(b.w + 4, 26), 10, label, col, t, 6);
	else {
		box(c, b.x - 2, ly, b.w + 4, 10, 1.5, '#2c3133');
		glow(c, b.x + b.w / 2, ly + 5, (b.w + 4) * 0.6, 7, col, 0.5 + 0.1 * Math.sin(t * 5));
		c.fillStyle = mix(col, '#ffffff', 0.25);
		c.fillRect(b.x + 1, ly + 4, b.w - 2, 2);
	}
}

/** a barricade (2026-11-29): sandbags at the foot, bolted scrap plates and planks up to the ceiling, razor wire
 * along it; holes and bent plates show as it takes damage, a pale flash when hit */
export function barricade(c: Ctx, b: { x: number; y: number; w: number; h: number; hp?: number; hitT?: number }, max: number, t: number) {
	const dmg = 1 - Math.max(0, b.hp ?? max) / max;
	let seed = Math.round(b.x * 7.31) | 0;
	const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
	const x0 = b.x, x1 = b.x + b.w, top = b.y, foot = b.y + b.h;
	box(c, x0 + 2, top, 5, b.h, 1, '#2a2e30', false);
	box(c, x1 - 7, top, 5, b.h, 1, '#2a2e30', false);
	let y = foot - 62;
	let i = 0;
	while (y > top + 2) {
		const ph = 46 + rnd() * 40;
		const yy = Math.max(top, y - ph);
		const metal = i % 3 !== 1;
		const tilt = (rnd() - 0.5) * 0.08 + (dmg > 0.5 ? (rnd() - 0.5) * 0.12 : 0);
		c.save();
		c.translate((x0 + x1) / 2, (yy + y) / 2);
		c.rotate(tilt);
		const w = b.w + 10, h = y - yy;
		c.translate(-w / 2, -h / 2);
		c.fillStyle = dg(c, Math.round(w), Math.round(h), metal ? '#5e6569' : WF.wood);
		c.fillRect(0, 0, w, h);
		c.fillStyle = metal ? 'rgba(120,60,30,0.3)' : 'rgba(10,14,14,0.25)';
		c.fillRect(0, h - 6, w, 6);
		if (!metal)
			for (let k = 10; k < h; k += 11) {
				c.fillStyle = 'rgba(10,14,14,0.3)';
				c.fillRect(0, k, w, 1);
				c.fillStyle = 'rgba(255,215,160,0.12)';
				c.fillRect(0, k + 1, w, 0.6);
			}
		c.fillStyle = metal ? '#b9bdb8' : '#2a1d10';
		for (const bx of [4, w - 6]) for (const by of [4, h - 9]) c.fillRect(bx, by, 2.2, 2.2);
		if (i === 1) stripes(c, 0, h / 2 - 5, w, 10, 7);
		c.fillStyle = 'rgba(255,215,160,0.2)';
		c.fillRect(0, 0, w, 0.8);
		c.strokeStyle = EDGE;
		c.lineWidth = 0.6;
		c.strokeRect(0.3, 0.3, w - 0.6, h - 0.6);
		c.restore();
		if (yy <= top) break; // the top plate reached the ceiling (without this it looped forever and froze the game)
		y = yy + 4;
		i++;
	}
	const holes = Math.round(dmg * 26);
	for (let k = 0; k < holes; k++) {
		const hx = x0 + 3 + rnd() * (b.w - 6), hy = top + 20 + rnd() * (b.h - 90);
		c.fillStyle = '#0b0c0c';
		c.beginPath();
		c.arc(hx, hy, 1.6 + rnd() * 1.6, 0, TAU);
		c.fill();
		c.fillStyle = 'rgba(255,214,160,0.3)';
		c.fillRect(hx - 2, hy - 2.5, 2, 0.8);
	}
	c.strokeStyle = '#8f9590';
	c.lineWidth = 1;
	for (let wy = top + 30; wy < foot - 80; wy += 120) {
		c.beginPath();
		for (let a = 0; a <= Math.PI * 8; a += 0.35) {
			const px = x0 - 6 + (a / (Math.PI * 8)) * (b.w + 12);
			const py = wy + Math.sin(a) * 7;
			if (a === 0) c.moveTo(px, py);
			else c.lineTo(px, py);
		}
		c.stroke();
		c.fillStyle = '#c8ccc4';
		for (let a = 0; a <= Math.PI * 8; a += Math.PI) c.fillRect(x0 - 6 + (a / (Math.PI * 8)) * (b.w + 12) - 1.2, wy - 1.2, 2.4, 2.4);
	}
	sandbags(c, x0 - 12, x1 + 12, foot, 4);
	if (b.hitT) {
		c.fillStyle = `rgba(255,236,200,${Math.min(0.4, b.hitT * 4)})`;
		c.fillRect(x0 - 6, top, b.w + 12, b.h);
	}
	if (dmg > 0) {
		box(c, x0 - 8, foot - 84, b.w + 16, 5, 1.5, '#1a1d1d', false);
		c.fillStyle = dmg > 0.66 ? WF.fire1 : WF.fire2;
		c.fillRect(x0 - 7, foot - 83, (b.w + 14) * (1 - dmg), 3);
	}
	void t;
}

/** a stack of sandbags from x0 to x1 standing on `foot` (rows high), each a rounded sack lit from the upper left */
export function sandbags(c: Ctx, x0: number, x1: number, foot: number, rows: number) {
	const bw = 22, bh = 13;
	for (let r = 0; r < rows; r++) {
		const yy = foot - (r + 1) * (bh + 1.5);
		const off = r % 2 ? bw / 2 : 0;
		for (let bx = x0 - off; bx < x1; bx += bw) {
			c.save();
			c.translate(bx, yy);
			c.beginPath();
			c.roundRect(0, 0, bw - 1.5, bh, 5);
			c.fillStyle = dg(c, bw - 1.5, bh, r % 2 ? '#857652' : WF.sand);
			c.fill();
			c.strokeStyle = EDGE;
			c.lineWidth = 0.5;
			c.stroke();
			c.fillStyle = 'rgba(10,14,14,0.22)';
			c.fillRect(3, bh - 3, bw - 7, 1.6);
			c.fillStyle = 'rgba(255,220,170,0.2)';
			c.fillRect(4, 2, bw - 10, 1.4);
			c.restore();
		}
	}
}

// ---------- props ----------

/** a wooden supply crate: planks lit from the upper left, a cross brace, a faded stencil */
export function crate(c: Ctx, k: { x: number; y: number; w: number; h: number }) {
	const w = Math.round(k.w), h = Math.round(k.h);
	c.save();
	c.translate(k.x, k.y);
	c.fillStyle = 'rgba(10,12,10,0.35)';
	c.fillRect(3, h - 1, w, 2);
	c.fillStyle = dg(c, w, h, WF.wood);
	c.fillRect(0, 0, w, h);
	c.fillStyle = 'rgba(10,14,14,0.22)';
	for (let y = h / 3; y < h - 2; y += h / 3) c.fillRect(3, y, w - 6, 0.8);
	// the frame and the brace in darker wood
	c.strokeStyle = WF.woodDark;
	c.lineWidth = 3.4;
	c.strokeRect(1.7, 1.7, w - 3.4, h - 3.4);
	c.lineWidth = 2.6;
	c.beginPath();
	c.moveTo(4, 4);
	c.lineTo(w - 4, h - 4);
	c.stroke();
	c.strokeStyle = 'rgba(255,214,160,0.3)';
	c.lineWidth = 0.7;
	c.beginPath();
	c.moveTo(0.8, h - 1);
	c.lineTo(0.8, 0.8);
	c.lineTo(w - 1, 0.8);
	c.moveTo(4, 2.8);
	c.lineTo(w - 4, h - 5.2);
	c.stroke();
	c.fillStyle = 'rgba(29,58,66,0.35)';
	c.fillRect(w - 2, 0, 2, h);
	if (w >= 30) {
		c.globalAlpha = 0.35;
		stencil(c, 'AMMO', w * 0.32, h * 0.42, 6, '#e8dcb8', 700);
		c.globalAlpha = 1;
	}
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.strokeRect(0.25, 0.25, w - 0.5, h - 0.5);
	c.restore();
}

/** a red explosive barrel: dull war-film red steel lit from the left, ribs, a hazard diamond; flashes while its fuse burns */
export function barrel(c: Ctx, x: number, y: number, t: number, fuse: number) {
	c.save();
	c.translate(x - 12, y - 36);
	c.fillStyle = 'rgba(10,12,10,0.35)';
	c.beginPath();
	c.ellipse(15, 36, 14, 2.2, 0, 0, TAU);
	c.fill();
	c.beginPath();
	c.roundRect(0, 0, 24, 36, 2.5);
	c.fillStyle = hg(c, 24, '#8a2619');
	c.fill();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.stroke();
	// lid ellipse + ribs
	c.fillStyle = vg(c, 3, '#7a1e16', 0.35, 0.3);
	c.fillRect(0, 0, 24, 3);
	for (const ry of [10, 24]) {
		c.fillStyle = hg(c, 24, '#5e1610');
		c.fillRect(-0.6, ry, 25.2, 2.6);
		c.fillStyle = 'rgba(255,214,160,0.3)';
		c.fillRect(-0.6, ry, 25.2, 0.7);
	}
	// grime rising from the floor, a soft highlight down the lit side, scratches
	c.fillStyle = memoGrad(c, 'lp-grime', () => {
		const g = c.createLinearGradient(0, 14, 0, 36);
		g.addColorStop(0, 'rgba(40,30,20,0)');
		g.addColorStop(1, 'rgba(40,30,20,0.55)');
		return g;
	});
	c.fillRect(0, 14, 24, 22);
	c.fillStyle = 'rgba(255,220,180,0.14)';
	c.fillRect(3.5, 3, 1.6, 30);
	c.fillStyle = 'rgba(40,20,14,0.5)';
	c.fillRect(17, 5, 3, 1);
	c.fillRect(8, 30, 4, 0.8);
	// hazard triangle in worn ochre
	c.fillStyle = '#d4a63c';
	c.beginPath();
	c.moveTo(12, 13.5);
	c.lineTo(17.5, 22);
	c.lineTo(6.5, 22);
	c.closePath();
	c.fill();
	c.fillStyle = '#1a1210';
	c.fillRect(11.3, 15.5, 1.4, 3.6);
	c.fillRect(11.3, 19.8, 1.4, 1.2);
	if (fuse > 0) {
		// a burning fuse: a little flame on the lid and a pulsing hot flash
		flame(c, 17, 0.5, 5, 7, t * 1.6, 3);
		if (Math.sin(t * 60) > 0) {
			c.fillStyle = 'rgba(255,200,120,0.45)';
			c.beginPath();
			c.roundRect(0, 0, 24, 36, 2.5);
			c.fill();
		}
	}
	c.restore();
	if (fuse > 0) glow(c, x + 5, y - 38, 18, 18, WF.fire2, 0.5);
}

/** a laser fence: armoured emitters with a red lamp top and bottom, the beam a hot white core in a red haze */
export function laser(c: Ctx, l: { x: number; top: number; bottom: number; on: boolean; warn?: number; cycle?: unknown; cut?: boolean }, t: number) {
	box(c, l.x - 7, l.top, 14, 10, 2, '#3a3f42');
	box(c, l.x - 7, l.bottom - 8, 14, 8, 2, '#3a3f42');
	c.fillStyle = '#121515';
	c.fillRect(l.x - 2.5, l.top + 8, 5, 2);
	c.fillRect(l.x - 2.5, l.bottom - 8, 5, 2);
	if (!l.on) {
		// a blinking one: a dim dotted line, flickering just before it comes back
		const warn = l.warn ?? 0;
		const blinking = !!l.cycle && !l.cut;
		lamp(c, l.x, l.top + 4.5, '#ff3a2a', blinking ? (warn > 0 && Math.sin(t * 50) > 0 ? 1 : 0.15) : 0, 1.5);
		if (blinking) {
			c.fillStyle = 'rgba(255,60,50,' + (0.12 + warn * 0.4) + ')';
			for (let y = l.top + 16; y < l.bottom - 10; y += 14) c.fillRect(l.x - 0.8, y, 1.6, 6);
		}
		return;
	}
	lamp(c, l.x, l.top + 4.5, '#ff3a2a', 1, 1.5);
	const len = l.bottom - l.top - 18;
	const w = 3 + Math.sin(t * 30) * 0.8;
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.translate(l.x, l.top + 10);
	c.fillStyle = memoGrad(c, 'lp-laser', () => {
		const g = c.createLinearGradient(-11, 0, 11, 0);
		g.addColorStop(0, 'rgba(255,40,30,0)');
		g.addColorStop(0.5, 'rgba(255,50,30,0.5)');
		g.addColorStop(1, 'rgba(255,40,30,0)');
		return g;
	});
	c.fillRect(-11, 0, 22, len);
	c.fillStyle = 'rgba(255,120,90,0.6)';
	c.fillRect(-w * 0.9, 0, w * 1.8, len);
	c.fillStyle = 'rgba(255,236,220,0.95)';
	c.fillRect(-w / 3, 0, (w * 2) / 3, len);
	c.restore();
	// hot spots where it leaves and meets the emitters
	glow(c, l.x, l.top + 11, 9, 5, '#ff5a3a', 0.8);
	glow(c, l.x, l.bottom - 9, 9, 5, '#ff5a3a', 0.8);
}

/** a wall switch: a steel box, a lamp (cyan = waiting, green = done) and a lever */
export function switchBox(c: Ctx, sw: { x: number; y: number; on: boolean }, t: number) {
	box(c, sw.x - 10, sw.y - 14, 20, 28, 2.5, '#3c4245');
	c.fillStyle = 'rgba(8,10,10,0.6)';
	c.beginPath();
	c.roundRect(sw.x - 7, sw.y - 2, 14, 12, 1.5);
	c.fill();
	rivets(c, sw.x - 7, sw.x + 7, sw.y + 12, 14, 0.7);
	const col = sw.on ? '#3bff6a' : '#3be8ff';
	lamp(c, sw.x, sw.y - 7.5, col, sw.on ? 0.8 : 0.7 + Math.sin(t * 6) * 0.3, 2.2);
	// the lever: a dark rod with a lit edge and a red-worn knob
	const ex = sw.x + (sw.on ? 7 : -7), ey = sw.y - 2;
	c.lineCap = 'round';
	c.strokeStyle = '#2a2e30';
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(sw.x, sw.y + 6);
	c.lineTo(ex, ey);
	c.stroke();
	c.strokeStyle = 'rgba(255,214,160,0.55)';
	c.lineWidth = 0.9;
	c.beginPath();
	c.moveTo(sw.x - 0.8, sw.y + 5.5);
	c.lineTo(ex - 0.8, ey - 0.4);
	c.stroke();
	c.lineCap = 'butt';
	c.fillStyle = '#8a2a1e';
	c.beginPath();
	c.arc(ex, ey, 2.2, 0, TAU);
	c.fill();
	c.fillStyle = 'rgba(255,220,180,0.6)';
	c.fillRect(ex - 1.2, ey - 1.4, 1, 1);
	if (!sw.on) hintText(c, 'E / SHOOT', sw.x, sw.y - 20, `rgba(120,236,250,${0.65 + Math.sin(t * 4) * 0.3})`, 8);
}

/** a key card floating over the floor: the key colour, kept bright (it's what you look for), with a chip and a stripe */
export function keyCard(c: Ctx, k: { colour: keyof typeof KEY_COL; x: number; y: number }, t: number) {
	const y = k.y - 10 + Math.sin(t * 3 + k.x) * 3;
	const col = KEY_COL[k.colour];
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, k.x, y, 30, 24, col, 0.75 + 0.2 * Math.sin(t * 4));
	c.restore();
	c.save();
	c.translate(k.x, y);
	c.rotate(Math.sin(t * 2) * 0.2);
	c.beginPath();
	c.roundRect(-10, -7, 20, 14, 2);
	c.fillStyle = dg(c, 20, 14, col);
	c.save();
	c.translate(-10, -7);
	c.fill();
	c.restore();
	c.strokeStyle = EDGE;
	c.lineWidth = 0.5;
	c.stroke();
	c.fillStyle = 'rgba(10,12,12,0.55)';
	c.fillRect(-10, -3.5, 20, 2.6);
	c.fillStyle = WF.gold;
	c.beginPath();
	c.roundRect(3, 0.5, 5, 4, 0.8);
	c.fill();
	c.fillStyle = 'rgba(255,255,255,0.55)';
	c.fillRect(-8.5, -6, 9, 0.9);
	c.fillRect(-8, 2, 6, 0.8);
	c.restore();
}

/** a checkpoint flag: a steel pole with a lamp on top, an olive cloth (green-lit once it's yours) that waves */
export function flag(c: Ctx, x: number, got: boolean, t: number, fy = FLOOR) {
	c.save();
	c.translate(0, fy - FLOOR);
	const top = FLOOR - 80;
	c.fillStyle = 'rgba(10,12,10,0.4)';
	c.beginPath();
	c.ellipse(x + 3, FLOOR, 7, 1.6, 0, 0, TAU);
	c.fill();
	box(c, x - 4, FLOOR - 5, 8, 5, 1, '#3a3f42', false);
	c.fillStyle = hg(c, 3, '#7c8486');
	c.save();
	c.translate(x - 1.5, top);
	c.fillRect(0, 0, 3, 80);
	c.restore();
	// the cloth: lit on its upper left, shaded in the folds
	const wave = Math.sin(t * 4) * 3;
	const col = got ? '#4cae5a' : WF.cloth;
	c.beginPath();
	c.moveTo(x + 1.5, top);
	c.quadraticCurveTo(x + 14, top + 4 + wave, x + 28, top + 8);
	c.quadraticCurveTo(x + 14, top + 13 + wave * 0.6, x + 1.5, top + 18);
	c.closePath();
	c.save();
	c.translate(x, top);
	c.fillStyle = dg(c, 28, 18, col);
	c.fill();
	c.restore();
	c.strokeStyle = 'rgba(10,14,14,0.3)';
	c.lineWidth = 0.6;
	c.beginPath();
	c.moveTo(x + 10, top + 3 + wave * 0.4);
	c.quadraticCurveTo(x + 13, top + 9, x + 10, top + 15 + wave * 0.3);
	c.stroke();
	c.restore();
	lamp(c, x, top + (fy - FLOOR) - 2, got ? '#3bff6a' : '#d8c08a', got ? 0.9 : 0.3, 1.6);
}

/** the level's EXIT: a steel door frame with green light spilling out, a lit EXIT sign and a pulsing arrow */
export function exitDoor(c: Ctx, x: number, t: number, ey = FLOOR) {
	c.save();
	c.translate(0, ey - FLOOR);
	const top = FLOOR - 120;
	// the green light pooling on the floor in front of it
	glow(c, x + 24, FLOOR - 4, 70, 12, '#3bff6a', 0.35);
	box(c, x - 6, top, 60, 120, 2, '#30373a');
	// the doorway: dark, lit green from inside, brighter at the floor
	c.save();
	c.translate(x, top + 8);
	c.fillStyle = memoGrad(c, 'lp-exitdoor', () => {
		const g = c.createLinearGradient(0, 0, 0, 112);
		g.addColorStop(0, '#0a140e');
		g.addColorStop(0.6, '#173a22');
		g.addColorStop(1, '#2f8a4a');
		return g;
	});
	c.fillRect(0, 0, 48, 112);
	c.restore();
	glow(c, x + 24, FLOOR - 30, 30, 50, '#3bff6a', 0.4);
	// a door leaf swung open on the right, lit edge
	c.save();
	c.translate(x + 40, top + 8);
	c.fillStyle = hg(c, 8, '#4a5254');
	c.fillRect(0, 0, 8, 112);
	c.fillStyle = 'rgba(160,255,180,0.35)';
	c.fillRect(0, 0, 0.8, 112);
	c.restore();
	c.fillStyle = 'rgba(255,214,160,0.3)';
	c.fillRect(x - 6, top, 0.8, 120);
	warmEdge(c, x - 6, top, 60, 0.35);
	// the sign over it
	const pulse = 0.85 + 0.15 * Math.sin(t * 4);
	box(c, x - 2, top - 22, 52, 17, 2, '#2c3133');
	c.fillStyle = 'rgba(6,10,8,0.7)';
	c.fillRect(x, top - 20, 48, 13);
	glow(c, x + 24, top - 13.5, 30, 11, '#3bff6a', 0.6 * pulse);
	stencil(c, 'EXIT', x + 24, top - 8, 13, '#b8ffc8');
	lamp(c, x + 3, top - 13.5, '#3bff6a', pulse, 1.3);
	lamp(c, x + 45, top - 13.5, '#3bff6a', pulse, 1.3);
	// the arrow: a chevron pulsing towards the door
	const ax = x - 40 + Math.sin(t * 5) * 4;
	const a = 0.55 + Math.sin(t * 5) * 0.35;
	glow(c, ax + 9, FLOOR - 60, 18, 14, '#3bff6a', a * 0.5);
	c.fillStyle = `rgba(150,255,170,${a})`;
	c.beginPath();
	c.moveTo(ax + 18, FLOOR - 60);
	c.lineTo(ax + 2, FLOOR - 72);
	c.lineTo(ax + 6, FLOOR - 60);
	c.lineTo(ax + 2, FLOOR - 48);
	c.closePath();
	c.fill();
	c.restore();
}

/** a secret entrance (levels.ts `secret`): an open vent in the wall over a high ledge, a faint gold glow inside */
export function secretVent(c: Ctx, x: number, y: number, t: number) {
	glow(c, x, y - 22, 48, 36, WF.gold, 0.32 + Math.sin(t * 2.4) * 0.12);
	box(c, x - 23, y - 43, 46, 46, 2, '#4a4f50');
	c.fillStyle = '#060707';
	c.fillRect(x - 20, y - 40, 40, 40);
	c.fillStyle = 'rgba(29,58,66,0.4)';
	c.fillRect(x + 14, y - 40, 6, 40);
	rivets(c, x - 20, x + 20, y - 41.5, 40, 0.9);
	// the grille, kicked loose and hanging off one screw
	c.save();
	c.translate(x - 20, y - 40);
	c.rotate(0.5);
	box(c, 0, 0, 38, 6, 1, '#555b5c', false);
	c.fillStyle = '#1e2122';
	for (let i = 4; i < 36; i += 6) c.fillRect(i, 1.5, 3, 3);
	c.restore();
	const k = 0.55 + Math.sin(t * 5) * 0.35;
	glow(c, x, y - 20, 8, 8, WF.gold, k);
	c.fillStyle = `rgba(255,226,138,${k})`;
	c.fillRect(x - 1.5, y - 21.5, 3, 3);
}

// ---------- chapter 2 / 3 pieces ----------

/** a jump pad: a steel plate on springs with a cyan light strip and chevrons pulsing up */
export function pad(c: Ctx, x: number, y: number, t: number) {
	box(c, x, y - 8, PAD_W, 8, 1.5, '#353a3d');
	stripes(c, x + 2, y - 3, PAD_W - 4, 2.5, 4);
	c.strokeStyle = '#8c9294';
	c.lineWidth = 1.6;
	c.beginPath();
	for (let i = 0; i < 4; i++) {
		c.moveTo(x + 8 + i * 9, y - 8);
		c.lineTo(x + 12 + i * 9, y - 12);
	}
	c.stroke();
	box(c, x - 2, y - 15, PAD_W + 4, 4, 1.5, '#4c5356', false);
	const k = 0.75 + Math.sin(t * 6) * 0.25;
	glow(c, x + PAD_W / 2, y - 13, PAD_W * 0.75, 7, '#3be8ff', 0.55 * k);
	c.fillStyle = '#9ff0fa';
	c.fillRect(x, y - 14, PAD_W, 1.2);
	for (let i = 0; i < 3; i++) {
		const kk = (t * 1.6 + i / 3) % 1;
		c.strokeStyle = `rgba(140,236,250,${0.65 * (1 - kk)})`;
		c.lineWidth = 1.8;
		const cy = y - 22 - kk * 40;
		c.beginPath();
		c.moveTo(x + PAD_W / 2 - 9, cy + 6);
		c.lineTo(x + PAD_W / 2, cy);
		c.lineTo(x + PAD_W / 2 + 9, cy + 6);
		c.stroke();
	}
}

/** a row of steel spikes: each lit on its left face, teal on the right, a rusty-red tip */
export function spikes(c: Ctx, x: number, w: number, y: number) {
	const n = Math.max(1, Math.round(w / 12));
	const sw = w / n;
	const g = memoGrad(c, `lp-spk|${sw.toFixed(2)}`, () => {
		const gr = c.createLinearGradient(0, 0, sw, 0);
		gr.addColorStop(0, '#d8d4c8');
		gr.addColorStop(0.5, '#8a9092');
		gr.addColorStop(0.52, '#4a5256');
		gr.addColorStop(1, '#2c3a3e');
		return gr;
	});
	for (let i = 0; i < n; i++) {
		const x0 = x + i * sw;
		c.save();
		c.translate(x0, y);
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(sw / 2, -SPIKE_H);
		c.lineTo(sw, 0);
		c.fill();
		c.fillStyle = '#8a2218';
		c.beginPath();
		c.moveTo(sw / 2 - 1.8, -SPIKE_H + 4);
		c.lineTo(sw / 2, -SPIKE_H);
		c.lineTo(sw / 2 + 1.8, -SPIKE_H + 4);
		c.fill();
		c.restore();
	}
	c.fillStyle = '#2a2f31';
	c.fillRect(x, y - 2.5, w, 2.5);
	c.fillStyle = 'rgba(255,214,160,0.2)';
	c.fillRect(x, y - 2.5, w, 0.6);
}

/** the rising flood: toxic sludge (green) or burning oil (factory), its surface rolling, bubbles in it */
export function sludge(c: Ctx, y: number, x0: number, x1: number, t: number, oil = false) {
	c.save();
	c.translate(0, y);
	c.fillStyle = memoGrad(c, 'lp-sludge|' + oil, () => {
		const g = c.createLinearGradient(0, -30, 0, 260);
		g.addColorStop(0, oil ? 'rgba(255,140,40,0)' : 'rgba(120,200,70,0)');
		g.addColorStop(0.12, oil ? 'rgba(255,140,40,0.35)' : 'rgba(120,200,70,0.3)');
		g.addColorStop(0.2, oil ? '#c87018' : '#5aa232');
		g.addColorStop(0.45, oil ? '#5a2a08' : '#24501a');
		g.addColorStop(1, oil ? '#1e0c02' : '#0a1e08');
		return g;
	});
	c.beginPath();
	c.moveTo(x0, 400);
	for (let x = x0; x <= x1 + 20; x += 20) c.lineTo(x, Math.sin(x * 0.03 + t * 3) * 5 + Math.sin(x * 0.011 - t * 2) * 4);
	c.lineTo(x1 + 20, 400);
	c.closePath();
	c.fill();
	// a lit crest along the surface
	c.strokeStyle = oil ? 'rgba(255,200,110,0.6)' : 'rgba(200,240,150,0.5)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = x0; x <= x1 + 20; x += 20) {
		const yy = Math.sin(x * 0.03 + t * 3) * 5 + Math.sin(x * 0.011 - t * 2) * 4;
		if (x === x0) c.moveTo(x, yy);
		else c.lineTo(x, yy);
	}
	c.stroke();
	c.fillStyle = oil ? 'rgba(255,220,150,0.6)' : 'rgba(200,240,150,0.55)';
	for (let i = 0; i < 14; i++) {
		const bx = x0 + ((i * 97.3 + t * 20 * (1 + (i % 3))) % (x1 - x0 + 40));
		const by = 14 + ((i * 37 + t * 30) % 60);
		c.beginPath();
		c.arc(bx, by, 1.2 + (i % 3) * 0.8, 0, TAU);
		c.fill();
	}
	c.restore();
}

/** a conveyor belt: dark rubber with ochre chevrons running the way it carries you, steel rollers at the ends */
export function belt(c: Ctx, x: number, y: number, w: number, speed: number, t: number) {
	const raised = y < FLOOR - 1;
	box(c, x, y, w, raised ? 16 : 10, 1.5, '#30353a');
	c.fillStyle = '#141617';
	c.fillRect(x + 2, y, w - 4, 6);
	c.save();
	c.beginPath();
	c.rect(x + 2, y, w - 4, 6);
	c.clip();
	const dir = Math.sign(speed) || 1;
	const off = (((t * speed) % 24) + 24) % 24;
	c.fillStyle = 'rgba(200,160,60,0.75)';
	for (let cx = x - 24 + off; cx < x + w + 24; cx += 24) {
		c.beginPath();
		c.moveTo(cx, y + 1);
		c.lineTo(cx + 6 * dir, y + 3);
		c.lineTo(cx, y + 5);
		c.lineTo(cx + 3 * dir, y + 3);
		c.fill();
	}
	c.fillStyle = 'rgba(255,214,160,0.16)';
	c.fillRect(x + 2, y, w - 4, 0.7);
	c.restore();
	for (const rx of [x + 6, x + w - 6]) {
		c.save();
		c.translate(rx - 6, y);
		c.beginPath();
		c.arc(6, 6, 6, 0, TAU);
		c.fillStyle = dg(c, 12, 12, '#7a8284');
		c.fill();
		c.restore();
		c.fillStyle = '#1e2224';
		c.beginPath();
		c.arc(rx, y + 6, 1.8, 0, TAU);
		c.fill();
		// the axle spinning
		const a = (t * speed) / 6;
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(rx + Math.cos(a) * 5, y + 6 + Math.sin(a) * 5);
		c.lineTo(rx - Math.cos(a) * 5, y + 6 - Math.sin(a) * 5);
		c.stroke();
	}
	if (raised) {
		box(c, x + 14, y + 16, 8, 16, 1, '#2e3335', false);
		box(c, x + w - 22, y + 16, 8, 16, 1, '#2e3335', false);
	}
	warmEdge(c, x + 2, y, w - 4, 0.25);
}

/** a rotten plank: shakes once you stand on it, gone (a dotted outline) while it's down */
export function plank(c: Ctx, k: Crumble, t: number) {
	if (k.down > 0) {
		c.strokeStyle = k.down < 0.6 && Math.sin(t * 30) > 0 ? 'rgba(255,220,160,0.5)' : 'rgba(255,220,160,0.12)';
		c.setLineDash([4, 5]);
		c.lineWidth = 1;
		c.strokeRect(k.x, k.y, k.w, 9);
		c.setLineDash([]);
		return;
	}
	const sh = k.t > 0 ? Math.sin(t * 70) * 1.6 * (k.t / CRUMBLE_T + 0.3) : 0;
	const w = Math.round(k.w);
	c.save();
	c.translate(k.x + sh, k.y + (k.t > 0 ? k.t * 3 : 0));
	c.fillStyle = vg(c, 9, '#6e5236');
	c.fillRect(0, 0, w, 9);
	c.fillStyle = vg(c, 4, '#3e2c1c', 0.1, 0.3);
	c.fillRect(0, 9, w, 4);
	c.strokeStyle = 'rgba(16,10,4,0.7)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = 14; x < w - 6; x += 28) {
		c.moveTo(x, 0);
		c.lineTo(x + 5, 5);
		c.lineTo(x + 1, 9);
	}
	c.stroke();
	c.fillStyle = 'rgba(255,214,160,0.2)';
	c.fillRect(0, 0, w, 0.8);
	c.fillStyle = 'rgba(80,90,60,0.25)';
	for (let x = 6; x < w - 8; x += 37) c.fillRect(x, 2, 7, 4);
	c.restore();
}

/** a hydraulic press: a chrome-ish piston down from above to a heavy steel head; a red lamp blinks before it drops */
export function press(c: Ctx, k: Crusher, t: number) {
	const mid = k.x + k.w / 2;
	const headTop = k.y - CRUSHER_HEAD;
	const from = k.top - CRUSHER_HEAD - 600;
	c.save();
	c.translate(mid - 9, 0);
	c.fillStyle = memoGrad(c, 'lp-piston', () => {
		const g = c.createLinearGradient(0, 0, 18, 0);
		g.addColorStop(0, '#5a6064');
		g.addColorStop(0.22, '#e8e6de');
		g.addColorStop(0.45, '#9aa2a6');
		g.addColorStop(0.75, '#3a4044');
		g.addColorStop(1, '#6a5a50');
		return g;
	});
	c.fillRect(0, from, 18, headTop - from);
	c.restore();
	box(c, mid - 16, headTop - 10, 32, 10, 1.5, '#33383b');
	c.save();
	c.translate(k.x, headTop);
	const w = Math.round(k.w);
	c.fillStyle = dg(c, w, CRUSHER_HEAD, '#555c60');
	c.fillRect(0, 0, w, CRUSHER_HEAD);
	c.fillStyle = 'rgba(255,214,160,0.25)';
	c.fillRect(0, 0, w, 1);
	c.fillRect(0, 0, 1, CRUSHER_HEAD);
	c.fillStyle = 'rgba(29,58,66,0.4)';
	c.fillRect(w - 1.5, 0, 1.5, CRUSHER_HEAD);
	rivets(c, 5, w - 5, 6, Math.max(8, (w - 10) / 4), 1);
	c.restore();
	stripes(c, k.x, k.y - 14, k.w, 10, 8);
	c.fillStyle = '#16181a';
	c.fillRect(k.x, k.y - 4, k.w, 4);
	const lit = k.phase === 'warn' ? Math.sin(t * 40) > 0 : k.phase === 'slam' || k.phase === 'down';
	lamp(c, mid, headTop + 12, '#ff3a2a', lit ? 1 : 0, 3);
	if (k.phase === 'warn') {
		// a red strip on the floor where it lands
		c.fillStyle = 'rgba(255,50,30,' + (0.15 + 0.15 * Math.sin(t * 40)) + ')';
		c.fillRect(k.x, k.bottom - 3, k.w, 3);
		glow(c, mid, k.bottom - 2, k.w * 0.6, 6, '#ff3a2a', 0.3 + 0.2 * Math.sin(t * 40));
	}
}

// ---------- pickups ----------

/** a bundle of loot cash: a banded stack of worn green notes, a soft gold glow, blinking before it fades */
export function cashBundle(c: Ctx, x: number, y: number, t: number, spin: number, onGround: boolean, life: number) {
	if (life < 3 && Math.floor(life * 6) % 2) return;
	const yy = y - 3 + (onGround ? Math.sin(t * 4 + x) * 1.2 : 0);
	glow(c, x, yy, 16, 11, '#ffd25a', 0.35 + Math.sin(t * 6 + x) * 0.12);
	c.save();
	c.translate(x, yy);
	c.rotate(onGround ? -0.08 : t * spin);
	c.fillStyle = '#24402a';
	c.fillRect(-10, -3, 20, 8);
	c.save();
	c.translate(-10, -5);
	c.fillStyle = dg(c, 20, 7, '#5e8a54');
	c.fillRect(0, 0, 20, 7);
	c.restore();
	c.fillStyle = 'rgba(10,14,14,0.35)';
	c.fillRect(-10, 1.2, 20, 0.7);
	c.fillStyle = 'rgba(220,240,200,0.35)';
	c.beginPath();
	c.ellipse(4.5, -1.5, 2.6, 2, 0, 0, TAU);
	c.fill();
	c.fillStyle = '#e8dcb0';
	c.fillRect(-3.2, -5.5, 4.4, 8.5);
	c.fillStyle = 'rgba(255,255,255,0.4)';
	c.fillRect(-3.2, -5.5, 4.4, 0.8);
	c.fillStyle = '#2e4a2a';
	c.font = `800 5.5px ${WF_FONT}`;
	c.textAlign = 'center';
	c.fillText('$', -1, 0.8);
	c.restore();
}

/** a burger (the heal pickup): bun lit from the upper left, lettuce, cheese, patty */
export function burger(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.translate(x, y - 4 + Math.sin(t * 4) * 2);
	c.fillStyle = 'rgba(10,12,10,0.25)';
	c.beginPath();
	c.ellipse(1.5, 9, 10, 1.6, 0, 0, TAU);
	c.fill();
	c.save();
	c.translate(-11, -12);
	c.fillStyle = dg(c, 22, 9, '#c88634');
	c.beginPath();
	c.ellipse(11, 7, 11, 7, 0, Math.PI, 0);
	c.fill();
	c.restore();
	c.fillStyle = 'rgba(255,240,200,0.7)';
	for (const [sx, sy] of [[-5, -8], [0, -10], [4, -7], [-1, -6.5]]) c.fillRect(sx, sy, 1.4, 0.8);
	c.fillStyle = '#5e9a3a';
	c.fillRect(-11, -5, 22, 2.5);
	c.fillStyle = '#e8b83a';
	c.fillRect(-10, -2.5, 20, 2);
	c.fillStyle = '#5a321c';
	c.fillRect(-11, -0.5, 22, 4);
	c.fillStyle = 'rgba(255,200,150,0.2)';
	c.fillRect(-11, -0.5, 22, 0.7);
	c.save();
	c.translate(-10, 3.5);
	c.fillStyle = vg(c, 4, '#b8742c');
	c.fillRect(0, 0, 20, 4);
	c.restore();
	c.restore();
}

/** a four-point glint that flashes now and then (secret guns on the floor, the Mosin's golden round) */
export function twinkle(c: Ctx, x: number, y: number, t: number, col = '#fff6c8') {
	const k = Math.max(0, Math.sin(t * 2.4)) ** 6;
	if (k < 0.04) return;
	const r = 2 + k * 5;
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, x, y, r * 2.2, r * 2.2, col, k * 0.6);
	c.globalAlpha = k;
	c.fillStyle = col;
	c.beginPath();
	c.moveTo(x, y - r);
	c.lineTo(x + r * 0.2, y - r * 0.2);
	c.lineTo(x + r, y);
	c.lineTo(x + r * 0.2, y + r * 0.2);
	c.lineTo(x, y + r);
	c.lineTo(x - r * 0.2, y + r * 0.2);
	c.lineTo(x - r, y);
	c.lineTo(x - r * 0.2, y - r * 0.2);
	c.closePath();
	c.fill();
	c.restore();
}

/** flames licking up a burning enemy (.50 GS) and the orange light around them (warfilm's three-layer fire) */
export function onFire(c: Ctx, f: Fighter, t: number) {
	const s = f.scale;
	glow(c, f.x, f.y - 46 * s, 60 * s, 66 * s, '#ff7a24', 0.45);
	c.save();
	c.globalAlpha = 0.9;
	for (let i = 0; i < 4; i++) {
		const x = f.x + (i - 1.5) * 7 * s + Math.sin(t * 9 + i * 2.1) * 2 * s;
		const base = f.y - (16 + ((i * 23) % 52)) * s;
		flame(c, x, base, 10 * s, (15 + Math.sin(t * 13 + i * 1.7) * 5) * s, t, i * 3 + f.uid);
	}
	c.restore();
}

// the effects live in fxArt.ts; re-exported so render.ts needs a single import line for this round
export { arrowSpot, drawAirDust, drawEnemyArrow, drawPart, drawRocket, drawSplat, drawTracer, popupFont } from './fxArt.ts';

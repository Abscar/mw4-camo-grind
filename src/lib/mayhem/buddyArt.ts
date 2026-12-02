/**
 * Abscars Madness: the two couch buddies (2026-11-29), our own characters, shared by the smoke-off (smokeArt.ts)
 * and "Who Mekkar Fastest?" (madMinisArt.ts):
 * - Big Haze: tall, brown skin, a green beanie with a fold and a pom, round shades, a short beard, a wide grin.
 * - Lil Ember: round, light skin, a yellow bucket hat, sleepy eyes, rosy cheeks, freckles.
 * Shaded the war-film way since 2026-11-30 (STILGUIDE §4): no black outlines, only a soft dark edge; every surface
 * warm on the left, teal on the right; colours a notch more muted, but still the same two buddies.
 * Plain canvas drawing in whatever units the caller uses; `r` is the face's radius.
 */
import { litCol, memoGrad, mix, shadeCol, sideGrad } from './warfilm.ts';
import { drawSprite, miniPic } from './miniPics.ts';

type Ctx = CanvasRenderingContext2D;
export type BuddyId = 'haze' | 'ember';
export type Mood = 'ok' | 'smug' | 'sad' | 'blow';
/** the soft dark edge (instead of a cartoon outline) and the dark line colour for mouths, brows, shades */
const EDGE = 'rgba(10,14,14,0.5)';
const INK = '#1e1612';

export const BUDDY_LOOK: Record<BuddyId, { name: string; tag: string; skin: string; skinDark: string; hat: string; hatDark: string; top: string; topDark: string }> = {
	haze: { name: 'BIG HAZE', tag: '#8acbe4', skin: '#96684a', skinDark: '#6e4a32', hat: '#3e6a4c', hatDark: '#264430', top: '#c2aa62', topDark: '#8a7438' },
	ember: { name: 'LIL EMBER', tag: '#ffb43a', skin: '#e2b896', skinDark: '#b88a68', hat: '#cfa53e', hatDark: '#8c6c20', top: '#7c2e30', topDark: '#4e1c1e' }
};

/** a remembered warm → base → teal gradient in the buddy's own units (the same few are asked for every frame) */
function side(c: Ctx, key: string, x0: number, x1: number, col: string) {
	return memoGrad(c, `bud-${key}-${x0}-${x1}-${col}`, () => sideGrad(c, x0, x1, col));
}

/** a buddy's head (face centre at x, y) */
export function buddyHead(c: Ctx, who: BuddyId, x: number, y: number, r: number, mood: Mood = 'ok', t = 0) {
	// the GPT-painted portrait (2026-12-02 omgång 2, ritningar/till-designer/36-omgang2); the drawing is the fallback
	if (drawSprite(c, `${who}-${mood}`, x, y, r * 4.2, mood === 'blow' ? 0.36 : 0.5, 0.42)) return;
	const L = BUDDY_LOOK[who];
	c.save();
	c.translate(x, y);
	c.scale(r / 10, r / 10);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	// ears + face: lit from the left
	c.fillStyle = litCol(L.skinDark);
	c.beginPath();
	c.ellipse(-9.6, 1, 2, 2.8, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = shadeCol(L.skinDark);
	c.beginPath();
	c.ellipse(9.6, 1, 2, 2.8, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = side(c, `face-${who}`, -10.5, 10.5, L.skin);
	c.beginPath();
	if (who === 'haze') c.ellipse(0, 0.5, 9.5, 10.5, 0, 0, Math.PI * 2);
	else c.ellipse(0, 1, 10.5, 9.8, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	// a soft shadow under the hat brim, a warm cheek highlight
	c.fillStyle = 'rgba(29,40,40,0.22)';
	c.beginPath();
	c.ellipse(0, -3, 9, 2.6, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(255,214,170,0.22)';
	c.beginPath();
	c.ellipse(-5.5, 2.5, 2.6, 1.8, -0.3, 0, Math.PI * 2);
	c.fill();
	if (who === 'haze') {
		// short beard along the jaw
		c.fillStyle = 'rgba(30,18,10,0.55)';
		c.beginPath();
		c.moveTo(-8.6, 3);
		c.quadraticCurveTo(-7, 12, 0, 11.6);
		c.quadraticCurveTo(7, 12, 8.6, 3);
		c.quadraticCurveTo(6, 9, 0, 8.6);
		c.quadraticCurveTo(-6, 9, -8.6, 3);
		c.fill();
		// round shades with a warm glint (the low sun in them)
		c.fillStyle = '#16181a';
		c.beginPath();
		c.arc(-4, -0.5, 3.3, 0, Math.PI * 2);
		c.arc(4, -0.5, 3.3, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = INK;
		c.lineWidth = 0.7;
		c.beginPath();
		c.moveTo(-0.8, -0.8);
		c.lineTo(0.8, -0.8);
		c.stroke();
		c.fillStyle = 'rgba(255,190,120,0.6)';
		c.beginPath();
		c.ellipse(-5, -1.8, 1.1, 0.6, -0.5, 0, Math.PI * 2);
		c.ellipse(3, -1.8, 1.1, 0.6, -0.5, 0, Math.PI * 2);
		c.fill();
	} else {
		// sleepy eyes: half-lids
		for (const ex of [-4, 4]) {
			c.fillStyle = '#ece4d6';
			c.beginPath();
			c.ellipse(ex, 0, 2.3, 1.6, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#3a2412';
			c.beginPath();
			c.arc(ex + 0.3, 0.4, 1.1, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = ex < 0 ? L.skinDark : shadeCol(L.skinDark);
			c.beginPath();
			c.ellipse(ex, -0.6, 2.5, 1.3, 0, Math.PI, 0);
			c.fill();
			c.strokeStyle = INK;
			c.lineWidth = 0.6;
			c.beginPath();
			c.moveTo(ex - 2.5, -0.3);
			c.lineTo(ex + 2.5, -0.3);
			c.stroke();
		}
		// cheeks + freckles
		c.fillStyle = 'rgba(200,80,70,0.3)';
		c.beginPath();
		c.ellipse(-6.5, 3.5, 2.2, 1.4, 0, 0, Math.PI * 2);
		c.ellipse(6.5, 3.5, 2.2, 1.4, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(120,64,30,0.55)';
		for (const [fx, fy] of [[-5.5, 2.4], [-7, 3.2], [-6, 4.4], [5.5, 2.4], [7, 3.2], [6, 4.4]]) c.fillRect(fx, fy, 0.6, 0.6);
	}
	// nose
	c.strokeStyle = L.skinDark;
	c.lineWidth = 0.9;
	c.beginPath();
	c.moveTo(0, 1.5);
	c.quadraticCurveTo(1.6, 3.6, 0, 4);
	c.stroke();
	// mouth by mood
	c.strokeStyle = INK;
	c.lineWidth = 0.8;
	c.beginPath();
	if (mood === 'blow') {
		c.fillStyle = '#3a1410';
		c.ellipse(0, 6.6, 1.6, 1.4, 0, 0, Math.PI * 2);
		c.fill();
	} else if (mood === 'sad') {
		c.moveTo(-3, 7.6);
		c.quadraticCurveTo(0, 5.4, 3, 7.6);
		c.stroke();
	} else if (mood === 'smug') {
		c.fillStyle = '#4e1614';
		c.moveTo(-4, 5.4);
		c.quadraticCurveTo(0, 10, 4, 5.4);
		c.closePath();
		c.fill();
		c.fillStyle = '#e8e0d0';
		c.fillRect(-2.6, 5.5, 5.2, 1.1);
	} else {
		c.moveTo(-3.2, 5.8);
		c.quadraticCurveTo(0, 8.4 + Math.sin(t * 2) * 0.3, 3.2, 5.8);
		c.stroke();
	}
	// the hat
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	if (who === 'haze') {
		c.fillStyle = side(c, 'beanie', -11, 11, L.hat);
		c.beginPath();
		c.moveTo(-10, -3.5);
		c.bezierCurveTo(-11, -15, 11, -15, 10, -3.5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(10,14,12,0.2)';
		c.beginPath();
		c.ellipse(3, -6, 7, 3, 0, 0, Math.PI * 2);
		c.fill();
		// the fold
		c.fillStyle = side(c, 'fold', -10.6, 10.6, L.hatDark);
		c.beginPath();
		c.roundRect(-10.6, -6, 21.2, 3.6, 1.6);
		c.fill();
		c.stroke();
		c.strokeStyle = 'rgba(0,0,0,0.22)';
		c.lineWidth = 0.5;
		c.beginPath();
		for (let i = -8; i <= 8; i += 2) (c.moveTo(i, -6), c.lineTo(i, -2.6));
		c.stroke();
		// pom
		c.fillStyle = side(c, 'pom', -2.6, 2.6, '#cfd2c0');
		c.strokeStyle = EDGE;
		c.lineWidth = 0.6;
		c.beginPath();
		c.arc(0, -13.6, 2.6, 0, Math.PI * 2);
		c.fill();
		c.stroke();
	} else {
		// bucket hat: crown + wide brim
		c.fillStyle = side(c, 'crown', -7.5, 7.5, L.hat);
		c.beginPath();
		c.moveTo(-7.5, -5);
		c.quadraticCurveTo(-7, -14, 0, -14);
		c.quadraticCurveTo(7, -14, 7.5, -5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = side(c, 'brim', -13.5, 13.5, L.hatDark);
		c.beginPath();
		c.ellipse(0, -4.4, 13.5, 3.2, 0, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.fillStyle = side(c, 'brimtop', -11, 11, L.hat);
		c.beginPath();
		c.ellipse(0, -5.2, 11, 2.2, 0, Math.PI, 0);
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.22)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(-7.3, -7);
		c.quadraticCurveTo(0, -8.5, 7.3, -7);
		c.stroke();
		c.fillStyle = 'rgba(255,226,170,0.3)';
		c.fillRect(-5.5, -13, 4, 0.6);
	}
	c.restore();
}

/**
 * a buddy sitting (on a couch): body and arms in their top, the head on top; `hold` = a joint in the hand near the
 * mouth, `lean` tips the body a little (laughing / coughing), `s` = scale (1 ≈ 60 units tall seated).
 */
export function buddySitting(c: Ctx, who: BuddyId, x: number, y: number, s: number, o: { mood?: Mood; hold?: boolean; lean?: number; t?: number } = {}) {
	// painted: the whole buddy on his stool (laughing when he's winning), tipped back by the lean, feet on the floor line
	const pic = o.mood === 'smug' && miniPic(`${who}-laugh`) ? `${who}-laugh` : `${who}-sit`;
	if (miniPic(pic)) {
		c.save();
		c.translate(x, y + 23 * s);
		c.rotate(o.lean ?? 0);
		drawSprite(c, pic, 0, 0, (who === 'haze' ? 76 : 70) * s);
		c.restore();
		return;
	}
	const L = BUDDY_LOOK[who];
	const tall = who === 'haze' ? 1.12 : 0.94;
	const wide = who === 'haze' ? 0.95 : 1.15;
	const pants = who === 'haze' ? '#3e4a5e' : '#2e3032';
	c.save();
	c.translate(x, y);
	c.scale(s, s);
	c.rotate(o.lean ?? 0);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	// legs (seated: thighs forward, shins down), worn sneakers
	for (const lx of [-7 * wide, 7 * wide]) {
		c.fillStyle = side(c, `thigh-${who}-${lx}`, lx - 5, lx + 5, pants);
		c.beginPath();
		c.roundRect(lx - 5, -4, 10, 10, 3);
		c.fill();
		c.stroke();
		c.fillStyle = side(c, `shin-${who}-${lx}`, lx - 4.5, lx + 4.5, pants);
		c.beginPath();
		c.roundRect(lx - 4.5, 4, 9, 16, 2.5);
		c.fill();
		c.stroke();
		c.fillStyle = side(c, `shoe-${lx}`, lx - 6, lx + 6, '#cdc6b4');
		c.beginPath();
		c.roundRect(lx - 6, 18, 12, 5, 2);
		c.fill();
		c.stroke();
		c.fillStyle = 'rgba(40,36,30,0.45)';
		c.fillRect(lx - 6, 21.6, 12, 1.4);
	}
	// torso
	const tw = 15 * wide, th = 26 * tall;
	c.fillStyle = side(c, `torso-${who}`, -tw, tw, L.top);
	c.beginPath();
	c.moveTo(-tw, 0);
	c.lineTo(-tw + 1.5, -th + 4);
	c.quadraticCurveTo(0, -th - 3, tw - 1.5, -th + 4);
	c.lineTo(tw, 0);
	c.closePath();
	c.fill();
	c.stroke();
	c.fillStyle = memoGrad(c, `bud-belly-${who}`, () => {
		const g = c.createLinearGradient(0, -th, 0, 0);
		g.addColorStop(0, 'rgba(255,220,170,0.1)');
		g.addColorStop(0.5, 'rgba(0,0,0,0)');
		g.addColorStop(1, 'rgba(10,12,12,0.28)');
		return g;
	});
	c.fill();
	if (who === 'ember') {
		// hoodie pocket + strings
		c.strokeStyle = 'rgba(0,0,0,0.35)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.roundRect(-8, -10, 16, 7, 2);
		c.stroke();
		c.strokeStyle = '#d8d0bc';
		c.beginPath();
		c.moveTo(-3, -th + 3);
		c.lineTo(-3.4, -th + 11);
		c.moveTo(3, -th + 3);
		c.lineTo(3.4, -th + 11);
		c.stroke();
	} else {
		// a leaf print on the tee
		c.fillStyle = 'rgba(46,96,64,0.75)';
		for (let i = -2; i <= 2; i++) {
			c.save();
			c.translate(0, -th * 0.45);
			c.rotate(i * 0.42);
			c.beginPath();
			c.ellipse(0, -4, 1.4, 4.4, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		}
	}
	// arms: one resting, one up to the mouth when holding
	c.strokeStyle = EDGE;
	c.lineWidth = 0.6;
	c.fillStyle = side(c, `armL-${who}`, -tw - 5, -tw + 2, litCol(L.topDark));
	c.beginPath();
	c.roundRect(-tw - 5, -th + 6, 7, 20, 3.5);
	c.fill();
	c.stroke();
	c.fillStyle = side(c, `hand-${who}`, -3.2, 3.2, L.skin);
	c.save();
	c.translate(-tw - 1.5, -th + 27);
	c.beginPath();
	c.arc(0, 0, 3.2, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.restore();
	const hy = o.hold ? -th - 2 : -th + 27;
	const hx = o.hold ? 5 : tw + 1.5;
	c.fillStyle = side(c, `armR-${who}`, tw - 6, tw + 8, mix(L.topDark, '#1d3a42', 0.2));
	c.beginPath();
	if (o.hold) {
		c.moveTo(tw - 2, -th + 6);
		c.quadraticCurveTo(tw + 8, -th + 4, hx + 2, hy + 3);
		c.lineTo(hx - 2, hy + 1);
		c.quadraticCurveTo(tw + 2, -th + 2, tw - 6, -th + 8);
		c.closePath();
	} else c.roundRect(tw - 2, -th + 6, 7, 20, 3.5);
	c.fill();
	c.stroke();
	c.fillStyle = side(c, `hand-${who}`, -3.2, 3.2, L.skin);
	c.save();
	c.translate(hx, hy);
	c.beginPath();
	c.arc(0, 0, 3.2, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.restore();
	if (o.hold) {
		// the joint, lit: an ember with a small warm glow
		c.fillStyle = '#e8dcc0';
		c.beginPath();
		c.moveTo(hx + 1, hy - 1);
		c.lineTo(hx + 12, hy - 4);
		c.lineTo(hx + 12, hy - 1.4);
		c.lineTo(hx + 1, hy + 1);
		c.closePath();
		c.fill();
		c.stroke();
		const k = 0.5 + 0.5 * Math.sin((o.t ?? 0) * 9);
		const glow = c.createRadialGradient(hx + 12.4, hy - 2.7, 0, hx + 12.4, hy - 2.7, 5);
		glow.addColorStop(0, `rgba(255,150,60,${0.45 + 0.25 * k})`);
		glow.addColorStop(1, 'rgba(255,90,20,0)');
		c.fillStyle = glow;
		c.fillRect(hx + 7.4, hy - 7.7, 10, 10);
		c.fillStyle = k > 0.5 ? '#ffd85a' : '#ff8a1a';
		c.beginPath();
		c.arc(hx + 12.4, hy - 2.7, 1.4, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
	// the head on top (unrotated so faces stay level)
	buddyHead(c, who, x + Math.sin(o.lean ?? 0) * -th * s, y - (th + 11) * s, 10.5 * s, o.mood ?? 'ok', o.t ?? 0);
}

/**
 * Abscars Madness: the two couch buddies (2026-11-29), our own characters, shared by the smoke-off (smokeArt.ts)
 * and "Who Mekkar Fastest?" (madMinisArt.ts):
 * - Big Haze: tall, brown skin, a green beanie with a fold and a pom, round shades, a short beard, a wide grin.
 * - Lil Ember: round, light skin, a yellow bucket hat, sleepy eyes, rosy cheeks, freckles.
 * Plain canvas drawing in whatever units the caller uses; `r` is the face's radius.
 */
type Ctx = CanvasRenderingContext2D;
export type BuddyId = 'haze' | 'ember';
export type Mood = 'ok' | 'smug' | 'sad' | 'blow';
const INK = '#1a0e0a';

export const BUDDY_LOOK: Record<BuddyId, { name: string; tag: string; skin: string; skinDark: string; hat: string; hatDark: string; top: string; topDark: string }> = {
	haze: { name: 'BIG HAZE', tag: '#7ad0ff', skin: '#9a6a48', skinDark: '#7a4e32', hat: '#2f8a62', hatDark: '#1c5a40', top: '#e8d27a', topDark: '#b89a40' },
	ember: { name: 'LIL EMBER', tag: '#ffb43a', skin: '#f0c49a', skinDark: '#d09a70', hat: '#f0c83a', hatDark: '#b8901a', top: '#a8283a', topDark: '#701424' }
};

function grad(c: Ctx, x0: number, y0: number, x1: number, y1: number, a: string, b: string) {
	const g = c.createLinearGradient(x0, y0, x1, y1);
	g.addColorStop(0, a);
	g.addColorStop(1, b);
	return g;
}

/** a buddy's head (face centre at x, y) */
export function buddyHead(c: Ctx, who: BuddyId, x: number, y: number, r: number, mood: Mood = 'ok', t = 0) {
	const L = BUDDY_LOOK[who];
	c.save();
	c.translate(x, y);
	c.scale(r / 10, r / 10);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	c.strokeStyle = INK;
	c.lineWidth = 0.9;
	// ears + face
	c.fillStyle = L.skinDark;
	c.beginPath();
	c.ellipse(-9.6, 1, 2, 2.8, 0, 0, Math.PI * 2);
	c.ellipse(9.6, 1, 2, 2.8, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	c.fillStyle = grad(c, -6, -8, 6, 10, L.skin, L.skinDark);
	c.beginPath();
	if (who === 'haze') c.ellipse(0, 0.5, 9.5, 10.5, 0, 0, Math.PI * 2);
	else c.ellipse(0, 1, 10.5, 9.8, 0, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	if (who === 'haze') {
		// short beard along the jaw
		c.fillStyle = 'rgba(30,16,8,0.55)';
		c.beginPath();
		c.moveTo(-8.6, 3);
		c.quadraticCurveTo(-7, 12, 0, 11.6);
		c.quadraticCurveTo(7, 12, 8.6, 3);
		c.quadraticCurveTo(6, 9, 0, 8.6);
		c.quadraticCurveTo(-6, 9, -8.6, 3);
		c.fill();
		// round shades with a glint
		c.fillStyle = '#121218';
		c.beginPath();
		c.arc(-4, -0.5, 3.3, 0, Math.PI * 2);
		c.arc(4, -0.5, 3.3, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.beginPath();
		c.moveTo(-0.8, -0.8);
		c.lineTo(0.8, -0.8);
		c.stroke();
		c.fillStyle = 'rgba(255,255,255,0.55)';
		c.beginPath();
		c.ellipse(-5, -1.8, 1.1, 0.6, -0.5, 0, Math.PI * 2);
		c.ellipse(3, -1.8, 1.1, 0.6, -0.5, 0, Math.PI * 2);
		c.fill();
	} else {
		// sleepy eyes: half-lids
		for (const ex of [-4, 4]) {
			c.fillStyle = '#fff';
			c.beginPath();
			c.ellipse(ex, 0, 2.3, 1.6, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = '#3a2210';
			c.beginPath();
			c.arc(ex + 0.3, 0.4, 1.1, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = L.skinDark;
			c.beginPath();
			c.ellipse(ex, -0.6, 2.5, 1.3, 0, Math.PI, 0);
			c.fill();
			c.beginPath();
			c.moveTo(ex - 2.5, -0.3);
			c.lineTo(ex + 2.5, -0.3);
			c.stroke();
		}
		// cheeks + freckles
		c.fillStyle = 'rgba(255,90,90,0.35)';
		c.beginPath();
		c.ellipse(-6.5, 3.5, 2.2, 1.4, 0, 0, Math.PI * 2);
		c.ellipse(6.5, 3.5, 2.2, 1.4, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(140,70,30,0.55)';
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
	c.lineWidth = 0.9;
	c.beginPath();
	if (mood === 'blow') {
		c.fillStyle = '#3a1010';
		c.ellipse(0, 6.6, 1.6, 1.4, 0, 0, Math.PI * 2);
		c.fill();
		c.stroke();
	} else if (mood === 'sad') {
		c.moveTo(-3, 7.6);
		c.quadraticCurveTo(0, 5.4, 3, 7.6);
		c.stroke();
	} else if (mood === 'smug') {
		c.fillStyle = '#5a1414';
		c.moveTo(-4, 5.4);
		c.quadraticCurveTo(0, 10, 4, 5.4);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = '#fff';
		c.fillRect(-2.6, 5.5, 5.2, 1.1);
	} else {
		c.moveTo(-3.2, 5.8);
		c.quadraticCurveTo(0, 8.4 + Math.sin(t * 2) * 0.3, 3.2, 5.8);
		c.stroke();
	}
	// the hat
	if (who === 'haze') {
		c.fillStyle = grad(c, 0, -14, 0, -4, L.hat, L.hatDark);
		c.beginPath();
		c.moveTo(-10, -3.5);
		c.bezierCurveTo(-11, -15, 11, -15, 10, -3.5);
		c.closePath();
		c.fill();
		c.stroke();
		// the fold
		c.fillStyle = L.hatDark;
		c.beginPath();
		c.roundRect(-10.6, -6, 21.2, 3.6, 1.6);
		c.fill();
		c.stroke();
		c.strokeStyle = 'rgba(0,0,0,0.25)';
		c.lineWidth = 0.5;
		c.beginPath();
		for (let i = -8; i <= 8; i += 2) (c.moveTo(i, -6), c.lineTo(i, -2.6));
		c.stroke();
		// pom
		c.fillStyle = '#e8f0e0';
		c.strokeStyle = INK;
		c.lineWidth = 0.9;
		c.beginPath();
		c.arc(0, -13.6, 2.6, 0, Math.PI * 2);
		c.fill();
		c.stroke();
	} else {
		// bucket hat: crown + wide brim
		c.fillStyle = grad(c, 0, -14, 0, -3, L.hat, L.hatDark);
		c.beginPath();
		c.moveTo(-7.5, -5);
		c.quadraticCurveTo(-7, -14, 0, -14);
		c.quadraticCurveTo(7, -14, 7.5, -5);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = L.hatDark;
		c.beginPath();
		c.ellipse(0, -4.4, 13.5, 3.2, 0, 0, Math.PI * 2);
		c.fill();
		c.stroke();
		c.fillStyle = L.hat;
		c.beginPath();
		c.ellipse(0, -5.2, 11, 2.2, 0, Math.PI, 0);
		c.fill();
		c.strokeStyle = 'rgba(0,0,0,0.25)';
		c.lineWidth = 0.6;
		c.beginPath();
		c.moveTo(-7.3, -7);
		c.quadraticCurveTo(0, -8.5, 7.3, -7);
		c.stroke();
	}
	c.restore();
}

/**
 * a buddy sitting (on a couch): body and arms in their top, the head on top; `hold` = a joint in the hand near the
 * mouth, `lean` tips the body a little (laughing / coughing), `s` = scale (1 ≈ 60 units tall seated).
 */
export function buddySitting(c: Ctx, who: BuddyId, x: number, y: number, s: number, o: { mood?: Mood; hold?: boolean; lean?: number; t?: number } = {}) {
	const L = BUDDY_LOOK[who];
	const tall = who === 'haze' ? 1.12 : 0.94;
	const wide = who === 'haze' ? 0.95 : 1.15;
	c.save();
	c.translate(x, y);
	c.scale(s, s);
	c.rotate(o.lean ?? 0);
	c.lineJoin = 'round';
	c.lineCap = 'round';
	c.strokeStyle = INK;
	c.lineWidth = 1.1;
	// legs (seated: thighs forward, shins down)
	c.fillStyle = who === 'haze' ? '#3a4a6a' : '#2a2a34';
	for (const lx of [-7 * wide, 7 * wide]) {
		c.beginPath();
		c.roundRect(lx - 5, -4, 10, 10, 3);
		c.fill();
		c.stroke();
		c.beginPath();
		c.roundRect(lx - 4.5, 4, 9, 16, 2.5);
		c.fill();
		c.stroke();
		c.fillStyle = '#f2f2f2';
		c.beginPath();
		c.roundRect(lx - 6, 18, 12, 5, 2);
		c.fill();
		c.stroke();
		c.fillStyle = who === 'haze' ? '#3a4a6a' : '#2a2a34';
	}
	// torso
	const tw = 15 * wide, th = 26 * tall;
	c.fillStyle = grad(c, 0, -th - 4, 0, 0, L.top, L.topDark);
	c.beginPath();
	c.moveTo(-tw, 0);
	c.lineTo(-tw + 1.5, -th + 4);
	c.quadraticCurveTo(0, -th - 3, tw - 1.5, -th + 4);
	c.lineTo(tw, 0);
	c.closePath();
	c.fill();
	c.stroke();
	if (who === 'ember') {
		// hoodie pocket + strings
		c.strokeStyle = 'rgba(0,0,0,0.35)';
		c.beginPath();
		c.roundRect(-8, -10, 16, 7, 2);
		c.stroke();
		c.strokeStyle = '#f2f2f2';
		c.beginPath();
		c.moveTo(-3, -th + 3);
		c.lineTo(-3.4, -th + 11);
		c.moveTo(3, -th + 3);
		c.lineTo(3.4, -th + 11);
		c.stroke();
	} else {
		// a leaf print on the tee
		c.fillStyle = 'rgba(47,138,98,0.8)';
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
	c.strokeStyle = INK;
	c.fillStyle = L.topDark;
	c.beginPath();
	c.roundRect(-tw - 5, -th + 6, 7, 20, 3.5);
	c.fill();
	c.stroke();
	c.fillStyle = L.skin;
	c.beginPath();
	c.arc(-tw - 1.5, -th + 27, 3.2, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	const hy = o.hold ? -th - 2 : -th + 27;
	const hx = o.hold ? 5 : tw + 1.5;
	c.fillStyle = L.topDark;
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
	c.fillStyle = L.skin;
	c.beginPath();
	c.arc(hx, hy, 3.2, 0, Math.PI * 2);
	c.fill();
	c.stroke();
	if (o.hold) {
		// the joint, lit
		c.fillStyle = '#f6f0dc';
		c.beginPath();
		c.moveTo(hx + 1, hy - 1);
		c.lineTo(hx + 12, hy - 4);
		c.lineTo(hx + 12, hy - 1.4);
		c.lineTo(hx + 1, hy + 1);
		c.closePath();
		c.fill();
		c.stroke();
		c.fillStyle = `rgba(255,${110 + Math.round(60 * Math.sin((o.t ?? 0) * 9))},40,1)`;
		c.beginPath();
		c.arc(hx + 12.4, hy - 2.7, 1.5, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
	// the head on top (unrotated so faces stay level)
	buddyHead(c, who, x + Math.sin(o.lean ?? 0) * -th * s, y - (th + 11) * s, 10.5 * s, o.mood ?? 'ok', o.t ?? 0);
}

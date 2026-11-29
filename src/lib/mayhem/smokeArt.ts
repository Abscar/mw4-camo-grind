/**
 * Abscars Madness: the smoke-off's picture (smokeOff.ts), our own drawing: a dim living room (lava lamp, a TV glow,
 * a leaf poster), a big worn couch, Big Haze on the left (tall, beanie, shades), Abscar in the middle (the chrome
 * skull with red eyes), Lil Ember on the right (round, bucket hat, hoodie); the holk going round, clouds that grow
 * with the score, the scoreboard, your lung meter with its green band. Drawn on a 480 × 270 picture stretched to
 * the canvas, like the breach.
 */
import { BH, BW } from './breach.ts';
import { SMOKE_ROUNDS, ZONE_HALF, ZONE_MID, type SmokeOff, type Who } from './smokeOff.ts';

type Ctx = CanvasRenderingContext2D;
const FONT = 'Bahnschrift, Arial Black, sans-serif';
/** where each one sits (x of their middle) and the colour of their clouds' name tag */
const SEAT: Record<Who, number> = { haze: 150, you: 240, ember: 330 };
const NAME: Record<Who, string> = { haze: 'BIG HAZE', you: 'YOU', ember: 'LIL EMBER' };
const TAG: Record<Who, string> = { haze: '#7ad0ff', you: '#ff2aa8', ember: '#ffb43a' };

function room(c: Ctx, t: number) {
	const wall = c.createLinearGradient(0, 0, 0, BH);
	wall.addColorStop(0, '#2a1c34');
	wall.addColorStop(1, '#140c1a');
	c.fillStyle = wall;
	c.fillRect(0, 0, BW, BH);
	// floor + rug
	c.fillStyle = '#3a2a22';
	c.fillRect(0, 210, BW, 60);
	c.fillStyle = '#6a2a3a';
	c.beginPath();
	c.ellipse(240, 240, 170, 22, 0, 0, Math.PI * 2);
	c.fill();
	// a leaf poster
	c.fillStyle = '#1e3a24';
	c.fillRect(40, 40, 54, 70);
	c.fillStyle = '#5fd06a';
	c.save();
	c.translate(67, 82);
	for (let i = -3; i <= 3; i++) {
		c.save();
		c.rotate(i * 0.38);
		c.beginPath();
		c.ellipse(0, -16, 4, 16, 0, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
	c.restore();
	// lava lamp (blobs rise and fall)
	c.fillStyle = '#2a2a30';
	c.fillRect(410, 150, 26, 8);
	c.fillStyle = 'rgba(255,90,170,0.25)';
	c.beginPath();
	c.moveTo(414, 150);
	c.lineTo(418, 96);
	c.lineTo(428, 96);
	c.lineTo(432, 150);
	c.fill();
	for (let i = 0; i < 3; i++) {
		const y = 140 - ((t * 8 + i * 15) % 42);
		c.fillStyle = '#ff5aa8';
		c.beginPath();
		c.ellipse(423 + Math.sin(t + i) * 2, y, 4 - i * 0.6, 5 - i * 0.6, 0, 0, Math.PI * 2);
		c.fill();
	}
	const glow = c.createRadialGradient(423, 120, 4, 423, 120, 120);
	glow.addColorStop(0, 'rgba(255,90,170,0.2)');
	glow.addColorStop(1, 'rgba(255,90,170,0)');
	c.fillStyle = glow;
	c.fillRect(0, 0, BW, BH);
	// the TV's blue flicker from the front
	c.fillStyle = `rgba(80,140,255,${0.05 + Math.abs(Math.sin(t * 7)) * 0.04})`;
	c.fillRect(0, 0, BW, BH);
}

function couch(c: Ctx, back: boolean) {
	if (back) {
		c.fillStyle = '#4a6a2a';
		c.beginPath();
		c.roundRect(80, 120, 320, 70, 14);
		c.fill();
		c.fillStyle = 'rgba(0,0,0,0.18)';
		c.fillRect(186, 126, 3, 58);
		c.fillRect(292, 126, 3, 58);
		return;
	}
	c.fillStyle = '#5a7c34';
	c.beginPath();
	c.roundRect(84, 178, 312, 34, 8);
	c.fill();
	c.fillStyle = '#3e5a22';
	c.beginPath();
	c.roundRect(62, 140, 34, 74, 12);
	c.fill();
	c.beginPath();
	c.roundRect(384, 140, 34, 74, 12);
	c.fill();
	c.fillStyle = '#2a2018';
	c.fillRect(92, 212, 8, 10);
	c.fillRect(380, 212, 8, 10);
}

/** a figure sitting on the couch: body, arms, head and the look; `pull` 0 … 1 leans back taking a hit */
function sitter(c: Ctx, who: Who, t: number, pull: number, cough: boolean) {
	const x = SEAT[who];
	const bob = Math.sin(t * 2 + x) * 1;
	const shake = cough ? Math.sin(t * 40) * 2 : 0;
	c.save();
	c.translate(x + shake, 180 + bob);
	c.rotate(-pull * 0.08);
	const tall = who === 'haze' ? 1.15 : who === 'ember' ? 0.92 : 1;
	const wide = who === 'ember' ? 1.25 : 1;
	// legs over the cushion
	c.fillStyle = who === 'you' ? '#2a2c30' : who === 'haze' ? '#3a4a6a' : '#5a3a2a';
	c.fillRect(-14 * wide, -2, 11 * wide, 12);
	c.fillRect(3 * wide, -2, 11 * wide, 12);
	c.fillRect(-14 * wide, 8, 10, 26);
	c.fillRect(4 * wide, 8, 10, 26);
	// body
	const shirt = who === 'you' ? '#9aa0a8' : who === 'haze' ? '#e8d27a' : '#7a2a3a';
	c.fillStyle = shirt;
	c.beginPath();
	c.roundRect(-16 * wide, -50 * tall, 32 * wide, 50 * tall, 8);
	c.fill();
	if (who === 'you') {
		// chrome ribs
		c.strokeStyle = '#d8dde2';
		c.lineWidth = 2;
		for (let i = 0; i < 4; i++) {
			c.beginPath();
			c.moveTo(-11, -42 + i * 9);
			c.quadraticCurveTo(0, -38 + i * 9, 11, -42 + i * 9);
			c.stroke();
		}
	}
	if (who === 'ember') {
		// hoodie pocket + strings
		c.fillStyle = 'rgba(0,0,0,0.2)';
		c.fillRect(-12, -20, 24, 10);
		c.strokeStyle = '#eee';
		c.lineWidth = 1;
		c.beginPath();
		c.moveTo(-4, -46);
		c.lineTo(-4, -34);
		c.moveTo(4, -46);
		c.lineTo(4, -34);
		c.stroke();
	}
	// head
	const hy = -50 * tall - 14;
	const skin = who === 'you' ? '#cfd4da' : who === 'haze' ? '#c98f6a' : '#e0b088';
	c.fillStyle = skin;
	c.beginPath();
	c.arc(0, hy, 13, 0, Math.PI * 2);
	c.fill();
	if (who === 'you') {
		// skull: dark sockets, red eyes, teeth
		c.fillStyle = '#1a1a1e';
		c.beginPath();
		c.ellipse(-5, hy - 1, 4, 4.5, 0, 0, Math.PI * 2);
		c.ellipse(5, hy - 1, 4, 4.5, 0, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#ff2020';
		c.beginPath();
		c.arc(-5, hy - 1, 1.6, 0, Math.PI * 2);
		c.arc(5, hy - 1, 1.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = '#1a1a1e';
		c.fillRect(-6, hy + 7, 12, 1.5);
	} else if (who === 'haze') {
		// long hair under a beanie, round shades, a lazy smile
		c.fillStyle = '#3a2416';
		c.fillRect(-14, hy - 2, 5, 22);
		c.fillRect(9, hy - 2, 5, 22);
		c.fillStyle = '#2a7a5a';
		c.beginPath();
		c.arc(0, hy - 3, 14, Math.PI, 0);
		c.fill();
		c.fillRect(-14, hy - 5, 28, 4);
		c.fillStyle = '#111';
		c.beginPath();
		c.arc(-5, hy + 1, 4, 0, Math.PI * 2);
		c.arc(5, hy + 1, 4, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = '#111';
		c.lineWidth = 1;
		c.beginPath();
		c.arc(0, hy + 6, 5, 0.2, Math.PI - 0.2);
		c.stroke();
	} else {
		// bucket hat, half-shut eyes, rosy cheeks
		c.fillStyle = '#e8c23a';
		c.beginPath();
		c.ellipse(0, hy - 7, 19, 4, 0, 0, Math.PI * 2);
		c.fill();
		c.beginPath();
		c.roundRect(-11, hy - 18, 22, 12, 5);
		c.fill();
		c.strokeStyle = '#111';
		c.lineWidth = 1.4;
		c.beginPath();
		c.moveTo(-8, hy + 1);
		c.lineTo(-2, hy + 1);
		c.moveTo(2, hy + 1);
		c.lineTo(8, hy + 1);
		c.stroke();
		c.fillStyle = 'rgba(255,90,90,0.35)';
		c.beginPath();
		c.arc(-8, hy + 5, 3, 0, Math.PI * 2);
		c.arc(8, hy + 5, 3, 0, Math.PI * 2);
		c.fill();
	}
	// the arm with the holk to the mouth while taking a hit
	if (pull > 0) {
		c.strokeStyle = shirt;
		c.lineWidth = 6;
		c.lineCap = 'round';
		c.beginPath();
		c.moveTo(10 * wide, -40 * tall);
		c.lineTo(16, hy + 14);
		c.lineTo(7, hy + 6);
		c.stroke();
		c.strokeStyle = '#f2efe6';
		c.lineWidth = 2.5;
		c.beginPath();
		c.moveTo(7, hy + 6);
		c.lineTo(20, hy + 2);
		c.stroke();
		c.fillStyle = `rgba(255,${120 + pull * 100},40,1)`;
		c.beginPath();
		c.arc(21, hy + 1.6, 2 + pull * 1.5, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}

function cloud(c: Ctx, who: Who, n: number, t: number) {
	const x = SEAT[who], y = 90;
	const grow = Math.min(1, t / 0.7);
	const size = (10 + n * 0.75) * grow;
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2 + t * 0.3;
		c.fillStyle = `rgba(225,225,232,${0.55 * Math.max(0, 1 - t / 1.6)})`;
		c.beginPath();
		c.arc(x + Math.cos(a) * size * 0.7, y + Math.sin(a) * size * 0.35 - t * 12, size * 0.55, 0, Math.PI * 2);
		c.fill();
	}
	c.font = `800 ${n >= 90 ? 18 : 14}px ${FONT}`;
	c.textAlign = 'center';
	c.fillStyle = n === 0 ? '#ff5a3a' : TAG[who];
	c.shadowColor = '#000';
	c.shadowBlur = 4;
	c.fillText(n === 0 ? '*COUGH*' : n >= 90 ? `${n}! MASSIVE` : String(n), x, y - size * 0.4 - 4);
	c.shadowBlur = 0;
}

export function drawSmokeOff(c: Ctx, s: SmokeOff, pw: number, ph: number) {
	c.setTransform(pw / BW, 0, 0, ph / BH, 0, 0);
	room(c, s.t);
	couch(c, true);
	const pullOf = (w: Who) => {
		if (s.who !== w || s.phase === 'intro' || s.phase === 'result') return 0;
		if (w === 'you') return s.phase === 'hold' ? s.lung : 0;
		return s.cloud ? 0 : Math.min(1, s.turnT / 0.9);
	};
	for (const w of ['haze', 'you', 'ember'] as Who[]) sitter(c, w, s.t, pullOf(w), w === 'you' && s.coughing);
	couch(c, false);
	if (s.cloud) cloud(c, s.cloud.who, s.cloud.n, s.cloud.t);

	// scoreboard
	c.fillStyle = 'rgba(0,0,0,0.55)';
	c.beginPath();
	c.roundRect(110, 8, 260, 34, 8);
	c.fill();
	c.textAlign = 'center';
	for (const w of ['haze', 'you', 'ember'] as Who[]) {
		const x = SEAT[w] + (w === 'haze' ? 10 : w === 'ember' ? -10 : 0);
		c.font = `700 8px ${FONT}`;
		c.fillStyle = TAG[w];
		c.fillText(NAME[w], x, 20);
		c.font = `800 13px ${FONT}`;
		c.fillStyle = '#fff';
		c.fillText(String(s.total(w)), x, 36);
	}
	c.textAlign = 'left';
	c.font = `800 11px ${FONT}`;
	c.fillStyle = '#5fd06a';
	c.fillText('SMOKE-OFF', 12, 20);
	c.font = `700 8px ${FONT}`;
	c.fillStyle = '#fff';
	c.fillText(`ROUND ${Math.min(SMOKE_ROUNDS, s.round + 1)} / ${SMOKE_ROUNDS}`, 12, 32);

	// your lung meter on the right with the green band
	if (s.phase === 'wait' || s.phase === 'hold' || (s.phase === 'blow' && s.cloud?.who === 'you')) {
		const r = Math.min(SMOKE_ROUNDS - 1, s.round);
		const x = 446, y0 = 60, hh = 150;
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillRect(x - 3, y0 - 3, 22, hh + 6);
		c.fillStyle = 'rgba(95,208,106,0.75)';
		c.fillRect(x, y0 + hh * (1 - ZONE_MID[r] - ZONE_HALF[r]), 16, hh * ZONE_HALF[r] * 2);
		c.fillStyle = '#ff3b3b';
		c.fillRect(x, y0, 16, 4);
		const l = s.lung;
		c.fillStyle = l >= 1 ? '#ff3b3b' : '#e6e6ee';
		c.fillRect(x + 3, y0 + hh * (1 - l), 10, hh * l);
		c.font = `700 7px ${FONT}`;
		c.textAlign = 'center';
		c.fillStyle = '#fff';
		c.fillText('LUNGS', x + 8, y0 + hh + 14);
	}
	c.textAlign = 'center';
	if (s.phase === 'intro') {
		c.font = `800 30px ${FONT}`;
		c.fillStyle = '#5fd06a';
		c.shadowColor = '#000';
		c.shadowBlur = 8;
		c.fillText('SMOKE-OFF!', BW / 2, 92);
		c.font = `800 11px ${FONT}`;
		c.fillStyle = '#fff';
		c.fillText('BIGGEST CLOUDS WIN · 3 ROUNDS', BW / 2, 110);
		c.shadowBlur = 0;
	} else if (s.phase === 'wait') {
		c.font = `800 14px ${FONT}`;
		c.fillStyle = `rgba(255,255,255,${0.7 + Math.sin(s.t * 6) * 0.3})`;
		c.fillText('YOUR HIT: HOLD TO BREATHE IN, LET GO IN THE GREEN', BW / 2, 258);
	} else if (s.phase === 'hold') {
		c.font = `800 13px ${FONT}`;
		c.fillStyle = '#e6e6ee';
		c.fillText('…HOLD IT…', BW / 2, 258);
	} else if (s.phase === 'result') {
		c.font = `800 30px ${FONT}`;
		c.shadowColor = '#000';
		c.shadowBlur = 8;
		c.fillStyle = s.won ? '#5fd06a' : '#ff3b3b';
		c.fillText(s.won ? 'CLOUD KING!' : 'OUT-SMOKED!', BW / 2, 100);
		c.shadowBlur = 0;
	}
}

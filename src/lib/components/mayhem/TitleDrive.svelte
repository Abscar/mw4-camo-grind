<!--
	The desktop game's title screen backdrop (2026-12-01, the user: "en ny bild i menyn … som att det är taget ur spelet.
	Abscar ska sitta i sin sänkta fas som finns i HQ på motorvägen o dunka musik o skrapa underred" + "exakt den bilen"
	(the one in the private garage above the gym) + "en rörande video som spelas på repeat i menyn").
	A looping scene drawn on a canvas, like a shot from the game:
	- the night sky + burning city (GPT, assets/mayhem/menu/far.webp) rolls by slowly, mirrored so it never shows a seam;
	- the highway (GPT, menu/road.webp: guardrail, street lights, wet asphalt) rushes by, cut to its own period and
	  cross-faded so it tiles;
	- the car IS the private garage's picture (assets/v70-side.webp), with its painted wheel (cars/v70p2-wheel.webp)
	  spinning over the rims, and Abscar's chrome skull (sprites/abscar-endo.webp) behind the side window, nodding;
	- the bass: the body dips on every kick of the title song (titleMusic.ts / titleTrack.ts, 160 BPM; the same tempo on
	  the clock while the song is off), a thump ring leaves the boot, the sills scrape and spray sparks on the kicks;
	- passing street lights sweep over the car, a lamp post whips past in front now and then.
	Nothing here is drawn by hand except light, sparks and shadows (the user, 2026-12-01: art comes from GPT).
	The loop stops while the game is open or the window is hidden (pageAwake), and holds one still frame with reduced motion.
-->
<script lang="ts">
	import { pageAwake } from '#lib/gameMode.svelte.ts';
	import { BEAT, beatAt } from '#lib/mayhem/titleTrack.ts';
	import { musicPos } from '#lib/mayhem/titleMusic.ts';
	import farUrl from '#lib/assets/mayhem/menu/far.webp';
	import roadUrl from '#lib/assets/mayhem/menu/road.webp';
	import carUrl from '#lib/assets/v70-side.webp';
	import wheelUrl from '#lib/assets/cars/v70p2-wheel.webp';
	import endoUrl from '#lib/assets/mayhem/sprites/abscar-endo.webp';

	/** running = the title is on screen (false while the game is open over it) */
	/** always = it plays inside the game too (the cutscene of a drive, MadnessTrip): only a hidden window stops it */
	let { running = true, always = false }: { running?: boolean; always?: boolean } = $props();
	const awake = () => (always ? document.visibilityState === 'visible' : pageAwake());

	let canvas: HTMLCanvasElement | undefined = $state();

	/* ---------- the stage: a 1920 × 1080 shot, scaled to cover the window, the car kept in view ---------- */
	const SW = 1920;
	const SH = 1080;
	/** letterbox bars (the war-film HUD look, STILGUIDE) */
	const BAR = 70;
	/** the road: its picture (1920 × 640) is drawn this much bigger, bottom on the stage's bottom */
	const ROAD_S = 1.29;
	const ROAD_TOP = SH - 640 * ROAD_S;
	/** one street-light period in the road picture (measured: the two lamps are 1039 px apart) and the cross-fade */
	const ROAD_P = 1039;
	const ROAD_B = 120;
	/** the far sky: scale, top, and its slow speed */
	const FAR_S = 1.6;
	const FAR_TOP = 64;
	/** speeds in stage px per second (the road is what you'd see at motorway speed) */
	const ROAD_V = 1500;
	const FAR_V = 26;

	/* the car: the garage picture is 1100 × 280; where it sits on the stage */
	const PIC_W = 1100;
	const PIC_H = 280;
	const CAR_W = 900;
	const CAR_K = CAR_W / PIC_W;
	const CAR_X = 945;
	const GROUND = 1000;
	const CAR_Y = GROUND - PIC_H * CAR_K + 4;
	/** in the picture's own pixels: the hubs, the rim size (the rims are a little squat), and the wheel-arch lips
	 *  (a circle through the lip: only what's inside it is wheel, the rest is body) */
	const WHEELS = [
		{ x: 232, y: 219, arch: { x: 232, y: 262, r: 86 } },
		{ x: 905, y: 219, arch: { x: 905, y: 262, r: 86 } }
	];
	const RIM_RX = 56;
	const RIM_RY = 50;
	/** the front side window (Abscar sits behind it) */
	const WINDOW: [number, number][] = [
		[536, 36],
		[650, 38],
		[705, 62],
		[752, 102],
		[756, 114],
		[536, 114]
	];
	/** the headlight and the tail light (picture px) */
	const HEAD = { x: 1050, y: 182 };
	const TAIL = { x: 48, y: 120 };
	/** where the sills / bumpers touch the road (picture px): the sparks come from here */
	const SCRAPE = [
		{ x0: 40, x1: 95, y: 266 },
		{ x0: 430, x1: 700, y: 270 },
		{ x0: 1010, x1: 1070, y: 270 }
	];

	/* the bass: 98 beats a minute, a heavier hit every other beat */
	// the beat comes from the title song (titleTrack.ts: 160 BPM)

	type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; hot: number };

	function loadImg(src: string): Promise<HTMLImageElement> {
		return new Promise((ok, fail) => {
			const i = new Image();
			i.decoding = 'async';
			i.onload = () => ok(i);
			i.onerror = fail;
			i.src = src;
		});
	}
	function mk(w: number, h: number) {
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(w));
		c.height = Math.max(1, Math.round(h));
		return c;
	}

	/** the road cut to one period, its start cross-faded with what follows the period so it tiles */
	function roadTile(img: HTMLImageElement) {
		const k = img.naturalWidth / 1920;
		const P = Math.round(ROAD_P * k);
		const B = Math.round(ROAD_B * k);
		const h = img.naturalHeight;
		const t = mk(P, h);
		const g = t.getContext('2d')!;
		g.drawImage(img, 0, 0, P, h, 0, 0, P, h);
		// the first B px fade from "what comes after the period" into the start
		const band = mk(B, h);
		const bg = band.getContext('2d')!;
		bg.drawImage(img, P, 0, B, h, 0, 0, B, h);
		bg.globalCompositeOperation = 'destination-in';
		const gr = bg.createLinearGradient(0, 0, B, 0);
		gr.addColorStop(0, 'rgba(0,0,0,1)');
		gr.addColorStop(1, 'rgba(0,0,0,0)');
		bg.fillStyle = gr;
		bg.fillRect(0, 0, B, h);
		g.drawImage(band, 0, 0);
		// the lower part (guardrail + asphalt) is drawn solid; the upper part only lightens the sky
		const low = mk(P, h);
		const lg = low.getContext('2d')!;
		lg.drawImage(t, 0, 0);
		lg.globalCompositeOperation = 'destination-in';
		const m = lg.createLinearGradient(0, 0, 0, h);
		const a = 0.62;
		m.addColorStop(0, 'rgba(0,0,0,0)');
		m.addColorStop(a, 'rgba(0,0,0,0)');
		m.addColorStop(a + 0.05, 'rgba(0,0,0,1)');
		m.addColorStop(1, 'rgba(0,0,0,1)');
		lg.fillStyle = m;
		lg.fillRect(0, 0, P, h);
		return { all: t, low, w: P / k };
	}

	/** the sky + its mirror, so the end meets the start */
	function farTile(img: HTMLImageElement) {
		const w = img.naturalWidth;
		const h = img.naturalHeight;
		const t = mk(w * 2, h);
		const g = t.getContext('2d')!;
		g.drawImage(img, 0, 0);
		g.save();
		g.translate(w * 2, 0);
		g.scale(-1, 1);
		g.drawImage(img, 0, 0);
		g.restore();
		return t;
	}

	/** Abscar's skull out of his parts sheet (top-left part, facing right) */
	const SKULL = { x: 8, y: 4, w: 186, h: 214 };
	/** the eyes in the skull crop (px of the sheet) */
	const EYE = { x: 150, y: 108 };

	$effect(() => {
		const cv = canvas;
		if (!cv) return;
		const ctx = cv.getContext('2d');
		if (!ctx) return;
		let dead = false;
		let raf = 0;
		let still = matchMedia('(prefers-reduced-motion: reduce)').matches;

		let road: ReturnType<typeof roadTile> | null = null;
		let far: { c: HTMLCanvasElement } | null = null;
		let car: HTMLImageElement | null = null;
		let wheel: HTMLImageElement | null = null;
		let endo: HTMLImageElement | null = null;
		// the car is lit on its own small canvas each frame (street-light sweep, grade), then put on the stage
		let carC: HTMLCanvasElement | null = null;
		let carCtx: CanvasRenderingContext2D | null = null;

		Promise.all([loadImg(farUrl), loadImg(roadUrl), loadImg(carUrl), loadImg(wheelUrl), loadImg(endoUrl)]).then(
			([f, r, c, w, e]) => {
				if (dead) return;
				far = { c: farTile(f) };
				road = roadTile(r);
				car = c;
				wheel = w;
				endo = e;
				carC = mk(PIC_W, PIC_H + 40);
				carCtx = carC.getContext('2d');
				kick();
			},
			() => {}
		);

		/* ---------- size: the canvas follows the window, the stage covers it ---------- */
		let W = 0;
		let H = 0;
		let dpr = 1;
		let sc = 1;
		let ox = 0;
		let oy = 0;
		function resize() {
			dpr = Math.min(1.5, window.devicePixelRatio || 1);
			W = cv!.clientWidth;
			H = cv!.clientHeight;
			cv!.width = Math.round(W * dpr);
			cv!.height = Math.round(H * dpr);
			sc = Math.max(W / SW, H / SH);
			// keep the car (right part of the stage) on screen when the window is narrow
			ox = (W - SW * sc) * 0.82;
			oy = (H - SH * sc) * 0.5;
			if (still) draw(4.2);
		}

		/* ---------- sparks ---------- */
		const sparks: Spark[] = [];
		let seed = 7;
		const rnd = () => {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
		function spray(n: number, hard: boolean) {
			for (let i = 0; i < n; i++) {
				const s = SCRAPE[rnd() < 0.55 ? 1 : rnd() < 0.5 ? 0 : 2];
				const x = CAR_X + (s.x0 + rnd() * (s.x1 - s.x0)) * CAR_K;
				const max = 0.25 + rnd() * (hard ? 0.55 : 0.35);
				sparks.push({
					x,
					y: CAR_Y + s.y * CAR_K,
					vx: -(250 + rnd() * (hard ? 1100 : 700)),
					vy: -(120 + rnd() * (hard ? 620 : 320)),
					life: 0,
					max,
					hot: rnd()
				});
			}
			if (sparks.length > 420) sparks.splice(0, sparks.length - 420);
		}

		/* ---------- the frame ---------- */
		let last = 0;
		let t0 = 0;
		let lastBeat = -1;
		function frame(now: number) {
			raf = 0;
			if (dead) return;
			if (!running || !awake()) return; // woken again by visibilitychange / running
			if (!t0) t0 = now;
			const t = (now - t0) / 1000;
			const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
			last = now;
			step(t, dt);
			draw(t);
			raf = requestAnimationFrame(frame);
		}
		function step(t: number, dt: number) {
			const b = beatNow(t).n;
			if (b !== lastBeat && b >= 0) {
				lastBeat = b;
				// every kick the body bottoms out: a burst; the bar's first kick a big one
				spray(b % 4 === 0 ? 30 : b % 2 === 0 ? 14 : 7, b % 4 === 0);
			}
			if (b < 0) lastBeat = -1;
			// and it never stops scraping a little
			if (rnd() < dt * 38) spray(1 + Math.floor(rnd() * 3), false);
			for (const s of sparks) {
				s.life += dt;
				s.vy += 2300 * dt;
				s.x += s.vx * dt;
				s.y += s.vy * dt;
				if (s.y > GROUND) {
					s.y = GROUND;
					s.vy *= -0.35;
					s.vx *= 0.8;
				}
			}
			for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life > sparks[i].max) sparks.splice(i, 1);
		}

		/** the beat: from the song when it plays (the kicks you hear), else the same tempo on the clock */
		function beatNow(t: number) {
			const pos = musicPos();
			if (pos !== null) return beatAt(pos);
			const n = Math.floor(t / BEAT);
			return { n, phase: t / BEAT - n };
		}
		/** the beat curve: 1 right on the kick, falling off fast */
		function hit(b: { n: number; phase: number }) {
			if (b.n < 0) return 0;
			const heavy = b.n % 4 === 0 ? 1 : b.n % 2 === 0 ? 0.8 : 0.6;
			return Math.exp(-b.phase * 8) * heavy;
		}

		function draw(t: number) {
			const c = ctx!;
			c.setTransform(1, 0, 0, 1, 0, 0);
			c.fillStyle = '#060a0c';
			c.fillRect(0, 0, cv!.width, cv!.height);
			if (!road || !far || !car || !wheel || !endo || !carCtx || !carC) return;
			const bt = beatNow(t);
			const h = hit(bt);
			/** 0–1 over two beats (rings + the head's nod go half-time) */
			const two = bt.n < 0 ? 0 : (((bt.n % 2) + 2) % 2 + bt.phase) / 2;
			// a tiny camera thump on the beat + road buzz
			const shake = h * 2.2;
			const cx = Math.sin(t * 71) * 0.6 + Math.sin(t * 37) * shake * 0.5;
			const cy = Math.sin(t * 53) * 0.7 + shake;
			c.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + cx * sc), dpr * (oy + cy * sc));

			// --- sky
			// the tile is the 1920 × 640 picture + its mirror, drawn FAR_S times bigger
			const fh = 640 * FAR_S;
			const tileW = 2 * 1920 * FAR_S;
			for (let fx = -((t * FAR_V) % tileW); fx < SW; fx += tileW) c.drawImage(far.c, fx, FAR_TOP, tileW, fh);

			// --- road: the upper part lightens the sky (lamps + their cones), the lower part is solid
			const rw = road.w * ROAD_S;
			const rh = 640 * ROAD_S;
			const r0 = -((t * ROAD_V) % rw);
			c.globalCompositeOperation = 'lighten';
			for (let x = r0; x < SW; x += rw) c.drawImage(road.all, x, ROAD_TOP, rw + 1, rh);
			c.globalCompositeOperation = 'source-over';
			for (let x = r0; x < SW; x += rw) c.drawImage(road.low, x, ROAD_TOP, rw + 1, rh);

			// --- the car's shadow + the warm glow the sparks throw on the road
			const sh = c.createRadialGradient(CAR_X + CAR_W / 2, GROUND, 10, CAR_X + CAR_W / 2, GROUND, CAR_W * 0.6);
			sh.addColorStop(0, 'rgba(0,0,0,0.7)');
			sh.addColorStop(1, 'rgba(0,0,0,0)');
			c.save();
			c.translate(0, GROUND);
			c.scale(1, 0.07);
			c.translate(0, -GROUND);
			c.fillStyle = sh;
			c.fillRect(CAR_X - 80, GROUND - CAR_W, CAR_W + 160, CAR_W * 2);
			c.restore();
			c.globalCompositeOperation = 'lighter';
			const glow = c.createRadialGradient(CAR_X + 420, GROUND, 4, CAR_X + 420, GROUND, 420);
			glow.addColorStop(0, `rgba(255,150,50,${(0.16 + h * 0.22).toFixed(3)})`);
			glow.addColorStop(1, 'rgba(255,90,20,0)');
			c.save();
			c.translate(0, GROUND);
			c.scale(1, 0.12);
			c.translate(0, -GROUND);
			c.fillStyle = glow;
			c.fillRect(CAR_X - 100, GROUND - 420, 1040, 840);
			c.restore();
			c.globalCompositeOperation = 'source-over';

			// --- the bass ring leaving the boot
			const p = two;
			if (bt.n >= 0) {
				c.save();
				c.globalCompositeOperation = 'lighter';
				// two soft rings, like the air shaking off the sub in the boot
				for (const [d, a] of [
					[0, 0.16],
					[0.12, 0.09]
				]) {
					const pp = Math.max(0, p - d);
					c.strokeStyle = `rgba(255,190,120,${(a * (1 - pp)).toFixed(3)})`;
					c.lineWidth = 6 * (1 - pp) + 1;
					c.beginPath();
					c.ellipse(CAR_X + 70 * CAR_K, CAR_Y + 120 * CAR_K, 40 + pp * 260, 30 + pp * 170, 0, 0, Math.PI * 2);
					c.stroke();
				}
				c.restore();
			}

			// --- the car, lit on its own canvas
			const g = carCtx;
			const dip = h * 3.2 + Math.sin(t * 61) * 0.5; // picture px the body sinks on the beat
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.clearRect(0, 0, carC.width, carC.height);
			g.globalCompositeOperation = 'source-over';
			// body (and the painted wheels under it)
			g.drawImage(car, 0, dip);
			// Abscar behind the window: his skull, darkened by the tint, the eyes glowing through
			g.save();
			g.beginPath();
			WINDOW.forEach(([x, y], i) => (i ? g.lineTo(x, y + dip) : g.moveTo(x, y + dip)));
			g.closePath();
			g.clip();
			const nod = Math.sin(two * Math.PI * 2) * 0.05 - h * 0.06;
			const hx = 610;
			const hy = 118 + dip;
			g.translate(hx, hy);
			g.rotate(nod);
			const hs = 0.4;
			g.globalAlpha = 0.62;
			g.drawImage(endo, SKULL.x, SKULL.y, SKULL.w, SKULL.h, -SKULL.w * hs * 0.5, -SKULL.h * hs, SKULL.w * hs, SKULL.h * hs);
			g.globalAlpha = 1;
			// glass: tint + a cold reflection band
			g.rotate(-nod);
			g.translate(-hx, -hy);
			g.fillStyle = 'rgba(12,22,28,0.38)';
			g.fillRect(520, 20 + dip, 260, 110);
			const ref = g.createLinearGradient(540, 30 + dip, 640, 120 + dip);
			ref.addColorStop(0, 'rgba(180,210,220,0)');
			ref.addColorStop(0.45, 'rgba(180,210,220,0.10)');
			ref.addColorStop(0.55, 'rgba(180,210,220,0)');
			g.fillStyle = ref;
			g.fillRect(520, 20 + dip, 260, 110);
			// the red eyes through the glass
			g.globalCompositeOperation = 'lighter';
			const ex = hx + (EYE.x - SKULL.x - SKULL.w * 0.5) * hs;
			const ey = hy + (EYE.y - SKULL.y - SKULL.h) * hs;
			const eg = g.createRadialGradient(ex, ey, 0, ex, ey, 9);
			eg.addColorStop(0, `rgba(255,${(90 + h * 60) | 0},70,0.95)`);
			eg.addColorStop(1, 'rgba(255,20,10,0)');
			g.fillStyle = eg;
			g.fillRect(ex - 10, ey - 10, 20, 20);
			g.restore();
			// spinning wheels: the painted wheel turned, smeared by speed, only inside the arch lip
			for (const w of WHEELS) {
				g.save();
				g.beginPath();
				g.ellipse(w.x, w.y + dip * 0.3, RIM_RX + 7, RIM_RY + 6, 0, 0, Math.PI * 2);
				g.clip();
				g.beginPath();
				g.arc(w.arch.x, w.arch.y + dip, w.arch.r, 0, Math.PI * 2);
				g.clip();
				g.translate(w.x, w.y + dip * 0.3);
				g.scale(1, RIM_RY / RIM_RX);
				const spin = t * 38;
				const size = RIM_RX * 2 * (256 / 210);
				for (let k = 0; k < 4; k++) {
					g.save();
					g.rotate(spin + k * 0.05);
					g.globalAlpha = k ? 0.45 : 1;
					g.drawImage(wheel, -size / 2, -size / 2, size, size);
					g.restore();
				}
				// the wheel well's shade over the top of the rim
				const ws = g.createLinearGradient(0, -RIM_RX, 0, RIM_RX);
				ws.addColorStop(0, 'rgba(0,0,0,0.55)');
				ws.addColorStop(0.5, 'rgba(0,0,0,0.12)');
				ws.addColorStop(1, 'rgba(0,0,0,0.25)');
				g.fillStyle = ws;
				g.fillRect(-RIM_RX - 10, -RIM_RX - 10, RIM_RX * 2 + 20, RIM_RX * 2 + 20);
				g.restore();
			}
			// the street lights sweep over the car from the front to the back, one per lamp passing
			g.globalCompositeOperation = 'source-atop';
			const per = (road.w * ROAD_S) / ROAD_V;
			const q = (t % per) / per;
			const lx = PIC_W * 1.5 - q * PIC_W * 2.2;
			const lg = g.createLinearGradient(lx - 260, 0, lx + 260, 0);
			lg.addColorStop(0, 'rgba(255,160,70,0)');
			lg.addColorStop(0.5, 'rgba(255,170,80,0.32)');
			lg.addColorStop(1, 'rgba(255,160,70,0)');
			g.fillStyle = lg;
			g.fillRect(0, 0, PIC_W, PIC_H + 40);
			// the night grade: cooler and darker towards the bottom, light from the left
			const ng = g.createLinearGradient(0, 0, 0, PIC_H);
			ng.addColorStop(0, 'rgba(10,26,34,0.3)');
			ng.addColorStop(1, 'rgba(4,10,14,0.62)');
			g.fillStyle = ng;
			g.fillRect(0, 0, PIC_W, PIC_H + 40);
			const lr = g.createLinearGradient(0, 0, PIC_W, 0);
			lr.addColorStop(0, 'rgba(255,190,120,0.06)');
			lr.addColorStop(1, 'rgba(0,0,0,0.12)');
			g.fillStyle = lr;
			g.fillRect(0, 0, PIC_W, PIC_H + 40);
			g.globalCompositeOperation = 'source-over';
			c.drawImage(carC, CAR_X, CAR_Y, PIC_W * CAR_K, (PIC_H + 40) * CAR_K);

			// --- the car's own lights: a headlight beam on the road ahead, the tail light's red glow behind
			c.globalCompositeOperation = 'lighter';
			const lyD = dip * CAR_K;
			const hlx = CAR_X + HEAD.x * CAR_K;
			const hly = CAR_Y + HEAD.y * CAR_K + lyD;
			const beam = c.createLinearGradient(hlx, 0, hlx + 520, 0);
			beam.addColorStop(0, 'rgba(255,236,200,0.34)');
			beam.addColorStop(1, 'rgba(255,236,200,0)');
			c.fillStyle = beam;
			c.beginPath();
			c.moveTo(hlx, hly - 4);
			c.lineTo(hlx + 520, GROUND - 70);
			c.lineTo(hlx + 520, GROUND + 6);
			c.lineTo(hlx, hly + 6);
			c.closePath();
			c.fill();
			const hg = c.createRadialGradient(hlx, hly, 0, hlx, hly, 26);
			hg.addColorStop(0, 'rgba(255,245,220,0.9)');
			hg.addColorStop(1, 'rgba(255,220,160,0)');
			c.fillStyle = hg;
			c.fillRect(hlx - 26, hly - 26, 52, 52);
			const tlx = CAR_X + TAIL.x * CAR_K;
			const tly = CAR_Y + TAIL.y * CAR_K + lyD;
			const tg = c.createRadialGradient(tlx, tly, 0, tlx, tly, 70);
			tg.addColorStop(0, `rgba(255,40,30,${(0.45 + h * 0.15).toFixed(3)})`);
			tg.addColorStop(1, 'rgba(255,20,10,0)');
			c.fillStyle = tg;
			c.fillRect(tlx - 70, tly - 70, 140, 140);
			c.globalCompositeOperation = 'source-over';

			// --- sparks: hot streaks, added light
			c.globalCompositeOperation = 'lighter';
			c.lineCap = 'round';
			for (const s of sparks) {
				const a = 1 - s.life / s.max;
				const len = 0.016;
				c.strokeStyle = s.hot > 0.7 ? `rgba(255,250,220,${a.toFixed(3)})` : `rgba(255,${(150 + s.hot * 80) | 0},60,${a.toFixed(3)})`;
				c.lineWidth = 1.4 + a * 2;
				c.beginPath();
				c.moveTo(s.x, s.y);
				c.lineTo(s.x - s.vx * len, s.y - s.vy * len);
				c.stroke();
				// the spark's hot head
				c.fillStyle = `rgba(255,200,120,${(a * 0.22).toFixed(3)})`;
				c.beginPath();
				c.arc(s.x, s.y, 1.5 + a * 1.8, 0, Math.PI * 2);
				c.fill();
			}
			// a flat hot spot on the road under each place that drags
			for (const z of SCRAPE) {
				const zx = CAR_X + ((z.x0 + z.x1) / 2) * CAR_K;
				const zy = CAR_Y + z.y * CAR_K;
				const zg = c.createRadialGradient(zx, zy, 0, zx, zy, 80);
				zg.addColorStop(0, `rgba(255,210,140,${(0.3 + h * 0.5).toFixed(3)})`);
				zg.addColorStop(0.3, `rgba(255,140,50,${(0.12 + h * 0.2).toFixed(3)})`);
				zg.addColorStop(1, 'rgba(255,120,40,0)');
				c.save();
				c.translate(zx, zy);
				c.scale(1.6, 0.3);
				c.translate(-zx, -zy);
				c.fillStyle = zg;
				c.fillRect(zx - 80, zy - 80, 160, 160);
				c.restore();
			}
			c.globalCompositeOperation = 'source-over';

			// --- now and then a lamp post whips past in front (dark, smeared)
			const pp = 3.7;
			const pq = (t % pp) / pp;
			if (pq < 0.18) {
				const px = SW + 200 - (pq / 0.18) * (SW + 600);
				const pg = c.createLinearGradient(px - 90, 0, px + 90, 0);
				pg.addColorStop(0, 'rgba(4,6,7,0)');
				pg.addColorStop(0.5, 'rgba(4,6,7,0.8)');
				pg.addColorStop(1, 'rgba(4,6,7,0)');
				c.fillStyle = pg;
				c.fillRect(px - 90, 0, 180, SH);
			}

			// --- letterbox bars
			c.fillStyle = '#000';
			c.fillRect(-200, -200, SW + 400, BAR + 200);
			c.fillRect(-200, SH - BAR, SW + 400, BAR + 200);
		}

		function kick() {
			if (still) {
				draw(4.2);
				return;
			}
			if (!raf && !dead && running && awake()) {
				last = 0;
				raf = requestAnimationFrame(frame);
			}
		}
		const onVis = () => kick();
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		const onMq = () => {
			still = mq.matches;
			kick();
		};
		resize();
		const ro = new ResizeObserver(() => {
			resize();
			if (!raf) draw(last ? (performance.now() - t0) / 1000 : 4.2);
		});
		ro.observe(cv);
		document.addEventListener('visibilitychange', onVis);
		mq.addEventListener('change', onMq);
		kickRef = kick;
		return () => {
			dead = true;
			if (raf) cancelAnimationFrame(raf);
			ro.disconnect();
			document.removeEventListener('visibilitychange', onVis);
			mq.removeEventListener('change', onMq);
			kickRef = null;
		};
	});

	let kickRef: (() => void) | null = null;
	$effect(() => {
		if (running) kickRef?.();
	});
</script>

<canvas class="td" bind:this={canvas} aria-hidden="true"></canvas>

<style>
	.td {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		pointer-events: none;
	}
</style>

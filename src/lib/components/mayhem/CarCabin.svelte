<!--
	Inside Fasen for a few seconds (2026-12-03, the user: "ta exakt min operator o sätt honom i bilen, ha fönstren
	genomskinliga så du kan göra så bilen rör sig o ha en liten video spelandes när han dunkar musik … zooma in i bilen
	där det dunkas o han tar sista blosset på en holk innan han gasar upp o vevar upp rutan").
	Part of a drive's cutscene (MadnessTrip): the title's side shot zooms into the driver's window, then this.
	All pictures are GPT's (order in ritningar/till-designer/42-bil-insida), cut from magenta (assets/mayhem/kupe):
	- `stad.webp`: the rainy city smeared by speed, rolling past behind the windows (mirrored so it never shows a seam);
	- `kupe.webp`: the V70's cabin from the passenger seat: the USER'S OWN picture (2026-12-08, STILKIT 6-fasen-inredning),
	  graded to night and its glass cut out by hand (.claude/testing/bil-insida/egen-glas.js + natt-prov.js), never repainted;
	- `abscar-1..3.webp`: Abscar in three poses (the drag, also used as the opening; blowing it out; leaning in to go),
	  laid into the seat; a second copy of the cabin's foreground (passenger seat edge, armrest, cup holders, console,
	  the centre stack) goes over him so he sits IN the seat; his hands are painted gripping the wheel.
	The code only adds light, smoke movement and timing: the bass (the title song's kicks, as TitleDrive), the
	radio's glow, the ember, the smoke from GPT's smoke picture, the driver's window glass rising, and the rev.
-->
<script module lang="ts">
	import stadUrl from '#lib/assets/mayhem/kupe/stad.webp';
	import kupeUrl from '#lib/assets/mayhem/kupe/kupe.webp';
	import pose1Url from '#lib/assets/mayhem/kupe/abscar-1.webp';
	import pose2Url from '#lib/assets/mayhem/kupe/abscar-2.webp';
	import pose3Url from '#lib/assets/mayhem/kupe/abscar-3.webp';
	import smokeUrl from '#lib/assets/mayhem/charselect/smoke.webp';

	/** how long the scene in the cabin runs (the drive's cutscene waits this long before the camera whips out) */
	export const CABIN_MS = 4300;

	// pose 0 uses the drag picture too (2026-12-08: GPT's own pose 0 had a holk in his teeth AND one in his hand)
	const URLS = [stadUrl, kupeUrl, pose1Url, pose1Url, pose2Url, pose3Url, smokeUrl];
	let loading: Promise<HTMLImageElement[]> | null = null;
	/** start loading the pictures (the trip calls this as it opens, so they're there when the cutscene gets here) */
	export function preloadCabin(): Promise<HTMLImageElement[]> {
		if (!loading)
			loading = Promise.all(
				URLS.map(
					(src) =>
						new Promise<HTMLImageElement>((ok, fail) => {
							const i = new Image();
							i.decoding = 'async';
							i.onload = () => ok(i);
							i.onerror = fail;
							i.src = src;
						})
				)
			);
		return loading;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { BEAT, beatAt } from '#lib/mayhem/titleTrack.ts';
	import { musicPos } from '#lib/mayhem/titleMusic.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';

	let { sfx }: { sfx: MayhemSound } = $props();
	let canvas: HTMLCanvasElement | undefined = $state();

	/* ---------- the frame: GPT's pictures are 1672 × 941, everything below is in their pixels ---------- */
	const FW = 1672;
	const FH = 941;
	/** where each pose sits in the frame (left, top, drawn width): GPT painted them in the cabin's own frame
	 *  (2026-12-08 repaint: his game parts, the new interior), so these are the boxes cut.mjs printed */
	const POSES = [
		{ x: 353, y: 100, w: 890 },
		{ x: 353, y: 100, w: 890 },
		{ x: 320, y: 91, w: 926 },
		{ x: 489, y: 90, w: 775 }
	];
	/** the timeline (seconds): holk in his teeth, the last drag, blowing it out, leaning in; the glass; the rev */
	const T_DRAG = 0.4;
	const T_BLOW = 1.4;
	const T_GO = 2.45;
	const T_GLASS = [2.55, 3.4];
	const T_REV = 2.9;
	const FADE = 0.18;
	/** the ember: in his teeth (pose 0) and at his lips on the last drag (pose 1); his mouth as he blows (pose 2) */
	const EMBER0 = { x: 668, y: 287 };
	const EMBER1 = { x: 668, y: 287 };
	const MOUTH2 = { x: 575, y: 222 };
	/** the radio screen (2026-12-08: no subwoofer any more, the new interior has none) */
	const RADIO = { x: 1427, y: 565 };
	/** the driver's door window opening (the glass rises into it) */
	const WIN: [number, number][] = [
		[524, 55],
		[543, 51],
		[657, 55],
		[713, 62],
		[770, 70],
		[827, 80],
		[884, 96],
		[912, 104],
		[1013, 136],
		[1161, 222],
		[1200, 243],
		[1234, 258],
		[1279, 282],
		[1279, 300],
		[1261, 336],
		[1115, 334],
		[618, 321],
		[598, 272],
		[576, 216],
		[555, 160],
		[533, 104]
	];
	/** the parts of the cabin in front of him: the armrest, the cup holders, the console with the gear lever, the centre stack
	 *  so his hips sit down in the seat behind the armrest, not on it */
	const CONSOLE: [number, number][] = [
		[0, 941],
		[0, 430],
		[228, 432],
		[262, 468],
		[300, 518],
		[338, 562],
		[372, 602],
		[410, 640],
		[437, 652],
		[470, 636],
		[560, 628],
		[650, 632],
		[708, 644],
		[730, 662],
		[738, 697],
		[800, 712],
		[880, 734],
		[960, 760],
		[1000, 768],
		[1112, 766],
		[1118, 760],
		[1119, 740],
		[1112, 708],
		[1106, 692],
		[1100, 676],
		[1097, 656],
		[1100, 640],
		[1112, 630],
		[1130, 624],
		[1146, 627],
		[1158, 638],
		[1164, 652],
		[1161, 670],
		[1158, 686],
		[1156, 700],
		[1152, 738],
		[1160, 760],
		[1166, 767],
		[1186, 768],
		[1240, 768],
		[1262, 742],
		[1290, 700],
		[1312, 650],
		[1335, 600],
		[1360, 555],
		[1385, 520],
		[1672, 520],
		[1672, 941]
	];

	type Puff = { x: number; y: number; vx: number; vy: number; s: number; grow: number; life: number; max: number; a: number; rot: number };

	onMount(() => {
		const cv = canvas!;
		const ctx = cv.getContext('2d')!;
		let imgs: HTMLImageElement[] | null = null;
		let fg: HTMLCanvasElement | null = null;
		let night: HTMLCanvasElement[] | null = null;
		let smoke: HTMLCanvasElement | null = null;
		let raf = 0;
		let start = 0;
		let last = 0;
		let W = 0;
		let H = 0;
		let dpr = 1;
		let alive = true;
		const puffs: Puff[] = [];
		let seed = 11;
		const rnd = () => {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
		const fired = new Set<string>();

		function resize() {
			dpr = Math.min(1.5, window.devicePixelRatio || 1);
			W = cv.clientWidth;
			H = cv.clientHeight;
			cv.width = Math.max(1, Math.round(W * dpr));
			cv.height = Math.max(1, Math.round(H * dpr));
		}
		const ro = new ResizeObserver(resize);
		ro.observe(cv);
		resize();

		function poly(g: CanvasRenderingContext2D, pts: [number, number][]) {
			g.beginPath();
			pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
			g.closePath();
		}

		preloadCabin()
			.then((list) => {
				if (!alive) return;
				imgs = list;
				const kupe = list[1];
				// Abscar in the night cabin light (2026-12-08, the user: "mörka ner operatorn också"): each pose baked once
				// in the frame, multiplied down like the cabin picture (a touch lighter, so his steel still reads)
				night = POSES.map((p, i) => {
					const img = list[2 + i];
					const ph = (p.w / img.naturalWidth) * img.naturalHeight;
					const nc = document.createElement('canvas');
					nc.width = FW;
					nc.height = FH;
					const n = nc.getContext('2d')!;
					n.drawImage(img, p.x, p.y, p.w, ph);
					n.globalCompositeOperation = 'multiply';
					const lg = n.createLinearGradient(0, 0, FW, 0);
					lg.addColorStop(0, 'rgb(170,140,126)');
					lg.addColorStop(0.45, 'rgb(124,120,128)');
					lg.addColorStop(1, 'rgb(90,106,122)');
					n.fillStyle = lg;
					n.fillRect(0, 0, FW, FH);
					const vg = n.createLinearGradient(0, 0, 0, FH);
					vg.addColorStop(0, 'rgb(170,178,190)');
					vg.addColorStop(0.5, 'rgb(255,255,255)');
					vg.addColorStop(1, 'rgb(200,200,210)');
					n.fillStyle = vg;
					n.fillRect(0, 0, FW, FH);
					n.globalCompositeOperation = 'destination-in';
					n.drawImage(img, p.x, p.y, p.w, ph);
					return nc;
				});
				// the cabin parts that go over his legs, baked once
				fg = document.createElement('canvas');
				fg.width = FW;
				fg.height = FH;
				const f = fg.getContext('2d')!;
				f.fillStyle = '#fff';
				poly(f, CONSOLE);
				f.fill();
				f.globalCompositeOperation = 'source-in';
				f.drawImage(kupe, 0, 0, FW, FH);
				// the smoke picture was cut from magenta: greyed so no pink stays in the wisps
				const sm = list[6];
				smoke = document.createElement('canvas');
				smoke.width = sm.naturalWidth;
				smoke.height = sm.naturalHeight;
				const s = smoke.getContext('2d')!;
				s.filter = 'grayscale(1) brightness(1.15)';
				s.drawImage(sm, 0, 0);
				start = performance.now();
				last = start;
				raf = requestAnimationFrame(frame);
			})
			.catch(() => {});

		function beatNow(t: number) {
			const pos = musicPos();
			if (pos !== null) return beatAt(pos);
			const n = Math.floor(t / BEAT);
			return { n, phase: t / BEAT - n };
		}
		function hit(b: { n: number; phase: number }) {
			if (b.n < 0) return 0;
			const heavy = b.n % 4 === 0 ? 1 : b.n % 2 === 0 ? 0.8 : 0.6;
			return Math.exp(-b.phase * 8) * heavy;
		}
		const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

		function once(id: string, at: number, t: number, fn: () => void) {
			if (t >= at && !fired.has(id)) {
				fired.add(id);
				fn();
			}
		}
		function puff(x: number, y: number, big: boolean) {
			puffs.push({
				x,
				y,
				// blown out: shoots forward and up off his jaw, slows and spreads into the cabin
				vx: big ? 220 + rnd() * 220 : 8 + rnd() * 18,
				vy: big ? -60 - rnd() * 90 : -30 - rnd() * 25,
				s: big ? 30 + rnd() * 24 : 26 + rnd() * 16,
				grow: big ? 150 + rnd() * 110 : 40 + rnd() * 20,
				life: 0,
				max: big ? 2.4 + rnd() * 1.4 : 1.6 + rnd() * 0.8,
				a: big ? 0.16 + rnd() * 0.1 : 0.28 + rnd() * 0.12,
				rot: (rnd() - 0.5) * (big ? 1.6 : 0.6)
			});
		}

		let stripX = 0;
		let wisp = 0;
		let blowAcc = 0;
		function frame(now: number) {
			if (!alive) return;
			raf = requestAnimationFrame(frame);
			if (document.visibilityState !== 'visible') {
				last = now;
				return;
			}
			const dt = Math.min(0.05, (now - last) / 1000);
			last = now;
			const t = (now - start) / 1000;
			const b = beatNow(t);
			const h = hit(b);

			once('drag', T_DRAG, t, () => sfx.play({ t: 'sfx', k: 'rok-in' }));
			once('blow', T_BLOW, t, () => {
				sfx.play({ t: 'sfx', k: 'rok-storpuff' });
			});
			// the long exhale: a stream of smoke out of his open jaw for most of a second
			if (t >= T_BLOW && t < T_BLOW + 0.8) {
				blowAcc += dt;
				while (blowAcc > 0.035) {
					blowAcc -= 0.035;
					puff(MOUTH2.x + rnd() * 14, MOUTH2.y + (rnd() - 0.5) * 16, true);
				}
			}
			once('glass', T_GLASS[0], t, () => sfx.play({ t: 'sfx', k: 'kupe-ruta' }));
			once('rev', T_REV, t, () => sfx.play({ t: 'sfx', k: 'kupe-gas' }));

			// the city rolls past: motorway pace, and it surges when he floors it
			const rev = ease((t - T_REV) / 0.9);
			stripX += (900 + 2600 * rev) * dt;

			// thin wisps off the ember while it's in his teeth
			if (t < T_DRAG) {
				wisp += dt;
				if (wisp > 0.16) {
					wisp = 0;
					puff(EMBER0.x + 4, EMBER0.y - 4, false);
				}
			}
			for (const p of puffs) {
				p.life += dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.vx *= 1 - 0.9 * dt;
				p.vy *= 1 - 0.6 * dt;
				p.s += p.grow * dt;
				// the smoke trails back when the car takes off
				if (t > T_REV) p.x -= 260 * rev * dt;
			}
			for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].life > puffs[i].max) puffs.splice(i, 1);

			draw(t, h, rev);
		}

		function draw(t: number, h: number, rev: number) {
			if (!imgs || !fg || !smoke) return;
			const [stad, kupe] = imgs;
			const c = ctx;
			c.setTransform(1, 0, 0, 1, 0, 0);
			c.fillStyle = '#05080a';
			c.fillRect(0, 0, cv.width, cv.height);

			// cover the window with the frame, the camera easing in from the zoom, the bass and the rev shaking it
			const sc = Math.max(W / FW, H / FH) * dpr;
			const arrive = 1 + 0.14 * (1 - ease(t / 0.6));
			const pump = 1 + 0.01 * h;
			const zoom = 1.025 * arrive * pump * (1 + 0.035 * rev);
			const shake = (Math.sin(t * 71) + Math.sin(t * 43)) * (1.5 * h + 5 * rev * (1 - ease((t - T_REV - 0.6) / 0.8)));
			const fx = 640;
			const fy = 430;
			// cover-fit about the frame's middle, then zoom about Abscar
			c.translate(cv.width / 2, cv.height / 2);
			c.scale(sc, sc);
			c.translate(fx - FW / 2 + shake * 0.4, fy - FH / 2 + shake);
			c.scale(zoom, zoom);
			c.translate(-fx, -fy);

			// the city behind the glass (the strip is drawn bigger than the frame so the shake never shows an edge)
			const sw = FW * 1.1;
			const shh = FH * 1.1;
			const off = stripX % (sw * 2);
			for (let k = -1; k < 3; k++) {
				const x = k * sw - off - FW * 0.05;
				const mir = ((k % 2) + 2) % 2 === 1;
				c.save();
				if (mir) {
					c.translate(x + sw, -FH * 0.05);
					c.scale(-1, 1);
					c.drawImage(stad, 0, 0, sw, shh);
				} else c.drawImage(stad, x, -FH * 0.05, sw, shh);
				c.restore();
			}
			// streaks of street light sweeping across the windows now and then (light only)
			c.save();
			c.globalCompositeOperation = 'lighter';
			const sweep = ((t * (0.55 + 1.2 * rev)) % 1) * (FW + 900) - 450;
			const sg = c.createLinearGradient(FW - sweep - 260, 0, FW - sweep + 260, 0);
			sg.addColorStop(0, 'rgba(255,150,60,0)');
			sg.addColorStop(0.5, 'rgba(255,150,60,0.18)');
			sg.addColorStop(1, 'rgba(255,150,60,0)');
			c.fillStyle = sg;
			c.fillRect(0, 0, FW, 400);
			c.restore();

			// the cabin, with the bass in it: everything dips a hair on the kick
			const dip = h * 3;
			c.drawImage(kupe, 0, dip, FW, FH);

			// the radio screen glows a little on the kicks
			c.save();
			c.globalCompositeOperation = 'lighter';
			const rad = c.createRadialGradient(RADIO.x, RADIO.y + dip, 2, RADIO.x, RADIO.y + dip, 90);
			rad.addColorStop(0, `rgba(255,190,120,${0.08 + 0.2 * h})`);
			rad.addColorStop(1, 'rgba(255,170,100,0)');
			c.fillStyle = rad;
			c.fillRect(RADIO.x - 100, RADIO.y - 100 + dip, 200, 200);
			c.restore();

			// Abscar: the pose for this moment, the one before it fading out; nodding to the kick
			const at = t < T_DRAG ? 0 : t < T_BLOW ? 1 : t < T_GO ? 2 : 3;
			const since = t - [0, T_DRAG, T_BLOW, T_GO][at];
			const nod = (at === 0 || at === 3 ? 1 : 0.4) * h;
			const drawPose = (i: number, a: number) => {
				const p = POSES[i];
				const img = imgs![2 + i];
				const ph = (p.w / img.naturalWidth) * img.naturalHeight;
				c.save();
				c.globalAlpha = a;
				// the nod: the whole body rocks a little about his hips in the seat
				c.translate(600, 780 + dip);
				c.rotate(nod * 0.012);
				c.translate(-600, -780 + nod * 3);
				if (night) c.drawImage(night[i], 0, 0);
				else c.drawImage(img, p.x, p.y, p.w, ph);
				c.restore();
			};
			if (at > 0 && since < FADE) drawPose(at - 1, 1);
			drawPose(at, at > 0 ? Math.min(1, since / FADE) : 1);

			// the ember: glowing in his teeth, flaring on the last drag
			c.save();
			c.globalCompositeOperation = 'lighter';
			const ember = at === 0 ? EMBER0 : at === 1 ? EMBER1 : null;
			if (ember) {
				const flare = at === 1 ? 0.6 + 0.9 * ease(since / 0.8) : 0.45 + 0.15 * Math.sin(t * 9);
				const eg = c.createRadialGradient(ember.x, ember.y + dip, 1, ember.x, ember.y + dip, 26 + 30 * flare);
				eg.addColorStop(0, `rgba(255,170,70,${0.55 * flare})`);
				eg.addColorStop(0.4, `rgba(255,90,30,${0.25 * flare})`);
				eg.addColorStop(1, 'rgba(255,60,20,0)');
				c.fillStyle = eg;
				c.fillRect(ember.x - 70, ember.y - 70 + dip, 140, 140);
			}
			c.restore();

			// the armrest, console and centre stack, in front of him
			c.drawImage(fg, 0, dip, FW, FH);

			// smoke
			c.save();
			c.globalCompositeOperation = 'screen';
			for (const p of puffs) {
				const k = p.life / p.max;
				const a = p.a * Math.min(1, p.life / 0.25) * (1 - k) * (1 - k * 0.3);
				if (a <= 0.01) continue;
				c.globalAlpha = a;
				c.save();
				c.translate(p.x, p.y + dip);
				c.rotate(p.rot);
				const w = p.s * 2.4;
				const hh = p.s;
				c.drawImage(smoke, -w / 2, -hh / 2, w, hh);
				c.restore();
			}
			c.restore();

			// the driver's window glass winds up into its opening
			const g = ease((t - T_GLASS[0]) / (T_GLASS[1] - T_GLASS[0]));
			if (g > 0) {
				const top = 334 - (334 - 40) * g;
				c.save();
				poly(c, WIN.map(([x, y]) => [x, y + dip] as [number, number]));
				c.clip();
				c.fillStyle = 'rgba(12,26,32,0.32)';
				c.fillRect(500, top + dip, 790, 340);
				const rg = c.createLinearGradient(560, top + dip, 820, top + 300 + dip);
				rg.addColorStop(0, 'rgba(190,220,230,0)');
				rg.addColorStop(0.45, 'rgba(190,220,230,0.16)');
				rg.addColorStop(0.55, 'rgba(190,220,230,0.03)');
				rg.addColorStop(1, 'rgba(190,220,230,0)');
				c.fillStyle = rg;
				c.fillRect(500, top + dip, 790, 340);
				// the glass's top edge catching the light
				c.fillStyle = 'rgba(230,240,245,0.35)';
				c.fillRect(500, top + dip, 790, 2.5);
				c.restore();
			}

			// the war-film letterbox
			c.setTransform(1, 0, 0, 1, 0, 0);
			const bar = Math.round(cv.height * 0.065);
			c.fillStyle = '#000';
			c.fillRect(0, 0, cv.width, bar);
			c.fillRect(0, cv.height - bar, cv.width, bar);
		}

		return () => {
			alive = false;
			cancelAnimationFrame(raf);
			ro.disconnect();
		};
	});
</script>

<canvas bind:this={canvas} class="cab" aria-hidden="true"></canvas>

<style>
	.cab {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
</style>

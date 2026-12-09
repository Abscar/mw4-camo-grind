<!--
	Abscars Madness: inside Skeddbar, walked like the HQ (2026-12-03, the user: "den ska fungera likadant som HQ. man ser
	från sidan o går inne i baren", "inte bara en bild på en bar som den är nu"). barWalk.ts = the rules; this draws the
	GPT painting (assets/mayhem/skeddbar/bar.webp) with your operator walking in it. Walk (A/D), jump and double jump
	(Space), dash (C), drop off the counter (S), use the door / the machine (E or Enter, or tap the prompt). Tap anywhere
	to walk there; tap the machine or the door to walk to it and use it. Esc is the parent's (MadnessSkeddbar).
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { BAR_NO_INPUT, BAR_PIC, BAR_SPOTS, BAR_VIEW_H, BAR_W, BarWalk, type BarEvent, type BarInput, type BarSpot } from '#lib/mayhem/barWalk.ts';
	import { keyLabel, keyMap, type Keys } from '#lib/mayhem/controls.ts';
	import { paintBuilt } from '#lib/mayhem/gymArt.ts';
	import { filmGrade, filmGrain } from '#lib/mayhem/render.ts';
	import { sway } from '#lib/mayhem/barDrinks.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import { mayhemText as M, BAR_WALK_TEXT as T } from '#lib/i18n/mayhem.ts';
	import barPic from '#lib/assets/mayhem/skeddbar/bar.webp';

	let {
		active = true,
		look,
		grow = 0,
		keys,
		touchy = false,
		startAt,
		buzz,
		onuse,
		onsound
	}: {
		active?: boolean;
		look: Look;
		/** how built up the operator looks (the gym, 0 … 1) */
		grow?: number;
		keys: Keys;
		touchy?: boolean;
		/** where you stand when you come in (back from the machine: in front of it) */
		startAt?: number;
		/** how tipsy you are right now (barDrinks.ts): the bar sways with it */
		buzz?: () => number;
		/** the door (out to the car) or Abscar's Fortune */
		onuse: (s: BarSpot) => void;
		onsound?: (e: BarEvent) => void;
	} = $props();

	const walker = new BarWalk(untrack(() => startAt));
	if (untrack(() => startAt) !== undefined) walker.facing = -1;
	const keymap = $derived(keyMap(keys));
	const pickLabel = $derived(keyLabel(keys.pick[0] || keys.pick[1]));
	const SPOT_NAME: Record<BarSpot, string> = { door: T.door, seat: T.seat, fortune: T.fortune };

	let near = $state<BarSpot | null>(null);
	let box: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let w = $state(960);
	let h = $state(540);
	const viewW = $derived(Math.min(BAR_W, (BAR_VIEW_H * w) / Math.max(1, h)));
	let camX = $state(0);
	const cam = { x: 0 };
	let reduce = false;
	const input: BarInput = { ...BAR_NO_INPUT };

	/** the painting, decoded once into a bitmap (a big <img> can be thrown out of memory and blink empty for a frame) */
	let pic: CanvasImageSource | null = null;
	let raf = 0;
	let last = 0;

	function camTarget() {
		return BAR_W <= viewW ? (BAR_W - viewW) / 2 : Math.max(0, Math.min(BAR_W - viewW, walker.x - viewW / 2));
	}

	function frame(now: number) {
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
		last = now;
		walker.step(dt, active ? input : BAR_NO_INPUT);
		for (const e of walker.events) {
			if (e.t === 'arrive') onuse(e.spot);
			else onsound?.(e);
		}
		const k = reduce ? 1 : Math.min(1, dt * 6);
		cam.x += (camTarget() - cam.x) * k;
		camX = cam.x;
		const n = walker.near();
		if (n !== near) near = n;
		draw();
		raf = requestAnimationFrame(frame);
	}

	function draw() {
		const c = canvas?.getContext('2d');
		if (!c || !canvas) return;
		const pw = canvas.width;
		const ph = canvas.height;
		const s = pw / viewW;
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.fillStyle = '#0b0807';
		c.fillRect(0, 0, pw, ph);
		c.setTransform(s, 0, 0, s, -cam.x * s, 0);
		// a drink or two: the whole room rolls and drifts a little round the middle of the screen (zoomed in so no edge shows)
		const b = buzz?.() ?? 0;
		if (b > 0 && !reduce) {
			const sw = sway(b, walker.t);
			c.setTransform(1, 0, 0, 1, pw / 2, ph / 2);
			c.rotate(sw.roll);
			const z = 1 + Math.min(0.08, b * 0.012);
			c.scale(s * z, s * z);
			c.translate(-cam.x - viewW / 2 + sw.dx, -BAR_VIEW_H / 2 + sw.dy);
		}
		c.imageSmoothingQuality = 'high';
		if (pic) c.drawImage(pic, 0, 0, BAR_W, BAR_PIC.h);
		// a soft contact shadow, nudged right (away from the light on the left), like the HQ's
		c.save();
		c.translate(walker.x + 3, walker.y);
		c.scale(1, 0.25);
		const sh = c.createRadialGradient(0, 0, 0, 0, 0, 20);
		sh.addColorStop(0, 'rgba(10,8,6,0.55)');
		sh.addColorStop(1, 'rgba(10,8,6,0)');
		c.fillStyle = sh;
		c.beginPath();
		c.arc(0, 0, 20, 0, Math.PI * 2);
		c.fill();
		c.restore();
		const aim = 0.55;
		paintBuilt(
			c,
			look,
			walker.x,
			walker.y,
			1,
			{ facing: walker.facing, aim: walker.facing > 0 ? aim : Math.PI - aim, walk: walker.walk, onGround: walker.onGround, vx: walker.vx, recoil: 0, gun: null, punch: 0, t: walker.t, hang: true },
			7,
			null,
			grow
		);
		c.setTransform(1, 0, 0, 1, 0, 0);
		filmGrade(c, pw, ph);
		filmGrain(c, pw, ph, !reduce);
	}

	function resize() {
		if (!box || !canvas) return;
		const r = box.getBoundingClientRect();
		w = Math.max(100, r.width);
		h = Math.max(60, r.height);
		const d = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(w * d);
		canvas.height = Math.round(h * d);
		cam.x = camTarget();
		draw();
	}

	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const img = new Image();
		img.onload = () => {
			pic = img;
			if (typeof createImageBitmap === 'function')
				createImageBitmap(img)
					.then((bm) => (pic = bm))
					.catch(() => {});
		};
		img.src = barPic;
		const ro = new ResizeObserver(resize);
		if (box) ro.observe(box);
		resize();
		raf = requestAnimationFrame(frame);
		// for the check scripts (read only)
		(window as unknown as { __bar: BarWalk; __barIn: BarInput }).__bar = walker;
		(window as unknown as { __barIn: BarInput }).__barIn = input;
		return () => {
			cancelAnimationFrame(raf);
			ro.disconnect();
		};
	});

	// ---------- input ----------
	function typing(e: Event) {
		const el = e.target as HTMLElement | null;
		return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
	}
	function use() {
		const n = walker.near();
		if (n) onuse(n);
	}
	function keydown(e: KeyboardEvent) {
		if (!active || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
		const a = keymap.get(e.code);
		if (e.code === 'Enter' || a === 'pick') {
			if (e.repeat) return;
			e.preventDefault();
			use();
			return;
		}
		if (a === 'left' || a === 'right' || a === 'jump' || a === 'down' || a === 'dash') {
			e.preventDefault();
			input[a] = true;
		}
	}
	function keyup(e: KeyboardEvent) {
		const a = keymap.get(e.code);
		if (a === 'left' || a === 'right' || a === 'jump' || a === 'down' || a === 'dash') input[a] = false;
	}
	$effect(() => {
		if (!active) untrack(() => Object.assign(input, BAR_NO_INPUT));
	});

	/** tap / click: walk there (the door or the machine: walk to it and use it) */
	function tap(e: PointerEvent) {
		if (!active || !box || (e.target as HTMLElement).closest('button')) return;
		const r = box.getBoundingClientRect();
		const wx = cam.x + ((e.clientX - r.left) / r.width) * viewW;
		const s = BAR_SPOTS.filter((q) => Math.abs(q.x - wx) < q.hit).sort((a, b) => Math.abs(a.x - wx) - Math.abs(b.x - wx))[0];
		if (s) {
			if (walker.near() === s.id) onuse(s.id);
			else walker.walkTo(s.x, s.id);
		} else walker.walkTo(wx);
	}

	function hold(k: keyof BarInput) {
		return {
			onpointerdown: (e: PointerEvent) => {
				e.preventDefault();
				e.stopPropagation();
				input[k] = true;
			},
			onpointerup: () => (input[k] = false),
			onpointercancel: () => (input[k] = false),
			onpointerleave: () => (input[k] = false)
		};
	}

	/** where the "use" prompt sits on screen (% of the box): over the spot, at its own height */
	const promptAt = $derived.by(() => {
		if (!near) return null;
		const s = BAR_SPOTS.find((q) => q.id === near)!;
		return { left: ((s.x - camX) / viewW) * 100, top: (s.tagY / BAR_VIEW_H) * 100 };
	});
</script>

<svelte:window onkeydown={keydown} onkeyup={keyup} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="bw" bind:this={box} onpointerdown={tap}>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	<p class="bw-name font-head" aria-hidden="true"><small>{T.where}</small><span>Skeddbar</span></p>

	{#if near && promptAt}
		<button type="button" class="bw-use" style:left="{promptAt.left}%" style:top="{promptAt.top}%" onclick={use}>
			{#if !touchy}<kbd>{pickLabel}</kbd>{/if}{SPOT_NAME[near]}
		</button>
	{/if}

	{#if touchy}
		<div class="bw-touch">
			<div class="bw-pad">
				<button type="button" class="bw-tb" aria-label={M.touch.left} {...hold('left')}>◀</button>
				<button type="button" class="bw-tb" aria-label={M.touch.right} {...hold('right')}>▶</button>
			</div>
			<div class="bw-pad">
				<button type="button" class="bw-tb" aria-label={M.hq.down} {...hold('down')}>▼</button>
				<button type="button" class="bw-tb" aria-label={M.touch.jump} {...hold('jump')}>▲</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.bw {
		position: absolute;
		inset: 0;
		cursor: pointer;
		touch-action: manipulation;
		overflow: hidden;
		background: #0b0807;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	/* the place's name, top left, like a room banner in the HQ (it stays: the bar is one room) */
	.bw-name {
		position: absolute;
		left: 18px;
		top: 14px;
		display: grid;
		margin: 0;
		color: #ece4d0;
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.85);
		pointer-events: none;
		animation: bw-name 3.6s ease-out both;
	}
	.bw-name small {
		font-size: 11px;
		letter-spacing: 0.28em;
		color: rgb(255 196 60 / 0.85);
	}
	.bw-name span {
		font-size: 26px;
		letter-spacing: 0.08em;
	}
	@keyframes bw-name {
		0% {
			opacity: 0;
			transform: translateY(-6px);
		}
		12%,
		70% {
			opacity: 1;
			transform: none;
		}
		100% {
			opacity: 0.55;
		}
	}
	/* the "use" prompt: the same as the HQ's (MadnessHQ .hq-use) */
	.bw-use {
		position: absolute;
		transform: translate(-50%, -100%);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 6px 18px;
		border-radius: 4px;
		border: 0;
		background: linear-gradient(180deg, rgb(52 51 41 / 0.95), rgb(22 22 17 / 0.95));
		backdrop-filter: blur(4px);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-weight: 700;
		font-size: 13px;
		letter-spacing: 0.06em;
		white-space: nowrap;
		cursor: pointer;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.75),
			0 0 16px -2px rgb(255 120 24 / 0.45),
			inset 0 1px 0 rgb(255 236 204 / 0.12),
			0 8px 18px -6px rgb(0 0 0 / 0.8);
		animation: bw-bob 1.8s ease-in-out infinite;
	}
	.bw-use:has(kbd) {
		padding-left: 7px;
	}
	.bw-use::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -6px;
		width: 10px;
		height: 10px;
		margin-left: -5px;
		transform: rotate(45deg);
		background: rgb(22 22 17 / 0.95);
		border-right: 1px solid rgb(255 196 60 / 0.75);
		border-bottom: 1px solid rgb(255 196 60 / 0.75);
	}
	@keyframes bw-bob {
		50% {
			margin-top: -3px;
		}
	}
	.bw-use:hover,
	.bw-use:focus-visible {
		background: linear-gradient(180deg, rgb(70 68 54 / 0.97), rgb(30 30 23 / 0.97));
	}
	.bw-use kbd {
		display: inline-grid;
		place-items: center;
		min-width: 28px;
		height: 28px;
		padding: 0 6px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 0 0 1px rgb(255 206 90 / 0.8),
			0 2px 0 #4a2208;
		color: #241405;
		font: inherit;
		font-size: 13px;
		font-weight: 900;
	}
	@media (prefers-reduced-motion: reduce) {
		.bw-use,
		.bw-name {
			animation: none;
		}
	}
	/* touch: the same buttons as the HQ's */
	.bw-touch {
		position: absolute;
		inset: auto 0 calc(12px + env(safe-area-inset-bottom)) 0;
		display: flex;
		justify-content: space-between;
		padding: 0 12px;
		pointer-events: none;
	}
	.bw-pad {
		display: flex;
		gap: 10px;
		pointer-events: auto;
	}
	.bw-tb {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		border: 0;
		background: radial-gradient(circle at 35% 30%, rgb(80 76 62 / 0.85), rgb(24 23 18 / 0.85));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.5),
			inset 0 1px 0 rgb(255 236 204 / 0.15),
			0 6px 14px -4px rgb(0 0 0 / 0.8);
		color: #ece4d0;
		font-size: 18px;
		touch-action: none;
	}
	.bw-tb:active {
		transform: translateY(1px);
		background: radial-gradient(circle at 35% 30%, rgb(110 100 76 / 0.9), rgb(34 32 24 / 0.9));
	}
</style>

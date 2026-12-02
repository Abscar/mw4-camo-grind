<script lang="ts">
	/**
	 * A trip on the highway (trips.ts, carRun.ts "A TRIP"; 2026-12-02, the user: "man kör ut ur garaget och kör på
	 * motorvägen, navigatorn säger åt dig när du ska svänga av, du kan ju visa navigatorns vita linje som guidar dig,
	 * subtil men tydlig"). Over everything, like the Brawl Club's fights: the drive there, the place's painted
	 * picture with what it says, the drive home (or fast travel once you know the way), back in your garage.
	 * The road is the car run's own drawing (carRunArt.ts); the navigator's voice is recorded (soundMap 'gps-…').
	 * No music of its own: the HQ's song (the desktop game's title music) simply plays on while you drive.
	 */
	import { onDestroy, onMount, untrack } from 'svelte';
	import { TRIP_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { CarRun, TRIP_VMAX, V0 } from '#lib/mayhem/carRun.ts';
	import { drawCarRun } from '#lib/mayhem/carRunArt.ts';
	import type { Keys } from '#lib/mayhem/controls.ts';
	import type { RideDraw } from '#lib/mayhem/garage.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';
	import { HOME, planTo, type Place } from '#lib/mayhem/trips.ts';
	import { tripPic, tripUrl } from '#lib/mayhem/tripPics.ts';

	interface Props {
		place: Place;
		/** fast travel: straight to the place (no drive there) */
		skip: boolean;
		ride: RideDraw | null;
		keys: Keys;
		sfx: MayhemSound;
		touchy: boolean;
		shake: boolean;
		/** you got there by driving: fast travel opens for this place */
		onseen: (id: string) => void;
		onclose: () => void;
	}
	let { place, skip, ride, keys, sfx, touchy, shake, onseen, onclose }: Props = $props();

	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const dest = untrack(() => place);
	type Phase = 'out' | 'there' | 'back';
	let phase = $state<Phase>(untrack(() => (skip ? 'there' : 'out')));
	let paused = $state(false);
	/** the black between the scenes: 1 = black */
	let dark = $state(1);
	let stats = $state('');
	const pic = tripUrl(dest.id);

	let canvas: HTMLCanvasElement | undefined = $state();
	let run: CarRun | null = null;
	let raf = 0;
	let last = 0;
	const held = { left: false, right: false, hand: false };
	const seedNow = () => (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0;

	function startDrive(to: Place) {
		run = new CarRun(seedNow(), planTo(to));
		last = 0;
		dark = 1;
		sfx.play({ t: 'car', e: 'start' });
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(frame);
	}
	function arrive() {
		const r = run;
		run = null;
		cancelAnimationFrame(raf);
		quiet();
		if (phase === 'back') {
			onclose();
			return;
		}
		if (r) stats = T.stats(Math.round(r.t), r.wrecks, r.missed);
		onseen(dest.id);
		phase = 'there';
		requestAnimationFrame(() => (dark = 0));
	}
	function quiet() {
		sfx.ambience(null);
		sfx.drift(null);
	}
	function goHome(fast: boolean) {
		if (fast) {
			onclose();
			return;
		}
		phase = 'back';
		startDrive(HOME);
	}

	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		const r = run;
		const cv = canvas;
		if (!r || !cv) return;
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
		last = now;
		if (!paused && !document.hidden) {
			r.step(dt, held.left, held.right, held.hand);
			for (const e of r.events) {
				if (e.t === 'crash') sfx.play({ t: 'car', e: 'crash' });
				else if (e.t === 'respawn') sfx.play({ t: 'car', e: 'start' });
				else if (e.t === 'near' || e.t === 'pass') sfx.play({ t: 'car', e: 'pass' });
				else if (e.t === 'nav') sfx.clip(`gps-${e.k}`, false);
			}
			// fade in from black at the start, out to black down the exit
			const want = r.exiting ? Math.min(1, Math.max(0, (r.hold - 1.1) / 0.8)) : Math.max(0, 1 - r.t / 0.7);
			if (Math.abs(want - dark) > 0.01) dark = want;
		}
		const k = Math.max(0, Math.min(1, (r.v - V0) / (TRIP_VMAX - V0)));
		const on = !paused && !r.ended;
		const engine = on && !r.crashed;
		sfx.hold(paused);
		sfx.ambience(engine ? { 'bil-motor': { vol: r.exiting ? 0.55 : 0.75 + 0.2 * k, rate: 0.82 + 0.26 * k } } : null);
		sfx.drift(engine && r.skid > 0.02 ? { speed: 0, skid: r.skid, drifting: true, finished: false, skidOnly: true } : null);
		// the road fills the box (the same 16:9 as the game's stage)
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
		if (w && h) {
			if (cv.width !== w || cv.height !== h) {
				cv.width = w;
				cv.height = h;
			}
			const c = cv.getContext('2d');
			if (c) drawCarRun(c, r, w, h, shake && !reduce && !paused, ride);
		}
		if (r.ended) arrive();
	}

	// ---------- keys ----------
	const keyOf = $derived.by(() => {
		const m = new Map<string, keyof typeof held>();
		for (const k of [...keys.left, 'ArrowLeft']) if (k) m.set(k, 'left');
		for (const k of [...keys.right, 'ArrowRight']) if (k) m.set(k, 'right');
		for (const k of [...keys.jump, 'Space']) if (k) m.set(k, 'hand');
		return m;
	});
	let pauseBtn: HTMLButtonElement | undefined = $state();
	let homeBtn: HTMLButtonElement | undefined = $state();
	function setPaused(p: boolean) {
		if (phase === 'there') return;
		paused = p;
		held.left = held.right = held.hand = false;
		if (p) requestAnimationFrame(() => pauseBtn?.focus());
	}
	function keydown(e: KeyboardEvent) {
		if (e.code === 'Escape' || (e.code === 'KeyP' && phase !== 'there')) {
			e.preventDefault();
			e.stopPropagation();
			if (e.repeat) return;
			if (phase === 'there') onclose();
			else setPaused(!paused);
			return;
		}
		if (phase === 'there' || paused) return;
		const k = keyOf.get(e.code);
		if (!k) return;
		e.preventDefault();
		e.stopPropagation();
		held[k] = true;
	}
	function keyup(e: KeyboardEvent) {
		const k = keyOf.get(e.code);
		if (!k) return;
		e.stopPropagation();
		held[k] = false;
	}
	const hold = (k: keyof typeof held) => ({
		onpointerdown: (e: PointerEvent) => {
			e.preventDefault();
			held[k] = true;
		},
		onpointerup: () => (held[k] = false),
		onpointercancel: () => (held[k] = false),
		onpointerleave: () => (held[k] = false)
	});

	$effect(() => {
		if (phase === 'there') requestAnimationFrame(() => homeBtn?.focus());
	});

	onMount(() => {
		sfx.unlock();
		sfx.preload(['bil-motor', 'bil-start', 'bil-forbi', 'bil-krasch', 'gps-start', 'gps-soon', 'gps-now', 'gps-miss', 'gps-exit']);
		tripPic('skylt');
		window.addEventListener('keydown', keydown, true);
		window.addEventListener('keyup', keyup, true);
		const blur = () => (held.left = held.right = held.hand = false);
		window.addEventListener('blur', blur);
		if (phase === 'out') startDrive(dest);
		else requestAnimationFrame(() => (dark = 0));
		return () => {
			window.removeEventListener('keydown', keydown, true);
			window.removeEventListener('keyup', keyup, true);
			window.removeEventListener('blur', blur);
		};
	});
	onDestroy(() => {
		cancelAnimationFrame(raf);
		sfx.hold(false);
		quiet();
	});
</script>

<div class="tr" data-phase={phase}>
	{#if phase !== 'there'}
		<canvas bind:this={canvas} class="tr-road" aria-label={phase === 'out' ? dest.name : HOME.name}></canvas>
		{#if touchy && !paused}
			<div class="tr-touch">
				<button type="button" class="tr-pad" aria-label={T.left} {...hold('left')}>◀</button>
				<button type="button" class="tr-pad hand" aria-label={T.hand} {...hold('hand')}>{T.hand}</button>
				<button type="button" class="tr-pad" aria-label={T.right} {...hold('right')}>▶</button>
			</div>
		{/if}
		{#if !paused}
			<button type="button" class="tr-pause" aria-label={T.paused} onclick={() => setPaused(true)}>II</button>
		{/if}
		{#if paused}
			<div class="tr-cover" role="dialog" aria-modal="true" aria-labelledby="tr-p-h">
				<div class="tr-card">
					<h3 id="tr-p-h" class="font-head">{T.paused}</h3>
					<p class="tr-how">{T.how}</p>
					<div class="tr-btns">
						<button type="button" class="mh-btn primary" bind:this={pauseBtn} onclick={() => setPaused(false)}>{T.resume}</button>
						<button type="button" class="mh-btn" onclick={onclose}>{T.quit}</button>
					</div>
				</div>
			</div>
		{/if}
	{:else}
		<div class="tr-place" class:painted={!!pic} style:background-image={pic ? `url(${pic})` : null}>
			<div class="tr-plate">
				<p class="tr-k">{T.arrived}</p>
				<h2 class="font-head">{dest.name}</h2>
				<p class="tr-hello">{dest.hello}</p>
				{#if dest.soon}<p class="tr-soon">{T.soonHere}</p>{/if}
				{#if stats}<p class="tr-stats num">{stats}</p>{/if}
				<div class="tr-btns">
					<button type="button" class="mh-btn primary" bind:this={homeBtn} onclick={() => goHome(false)}>{T.home}</button>
					<button type="button" class="mh-btn" onclick={() => goHome(true)}>{T.skipHome}</button>
				</div>
			</div>
		</div>
	{/if}
	<div class="tr-dark" style:opacity={dark} aria-hidden="true"></div>
</div>

<style>
	.tr {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #050607;
		color: #fff;
		user-select: none;
		-webkit-user-select: none;
		touch-action: none;
	}
	.tr-road {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	.tr-dark {
		position: absolute;
		inset: 0;
		background: #000;
		pointer-events: none;
		transition: opacity 0.12s linear;
	}
	.tr[data-phase='there'] .tr-dark {
		transition: opacity 0.9s ease;
	}
	.tr-pause {
		position: absolute;
		top: 9%;
		right: 2.2%;
		width: 44px;
		height: 44px;
		border-radius: 12px;
		border: 1px solid rgb(255 255 255 / 0.16);
		background: linear-gradient(180deg, rgb(38 44 50 / 0.82), rgb(12 15 18 / 0.86));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.14),
			0 6px 16px rgb(0 0 0 / 0.5);
		color: #e8ecee;
		font-weight: 800;
		letter-spacing: 0.08em;
		cursor: pointer;
		transition:
			transform 0.12s,
			background 0.12s;
	}
	.tr-pause:hover {
		background: linear-gradient(180deg, rgb(58 68 76 / 0.9), rgb(18 22 26 / 0.9));
	}
	.tr-pause:active {
		transform: scale(0.94);
	}
	.tr-touch {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 9%;
		display: flex;
		justify-content: space-between;
		align-items: end;
		padding: 0 3%;
		pointer-events: none;
	}
	.tr-pad {
		pointer-events: auto;
		width: clamp(64px, 12vw, 96px);
		height: clamp(64px, 12vw, 96px);
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.2);
		background: radial-gradient(circle at 35% 30%, rgb(70 80 88 / 0.7), rgb(14 17 20 / 0.72));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			0 8px 20px rgb(0 0 0 / 0.5);
		color: #f2f6f8;
		font-size: 26px;
		touch-action: none;
	}
	.tr-pad.hand {
		width: auto;
		height: 52px;
		padding: 0 18px;
		border-radius: 999px;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.tr-pad:active {
		transform: scale(0.95);
		background: radial-gradient(circle at 35% 30%, rgb(110 126 138 / 0.8), rgb(24 30 34 / 0.8));
	}
	.tr-cover {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: rgb(4 6 8 / 0.62);
		backdrop-filter: blur(3px);
	}
	.tr-card,
	.tr-plate {
		width: min(92%, 460px);
		padding: 22px 26px 24px;
		border-radius: var(--mx-r-lg, 18px);
		background:
			radial-gradient(120% 120% at 0% 0%, rgb(120 220 180 / 0.1), transparent 60%),
			linear-gradient(180deg, rgb(26 30 34 / 0.94), rgb(10 12 14 / 0.96));
		border: 1px solid rgb(255 255 255 / 0.12);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 24px 60px rgb(0 0 0 / 0.65);
	}
	.tr-card h3,
	.tr-plate h2 {
		margin: 0;
		letter-spacing: 0.04em;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.tr-card h3 {
		font-size: 26px;
	}
	.tr-how {
		margin: 8px 0 0;
		font-size: 14px;
		line-height: 1.45;
		color: rgb(226 232 236 / 0.8);
	}
	.tr-btns {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 18px;
	}
	/* the place: its painting fills the box, the plate sits low on the left like a film title */
	.tr-place {
		position: absolute;
		inset: 0;
		display: grid;
		align-items: end;
		justify-items: start;
		padding: 5% 4.5%;
		background:
			radial-gradient(90% 70% at 50% 30%, rgb(40 90 70 / 0.35), transparent 70%),
			linear-gradient(180deg, #10171a, #050708);
		background-position: center;
		background-size: cover;
	}
	.tr-place::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, rgb(0 0 0 / 0.55), transparent 55%), linear-gradient(0deg, rgb(0 0 0 / 0.5), transparent 45%);
		pointer-events: none;
	}
	.tr-plate {
		position: relative;
		z-index: 1;
	}
	.tr-k {
		margin: 0 0 2px;
		font-size: 12px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #9ff0c0;
	}
	.tr-plate h2 {
		font-size: clamp(30px, 5cqw, 52px);
		line-height: 1;
	}
	.tr-hello {
		margin: 10px 0 0;
		font-size: 16px;
		color: rgb(236 240 242 / 0.92);
	}
	.tr-soon,
	.tr-stats {
		margin: 6px 0 0;
		font-size: 13px;
		color: rgb(210 218 222 / 0.65);
	}
</style>

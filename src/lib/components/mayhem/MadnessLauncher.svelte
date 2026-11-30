<!--
	Abscars Madness' own title button (2026-11-23, the user: "make it a button of its own somewhere high up on the
	page", "a damn good-looking button / title for the game with explosions and other cool stuff", "start the game
	in full screen"). Sits above the page tabs in every theme. A tap opens the game over the whole page and asks the
	browser for full screen in the same tap (browsers only allow it from a click); phones also try to turn sideways.
	All drawings are our own: blasts, sparks, smoke, a burning title. The game itself is MayhemPage.svelte.
	Game mode (2026-11-29, the user: nothing else running while the game is open, and the game draws nothing on
	the site): the game's code is only fetched on the first tap (started already on hover / press, so it's quick),
	the page under it sleeps while it's open (gameMode.svelte.ts), and closing it unmounts the whole game.
-->
<script lang="ts">
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { LEVELS } from '#lib/mayhem/levels.ts';
	import { setGameMode } from '#lib/gameMode.svelte.ts';
	import { untrack, type Component } from 'svelte';
	import { asset } from '$app/paths';
	import { OFFLINE_FILE } from '#lib/browser.ts';
	import { SITE_URL } from '#lib/site.ts';
	import { squad } from '#lib/squad.svelte.ts';

	/* The game as one self-contained file (2026-11-30, the user: "anyone on the site can download the game to
	   their desktop", playable without internet). deploy.yml builds it with `npm run build:game` and puts it next
	   to the site as abscars-madness.html (not in the service worker's precache list: it's ~9 MB). In the offline
	   site file the link goes to the live site instead. */
	const GAME_FILE = 'abscars-madness.html';
	// (asset() only knows the files in static/, so take the site's folder from one of them)
	const gameHref = OFFLINE_FILE ? `${SITE_URL.replace(/\/?$/, '/')}${GAME_FILE}` : asset('manifest.webmanifest').replace('manifest.webmanifest', GAME_FILE);
	let showHelp = $state(false);
	/* only squad members get the download (the user, 2026-11-30: "you must be in a squad to download the game");
	   everyone else sees a locked strip that points to the Squad tab. Not a real lock: the file itself is public. */
	const inSquad = $derived(squad.code !== null);

	type GameProps = { active: boolean; onclose: () => void };
	/** the desktop game file starts the game at once (GameOnly.svelte) */
	let { autostart = false }: { autostart?: boolean } = $props();
	let Game = $state<Component<GameProps> | null>(null);
	let failed = $state(false);
	let loading: Promise<void> | null = null;
	/** fetch the game's code (once); a failed fetch can be tried again with the next tap */
	function load() {
		loading ??= import('./MayhemPage.svelte').then(
			(m) => {
				Game = m.default as Component<GameProps>;
			},
			() => {
				loading = null;
				failed = true;
			}
		);
		return loading;
	}

	let open = $state(false);
	let launcher: HTMLButtonElement | undefined = $state();

	function toBody(node: HTMLElement) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}

	function start() {
		failed = false;
		void load();
		open = true;
		const el = document.documentElement;
		if (el.requestFullscreen && !document.fullscreenElement) {
			el.requestFullscreen({ navigationUI: 'hide' })
				.then(() => {
					const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
					if (matchMedia('(pointer: coarse)').matches) o?.lock?.('landscape').catch(() => {});
				})
				.catch(() => {});
		}
	}
	$effect(() => {
		if (autostart) untrack(start);
	});
	function close() {
		open = false;
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
		launcher?.focus();
	}
	// Operation Holk's finale closes the game so the police can storm the page (holkQuestRun.svelte.ts)
	$effect(() => {
		const shut = () => {
			if (open) close();
		};
		window.addEventListener('mw4:madness-close', shut);
		return () => window.removeEventListener('mw4:madness-close', shut);
	});
	$effect(() => {
		if (!open) return;
		const html = document.documentElement;
		const was = html.style.overflow;
		const y = window.scrollY;
		html.style.overflow = 'hidden';
		setGameMode(true);
		return () => {
			html.style.overflow = was;
			setGameMode(false);
			// the page was display: none, so it lost its scroll spot: back where you were (again after
			// leaving full screen has resized the window)
			window.scrollTo(0, y);
			requestAnimationFrame(() => window.scrollTo(0, y));
		};
	});

	/* seeded decoration so the prerendered page and the browser draw the same */
	const BLASTS = [
		{ x: 6, y: 58, s: 1.1, d: 0 },
		{ x: 30, y: 22, s: 0.7, d: 1.3 },
		{ x: 63, y: 70, s: 0.9, d: 2.1 },
		{ x: 88, y: 30, s: 1.2, d: 0.7 },
		{ x: 47, y: 12, s: 0.55, d: 2.8 },
		{ x: 76, y: 82, s: 0.65, d: 1.8 }
	];
	const SPARKS = Array.from({ length: 18 }, (_, i) => ({ x: (i * 37 + 11) % 100, d: (i * 0.53) % 3.2, t: 1.8 + ((i * 7) % 10) / 6, s: 2 + (i % 3) }));
	const SMOKE = Array.from({ length: 7 }, (_, i) => ({ x: (i * 17 + 4) % 100, d: i * 1.1, s: 60 + ((i * 29) % 70) }));
	const spikes = (n: number, r1: number, r2: number) =>
		Array.from({ length: n * 2 }, (_, i) => {
			const a = (i / (n * 2)) * Math.PI * 2;
			const r = i % 2 ? r2 * (0.8 + ((i * 13) % 5) / 12) : r1;
			return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`;
		}).join(' ');
	const STAR = spikes(11, 46, 22);
	const STAR2 = spikes(9, 34, 16);
</script>

<button
	type="button"
	class="mx-launch"
	bind:this={launcher}
	onclick={start}
	onpointerenter={load}
	onpointerdown={load}
	onfocus={load}
	aria-label={M.launch.label}
>
	<span class="mx-bg" aria-hidden="true"></span>
	<span class="mx-fx" aria-hidden="true">
		{#each SMOKE as p, i (i)}<i class="mx-smoke" style:left="{p.x}%" style:--d="{p.d}s" style:width="{p.s}px" style:height="{p.s}px"></i>{/each}
		{#each BLASTS as b, i (i)}
			<svg class="mx-blast" viewBox="0 0 100 100" style:left="{b.x}%" style:top="{b.y}%" style:--s={b.s} style:--d="{b.d}s">
				<polygon points={STAR} fill="url(#mx-fire)" />
				<polygon points={STAR2} fill="#fff3b0" />
				<circle cx="50" cy="50" r="10" fill="#fff" />
			</svg>
		{/each}
		{#each SPARKS as p, i (i)}<i class="mx-spark" style:left="{p.x}%" style:--d="{p.d}s" style:--t="{p.t}s" style:width="{p.s}px" style:height="{p.s}px"></i>{/each}
		<svg class="mx-defs" width="0" height="0">
			<defs>
				<radialGradient id="mx-fire">
					<stop offset="0" stop-color="#fff6c8" />
					<stop offset="0.35" stop-color="#ffc23a" />
					<stop offset="0.7" stop-color="#ff5a14" />
					<stop offset="1" stop-color="#b3120a" />
				</radialGradient>
				<linearGradient id="mx-hot" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#fffbe6" />
					<stop offset="0.3" stop-color="#ffd23a" />
					<stop offset="0.62" stop-color="#ff6a14" />
					<stop offset="1" stop-color="#9c0e08" />
				</linearGradient>
				<linearGradient id="mx-steel" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#ffffff" />
					<stop offset="0.5" stop-color="#b9c2c8" />
					<stop offset="0.52" stop-color="#5d666c" />
					<stop offset="1" stop-color="#d4dadd" />
				</linearGradient>
			</defs>
		</svg>
	</span>
	<span class="mx-title" aria-hidden="true">
		<svg viewBox="0 0 640 150" preserveAspectRatio="xMidYMid meet">
			<!-- bullet holes in the steel -->
			<g fill="#0b0b0b" stroke="#6d757a" stroke-width="1.5">
				<circle cx="34" cy="40" r="5" /><circle cx="604" cy="118" r="4" /><circle cx="580" cy="26" r="3.5" />
			</g>
			<text class="mx-t1" x="320" y="44" text-anchor="middle">ABSCARS</text>
			<g class="mx-shake">
				<text class="mx-t2 mx-t2-back" x="320" y="128" text-anchor="middle">MADNESS</text>
				<text class="mx-t2" x="320" y="128" text-anchor="middle">MADNESS</text>
				<text class="mx-t2 mx-t2-glint" x="320" y="128" text-anchor="middle">MADNESS</text>
			</g>
		</svg>
	</span>
	<span class="mx-side" aria-hidden="true">
		<span class="mx-play font-head">{M.launch.play} <b>▶</b></span>
		<span class="mx-sub">{M.launch.sub(LEVELS.length)}</span>
	</span>
</button>

{#if !autostart && squad.available}
	<div class="mx-dl" data-locked={!inSquad}>
		{#if inSquad}
			<a class="mx-dl-btn" href={gameHref} download="Abscars Madness.html" aria-label={M.launch.downloadLabel}>
				<svg class="mx-dl-ico" viewBox="0 0 24 24" aria-hidden="true">
					<path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
					<path d="M4 15.5v2.2A2.3 2.3 0 0 0 6.3 20h11.4a2.3 2.3 0 0 0 2.3-2.3v-2.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
				</svg>
				<span>{M.launch.download}</span>
			</a>
			<span class="mx-dl-note">{M.launch.downloadNote}</span>
		{:else}
			<span class="mx-dl-lock" aria-hidden="true">
				<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor" /><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" /></svg>
			</span>
			<span class="mx-dl-note">{M.launch.downloadLocked}</span>
		{/if}
		<button type="button" class="mx-dl-q" aria-expanded={showHelp} aria-controls="mx-dl-help" onclick={() => (showHelp = !showHelp)}>
			<span aria-hidden="true">?</span><span class="sr-only">How the download works</span>
		</button>
		{#if showHelp}<p id="mx-dl-help" class="mx-dl-help">{M.launch.downloadHelp}</p>{/if}
	</div>
{/if}

{#if open}
	<div class="mx-overlay" use:toBody role="dialog" aria-modal="true" aria-label={M.title}>
		{#if Game}
			<Game active={open} onclose={close} />
		{:else}
			<div class="mx-wait" role="status">
				{#if failed}
					<p>{M.launch.failed}</p>
					<button type="button" onclick={() => void load()}>{M.launch.retry}</button>
					<button type="button" onclick={close}>{M.launch.back}</button>
				{:else}
					<p>{M.launch.loading}</p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.mx-launch {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: clamp(118px, 15vw, 176px);
		padding: 0 clamp(10px, 3vw, 28px);
		border-radius: 14px;
		overflow: hidden;
		isolation: isolate;
		border: 2px solid #ff6a1a;
		box-shadow:
			0 0 0 1px #000 inset,
			0 0 24px rgba(255, 90, 20, 0.45),
			0 6px 18px rgba(0, 0, 0, 0.5);
		background: #0d0705;
		color: #fff;
		cursor: pointer;
		transition: transform 0.15s, box-shadow 0.2s;
		text-shadow: none !important;
	}
	.mx-launch:hover {
		transform: translateY(-2px) scale(1.005);
		box-shadow:
			0 0 0 1px #000 inset,
			0 0 40px rgba(255, 110, 30, 0.75),
			0 10px 24px rgba(0, 0, 0, 0.55);
	}
	.mx-launch:active {
		transform: translateY(1px) scale(0.995);
	}
	.mx-launch:focus-visible {
		outline: 3px solid #ffd23a;
		outline-offset: 3px;
	}
	.mx-bg {
		position: absolute;
		inset: 0;
		z-index: -2;
		background:
			radial-gradient(60% 90% at 50% 120%, rgba(255, 90, 20, 0.85), rgba(160, 20, 8, 0.4) 45%, transparent 70%),
			radial-gradient(40% 70% at 8% 110%, rgba(255, 140, 30, 0.6), transparent 70%),
			radial-gradient(40% 70% at 92% 110%, rgba(255, 140, 30, 0.6), transparent 70%),
			repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.025) 0 10px, transparent 10px 22px),
			linear-gradient(180deg, #1a0d08, #0b0604 55%, #2a0a04);
		animation: mx-heat 2.6s ease-in-out infinite alternate;
	}
	@keyframes mx-heat {
		to {
			filter: brightness(1.18) saturate(1.15);
		}
	}
	.mx-fx {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}
	.mx-defs {
		position: absolute;
	}
	.mx-blast {
		position: absolute;
		width: calc(120px * var(--s));
		height: calc(120px * var(--s));
		margin: calc(-60px * var(--s)) 0 0 calc(-60px * var(--s));
		mix-blend-mode: screen;
		opacity: 0;
		animation: mx-boom 3.4s ease-out var(--d) infinite;
	}
	@keyframes mx-boom {
		0% {
			opacity: 0;
			transform: scale(0.15) rotate(0deg);
		}
		6% {
			opacity: 1;
		}
		22% {
			opacity: 0.85;
			transform: scale(1.15) rotate(18deg);
		}
		38%,
		100% {
			opacity: 0;
			transform: scale(1.5) rotate(26deg);
		}
	}
	.mx-spark {
		position: absolute;
		bottom: -6px;
		border-radius: 50%;
		background: #ffd76a;
		box-shadow: 0 0 6px #ff8a1a;
		opacity: 0;
		animation: mx-rise var(--t) linear var(--d) infinite;
	}
	@keyframes mx-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0);
		}
		10% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(18px, -170px);
		}
	}
	.mx-smoke {
		position: absolute;
		bottom: -40px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(70, 60, 55, 0.55), rgba(40, 30, 28, 0) 70%);
		animation: mx-puff 7.5s linear var(--d) infinite;
	}
	@keyframes mx-puff {
		0% {
			transform: translate(0, 0) scale(0.6);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(-30px, -200px) scale(1.8);
			opacity: 0;
		}
	}
	.mx-title {
		position: relative;
		flex: 1 1 auto;
		height: 100%;
		min-width: 0;
		max-width: 760px;
	}
	.mx-title svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.mx-t1 {
		font:
			900 40px Bahnschrift,
			'Arial Black',
			Impact,
			sans-serif;
		letter-spacing: 0.42em;
		fill: url(#mx-steel);
		stroke: #000;
		stroke-width: 5px;
		paint-order: stroke;
	}
	.mx-t2 {
		font:
			900 italic 100px Impact,
			'Arial Black',
			Bahnschrift,
			sans-serif;
		letter-spacing: 0.03em;
		fill: url(#mx-hot);
		stroke: #1a0402;
		stroke-width: 7px;
		paint-order: stroke;
	}
	.mx-t2-back {
		fill: #3a0704;
		stroke: #000;
		stroke-width: 12px;
		transform: translate(5px, 6px);
		filter: drop-shadow(0 0 14px rgba(255, 80, 20, 0.9));
	}
	.mx-t2-glint {
		fill: none;
		stroke: rgba(255, 255, 255, 0.95);
		stroke-width: 2px;
		stroke-dasharray: 60 900;
		animation: mx-glint 3.2s linear infinite;
	}
	@keyframes mx-glint {
		from {
			stroke-dashoffset: 960;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	.mx-shake {
		transform-origin: 320px 100px;
		transform-box: view-box;
		animation: mx-shake 3.4s steps(1) infinite;
	}
	@keyframes mx-shake {
		0%,
		20%,
		100% {
			transform: none;
		}
		2% {
			transform: translate(-3px, 2px) rotate(-0.6deg);
		}
		4% {
			transform: translate(3px, -2px) rotate(0.5deg);
		}
		6% {
			transform: translate(-2px, -1px);
		}
		8% {
			transform: translate(2px, 1px);
		}
	}
	.mx-side {
		position: relative;
		flex: none;
		display: grid;
		justify-items: center;
		gap: 6px;
	}
	.mx-play {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 10px 20px;
		border-radius: 12px;
		background: linear-gradient(180deg, #ffe066, #ff8a1a 55%, #e0300f);
		color: #2a0800;
		font-weight: 900;
		font-size: clamp(16px, 2.2vw, 24px);
		letter-spacing: 0.12em;
		border: 2px solid #fff3c4;
		box-shadow:
			0 0 0 2px #000,
			0 0 22px rgba(255, 150, 30, 0.85);
		animation: mx-pulse 1.4s ease-in-out infinite;
	}
	.mx-play b {
		font-size: 0.9em;
	}
	@keyframes mx-pulse {
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 2px #000,
				0 0 36px rgba(255, 170, 40, 1);
		}
	}
	.mx-sub {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #ffd9a8;
		text-shadow: 0 1px 2px #000;
		white-space: nowrap;
	}
	@media (max-width: 639px) {
		.mx-launch {
			flex-direction: column;
			gap: 0;
			height: 150px;
			padding: 6px 10px 10px;
		}
		.mx-title {
			width: 100%;
			flex: 1 1 0;
			min-height: 0;
		}
		.mx-side {
			grid-auto-flow: column;
			align-items: center;
			gap: 10px;
		}
		.mx-play {
			padding: 6px 14px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mx-bg,
		.mx-blast,
		.mx-spark,
		.mx-smoke,
		.mx-t2-glint,
		.mx-shake,
		.mx-play {
			animation: none;
		}
		.mx-blast:nth-child(-n + 10) {
			opacity: 0.55;
		}
	}

	/* download strip under the title button: the same fire-and-steel skin, a step quieter */
	.mx-dl {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		margin-top: 8px;
		padding: 6px 8px 6px 6px;
		border-radius: 12px;
		background: linear-gradient(180deg, #1c110c, #0e0806);
		border: 1px solid rgba(255, 106, 26, 0.45);
		box-shadow:
			0 1px 0 rgba(255, 210, 160, 0.08) inset,
			0 4px 12px rgba(0, 0, 0, 0.35);
	}
	.mx-dl-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 16px 0 12px;
		border-radius: 10px;
		background: linear-gradient(180deg, #fbfcfd, #c3cbd0 48%, #7b858b 52%, #dfe4e7);
		color: #1a0d08;
		font-weight: 900;
		font-size: 14px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: none;
		border: 1px solid #000;
		box-shadow:
			0 0 0 1px rgba(255, 140, 40, 0.7),
			0 1px 0 #fff inset,
			0 4px 10px rgba(0, 0, 0, 0.5);
		transition: transform 0.12s, box-shadow 0.2s, filter 0.2s;
	}
	.mx-dl-btn:hover {
		transform: translateY(-1px);
		filter: brightness(1.06);
		box-shadow:
			0 0 0 1px #ff8a1a,
			0 1px 0 #fff inset,
			0 0 18px rgba(255, 120, 30, 0.55),
			0 6px 14px rgba(0, 0, 0, 0.55);
	}
	.mx-dl-btn:active {
		transform: translateY(1px);
		filter: brightness(0.95);
	}
	.mx-dl-btn:focus-visible,
	.mx-dl-q:focus-visible {
		outline: 3px solid #ffd23a;
		outline-offset: 2px;
	}
	.mx-dl-ico {
		width: 20px;
		height: 20px;
		color: #c2380c;
		filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.6));
	}
	.mx-dl-lock {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 10px;
		background: linear-gradient(180deg, #3a3f43, #1b1e20);
		border: 1px solid #000;
		box-shadow:
			0 0 0 1px rgba(255, 140, 40, 0.35),
			0 1px 0 rgba(255, 255, 255, 0.15) inset;
		color: #c9d0d4;
	}
	.mx-dl-lock svg {
		width: 22px;
		height: 22px;
	}
	.mx-dl-note {
		flex: 1 1 160px;
		min-width: 0;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: #ffd9a8;
	}
	.mx-dl-q {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #3a2216, #140a06 70%);
		border: 1px solid rgba(255, 106, 26, 0.6);
		color: #ffd23a;
		font-weight: 900;
		font-size: 16px;
		cursor: pointer;
		box-shadow: 0 1px 0 rgba(255, 210, 160, 0.12) inset;
		transition: background 0.2s, transform 0.12s;
	}
	.mx-dl-q:hover {
		background: radial-gradient(circle at 35% 30%, #5a3420, #1c0e08 70%);
	}
	.mx-dl-q:active {
		transform: scale(0.95);
	}
	.mx-dl-help {
		flex-basis: 100%;
		margin: 0;
		padding: 2px 6px 4px;
		font-size: 13px;
		line-height: 1.45;
		color: #f3dcc4;
	}
	/* a phone can't really run a downloaded game file, so the strip is for computers */
	@media (hover: none) and (pointer: coarse) {
		.mx-dl {
			display: none;
		}
	}

	.mx-wait {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		min-height: 100%;
		color: #ffd9a8;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.mx-wait button {
		min-height: 44px;
		padding: 0 18px;
		border-radius: 10px;
		border: 2px solid #ff6a1a;
		background: #1a0d08;
		color: #fff;
		font-weight: 800;
		cursor: pointer;
	}

	.mx-overlay {
		position: fixed;
		inset: 0;
		z-index: 1000;
		overflow: auto;
		overscroll-behavior: contain;
		background: #0a0c09;
	}
</style>

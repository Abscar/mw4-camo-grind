<script lang="ts">
	/*
	The Madness Slot's free spins (2026-12-01, the user: "10 free spins istället för ett snurr … ta maskinerna från
	camo trackerns burgicasino och först rolla på ett hjul vilken av dom det blir"). Over the game while the engine's
	FreeSpins mini (madMinis.ts) waits:
	1. a wheel with BurgiCasino's six slot machines spins and lands on the one the mini picked (seeded);
	2. that machine's logo + "10 FREE SPINS";
	3. the REAL machine (the casino's own component) with its `free` prop (freePlay.ts): nothing booked, fixed bet,
	   no auto / buys; every spin's burgers add up; a spin starts by itself if you leave it 5 s;
	4. the total, as Madness cash (1:1, freeSpinCash), then `onfinish(burgers)` hands it to the engine.
	*/
	import type { Component } from 'svelte';
	import { FREE_MACHINES, FREE_SPIN_BET, FREE_SPINS_N, freeSpinCash, type FreeMachine } from '#lib/mayhem/madMinis.ts';
	import type { FreePlay } from '#lib/freePlay.ts';
	import { t } from '#lib/i18n/en.ts';
	import CasinoSlots from '../CasinoSlots.svelte';
	import CasinoFortune2 from '../CasinoFortune2.svelte';
	import CasinoBook from '../CasinoBook.svelte';
	import CasinoKushburst from '../CasinoKushburst.svelte';
	import CasinoStash from '../CasinoStash.svelte';
	import CasinoSkeddwood from '../CasinoSkeddwood.svelte';
	import FortuneLogo from '../FortuneLogo.svelte';
	import MybotsLogo from '../MybotsLogo.svelte';
	import BookLogo from '../BookLogo.svelte';
	import KushLogo from '../KushLogo.svelte';
	import StashLogo from '../StashLogo.svelte';
	import SkeddwoodLogo from '../SkeddwoodLogo.svelte';

	let { machine, onfinish }: { machine: FreeMachine; onfinish: (burgers: number) => void } = $props();

	type MachineProps = { balance: number; free?: FreePlay };
	const MACHINE: Record<FreeMachine, Component<MachineProps>> = {
		slots: CasinoSlots as Component<MachineProps>,
		fortune2: CasinoFortune2 as Component<MachineProps>,
		book: CasinoBook as Component<MachineProps>,
		kushburst: CasinoKushburst as Component<MachineProps>,
		stash: CasinoStash as Component<MachineProps>,
		skeddwood: CasinoSkeddwood as Component<MachineProps>
	};
	const LOGO: Record<FreeMachine, Component<{ label?: string }>> = {
		slots: FortuneLogo,
		fortune2: MybotsLogo,
		book: BookLogo,
		kushburst: KushLogo,
		stash: StashLogo,
		skeddwood: SkeddwoodLogo
	};
	/** each wedge's lacquer (dark → light) and its ink, a nod to the machine's own colours */
	const WEDGE: Record<FreeMachine, [string, string, string]> = {
		slots: ['#4a0f0c', '#b8301f', '#ffe3b0'],
		fortune2: ['#0c2f36', '#1f8a8e', '#dffbf6'],
		book: ['#3a2410', '#a8742a', '#fff1c8'],
		kushburst: ['#10301a', '#3f9a3c', '#eaffd8'],
		stash: ['#2a1240', '#7d3fb8', '#f2e2ff'],
		skeddwood: ['#40200c', '#c46a26', '#fff0dc']
	};
	const name = (m: FreeMachine) => t.casino.games[m];
	const N = FREE_MACHINES.length;
	const SEG = 360 / N;

	let phase = $state<'wheel' | 'won' | 'play' | 'total'>('wheel');
	let turning = $state(false);
	let angle = $state(0);
	let won = $state(0);
	let left = $state(FREE_SPINS_N);
	let total = 0;
	const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const timers: ReturnType<typeof setTimeout>[] = [];
	const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
	$effect(() => () => timers.forEach(clearTimeout));

	/** the wedge's middle sits under the pointer (top) after a few full turns, a little off-centre so it feels real */
	function spinWheel() {
		if (turning || phase !== 'wheel') return;
		turning = true;
		const i = FREE_MACHINES.indexOf(machine);
		const jitter = (Math.random() - 0.5) * SEG * 0.6;
		angle = 360 * 6 - (i * SEG + SEG / 2) + jitter;
		later(reduce() ? 400 : 4700, landed);
	}
	function landed() {
		if (phase !== 'wheel') return;
		phase = 'won';
		later(reduce() ? 1200 : 2400, () => (phase = 'play'));
	}
	// the wheel starts by itself after a moment (a click on it starts it at once)
	later(1100, spinWheel);

	const free: FreePlay = {
		spins: FREE_SPINS_N,
		bet: FREE_SPIN_BET,
		onWin: (n) => {
			won += n;
			left--;
		},
		onDone: (n) => {
			total = n;
			won = n;
			left = 0;
			later(1400, () => (phase = 'total'));
		}
	};
	const cash = $derived(freeSpinCash(won));

	function done() {
		if (phase !== 'total') return;
		phase = 'wheel';
		onfinish(total);
	}
	$effect(() => {
		if (phase === 'total') later(5000, done);
	});

	// ----- playing: Space / Enter spins (or taps a "tap to go on" screen), and a spin starts by itself after 5 s -----
	let machineEl = $state<HTMLElement>();
	const spinBtn = () => machineEl?.querySelector<HTMLButtonElement>('button.spin, button.f2-spin, button.st-spin') ?? null;
	let fitEl = $state<HTMLElement>();
	let zoom = $state(1);
	$effect(() => {
		const box = machineEl, inner = fitEl;
		if (!box || !inner) return;
		const fit = () => {
			const natural = inner.offsetHeight;
			const room = box.clientHeight - 16;
			// never smaller than 55 % (it scrolls then), never bigger than its own size
			if (natural > 0 && room > 0) zoom = Math.max(0.55, Math.min(1, room / natural));
		};
		const ro = new ResizeObserver(fit);
		ro.observe(box);
		ro.observe(inner);
		fit();
		return () => ro.disconnect();
	});
	let idle = 0;
	$effect(() => {
		if (phase !== 'play') return;
		idle = 0;
		const id = setInterval(() => {
			const b = spinBtn();
			if (!b || b.disabled || left <= 0) return (idle = 0);
			if (++idle >= 10) {
				idle = 0;
				b.click();
			}
		}, 500);
		return () => clearInterval(id);
	});
	let root = $state<HTMLElement>();
	function key(e: KeyboardEvent) {
		// hidden (the game is paused): the keys aren't ours
		if (!root || root.getClientRects().length === 0) return;
		if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'ArrowUp') return;
		if (e.target instanceof HTMLButtonElement && e.code !== 'ArrowUp') return; // a focused button handles it
		e.preventDefault();
		e.stopPropagation();
		if (phase === 'wheel') spinWheel();
		else if (phase === 'total') done();
		else if (phase === 'play') {
			idle = 0;
			const b = spinBtn();
			if (b && !b.disabled) b.click();
			else machineEl?.querySelector<HTMLElement>('[role="button"], .banner, .fs-banner, .tap')?.click();
		}
	}
	const Machine = $derived(MACHINE[machine]);
	const Logo = $derived(LOGO[machine]);

	/** a wedge's path: the slice from a - SEG/2 to a + SEG/2 around the centre (0° = up) */
	function wedge(k: number, r: number) {
		const a0 = ((k * SEG - 90) * Math.PI) / 180;
		const a1 = (((k + 1) * SEG - 90) * Math.PI) / 180;
		return `M0 0L${r * Math.cos(a0)} ${r * Math.sin(a0)}A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)}Z`;
	}
	const BULBS = 24;
</script>

<svelte:window onkeydown={key} />

<div class="fs" bind:this={root} data-phase={phase} role="dialog" aria-modal="true" aria-label="Madness Slot: {FREE_SPINS_N} free spins">
	{#if phase === 'wheel' || phase === 'won'}
		<div class="fs-stage">
			<header class="fs-title">
				<p class="fs-kicker">Madness Slot</p>
				<h3 class="fs-big">{FREE_SPINS_N} FREE SPINS</h3>
				<p class="fs-sub">{phase === 'won' ? name(machine) : 'The wheel picks the machine'}</p>
			</header>

			<div class="fs-wheel-wrap" class:landed={phase === 'won'}>
				<svg class="fs-pointer" viewBox="-20 -6 40 40" aria-hidden="true">
					<defs>
						<linearGradient id="fs-pt" x1="0" x2="1">
							<stop offset="0" stop-color="#fff4cc" /><stop offset="0.5" stop-color="#e2b04a" /><stop offset="1" stop-color="#7a4f12" />
						</linearGradient>
					</defs>
					<path d="M-14 0H14L0 30Z" fill="url(#fs-pt)" stroke="#3a2306" stroke-width="2" stroke-linejoin="round" />
					<circle cx="0" cy="4" r="3.4" fill="#fff8e0" />
				</svg>
				<button type="button" class="fs-wheel" onclick={spinWheel} disabled={turning} aria-label={turning ? 'The wheel is spinning' : 'Spin the wheel'}>
					<svg viewBox="-110 -110 220 220" aria-hidden="true">
						<defs>
							<radialGradient id="fs-rim" r="0.5">
								<stop offset="0.86" stop-color="#2a1a08" /><stop offset="0.9" stop-color="#ffe6a0" /><stop offset="0.95" stop-color="#b07a22" /><stop offset="1" stop-color="#3c260a" />
							</radialGradient>
							<radialGradient id="fs-hub" cx="0.38" cy="0.32" r="0.7">
								<stop offset="0" stop-color="#ffffff" /><stop offset="0.35" stop-color="#d9dde2" /><stop offset="0.8" stop-color="#6c727b" /><stop offset="1" stop-color="#2c3036" />
							</radialGradient>
							<radialGradient id="fs-sheen" cx="0.35" cy="0.25" r="0.75">
								<stop offset="0" stop-color="#fff" stop-opacity="0.28" /><stop offset="0.5" stop-color="#fff" stop-opacity="0.04" /><stop offset="1" stop-color="#000" stop-opacity="0.35" />
							</radialGradient>
							{#each FREE_MACHINES as m, k (k)}
								<radialGradient id="fs-w-{m}" r="0.5" cx="0.5" cy="0.5">
									<stop offset="0.15" stop-color={WEDGE[m][0]} /><stop offset="0.75" stop-color={WEDGE[m][1]} /><stop offset="1" stop-color={WEDGE[m][0]} />
								</radialGradient>
							{/each}
						</defs>
						<circle r="108" fill="url(#fs-rim)" />
						<g class="fs-rot" style:transform="rotate({angle}deg)" class:turning>
							{#each FREE_MACHINES as m, k (k)}
								<path d={wedge(k, 92)} fill="url(#fs-w-{m})" stroke="#1a0f05" stroke-width="1.6" class:hit={phase === 'won' && m === machine} />
								<g transform="rotate({k * SEG + SEG / 2})">
									<text class="fs-label" y="-56" fill={WEDGE[m][2]} text-anchor="middle">
										{#each name(m).split(' ').reduce<string[]>((a, w) => (a.length && (a[a.length - 1] + ' ' + w).length <= 9 ? [...a.slice(0, -1), a[a.length - 1] + ' ' + w] : [...a, w]), []) as line, li (li)}
											<tspan x="0" dy={li ? 11 : 0}>{line}</tspan>
										{/each}
									</text>
								</g>
							{/each}
							{#each Array.from({ length: N }) as _, k (k)}
								<circle cx={88 * Math.cos(((k * SEG - 90) * Math.PI) / 180)} cy={88 * Math.sin(((k * SEG - 90) * Math.PI) / 180)} r="2.6" fill="#ffe6a0" stroke="#5a3a10" stroke-width="0.8" />
							{/each}
						</g>
						<circle r="92" fill="url(#fs-sheen)" pointer-events="none" />
						{#each Array.from({ length: BULBS }) as _, k (k)}
							<circle class="fs-bulb" class:odd={k % 2 === 1} cx={100 * Math.cos((k / BULBS) * Math.PI * 2)} cy={100 * Math.sin((k / BULBS) * Math.PI * 2)} r="3.2" />
						{/each}
						<circle r="24" fill="url(#fs-hub)" stroke="#1d2024" stroke-width="1.5" />
						<circle r="17" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.8" />
						<text class="fs-hub-text" y="3.5" text-anchor="middle">{turning ? '' : 'SPIN'}</text>
					</svg>
				</button>
			</div>

			{#if phase === 'won'}
				<div class="fs-logo">
					<Logo />
				</div>
			{/if}
		</div>
	{:else if phase === 'play'}
		<div class="fs-play">
			<div class="fs-bar">
				<span class="fs-bar-kicker">Madness Slot · free spins</span>
				<span class="fs-bar-won"><small>Won</small><b class="num">{won.toLocaleString('en-US')} 🍔</b><i>=</i><b class="num cash">${cash.toLocaleString('en-US')}</b></span>
				<span class="fs-bar-left"><b class="num">{left}</b><small>/ {FREE_SPINS_N} left</small></span>
			</div>
			<div class="fs-machine" bind:this={machineEl}>
				<div class="fs-fit" bind:this={fitEl} style:zoom={zoom}>
					<Machine balance={0} {free} />
				</div>
			</div>
			<p class="fs-hint">Space or SPIN · a spin starts by itself after 5 s</p>
		</div>
	{:else}
		<div class="fs-stage">
			<button type="button" class="fs-total" onclick={done}>
				<span class="fs-kicker">Free spins over</span>
				<span class="fs-burgers num">{won.toLocaleString('en-US')} 🍔</span>
				<span class="fs-cash num">+${cash.toLocaleString('en-US')}</span>
				<span class="fs-sub">Burgers won turn into cash</span>
				<span class="fs-go">Back to the madness ▸</span>
			</button>
		</div>
	{/if}
</div>

<style>
	.fs {
		position: fixed;
		inset: 0;
		z-index: 950;
		display: grid;
		background:
			radial-gradient(ellipse at 50% 38%, rgba(255, 170, 70, 0.1), transparent 60%),
			radial-gradient(ellipse at 50% 50%, rgba(8, 6, 4, 0.45), rgba(4, 3, 2, 0.88) 75%);
		color: #f3e6cc;
		font-family: Bahnschrift, 'DIN Alternate', 'Segoe UI', system-ui, sans-serif;
		overflow: hidden;
	}
	.fs-stage {
		display: grid;
		place-items: center;
		align-content: center;
		gap: clamp(0.4rem, 2vh, 1.1rem);
		padding: 1rem;
		min-height: 0;
	}
	.fs-title {
		text-align: center;
		display: grid;
		gap: 0.15rem;
	}
	.fs-kicker {
		font-size: 0.78rem;
		letter-spacing: 0.32em;
		text-transform: uppercase;
		color: #d9b46a;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.8);
	}
	.fs-big {
		margin: 0;
		font-size: clamp(1.8rem, 6vh, 3.2rem);
		font-weight: 800;
		letter-spacing: 0.04em;
		line-height: 1;
		background: linear-gradient(180deg, #fff6d6 0%, #ffd060 38%, #ff8a1e 62%, #c8441a 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		-webkit-text-fill-color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 2px 0 rgba(40, 10, 0, 0.9)) drop-shadow(0 0 18px rgba(255, 120, 30, 0.35));
	}
	.fs-sub {
		font-size: 0.95rem;
		color: #cdbb98;
		min-height: 1.3em;
	}

	/* the wheel */
	.fs-wheel-wrap {
		position: relative;
		width: min(78vw, 52vh, 420px);
		aspect-ratio: 1;
		filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.7)) drop-shadow(0 0 40px rgba(255, 150, 50, 0.12));
	}
	.fs-wheel {
		all: unset;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		cursor: pointer;
		transition: transform 0.15s ease;
	}
	.fs-wheel:not(:disabled):hover {
		transform: scale(1.015);
	}
	.fs-wheel:not(:disabled):active {
		transform: scale(0.99);
	}
	.fs-wheel:focus-visible {
		outline: 3px solid #ffd060;
		outline-offset: 4px;
	}
	.fs-wheel:disabled {
		cursor: default;
	}
	.fs-wheel svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.fs-rot {
		transform-origin: 0 0;
	}
	.fs-rot.turning {
		transition: transform 4.6s cubic-bezier(0.12, 0.68, 0.08, 1);
	}
	.fs-label {
		font: 800 9.5px Bahnschrift, 'Segoe UI', system-ui, sans-serif;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		paint-order: stroke;
		stroke: rgba(0, 0, 0, 0.55);
		stroke-width: 2px;
	}
	.fs-rot path.hit {
		animation: fs-hit 0.5s ease-in-out infinite alternate;
	}
	@keyframes fs-hit {
		to {
			filter: brightness(1.5) saturate(1.2);
		}
	}
	.fs-bulb {
		fill: #ffd98a;
		filter: drop-shadow(0 0 2px rgba(255, 200, 90, 0.9));
		animation: fs-bulb 0.9s steps(1) infinite;
	}
	.fs-bulb.odd {
		animation-delay: 0.45s;
	}
	@keyframes fs-bulb {
		50% {
			fill: #6a4a1a;
			filter: none;
		}
	}
	.fs-hub-text {
		font: 800 10px Bahnschrift, 'Segoe UI', system-ui, sans-serif;
		letter-spacing: 0.08em;
		fill: #2b2f35;
	}
	.fs-pointer {
		position: absolute;
		left: 50%;
		top: -4%;
		width: 13%;
		transform: translateX(-50%);
		z-index: 2;
		filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 0.6));
	}
	.landed .fs-pointer {
		animation: fs-nudge 0.35s ease-out;
	}
	@keyframes fs-nudge {
		40% {
			transform: translateX(-50%) rotate(-10deg);
		}
	}
	.fs-logo {
		width: min(80vw, 360px);
		animation: fs-pop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	@keyframes fs-pop {
		from {
			transform: scale(0.6);
			opacity: 0;
		}
	}

	/* playing the machine */
	.fs-play {
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-height: 0;
		height: 100%;
	}
	.fs-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		flex-wrap: wrap;
		padding: 0.55rem max(1rem, calc((100% - 760px) / 2));
		background: linear-gradient(180deg, rgba(30, 22, 14, 0.96), rgba(14, 10, 7, 0.92));
		border-bottom: 1px solid rgba(255, 200, 110, 0.25);
		box-shadow:
			0 6px 18px rgba(0, 0, 0, 0.55),
			inset 0 1px 0 rgba(255, 230, 170, 0.12);
	}
	.fs-bar-kicker {
		font-size: 0.72rem;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: #d9b46a;
	}
	.fs-bar-won {
		display: inline-flex;
		align-items: baseline;
		gap: 0.4rem;
		font-size: 1.05rem;
	}
	.fs-bar-won small,
	.fs-bar-left small {
		font-size: 0.72rem;
		color: #b9a682;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.fs-bar-won i {
		font-style: normal;
		color: #8c7c60;
	}
	.fs-bar-won .cash {
		color: #ffcf5a;
		text-shadow: 0 0 10px rgba(255, 170, 40, 0.4);
	}
	.fs-bar-left {
		display: inline-flex;
		align-items: baseline;
		gap: 0.3rem;
		padding: 0.2rem 0.7rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #3a2a16, #1d140b);
		box-shadow:
			inset 0 1px 0 rgba(255, 220, 150, 0.2),
			0 2px 6px rgba(0, 0, 0, 0.5);
	}
	.fs-bar-left b {
		font-size: 1.2rem;
		color: #fff0c8;
	}
	.fs-machine {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.75rem max(0.75rem, calc((100% - 760px) / 2)) 1rem;
		min-height: 0;
	}
	.fs-fit {
		max-width: 760px;
		margin-inline: auto;
	}
	.fs-hint {
		text-align: center;
		font-size: 0.75rem;
		color: #9d8c6d;
		padding: 0.35rem 1rem 0.6rem;
		background: linear-gradient(0deg, rgba(10, 7, 5, 0.9), transparent);
	}

	/* the total */
	.fs-total {
		all: unset;
		cursor: pointer;
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		padding: 1.6rem 2.4rem 1.3rem;
		border-radius: 22px;
		background: linear-gradient(180deg, #2c2014, #140e09);
		border: 1px solid rgba(255, 205, 120, 0.3);
		box-shadow:
			0 24px 60px rgba(0, 0, 0, 0.7),
			0 0 60px rgba(255, 140, 40, 0.15),
			inset 0 1px 0 rgba(255, 235, 180, 0.18);
		animation: fs-pop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
		text-align: center;
	}
	.fs-total:focus-visible {
		outline: 3px solid #ffd060;
		outline-offset: 4px;
	}
	.fs-burgers {
		font-size: 1.1rem;
		color: #d8c7a4;
	}
	.fs-cash {
		font-size: clamp(2.4rem, 9vh, 4.2rem);
		font-weight: 800;
		line-height: 1;
		background: linear-gradient(180deg, #fff6d6 0%, #ffd060 40%, #ff8a1e 70%, #b8340e 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 3px 0 rgba(40, 10, 0, 0.9));
	}
	.fs-go {
		margin-top: 0.6rem;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		padding: 0 1.3rem;
		border-radius: 999px;
		font-weight: 700;
		letter-spacing: 0.06em;
		color: #2a1606;
		background: linear-gradient(180deg, #ffe7a0, #e0a238 60%, #a8681a);
		box-shadow:
			0 4px 12px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.6);
		transition: transform 0.12s ease, filter 0.12s ease;
	}
	.fs-total:hover .fs-go {
		filter: brightness(1.08);
		transform: translateY(-1px);
	}
	.fs-total:active .fs-go {
		transform: translateY(1px);
	}

	@media (prefers-reduced-motion: reduce) {
		.fs-rot.turning {
			transition-duration: 0.3s;
		}
		.fs-bulb,
		.fs-rot path.hit {
			animation: none;
		}
	}
</style>

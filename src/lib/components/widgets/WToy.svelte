<script lang="ts">
	/** A lava lamp for the header: blobs rise and fall; a tap changes the colour and sends up bubbles. */
	import { W } from '#lib/i18n/widgets.ts';

	const uid = $props.id();
	const COLOURS = [
		['#ff3d1f', '#ffb21f'],
		['#2fdc6a', '#c6ff4a'],
		['#a14dff', '#ff5cd6'],
		['#1fb6ff', '#7ff0ff'],
		['#ffcc33', '#ff6a00']
	];
	let c = $state(0);
	let pops = $state<number[]>([]);
	let n = 0;
	function tap() {
		c = (c + 1) % COLOURS.length;
		const id = ++n;
		pops = [...pops, id];
		setTimeout(() => (pops = pops.filter((p) => p !== id)), 1400);
	}
	const [a, b] = $derived(COLOURS[c]);
</script>

<button type="button" class="ll" onclick={tap} aria-label={W.toy.label} title={W.toy.tap}>
	<svg viewBox="0 0 80 190" aria-hidden="true">
		<defs>
			<clipPath id="g-{uid}"><path d="M28 34 L52 34 L64 140 L16 140 Z" /></clipPath>
			<linearGradient id="l-{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={b} /><stop offset="1" stop-color={a} /></linearGradient>
			<filter id="goo-{uid}"><feGaussianBlur stdDeviation="3" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 18 -8" /></filter>
		</defs>
		<!-- cap -->
		<path d="M30 10 L50 10 L54 34 L26 34 Z" fill="#9aa3ab" stroke="#2a2f33" stroke-width="2" />
		<!-- glass -->
		<path d="M28 34 L52 34 L64 140 L16 140 Z" fill="#1a0c1f" stroke="#2a2f33" stroke-width="2" />
		<g clip-path="url(#g-{uid})">
			<rect x="10" y="34" width="60" height="106" fill="url(#l-{uid})" opacity="0.18" />
			<g filter="url(#goo-{uid})" fill="url(#l-{uid})">
				<circle class="bl b1" cx="38" cy="120" r="11" />
				<circle class="bl b2" cx="46" cy="100" r="8" />
				<circle class="bl b3" cx="33" cy="80" r="7" />
				<circle class="bl b4" cx="42" cy="60" r="6" />
				<ellipse cx="40" cy="140" rx="30" ry="9" />
				{#each pops as p (p)}
					<circle class="pop" cx={30 + ((p * 7) % 20)} cy="130" r="5" />
				{/each}
			</g>
		</g>
		<path d="M30 40 L34 40 L26 130 L22 130 Z" fill="#fff" opacity="0.12" />
		<!-- base -->
		<path d="M16 140 L64 140 L56 186 L24 186 Z" fill="#9aa3ab" stroke="#2a2f33" stroke-width="2" />
		<path d="M20 150 L60 150" stroke="#2a2f33" stroke-width="2" />
	</svg>
	<span class="ll-glow" style:background="radial-gradient(closest-side, {a}66, transparent)"></span>
</button>

<style>
	.ll {
		position: relative;
		display: block;
		width: 90px;
		height: 200px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.ll svg {
		position: relative;
		z-index: 1;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 6px 8px rgb(0 0 0 / 0.5));
	}
	.ll-glow {
		position: absolute;
		inset: 10% -30% 15%;
		filter: blur(6px);
		transition: background 0.4s;
	}
	.bl {
		animation: ll-float 9s ease-in-out infinite;
	}
	.b2 {
		animation-duration: 11s;
		animation-delay: -3s;
	}
	.b3 {
		animation-duration: 8s;
		animation-delay: -5s;
	}
	.b4 {
		animation-duration: 12s;
		animation-delay: -2s;
	}
	@keyframes ll-float {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-70px);
		}
	}
	.pop {
		animation: ll-pop 1.4s ease-out forwards;
	}
	@keyframes ll-pop {
		to {
			transform: translateY(-100px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bl,
		.pop {
			animation: none;
		}
	}
</style>

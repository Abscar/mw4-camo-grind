<!--
	The per-card extras of the picked card look (cardSkin.svelte.ts), drawn behind a weapon-class
	card's content (Abscar only; the CSS in app.css "Weapon-card looks" shows it):
	- ghillie: two big weed leaves poking out of the moss in the bottom corners
	- t800: the red-chrome endoskeleton skull in the bottom-right corner with a HUD readout of this
	  class (number, name, %, next camo to grind) and a red scan line sweeping down
	- crate: the class's stencil ("BLADES", "12 GAUGE" …), a lot number, an INSPECTED stamp, arrows
	Purely decoration: aria-hidden, no clicks.
-->
<script lang="ts">
	import { cardSkin } from '#lib/cardSkin.svelte.ts';
	import { skull, weedLeaf } from '#lib/cardSkinArt.ts';
	import { t } from '#lib/i18n/en.ts';

	let { classId, number, name, pct, next }: { classId: string; number: number; name: string; pct: number; next: string } =
		$props();

	const uid = $props.id();
	const no = $derived(String(number).padStart(2, '0'));
	const stencil = $derived(t.cardSkin.stencil[classId] ?? name.toUpperCase());
	const bar = (p: number) => '█'.repeat(Math.round(p / 12.5)).padEnd(8, '░');
</script>

{#if cardSkin.current !== 'metal'}
	<div class="card-deco" aria-hidden="true" data-look={cardSkin.current}>
		{#if cardSkin.current === 'ghillie'}
			<svg class="cd-leaf cd-leaf-r" viewBox="-60 -60 120 120">
				<g transform="rotate(-28) scale(1.15)">{@html weedLeaf('#5a9a32', '#2a5214')}</g>
			</svg>
			<svg class="cd-leaf cd-leaf-l" viewBox="-60 -60 120 120">
				<g transform="rotate(24) scale(.9)">{@html weedLeaf('#4a822a', '#22440f')}</g>
			</svg>
		{:else if cardSkin.current === 't800'}
			<div class="cd-scan"></div>
			<svg class="cd-skull" viewBox="0 0 200 240">{@html skull(`${uid}-`)}</svg>
			<pre class="cd-hud">ANALYSIS:
<b>CLASS {no} // {name.toUpperCase()}</b>
CAMO MATCH .. <b>{pct}%</b>
{bar(pct)}
TARGET: <b>{next}</b>
MISSION: <b>GRIND</b><span class="cd-cur">█</span></pre>
			<pre class="cd-hud cd-hud-r">CPU 101
<b>ONLINE</b></pre>
		{:else}
			<svg class="cd-crate" viewBox="0 0 340 120" preserveAspectRatio="xMaxYMax meet">
				<defs>
					<filter id="{uid}-r"
						><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" /><feComposite
							in="SourceGraphic"
							in2="n"
							operator="arithmetic"
							k1="0"
							k2="1.5"
							k3="-0.55"
							k4="0"
						/></filter
					>
				</defs>
				<g fill="#170f06" filter="url(#{uid}-r)">
					<text x="326" y="58" text-anchor="end" font-size="40" letter-spacing="3" opacity=".62" transform="rotate(-3 326 58)"
						>{stencil}</text
					>
					<text x="326" y="80" text-anchor="end" font-size="11" letter-spacing="2.5" opacity=".55"
						>CLASS {no} // HANDLE W/ CARE</text
					>
					<text x="104" y="104" font-size="12" letter-spacing="2" opacity=".55">LOT 0420-AB</text>
					<path d="M268 108 l8 -14 l8 14 h-5 v10 h-6 v-10Z M290 108 l8 -14 l8 14 h-5 v10 h-6 v-10Z" opacity=".45" />
				</g>
				<g transform="translate(56 76) rotate(-12)" opacity=".6" filter="url(#{uid}-r)">
					<circle r="27" fill="none" stroke="#8a1a0a" stroke-width="3" />
					<circle r="21" fill="none" stroke="#8a1a0a" stroke-width="1.2" />
					<text y="-4" text-anchor="middle" font-size="8" fill="#8a1a0a" letter-spacing="1">INSPECTED</text>
					<text y="9" text-anchor="middle" font-size="10" fill="#8a1a0a">ABSCAR</text>
				</g>
			</svg>
		{/if}
	</div>
{/if}

<style>
	.card-deco {
		display: none;
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
	}
	:global([data-theme='blackout'][data-card]) .card-deco {
		display: block;
	}
	.cd-leaf {
		position: absolute;
		filter: drop-shadow(2px 4px 4px rgb(0 0 0 / 0.75));
	}
	.cd-leaf-r {
		width: 150px;
		right: -26px;
		bottom: -30px;
	}
	.cd-leaf-l {
		width: 104px;
		left: -30px;
		bottom: -26px;
		opacity: 0.85;
	}
	.cd-skull {
		position: absolute;
		width: 196px;
		right: -18px;
		bottom: -34px;
		opacity: 0.9;
	}
	.cd-skull :global(.cd-eye) {
		animation: cd-eye 2.2s ease-in-out infinite;
	}
	.cd-hud {
		position: absolute;
		left: 14px;
		bottom: 10px;
		margin: 0;
		font: 10px/1.4 Consolas, 'Cascadia Mono', monospace;
		color: #ff5a46;
		text-shadow: 0 0 4px #ff2a14;
		opacity: 0.9;
		animation: cd-flick 7s infinite;
	}
	.cd-hud b {
		color: #fff0ec;
		font-weight: 400;
	}
	.cd-hud-r {
		left: auto;
		right: 12px;
		bottom: auto;
		top: 12px;
		text-align: right;
		font-size: 9px;
		opacity: 0.55;
		display: none;
	}
	.cd-cur {
		animation: cd-blink 1s steps(1) infinite;
	}
	.cd-scan {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 46px;
		background: linear-gradient(transparent, rgb(255 40 30 / 0.16) 70%, rgb(255 110 90 / 0.42) 96%, transparent);
		animation: cd-scan 5s linear infinite;
	}
	.cd-crate {
		position: absolute;
		right: 4px;
		bottom: 6px;
		width: min(100% - 8px, 340px);
		font-family: Stencil, 'Bahnschrift', Impact, sans-serif;
		font-weight: 700;
	}
	@keyframes cd-eye {
		50% {
			opacity: 0.55;
		}
	}
	@keyframes cd-blink {
		50% {
			opacity: 0;
		}
	}
	@keyframes cd-flick {
		0%,
		91%,
		100% {
			opacity: 0.9;
		}
		93% {
			opacity: 0.35;
		}
		95% {
			opacity: 0.85;
		}
		96% {
			opacity: 0.45;
		}
	}
	@keyframes cd-scan {
		from {
			transform: translateY(-60px);
		}
		to {
			transform: translateY(1400px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cd-scan {
			display: none;
		}
		.cd-skull :global(.cd-eye),
		.cd-hud,
		.cd-cur {
			animation: none;
		}
	}
</style>

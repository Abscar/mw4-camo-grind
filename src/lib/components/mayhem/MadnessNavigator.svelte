<script lang="ts">
	import MadIcon from './MadIcon.svelte';
	/**
	 * The navigator in your car (trips.ts; 2026-12-02, the user: "man hoppar in i sin bil, går in i sin gps/navigator
	 * väljer location"): the station of your own garage. The screen is a GPT picture (tripPics 'nav': the unit in the
	 * dashboard, its glass empty), the route and the words are laid on its glass; the places sit beside it as cards.
	 * Drive there = the highway (MadnessTrip); a place you have driven to once can be reached at once.
	 */
	import { TRIP_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { canSkip, CRUISE, listed, PLACES, POLAREN, type Place, type TripSave } from '#lib/mayhem/trips.ts';
	import { soppaOpen, SOPPA_TEXT as S } from '#lib/mayhem/soppa.ts';
	import { tripUrl } from '#lib/mayhem/tripPics.ts';

	interface Props {
		/** your car's nickname (null = the old sedan) */
		car: string | null;
		trips: TripSave;
		ondrive: (p: Place) => void;
		onskip: (p: Place) => void;
	}
	let { car, trips, ondrive, onskip }: Props = $props();

	let at = $state(0);
	/** the open places and the hidden spots you have found on a free drive */
	const list = $derived(listed(trips));
	const place = $derived(list[Math.min(at, list.length - 1)]);
	const known = $derived(canSkip(trips, place.id));
	const nav = tripUrl('nav');
	/** Soppatorsk: Polaren's missed call while the quest is going (to Macken for the diesel, then to him) */
	const quest = $derived(soppaOpen(trips.soppa));
	const macken = PLACES.find((p) => p.id === 'macken');
</script>

<div class="nv">
	<div class="nv-unit" class:painted={!!nav} style:background-image={nav ? `url(${nav})` : null}>
		<div class="nv-glass">
			<p class="nv-k">{T.pick}</p>
			<!-- the route: you, the highway, the exit, the place -->
			<svg class="nv-map" viewBox="0 0 300 120" aria-hidden="true">
				<path class="nv-road" d="M24 96 C 70 96, 80 40, 150 40 S 236 62, 276 24" />
				<path class="nv-line" d="M24 96 C 70 96, 80 40, 150 40 S 236 62, 276 24" />
				<circle class="nv-me" cx="24" cy="96" r="6" />
				<circle class="nv-pin-glow" cx="276" cy="24" r="12" />
				<circle class="nv-pin" cx="276" cy="24" r="6" />
			</svg>
			<p class="nv-here">{T.youAre} · HQ</p>
			<h3 class="nv-name font-head">{place.name}</h3>
			<p class="nv-dist num">{T.km(place.km)} <span>· {T.mins}</span></p>
		</div>
	</div>

	<div class="nv-side">
		{#if quest}
			<div class="nv-quest" role="note">
				<p class="nv-quest-k font-head"><span class="nv-quest-dot" aria-hidden="true"></span>{S.title}</p>
				<p class="nv-quest-t">{trips.soppa === 'can' ? S.canCall : S.call}</p>
				{#if trips.soppa === 'can'}
					<button type="button" class="mh-btn primary" onclick={() => ondrive(POLAREN)}>{S.toHim}</button>
				{:else if macken}
					<button type="button" class="mh-btn" onclick={() => ondrive(macken)}>{S.toMacken}</button>
				{/if}
			</div>
		{/if}
		<div class="nv-list" role="listbox" aria-label={T.pick}>
			{#each list as p, i (p.id)}
				<button type="button" class="nv-card" role="option" aria-selected={i === at} onclick={() => (at = i)}>
					<span class="nv-card-n font-head">{p.name}</span>
					<span class="nv-card-b">{p.blurb}</span>
					<span class="nv-card-d num">{T.km(p.km)}{#if canSkip(trips, p.id)} · <MadIcon id="check" />{/if}</span>
				</button>
			{/each}
		</div>
		<p class="nv-car">{car ? T.car(car) : T.noCar}</p>
		<div class="nv-go">
			<button type="button" class="mh-btn primary nv-drive" onclick={() => ondrive(place)}>{T.go}</button>
			{#if known}
				<button type="button" class="mh-btn" onclick={() => onskip(place)}>{T.skip}</button>
			{/if}
		</div>
		<p class="mh-note">{known ? T.skipHelp : T.firstHelp}</p>
		<div class="nv-cruise">
			<button type="button" class="mh-btn" onclick={() => ondrive(CRUISE)}>{T.cruise}</button>
			<p class="mh-note">{T.cruiseHelp}</p>
		</div>
		<p class="mh-note">{T.how}</p>
		<p class="mh-note nv-soon">{T.soon}</p>
	</div>
</div>

<style>
	/* Polaren's missed call: an amber note like his hazard lights, above the places */
	.nv-quest {
		display: grid;
		gap: 8px;
		justify-items: start;
		margin-bottom: 12px;
		padding: 12px 14px;
		border-radius: var(--mx-r-md, 10px);
		border: 1px solid rgb(255 170 60 / 0.45);
		background: linear-gradient(180deg, rgb(255 170 60 / 0.14), rgb(255 170 60 / 0.04));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.06);
	}
	.nv-quest-k {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 17px;
		letter-spacing: 0.04em;
		color: #ffd79a;
	}
	.nv-quest-dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: #ffae3c;
		box-shadow: 0 0 10px #ffae3c;
		animation: nv-blink 0.9s steps(1) infinite;
	}
	@keyframes nv-blink {
		50% {
			opacity: 0.15;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nv-quest-dot {
			animation: none;
		}
	}
	.nv-quest-t {
		margin: 0;
		font-size: 14px;
		line-height: 1.4;
		color: rgb(250 238 220 / 0.92);
	}
	/* "Just go for a drive": a wide second button under the destination's own */
	.nv-cruise {
		display: grid;
		gap: 6px;
		justify-items: start;
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid rgb(255 255 255 / 0.08);
	}
	.nv-cruise .mh-note {
		margin: 0;
	}
	.nv {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: 18px;
		align-items: start;
		color: #fff;
	}
	@media (max-width: 720px) {
		.nv {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	/* the unit: the painted picture when it is there, else a dark raised screen in the menu skin */
	.nv-unit {
		position: relative;
		aspect-ratio: 3 / 2;
		border-radius: var(--mx-r-lg);
		background: linear-gradient(180deg, #1a2026, #0b0e12) center / cover no-repeat;
		border: 1px solid rgb(255 255 255 / 0.1);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 0 0 1px rgb(0 0 0 / 0.6),
			var(--mx-shadow-lg);
		overflow: hidden;
	}
	/* the glass: where the picture's screen is (measured on the painting; the plain unit uses nearly all of it) */
	.nv-glass {
		position: absolute;
		inset: 7% 6%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto auto auto;
		padding: 4% 5%;
		border-radius: 10px;
		background:
			radial-gradient(120% 90% at 50% 0%, rgb(120 220 190 / 0.1), transparent 60%),
			linear-gradient(180deg, rgb(9 20 22 / 0.94), rgb(5 11 13 / 0.96));
		box-shadow: inset 0 0 0 1px rgb(150 240 210 / 0.14);
	}
	.nv-unit.painted .nv-glass {
		/* where the glass is on the painting (nav.webp: 16.3 / 15.6 % in from the left / top, 79.8 / 70.8 % to its right / bottom) */
		inset: 17.5% 21.5% 31% 17.8%;
		padding: 1.5% 2.5%;
		background: none;
		box-shadow: none;
	}
	.nv-k {
		margin: 0;
		font-size: 12px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: rgb(170 240 215 / 0.75);
	}
	.nv-map {
		width: 100%;
		height: 100%;
		min-height: 0;
	}
	.nv-road {
		fill: none;
		stroke: rgb(150 190 185 / 0.22);
		stroke-width: 9;
		stroke-linecap: round;
	}
	.nv-line {
		fill: none;
		stroke: #f2f8fb;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-dasharray: 9 7;
		filter: drop-shadow(0 0 4px rgb(210 240 255 / 0.7));
		animation: nv-run 1.6s linear infinite;
	}
	@keyframes nv-run {
		to {
			stroke-dashoffset: -32;
		}
	}
	.nv-me {
		fill: #f2f8fb;
	}
	.nv-pin {
		fill: #58e08a;
	}
	.nv-pin-glow {
		fill: rgb(88 224 138 / 0.25);
		animation: nv-pulse 1.8s ease-in-out infinite;
		transform-origin: 276px 24px;
	}
	@keyframes nv-pulse {
		50% {
			transform: scale(1.5);
			opacity: 0.3;
		}
	}
	.nv-here {
		margin: 0;
		font-size: 11px;
		letter-spacing: 0.08em;
		color: rgb(200 220 215 / 0.6);
	}
	.nv-name {
		margin: 2px 0 0;
		font-size: clamp(22px, 3.4vw, 34px);
		letter-spacing: 0.04em;
		line-height: 1.05;
		color: #f2f8fb;
		text-shadow: 0 0 18px rgb(88 224 138 / 0.35);
	}
	.nv-dist {
		margin: 2px 0 0;
		font-size: 14px;
		color: #9ff0c0;
	}
	.nv-dist span {
		color: rgb(200 220 215 / 0.6);
	}
	.nv-side {
		display: grid;
		gap: 12px;
	}
	.nv-list {
		display: grid;
		gap: 10px;
	}
	.nv-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 2px 10px;
		min-height: 64px;
		padding: 12px 16px;
		text-align: left;
		color: inherit;
		border-radius: var(--mx-r);
		background: var(--mx-card);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.12s;
	}
	.nv-card:hover {
		transform: translateY(-1px);
		border-color: rgb(140 230 180 / 0.45);
	}
	.nv-card:active {
		transform: translateY(1px);
	}
	.nv-card[aria-selected='true'] {
		border-color: rgb(120 230 170 / 0.7);
		background:
			radial-gradient(120% 140% at 0% 0%, rgb(88 224 138 / 0.16), transparent 60%),
			var(--mx-card);
	}
	.nv-card-n {
		font-size: 20px;
		letter-spacing: 0.03em;
	}
	.nv-card-d {
		grid-row: 1;
		grid-column: 2;
		align-self: center;
		font-size: 13px;
		color: #9ff0c0;
	}
	.nv-card-b {
		grid-column: 1 / -1;
		font-size: 13px;
		color: var(--mx-dim);
	}
	.nv-car {
		margin: 0;
		padding: 8px 14px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		font-size: 13px;
		justify-self: start;
	}
	.nv-go {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.nv-drive {
		min-width: 170px;
	}
	.nv-soon {
		opacity: 0.7;
	}
	@media (prefers-reduced-motion: reduce) {
		.nv-line,
		.nv-pin-glow {
			animation: none;
		}
	}
</style>

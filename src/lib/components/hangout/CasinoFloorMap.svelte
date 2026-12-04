<!--
	The casino floor from above (floorMap.ts; 2026-11-28, the user: "lobbyn … så man ser den ovanifrån. Typ som man
	ser på gamla Pokémon-spel … visualisera kasino-lobbyn. Inte bara en grön plattmark"). Our own top-down map in
	the old handheld-RPG style: carpet, marble aisles, a neon sign, the six slot machine rows, the roulette and
	blackjack tables, the Case Battles crates, the bank counter, the donation jar, the staff door, the lobby
	fountain and a corridor of hideout doors. Everyone in the casino stands where they play and walks there when
	they switch; tap a place to go there, a door to visit that hideout, a person to wave (or yourself to say
	something). Phones scroll it sideways.
-->
<script lang="ts">
	import { t } from '#lib/i18n/en.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import { hangout } from '#lib/hangout.svelte.ts';
	import { pingOn, sayOn, waveOn, SAYS, type Say } from '#lib/hangout.ts';
	import { hasHideout } from '#lib/hideout.ts';
	import { DOORS, DOOR_Y, MAP_H, MAP_W, ZONES, doorX, spots, type Zone } from '#lib/floorMap.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import HangOp from './HangOp.svelte';
	import floor from '#lib/assets/casino/lobby-floor.webp';

	let { games, game, onPick, onVisit }: { games: Record<string, string>; game: string; onPick: (g: string) => void; onVisit: (memberId: string) => void } = $props();
	const h = t.hang;
	const m = t.hang.map;
	const meId = $derived(squad.me?.id ?? null);
	const people = $derived(hangout.people);
	const isAdmin = $derived(squad.entries.find((e) => e.id === meId)?.member.op === 'abscar');
	const zones = $derived(ZONES.filter((z) => z.id !== 'admin' || isAdmin || people.some(([, p]) => p.w === 'admin')));
	/** Hideout doors: squad members who own one (you first). */
	const doors = $derived(
		squad.entries
			.filter((e) => hasHideout(e.mine ? squad.hideout : e.member.hideout))
			.sort((a, b) => (a.mine ? -1 : b.mine ? 1 : a.member.name.localeCompare(b.member.name)))
			.slice(0, DOORS)
			.map((e) => ({ id: e.id, name: e.mine ? h.you : e.member.name }))
	);
	const where = $derived(spots(people.map(([id, p]) => ({ id, w: p.w })), doors.map((d) => d.id)));
	const nameOf = (id: string) => squad.entries.find((e) => e.id === id)?.member.name ?? people.find(([x]) => x === id)?.[1].name ?? '?';
	function whereText(w: string): string {
		if (w.startsWith('ho:')) return h.inHideout(nameOf(w.slice(3)));
		return games[w] ?? h.inLobby;
	}
	const hasHo = (id: string) => hasHideout(squad.entries.find((e) => e.id === id)?.member.hideout);
	const pct = (x: number, y: number) => `left:${(x / MAP_W) * 100}%;top:${(y / MAP_H) * 100}%`;
	const box = (z: Pick<Zone, 'x' | 'y' | 'w' | 'h'>) => `left:${(z.x / MAP_W) * 100}%;top:${(z.y / MAP_H) * 100}%;width:${(z.w / MAP_W) * 100}%;height:${(z.h / MAP_H) * 100}%`;

	let width = $state(800);
	const sz = $derived(Math.round(Math.max(28, Math.min(58, width * 0.052))));

	/** Walking: a little bob while someone moves to a new place. */
	let walking = $state<Record<string, boolean>>({});
	const last = new Map<string, string>();
	$effect(() => {
		for (const [id, [x, y]] of where) {
			const key = `${x},${y}`;
			const was = last.get(id);
			last.set(id, key);
			if (was && was !== key) {
				walking = { ...walking, [id]: true };
				setTimeout(() => (walking = { ...walking, [id]: false }), 1500);
			}
		}
	});

	let menu = $state<string | null>(null);
	async function wave(id: string) {
		menu = null;
		if (await hangout.wave(id)) toast.show(h.waved(nameOf(id)));
	}
	async function say(k: Say) {
		menu = null;
		await hangout.say(k);
	}
	const fmt = (n: number) => n.toLocaleString('en-US');

	/** Phones: scroll the map so you are in view. */
	let scroller = $state<HTMLElement>();
	let scrolled = false;
	$effect(() => {
		const me = meId ? where.get(meId) : null;
		if (!scroller || !me || scrolled || scroller.scrollWidth <= scroller.clientWidth) return;
		scrolled = true;
		scroller.scrollLeft = (me[0] / MAP_W) * scroller.scrollWidth - scroller.clientWidth / 2;
	});
</script>

<div class="fm-scroll" bind:this={scroller}>
	<div class="fm" bind:clientWidth={width} style:--sz="{sz}px">
		<!-- the floor itself: a GPT painting (2026-12-04, the user: "fixa till kasinolobbyn så att den är finare") -->
		<img class="fm-floor" src={floor} alt="" width="1536" height="1024" loading="lazy" decoding="async" draggable="false" />
		<svg class="fm-art" viewBox="0 0 {MAP_W} {MAP_H}" aria-hidden="true" focusable="false">
			<!-- the name in the painted neon sign -->
			<text class="fm-neon" x="160.4" y="15.4" text-anchor="middle" font-size="8.4" font-weight="900" fill="#fff0fb" letter-spacing="0.8">BURGICASINO</text>
			{#each zones as z (z.id)}
				{#if z.kind !== 'lobby' && z.kind !== 'hideout' && z.kind !== 'admin'}
					<text class="fm-label" x={z.x + z.w / 2} y={z.y - 1.6} text-anchor="middle" font-size="5" font-weight="800">{games[z.id] ?? z.id}</text>
				{/if}
			{/each}
			<text class="fm-label" x="217" y="139" text-anchor="middle" font-size="5" font-weight="800">{m.lobby}</text>
			<text class="fm-label" x="84" y="143" text-anchor="middle" font-size="5" font-weight="800">{m.hideouts}</text>
			<!-- whose hideout each painted door is -->
			{#each doors as d, i (d.id)}
				<rect class="fm-plate" x={doorX(i) - 10} y={DOOR_Y - 6.4} width="20" height="5.6" rx="1.4" />
				<text x={doorX(i)} y={DOOR_Y - 2.4} text-anchor="middle" font-size="3.4" font-weight="800" fill="#ffe2b0">{d.name.slice(0, 10)}</text>
			{/each}
		</svg>

		<!-- places you can tap -->
		{#each zones as z (z.id)}
			{#if z.id !== 'lobby' && z.id !== 'hideout'}
				<button type="button" class="fm-zone" class:here={game === z.id} style={box(z)} aria-label={m.goTo(games[z.id] ?? z.id)} title={games[z.id]} onclick={() => onPick(z.id)}></button>
			{/if}
		{/each}
		<button type="button" class="fm-zone" class:here={game === 'hideout'} style={box({ x: 8, y: 136, w: 152, h: 34 })} aria-label={m.goTo(games.hideout)} onclick={() => onPick('hideout')}></button>
		{#each doors as d, i (d.id)}
			<button type="button" class="fm-zone fm-door" style={box({ x: doorX(i) - 8, y: DOOR_Y - 10, w: 16, h: 28 })} aria-label={t.hang.visit(d.name)} onclick={() => onVisit(d.id)}></button>
		{/each}

		<!-- the people -->
		{#each people as [id, p] (id)}
			{@const at = where.get(id) ?? [219, 142]}
			{@const ping = pingOn(p, hangout.now)}
			{@const line = sayOn(p, hangout.now)}
			{@const wv = waveOn(p, hangout.now)}
			<div class="fm-op" class:me={id === meId} class:walking={walking[id]} class:low={at[1] > MAP_H * 0.6} style={pct(at[0], at[1])} data-op={id}>
				{#if ping}{#key ping.at}<span class="fm-ping font-head" role="status"><span class="ring" aria-hidden="true"></span>{h.won(fmt(ping.n))}</span>{/key}{/if}
				{#if line}{#key `${line}${p.say?.at}`}<span class="fm-say font-head">{h.says[line]}</span>{/key}{/if}
				{#if wv}{#key wv.at}<span class="fm-wave" aria-label={h.waveTo(nameOf(wv.to))}>👋</span>{/key}{/if}
				<span class="fm-sign font-head" title={whereText(p.w)}>{whereText(p.w)}</span>
				<button type="button" class="fm-who" aria-expanded={menu === id} aria-label={id === meId ? h.sayLabel : h.menuFor(p.name)} onclick={() => (menu = menu === id ? null : id)}>
					<span class="fm-shadow" aria-hidden="true"></span>
					<HangOp {id} name={p.name} op={p.op} size={sz} />
				</button>
				<span class="fm-name font-head">{id === meId ? h.you : p.name}</span>
				{#if menu === id}
					<div class="fm-menu" role="group" aria-label={id === meId ? h.sayLabel : h.menuFor(p.name)}>
						{#if id === meId}
							{#each SAYS as k (k)}<button type="button" class="chip" onclick={() => say(k)}>{h.says[k]}</button>{/each}
						{:else}
							<button type="button" class="btn btn-sm" onclick={() => wave(id)}>👋 {h.waveTo(p.name)}</button>
							{#if hasHo(id)}<button type="button" class="btn btn-sm" onclick={() => ((menu = null), onVisit(id))}>🏠 {h.visit(p.name)}</button>{/if}
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>

<style>
	.fm-scroll {
		overflow-x: auto;
		overflow-y: hidden;
		border-radius: 12px;
		border: 2px solid #12040f;
		box-shadow: 0 0 0 1.5px rgb(255 201 40 / 0.5);
		scrollbar-width: thin;
	}
	.fm {
		position: relative;
		width: 100%;
		min-width: 640px;
		max-width: 1080px;
		margin-inline: auto;
		aspect-ratio: 320 / 213;
		background: #3a0c22;
	}
	.fm-floor {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: fill;
		display: block;
		user-select: none;
		-webkit-user-drag: none;
	}
	.fm-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	.fm-art text {
		/* the casino keeps one look in every theme */
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', system-ui, sans-serif;
	}
	.fm-label {
		fill: #fff3dc;
		stroke: rgb(18 4 15 / 0.9);
		stroke-width: 1.5px;
		stroke-linejoin: round;
		paint-order: stroke;
		letter-spacing: 0.2px;
	}
	.fm-neon {
		filter: drop-shadow(0 0 1.2px #ff3fd8) drop-shadow(0 0 3px rgb(255 63 216 / 0.7));
		animation: fm-flick 5s infinite;
	}
	.fm-plate {
		fill: rgb(26 8 4 / 0.82);
		stroke: #e0a84a;
		stroke-width: 0.5;
	}
	@keyframes fm-flick {
		0%,
		90%,
		94%,
		100% {
			opacity: 1;
		}
		92% {
			opacity: 0.45;
		}
	}
	.fm-zone {
		position: absolute;
		border-radius: 6px;
		cursor: pointer;
		transition: background 0.15s, box-shadow 0.15s;
	}
	.fm-zone:hover,
	.fm-zone:focus-visible {
		background: rgb(255 255 255 / 0.1);
		box-shadow: inset 0 0 0 1.5px rgb(255 230 140 / 0.8);
	}
	.fm-zone.here {
		box-shadow: inset 0 0 0 2px #5dff86;
		background: rgb(93 255 134 / 0.08);
	}
	.fm-op {
		position: absolute;
		z-index: 2;
		display: grid;
		justify-items: center;
		transform: translate(-50%, -88%);
		transition:
			left 1.4s linear,
			top 1.4s linear;
		pointer-events: none;
	}
	.fm-op.me {
		z-index: 3;
	}
	.fm-op > * {
		pointer-events: auto;
	}
	.fm-op.walking .fm-who {
		animation: fm-walk 0.28s steps(2) infinite;
	}
	@keyframes fm-walk {
		50% {
			transform: translateY(-2px);
		}
	}
	.fm-who {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 36px;
		min-height: 36px;
		cursor: pointer;
	}
	.fm-shadow {
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 1px;
		height: 18%;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.45);
	}
	.fm-sign {
		max-width: 96px;
		padding: 0 4px;
		border-radius: 3px;
		border: 1px solid rgb(255 201 40 / 0.7);
		background: #120410;
		color: #ffe9a6;
		font-size: 9px;
		font-weight: 700;
		line-height: 1.5;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.fm-op.me .fm-sign {
		border-color: #5dff86;
		color: #c9ffd6;
	}
	.fm-name {
		margin-top: -3px;
		padding: 0 4px;
		border-radius: 3px;
		background: rgb(0 0 0 / 0.65);
		color: #fff;
		font-size: 9.5px;
		font-weight: 700;
		line-height: 1.4;
		white-space: nowrap;
	}
	.fm-op.me .fm-name {
		color: #7dffcf;
	}
	.fm-ping {
		position: absolute;
		bottom: calc(100% + 2px);
		z-index: 4;
		padding: 2px 8px;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe066, #ffb400);
		color: #2a1400;
		font-size: 12px;
		font-weight: 900;
		white-space: nowrap;
		box-shadow: 0 0 14px rgb(255 200 40 / 0.85);
		animation:
			fm-pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) both,
			fm-float 9s ease-out both;
	}
	.fm-ping .ring {
		position: absolute;
		inset: -5px;
		border-radius: 999px;
		border: 2px solid #ffe066;
		opacity: 0;
		animation: fm-ring 0.9s ease-out 3;
	}
	.fm-say {
		position: absolute;
		bottom: 72%;
		left: 70%;
		z-index: 4;
		padding: 2px 7px;
		border-radius: 9px 9px 9px 2px;
		background: #fff;
		color: #1a0a18;
		font-size: 10.5px;
		font-weight: 800;
		white-space: nowrap;
		animation: fm-pop 0.35s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	.fm-wave {
		position: absolute;
		top: 30%;
		right: 76%;
		z-index: 4;
		font-size: 18px;
		line-height: 1;
		animation: fm-wave 0.6s ease-in-out 4;
		transform-origin: 70% 90%;
	}
	@keyframes fm-pop {
		from {
			transform: scale(0.2);
		}
	}
	@keyframes fm-float {
		0%,
		85% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			translate: 0 -8px;
		}
	}
	@keyframes fm-ring {
		from {
			opacity: 1;
			transform: scale(0.8);
		}
		to {
			opacity: 0;
			transform: scale(1.5);
		}
	}
	@keyframes fm-wave {
		50% {
			transform: rotate(-22deg);
		}
	}
	.fm-menu {
		position: absolute;
		top: 100%;
		z-index: 6;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		width: max-content;
		max-width: 240px;
		padding: 6px;
		border-radius: 10px;
		border: 1px solid rgb(255 201 40 / 0.6);
		background: #1e0a1c;
		box-shadow: 0 8px 20px rgb(0 0 0 / 0.5);
	}
	.fm-op.low .fm-menu {
		top: auto;
		bottom: 100%;
	}
	.fm-menu .chip,
	.fm-menu .btn {
		min-height: 36px;
	}
	@media (prefers-reduced-motion: reduce) {
		.fm-neon,
		.fm-op.walking .fm-who,
		.fm-ping,
		.fm-ping .ring,
		.fm-say,
		.fm-wave {
			animation: none;
		}
		.fm-op {
			transition: none;
		}
	}
</style>

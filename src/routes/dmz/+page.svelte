<!--
	DMZ item lookup (2026-12-03, the user: "an app linked to ours that I can keep open on the PC while I play DMZ:
	I find an item, type it in quickly and up comes what it's for, what you can craft with it, what it's worth").
	Its own page (/dmz/) so it opens fast in a small window next to the game (desktop shortcut "DMZ Items", an
	Edge app window). Just start typing: any key lands in the search box, Esc clears, ↑ ↓ pick a result.
	Data: data/dmzItems.ts (every value keeps its source + date). Uses the site's own theme colours and parts.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		DMZ_ITEMS,
		DMZ_SOURCES,
		DMZ_CATEGORIES,
		DMZ_CHECKED,
		KEY_SOURCES,
		FOB_SOURCES,
		itemByName,
		searchItems,
		usedIn,
		valueOf,
		verdictOf,
		type DmzCategory,
		type DmzItem,
		type DmzAdvice
	} from '#lib/data/dmzItems.ts';

	let query = $state('');
	let cat = $state<DmzCategory | null>(null);
	let picked = $state(0);
	let input: HTMLInputElement | undefined = $state();

	const CAT_ORDER = Object.keys(DMZ_CATEGORIES) as DmzCategory[];
	const SOURCE_NAME = Object.fromEntries(DMZ_SOURCES.map((s) => [s.id, s.name]));
	const RARITY_RANK = { ultra: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 } as const;
	const THREAT = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical', extreme: 'Extreme' } as const;
	const ADVICE: Record<DmzAdvice, string> = { keep: 'Keep', sell: 'Sell', use: 'Use it', extract: 'Extract' };

	const results = $derived.by((): DmzItem[] => {
		if (query.trim()) {
			const hits = searchItems(query, 40);
			return cat ? hits.filter((i) => i.cat === cat) : hits;
		}
		if (!cat) return [];
		return DMZ_ITEMS.filter((i) => i.cat === cat).toSorted(
			(a, b) =>
				(valueOf(b)?.typical ?? 0) - (valueOf(a)?.typical ?? 0) ||
				(b.rarity ? RARITY_RANK[b.rarity] : 0) - (a.rarity ? RARITY_RANK[a.rarity] : 0) ||
				a.name.localeCompare(b.name)
		);
	});

	$effect(() => {
		// a new search opens its best match
		void query;
		void cat;
		picked = 0;
	});

	const money = (n: number) => '$' + n.toLocaleString('en-US');
	const shortDate = (d: string) =>
		new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

	function lookUp(name: string) {
		const item = itemByName(name);
		query = item ? item.name : name;
		cat = null;
		input?.focus();
	}

	function onKey(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'Escape') {
			query = '';
			cat = null;
			input?.focus();
			return;
		}
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			if (!results.length) return;
			e.preventDefault();
			picked = Math.max(0, Math.min(results.length - 1, picked + (e.key === 'ArrowDown' ? 1 : -1)));
			document.getElementById(`dmz-row-${picked}`)?.scrollIntoView({ block: 'nearest' });
			return;
		}
		// typing anywhere goes into the search box (after alt-tabbing back from the game)
		if (e.key.length === 1 && document.activeElement !== input && !(document.activeElement instanceof HTMLInputElement)) {
			input?.focus();
		}
	}

	function onWindowFocus() {
		// back from the game: the next letters start a new search
		if (input) {
			input.focus();
			input.select();
		}
	}
</script>

<svelte:head>
	<title>DMZ item lookup · MW4</title>
</svelte:head>

<svelte:window onkeydown={onKey} onfocus={onWindowFocus} />

<main class="dmz mx-auto grid max-w-2xl gap-3 px-3 pt-3 pb-8 sm:px-5 sm:pt-5">
	<header class="flex items-center gap-3">
		<div class="min-w-0 flex-1">
			<h1 class="font-head text-lg leading-tight font-bold tracking-wide text-fg sm:text-xl">DMZ item lookup</h1>
			<p class="text-xs text-muted">Type a few letters of what you just found.</p>
		</div>
		<a class="chip flex-none" href={resolve('/')} title="Back to the camo tracker">
			<svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			Tracker
		</a>
	</header>

	<div class="dmz-search sticky top-0 z-20 -mx-3 grid gap-2 px-3 pt-1 pb-2 sm:-mx-5 sm:px-5">
		<form class="dmz-field flex h-12 items-center gap-2 rounded-full px-4" role="search" onsubmit={(e) => e.preventDefault()}>
			<svg viewBox="0 0 16 16" class="size-4 flex-none text-muted" aria-hidden="true">
				<circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.9" />
				<path d="M10.4 10.4 14 14" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
			</svg>
			<label for="dmz-q" class="sr-only">Search DMZ items</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				bind:this={input}
				bind:value={query}
				id="dmz-q"
				type="search"
				autocomplete="off"
				spellcheck="false"
				enterkeyhint="search"
				autofocus
				placeholder="gold, nvg, srk, binding, MAR-9…"
				class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-dim"
			/>
			{#if query}
				<button type="button" class="dmz-clear -my-1 -mr-1 grid size-11 flex-none place-items-center rounded-full text-muted" aria-label="Clear the search" onclick={() => { query = ''; input?.focus(); }}>
					<svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
				</button>
			{/if}
		</form>
		<div class="dmz-cats -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Item types">
			{#each CAT_ORDER as c (c)}
				<button type="button" class="chip flex-none" aria-pressed={cat === c} onclick={() => (cat = cat === c ? null : c)}>
					{DMZ_CATEGORIES[c].name}
				</button>
			{/each}
		</div>
	</div>

	{#if !query.trim() && !cat}
		<section class="rounded-card border border-line bg-panel p-4 text-sm text-muted shadow-card">
			<p class="font-head font-semibold text-fg">How to use it</p>
			<ul class="mt-2 grid gap-1.5">
				<li>Just start typing: a part of the name, the first letters (<b class="text-fg">srk</b> = Self-Revive Kit) or a shorthand (<b class="text-fg">nvg</b>).</li>
				<li><b class="text-fg">↑ ↓</b> pick a result, <b class="text-fg">Esc</b> clears. Tap an ingredient to jump to it.</li>
				<li>Or tap a type above to see all of them, most valuable first.</li>
				<li>Keys show where their door is and the easiest way there. Type a place (<b class="text-fg">casino</b>, <b class="text-fg">reactor</b>) or a square (<b class="text-fg">b5</b>) to see the keys there.</li>
			</ul>
			<p class="mt-3 text-xs">{DMZ_ITEMS.length} items: keys, weapon manuals, ingredients, valuables, gear and more.</p>
		</section>
	{:else if !results.length}
		<p class="rounded-card border border-line bg-panel p-4 text-sm text-muted shadow-card">
			Nothing called “{query}”{cat ? ` among ${DMZ_CATEGORIES[cat].name.toLowerCase()}s` : ''}. Try fewer letters.
		</p>
	{:else}
		<p class="px-1 text-xs text-muted" aria-live="polite">{results.length} {results.length === 1 ? 'match' : 'matches'}</p>
		<ul class="grid gap-2">
			{#each results as item, n (item.id)}
				{@const val = valueOf(item)}
				{@const vd = verdictOf(item)}
				{@const open = n === picked}
				<li id="dmz-row-{n}" class="dmz-row overflow-hidden rounded-card border bg-panel shadow-card" class:open data-rarity={item.rarity ?? 'none'}>
					<button type="button" class="dmz-head flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left" aria-expanded={open} onclick={() => (picked = open ? -1 : n)}>
						<span class="dmz-dot size-2.5 flex-none rounded-full" aria-hidden="true"></span>
						<span class="min-w-0 flex-1">
							<span class="block truncate font-head text-[15px] font-semibold text-fg">{item.name}</span>
							<span class="block truncate text-xs text-muted">
								{DMZ_CATEGORIES[item.cat].name}{item.rarity ? ` · ${item.rarity[0].toUpperCase()}${item.rarity.slice(1)}` : ''}{item.grid ? ` · grid ${item.grid}` : ''}{item.area ? ` · ${item.area.split(' · ')[0]}` : ''}
							</span>
						</span>
						<span class="dmz-advice flex-none" data-a={vd.advice}>{ADVICE[vd.advice]}{vd.keep ? ' ' + vd.keep : ''}</span>
						<span class="dmz-val flex-none text-right font-hud text-sm font-bold text-fg">{val ? money(val.typical) : '–'}</span>
					</button>

					{#if open}
						{@const verdict = verdictOf(item)}
						<div class="dmz-body grid gap-3 border-t border-line bg-panel-2 px-3.5 py-3 text-sm">
							<div class="dmz-verdict grid gap-1.5" data-a={verdict.advice}>
								<p class="flex items-center gap-2">
									<span class="dmz-verdict-tag">{ADVICE[verdict.advice]}{verdict.keep ? ` ${verdict.keep}` : ''}</span>
									<span class="dmz-h !mb-0">Sell or keep, and why</span>
								</p>
								{#each verdict.why as line, k (k)}<p class="text-fg">{line}</p>{/each}
								{#if verdict.upgrades.length}
									<ul class="mt-1 grid gap-1">
										{#each verdict.upgrades as u (u.upgrade.id)}
											<li class="dmz-upg"><b>{u.upgrade.name}</b> <span class="font-hud text-accent">needs {u.count}</span>{#if !u.upgrade.sure}<span class="dmz-rep">reported</span>{/if}<span class="block text-xs text-fg">{u.upgrade.does}</span><span class="block text-xs text-muted">Full cost: {[u.upgrade.cash ? money(u.upgrade.cash) : '', ...u.upgrade.cost.map(([n, c]) => c + ' ' + n)].filter(Boolean).join(' + ')}{u.upgrade.note ? ' · ' + u.upgrade.note : ''}</span></li>
										{/each}
									</ul>
								{/if}
							</div>

							{#if item.area || item.spot}
								<div class="dmz-where grid gap-1.5">
									<h2 class="dmz-h">Where it opens</h2>
									<p class="text-fg">
										<b>{item.area ?? 'Place not published yet'}</b>{#if item.grid}<span class="dmz-grid">{item.grid}</span>{/if}
									</p>
									{#if item.grids && item.grids.length > 1}<p class="text-xs text-muted">Doors in {item.grids.length} places: {item.grids.join(', ')}</p>{/if}
									{#if item.threat || item.uses}
										<p class="flex flex-wrap gap-1.5">
											{#if item.threat}<span class="dmz-threat" data-t={item.threat}>Threat: {THREAT[item.threat]}</span>{/if}
											{#if item.uses}<span class="dmz-uses">{item.uses === 'single' ? 'Single use' : 'Not used up'}</span>{/if}
										</p>
									{/if}
									{#if item.spot}<p class="text-fg"><b class="dmz-lbl">Door:</b> {item.spot}</p>{/if}
									{#if item.route}<p class="text-fg"><b class="dmz-lbl">Easiest way there:</b> {item.route}</p>{/if}
									{#if item.inside}<p class="text-fg"><b class="dmz-lbl">Inside:</b> {item.inside}</p>{/if}
									{#if item.drop}<p class="text-fg"><b class="dmz-lbl">Where you find the key:</b> {item.drop}</p>{/if}
								</div>
							{/if}

							<div>
								<h2 class="dmz-h">What it is</h2>
								<p class="text-fg">{item.use ?? DMZ_CATEGORIES[item.cat].about}</p>
								{#if item.use && item.cat !== 'manual'}<p class="mt-1 text-xs text-muted">{DMZ_CATEGORIES[item.cat].about}</p>{/if}
							</div>

							{#if item.recipe || item.printable || usedIn(item).length}
								<div>
									<h2 class="dmz-h">Crafting</h2>
									{#if item.recipe}
										<p class="text-muted">Print it at the FOB 3D printer{item.recipe.unlock ? ` (${item.recipe.unlock})` : ''}:</p>
										<div class="mt-1.5 flex flex-wrap gap-1.5">
											{#each item.recipe.ing as [ing, count] (ing)}
												<button type="button" class="dmz-ing" onclick={() => lookUp(ing)}><b>{count}×</b> {ing}</button>
											{/each}
										</div>
									{:else if item.printable}
										<p class="text-muted">Printable at the FOB 3D printer once you have its recipe (ingredients not published yet).</p>
									{/if}
									{#if usedIn(item).length}
										<p class="mt-2 text-muted">Goes into:</p>
										<div class="mt-1.5 flex flex-wrap gap-1.5">
											{#each usedIn(item) as o (o.id)}
												{@const n2 = o.recipe?.ing.find(([i]) => i.toLowerCase() === item.name.toLowerCase())?.[1]}
												<button type="button" class="dmz-ing" onclick={() => lookUp(o.name)}>{o.name} <b>({n2}×)</b></button>
											{/each}
										</div>
									{/if}
								</div>
							{/if}

							<div>
								<h2 class="dmz-h">Worth</h2>
								{#if val}
									<p class="text-fg">
										<b class="font-hud">{money(val.typical)}</b> DMZ cash
										{#if val.low !== val.high}<span class="text-muted"> · the sites say {money(val.low)}–{money(val.high)}</span>{/if}
									</p>
									<p class="mt-1 text-xs text-muted">
										{#each Object.entries(item.v ?? {}) as [src, n], k (src)}{k ? ' · ' : ''}{SOURCE_NAME[src]} {money(n ?? 0)}{/each}
									</p>
								{:else}
									<p class="text-muted">No sell value published yet.</p>
								{/if}
							</div>

							{#if item.note || item.verified === false}
								<p class="dmz-warn text-xs">
									{#if item.verified === false}<b>Not confirmed:</b>{/if}
									{item.note ?? 'only one source says this so far.'}
								</p>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	<footer class="mt-4 grid gap-1 px-1 text-xs text-muted">
		<p>Collected {shortDate(DMZ_CHECKED)} from the DMZ databases, key maps and FOB upgrade lists below. They often disagree on values, so each value shows its source. Things change with patches.</p>
		<p class="flex flex-wrap gap-x-4">
			{#each [...DMZ_SOURCES, ...KEY_SOURCES, ...FOB_SOURCES] as s (s.name)}
				<a class="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-fg" href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ({shortDate(s.date)})</a>
			{/each}
		</p>
	</footer>
</main>

<style>
	.dmz-search {
		background: linear-gradient(180deg, var(--t-bg) 70%, color-mix(in srgb, var(--t-bg) 0%, transparent));
	}
	.dmz-field {
		border: 1.5px solid var(--t-line);
		background: linear-gradient(180deg, var(--t-panel-2), var(--t-panel));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.05),
			0 4px 14px rgb(0 0 0 / 0.25);
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.dmz-field:focus-within {
		border-color: var(--t-accent);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.05),
			0 0 0 3px color-mix(in srgb, var(--t-accent) 25%, transparent),
			0 4px 14px rgb(0 0 0 / 0.25);
	}
	.dmz-field input::-webkit-search-cancel-button {
		display: none;
	}
	.dmz-clear:hover {
		color: var(--t-fg);
		background: color-mix(in srgb, var(--t-fg) 8%, transparent);
	}
	.dmz-cats {
		scrollbar-width: thin;
	}

	/* rarity colours, the usual loot colours, the same in every theme */
	.dmz-row {
		--rar: #8b8f94;
		border-color: var(--t-line);
		transition: border-color 0.15s;
	}
	.dmz-row[data-rarity='uncommon'] { --rar: #4fbf5b; }
	.dmz-row[data-rarity='rare'] { --rar: #3c8fe0; }
	.dmz-row[data-rarity='epic'] { --rar: #a65ee0; }
	.dmz-row[data-rarity='legendary'] { --rar: #e8a33a; }
	.dmz-row[data-rarity='ultra'] { --rar: #e5484d; }
	.dmz-row.open {
		border-color: color-mix(in srgb, var(--rar) 70%, var(--t-line));
	}
	.dmz-dot {
		background: var(--rar);
		box-shadow: 0 0 8px color-mix(in srgb, var(--rar) 60%, transparent);
	}
	.dmz-head {
		background: linear-gradient(90deg, color-mix(in srgb, var(--rar) 12%, transparent), transparent 45%);
		transition: background-color 0.15s;
	}
	.dmz-head:hover {
		background-color: color-mix(in srgb, var(--t-fg) 4%, transparent);
	}
	.dmz-val {
		min-width: 4.5rem;
		font-variant-numeric: tabular-nums;
	}
	.dmz-advice {
		padding: 0.15rem 0.5rem;
		border-radius: 999px;
		font-family: var(--t-font-head);
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		border: 1px solid currentColor;
	}
	.dmz-advice[data-a='keep'] { color: #4fbf5b; }
	.dmz-advice[data-a='sell'] { color: #e8a33a; }
	.dmz-advice[data-a='use'] { color: #3c8fe0; }
	.dmz-advice[data-a='extract'] { color: #a65ee0; }
	.dmz-h {
		margin-bottom: 0.25rem;
		font-family: var(--t-font-head);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--t-muted);
	}
	.dmz-verdict {
		--vc: #3c8fe0;
		padding: 0.65rem 0.8rem;
		border: 1px solid color-mix(in srgb, var(--vc) 55%, var(--t-line));
		border-radius: 12px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--vc) 13%, var(--t-panel)), var(--t-panel));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.05);
	}
	.dmz-verdict[data-a='keep'] { --vc: #4fbf5b; }
	.dmz-verdict[data-a='sell'] { --vc: #e8a33a; }
	.dmz-verdict[data-a='extract'] { --vc: #a65ee0; }
	.dmz-verdict-tag {
		padding: 0.15rem 0.6rem;
		border-radius: 999px;
		background: var(--vc);
		color: #101214;
		font-family: var(--t-font-head);
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.dmz-rep {
		margin-left: 0.4rem;
		padding: 0 0.35rem;
		border: 1px solid var(--t-line);
		border-radius: 6px;
		color: var(--t-muted);
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.dmz-upg {
		padding: 0.35rem 0.55rem;
		border-radius: 8px;
		background: color-mix(in srgb, var(--t-fg) 4%, transparent);
	}
	.dmz-ing {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 2.75rem;
		padding: 0 0.8rem;
		border: 1px solid var(--t-line);
		border-radius: 999px;
		background: var(--t-panel);
		color: var(--t-fg);
		font-size: 13px;
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.04);
		transition: border-color 0.15s;
	}
	.dmz-ing:hover {
		border-color: var(--t-accent);
	}
	.dmz-ing b {
		color: var(--t-accent);
		font-family: var(--font-hud);
	}
	.dmz-where {
		padding: 0.6rem 0.75rem;
		border: 1px solid var(--t-line);
		border-radius: 12px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--rar) 9%, var(--t-panel)), var(--t-panel));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.04);
	}
	.dmz-grid {
		margin-left: 0.5rem;
		padding: 0.05rem 0.45rem;
		border-radius: 6px;
		background: var(--t-accent);
		color: var(--t-on-accent);
		font-family: var(--font-hud);
		font-size: 12px;
		font-weight: 700;
	}
	.dmz-lbl {
		color: var(--t-muted);
		font-weight: 600;
	}
	.dmz-threat,
	.dmz-uses {
		padding: 0.1rem 0.5rem;
		border: 1px solid currentColor;
		border-radius: 999px;
		font-family: var(--t-font-head);
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.dmz-uses { color: var(--t-muted); }
	.dmz-threat[data-t='low'] { color: #4fbf5b; }
	.dmz-threat[data-t='medium'] { color: #d8c23a; }
	.dmz-threat[data-t='high'] { color: #e8a33a; }
	.dmz-threat[data-t='critical'],
	.dmz-threat[data-t='extreme'] { color: #e5484d; }
	.dmz-warn {
		padding: 0.5rem 0.7rem;
		border-radius: 10px;
		background: color-mix(in srgb, #e8a33a 12%, transparent);
		color: var(--t-fg);
	}
</style>

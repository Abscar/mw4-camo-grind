<!--
	DMZ item lookup (2026-12-03, the user: "an app linked to ours that I can keep open on the PC while I play DMZ:
	I find an item, type it in quickly and up comes what it's for, what you can craft with it, what it's worth").
	Its own page (/dmz/) so it opens fast in a small window next to the game (desktop shortcut "DMZ Items", an
	Edge app window). Just start typing: any key lands in the search box, Esc clears, ↑ ↓ pick a result.
	Data: data/dmzItems.ts (every value keeps its source + date). Uses the site's own theme colours and parts.
-->
<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import DmzHelper from '#lib/components/DmzHelper.svelte';
	import { onMount } from 'svelte';
	import { DMZ_KEY_STORE, hashWithoutKey, isDmzKey, keyFromHash } from '#lib/dmzGate.ts';

	// ── secret (2026-12-04, the user: "make the whole DMZ side app secret, behind a separate link") ──
	// Without the link's key (saved on the device) the page is a plain "not found". See dmzGate.ts.
	let unlocked = $state(false);
	let dmzKey = $state('');
	onMount(() => {
		checkKey();
		addEventListener('hashchange', checkKey);
		return () => removeEventListener('hashchange', checkKey);
	});
	function checkKey() {
		(async () => {
			const fromLink = keyFromHash(location.hash);
			if (fromLink) {
				// out of the address bar at once, so a screenshot or a shared address does not carry it
				history.replaceState(history.state, '', location.pathname + location.search + hashWithoutKey(location.hash));
				if (await isDmzKey(fromLink)) {
					try {
						localStorage.setItem(DMZ_KEY_STORE, fromLink);
					} catch {
						// storage blocked: open for this visit only
					}
					dmzKey = fromLink;
					unlocked = true;
					return;
				}
			}
			let saved: string | null = null;
			try {
				saved = localStorage.getItem(DMZ_KEY_STORE);
			} catch {
				saved = null;
			}
			if (saved && (await isDmzKey(saved))) {
				dmzKey = saved;
				unlocked = true;
			}
		})();
	}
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
		keyWorth,
		aboutFor,
		FOB_UPGRADES,
		type FobUpgrade,
		type DmzCategory,
		type DmzItem,
		type DmzAdvice
	} from '#lib/data/dmzItems.ts';
	import {
		DMZ_KEEP_KEY,
		KEEP_MAX,
		parseKeep,
		serializeKeep,
		setKeep,
		removeKeep,
		countOf,
		emptyKeep,
		type KeepList
	} from '#lib/dmzKeep.ts';
	import {
		DMZ_PLAN_KEY,
		HAVE_MAX,
		parsePlan,
		serializePlan,
		toggleGoal,
		toggleManual,
		setHave,
		planTotals,
		planKeep,
		emptyPlan,
		type DmzPlan
	} from '#lib/dmzPlan.ts';

	let query = $state('');
	let cat = $state<DmzCategory | null>(null);
	let picked = $state(0);
	let input: HTMLInputElement | undefined = $state();

	// ── the Keys tab (2026-12-04, the user: "make a tab of its own for keys"): every key, where its door is, worth the trip? ──
	let keyInput: HTMLInputElement | undefined = $state();
	let keyQ = $state('');
	let worthOnly = $state(false);
	const KEYS = DMZ_ITEMS.filter((i) => i.cat === 'key');
	const WORTH = new Map(KEYS.map((k) => [k.id, keyWorth(k)]));
	const WORTH_RANK = { yes: 0, maybe: 1, low: 2, unknown: 3 } as const;
	const WORTH_TAG = { yes: 'Worth it', maybe: 'Maybe', low: 'Low', unknown: 'Unknown' } as const;
	const worthOf = (k: DmzItem) => WORTH.get(k.id)!;
	const keyRows = $derived.by(() => {
		const q = keyQ.trim();
		const base = q
			? searchItems(q, 400).filter((i) => i.cat === 'key')
			: [...KEYS].sort((a, b) => WORTH_RANK[worthOf(a).level] - WORTH_RANK[worthOf(b).level] || a.name.localeCompare(b.name));
		return worthOnly ? base.filter((k) => worthOf(k).level === 'yes') : base;
	});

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

	// ── the keep list ("Don't sell"), saved on this device (2026-12-03) ──
	let keep = $state<KeepList>(emptyKeep());
	const BY_ID = new Map(DMZ_ITEMS.map((i) => [i.id, i]));

	function loadKeep() {
		try {
			const raw = localStorage.getItem(DMZ_KEEP_KEY);
			const list = parseKeep(raw);
			// unreadable data is backed up before anything overwrites it
			if (raw && !list.items.length && !/"items":\[\]/.test(raw)) localStorage.setItem(DMZ_KEEP_KEY + ':backup', raw);
			keep = list;
		} catch {
			keep = emptyKeep();
		}
	}

	function saveKeep(next: KeepList) {
		keep = next;
		try {
			localStorage.setItem(DMZ_KEEP_KEY, serializeKeep(next));
		} catch {
			// storage full or blocked: the list still works until the page closes
		}
	}

	// ── the upgrade plan + manual checklist, saved on this device (2026-12-03) ──
	let plan = $state<DmzPlan>(emptyPlan());
	type View = 'items' | 'plan' | 'manuals' | 'keys';
	let view = $state<View>('items');

	function loadPlan() {
		try {
			const raw = localStorage.getItem(DMZ_PLAN_KEY);
			const next = parsePlan(raw);
			if (raw && serializePlan(next) === serializePlan(emptyPlan()) && !/"goals"/.test(raw)) localStorage.setItem(DMZ_PLAN_KEY + ':backup', raw);
			plan = next;
		} catch {
			plan = emptyPlan();
		}
	}

	function savePlan(next: DmzPlan) {
		plan = next;
		try {
			localStorage.setItem(DMZ_PLAN_KEY, serializePlan(next));
		} catch {
			// storage blocked: still works until the page closes
		}
	}

	const totals = $derived(planTotals(plan));
	const missingCount = $derived(totals.needs.filter((r) => r.missing > 0).length);

	const FAMILY_NAMES: Record<string, string> = {
		bank: 'Bank',
		stashItem: 'Item stash',
		stashWeapon: 'Weapon stash',
		mia: 'MIA insurance',
		gunsmith: 'Gunsmith',
		vendor: 'Vendor discount',
		dogtag: 'Dog tags',
		print: '3D printer'
	};
	const familyOf = (u: FobUpgrade) => (/Print\d/.test(u.id) ? 'print' : u.id.replace(/\d+$/, ''));
	const FAMILIES = Object.entries(FAMILY_NAMES)
		.map(([id, name]) => ({ id, name, ups: FOB_UPGRADES.filter((u) => familyOf(u) === id) }))
		.filter((f) => f.ups.length);

	const MANUALS = DMZ_ITEMS.filter((i) => i.cat === 'manual').sort((a, b) => a.name.localeCompare(b.name));
	const manualName = (i: DmzItem) => i.name.replace(/^Weapon Manual:\s*/, '');
	const manualsGot = $derived(MANUALS.filter((m) => plan.manuals.includes(m.id)).length);
	let missingOnly = $state(false);

	function clearPlan() {
		if (confirm('Clear the upgrades you picked and the counts you typed?')) savePlan({ ...plan, goals: [], have: {} });
	}

	function openItem(name: string) {
		view = 'items';
		lookUp(name);
	}

	$effect(() => {
		loadKeep();
		loadPlan();
		// another window (the site, the desktop window) changed it
		const onStorage = (e: StorageEvent) => {
			if (e.key === DMZ_KEEP_KEY) loadKeep();
			if (e.key === DMZ_PLAN_KEY) loadPlan();
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	});

	const keepDefault = (item: DmzItem) => verdictOf(item).keep ?? 1;
	const toggle = (item: DmzItem) =>
		saveKeep(countOf(keep, item.id) === undefined ? setKeep(keep, item.id, keepDefault(item)) : removeKeep(keep, item.id));
	const bump = (id: string, by: number) => saveKeep(setKeep(keep, id, (countOf(keep, id) ?? 1) + by));
	/** plan needs that are not on the hand-made list: they count as "keep N" too */
	const planOnly = $derived(totals.needs.filter((r) => countOf(keep, r.id) === undefined));
	const keptTotal = $derived(keep.items.length + planOnly.length);

	function clearKeep() {
		if (confirm('Empty your keep list?')) saveKeep({ ...keep, items: [] });
	}

	/** short reason under a kept item: which upgrades it is for */
	function keepReason(item: DmzItem): string {
		const v = verdictOf(item);
		if (v.upgrades.length) return 'For ' + v.upgrades.map((u) => u.upgrade.name.replace(' Upgrade', '').replace(' Discount', '')).join(', ');
		return DMZ_CATEGORIES[item.cat].name;
	}

	const money = (n: number) => '$' + n.toLocaleString('en-US');
	const shortDate = (d: string) =>
		new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

	function lookUp(name: string) {
		view = 'items';
		const item = itemByName(name);
		query = item ? item.name : name;
		cat = null;
		input?.focus();
	}

	/** the DMZ helper chat is open: the page's type-to-search keys stay out of it */
	let helperOpen = $state(false);

	function onKey(e: KeyboardEvent) {
		if (!unlocked || helperOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'Escape' && view === 'keys') {
			keyQ = '';
			keyInput?.focus();
			return;
		}
		if (e.key === 'Escape') {
			view = 'items';
			query = '';
			cat = null;
			input?.focus();
			return;
		}
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			if (view !== 'items' || !results.length) return;
			e.preventDefault();
			picked = Math.max(0, Math.min(results.length - 1, picked + (e.key === 'ArrowDown' ? 1 : -1)));
			document.getElementById(`dmz-row-${picked}`)?.scrollIntoView({ block: 'nearest' });
			return;
		}
		// typing anywhere goes into the search box (after alt-tabbing back from the game)
		if (e.key.length === 1 && view === 'keys' && !(document.activeElement instanceof HTMLInputElement)) {
			keyQ = '';
			keyInput?.focus();
			return;
		}
		if (e.key.length === 1 && document.activeElement !== input && !(document.activeElement instanceof HTMLInputElement)) {
			view = 'items';
			if (document.activeElement !== input) query = '';
			input?.focus();
		}
	}

	function onWindowFocus() {
		if (!unlocked || helperOpen) return;
		// back from the game: the next letters start a new search
		if (input && view === 'items') {
			query = '';
			input.focus();
		}
		if (keyInput && view === 'keys') {
			keyQ = '';
			keyInput.focus();
		}
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	{#if unlocked}
		<title>DMZ item lookup · MW4</title>
		<!-- its own logo (2026-12-03, the user: the camo tracker skull with "DMZ" over it; painted by GPT) -->
		<link rel="icon" type="image/png" sizes="32x32" href={asset('icons/dmz-32.png')} />
		<link rel="icon" type="image/png" sizes="192x192" href={asset('icons/dmz-192.png')} />
		<link rel="apple-touch-icon" href={asset('icons/dmz-180.png')} />
	{:else}
		<title>Page not found</title>
	{/if}
</svelte:head>

<svelte:window onkeydown={onKey} onfocus={onWindowFocus} />

{#snippet keepPanel(where: 'side' | 'top')}
	<section class="dmz-keep rounded-card border bg-panel shadow-card" aria-label="My keep list">
		<div class="flex items-center gap-2 px-3.5 pt-3 pb-1">
			{#if where === 'side'}
				<svg viewBox="0 0 16 16" class="size-4 flex-none text-accent" aria-hidden="true"><path d="M4 2h8v12l-4-3-4 3z" fill="currentColor" /></svg>
				<h2 class="min-w-0 flex-1 font-head text-sm font-bold tracking-wide text-fg">Don't sell <span class="text-muted">({keptTotal})</span></h2>
			{:else}
				<p class="min-w-0 flex-1 text-xs text-muted">Keep at least this many in your stash.</p>
			{/if}
			{#if keep.items.length}<button type="button" class="dmz-mini" onclick={clearKeep}>Empty</button>{/if}
		</div>
		{#if !keep.items.length && !planOnly.length}
			<p class="px-3.5 pb-3.5 text-xs text-muted">
				Tap <b class="text-fg">Keep</b> on an item and it lands here with how many to keep, so you never sell what your stash and FOB upgrades need. Saved on this device.
			</p>
		{:else}
			<ul class="grid gap-1 px-2 pb-2" class:dmz-keep-scroll={where === 'side'}>
				{#each keep.items as e (e.id)}
					{@const item = BY_ID.get(e.id)}
					<li class="dmz-kept flex items-center gap-1 rounded-[10px] pl-2">
						<button type="button" class="min-h-11 min-w-0 flex-1 py-1 text-left" onclick={() => item && lookUp(item.name)} disabled={!item}>
							<span class="block truncate text-[13px] font-semibold text-fg">{item?.name ?? 'Unknown item'}</span>
							<span class="block truncate text-[11px] text-muted">{item ? keepReason(item) : e.id}</span>
						</button>
						<button type="button" class="dmz-step" aria-label="Keep one less {item?.name ?? ''}" disabled={e.count <= 1} onclick={() => bump(e.id, -1)}>−</button>
						<span class="dmz-count font-hud" aria-label="keep {e.count}">{e.count}</span>
						<button type="button" class="dmz-step" aria-label="Keep one more {item?.name ?? ''}" disabled={e.count >= KEEP_MAX} onclick={() => bump(e.id, 1)}>+</button>
						<button type="button" class="dmz-step dmz-x" aria-label="Remove {item?.name ?? e.id} from the keep list" onclick={() => saveKeep(removeKeep(keep, e.id))}>
							<svg viewBox="0 0 16 16" class="size-3" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
						</button>
					</li>
				{/each}
			</ul>
			{#if planOnly.length}
				<p class="flex items-center gap-2 px-3.5 pt-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
					For your upgrade plan
					<button type="button" class="dmz-mini ml-auto normal-case" onclick={() => (view = 'plan')}>Open plan</button>
				</p>
				<ul class="grid gap-1 px-2 pb-2" class:dmz-keep-scroll={where === 'side'}>
					{#each planOnly as r (r.id)}
						<li class="dmz-kept dmz-kept-plan flex items-center gap-2 rounded-[10px] pr-3 pl-2">
							<button type="button" class="min-h-11 min-w-0 flex-1 py-1 text-left" onclick={() => openItem(r.name)}>
								<span class="block truncate text-[13px] font-semibold text-fg">{r.name}</span>
								<span class="block truncate text-[11px] text-muted">For {r.for.map((f) => f.upgrade.name.replace(' Upgrade', '').replace(' Discount', '')).join(', ')}</span>
							</button>
							<span class="dmz-count font-hud" aria-label="keep {r.need}">{r.need}</span>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</section>
{/snippet}

{#if !unlocked}
	<main class="mx-auto grid max-w-md gap-2 px-5 pt-24 text-center">
		<h1 class="font-head text-5xl font-bold text-fg">404</h1>
		<p class="text-muted">This page does not exist.</p>
		<p class="pt-2"><a class="text-fg underline decoration-dotted underline-offset-2" href={resolve('/')}>Back to the tracker</a></p>
	</main>
{:else}
<div class="dmz-layout mx-auto min-[1100px]:grid min-[1100px]:max-w-[66rem] min-[1100px]:grid-cols-[minmax(0,1fr)_20rem] min-[1100px]:gap-5 min-[1100px]:px-5">
<main class="dmz mx-auto grid w-full grid-cols-[minmax(0,1fr)] max-w-2xl gap-3 px-3 pt-3 pb-24 sm:px-5 sm:pt-5 min-[1100px]:max-w-none min-[1100px]:px-0">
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

	<nav class="dmz-views grid grid-cols-4 gap-1 rounded-full p-1" aria-label="Parts of the DMZ page">
		<button type="button" class="dmz-view" aria-pressed={view === 'items'} onclick={() => { view = 'items'; input?.focus(); }}>Items</button>
		<button type="button" class="dmz-view" aria-pressed={view === 'plan'} onclick={() => (view = 'plan')}>
			Upgrades{#if plan.goals.length}<span class="dmz-view-n">{missingCount}</span>{/if}
		</button>
		<button type="button" class="dmz-view" aria-pressed={view === 'manuals'} onclick={() => (view = 'manuals')}>
			Manuals<span class="dmz-view-n">{manualsGot}/{MANUALS.length}</span>
		</button>
		<button type="button" class="dmz-view" aria-pressed={view === 'keys'} onclick={() => { view = 'keys'; requestAnimationFrame(() => keyInput?.focus()); }}>Keys</button>
	</nav>

	<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" hidden={view !== 'items'}>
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
				onpointerdown={() => (query = '')}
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

	{#if keptTotal}
		<details class="dmz-keep-top min-[1100px]:hidden" open>
			<summary class="flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm font-semibold text-fg">
				<svg viewBox="0 0 16 16" class="size-4 flex-none text-accent" aria-hidden="true"><path d="M4 2h8v12l-4-3-4 3z" fill="currentColor" /></svg>
				Don't sell ({keptTotal})
				<span class="min-w-0 flex-1 truncate text-xs font-normal text-muted">{[...keep.items.map((e) => `${BY_ID.get(e.id)?.name ?? e.id} ${e.count}`), ...planOnly.map((r) => `${r.name} ${r.need}`)].join(' · ')}</span>
			</summary>
			{@render keepPanel('top')}
		</details>
	{/if}

	{#if !query.trim() && !cat}
		<section class="rounded-card border border-line bg-panel p-4 text-sm text-muted shadow-card">
			<p class="font-head font-semibold text-fg">How to use it</p>
			<ul class="mt-2 grid gap-1.5">
				<li>Just start typing: a part of the name, the first letters (<b class="text-fg">srk</b> = Self-Revive Kit) or a shorthand (<b class="text-fg">nvg</b>).</li>
				<li><b class="text-fg">↑ ↓</b> pick a result, <b class="text-fg">Esc</b> clears. Tap an ingredient to jump to it.</li>
				<li>Or tap a type above to see all of them, most valuable first.</li>
				<li>Tap <b class="text-fg">Keep</b> on an item to put it on your <b class="text-fg">Don't sell</b> list with how many to keep.</li>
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
				{@const kept = countOf(keep, item.id)}
				{@const planned = planKeep(totals, item.id)}
				<li id="dmz-row-{n}" class="dmz-row overflow-hidden rounded-card border bg-panel shadow-card" class:open data-rarity={item.rarity ?? 'none'}>
					<div class="flex items-stretch">
					<button type="button" class="dmz-head flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 pr-2 text-left" aria-expanded={open} onclick={() => (picked = open ? -1 : n)}>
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
					<button
						type="button"
						class="dmz-keepbtn grid w-14 flex-none place-items-center content-center gap-0.5"
						data-plan={kept === undefined && planned > 0 ? '' : undefined}
						aria-pressed={kept !== undefined}
						aria-label={kept !== undefined ? `Remove ${item.name} from the keep list` : `Keep ${item.name}: add it to the Don't sell list`}
						title={kept !== undefined ? 'On your Don\'t sell list: tap to remove' : 'Keep: add to your Don\'t sell list'}
						onclick={() => (kept === undefined && planned ? saveKeep(setKeep(keep, item.id, planned)) : toggle(item))}
					>
						<svg viewBox="0 0 16 16" class="size-4" aria-hidden="true"><path d="M4 2h8v12l-4-3-4 3z" fill={kept !== undefined ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /></svg>
						<span class="text-[10px] font-bold tracking-wide uppercase">{kept !== undefined ? kept : planned ? 'Plan ' + planned : 'Keep'}</span>
					</button>
					</div>

					{#if open}
						{@const verdict = verdictOf(item)}
						<div class="dmz-body grid gap-3 border-t border-line bg-panel-2 px-3.5 py-3 text-sm">
							<div class="dmz-verdict grid gap-1.5" data-a={verdict.advice}>
								<p class="flex items-center gap-2">
									<span class="dmz-verdict-tag">{ADVICE[verdict.advice]}{verdict.keep ? ` ${verdict.keep}` : ''}</span>
									<span class="dmz-h !mb-0">Sell or keep, and why</span>
								</p>
								{#each verdict.why as line, k (k)}<p class="text-fg">{line}</p>{/each}
								<div class="mt-1 flex flex-wrap items-center gap-2">
									{#if countOf(keep, item.id) === undefined}
										<button type="button" class="dmz-ing" onclick={() => toggle(item)}>
											<svg viewBox="0 0 16 16" class="size-3.5 text-accent" aria-hidden="true"><path d="M4 2h8v12l-4-3-4 3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /></svg>
											Add to my Don't sell list (keep {keepDefault(item)})
										</button>
									{:else}
										<span class="text-xs text-muted">On your Don't sell list: keep</span>
										<button type="button" class="dmz-step" aria-label="Keep one less" disabled={(countOf(keep, item.id) ?? 1) <= 1} onclick={() => bump(item.id, -1)}>−</button>
										<span class="dmz-count font-hud">{countOf(keep, item.id)}</span>
										<button type="button" class="dmz-step" aria-label="Keep one more" onclick={() => bump(item.id, 1)}>+</button>
										<button type="button" class="dmz-mini" onclick={() => toggle(item)}>Remove</button>
									{/if}
								</div>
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
									{#if item.inside}<p class="text-fg"><b class="dmz-lbl">Inside (reported, loot is random):</b> {item.inside}</p>{/if}
								<p class="dmz-worth" data-w={keyWorth(item).level}><b>Worth the trip?</b> {keyWorth(item).says}</p>
									{#if item.drop}<p class="text-fg"><b class="dmz-lbl">Where you find the key:</b> {item.drop}</p>{/if}
								</div>
							{/if}

							<div>
								<h2 class="dmz-h">What it is</h2>
								<p class="text-fg">{item.use ?? aboutFor(item)}</p>
								{#if item.use && item.cat !== 'manual'}<p class="mt-1 text-xs text-muted">{aboutFor(item)}</p>{/if}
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

	</div>

	<!-- ── the upgrade plan ── -->
	<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" hidden={view !== 'plan'}>
		<section class="rounded-card border border-line bg-panel p-4 shadow-card">
			<div class="flex items-center gap-2">
				<h2 class="min-w-0 flex-1 font-head text-base font-bold text-fg">Still to find</h2>
				{#if plan.goals.length}<button type="button" class="dmz-mini" onclick={clearPlan}>Clear plan</button>{/if}
			</div>
			{#if !plan.goals.length}
				<p class="mt-1 text-sm text-muted">Pick an upgrade below and its shopping list shows up here.</p>
			{:else}
				<p class="mt-1 text-sm text-fg">
					{#if totals.done}<b class="text-[#4fbf5b]">You have everything.</b>{:else}<b>{missingCount}</b> {missingCount === 1 ? 'item' : 'items'} still missing.{/if}
					{#if totals.cash}Cash on top: <b class="font-hud">{money(totals.cash)}</b>.{/if}
				</p>
				<p class="text-xs text-muted">Tap − and + to say how many you already have in your stash.</p>
				<ul class="mt-2 grid gap-1">
					{#each totals.needs as r (r.id)}
						<li class="dmz-kept flex items-center gap-1 rounded-[10px] pl-2" class:dmz-done={r.missing === 0}>
							<button type="button" class="min-h-11 min-w-0 flex-1 py-1 text-left" onclick={() => openItem(r.name)}>
								<span class="block truncate text-[13px] font-semibold text-fg">{r.name}</span>
								<span class="block truncate text-[11px] text-muted">{r.for.map((f) => `${f.count} for ${f.upgrade.name.replace(' Upgrade', '')}`).join(' · ')}</span>
							</button>
							<button type="button" class="dmz-step" aria-label="Have one less {r.name}" disabled={r.have <= 0} onclick={() => savePlan(setHave(plan, r.id, (plan.have[r.id] ?? 0) - 1))}>−</button>
							<span class="dmz-have font-hud" aria-label="have {r.have} of {r.need}"><b>{r.have}</b>/{r.need}</span>
							<button type="button" class="dmz-step" aria-label="Have one more {r.name}" disabled={r.have >= r.need || r.have >= HAVE_MAX} onclick={() => savePlan(setHave(plan, r.id, r.have + 1))}>+</button>
							<span class="dmz-gap mr-2 flex-none" aria-hidden="true">{r.missing ? `−${r.missing}` : '✓'}</span>
						</li>
					{/each}
				</ul>
				{#if totals.unsure}
					<p class="mt-2 text-xs text-muted">Costs marked <span class="dmz-rep !ml-0">reported</span> come from one site only and may be off. Check the cost at the FOB before you sell extras.</p>
				{/if}
			{/if}
		</section>
		<section class="rounded-card border border-line bg-panel p-4 shadow-card">
			<h2 class="font-head text-base font-bold text-fg">What are you building?</h2>
			<p class="mt-1 text-xs text-muted">
				Pick the FOB upgrades you are working toward. The page adds up every item they need, and those items go on your Don't sell list on their own.
			</p>
			{#each FAMILIES as f (f.id)}
				<h3 class="dmz-h mt-3">{f.name}</h3>
				<div class="grid gap-1.5 sm:grid-cols-2">
					{#each f.ups as u (u.id)}
						{@const on = plan.goals.includes(u.id)}
						<button type="button" class="dmz-goal flex min-h-11 items-start gap-2.5 rounded-[12px] px-3 py-2 text-left" aria-pressed={on} onclick={() => savePlan(toggleGoal(plan, u.id))}>
							<span class="dmz-box mt-0.5 grid size-5 flex-none place-items-center rounded-md" aria-hidden="true">
								{#if on}<svg viewBox="0 0 16 16" class="size-3.5"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
							</span>
							<span class="min-w-0">
								<span class="block text-[13px] font-semibold text-fg">{u.name.replace(' Upgrade', '')}{#if !u.sure}<span class="dmz-rep">reported</span>{/if}</span>
								<span class="block text-[11px] text-muted">{u.does}</span>
							</span>
						</button>
					{/each}
				</div>
			{/each}
		</section>

	</div>

	<!-- ── weapon manuals ── -->
	<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" hidden={view !== 'manuals'}>
		<section class="rounded-card border border-line bg-panel p-4 shadow-card">
			<div class="flex items-center gap-2">
				<h2 class="min-w-0 flex-1 font-head text-base font-bold text-fg">Weapon manuals <span class="font-hud text-accent">{manualsGot}/{MANUALS.length}</span></h2>
				<button type="button" class="chip flex-none" aria-pressed={missingOnly} onclick={() => (missingOnly = !missingOnly)}>Missing only</button>
			</div>
			<p class="mt-1 text-xs text-muted">Extract a manual and that gun is unlocked at the FOB Gunsmith for good. Tick each one once it is out. Saved on this device.</p>
			<div class="dmz-bar mt-2.5 h-2 overflow-hidden rounded-full" aria-hidden="true"><span style="width: {(manualsGot / MANUALS.length) * 100}%"></span></div>
			<ul class="mt-3 grid gap-1.5 sm:grid-cols-2">
				{#each MANUALS as m (m.id)}
					{@const got = plan.manuals.includes(m.id)}
					<li hidden={missingOnly && got}>
						<button type="button" class="dmz-goal flex min-h-11 w-full items-center gap-2.5 rounded-[12px] px-3 py-1.5 text-left" aria-pressed={got} onclick={() => savePlan(toggleManual(plan, m.id))}>
							<span class="dmz-box grid size-5 flex-none place-items-center rounded-md" aria-hidden="true">
								{#if got}<svg viewBox="0 0 16 16" class="size-3.5"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
							</span>
							<span class="min-w-0 flex-1 truncate text-[13px] font-semibold text-fg">{manualName(m)}</span>
							<span class="flex-none text-[11px] text-muted">{got ? 'Unlocked' : 'Missing'}</span>
						</button>
					</li>
				{/each}
			</ul>
			{#if missingOnly && manualsGot === MANUALS.length}<p class="mt-2 text-sm text-[#4fbf5b]">All manuals extracted.</p>{/if}
		</section>
	</div>

	<!-- ── keys ── -->
	<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" hidden={view !== 'keys'}>
		<div class="dmz-search sticky top-0 z-20 -mx-3 grid gap-2 px-3 pt-1 pb-2 sm:-mx-5 sm:px-5">
			<form class="dmz-field flex h-12 items-center gap-2 rounded-full px-4" role="search" onsubmit={(e) => e.preventDefault()}>
				<svg viewBox="0 0 16 16" class="size-4 flex-none text-muted" aria-hidden="true">
					<circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.9" />
					<path d="M10.4 10.4 14 14" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
				</svg>
				<label for="dmz-kq" class="sr-only">Search keys</label>
				<input
					bind:this={keyInput}
					bind:value={keyQ}
					onpointerdown={() => (keyQ = '')}
					id="dmz-kq"
					type="search"
					autocomplete="off"
					spellcheck="false"
					enterkeyhint="search"
					placeholder="Key, place or square: casino, b5…"
					class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-dim"
				/>
				{#if keyQ}
					<button type="button" class="dmz-clear -my-1 -mr-1 grid size-11 flex-none place-items-center rounded-full text-muted" aria-label="Clear the key search" onclick={() => { keyQ = ''; keyInput?.focus(); }}>
						<svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
					</button>
				{/if}
			</form>
			<div class="flex items-center gap-2">
				<p class="min-w-0 flex-1 px-1 text-xs text-muted" aria-live="polite">{keyRows.length} {keyRows.length === 1 ? 'key' : 'keys'}{keyQ.trim() ? '' : ', best loot first'}</p>
				<button type="button" class="chip flex-none" aria-pressed={worthOnly} onclick={() => (worthOnly = !worthOnly)}>Worth it only</button>
			</div>
		</div>

		{#if !keyRows.length}
			<p class="rounded-card border border-line bg-panel p-4 text-sm text-muted">No key called “{keyQ}”{worthOnly ? ' that is marked worth it' : ''}. Try a place (casino, reactor) or a square (b5).</p>
		{:else}
			<ul class="grid gap-2">
				{#each keyRows as k (k.id)}
					{@const w = worthOf(k)}
					<li class="dmz-row overflow-hidden rounded-card border bg-panel" data-rarity={k.rarity ?? 'none'}>
						<details class="dmz-key">
							<summary class="dmz-head flex min-h-12 cursor-pointer items-center gap-3 py-2 pr-3 pl-3.5">
								<span class="dmz-dot size-2.5 flex-none rounded-full" aria-hidden="true"></span>
								<span class="min-w-0 flex-1">
									<span class="block truncate font-head text-[15px] font-semibold text-fg">{k.name}</span>
									<span class="block truncate text-xs text-muted">{k.area ?? 'Place not published yet'}</span>
								</span>
								{#if k.grid}<span class="dmz-grid flex-none">{k.grid}</span>{/if}
								<span class="dmz-wtag flex-none" data-w={w.level}>{WORTH_TAG[w.level]}</span>
							</summary>
							<div class="dmz-body grid gap-1.5 border-t border-line px-3.5 py-3 text-sm">
								<p class="dmz-worth" data-w={w.level}><b>Worth the trip?</b> {w.says}</p>
								{#if k.spot}<p class="text-fg"><b class="dmz-lbl">Opens:</b> {k.spot}</p>{/if}
								{#if k.grids && k.grids.length > 1}<p class="text-xs text-muted">Doors in {k.grids.length} places: {k.grids.join(', ')}</p>{/if}
								{#if k.route}<p class="text-fg"><b class="dmz-lbl">Easiest way there:</b> {k.route}</p>{/if}
								{#if k.inside}<p class="text-fg"><b class="dmz-lbl">Inside (reported, loot is random):</b> {k.inside}</p>{/if}
								{#if k.drop}<p class="text-fg"><b class="dmz-lbl">Where you find the key:</b> {k.drop}</p>{/if}
								{#if k.threat || k.uses}
									<p class="flex flex-wrap gap-1.5">
										{#if k.threat}<span class="dmz-threat" data-t={k.threat}>Threat: {THREAT[k.threat]}</span>{/if}
										{#if k.uses}<span class="dmz-uses">{k.uses === 'single' ? 'Single use' : 'Not used up'}</span>{/if}
									</p>
								{/if}
								<p><button type="button" class="dmz-mini !px-0 underline" onclick={() => openItem(k.name)}>Open the full card</button></p>
							</div>
						</details>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	<footer class="mt-4 grid gap-1 px-1 text-xs text-muted">
		<p>Collected {shortDate(DMZ_CHECKED)} from the DMZ databases, key maps and FOB upgrade lists below. They often disagree on values, so each value shows its source. Things change with patches.</p>
		<p class="flex flex-wrap gap-x-4">
			{#each [...DMZ_SOURCES, ...KEY_SOURCES, ...FOB_SOURCES] as s (s.name)}
				<a class="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-fg" href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ({shortDate(s.date)})</a>
			{/each}
		</p>
	</footer>
</main>
<aside class="hidden min-[1100px]:block" aria-label="Keep list">
	<div class="sticky top-5 mt-5">{@render keepPanel('side')}</div>
</aside>
<DmzHelper key={dmzKey} bind:open={helperOpen} />
</div>
{/if}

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
	.dmz-views {
		background: color-mix(in srgb, var(--t-fg) 6%, var(--t-panel));
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.35);
	}
	.dmz-view {
		display: inline-flex;
		min-width: 0;
		padding: 0 0.25rem;
		white-space: nowrap;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		color: var(--t-muted);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.02em;
		transition: color 0.15s, background-color 0.15s, box-shadow 0.15s;
	}
	.dmz-view:hover {
		color: var(--t-fg);
	}
	.dmz-view[aria-pressed='true'] {
		color: var(--t-fg);
		background: linear-gradient(180deg, color-mix(in srgb, var(--t-accent) 26%, var(--t-panel)), color-mix(in srgb, var(--t-accent) 12%, var(--t-panel)));
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.3), inset 0 1px 0 rgb(255 255 255 / 0.08);
	}
	@media (max-width: 400px) {
		.dmz-view {
			gap: 0.25rem;
			font-size: 12px;
		}
	}
	.dmz-view-n {
		padding: 0 0.4rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--t-fg) 10%, transparent);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.dmz-goal {
		border: 1px solid var(--t-line);
		background: color-mix(in srgb, var(--t-fg) 3%, transparent);
		transition: border-color 0.15s, background-color 0.15s;
	}
	.dmz-goal:hover {
		border-color: color-mix(in srgb, var(--t-accent) 50%, var(--t-line));
	}
	.dmz-goal[aria-pressed='true'] {
		border-color: color-mix(in srgb, var(--t-accent) 70%, var(--t-line));
		background: linear-gradient(180deg, color-mix(in srgb, var(--t-accent) 14%, var(--t-panel)), var(--t-panel));
	}
	.dmz-box {
		border: 1.5px solid color-mix(in srgb, var(--t-fg) 35%, transparent);
		color: #101214;
	}
	.dmz-goal[aria-pressed='true'] .dmz-box {
		border-color: var(--t-accent);
		background: var(--t-accent);
	}
	.dmz-have {
		min-width: 3.2rem;
		text-align: center;
		font-size: 13px;
		color: var(--t-muted);
		font-variant-numeric: tabular-nums;
	}
	.dmz-have b {
		color: var(--t-fg);
	}
	.dmz-gap {
		min-width: 2.2rem;
		text-align: right;
		font-size: 12px;
		font-weight: 800;
		color: #e8a33a;
	}
	.dmz-done .dmz-gap {
		color: #4fbf5b;
	}
	.dmz-done {
		opacity: 0.7;
	}
	.dmz-bar {
		background: color-mix(in srgb, var(--t-fg) 8%, transparent);
	}
	.dmz-bar > span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, color-mix(in srgb, var(--t-accent) 70%, #fff 0%), var(--t-accent));
		transition: width 0.3s;
	}
	.dmz-worth {
		--wc: #8a8f96;
		padding: 0.45rem 0.65rem;
		border-left: 3px solid var(--wc);
		border-radius: 8px;
		background: color-mix(in srgb, var(--wc) 12%, transparent);
		color: var(--t-fg);
	}
	.dmz-worth[data-w='yes'] { --wc: #4fbf5b; }
	.dmz-worth[data-w='maybe'] { --wc: #e8a33a; }
	.dmz-worth[data-w='low'] { --wc: #c0503a; }
	.dmz-kept-plan .dmz-count {
		color: var(--t-muted);
	}
	.dmz-keepbtn[data-plan] {
		color: color-mix(in srgb, var(--t-accent) 70%, var(--t-muted));
	}
	.dmz-key > summary {
		list-style: none;
	}
	.dmz-key > summary::-webkit-details-marker {
		display: none;
	}
	.dmz-key[open] > summary {
		border-bottom: 0;
	}
	.dmz-wtag {
		--wc: #8a8f96;
		min-width: 4.6rem;
		padding: 0.15rem 0.45rem;
		border: 1px solid var(--wc);
		border-radius: 2px;
		color: var(--wc);
		font-family: var(--t-font-head);
		font-size: 10.5px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}
	.dmz-wtag[data-w='yes'] { --wc: var(--dmz-keep, #4fbf5b); }
	.dmz-wtag[data-w='maybe'] { --wc: var(--dmz-sell, #e8a33a); }
	.dmz-wtag[data-w='low'] { --wc: var(--dmz-ultra, #c0503a); }
	.dmz-keep {
		border-color: color-mix(in srgb, var(--t-accent) 45%, var(--t-line));
		background: linear-gradient(180deg, color-mix(in srgb, var(--t-accent) 8%, var(--t-panel)), var(--t-panel));
	}
	.dmz-keep-scroll {
		max-height: calc(100vh - 7rem);
		overflow-y: auto;
		scrollbar-width: thin;
	}
	.dmz-keep-top > summary {
		list-style: none;
	}
	.dmz-keep-top > summary::-webkit-details-marker {
		display: none;
	}
	.dmz-kept {
		background: color-mix(in srgb, var(--t-fg) 4%, transparent);
		transition: background-color 0.15s;
	}
	.dmz-kept:hover {
		background: color-mix(in srgb, var(--t-fg) 8%, transparent);
	}
	.dmz-step {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		border-radius: 999px;
		color: var(--t-fg);
		font-size: 18px;
		font-weight: 700;
		transition: background-color 0.15s, color 0.15s;
	}
	.dmz-step:hover:not(:disabled) {
		background: color-mix(in srgb, var(--t-accent) 18%, transparent);
	}
	.dmz-step:disabled {
		opacity: 0.35;
	}
	.dmz-x {
		color: var(--t-muted);
	}
	.dmz-count {
		min-width: 1.75rem;
		text-align: center;
		font-size: 14px;
		font-weight: 700;
		color: var(--t-accent);
		font-variant-numeric: tabular-nums;
	}
	.dmz-mini {
		min-height: 2.75rem;
		padding: 0 0.8rem;
		border-radius: 999px;
		color: var(--t-muted);
		font-size: 12px;
		font-weight: 600;
		transition: color 0.15s, background-color 0.15s;
	}
	.dmz-mini:hover {
		color: var(--t-fg);
		background: color-mix(in srgb, var(--t-fg) 7%, transparent);
	}
	.dmz-keepbtn {
		border-left: 1px solid var(--t-line);
		color: var(--t-muted);
		transition: color 0.15s, background-color 0.15s;
	}
	.dmz-keepbtn:hover {
		color: var(--t-fg);
		background: color-mix(in srgb, var(--t-accent) 10%, transparent);
	}
	.dmz-keepbtn[aria-pressed='true'] {
		color: var(--t-accent);
		background: color-mix(in srgb, var(--t-accent) 12%, transparent);
	}
	.dmz-warn {
		padding: 0.5rem 0.7rem;
		border-radius: 10px;
		background: color-mix(in srgb, #e8a33a 12%, transparent);
		color: var(--t-fg);
	}

	/* ── "Stash" look (2026-12-03, the user: make the window match the game's stash menu it sits beside; design by GPT,
	   ritningar/dmz-logo/dmz-stash-mockup.png). Same in every site theme: smoky charcoal, thin light-grey lines,
	   square corners, condensed uppercase headings, rarity on a left edge + square marker. ── */
	:global(html[data-theme]:has(.dmz-layout)) {
		--t-bg: #1b1e1e;
		--t-glow-1: rgb(150 160 160 / 0.07);
		--t-glow-2: rgb(110 120 120 / 0.05);
		--t-panel: rgb(38 42 43 / 0.92);
		--t-panel-2: rgb(44 49 50 / 0.94);
		--t-line: #4b5153;
		--t-fg: #e2e5e4;
		--t-muted: #9aa0a0;
		--t-dim: #6a6f70;
		--t-accent: #d3d8d9;
		--t-on-accent: #141616;
		--t-font-head: 'Bahnschrift SemiCondensed', Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif;
		--t-radius: 2px;
		--t-shadow: none;
		--t-deco: none;
		--dmz-common: #a3a9ab;
		--dmz-uncommon: #67b35f;
		--dmz-rare: #468ad8;
		--dmz-epic: #9b78d1;
		--dmz-legendary: #e9b04c;
		--dmz-ultra: #d4554c;
		--dmz-sell: #e3a94b;
		--dmz-keep: #8fcf6a;
		--dmz-use: #6aa6e6;
		--dmz-extract: #ae8ee0;
		color-scheme: dark;
	}
	:global(html[data-theme]:has(.dmz-layout) body) {
		background:
			radial-gradient(900px 600px at 20% 0%, rgb(255 255 255 / 0.05), transparent 70%),
			radial-gradient(700px 500px at 100% 100%, rgb(0 0 0 / 0.35), transparent 70%),
			#1b1e1e;
	}
	.dmz-layout :is(h1, h2, h3, .dmz-h) {
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.dmz-layout .rounded-full:not(.dmz-step):not(.dmz-dot) {
		border-radius: 2px;
	}
	.dmz-layout :global(.chip) {
		border-radius: 2px;
		border: 1px solid var(--t-line);
		background: rgb(255 255 255 / 0.03);
		color: var(--t-fg);
		font-family: var(--t-font-head);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		box-shadow: none;
	}
	.dmz-layout :global(.chip[aria-pressed='true']) {
		background: #585e5d;
		border-color: #8a9091;
		color: #fff;
	}
	.dmz-layout .dmz-field {
		border-radius: 2px;
		border: 1px solid #6b7173;
		background: rgb(20 23 23 / 0.85);
		box-shadow: none;
	}
	.dmz-layout .dmz-field:focus-within {
		border-color: #c9cfd0;
		box-shadow: 0 0 0 1px rgb(201 207 208 / 0.35);
	}
	.dmz-layout .dmz-search {
		background: linear-gradient(180deg, #1b1e1e 75%, rgb(27 30 30 / 0));
	}
	.dmz-layout .dmz-views {
		gap: 0;
		padding: 0;
		border: 1px solid var(--t-line);
		border-radius: 2px;
		background: rgb(255 255 255 / 0.02);
		box-shadow: none;
	}
	.dmz-layout .dmz-view {
		border-radius: 0;
		font-family: var(--t-font-head);
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--t-fg);
		font-weight: 600;
	}
	.dmz-layout .dmz-view + .dmz-view {
		border-left: 1px solid var(--t-line);
	}
	.dmz-layout .dmz-view[aria-pressed='true'] {
		background: linear-gradient(180deg, #646a69, #535958);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #fff;
	}
	.dmz-layout .dmz-view-n {
		background: none;
		padding: 0;
		color: var(--t-muted);
	}
	/* item cards: rarity as a left edge and a square marker */
	.dmz-layout .dmz-row {
		border-color: var(--t-line);
		border-left: 4px solid var(--rar);
		background: rgb(38 42 43 / 0.9);
	}
	.dmz-layout .dmz-row[data-rarity='none'],
	.dmz-layout .dmz-row[data-rarity='common'] { --rar: var(--dmz-common); }
	.dmz-layout .dmz-row[data-rarity='uncommon'] { --rar: var(--dmz-uncommon); }
	.dmz-layout .dmz-row[data-rarity='rare'] { --rar: var(--dmz-rare); }
	.dmz-layout .dmz-row[data-rarity='epic'] { --rar: var(--dmz-epic); }
	.dmz-layout .dmz-row[data-rarity='legendary'] { --rar: var(--dmz-legendary); }
	.dmz-layout .dmz-row[data-rarity='ultra'] { --rar: var(--dmz-ultra); }
	.dmz-layout .dmz-row.open {
		border-color: #6b7173;
		border-left-color: var(--rar);
	}
	.dmz-layout .dmz-dot {
		border-radius: 1px;
		box-shadow: none;
	}
	.dmz-layout .dmz-head {
		background: linear-gradient(90deg, color-mix(in srgb, var(--rar) 10%, transparent), transparent 55%);
	}
	.dmz-layout .dmz-head > span:nth-child(2) > span:first-child {
		font-family: var(--t-font-head);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.dmz-layout .dmz-body {
		background: rgb(28 31 31 / 0.92);
	}
	.dmz-layout .dmz-keepbtn {
		border-left-color: var(--t-line);
	}
	.dmz-layout .dmz-keepbtn[aria-pressed='true'],
	.dmz-layout .dmz-keepbtn[data-plan] {
		color: var(--dmz-keep);
		background: color-mix(in srgb, var(--dmz-keep) 10%, transparent);
	}
	/* sell / keep / use / extract: square badges in muted colours */
	.dmz-layout .dmz-advice {
		border-radius: 2px;
		letter-spacing: 0.1em;
	}
	.dmz-layout .dmz-advice[data-a='keep'] { color: var(--dmz-keep); }
	.dmz-layout .dmz-advice[data-a='sell'] { color: var(--dmz-sell); }
	.dmz-layout .dmz-advice[data-a='use'] { color: var(--dmz-use); }
	.dmz-layout .dmz-advice[data-a='extract'] { color: var(--dmz-extract); }
	.dmz-layout .dmz-verdict {
		--vc: var(--dmz-use);
		border-radius: 2px;
		border-color: #5a6062;
		background: rgb(255 255 255 / 0.025);
		box-shadow: none;
	}
	.dmz-layout .dmz-verdict[data-a='keep'] { --vc: var(--dmz-keep); }
	.dmz-layout .dmz-verdict[data-a='sell'] { --vc: var(--dmz-sell); }
	.dmz-layout .dmz-verdict[data-a='extract'] { --vc: var(--dmz-extract); }
	.dmz-layout .dmz-verdict-tag {
		border-radius: 2px;
	}
	.dmz-layout .dmz-keep {
		border-color: var(--t-line);
		background: rgb(38 42 43 / 0.92);
	}
	.dmz-layout .dmz-kept,
	.dmz-layout .dmz-goal,
	.dmz-layout .dmz-upg,
	.dmz-layout .dmz-worth {
		border-radius: 2px;
	}
	.dmz-layout .dmz-goal[aria-pressed='true'] {
		border-color: #9aa0a1;
		background: rgb(255 255 255 / 0.06);
	}
	.dmz-layout .dmz-goal[aria-pressed='true'] .dmz-box {
		border-color: var(--dmz-keep);
		background: var(--dmz-keep);
	}
	.dmz-layout .dmz-count {
		color: var(--t-fg);
	}
	.dmz-layout .dmz-bar > span {
		background: var(--dmz-keep);
	}
	.dmz-layout .dmz-ing,
	.dmz-layout .dmz-mini {
		border-radius: 2px;
	}
	.dmz-layout .dmz-head > span:nth-child(2) > span:nth-child(2),
	.dmz-layout [aria-live='polite'] {
		font-family: var(--t-font-head);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
</style>

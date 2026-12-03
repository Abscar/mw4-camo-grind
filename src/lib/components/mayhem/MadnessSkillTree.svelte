<!--
	Abscars Madness' build tree (2026-11-30, the user: "skill tree är jävligt tråkigt, bara raka vägen uppifrån och ner …
	2 eller 3 olika håll som man verkligen får fundera på"). Three path columns (Rebirth Demon, Burgi Bulldozer, CDL Sweat):
	each tier is a pair of cards joined by an "or", the capstone sits at the bottom. A strip of the basic moves chapter 1
	teaches on top, the Speedrunner picks below. Rules live in skills.ts (canPick / pick / unpick); this only draws.
-->
<script lang="ts">
	import { BASIC_FROM, canPick, mainPath, MAX_PICKS, MAX_SPEED, MOVE_TECH, NODE_BY_ID, NODES, PATHS, pick, respecFee, RESPEC_EACH, RESPEC_MAX, SKILL_BY_ID, SPEEDRUNNER, unpick, type PickState, type SkillId, type SkillNode } from '#lib/mayhem/skills.ts';
	import { LEVELS } from '#lib/mayhem/levels.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';

	let {
		picks,
		free,
		earned,
		level,
		toNext,
		done,
		reset = false,
		wallet,
		onchange
	}: {
		picks: SkillId[];
		free: number;
		earned: number;
		/** your level (xp.ts; rank.ts: one point per level above 1) and the XP to the next one */
		level: number;
		toNext: number;
		done: Record<string, { clear?: unknown } | undefined>;
		reset?: boolean;
		/** looted cash left to spend: taking skills back costs a little (respecFee) */
		wallet: number;
		onchange: (next: SkillId[], fee: number) => void;
	} = $props();

	const T = M.tree;
	const pathCount = $derived(picks.filter((id) => NODE_BY_ID.get(id)?.branch !== 'speed').length);
	const speedCount = $derived(picks.filter((id) => NODE_BY_ID.get(id)?.branch === 'speed').length);
	const main = $derived(mainPath(picks));
	/** where each basic move is taught ("1-1" etc.) */
	const basics = $derived(
		MOVE_TECH.map((id) => {
			const lvl = Object.keys(BASIC_FROM).find((k) => BASIC_FROM[k] === id) ?? '';
			const i = LEVELS.findIndex((l) => l.id === lvl);
			return { id, name: SKILL_BY_ID.get(id)?.name ?? id, at: i >= 0 ? `1-${i + 1}` : '', i, have: !!done[lvl]?.clear };
		}).sort((a, b) => a.i - b.i)
	);
	const tiersOf = (branch: string) => [1, 2, 3].map((t) => NODES.filter((n) => n.branch === branch && n.tier === t));
	const capOf = (branch: string) => NODES.find((n) => n.branch === branch && n.tier === 4)!;
	const inPath = (branch: string) => picks.filter((id) => NODE_BY_ID.get(id)?.branch === branch).length;

	/** where a tap on this card would leave you, and what that costs in cash */
	function nextOf(n: SkillNode, st: PickState): SkillId[] | null {
		if (st === 'owned') return unpick(n.id, picks);
		if (st === 'ok' || st === 'swap') return pick(n.id, picks, free);
		return null;
	}
	const feeOf = (n: SkillNode, st: PickState) => {
		const next = nextOf(n, st);
		return next ? respecFee(picks, next) : 0;
	};
	const allFee = $derived(respecFee(picks, []));
	function change(next: SkillId[]) {
		const fee = respecFee(picks, next);
		if (fee > wallet) return;
		onchange(next, fee);
	}
	function tap(n: SkillNode) {
		const next = nextOf(n, canPick(n.id, picks, free));
		if (next) change(next);
	}
	function label(st: PickState, n: SkillNode) {
		const fee = feeOf(n, st);
		if (fee > wallet) return T.broke(fee);
		if (st === 'owned') return T.owned(fee);
		if (st === 'swap') return T.swap(n.cost, fee);
		if (st === 'locked') return T.locked;
		if (st === 'full') return T.full;
		if (st === 'poor') return T.poor(n.cost);
		return T.pick(n.cost);
	}
	/** a tier where the other card is picked: this one is the road not taken */
	const passed = (n: SkillNode) => !picks.includes(n.id) && NODES.some((m) => m !== n && m.branch === n.branch && m.tier === n.tier && picks.includes(m.id));
</script>

{#snippet card(n: SkillNode, cap = false)}
	{@const st = canPick(n.id, picks, free)}
	{@const broke = feeOf(n, st) > wallet}
	<button
		type="button"
		class="tr-card"
		class:cap
		class:passed={passed(n)}
		data-state={broke && st !== 'owned' ? 'poor' : st}
		disabled={broke || st === 'locked' || st === 'full' || st === 'poor'}
		aria-pressed={st === 'owned'}
		onclick={() => tap(n)}
	>
		<span class="tr-name font-head">
			{#if cap}<svg class="tr-crown" viewBox="0 0 24 16" aria-hidden="true"><path d="M2 14 L3.5 4 L8.5 9 L12 2 L15.5 9 L20.5 4 L22 14 Z" /></svg>{/if}
			{n.name}
			{#if n.fresh}<em class="tr-new">{T.fresh}</em>{/if}
		</span>
		<span class="tr-what">{n.what}</span>
		{#if n.key}<span class="tr-key"><kbd>{n.key}</kbd></span>{/if}
		<span class="tr-cost">{label(st, n)}</span>
	</button>
{/snippet}

{#snippet icon(id: string)}
	{#if id === 'demon'}
		<!-- horns over a spinning arrow -->
		<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 4 C6 10 8 13 12 14 C10 11 10 8 7 4 Z M25 4 C26 10 24 13 20 14 C22 11 22 8 25 4 Z" fill="currentColor" /><path d="M9 21 A7 7 0 1 0 16 14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /><path d="M16 10 L20 14 L16 18 Z" fill="currentColor" /></svg>
	{:else if id === 'dozer'}
		<!-- a fist with a burger-bun knuckle guard -->
		<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="7" y="11" width="18" height="13" rx="4" fill="currentColor" /><path d="M7 15 H25 M12 11 V15 M17 11 V15 M22 11 V15" stroke="rgb(0 0 0 / 0.45)" stroke-width="1.6" /><path d="M5 9 C5 5 27 5 27 9 Z" fill="currentColor" opacity="0.7" /><rect x="11" y="24" width="10" height="4" rx="1.5" fill="currentColor" opacity="0.8" /></svg>
	{:else if id === 'sweat'}
		<!-- crosshair with a drop of sweat -->
		<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="15" cy="17" r="9" fill="none" stroke="currentColor" stroke-width="2.4" /><path d="M15 5 V11 M15 23 V29 M3 17 H9 M21 17 H27" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /><circle cx="15" cy="17" r="2" fill="currentColor" /><path d="M26 2 C24 6 23.5 7.5 23.5 8.5 A2.5 2.5 0 0 0 28.5 8.5 C28.5 7.5 28 6 26 2 Z" fill="currentColor" /></svg>
	{:else}
		<!-- a stopwatch -->
		<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="10" fill="none" stroke="currentColor" stroke-width="2.6" /><path d="M13 4 H19 M16 4 V8 M16 18 L21 13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>
	{/if}
{/snippet}

<div class="tr">
	<div class="tr-head">
		<div class="tr-pts">
			<b class="num">{free}</b>
			<span>{M.skillPoints(free)}</span>
		</div>
		<div class="tr-meta">
			<span>{RK.points(level, earned, toNext)}</span>
			<span class="tr-pips" aria-label={T.picks(pathCount, MAX_PICKS)}>
				{#each { length: MAX_PICKS } as _, i (i)}<i class:on={i < pathCount}></i>{/each}
				<small>{T.picks(pathCount, MAX_PICKS)} · {SPEEDRUNNER.name} {speedCount}/{MAX_SPEED}</small>
			</span>
		</div>
		{#if picks.length}<button type="button" class="mh-btn sm" disabled={allFee > wallet} title={allFee > wallet ? T.broke(allFee) : undefined} onclick={() => change([])}>{T.refundAll(allFee)}</button>{/if}
	</div>

	{#if reset}<p class="tr-reset font-head">{T.reset}</p>{/if}
	<p class="tr-intro">{T.intro} {T.feeNote(RESPEC_EACH, RESPEC_MAX)}</p>

	<div class="tr-basics" aria-label={T.basics}>
		<span class="tr-basics-t font-head">{T.basics}</span>
		{#each basics as b (b.id)}
			<span class="tr-chip" class:have={b.have}>
				{#if b.have}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 L6.5 12 L13 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
				{b.name}
				<small>{b.have ? T.learnedTag : T.basicFrom(b.at)}</small>
			</span>
		{/each}
	</div>

	<div class="tr-paths">
		{#each PATHS as p (p.id)}
			<section class="tr-path" class:main={main === p.id} style:--pc={p.colour}>
				<header class="tr-ph">
					<span class="tr-icon">{@render icon(p.id)}</span>
					<div>
						<h3 class="tr-pname font-head">{p.name}</h3>
						<p class="tr-tag">{p.tag}</p>
					</div>
					<span class="tr-count num">{inPath(p.id)}/4</span>
				</header>
				<p class="tr-trait"><b>{T.trait}:</b> {p.trait}</p>
				{#each tiersOf(p.id) as pair, t (t)}
					<div class="tr-tier" class:lit={inPath(p.id) > t}>
						<span class="tr-tl">{T.tier(t + 1)}</span>
						<div class="tr-pair">
							{@render card(pair[0])}
							<span class="tr-or" aria-hidden="true">{T.or}</span>
							{@render card(pair[1])}
						</div>
					</div>
				{/each}
				<div class="tr-tier top" class:lit={picks.includes(capOf(p.id).id)}>
					<span class="tr-tl">{T.top}</span>
					{@render card(capOf(p.id), true)}
				</div>
			</section>
		{/each}
	</div>

	<section class="tr-speed" style:--pc={SPEEDRUNNER.colour}>
		<header class="tr-ph">
			<span class="tr-icon">{@render icon('speed')}</span>
			<div>
				<h3 class="tr-pname font-head">{SPEEDRUNNER.name}</h3>
				<p class="tr-tag">{T.speedNote}</p>
			</div>
			<span class="tr-count num">{speedCount}/{MAX_SPEED}</span>
		</header>
		<div class="tr-speedgrid">
			{#each NODES.filter((n) => n.branch === 'speed') as n (n.id)}
				{@render card(n)}
			{/each}
		</div>
	</section>
</div>

<style>
	/* the paths' own colours (data), muted toward the war film's khaki so they sit in the dusk palette */
	.tr-path,
	.tr-speed {
		--pcm: color-mix(in oklab, var(--pc) 68%, #8c8470);
	}
	.tr {
		display: grid;
		gap: 14px;
		color: var(--mx-ink);
	}
	/* ---------- header: points, pips for the cap ---------- */
	.tr-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding: 12px 14px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.tr-pts {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.tr-pts b {
		font-size: 30px;
		line-height: 1;
		font-weight: 900;
		color: var(--mx-gold);
		text-shadow: 0 0 18px rgb(232 184 74 / 0.35);
	}
	.tr-pts span {
		font-size: 12px;
		color: var(--mx-dim);
	}
	.tr-meta {
		display: grid;
		gap: 5px;
		flex: 1 1 220px;
		font-size: 11.5px;
		color: var(--mx-dim);
	}
	.tr-pips {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-wrap: wrap;
	}
	.tr-pips i {
		width: 16px;
		height: 7px;
		border-radius: 4px;
		background: rgb(0 0 0 / 0.45);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
	}
	.tr-pips i.on {
		background: linear-gradient(180deg, #ffe27a, #e9a91a);
		box-shadow:
			0 0 8px rgb(232 184 74 / 0.45),
			inset 0 1px 0 rgb(255 255 255 / 0.5);
	}
	.tr-pips small {
		margin-left: 6px;
		font-size: 11px;
	}
	.tr-reset {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--mx-r-sm);
		border: 1px solid rgb(232 184 74 / 0.5);
		background: linear-gradient(180deg, rgb(232 184 74 / 0.16), rgb(232 184 74 / 0.05));
		color: #ffe9a0;
		font-size: 13px;
	}
	.tr-intro {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		color: var(--mx-dim);
	}
	/* ---------- the basic moves chapter 1 teaches ---------- */
	.tr-basics {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.tr-basics-t {
		width: 100%;
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.tr-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 34px;
		padding: 6px 12px;
		border-radius: 999px;
		border: 1px solid var(--mx-line);
		background: var(--mx-well);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.45);
		font-size: 12px;
		font-weight: 700;
		color: var(--mx-dim);
	}
	.tr-chip small {
		font-weight: 600;
		font-size: 10.5px;
		color: var(--mx-faint);
	}
	.tr-chip.have {
		color: var(--mx-ink);
		border-color: rgb(185 207 98 / 0.45);
		background: linear-gradient(180deg, rgb(185 207 98 / 0.16), rgb(185 207 98 / 0.05));
		box-shadow:
			var(--mx-hi),
			0 0 12px -4px rgb(185 207 98 / 0.5);
	}
	.tr-chip svg {
		width: 14px;
		height: 14px;
		color: var(--mx-acc);
	}
	/* ---------- the three paths ---------- */
	.tr-paths {
		display: grid;
		gap: 14px;
	}
	@media (min-width: 900px) {
		.tr-paths {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.tr-path,
	.tr-speed {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 14px 12px;
		border-radius: var(--mx-r-lg);
		border: 1px solid color-mix(in srgb, var(--pcm) 28%, transparent);
		background:
			radial-gradient(120% 180px at 50% 0%, color-mix(in srgb, var(--pcm) 18%, transparent), transparent),
			var(--mx-well);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--pcm) 28%, transparent),
			var(--mx-shadow);
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.tr-path.main {
		border-color: color-mix(in srgb, var(--pcm) 65%, transparent);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--pcm) 40%, transparent),
			0 0 28px -10px color-mix(in srgb, var(--pcm) 70%, transparent),
			var(--mx-shadow);
	}
	.tr-ph {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.tr-icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 6px;
		color: var(--pcm);
		background:
			radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--pcm) 30%, transparent), transparent 70%),
			rgb(0 0 0 / 0.4);
		border: 1px solid color-mix(in srgb, var(--pcm) 40%, transparent);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 4px 10px -4px rgb(0 0 0 / 0.8);
	}
	.tr-icon svg {
		width: 28px;
		height: 28px;
		filter: drop-shadow(0 0 6px color-mix(in srgb, var(--pcm) 60%, transparent));
	}
	.tr-ph > div {
		flex: 1;
		min-width: 0;
	}
	.tr-pname {
		margin: 0;
		font-size: 17px;
		font-weight: 900;
		letter-spacing: 0.02em;
		color: var(--pcm);
		text-shadow: 0 0 14px color-mix(in srgb, var(--pcm) 40%, transparent);
	}
	.tr-tag {
		margin: 1px 0 0;
		font-size: 11.5px;
		color: var(--mx-dim);
	}
	.tr-count {
		flex: none;
		padding: 3px 9px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 800;
		color: var(--pcm);
		background: rgb(0 0 0 / 0.4);
		border: 1px solid color-mix(in srgb, var(--pcm) 35%, transparent);
	}
	.tr-trait {
		margin: 0;
		padding: 7px 10px;
		border-radius: var(--mx-r-sm);
		font-size: 11.5px;
		color: var(--mx-dim);
		background: rgb(0 0 0 / 0.25);
		border-left: 3px solid var(--pcm);
	}
	.tr-trait b {
		color: var(--mx-ink);
	}
	/* a tier: its label on the wire that runs down the column */
	.tr-tier {
		position: relative;
		display: grid;
		gap: 6px;
		padding-top: 18px;
	}
	.tr-tier::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 16px;
		margin-left: -1px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--pcm) 25%, transparent);
	}
	.tr-tier.lit::before {
		background: var(--pcm);
		box-shadow: 0 0 8px var(--pcm);
	}
	.tr-tl {
		position: absolute;
		top: 1px;
		left: 0;
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.tr-tier.top .tr-tl {
		color: color-mix(in srgb, var(--pcm) 80%, white);
	}
	.tr-pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: stretch;
		gap: 4px;
	}
	.tr-or {
		align-self: center;
		font-size: 9.5px;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	/* ---------- a card ---------- */
	.tr-card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-height: 44px;
		padding: 10px 10px 9px;
		text-align: left;
		border-radius: 6px;
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow:
			var(--mx-hi),
			0 1px 0 rgb(0 0 0 / 0.5),
			0 6px 14px -8px rgb(0 0 0 / 0.8);
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			box-shadow 0.14s,
			background 0.14s,
			opacity 0.2s;
	}
	.tr-card:disabled {
		cursor: default;
	}
	.tr-card:not(:disabled):hover {
		transform: translateY(-2px);
		background: var(--mx-card-hover);
	}
	.tr-card:not(:disabled):active {
		transform: translateY(1px);
	}
	.tr-card[data-state='ok'],
	.tr-card[data-state='swap'] {
		border-color: rgb(232 184 74 / 0.7);
		animation: tr-ready 2.2s ease-in-out infinite;
	}
	@keyframes tr-ready {
		50% {
			box-shadow:
				var(--mx-hi),
				0 0 16px -3px rgb(232 184 74 / 0.5),
				0 6px 14px -8px rgb(0 0 0 / 0.8);
		}
	}
	.tr-card[data-state='swap'] {
		border-style: dashed;
		animation: none;
	}
	.tr-card[data-state='owned'] {
		border-color: color-mix(in srgb, var(--pcm) 75%, transparent);
		background:
			radial-gradient(120% 100% at 0% 0%, color-mix(in srgb, var(--pcm) 28%, transparent), transparent 70%),
			var(--mx-card);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--pcm) 40%, transparent),
			0 0 18px -4px color-mix(in srgb, var(--pcm) 60%, transparent),
			0 6px 14px -8px rgb(0 0 0 / 0.8);
	}
	.tr-card[data-state='locked'],
	.tr-card[data-state='full'],
	.tr-card[data-state='poor'] {
		background: rgb(0 0 0 / 0.25);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.4);
	}
	.tr-card[data-state='locked'] > *,
	.tr-card[data-state='full'] > *,
	.tr-card[data-state='poor'] > * {
		opacity: 0.55;
	}
	.tr-card.passed {
		opacity: 0.6;
	}
	.tr-card.passed:hover {
		opacity: 1;
	}
	/* the capstone: a wider card with a crowned name and a coloured rim */
	.tr-card.cap {
		padding: 12px 12px 11px;
		border-width: 1.5px;
		border-color: color-mix(in srgb, var(--pcm) 45%, transparent);
		background:
			radial-gradient(140% 120% at 50% 0%, color-mix(in srgb, var(--pcm) 16%, transparent), transparent 70%),
			var(--mx-card);
	}
	.tr-name {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px;
		font-size: 13.5px;
		font-weight: 800;
		line-height: 1.2;
	}
	.cap .tr-name {
		font-size: 15px;
		color: color-mix(in srgb, var(--pcm) 70%, white);
	}
	.tr-crown {
		width: 18px;
		height: 12px;
		fill: var(--mx-gold);
		filter: drop-shadow(0 0 4px rgb(232 184 74 / 0.6));
	}
	.tr-new {
		padding: 1px 6px;
		border-radius: 999px;
		font-style: normal;
		font-size: 9px;
		font-weight: 900;
		letter-spacing: 0.08em;
		color: #1a0f00;
		background: linear-gradient(180deg, #ffe27a, #f0a81c);
		box-shadow: 0 0 8px rgb(232 184 74 / 0.4);
	}
	.tr-what {
		flex: 1;
		font-size: 11.5px;
		line-height: 1.35;
		color: var(--mx-dim);
	}
	.tr-key kbd {
		font-size: 10px;
	}
	.tr-cost {
		font-size: 11px;
		font-weight: 800;
		color: var(--mx-gold);
	}
	.tr-card[data-state='owned'] .tr-cost {
		color: var(--pcm);
	}
	.tr-card[data-state='locked'] .tr-cost,
	.tr-card[data-state='full'] .tr-cost {
		color: var(--mx-faint);
	}
	/* ---------- Speedrunner ---------- */
	.tr-speedgrid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
	}
	@media (prefers-reduced-motion: reduce) {
		.tr-card,
		.tr-card[data-state='ok'] {
			animation: none;
			transition: none;
		}
		.tr-card:not(:disabled):hover {
			transform: none;
		}
	}
</style>

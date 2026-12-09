<!--
	Abscars Madness: the Textbook (2026-12-09, textbook.ts): search any line the game says, write your own wording, it is
	kept at once and written into the game's texts. A tab among the creator tools.
-->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { POSE_TEXT as P, TEXT_BASE, TEXT_BOOKS } from '#lib/i18n/mayhem.ts';
	import { TEXT_MAX, applyTextbook, findRows, readTextbook, setText, writeTextbook, type TextRow, type TextbookSave } from '#lib/mayhem/textbook.ts';

	let { onclose, nav }: { onclose: () => void; nav?: Snippet } = $props();
	const T = P.book;
	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	let save = $state.raw<TextbookSave>(readTextbook(store));
	let q = $state('');
	let onlyOwn = $state(false);
	let askAll = $state(false);
	const found = $derived(findRows(TEXT_BASE, save, q, onlyOwn));
	const nOwn = $derived(TEXT_BASE.filter((r) => r.path in save.own).length);

	function put(r: TextRow, text: string) {
		save = setText(save, r.path, text, r.base);
		writeTextbook(store, save);
		// into the live texts: your wording, or the game's own again
		applyTextbook(TEXT_BOOKS, { v: 1, own: { [r.path]: save.own[r.path] ?? r.base } });
	}
	function resetAll() {
		if (!askAll) {
			askAll = true;
			return;
		}
		askAll = false;
		const own: Record<string, string> = {};
		for (const r of TEXT_BASE) if (r.path in save.own) own[r.path] = r.base;
		applyTextbook(TEXT_BOOKS, { v: 1, own });
		save = { v: 1, own: {} };
		writeTextbook(store, save);
	}
	/** "game.hq.rooms.war" → where it is, in words a person reads */
	const where = (path: string) => path.split('.').join(' › ');

	let root: HTMLDivElement | undefined = $state();
	let searchEl: HTMLInputElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const el = e.target as HTMLElement | null;
		const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
		if (e.code === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			if (typing && el !== searchEl) el!.blur();
			else onclose();
			return;
		}
		e.stopPropagation();
	}
	onMount(() => searchEl?.focus());
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="tb" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.title} onkeydown={key}>
	<header class="tb-top">
		<div class="tb-title">
			<small>{T.kicker}</small>
			<b class="font-head">{T.title}</b>
		</div>
		{@render nav?.()}
		<label class="tb-field">
			<span>{T.search}</span>
			<input type="search" bind:this={searchEl} bind:value={q} placeholder={T.searchPh} />
		</label>
		<label class="tb-check"><input type="checkbox" bind:checked={onlyOwn} /> {T.onlyOwn} <b class="num">({nOwn})</b></label>
		<div class="tb-actions">
			{#if nOwn}<button type="button" class="mh-btn" onclick={resetAll} onblur={() => (askAll = false)}>{askAll ? T.sure : T.resetAll}</button>{/if}
			<button type="button" class="mh-btn" onclick={onclose}><span aria-hidden="true">←</span> {P.back}</button>
		</div>
	</header>

	<div class="tb-body">
		<p class="tb-count">{T.count(found.rows.length, found.total)} · {T.how}</p>
		{#if !found.rows.length}<p class="tb-none">{T.none}</p>{/if}
		<ul class="tb-list">
			{#each found.rows as r (r.path)}
				{@const mine = save.own[r.path]}
				<li class="tb-row" class:own={mine !== undefined}>
					<p class="tb-path">{where(r.path)}</p>
					<textarea rows={Math.min(4, Math.max(1, Math.ceil((mine ?? r.base).length / 70)))} maxlength={TEXT_MAX} value={mine ?? r.base} aria-label={r.path} data-text={r.path} onchange={(e) => put(r, e.currentTarget.value)}></textarea>
					{#if mine !== undefined}
						<p class="tb-base"><span>{T.original}:</span> {r.base}</p>
						<button type="button" class="mh-btn sm" onclick={() => put(r, r.base)}>↺ {T.back}</button>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
</div>

<style>
	.tb {
		position: absolute;
		inset: 0;
		z-index: 6;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px 12px 12px;
		color: var(--mx-ink);
		background:
			radial-gradient(70% 60% at 15% 0%, rgb(255 170 90 / 0.1), transparent 70%),
			linear-gradient(180deg, #1d1c16, #0e0f0c);
		outline: none;
		--mx-acc: #e8893a;
		font-family: var(--mx-font);
		animation: tb-in 0.2s ease-out both;
	}
	@keyframes tb-in {
		from {
			opacity: 0;
		}
	}
	.tb-top,
	.tb-body {
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		border: 1px solid var(--mx-line);
	}
	.tb-top {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 10px;
	}
	.tb-title {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.tb-title small,
	.tb-field {
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.tb-title b {
		font-size: 22px;
		letter-spacing: 0.04em;
	}
	.tb-field {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.tb-field input {
		min-height: 34px;
		width: min(320px, 40vw);
		padding: 5px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 15px;
		letter-spacing: 0;
		text-transform: none;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.tb-field input:focus-visible,
	.tb-row textarea:focus-visible {
		outline: 2px solid var(--mx-acc);
		outline-offset: 1px;
	}
	.tb-check {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 34px;
		font-size: 13px;
		color: var(--mx-dim);
		cursor: pointer;
	}
	.tb-check input {
		width: 16px;
		height: 16px;
		accent-color: var(--mx-acc);
	}
	.tb-actions {
		display: flex;
		gap: 6px;
		margin-left: auto;
	}
	.tb-body {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 10px 12px 14px;
	}
	.tb-count,
	.tb-none {
		margin: 0 2px 10px;
		font-size: 12px;
		line-height: 1.4;
		color: var(--mx-faint);
	}
	.tb-none {
		padding: 30px 0;
		text-align: center;
		font-size: 15px;
	}
	.tb-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 8px;
	}
	.tb-row {
		display: grid;
		gap: 5px;
		align-content: start;
		justify-items: start;
		padding: 9px 10px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		border-left: 3px solid transparent;
		background: var(--mx-card);
		box-shadow: var(--mx-hi);
	}
	.tb-row.own {
		border-left-color: var(--mx-acc);
	}
	.tb-path {
		margin: 0;
		font-size: 10px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
		overflow-wrap: anywhere;
	}
	.tb-row textarea {
		width: 100%;
		padding: 6px 9px;
		border-radius: 7px;
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 14px;
		line-height: 1.35;
		resize: vertical;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.3);
	}
	.tb-base {
		margin: 0;
		font-size: 12px;
		line-height: 1.35;
		color: var(--mx-dim);
	}
	.tb-base span {
		color: var(--mx-faint);
	}
</style>

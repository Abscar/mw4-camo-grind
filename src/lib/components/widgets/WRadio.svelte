<script lang="ts">
	import { squad } from '#lib/squad.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	const msgs = $derived(squad.code ? [...(squad.radio?.msgs ?? [])].sort((a, b) => b.at - a.at).slice(0, 4) : null);
</script>

<WidgetCard title={W.names.radio} kind="radio" width={300}>
	{#if msgs === null}
		<p class="xw-muted">{W.radio.none}</p>
	{:else if !msgs.length}
		<p class="xw-muted">{W.radio.empty}</p>
	{:else}
		<ul class="rdo">
			{#each msgs as m (m.id)}
				<li>
					<b>{m.name}</b>
					<span class="rdo-t">{m.text}</span>
					<span class="rdo-ago">{W.radio.ago(Math.floor((squad.now - m.at) / 60_000))}</span>
				</li>
			{/each}
		</ul>
	{/if}
</WidgetCard>

<style>
	.rdo {
		display: grid;
		gap: 4px;
		margin: 0;
		padding: 6px 8px;
		list-style: none;
		border-radius: 8px;
		background: #031208;
		border: 1px solid rgb(47 220 106 / 0.35);
		font:
			12px/1.3 'Cascadia Mono',
			Consolas,
			monospace;
		color: #8dffb1;
	}
	.rdo li {
		display: flex;
		gap: 6px;
		min-width: 0;
	}
	.rdo b {
		flex: none;
		color: #d6ffe2;
	}
	.rdo-t {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.rdo-ago {
		flex: none;
		margin-left: auto;
		opacity: 0.6;
	}
</style>

<script lang="ts">
	import { BALANCE, BALANCE_PATCH } from '#lib/data/balance.ts';
	import { WEAPON_BY_ID } from '#lib/data/weapons.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	const rows = Object.entries(BALANCE).map(([id, b]) => ({ id, change: b.change, name: WEAPON_BY_ID.get(id)?.name ?? id }));
	const buffs = rows.filter((r) => r.change === 'buff');
	const nerfs = rows.filter((r) => r.change === 'nerf');
	const shown = [...nerfs, ...buffs].slice(0, 5);
	const date = new Date(BALANCE_PATCH.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
</script>

<WidgetCard title={W.names.balance} kind="balance" width={260}>
	<p class="font-bold text-white">{BALANCE_PATCH.name} <span class="xw-muted">· {date}</span></p>
	<p class="mt-1 flex gap-3 text-[13px] font-bold">
		<span class="text-[#5dff8a]">{W.balance.buffs(buffs.length)}</span><span class="text-[#ff5a5a]">{W.balance.nerfs(nerfs.length)}</span>
	</p>
	<ul class="mt-1.5 grid gap-0.5 text-[12.5px]">
		{#each shown as r (r.id)}
			<li><span class={r.change === 'buff' ? 'text-[#5dff8a]' : 'text-[#ff5a5a]'}>{r.change === 'buff' ? '▲' : '▼'}</span> {r.name}</li>
		{/each}
		{#if rows.length > shown.length}<li class="xw-muted">{W.balance.more(rows.length - shown.length)}</li>{/if}
	</ul>
</WidgetCard>

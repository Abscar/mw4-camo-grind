<!--
	Compact mode's squad box (2026-11-28, the user: "när man sätter på compact mode så vill jag fortfarande ha en
	liten fyrkant någonstans på sidan där jag ser alla operatorsen"). Compact hides the big squad frame; this small
	strip shows every operator's emblem (with what they wear from the shops) + name and, for people in a squad,
	an online dot. Only drawn in compact mode (`.compact-only`, app.css) and in the Abscar theme (like the frame).
	The emblems stand still (`data-fx-rest`: app.html's frame cap skips them) so compact stays calm.
	A tap opens the Squad tab.
-->
<script lang="ts">
	import { t } from '#lib/i18n/en.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import { SQUAD_OPS, type SquadOp } from '#lib/squad-codec.ts';
	import { worn } from '#lib/shop.ts';
	import { faceOf } from '#lib/faceGear.ts';
	import SquadAvatar from './SquadAvatar.svelte';

	let { ongo }: { ongo?: () => void } = $props();

	const NAMES: Record<SquadOp, string> = {
		abscar: t.operator.callsign,
		phillestar: t.operator.mate,
		lars: t.operator.lars,
		jeeven: t.operator.jeeven,
		ingman: t.operator.ingman,
		aw: t.operator.aw,
		joker: t.operator.joker,
		meili: t.operator.meili
	};

	const rows = $derived(
		SQUAD_OPS.map((op) => {
			const e = squad.on ? squad.forOp(op) : null;
			const state = !squad.on ? 'deco' : !e ? 'none' : e.online ? 'on' : 'off';
			return { op, name: NAMES[op], face: faceOf(worn(e?.member.shop)), state };
		})
	);
	const label = (state: string) => (state === 'on' ? t.operator.online : state === 'off' ? t.operator.offline : state === 'none' ? t.operator.notJoined : '');
</script>

<button type="button" class="cs-box" data-fx-rest="" onclick={() => ongo?.()} aria-label="{t.pageTabs.squad}: {rows.map((r) => r.name + (label(r.state) ? ` (${label(r.state)})` : '')).join(', ')}">
	<span class="cs-legend" aria-hidden="true">SQUAD</span>
	<span class="cs-list" aria-hidden="true">
		{#each rows as r (r.op)}
			<span class="cs-op" data-state={r.state} title={label(r.state) ? `${r.name} · ${label(r.state)}` : r.name}>
				<span class="cs-face"><SquadAvatar name={r.name} op={r.op} size={40} face={r.face} /></span>
				<span class="cs-name">{r.name}</span>
				{#if r.state !== 'deco'}<i class="cs-dot"></i>{/if}
			</span>
		{/each}
	</span>
</button>

<style>
	.cs-box {
		position: relative;
		display: block;
		width: 100%;
		margin-top: 6px;
		padding: 14px 10px 8px;
		border-radius: 10px;
		border: 1.5px solid #b86bff;
		background: linear-gradient(180deg, rgb(20 10 30 / 0.85), rgb(10 6 16 / 0.9));
		box-shadow: 0 0 10px rgb(184 107 255 / 0.35), inset 0 0 12px rgb(0 0 0 / 0.5);
		text-align: left;
		cursor: pointer;
	}
	.cs-box:hover {
		border-color: #6fe7ff;
	}
	.cs-box:focus-visible {
		outline: 2px solid #6fe7ff;
		outline-offset: 2px;
	}
	.cs-legend {
		position: absolute;
		top: -9px;
		left: 12px;
		padding: 1px 8px;
		border-radius: 999px;
		background: linear-gradient(90deg, #8a3fd0, #d94fd0);
		color: #fff;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.2em;
	}
	.cs-list {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 16px 4px;
	}
	.cs-op {
		position: relative;
		display: flex;
		width: 72px;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		min-width: 0;
	}
	.cs-face {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
	}
	.cs-name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #f3e9ff;
		font-size: 10.5px;
		font-weight: 600;
		line-height: 1.2;
	}
	.cs-dot {
		position: absolute;
		top: 2px;
		right: 12px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: #7a7a7a;
		border: 1.5px solid #120a1a;
	}
	.cs-op[data-state='on'] .cs-dot {
		background: #43d35e;
		box-shadow: 0 0 6px #43d35e;
	}
	.cs-op[data-state='none'],
	.cs-op[data-state='off'] {
		opacity: 0.6;
	}
</style>

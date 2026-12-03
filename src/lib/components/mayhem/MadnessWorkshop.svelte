<!--
	Abscars Madness: the Workshop's panel (2026-11-29, the user: "ett rum i headquartersen … edit headquarters, där du
	kommer kunna köpa upgrades till alla olika sakerna, ändra cosmetics, hur saker ser ut … så att man grindar", then
	"Bygg allting … pengarna som man tjänar [i spelet], inte burgare … en flik … burgergrejer som vi köper med burgers").
	workshop.ts = the catalogue and the rules; MayhemPage keeps the save and the wallet; hqRender draws what you own.
-->
<script lang="ts">
	import { levelForPrice } from '#lib/mayhem/rank.ts';
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';
	import { WS_TEXT as T } from '#lib/i18n/workshop.ts';
	import {
		LOOK_SLOTS,
		RANKS,
		SETS,
		WS_ITEMS,
		levelOf,
		nextCost,
		owns,
		perksOf,
		pressHolds,
		rankOf,
		setItems,
		worn,
		type LookSlot,
		type WsItem,
		type Workshop
	} from '#lib/mayhem/workshop.ts';

	let {
		ws,
		wallet,
		level: opRank = 50,
		burgersOwned,
		burgers,
		now,
		onbuy,
		onwear,
		onburger,
		onpress
	}: {
		ws: Workshop;
		wallet: number;
		/** your highest level (xp.ts peak): dearer things open later (rank.ts levelForPrice) */
		level?: number;
		burgersOwned: ReadonlySet<string>;
		/** your burger balance (null = not in a squad) */
		burgers: number | null;
		now: number;
		onbuy: (id: string) => boolean;
		onwear: (slot: LookSlot, id: string | null) => void;
		onburger: (id: string) => boolean;
		onpress: () => number;
	} = $props();
	/** dearer than the rank allows yet */
	const lk = (cost: number) => levelForPrice(cost) > opRank;

	type Tab = 'up' | 'press' | 'look' | 'lux' | 'burger';
	const TABS: Tab[] = ['up', 'press', 'look', 'lux', 'burger'];
	let tab = $state<Tab>('up');
	let toast = $state<{ n: number; text: string } | null>(null);
	let toastTimer = 0;
	function say(text: string) {
		toast = { n: performance.now(), text };
		clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => (toast = null), 2600);
	}

	const perks = $derived(perksOf(ws));
	const rank = $derived(rankOf(ws.spent));
	const nextRank = $derived(RANKS[rank + 1] ?? null);
	const holds = $derived(pressHolds(ws, now));
	const pressLv = $derived(levelOf(ws, 'press'));
	const fmtCash = (n: number) => T.cash(n);

	const ups = WS_ITEMS.filter((i) => i.kind === 'up');
	const press = WS_ITEMS.find((i) => i.kind === 'press')!;
	const looks = WS_ITEMS.filter((i) => i.kind === 'look');
	const luxes = WS_ITEMS.filter((i) => i.kind === 'lux');
	const burgerItems = WS_ITEMS.filter((i) => i.burgers);

	function buy(it: WsItem) {
		if (onbuy(it.id)) say(T.bought(it.tiers ? `${it.name} · ${it.tiers[levelOf(ws, it.id)] ?? ''}` : it.name));
		else say(T.broke);
	}
	function buyBurger(it: WsItem) {
		if (onburger(it.id)) say(T.bought(it.name));
		else say(T.broke);
	}
	function take() {
		const n = onpress();
		if (n > 0) say(T.press.took(n));
	}
	const pct = (x: number) => Math.round(x * 100);
</script>

<div class="ws">
	<div class="ws-top">
		<div class="ws-money">
			<p class="ws-k">{T.wallet}</p>
			<p class="ws-cash num">{fmtCash(wallet)}</p>
		</div>
		{#if burgers !== null}
			<div class="ws-money">
				<p class="ws-k">{T.burgers}</p>
				<p class="ws-burgers num">{T.burgerPrice(burgers)}</p>
			</div>
		{/if}
		<div class="ws-rank">
			<p class="ws-rank-n font-head">{T.rank(RANKS[rank].name)}</p>
			<p class="ws-rank-s num">{T.value(ws.spent)} · {nextRank ? T.nextRank(nextRank.name, nextRank.at) : T.maxRank}</p>
			<div class="ws-bar" aria-hidden="true"><i style:width="{nextRank ? Math.min(100, ((ws.spent - RANKS[rank].at) / (nextRank.at - RANKS[rank].at)) * 100) : 100}%"></i></div>
		</div>
	</div>
	<p class="ws-intro">{T.intro}</p>

	<div class="ws-tabs" role="tablist" aria-label={T.tabsLabel}>
		{#each TABS as id (id)}
			<button type="button" role="tab" class="ws-tab" class:burger={id === 'burger'} aria-selected={tab === id} data-tab={id} onclick={() => (tab = id)}>
				{T.tabs[id]}{#if id === 'press' && pressLv && holds >= perks.pressCap}<i class="ws-dot" aria-hidden="true"></i>{/if}
			</button>
		{/each}
	</div>

	{#if toast}
		{#key toast.n}<p class="ws-toast" role="status">{toast.text}</p>{/key}
	{/if}

	{#if tab === 'up'}
		<div class="ws-grid">
			{#each ups as it (it.id)}
				{@const n = levelOf(ws, it.id)}
				{@const cost = nextCost(ws, it.id)}
				<div class="ws-card" data-id={it.id} class:owned={n > 0}>
					<p class="ws-name"><span aria-hidden="true">{it.icon}</span> {it.name}</p>
					<p class="ws-what">{it.what}</p>
					{#if it.tiers}
						<p class="ws-lv num">{T.level(n, it.cost.length)}{#if n} · {it.tiers[n - 1]}{/if}</p>
						<div class="ws-pips" aria-hidden="true">{#each it.cost as _, i (i)}<i class:on={i < n}></i>{/each}</div>
					{/if}
					{#if cost === null}
						<p class="ws-max">{it.tiers ? T.maxed : T.owned}</p>
					{:else}
						<button type="button" class="ws-buy" disabled={wallet < cost || lk(cost)} onclick={() => buy(it)}>
							{lk(cost) ? RK.need(levelForPrice(cost)) : n ? T.upgrade(fmtCash(cost)) : T.buy(fmtCash(cost))}
						</button>
						{#if wallet < cost && !lk(cost)}<p class="ws-need num">{T.need(cost - wallet)}</p>{/if}
					{/if}
				</div>
			{/each}
		</div>
		<div class="ws-box">
			<h4 class="ws-h font-head">{T.perks}</h4>
			<ul class="ws-perks">
				{#if perks.hp}<li>{T.perk.hp(perks.hp)}</li>{/if}
				{#if perks.knives}<li>{T.perk.knives(perks.knives)}</li>{/if}
				{#if perks.cash}<li>{T.perk.cash(pct(perks.cash))}</li>{/if}
				{#if perks.warBonus}<li>{T.perk.war(perks.warBonus)}</li>{/if}
				{#if perks.simHp}<li>{T.perk.sim(perks.simHp)}</li>{/if}
				{#if perks.mates}<li>{T.perk.mates(perks.mates)}</li>{/if}
				{#if perks.pressRate}<li>{T.perk.press(perks.pressRate)}</li>{/if}
				{#if !perks.hp && !perks.knives && !perks.cash && !perks.warBonus && !perks.simHp && !perks.mates && !perks.pressRate}<li>{T.noPerks}</li>{/if}
			</ul>
		</div>
	{:else if tab === 'press'}
		{@const cost = nextCost(ws, 'press')}
		<div class="ws-press" class:full={pressLv > 0 && holds >= perks.pressCap}>
			<div class="ws-press-pic" aria-hidden="true">🖨</div>
			<div class="ws-press-x">
				<p class="ws-name">{press.name}{#if pressLv} · {press.tiers?.[pressLv - 1]}{/if}</p>
				{#if pressLv}
					<p class="num">{T.press.holds(holds, perks.pressCap)} · {T.press.rate(perks.pressRate)}</p>
					<div class="ws-bar" aria-hidden="true"><i style:width="{(holds / Math.max(1, perks.pressCap)) * 100}%"></i></div>
					{#if holds >= perks.pressCap}<p class="ws-full">{T.press.full}</p>{/if}
					<button type="button" class="ws-buy big" disabled={holds <= 0} onclick={take}>{holds > 0 ? T.press.empty(holds) : T.press.nothing}</button>
				{:else}
					<p>{T.press.none}</p>
				{/if}
				<p class="ws-lv num">{T.level(pressLv, press.cost.length)}</p>
				<div class="ws-pips" aria-hidden="true">{#each press.cost as _, i (i)}<i class:on={i < pressLv}></i>{/each}</div>
				{#if cost !== null}
					<button type="button" class="ws-buy" disabled={wallet < cost || lk(cost)} onclick={() => buy(press)}>{lk(cost) ? RK.need(levelForPrice(cost)) : pressLv ? T.upgrade(fmtCash(cost)) : T.buy(fmtCash(cost))}</button>
					{#if wallet < cost && !lk(cost)}<p class="ws-need num">{T.need(cost - wallet)}</p>{/if}
				{:else}
					<p class="ws-max">{T.maxed}</p>
				{/if}
				<p class="ws-note">{T.press.comms}</p>
			</div>
		</div>
	{:else if tab === 'look'}
		{#each LOOK_SLOTS as slot (slot)}
			{@const on = worn(ws, slot, burgersOwned)}
			<div class="ws-box">
				<h4 class="ws-h font-head">{T.slots[slot]}</h4>
				<div class="ws-grid small">
					{#each [...looks.filter((i) => i.slot === slot), ...burgerItems.filter((i) => i.slot === slot && burgersOwned.has(i.id))] as it (it.id)}
						{@const have = owns(ws, it.id, burgersOwned)}
						<div class="ws-card" data-id={it.id} class:owned={have} class:on={on === it.id}>
							<p class="ws-name"><span aria-hidden="true">{it.icon}</span> {it.name}</p>
							{#if it.set}<p class="ws-set">{SETS.find((s) => s.id === it.set)?.name}</p>{/if}
							{#if !have}
								<button type="button" class="ws-buy" disabled={wallet < it.cost[0] || lk(it.cost[0])} onclick={() => buy(it)}>{lk(it.cost[0]) ? RK.need(levelForPrice(it.cost[0])) : T.buy(fmtCash(it.cost[0]))}</button>
							{:else if on === it.id}
								<button type="button" class="ws-buy ghost" onclick={() => onwear(slot, null)}>✔ {T.wearing} · {T.takeOff}</button>
							{:else}
								<button type="button" class="ws-buy ghost" onclick={() => onwear(slot, it.id)}>{T.wear}</button>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/each}
	{:else if tab === 'lux'}
		<div class="ws-grid">
			{#each luxes as it (it.id)}
				{@const have = levelOf(ws, it.id) > 0}
				<div class="ws-card lux" data-id={it.id} class:owned={have} class:mega={it.cost[0] >= 100000}>
					<p class="ws-name"><span aria-hidden="true">{it.icon}</span> {it.name}</p>
					<p class="ws-what">{it.what}</p>
					{#if it.set}<p class="ws-set">{SETS.find((s) => s.id === it.set)?.name}</p>{/if}
					{#if have}
						<p class="ws-max">✔ {T.owned}</p>
					{:else}
						<button type="button" class="ws-buy" disabled={wallet < it.cost[0] || lk(it.cost[0])} onclick={() => buy(it)}>{lk(it.cost[0]) ? RK.need(levelForPrice(it.cost[0])) : T.buy(fmtCash(it.cost[0]))}</button>
						{#if wallet < it.cost[0] && !lk(it.cost[0])}
							<p class="ws-need num">{T.need(it.cost[0] - wallet)}</p>
							<div class="ws-bar" aria-hidden="true"><i style:width="{Math.min(100, (wallet / it.cost[0]) * 100)}%"></i></div>
						{/if}
					{/if}
				</div>
			{/each}
		</div>
		<div class="ws-box">
			<h4 class="ws-h font-head">{T.sets}</h4>
			<p class="ws-note">{T.setsHelp}</p>
			<div class="ws-sets">
				{#each SETS as s (s.id)}
					{@const items = setItems(s.id)}
					{@const n = items.filter((i) => levelOf(ws, i.id) > 0).length}
					<div class="ws-setcard" class:done={n === items.length} data-set={s.id}>
						<p class="ws-name">{s.name} <span class="num">{T.setHave(n, items.length)}</span></p>
						<p class="ws-set-items">{#each items as i (i.id)}<span class:have={levelOf(ws, i.id) > 0} title={i.name}>{i.icon}</span>{/each}</p>
						<p class="ws-set-b">{n === items.length ? `${T.setDone} ` : ''}{T.setBonus(pct(s.bonus))}</p>
					</div>
				{/each}
			</div>
		</div>
	{:else}
		<p class="ws-intro">{T.burgerIntro}</p>
		{#if burgers === null}<p class="ws-warn">{T.noSquad}</p>{/if}
		<div class="ws-grid">
			{#each burgerItems as it (it.id)}
				{@const have = burgersOwned.has(it.id)}
				{@const on = it.slot ? worn(ws, it.slot, burgersOwned) === it.id : false}
				<div class="ws-card burger" data-id={it.id} class:owned={have}>
					<p class="ws-name"><span aria-hidden="true">{it.icon}</span> {it.name}</p>
					<p class="ws-what">{it.what}</p>
					{#if have && it.slot}
						{#if on}
							<button type="button" class="ws-buy ghost" onclick={() => onwear(it.slot!, null)}>✔ {T.wearing} · {T.takeOff}</button>
						{:else}
							<button type="button" class="ws-buy ghost" onclick={() => onwear(it.slot!, it.id)}>{T.wear}</button>
						{/if}
					{:else if have}
						<p class="ws-max">✔ {T.owned}</p>
					{:else}
						<button type="button" class="ws-buy burger" disabled={burgers === null || burgers < it.cost[0]} onclick={() => buyBurger(it)}>{T.buy(T.burgerPrice(it.cost[0]))}</button>
						{#if burgers !== null && burgers < it.cost[0]}<p class="ws-need num">{T.needBurgers(it.cost[0] - burgers)}</p>{/if}
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	/* the menu skin (madness-ui.css): raised cards, sunken wells, chunky buttons; the workshop is gold */
	.ws {
		--ws-gold: #e2a24c;
		display: grid;
		gap: 14px;
	}
	.ws-top {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: stretch;
	}
	.ws-money,
	.ws-rank {
		min-width: 0;
		padding: 12px 16px;
		border-radius: var(--mx-r);
		border: 1px solid rgb(255 196 106 / 0.3);
		background:
			radial-gradient(120% 140% at 0% 0%, rgb(255 196 106 / 0.16), transparent 60%),
			var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.ws-money {
		display: grid;
		align-content: center;
	}
	.ws-rank {
		flex: 1 1 240px;
		display: grid;
		gap: 5px;
		align-content: center;
	}
	.ws-k {
		margin: 0;
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.ws-cash,
	.ws-burgers {
		margin: 0;
		font-size: clamp(24px, 4vw, 32px);
		font-weight: 900;
		line-height: 1.05;
		color: #e8b84a;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.6),
			0 0 18px rgb(255 150 40 / 0.3);
	}
	.ws-burgers {
		color: #ffb43a;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.6),
			0 0 18px rgb(255 180 58 / 0.35);
	}
	.ws-rank-n {
		margin: 0;
		font-size: 18px;
		color: var(--ws-gold);
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.ws-rank-s {
		margin: 0;
		font-size: 12px;
		color: var(--mx-dim);
	}
	/* a progress bar: a sunken groove with a lit fill */
	.ws-bar {
		height: 8px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.5);
		box-shadow:
			inset 0 1px 2px rgb(0 0 0 / 0.6),
			0 1px 0 rgb(255 255 255 / 0.05);
		overflow: hidden;
	}
	.ws-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #ffb44a, #c8ff4a);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 0 8px rgb(200 255 74 / 0.5);
	}
	.ws-intro,
	.ws-note {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--mx-dim);
	}
	.ws-warn {
		margin: 0;
		padding: 10px 14px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(255 106 26 / 0.18), rgb(255 106 26 / 0.08));
		border: 1px solid rgb(255 106 26 / 0.45);
		box-shadow: var(--mx-hi);
	}
	/* the tabs: a sunken rail, the open one a raised gold pill */
	.ws-tabs {
		display: flex;
		gap: 4px;
		overflow-x: auto;
		padding: 4px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45);
	}
	.ws-tab {
		position: relative;
		flex: 1 0 auto;
		min-height: 44px;
		padding: 0 16px;
		border-radius: 6px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--mx-dim);
		font-weight: 800;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.ws-tab:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.ws-tab[aria-selected='true'] {
		border-color: transparent;
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
	}
	.ws-tab.burger[aria-selected='true'] {
		background: linear-gradient(180deg, #f0a858, #d8862e 45%, #9a4e14);
	}
	.ws-dot {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: #ff3b2f;
		box-shadow:
			0 0 0 2px rgb(0 0 0 / 0.5),
			0 0 8px #ff3b2f;
	}
	.ws-toast {
		margin: 0;
		padding: 10px 14px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(83 86 63 / 0.6), rgb(42 44 34 / 0.6));
		border: 0;
		box-shadow:
			var(--mx-hi),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 16px -4px rgb(255 120 24 / 0.4);
		color: #ece4d0;
		font-weight: 800;
		animation: ws-in 0.25s ease-out;
	}
	@keyframes ws-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	.ws-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
		gap: 12px;
	}
	.ws-grid.small {
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr));
	}
	/* a shop card */
	.ws-card {
		position: relative;
		display: grid;
		gap: 6px;
		align-content: start;
		min-width: 0;
		padding: 14px 14px 12px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 10px 20px -12px rgb(0 0 0 / 0.85);
		transition:
			transform 0.14s,
			border-color 0.14s;
	}
	.ws-card:hover {
		border-color: var(--mx-line-hi);
	}
	.ws-card.owned {
		border-color: rgb(255 196 106 / 0.5);
		background:
			radial-gradient(120% 100% at 0% 0%, rgb(255 196 106 / 0.16), transparent 65%),
			var(--mx-card);
	}
	.ws-card.on {
		border-color: #b9cf62;
		box-shadow:
			inset 0 0 0 1px rgb(185 207 98 / 0.35),
			0 0 18px -4px rgb(185 207 98 / 0.5),
			0 10px 20px -12px rgb(0 0 0 / 0.85);
	}
	.ws-card.mega {
		border-color: rgb(255 207 64 / 0.6);
		background:
			radial-gradient(120% 100% at 100% 0%, rgb(255 207 64 / 0.18), transparent 60%),
			var(--mx-card);
		box-shadow:
			inset 0 1px 0 rgb(255 230 150 / 0.18),
			0 0 22px -8px rgb(255 207 64 / 0.6),
			0 10px 20px -12px rgb(0 0 0 / 0.85);
	}
	.ws-card.burger {
		border-color: rgb(255 180 58 / 0.4);
	}
	.ws-name {
		margin: 0;
		font-weight: 800;
		font-size: 14.5px;
		line-height: 1.25;
	}
	.ws-name span[aria-hidden] {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		margin-right: 4px;
		border-radius: 6px;
		vertical-align: middle;
		background: rgb(0 0 0 / 0.35);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.5);
		font-size: 15px;
	}
	.ws-what {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		color: var(--mx-dim);
	}
	.ws-lv,
	.ws-set {
		margin: 0;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.04em;
		color: var(--ws-gold);
	}
	.ws-set {
		color: #d89ab0;
	}
	/* level pips: little sunken slots that light up */
	.ws-pips {
		display: flex;
		gap: 4px;
	}
	.ws-pips i {
		flex: 1;
		height: 6px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.5);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
	}
	.ws-pips i.on {
		background: linear-gradient(180deg, #ffe0a8, var(--ws-gold));
		box-shadow: 0 0 8px rgb(255 196 106 / 0.6);
	}
	/* the buy button: lime slab with a lip; disabled = a dark slot showing the price */
	.ws-buy {
		min-height: 44px;
		margin-top: 2px;
		padding: 0 14px;
		border-radius: 6px;
		border: 0;
		border-radius: 3px;
		background: linear-gradient(180deg, #53563f 0%, #3c3e2f 52%, #2a2c22 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 12px rgb(255 120 24 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -2px 0 rgb(0 0 0 / 0.25),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #ece4d0;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.5);
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.ws-buy:not(:disabled):hover {
		filter: brightness(1.14);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.95),
			0 0 18px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.ws-buy:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.3);
	}
	.ws-buy.big {
		min-height: 52px;
		font-size: 16px;
	}
	.ws-buy.burger {
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
		text-shadow: none;
	}
	.ws-buy.ghost {
		background: linear-gradient(180deg, #3a3b30, #1e1f19);
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.35),
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 4px 10px -4px rgb(0 0 0 / 0.6);
		color: #ece4d0;
	}
	.ws-buy:disabled {
		cursor: default;
		border-color: rgb(255 255 255 / 0.06);
		background: rgb(0 0 0 / 0.35);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
		color: rgb(255 255 255 / 0.42);
	}
	.ws-need {
		margin: 0;
		font-size: 11px;
		color: var(--mx-faint);
	}
	.ws-max {
		margin: 0;
		min-height: 44px;
		display: grid;
		place-items: center;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(255 196 106 / 0.16), rgb(255 196 106 / 0.06));
		border: 1px solid rgb(255 196 106 / 0.3);
		box-shadow: var(--mx-hi);
		color: var(--ws-gold);
		font-weight: 900;
	}
	.ws-box {
		display: grid;
		gap: 10px;
		padding: 14px 16px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.ws-h {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font-size: 12px;
		font-weight: 900;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--ws-gold);
	}
	.ws-h::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, rgb(255 196 106 / 0.4), transparent);
	}
	.ws-perks {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
		font-size: 13px;
	}
	.ws-perks li {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.ws-perks li::before {
		content: '';
		flex: none;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--ws-gold);
		box-shadow: 0 0 6px rgb(255 196 106 / 0.7);
		transform: translateY(-1px);
	}
	.ws-press {
		display: flex;
		gap: 18px;
		flex-wrap: wrap;
		padding: 18px;
		border-radius: var(--mx-r);
		border: 1px solid rgb(185 207 98 / 0.3);
		background:
			radial-gradient(80% 140% at 0% 0%, rgb(185 207 98 / 0.14), transparent 60%),
			var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.ws-press.full {
		border-color: #ff6a1a;
		animation: ws-full 1.2s ease-in-out infinite;
	}
	@keyframes ws-full {
		50% {
			box-shadow:
				var(--mx-hi),
				0 0 22px -2px rgb(255 106 26 / 0.55);
		}
	}
	.ws-press-pic {
		display: grid;
		place-items: center;
		width: 96px;
		height: 96px;
		border-radius: 8px;
		background: radial-gradient(circle at 50% 40%, rgb(185 207 98 / 0.18), rgb(0 0 0 / 0.45) 75%);
		box-shadow: inset 0 2px 8px rgb(0 0 0 / 0.55);
		font-size: 56px;
		line-height: 1;
		filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.5));
	}
	.ws-press-x {
		flex: 1 1 240px;
		display: grid;
		gap: 8px;
		min-width: 0;
	}
	.ws-press-x p {
		margin: 0;
	}
	.ws-full {
		color: #ff8a4a;
		font-weight: 800;
	}
	.ws-sets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
		gap: 10px;
	}
	.ws-setcard {
		padding: 10px 12px;
		border-radius: 6px;
		border: 1px solid rgb(255 154 232 / 0.25);
		background: var(--mx-well);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.35);
	}
	.ws-setcard.done {
		border-color: #d89ab0;
		background:
			radial-gradient(120% 100% at 0% 0%, rgb(255 154 232 / 0.16), transparent 65%),
			var(--mx-card);
		box-shadow:
			var(--mx-hi),
			0 0 16px -4px rgb(255 154 232 / 0.5);
	}
	.ws-setcard p {
		margin: 0;
	}
	.ws-set-items {
		display: flex;
		gap: 4px;
		font-size: 20px;
		margin: 6px 0 !important;
	}
	.ws-set-items span {
		opacity: 0.3;
		filter: grayscale(1);
	}
	.ws-set-items span.have {
		opacity: 1;
		filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.5));
	}
	.ws-set-b {
		font-size: 12px;
		color: #d89ab0;
	}
	@media (prefers-reduced-motion: reduce) {
		.ws-press.full,
		.ws-toast {
			animation: none;
		}
		.ws-buy,
		.ws-card {
			transition: none;
		}
	}
</style>

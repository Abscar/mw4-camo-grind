<script lang="ts">
	/**
	 * The Abscar header's parts as widgets (headerWidgets.ts): with a saved layout on a wide screen the
	 * header's parts ([data-wg]) are placed absolutely where they were dragged, at the size picked; while
	 * arranging, a frame over each part takes the drags (move) and its corner (resize), plus a bar with
	 * Done / Back to normal. Nothing inside the parts changes: only the wrappers' position and zoom.
	 */
	import { untrack } from 'svelte';
	import { progress } from '#lib/progress.svelte.ts';
	import { THEMES } from '#lib/themes.ts';
	import { t } from '#lib/i18n/en.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { headerWidgets as hw } from '#lib/headerWidgets.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import { EXTRA_COMPONENTS } from './widgets/registry.ts';
	import {
		WIDGETS,
		EXTRA_WIDGETS,
		isExtra,
		FIXED_WIDTH,
		DEFAULT_WIDTH,
		S_MIN,
		S_MAX,
		Y_MAX,
		Y_MIN,
		W_MIN,
		W_MAX,
		fitScale,
		leftOf,
		shareOf,
		fromRect,
		type WidgetId,
		type WidgetPos,
		type WidgetLayout
	} from '#lib/headerWidgets.ts';

	let { header }: { header?: HTMLElement } = $props();

	interface Box {
		left: number;
		top: number;
		w: number;
		h: number;
		natW: number;
		natH: number;
		eff: number;
	}
	type Corner = 'nw' | 'ne' | 'sw' | 'se';
	const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se'];

	let wide = $state(false);
	$effect(() => {
		const mq = matchMedia('(min-width: 1140px)');
		const set = () => (wide = mq.matches);
		set();
		mq.addEventListener('change', set);
		return () => mq.removeEventListener('change', set);
	});
	$effect(() => hw.load());

	const abscar = $derived((THEMES.find((x) => x.id === progress.prefs.theme) ?? THEMES[0]).id === 'blackout');
	const can = $derived(wide && abscar && !progress.prefs.compact);
	const free = $derived(can && hw.layout !== null);
	/** The extra widgets placed in the layout (drawn only in the free layout). */
	const added = $derived(EXTRA_WIDGETS.filter((id) => hw.layout?.items[id]));
	const nameOf = (id: WidgetId) => (isExtra(id) ? W.names[id] : t.widgets.names[id]);
	let drawer = $state(false);

	// arranging stops by itself when the window gets narrow, the theme changes or compact turns on
	$effect(() => {
		if (!can && hw.editing) untrack(() => (hw.editing = false));
	});

	let boxes = $state<Partial<Record<WidgetId, Box>>>({});
	const applied: Partial<Record<WidgetId, number>> = {};

	const parts = (h: HTMLElement) =>
		WIDGETS.map((id) => {
			const el = h.querySelector<HTMLElement>(`[data-wg="${id}"]`);
			const inner = el?.querySelector<HTMLElement>(':scope > .wg-in') ?? null;
			return { id, el, inner };
		});
	/** The part you actually see: the squad frame is narrower than its box (it centres itself in it). */
	const visibleOf = (id: WidgetId, inner: HTMLElement) => (id === 'squad' ? (inner.querySelector<HTMLElement>('.squad-frame') ?? inner) : inner);
	const shown = (el: HTMLElement | null | undefined): el is HTMLElement => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;

	function metrics(h: HTMLElement) {
		const st = getComputedStyle(h);
		const padL = parseFloat(st.paddingLeft) || 0;
		const padR = parseFloat(st.paddingRight) || 0;
		const padT = parseFloat(st.paddingTop) || 0;
		const padB = parseFloat(st.paddingBottom) || 0;
		return { padL, padT, padB, room: h.clientWidth - padL - padR };
	}

	/** First time arranging: the parts where the grid has them now. */
	function fromGrid(h: HTMLElement): WidgetLayout {
		const m = metrics(h);
		const hr = h.getBoundingClientRect();
		const row = (h.parentElement ?? h).getBoundingClientRect();
		const rowW = (h.parentElement ?? h).clientWidth;
		const items: WidgetLayout['items'] = {};
		for (const { id, el, inner } of parts(h)) {
			if (!shown(el) || !inner) continue;
			const r = visibleOf(id, inner).getBoundingClientRect();
			// in free mode the header spans its whole row with no side padding: measure against that
			const pos = fromRect(r.left - row.left, r.top - hr.top - m.padT, r.width, rowW, id);
			if (FIXED_WIDTH.includes(id)) pos.w = Math.round(Math.min(W_MAX, Math.max(W_MIN, inner.getBoundingClientRect().width)));
			items[id] = pos;
		}
		return { v: 1, items };
	}

	function place(h: HTMLElement, layout: WidgetLayout) {
		h.classList.add('wfree');
		const m = metrics(h);
		const next: Partial<Record<WidgetId, Box>> = {};
		const late: { id: WidgetId; el: HTMLElement; inner: HTMLElement }[] = [];
		let bottom = 0;
		const put = (id: WidgetId, el: HTMLElement, inner: HTMLElement, pos: WidgetPos) => {
			if (FIXED_WIDTH.includes(id)) {
				const w = Math.min(pos.w ?? DEFAULT_WIDTH[id as 'squad' | 'board'], 1600);
				inner.style.width = `${w}px`;
			}
			const r = inner.getBoundingClientRect();
			const v = visibleOf(id, inner).getBoundingClientRect();
			const cur = applied[id] ?? 1;
			const ox = (v.left - r.left) / cur;
			const oy = (v.top - r.top) / cur;
			const natW = v.width / cur;
			const natH = v.height / cur;
			const eff = fitScale(pos.s, natW, m.room);
			const w = natW * eff;
			const left = m.padL + leftOf(pos.x, w, m.room);
			const top = m.padT + pos.y;
			el.style.setProperty('--wl', `${left - ox * eff}px`);
			el.style.setProperty('--wt', `${top - oy * eff}px`);
			inner.style.setProperty('--ws', String(eff));
			applied[id] = eff;
			next[id] = { left, top, w, h: natH * eff, natW, natH, eff };
			bottom = Math.max(bottom, pos.y + natH * eff);
		};
		for (const { id, el, inner } of parts(h)) {
			if (!el || !inner) continue;
			if (el.closest('[hidden]')) continue;
			const pos = layout.items[id];
			if (pos) put(id, el, inner, pos);
			else late.push({ id, el, inner });
		}
		// a part shown again after the layout was made: under the others, on the left
		for (const { id, el, inner } of late) put(id, el, inner, { x: 0, y: Math.round(bottom + 16), s: 1 });
		h.style.setProperty('--wh', `${Math.ceil(m.padT + bottom + m.padB)}px`);
		boxes = next;
	}

	function unplace(h: HTMLElement) {
		h.classList.remove('wfree');
		h.style.removeProperty('--wh');
		for (const { id, el, inner } of parts(h)) {
			el?.style.removeProperty('--wl');
			el?.style.removeProperty('--wt');
			inner?.style.removeProperty('--ws');
			if (inner) inner.style.width = '';
			delete applied[id];
		}
		boxes = {};
	}

	// re-place when a part changes size (stickers, "All updates", hidden / shown) or the window resizes
	let tick = $state(0);
	let raf = 0;
	const bump = () => {
		if (raf) return;
		raf = requestAnimationFrame(() => {
			raf = 0;
			tick++;
		});
	};
	$effect(() => {
		const h = header;
		void added.join();
		if (!h || !free) return;
		const ro = new ResizeObserver(bump);
		for (const { el, inner } of parts(h)) {
			if (el) ro.observe(el);
			if (inner) ro.observe(inner);
		}
		addEventListener('resize', bump);
		return () => {
			ro.disconnect();
			removeEventListener('resize', bump);
		};
	});

	// first time arranging: take the grid as it is
	$effect(() => {
		const h = header;
		if (hw.editing && can && h && !hw.layout) untrack(() => hw.save(fromGrid(h)));
	});

	$effect(() => {
		const h = header;
		void tick;
		const on = free;
		const layout = hw.layout;
		if (layout) JSON.stringify(layout); // follow every change inside it
		if (!h) return;
		untrack(() => (on && layout ? place(h, layout) : unplace(h)));
	});
	$effect(() => () => {
		if (header) unplace(header);
	});

	// ---- arranging ----
	const posOf = (id: WidgetId): WidgetPos => {
		const p = hw.layout?.items[id];
		if (p) return p;
		const b = boxes[id];
		const m = header ? metrics(header) : { padL: 0, padT: 0, room: 1 };
		return b ? fromRect(b.left - m.padL, b.top - m.padT, b.w, m.room, id) : { x: 0, y: 0, s: 1 };
	};
	const setPos = (id: WidgetId, pos: WidgetPos) => {
		hw.layout = { v: 1, items: { ...(hw.layout?.items ?? {}), [id]: pos } };
	};
	const commit = () => hw.save(hw.layout);
	const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

	function startMove(e: PointerEvent, id: WidgetId) {
		if (e.button !== 0 || !header) return;
		e.preventDefault();
		const f = e.currentTarget as HTMLElement;
		f.focus({ preventScroll: true });
		f.setPointerCapture(e.pointerId);
		const b = boxes[id];
		if (!b) return;
		const m = metrics(header);
		const pos0 = posOf(id);
		const x0 = e.clientX;
		const y0 = e.clientY;
		const left0 = b.left - m.padL;
		const move = (ev: PointerEvent) => {
			const left = left0 + ev.clientX - x0;
			const y = clamp(Math.round(pos0.y + ev.clientY - y0), Y_MIN, Y_MAX);
			setPos(id, { ...pos0, x: shareOf(left, b.w, m.room), y });
		};
		const up = () => {
			f.removeEventListener('pointermove', move);
			f.removeEventListener('pointerup', up);
			f.removeEventListener('pointercancel', up);
			commit();
		};
		f.addEventListener('pointermove', move);
		f.addEventListener('pointerup', up);
		f.addEventListener('pointercancel', up);
	}

	/** Resize to size s, the corner opposite the grabbed one staying put. */
	function resizeTo(id: WidgetId, s: number, corner: Corner = 'se') {
		if (!header) return;
		const b = boxes[id];
		if (!b) return;
		const m = metrics(header);
		const pos = posOf(id);
		const ns = clamp(Math.round(s * 100) / 100, S_MIN, Math.min(S_MAX, m.room / b.natW));
		const w = b.natW * ns;
		const h = b.natH * ns;
		const left = corner.includes('w') ? b.left + b.w - w : b.left;
		const top = corner.includes('n') ? b.top + b.h - h : b.top;
		setPos(id, { ...pos, s: ns, x: shareOf(left - m.padL, w, m.room), y: clamp(Math.round(top - m.padT), Y_MIN, Y_MAX) });
	}

	function drag(e: PointerEvent, onMove: (dx: number, dy: number) => void) {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		const handle = e.currentTarget as HTMLElement;
		handle.setPointerCapture(e.pointerId);
		const x0 = e.clientX;
		const y0 = e.clientY;
		const move = (ev: PointerEvent) => onMove(ev.clientX - x0, ev.clientY - y0);
		const up = () => {
			handle.removeEventListener('pointermove', move);
			handle.removeEventListener('pointerup', up);
			handle.removeEventListener('pointercancel', up);
			commit();
		};
		handle.addEventListener('pointermove', move);
		handle.addEventListener('pointerup', up);
		handle.addEventListener('pointercancel', up);
	}

	/** A corner: bigger / smaller, keeping the shape. */
	function startSize(e: PointerEvent, id: WidgetId, corner: Corner) {
		const b = boxes[id];
		if (!b) return;
		drag(e, (dx, dy) => {
			const gx = corner.includes('e') ? dx : -dx;
			const gy = (corner.includes('s') ? dy : -dy) * (b.w / Math.max(1, b.h));
			resizeTo(id, (b.eff * (b.w + (Math.abs(gx) > Math.abs(gy) ? gx : gy))) / b.w, corner);
		});
	}

	/** A side (squad + What's new): wider / narrower, the squad re-flowing its operators. */
	function startWidth(e: PointerEvent, id: WidgetId, side: 'e' | 'w') {
		if (!header) return;
		const b = boxes[id];
		if (!b) return;
		const m = metrics(header);
		const pos0 = posOf(id);
		const w0 = pos0.w ?? DEFAULT_WIDTH[id as 'squad' | 'board'];
		drag(e, (dx) => {
			const grow = side === 'e' ? dx : -dx;
			const w = Math.round(clamp(w0 + grow / b.eff, W_MIN, Math.min(W_MAX, m.room / b.eff)));
			const vis = Math.max(1, b.w + (w - w0) * b.eff);
			const left = side === 'w' ? b.left + b.w - vis : b.left;
			setPos(id, { ...pos0, w, x: shareOf(left - m.padL, vis, m.room) });
		});
	}

	function onKey(e: KeyboardEvent, id: WidgetId) {
		if (!header) return;
		const b = boxes[id];
		if (!b) return;
		const step = e.shiftKey ? 40 : 8;
		const m = metrics(header);
		const pos = posOf(id);
		let done = true;
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			const left = b.left - m.padL + (e.key === 'ArrowLeft' ? -step : step);
			setPos(id, { ...pos, x: shareOf(left, b.w, m.room) });
		} else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			setPos(id, { ...pos, y: clamp(pos.y + (e.key === 'ArrowUp' ? -step : step), Y_MIN, Y_MAX) });
		} else if (e.key === '+' || e.key === '=') resizeTo(id, b.eff + 0.05);
		else if (e.key === '-' || e.key === '_') resizeTo(id, b.eff - 0.05);
		else done = false;
		if (done) {
			e.preventDefault();
			commit();
		}
	}

	function toBody(node: HTMLElement) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}

	/** Add an extra widget in the middle of what you're looking at; drag it from there. */
	function addExtra(id: WidgetId) {
		if (!header) return;
		const m = metrics(header);
		const hr = header.getBoundingClientRect();
		const y = clamp(Math.round(innerHeight / 2 - hr.top - m.padT - 120), Y_MIN, Y_MAX);
		setPos(id, { x: 0.5, y, s: 1 });
		commit();
	}
	function removeExtra(id: WidgetId) {
		if (!hw.layout) return;
		const items = { ...hw.layout.items };
		delete items[id];
		hw.save({ v: 1, items });
	}

	function finish() {
		drawer = false;
		hw.editing = false;
		toast.show(t.widgets.saved);
	}
	function backToNormal() {
		drawer = false;
		hw.reset();
		toast.show(t.widgets.resetDone);
	}

	$effect(() => {
		if (!hw.editing) return;
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape') finish();
		};
		addEventListener('keydown', esc);
		return () => removeEventListener('keydown', esc);
	});
</script>

{#if free}
	{#each added as id (id)}
		{@const X = EXTRA_COMPONENTS[id as keyof typeof EXTRA_COMPONENTS]}
		<div class="hdr-x" data-wg={id}><div class="wg-in"><X /></div></div>
	{/each}
{/if}

{#if hw.editing && free}
	<div class="wg-layer" role="group" aria-label={t.widgets.layer}>
		{#each WIDGETS as id (id)}
			{@const b = boxes[id]}
			{#if b}
				<div
					class="wg-frame"
					data-frame={id}
					role="button"
					aria-roledescription="draggable box"
					tabindex="0"
					aria-label={t.widgets.frame(nameOf(id))}
					style:left="{b.left}px"
					style:top="{b.top}px"
					style:width="{b.w}px"
					style:height="{b.h}px"
					onpointerdown={(e) => startMove(e, id)}
					onkeydown={(e) => onKey(e, id)}
				>
					<span class="wg-label">{nameOf(id)} · {Math.round(b.eff * 100)}%</span>
						{#if isExtra(id)}
							<button
								type="button"
								class="wg-del"
								data-del={id}
								aria-label={W.drawer.removeFrame(nameOf(id))}
								title={W.drawer.remove}
								onpointerdown={(e) => e.stopPropagation()}
								onclick={() => removeExtra(id)}>✕</button
							>
						{/if}
					{#each CORNERS as c (c)}
						<span class="wg-handle" data-corner={c} data-handle={c === 'se' ? id : undefined} aria-hidden="true" onpointerdown={(e) => startSize(e, id, c)}></span>
					{/each}
					{#if FIXED_WIDTH.includes(id)}
						<span class="wg-side" data-side="w" aria-hidden="true" onpointerdown={(e) => startWidth(e, id, 'w')}></span>
						<span class="wg-side" data-side="e" aria-hidden="true" onpointerdown={(e) => startWidth(e, id, 'e')}></span>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
	<!-- a Done button you can't miss at the top as well (the user didn't find the bottom one, 2026-11-29) -->
	<div class="wg-top" use:toBody>
		<span class="wg-top-txt">{t.widgets.arranging}</span>
		<button type="button" class="wg-btn wg-done" data-done="top" onclick={finish}>✔ {t.widgets.done}</button>
	</div>
	<div class="wg-bar" role="toolbar" aria-label={t.widgets.layer} use:toBody>
		<p class="wg-hint">{t.widgets.hint}</p>
		<button type="button" class="wg-btn wg-add" aria-expanded={drawer} onclick={() => (drawer = !drawer)}>{W.drawer.open}</button>
		<button type="button" class="wg-btn" onclick={backToNormal}>{t.widgets.reset}</button>
		<button type="button" class="wg-btn wg-done" onclick={finish}>✔ {t.widgets.done}</button>
	</div>
	{#if drawer}
		<div class="wg-drawer" role="dialog" aria-label={W.drawer.title} use:toBody>
			<div class="wg-dr-head">
				<div>
					<h2>{W.drawer.title}</h2>
					<p>{W.drawer.sub}</p>
				</div>
				<button type="button" class="wg-btn" onclick={() => (drawer = false)}>{W.drawer.close}</button>
			</div>
			<ul class="wg-dr-list">
				{#each EXTRA_WIDGETS as id (id)}
					{@const on = added.includes(id)}
					<li class:on>
						<div class="min-w-0">
							<b>{W.names[id]}</b>
							<span>{W.blurbs[id]}</span>
						</div>
						<button type="button" class="wg-btn {on ? '' : 'wg-done'}" data-add={id} aria-pressed={on} onclick={() => (on ? removeExtra(id) : addExtra(id))}
							>{on ? W.drawer.remove : W.drawer.add}</button
						>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
{/if}

<style>
	/* free placement: the header becomes a box the parts sit in where they were dragged */
	:global(html[data-theme='blackout'] .abscar-header.wfree) {
		display: block;
		height: var(--wh, auto);
		max-width: none;
		padding-left: 0;
		padding-right: 0;
		overflow-x: clip;
	}
	:global(html[data-theme='blackout'] .abscar-header.wfree .hdr-buddy:not([hidden])) {
		display: contents;
	}
	:global(html[data-theme='blackout'] .abscar-header.wfree [data-wg]) {
		position: absolute;
		left: var(--wl, 0);
		top: var(--wt, 0);
		width: max-content;
		max-width: none;
		margin: 0;
	}

	.hdr-x {
		z-index: 2;
	}
	.wg-del {
		position: absolute;
		top: 4px;
		right: 4px;
		z-index: 3;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: 2px solid #1a0f08;
		background: #ff4418;
		color: #fff;
		font: 800 14px/1 sans-serif;
		cursor: pointer;
		box-shadow: 0 0 10px rgb(255 68 24 / 0.7);
	}
	.wg-del::after {
		content: '';
		position: absolute;
		inset: -6px;
	}
	.wg-drawer {
		position: fixed;
		top: 76px;
		right: 16px;
		bottom: 104px;
		z-index: 1002;
		width: min(380px, calc(100vw - 32px));
		display: flex;
		flex-direction: column;
		border-radius: 14px;
		background: #1a0f08;
		color: #f4e6d0;
		border: 2px solid #ffcc33;
		box-shadow:
			0 14px 40px rgb(0 0 0 / 0.7),
			0 0 24px rgb(255 140 30 / 0.4);
	}
	.wg-dr-head {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 14px 14px 10px 16px;
		border-bottom: 1px solid rgb(255 204 51 / 0.3);
	}
	.wg-dr-head h2 {
		margin: 0;
		font: 800 16px var(--font-head, sans-serif);
		color: #ffd772;
	}
	.wg-dr-head p {
		margin: 2px 0 0;
		font-size: 12.5px;
		color: #c9b49a;
	}
	.wg-dr-list {
		margin: 0;
		padding: 8px;
		list-style: none;
		overflow-y: auto;
		display: grid;
		gap: 6px;
	}
	.wg-dr-list li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 8px 8px 12px;
		border-radius: 10px;
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 204 51 / 0.15);
	}
	.wg-dr-list li.on {
		border-color: rgb(125 255 154 / 0.5);
		background: rgb(125 255 154 / 0.06);
	}
	.wg-dr-list b {
		display: block;
		font-size: 13.5px;
		color: #fff;
	}
	.wg-dr-list span {
		display: block;
		font-size: 12px;
		color: #c9b49a;
	}
	.wg-dr-list .wg-btn {
		margin-left: auto;
	}
	.wg-layer {
		position: absolute;
		inset: 0;
		z-index: 60;
		pointer-events: none;
	}
	.wg-frame {
		position: absolute;
		pointer-events: auto;
		cursor: grab;
		touch-action: none;
		border: 2px dashed #ffcc33;
		border-radius: 10px;
		background: rgb(255 204 51 / 0.08);
		box-shadow:
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 0 18px rgb(255 140 30 / 0.35);
		transition: background-color 0.15s;
	}
	.wg-frame:hover,
	.wg-frame:focus-visible {
		background: rgb(255 204 51 / 0.16);
		outline: none;
		border-style: solid;
	}
	.wg-frame:active {
		cursor: grabbing;
	}
	.wg-label {
		position: absolute;
		top: 6px;
		left: 6px;
		padding: 3px 9px;
		border-radius: 999px;
		background: #1a0f08;
		color: #ffd772;
		border: 1px solid #ffcc33;
		font: 700 12px/1.2 var(--font-head, sans-serif);
		letter-spacing: 0.04em;
		white-space: nowrap;
		pointer-events: none;
	}
	/* handles sit above every frame (frames make no stacking context), so a corner under another box still works */
	.wg-handle {
		position: absolute;
		z-index: 3;
		width: 30px;
		height: 30px;
		border-radius: 8px;
		background: #ffcc33;
		border: 2px solid #1a0f08;
		cursor: nwse-resize;
		box-shadow: 0 0 10px rgb(255 160 40 / 0.7);
	}
	.wg-handle::before {
		content: '';
		position: absolute;
		inset: 7px;
		background:
			linear-gradient(135deg, transparent 45%, #1a0f08 45% 55%, transparent 55%),
			linear-gradient(135deg, transparent 72%, #1a0f08 72% 82%, transparent 82%);
	}
	.wg-handle[data-corner='se'] {
		right: -10px;
		bottom: -10px;
	}
	.wg-handle[data-corner='sw'] {
		left: -10px;
		bottom: -10px;
		cursor: nesw-resize;
		transform: scaleX(-1);
	}
	.wg-handle[data-corner='ne'] {
		right: -10px;
		top: -10px;
		cursor: nesw-resize;
		transform: scaleY(-1);
	}
	.wg-handle[data-corner='nw'] {
		left: -10px;
		top: -10px;
		transform: scale(-1);
	}
	/* sides: make the squad / What's new wider or narrower */
	.wg-side {
		position: absolute;
		z-index: 3;
		top: 50%;
		width: 14px;
		height: 56px;
		margin-top: -28px;
		border-radius: 7px;
		background: #ffcc33;
		border: 2px solid #1a0f08;
		cursor: ew-resize;
		box-shadow: 0 0 10px rgb(255 160 40 / 0.7);
	}
	.wg-side[data-side='w'] {
		left: -8px;
	}
	.wg-side[data-side='e'] {
		right: -8px;
	}
	.wg-side::after {
		content: '';
		position: absolute;
		inset: -10px -14px;
	}
	/* a wider hit area than the visible square */
	.wg-handle::after {
		content: '';
		position: absolute;
		inset: -8px;
	}
	.wg-bar {
		position: fixed;
		left: 50%;
		bottom: 18px;
		transform: translateX(-50%);
		z-index: 1001;
		display: flex;
		align-items: center;
		gap: 10px;
		max-width: calc(100vw - 32px);
		padding: 8px 10px 8px 16px;
		border-radius: 14px;
		background: #1a0f08;
		color: #f4e6d0;
		border: 2px solid #ffcc33;
		box-shadow:
			0 10px 30px rgb(0 0 0 / 0.6),
			0 0 22px rgb(255 140 30 / 0.4);
	}
	.wg-top {
		position: fixed;
		top: 12px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 1001;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 6px 6px 16px;
		border-radius: 999px;
		background: #1a0f08;
		color: #ffd772;
		border: 2px solid #ffcc33;
		font: 700 13px var(--font-head, sans-serif);
		box-shadow:
			0 8px 24px rgb(0 0 0 / 0.6),
			0 0 22px rgb(255 140 30 / 0.45);
		animation: wg-pulse 1.6s ease-in-out infinite;
	}
	.wg-top .wg-btn {
		border-radius: 999px;
	}
	@keyframes wg-pulse {
		50% {
			box-shadow:
				0 8px 24px rgb(0 0 0 / 0.6),
				0 0 34px rgb(255 190 40 / 0.85);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wg-top {
			animation: none;
		}
	}
	.wg-hint {
		margin: 0;
		font-size: 13px;
		line-height: 1.3;
	}
	.wg-btn {
		flex: none;
		min-height: 44px;
		padding: 0 16px;
		border-radius: 10px;
		font: 700 13px var(--font-head, sans-serif);
		color: #ffd772;
		border: 1px solid #ffcc33;
		background: transparent;
		cursor: pointer;
	}
	.wg-btn:hover {
		background: rgb(255 204 51 / 0.12);
	}
	.wg-done {
		background: #ffcc33;
		color: #1a0f08;
	}
	.wg-done:hover {
		background: #ffd85c;
	}
</style>

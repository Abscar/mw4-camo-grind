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
	import {
		WIDGETS,
		FIXED_WIDTH,
		DEFAULT_WIDTH,
		S_MIN,
		S_MAX,
		Y_MAX,
		Y_MIN,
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
		const items: WidgetLayout['items'] = {};
		for (const { id, el } of parts(h)) {
			if (!shown(el)) continue;
			const r = el.getBoundingClientRect();
			items[id] = fromRect(r.left - hr.left - m.padL, r.top - hr.top - m.padT, r.width, m.room, id);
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
			const cur = applied[id] ?? 1;
			const natW = r.width / cur;
			const natH = r.height / cur;
			const eff = fitScale(pos.s, natW, m.room);
			const w = natW * eff;
			const left = m.padL + leftOf(pos.x, w, m.room);
			const top = m.padT + pos.y;
			el.style.setProperty('--wl', `${left}px`);
			el.style.setProperty('--wt', `${top}px`);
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

	function resizeTo(id: WidgetId, s: number) {
		if (!header) return;
		const b = boxes[id];
		if (!b) return;
		const m = metrics(header);
		const pos = posOf(id);
		const ns = clamp(Math.round(s * 100) / 100, S_MIN, Math.min(S_MAX, m.room / b.natW));
		// keep the left edge where it is
		setPos(id, { ...pos, s: ns, x: shareOf(b.left - m.padL, b.natW * ns, m.room) });
	}

	function startSize(e: PointerEvent, id: WidgetId) {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		const handle = e.currentTarget as HTMLElement;
		handle.setPointerCapture(e.pointerId);
		const b = boxes[id];
		if (!b) return;
		const x0 = e.clientX;
		const y0 = e.clientY;
		const move = (ev: PointerEvent) => {
			const dx = ev.clientX - x0;
			const dy = (ev.clientY - y0) * (b.w / Math.max(1, b.h));
			resizeTo(id, (b.eff * (b.w + Math.max(dx, dy))) / b.w);
		};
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

	function finish() {
		hw.editing = false;
		toast.show(t.widgets.saved);
	}
	function backToNormal() {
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
					aria-label={t.widgets.frame(t.widgets.names[id])}
					style:left="{b.left}px"
					style:top="{b.top}px"
					style:width="{b.w}px"
					style:height="{b.h}px"
					onpointerdown={(e) => startMove(e, id)}
					onkeydown={(e) => onKey(e, id)}
				>
					<span class="wg-label">{t.widgets.names[id]} · {Math.round(b.eff * 100)}%</span>
					<span class="wg-handle" data-handle={id} aria-hidden="true" onpointerdown={(e) => startSize(e, id)}></span>
				</div>
			{/if}
		{/each}
	</div>
	<div class="wg-bar" role="toolbar" aria-label={t.widgets.layer}>
		<p class="wg-hint">{t.widgets.hint}</p>
		<button type="button" class="wg-btn" onclick={backToNormal}>{t.widgets.reset}</button>
		<button type="button" class="wg-btn wg-done" onclick={finish}>{t.widgets.done}</button>
	</div>
{/if}

<style>
	/* free placement: the header becomes a box the parts sit in where they were dragged */
	:global(html[data-theme='blackout'] .abscar-header.wfree) {
		display: block;
		height: var(--wh, auto);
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
	.wg-handle {
		position: absolute;
		right: -10px;
		bottom: -10px;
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
		z-index: 1000;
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

<!--
	The DMZ helper (2026-12-04, the user: "our own AI in the app that has read up on everything, tucked in on the
	right, it only knows DMZ"). A button in the bottom right opens a chat that slides in from the right (full width
	on a phone). Questions go to the sync Worker's Workers AI route with the matching pieces of our own DMZ data
	(dmzBrain.ts, loaded only when the chat first opens). Squad codes only: the code comes from the squad this
	device joined, or is asked for once. Chat saved on this device (dmzAi.ts).
-->
<script lang="ts">
	import { tick } from 'svelte';
	import { SYNC_URL } from '#lib/site.ts';
	import { DMZ_AI_KEY, SQUAD_KEY, addMsg, cleanAnswer, codeFromText, errorText, parseAi, serializeAi, squadCodeOf, type AiState } from '#lib/dmzAi.ts';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const ENDPOINT = (((import.meta.env.VITE_SYNC_URL as string | undefined) || SYNC_URL) ?? '').replace(/\/+$/, '');
	const EXAMPLES = ['What do I need for Bank Upgrade III?', 'Where is the Counting Room Vault door?', 'Best budget gun right now?'];

	let chat: AiState = $state(load());
	let squadCode: string | null = $state(readSquad());
	const code = $derived(squadCode ?? chat.code ?? null);
	let draft = $state('');
	let codeDraft = $state('');
	let codeError = $state('');
	let busy = $state(false);
	let error = $state('');
	let left: number | null = $state(null);
	let askInput: HTMLInputElement | undefined = $state();
	let codeInput: HTMLInputElement | undefined = $state();
	let list: HTMLElement | undefined = $state();
	let opener: HTMLButtonElement | undefined = $state();
	let brain: Promise<typeof import('#lib/dmzBrain.ts')> | null = null;

	function load(): AiState {
		try {
			return parseAi(localStorage.getItem(DMZ_AI_KEY));
		} catch {
			return parseAi(null);
		}
	}
	function readSquad(): string | null {
		try {
			return squadCodeOf(localStorage.getItem(SQUAD_KEY));
		} catch {
			return null;
		}
	}
	function save() {
		try {
			localStorage.setItem(DMZ_AI_KEY, serializeAi(chat));
		} catch {
			// storage full or blocked: the chat still works for this visit
		}
	}

	async function show() {
		open = true;
		squadCode = readSquad();
		brain ??= import('#lib/dmzBrain.ts');
		await tick();
		(code ? askInput : codeInput)?.focus();
		scrollDown();
	}
	async function hide() {
		open = false;
		await tick();
		opener?.focus();
	}
	async function scrollDown() {
		await tick();
		list?.scrollTo({ top: list.scrollHeight });
	}

	function saveCode(e: SubmitEvent) {
		e.preventDefault();
		const c = codeFromText(codeDraft);
		if (!c) {
			codeError = 'That is not a squad link or code. Copy it from the tracker’s Squad tab.';
			return;
		}
		chat = { ...chat, code: c };
		save();
		codeDraft = '';
		codeError = '';
		error = '';
		tick().then(() => askInput?.focus());
	}
	function forgetCode() {
		const { code: _c, ...rest } = chat;
		chat = rest;
		save();
		error = '';
		tick().then(() => codeInput?.focus());
	}

	async function ask(question: string) {
		const q = question.trim().slice(0, 600);
		if (!q || busy || !code) return;
		const before = [...chat.msgs].reverse().find((m) => m.role === 'user')?.content ?? '';
		const history = chat.msgs.slice(-4);
		chat = addMsg(chat, 'user', q);
		save();
		draft = '';
		error = '';
		busy = true;
		scrollDown();
		try {
			const { contextFor } = await (brain ??= import('#lib/dmzBrain.ts'));
			let res: Response;
			try {
				res = await fetch(`${ENDPOINT}/v1/${code}/ask`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ question: q, context: contextFor(q, before), history }),
					cache: 'no-store'
				});
			} catch {
				error = errorText('offline');
				return;
			}
			const body = (await res.json().catch(() => ({}))) as { answer?: string; left?: number; error?: string };
			if (typeof body.left === 'number') left = body.left;
			if (res.ok && body.answer) {
				chat = addMsg(chat, 'assistant', cleanAnswer(body.answer));
				save();
			} else {
				error = errorText(body.error ?? 'failed');
				if (body.error === 'quota') left = 0;
			}
		} finally {
			busy = false;
			scrollDown();
			tick().then(() => askInput?.focus());
		}
	}

	function clearChat() {
		chat = { ...chat, msgs: [] };
		save();
		error = '';
		askInput?.focus();
	}

	function onPanelKey(e: KeyboardEvent) {
		// the page's own keys (type-to-search, Esc clears) stay out of the chat
		e.stopPropagation();
		if (e.key === 'Escape') hide();
	}
</script>

{#if !open}
	<button bind:this={opener} type="button" class="dmzh-open" onclick={show} aria-haspopup="dialog">
		<svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
			<path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-4 3.5V13h.5A2.5 2.5 0 0 1 3 10.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
			<path d="M7 7.5h6M7 10h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
		</svg>
		Ask DMZ
	</button>
{:else}
	<div class="dmzh" role="dialog" aria-label="DMZ helper" tabindex="-1" onkeydown={onPanelKey}>
		<header class="dmzh-head">
			<div class="min-w-0 flex-1">
				<h2 class="dmzh-title">DMZ helper</h2>
				<p class="dmzh-sub">Knows DMZ only, from this page’s data. Free, but it can be wrong: check before big buys.</p>
			</div>
			<button type="button" class="dmzh-x" aria-label="Close the DMZ helper" onclick={hide}>
				<svg viewBox="0 0 16 16" class="size-4" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
			</button>
		</header>

		{#if !code}
			<form class="dmzh-code" onsubmit={saveCode}>
				<p class="text-sm text-fg">The helper is for the squad only. Paste your <b>squad link</b> (Squad tab on the tracker) or its code once.</p>
				<label for="dmzh-code" class="sr-only">Squad link or code</label>
				<div class="flex gap-2">
					<input
						bind:this={codeInput}
						bind:value={codeDraft}
						id="dmzh-code"
						class="dmzh-input min-w-0 flex-1"
						autocomplete="off"
						spellcheck="false"
						placeholder="Squad link or code"
					/>
					<button type="submit" class="dmzh-send">Save</button>
				</div>
				{#if codeError}<p class="dmzh-err" role="alert">{codeError}</p>{/if}
			</form>
		{:else}
			<div class="dmzh-list" bind:this={list} aria-live="polite">
				{#if !chat.msgs.length}
					<div class="dmzh-hello">
						<p>Ask me anything about DMZ: what to keep, what an upgrade needs, where a key’s door is, which gun to run. I’ll walk you through it.</p>
						<div class="mt-3 grid gap-2">
							{#each EXAMPLES as ex (ex)}
								<button type="button" class="dmzh-ex" onclick={() => ask(ex)}>{ex}</button>
							{/each}
						</div>
					</div>
				{/if}
				{#each chat.msgs as m, i (i)}
					<p class="dmzh-msg" data-role={m.role}>{m.content}</p>
				{/each}
				{#if busy}
					<p class="dmzh-msg dmzh-typing" data-role="assistant" aria-label="The helper is typing"><span></span><span></span><span></span></p>
				{/if}
				{#if error}
					<p class="dmzh-err" role="alert">
						{error}
						{#if error === errorText('no-squad') && !squadCode}<button type="button" class="dmzh-link" onclick={forgetCode}>Change code</button>{/if}
					</p>
				{/if}
			</div>

			<form class="dmzh-foot" onsubmit={(e) => { e.preventDefault(); ask(draft); }}>
				<div class="flex gap-2">
					<label for="dmzh-q" class="sr-only">Ask about DMZ</label>
					<input
						bind:this={askInput}
						bind:value={draft}
						id="dmzh-q"
						class="dmzh-input min-w-0 flex-1"
						autocomplete="off"
						enterkeyhint="send"
						maxlength="600"
						placeholder="Ask about DMZ…"
					/>
					<button type="submit" class="dmzh-send" disabled={busy || !draft.trim()} aria-label="Send">
						<svg viewBox="0 0 16 16" class="size-4" aria-hidden="true"><path d="M2 8h10M8 3.5 12.5 8 8 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
					</button>
				</div>
				<p class="dmzh-meta">
					<span class="min-w-0 flex-1">{left === null ? 'Squad only · a few questions a day' : `${left} question${left === 1 ? '' : 's'} left today`}</span>
					{#if chat.msgs.length}<button type="button" class="dmzh-link" onclick={clearChat}>Clear chat</button>{/if}
					{#if !squadCode}<button type="button" class="dmzh-link" onclick={forgetCode}>Code</button>{/if}
				</p>
			</form>
		{/if}
	</div>
{/if}

<style>
	.dmzh-open {
		position: fixed;
		right: max(1rem, env(safe-area-inset-right));
		bottom: max(1rem, env(safe-area-inset-bottom));
		z-index: 40;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 48px;
		padding: 0 1.1rem 0 0.95rem;
		border: 1px solid #8a9091;
		border-radius: 2px;
		background: linear-gradient(180deg, #5d6463, #454b4a);
		color: #fff;
		font-family: var(--t-font-head);
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		box-shadow:
			0 8px 24px rgb(0 0 0 / 0.45),
			inset 0 1px 0 rgb(255 255 255 / 0.18);
		cursor: pointer;
	}
	.dmzh-open:hover {
		background: linear-gradient(180deg, #6a7271, #4f5655);
	}
	.dmzh-open:active {
		transform: translateY(1px);
	}
	.dmzh {
		position: fixed;
		inset: 0 0 0 auto;
		z-index: 50;
		display: flex;
		flex-direction: column;
		width: min(26rem, 100vw);
		border-left: 1px solid #4a5051;
		background: linear-gradient(180deg, #222626, #1a1d1d);
		box-shadow: -18px 0 40px rgb(0 0 0 / 0.5);
	}
	.dmzh-head {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.9rem 0.75rem 0.75rem 1rem;
		border-bottom: 1px solid #3c4243;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.04), transparent);
	}
	.dmzh-title {
		font-family: var(--t-font-head);
		font-size: 17px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--t-fg);
	}
	.dmzh-sub {
		margin-top: 0.15rem;
		font-size: 12px;
		line-height: 1.35;
		color: var(--t-muted);
	}
	.dmzh-x {
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		border: 1px solid #4a5051;
		border-radius: 2px;
		background: rgb(255 255 255 / 0.03);
		color: var(--t-fg);
		cursor: pointer;
	}
	.dmzh-x:hover {
		background: rgb(255 255 255 / 0.08);
	}
	.dmzh-code {
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
	}
	.dmzh-list {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		padding: 1rem;
		overscroll-behavior: contain;
	}
	.dmzh-hello {
		padding: 0.85rem 0.9rem;
		border: 1px solid #3c4243;
		border-left: 3px solid var(--dmz-use, #6aa6e6);
		background: rgb(255 255 255 / 0.03);
		font-size: 14px;
		line-height: 1.45;
		color: var(--t-fg);
	}
	.dmzh-ex {
		min-height: 44px;
		padding: 0.5rem 0.75rem;
		border: 1px solid #4a5051;
		border-radius: 2px;
		background: rgb(255 255 255 / 0.03);
		color: var(--t-fg);
		font-size: 13.5px;
		text-align: left;
		cursor: pointer;
	}
	.dmzh-ex:hover {
		background: rgb(255 255 255 / 0.08);
		border-color: #8a9091;
	}
	.dmzh-msg {
		max-width: 88%;
		padding: 0.6rem 0.8rem;
		border-radius: 2px;
		font-size: 14px;
		line-height: 1.45;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.dmzh-msg[data-role='user'] {
		align-self: flex-end;
		border: 1px solid #6b7173;
		background: linear-gradient(180deg, #4f5655, #434948);
		color: #fff;
	}
	.dmzh-msg[data-role='assistant'] {
		align-self: flex-start;
		border: 1px solid #3c4243;
		border-left: 3px solid var(--dmz-keep, #8fcf6a);
		background: rgb(255 255 255 / 0.035);
		color: var(--t-fg);
	}
	.dmzh-typing {
		display: inline-flex;
		gap: 0.3rem;
		padding: 0.85rem 0.9rem;
	}
	.dmzh-typing span {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--t-muted);
		animation: dmzh-dot 1s infinite ease-in-out;
	}
	.dmzh-typing span:nth-child(2) {
		animation-delay: 0.15s;
	}
	.dmzh-typing span:nth-child(3) {
		animation-delay: 0.3s;
	}
	@keyframes dmzh-dot {
		50% {
			opacity: 0.25;
			transform: translateY(-2px);
		}
	}
	.dmzh-err {
		padding: 0.55rem 0.75rem;
		border: 1px solid color-mix(in srgb, var(--dmz-sell, #e3a94b) 60%, transparent);
		background: color-mix(in srgb, var(--dmz-sell, #e3a94b) 10%, transparent);
		color: var(--t-fg);
		font-size: 13px;
	}
	.dmzh-foot {
		display: grid;
		gap: 0.4rem;
		padding: 0.75rem 1rem max(0.75rem, env(safe-area-inset-bottom));
		border-top: 1px solid #3c4243;
		background: rgb(0 0 0 / 0.15);
	}
	.dmzh-input {
		height: 44px;
		padding: 0 0.85rem;
		border: 1px solid #6b7173;
		border-radius: 2px;
		background: rgb(20 23 23 / 0.85);
		color: var(--t-fg);
		font-size: 16px;
		outline: none;
	}
	.dmzh-input:focus {
		border-color: #c9cfd0;
		box-shadow: 0 0 0 1px rgb(201 207 208 / 0.35);
	}
	.dmzh-input::placeholder {
		color: var(--t-dim, #7c8283);
	}
	.dmzh-send {
		display: inline-grid;
		place-items: center;
		flex: none;
		min-width: 48px;
		height: 44px;
		padding: 0 0.9rem;
		border: 1px solid #8a9091;
		border-radius: 2px;
		background: linear-gradient(180deg, #5d6463, #454b4a);
		color: #fff;
		font-family: var(--t-font-head);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.dmzh-send:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.dmzh-meta {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 12px;
		color: var(--t-muted);
	}
	.dmzh-link {
		min-height: 44px;
		margin: -0.6rem 0;
		padding: 0 0.25rem;
		background: none;
		border: 0;
		color: var(--t-fg);
		font-size: 12px;
		text-decoration: underline;
		cursor: pointer;
	}
</style>

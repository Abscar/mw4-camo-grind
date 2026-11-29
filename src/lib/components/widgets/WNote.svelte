<script lang="ts">
	/** A sticky note on the header: your own words, per device under `mw4-camo-grind:widget-note`. */
	import { W } from '#lib/i18n/widgets.ts';

	const KEY = 'mw4-camo-grind:widget-note';
	let text = $state('');
	$effect(() => {
		try {
			text = localStorage.getItem(KEY) ?? '';
		} catch {
			/* private mode */
		}
	});
	function save() {
		try {
			if (text.trim()) localStorage.setItem(KEY, text.slice(0, 400));
			else localStorage.removeItem(KEY);
		} catch {
			/* full / private */
		}
	}
</script>

<div class="pn">
	<span class="pn-tape" aria-hidden="true"></span>
	<textarea bind:value={text} oninput={save} maxlength="400" placeholder={W.note.placeholder} aria-label={W.note.label}></textarea>
</div>

<style>
	.pn {
		position: relative;
		width: 210px;
		height: 190px;
		padding: 22px 14px 12px;
		box-sizing: border-box;
		background: linear-gradient(170deg, #fff59a, #ffe35c 70%, #f5cf3a);
		box-shadow:
			0 10px 18px rgb(0 0 0 / 0.5),
			inset 0 -18px 24px rgb(160 110 0 / 0.18);
		transform: rotate(-2.5deg);
		border-radius: 2px 2px 14px 2px;
	}
	.pn-tape {
		position: absolute;
		top: -10px;
		left: 50%;
		width: 74px;
		height: 22px;
		margin-left: -37px;
		background: rgb(255 255 255 / 0.55);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
		transform: rotate(3deg);
	}
	textarea {
		width: 100%;
		height: 100%;
		resize: none;
		border: 0;
		outline: none;
		background:
			repeating-linear-gradient(transparent 0 21px, rgb(120 90 0 / 0.25) 21px 22px);
		color: #2b2207;
		font:
			600 15px/22px 'Segoe Print',
			'Comic Sans MS',
			cursive;
	}
	textarea::placeholder {
		color: rgb(60 45 0 / 0.5);
	}
</style>

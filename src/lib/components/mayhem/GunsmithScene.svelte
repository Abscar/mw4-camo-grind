<!--
	The banner at the top of Abscars Madness' Armory panel (2026-11-29, the user: "Måla någon jävla gammal gubbe
	som sitter i bakgrunden och slår med en hammare på en AK47 som är glödande het istället för ett svärd"):
	an old bald gunsmith with a big grey beard and a leather apron hammers a glowing-hot AK on an anvil, holding
	it with tongs; sparks + "CLANG!" on every hit, a forge glowing behind him. Our own cartoon, decoration only
	(aria-hidden). Endless CSS animations: app.html's frame cap steps them; reduced motion = a still picture.
-->
<script lang="ts">
	const uid = $props.id();
	const id = (s: string) => `gs-${uid}-${s}`;
	// sparks fly from where the hammer lands
	const SPARKS = [-160, -135, -115, -95, -75, -55, -35, -15, -175, 5].map((deg, i) => {
		const a = (deg * Math.PI) / 180;
		const r = 16 + (i % 3) * 9;
		return { x: Math.cos(a) * r, y: Math.sin(a) * r, d: (i % 4) * 0.012 };
	});
	const EMBERS = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 732 + i * 11, d: -i * 0.55, s: 1.4 + (i % 3) * 0.6 }));
	// the wall's bricks
	const BRICKS: { x: number; y: number }[] = [];
	for (let r = 0; r < 9; r++) for (let c = -1; c < 17; c++) BRICKS.push({ x: c * 52 + (r % 2) * 26, y: r * 24 });
</script>

<svg class="gs" viewBox="0 0 800 230" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
	<defs>
		<linearGradient id={id('hot')} gradientUnits="userSpaceOnUse" x1="425" y1="0" x2="630" y2="0">
			<stop offset="0" stop-color="#5e1307" />
			<stop offset="0.2" stop-color="#d63a0c" />
			<stop offset="0.38" stop-color="#ffb21f" />
			<stop offset="0.46" stop-color="#fff7cf" />
			<stop offset="0.56" stop-color="#ffc83a" />
			<stop offset="0.78" stop-color="#e5470f" />
			<stop offset="1" stop-color="#4f1006" />
		</linearGradient>
		<radialGradient id={id('glow')} cx="520" cy="148" r="150" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#ffb347" stop-opacity="0.75" />
			<stop offset="0.4" stop-color="#ff5a14" stop-opacity="0.28" />
			<stop offset="1" stop-color="#ff3b00" stop-opacity="0" />
		</radialGradient>
		<radialGradient id={id('forge')} cx="770" cy="170" r="120" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#ffcf5a" stop-opacity="0.9" />
			<stop offset="0.35" stop-color="#ff6a14" stop-opacity="0.45" />
			<stop offset="1" stop-color="#ff3b00" stop-opacity="0" />
		</radialGradient>
		<linearGradient id={id('iron')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#5d646c" />
			<stop offset="0.25" stop-color="#3a3f45" />
			<stop offset="1" stop-color="#1b1e22" />
		</linearGradient>
		<linearGradient id={id('apron')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#7a4b2a" />
			<stop offset="1" stop-color="#4a2a16" />
		</linearGradient>
		<filter id={id('blur')} x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5" /></filter>
	</defs>

	<!-- the workshop: dark brick wall, warm light from the forge and the hot gun -->
	<rect width="800" height="230" fill="#170e0a" />
	<g fill="#2a1912" stroke="#120a07" stroke-width="2">
		{#each BRICKS as b, i (i)}<rect x={b.x} y={b.y} width="50" height="22" rx="2" />{/each}
	</g>
	<!-- tools on the wall: tongs, a hammer, a rack with gun shapes -->
	<g fill="none" stroke="#0d0806" stroke-width="5" stroke-linecap="round" opacity="0.85">
		<path d="M430 18 L430 70 M452 18 L452 70" stroke-width="3" />
		<path d="M420 22 H462" />
		<path d="M478 30 L478 88 M468 30 H492" />
		<path d="M330 40 l40 0 l8 6 l30 0 M330 64 l46 0 l6 5 l26 0" stroke-width="6" />
	</g>
	<rect x="420" y="12" width="44" height="4" rx="2" fill="#0d0806" />
	<rect width="800" height="230" fill={`url(#${id('forge')})`} />
	<rect class="gs-glow" width="800" height="230" fill={`url(#${id('glow')})`} />

	<!-- the forge (right edge) with a fire and rising embers -->
	<path d="M712 230 V128 Q712 96 744 92 H800 V230 Z" fill="#2f2420" stroke="#120a07" stroke-width="3" />
	<path d="M726 230 V150 Q726 122 752 120 H800 V230 Z" fill="#0b0605" />
	<g class="gs-fire">
		<path d="M732 206 Q740 170 752 186 Q758 150 772 178 Q782 140 792 176 Q800 160 806 206 Z" fill="#ff6a14" />
		<path d="M742 206 Q750 182 758 192 Q766 168 776 190 Q786 172 794 206 Z" fill="#ffc43a" />
	</g>
	{#each EMBERS as e, i (i)}
		<circle class="gs-ember" cx={e.x} cy="180" r={e.s} fill="#ffcf5a" style:animation-delay="{e.d}s" />
	{/each}

	<!-- floor -->
	<rect y="204" width="800" height="26" fill="#120b08" />
	<path d="M0 204 H800" stroke="#3a2418" stroke-width="2" />

	<!-- the old man's back leg + body (drawn before the anvil and gun) -->
	<g class="gs-body">
		<path d="M640 176 L632 203 L650 203 L656 178 Z" fill="#2f2b27" />
		<path d="M660 176 L664 203 L682 203 L676 176 Z" fill="#37322d" />
		<ellipse cx="639" cy="205" rx="14" ry="5" fill="#1a1411" />
		<ellipse cx="674" cy="205" rx="14" ry="5" fill="#1a1411" />
		<!-- shirt: a little hunched forward -->
		<path d="M618 104 Q640 92 668 100 L672 128 L668 180 L632 180 L626 130 Z" fill="#d8cdb4" stroke="#3a2c20" stroke-width="2" />
		<!-- far (tongs) arm -->
		<path d="M658 110 Q648 130 626 140" fill="none" stroke="#3a2c20" stroke-width="13" stroke-linecap="round" />
		<path d="M658 110 Q648 130 626 140" fill="none" stroke="#e1ac86" stroke-width="10" stroke-linecap="round" />
		<path d="M652 112 l10 6" stroke="#d8cdb4" stroke-width="9" stroke-linecap="round" />
		<!-- leather apron + neck strap -->
		<path d="M624 116 L666 114 L670 196 L626 196 Z" fill={`url(#${id('apron')})`} stroke="#2a170b" stroke-width="2" />
		<path d="M628 118 Q640 96 660 116" fill="none" stroke="#4a2a16" stroke-width="3" />
		<rect x="636" y="150" width="20" height="14" rx="2" fill="none" stroke="#2a170b" stroke-width="1.6" />
		<!-- head: bald, grey fringe at the back, bushy brow, big nose, long grey beard -->
		<circle cx="644" cy="74" r="20" fill="#e3ad87" stroke="#3a2c20" stroke-width="2" />
		<ellipse cx="638" cy="62" rx="7" ry="4" fill="#fff" opacity="0.35" />
		<path d="M656 66 Q666 74 660 90 Q654 84 652 76 Z" fill="#c9c9c4" stroke="#7b7b76" stroke-width="1" />
		<ellipse cx="660" cy="77" rx="4" ry="6" fill="#d89c76" stroke="#3a2c20" stroke-width="1.4" />
		<path d="M626 66 q7 -6 15 -1" fill="none" stroke="#e8e8e2" stroke-width="4" stroke-linecap="round" />
		<circle cx="632" cy="71" r="2" fill="#1b120d" />
		<path d="M626 74 q-8 4 -2 10 q4 1 6 -2" fill="#d4936d" stroke="#3a2c20" stroke-width="1.6" />
		<path d="M626 84 Q620 104 630 124 Q640 112 644 100 Q652 106 656 90 Q648 88 640 88 Q632 86 626 84 Z" fill="#e8e8e2" stroke="#9a9a94" stroke-width="1.4" />
		<path d="M622 85 q8 4 16 0" fill="none" stroke="#d2d2cc" stroke-width="4" stroke-linecap="round" />
		<path d="M630 98 q2 10 0 18 M638 96 q2 8 0 14" fill="none" stroke="#b9b9b3" stroke-width="1" />
	</g>

	<!-- the anvil on its stump -->
	<rect x="490" y="178" width="76" height="27" fill="#4a2e1a" stroke="#1f120a" stroke-width="2" />
	<path d="M410 152 Q440 150 458 148 H600 V162 H576 Q566 166 560 178 H498 Q490 166 480 162 H458 Q438 160 410 152 Z" fill={`url(#${id('iron')})`} stroke="#0e1012" stroke-width="2" />
	<path d="M458 149 H600" stroke="#8a929b" stroke-width="2" />

	<!-- the glowing-hot AK (muzzle left), a blurred copy behind it as the glow -->
	<g class="gs-ak">
		<g class="gs-akglow" filter={`url(#${id('blur')})`} fill="#ff7a1a">
			<rect x="425" y="137" width="205" height="22" rx="6" />
			<path d="M520 153 L541 153 Q541 172 528 188 L509 184 Q521 168 520 153 Z" />
		</g>
		<g fill={`url(#${id('hot')})`} stroke="#3b0c04" stroke-width="1.4" stroke-linejoin="round">
			<rect x="425" y="143" width="84" height="4.5" rx="1" />
			<path d="M430 143 V135 H434 V143 Z" />
			<rect x="448" y="138" width="54" height="4" rx="2" />
			<rect x="468" y="139" width="42" height="12" rx="4" />
			<path d="M505 136 Q542 132 580 137 V153 H505 Z" />
			<rect x="510" y="132" width="6" height="5" rx="1" />
			<path d="M520 153 L541 153 Q541 172 528 188 L509 184 Q521 168 520 153 Z" />
			<path d="M546 153 Q546 162 556 162 Q562 162 562 153" fill="none" stroke-width="2.2" />
			<path d="M562 153 H576 L584 176 L571 177 Z" />
			<path d="M580 139 L626 147 V162 L580 152 Z" />
			<rect x="625" y="146" width="5" height="17" rx="1.5" />
		</g>
		<path d="M508 140 Q540 136 576 140" fill="none" stroke="#fffbe6" stroke-width="1.6" opacity="0.8" />
	</g>

	<!-- tongs from his far hand gripping the stock -->
	<path d="M626 140 L604 150 M626 141 L606 158" stroke="#25282c" stroke-width="3.5" stroke-linecap="round" />
	<circle cx="626" cy="140" r="6" fill="#e1ac86" stroke="#3a2c20" stroke-width="1.6" />

	<!-- the hammer arm: swings round the shoulder -->
	<g class="gs-arm">
		<path d="M628 105 Q604 112 596 118" fill="none" stroke="#3a2c20" stroke-width="19" stroke-linecap="round" />
		<path d="M628 105 Q604 112 596 118" fill="none" stroke="#e3ad87" stroke-width="16" stroke-linecap="round" />
		<path d="M626 104 l-8 5" stroke="#d8cdb4" stroke-width="16" stroke-linecap="round" />
		<path d="M596 118 L562 110" fill="none" stroke="#3a2c20" stroke-width="16" stroke-linecap="round" />
		<path d="M596 118 L562 110" fill="none" stroke="#e3ad87" stroke-width="13" stroke-linecap="round" />
		<line x1="562" y1="110" x2="516" y2="124" stroke="#2b1a0e" stroke-width="5.5" stroke-linecap="round" />
		<line x1="562" y1="110" x2="516" y2="124" stroke="#8a5a32" stroke-width="3.5" stroke-linecap="round" />
		<g transform="rotate(-17 516 124)">
			<rect x="506" y="108" width="20" height="30" rx="2" fill={`url(#${id('iron')})`} stroke="#0e1012" stroke-width="2" />
			<rect x="506" y="134" width="20" height="4" fill="#9aa2ab" />
		</g>
		<circle cx="562" cy="110" r="8.5" fill="#e3ad87" stroke="#3a2c20" stroke-width="1.8" />
	</g>

	<!-- sparks + CLANG! on each hit -->
	<g class="gs-sparks" transform="translate(522 137)">
		{#each SPARKS as s, i (i)}
			<line x1={s.x * 0.35} y1={s.y * 0.35} x2={s.x} y2={s.y} stroke={i % 2 ? '#fff3b0' : '#ffb21f'} stroke-width="2.2" stroke-linecap="round" />
		{/each}
	</g>
	<text class="gs-clang" x="560" y="72" font-size="22" font-weight="900" fill="#ffd23a" stroke="#3b0c04" stroke-width="3" paint-order="stroke" transform="rotate(-8 560 72)">CLANG!</text>
</svg>

<style>
	.gs {
		display: block;
		width: 100%;
		height: 100%;
	}
	.gs-arm {
		transform-box: view-box;
		transform-origin: 628px 105px;
		animation: gs-swing 1.3s ease-in infinite;
	}
	.gs-body {
		transform-box: view-box;
		transform-origin: 650px 204px;
		animation: gs-bob 1.3s ease-in-out infinite;
	}
	.gs-sparks {
		opacity: 0;
		animation: gs-spark 1.3s linear infinite;
	}
	.gs-sparks line {
		transform-box: view-box;
		transform-origin: 0 0;
	}
	.gs-clang {
		opacity: 0;
		transform-box: view-box;
		animation: gs-clang 1.3s linear infinite;
	}
	.gs-akglow {
		opacity: 0.55;
		animation: gs-hot 1.3s linear infinite;
	}
	.gs-glow {
		animation: gs-hot 1.3s linear infinite;
	}
	.gs-fire {
		transform-box: view-box;
		transform-origin: 770px 206px;
		animation: gs-fire 0.9s ease-in-out infinite alternate;
	}
	.gs-ember {
		animation: gs-ember 3.2s linear infinite;
	}
	@keyframes gs-swing {
		0% {
			transform: rotate(52deg);
		}
		48% {
			transform: rotate(60deg);
			animation-timing-function: cubic-bezier(0.7, 0, 1, 1);
		}
		62% {
			transform: rotate(0deg);
		}
		68% {
			transform: rotate(7deg);
		}
		76% {
			transform: rotate(2deg);
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: rotate(52deg);
		}
	}
	@keyframes gs-bob {
		0%,
		48%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		62% {
			transform: translateY(2px) rotate(-1.5deg);
		}
	}
	@keyframes gs-spark {
		0%,
		60% {
			opacity: 0;
			transform: translate(522px, 137px) scale(0.3);
		}
		63% {
			opacity: 1;
			transform: translate(522px, 137px) scale(1);
		}
		80% {
			opacity: 0;
			transform: translate(522px, 137px) scale(1.8);
		}
		100% {
			opacity: 0;
			transform: translate(522px, 137px) scale(1.8);
		}
	}
	@keyframes gs-clang {
		0%,
		60% {
			opacity: 0;
		}
		64%,
		80% {
			opacity: 1;
		}
		92%,
		100% {
			opacity: 0;
		}
	}
	@keyframes gs-hot {
		0%,
		58% {
			opacity: 0.55;
		}
		64% {
			opacity: 1;
		}
		100% {
			opacity: 0.55;
		}
	}
	@keyframes gs-fire {
		from {
			transform: scaleY(0.88);
		}
		to {
			transform: scaleY(1.08);
		}
	}
	@keyframes gs-ember {
		from {
			transform: translateY(0);
			opacity: 1;
		}
		to {
			transform: translateY(-120px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gs-arm,
		.gs-body,
		.gs-sparks,
		.gs-clang,
		.gs-akglow,
		.gs-glow,
		.gs-fire,
		.gs-ember {
			animation: none;
		}
		.gs-arm {
			transform: rotate(0deg);
		}
	}
</style>

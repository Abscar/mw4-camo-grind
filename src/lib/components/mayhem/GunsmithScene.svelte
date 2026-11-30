<!--
	The banner at the top of Abscars Madness' Armory panel (2026-11-29, the user: "Måla någon jävla gammal gubbe
	som sitter i bakgrunden och slår med en hammare på en AK47 som är glödande het istället för ett svärd"):
	an old bald gunsmith with a big grey beard and a leather apron hammers a glowing-hot AK on an anvil, holding
	it with tongs; sparks + "CLANG!" on every hit, a forge glowing behind him. Our own cartoon, decoration only
	(aria-hidden). Endless CSS animations: app.html's frame cap steps them; reduced motion = a still picture.
	Redrawn 2026-11-30 (the user: "biffigare o större, snyggare ritad, utan att se ledlinjer"): a huge smith, each body
	part ONE filled shape with one outline (never stacked strokes = no seams), the shoulder a circle on the swing's pivot,
	a leather-gloved hand on the stock instead of tongs, a long sledgehammer (smaller arc so it stays in the picture).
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
	// the wall's bricks (the picture reaches left to x -360 so wide banners never crop his head: xMaxYMid slice)
	const BRICKS: { x: number; y: number }[] = [];
	for (let r = 0; r < 9; r++) for (let c = -8; c < 17; c++) BRICKS.push({ x: c * 52 + (r % 2) * 26, y: r * 24 });
</script>

<svg class="gs" viewBox="-360 0 1160 230" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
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
		<linearGradient id={id('apron')} x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#8e5a32" />
			<stop offset="0.55" stop-color="#6a3f20" />
			<stop offset="1" stop-color="#3f2312" />
		</linearGradient>
		<linearGradient id={id('skin')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#f3c39c" />
			<stop offset="0.55" stop-color="#dc9a72" />
			<stop offset="1" stop-color="#b56e4b" />
		</linearGradient>
		<linearGradient id={id('skinFar')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#d9a47e" />
			<stop offset="1" stop-color="#9f5d3e" />
		</linearGradient>
		<radialGradient id={id('head')} cx="0.38" cy="0.3" r="0.8">
			<stop offset="0" stop-color="#f6cba6" />
			<stop offset="0.6" stop-color="#e2a37b" />
			<stop offset="1" stop-color="#bd7853" />
		</radialGradient>
		<radialGradient id={id('nose')} cx="0.35" cy="0.35" r="0.8">
			<stop offset="0" stop-color="#f0a888" />
			<stop offset="1" stop-color="#c97556" />
		</radialGradient>
		<linearGradient id={id('beard')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#f4f4ee" />
			<stop offset="1" stop-color="#c4c4be" />
		</linearGradient>
		<linearGradient id={id('shirt')} x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color="#3d3a36" />
			<stop offset="0.7" stop-color="#2c2a27" />
			<stop offset="1" stop-color="#4a3428" />
		</linearGradient>
		<linearGradient id={id('pants')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#34363c" />
			<stop offset="1" stop-color="#1f2024" />
		</linearGradient>
		<linearGradient id={id('boot')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#5a3a22" />
			<stop offset="1" stop-color="#2a190d" />
		</linearGradient>
		<linearGradient id={id('glove')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#9a6a3c" />
			<stop offset="1" stop-color="#5a3a1e" />
		</linearGradient>
		<linearGradient id={id('wood')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#b07a46" />
			<stop offset="1" stop-color="#6e4422" />
		</linearGradient>
		<linearGradient id={id('sledge')} x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color="#6b737c" />
			<stop offset="0.4" stop-color="#454b52" />
			<stop offset="1" stop-color="#202327" />
		</linearGradient>
		<filter id={id('blur')} x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5" /></filter>
	</defs>

	<!-- the workshop: dark brick wall, warm light from the forge and the hot gun -->
	<rect x="-360" width="1160" height="230" fill="#170e0a" />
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
	<rect x="-360" width="1160" height="230" fill={`url(#${id('forge')})`} />
	<rect class="gs-glow" x="-360" width="1160" height="230" fill={`url(#${id('glow')})`} />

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
	<rect x="-360" y="204" width="1160" height="26" fill="#120b08" />
	<path d="M-360 204 H800" stroke="#3a2418" stroke-width="2" />

	<!-- the old man (drawn before the anvil and gun): a huge, broad-shouldered smith. Every body part is ONE filled
	     shape with one outline (no stacked strokes = no seams at shoulder / elbow / wrist) -->
	<g class="gs-body">
		<!-- trousers (both legs in one shape) + heavy boots -->
		<path d="M640 158 L716 158 Q726 178 723 197 L698 197 Q694 184 683 175 Q676 186 671 197 L640 197 Q632 178 640 158 Z" fill={`url(#${id('pants')})`} stroke="#120d0a" stroke-width="2" stroke-linejoin="round" />
		<path d="M673 193 V207 H618 Q616 197 630 194 Q648 190 673 193 Z" fill={`url(#${id('boot')})`} stroke="#120d0a" stroke-width="2" stroke-linejoin="round" />
		<path d="M726 193 V207 H690 Q688 198 699 194 Q712 190 726 193 Z" fill={`url(#${id('boot')})`} stroke="#120d0a" stroke-width="2" stroke-linejoin="round" />
		<path d="M621 204 H672 M691 204 H725" stroke="#0b0806" stroke-width="3" stroke-linecap="round" />
		<path d="M630 197 Q646 194 664 196" fill="none" stroke="#a87a52" stroke-width="1.6" stroke-linecap="round" opacity="0.6" />

		<!-- thick neck -->
		<path d="M660 54 L694 58 Q702 70 700 80 L656 82 Z" fill={`url(#${id('skin')})`} stroke="#2a1a10" stroke-width="2.2" stroke-linejoin="round" />

		<!-- the torso: barrel chest, big belly, dark work vest -->
		<path d="M646 66 Q680 60 700 72 Q717 82 719 104 Q721 140 713 166 L622 166 Q609 150 615 126 Q620 104 628 90 Q634 74 646 66 Z" fill={`url(#${id('shirt')})`} stroke="#120d0a" stroke-width="2.2" stroke-linejoin="round" />
		<path d="M700 78 Q714 92 714 118 Q714 146 708 162" fill="none" stroke="#ff8a3a" stroke-width="3" stroke-linecap="round" opacity="0.35" />

		<!-- leather apron: bib, strap, pocket, rivets, side string -->
		<path d="M660 95 Q664 80 672 66" fill="none" stroke="#3a210f" stroke-width="5" stroke-linecap="round" />
		<path d="M628 96 L664 94 Q668 122 690 150 L702 201 Q660 207 615 201 Q606 162 619 128 Q622 108 628 96 Z" fill={`url(#${id('apron')})`} stroke="#22130a" stroke-width="2.2" stroke-linejoin="round" />
		<path d="M688 148 Q702 146 716 150" fill="none" stroke="#3a210f" stroke-width="3" stroke-linecap="round" />
		<path d="M632 100 Q626 140 624 196" fill="none" stroke="#c7905e" stroke-width="2" stroke-linecap="round" opacity="0.35" />
		<path d="M636 150 H668 V170 Q652 175 636 170 Z" fill="#5a3418" stroke="#22130a" stroke-width="1.6" stroke-linejoin="round" />
		<g fill="#d9b071">
			<circle cx="632" cy="101" r="1.8" /><circle cx="661" cy="99" r="1.8" />
			<circle cx="639" cy="153" r="1.4" /><circle cx="665" cy="153" r="1.4" />
		</g>

		<!-- far arm reaching down to the gun (its shoulder hides under the beard) -->
		<path d="M654 84 C640 82 628 90 620 102 C612 113 605 120 601 128 C598 134 597 138 597 143 L615 143 C615 138 617 133 621 128 C629 119 641 111 654 106 Z" fill={`url(#${id('skinFar')})`} stroke="#2a1a10" stroke-width="2.2" stroke-linejoin="round" />
		<ellipse cx="616" cy="112" rx="4" ry="10" transform="rotate(38 616 112)" fill="#fff" opacity="0.16" />

		<!-- head: bald and shiny, grey fringe, bushy brow, big nose, huge grey beard -->
		<circle cx="660" cy="46" r="23" fill={`url(#${id('head')})`} stroke="#2a1a10" stroke-width="2.2" />
		<ellipse cx="652" cy="32" rx="9" ry="5" transform="rotate(-20 652 32)" fill="#fff" opacity="0.4" />
		<path d="M668 39 Q676 34 682 39 Q689 42 686 49 Q691 55 685 60 Q686 67 678 68 Q672 70 669 64 Q673 58 671 52 Q666 46 668 39 Z" fill={`url(#${id('beard')})`} stroke="#8e8e88" stroke-width="1.2" stroke-linejoin="round" />
		<path d="M670 46 Q677 44 678 52 Q678 60 670 59 Z" fill="#dd9d76" stroke="#2a1a10" stroke-width="1.6" stroke-linejoin="round" />
		<circle cx="645" cy="55" r="5" fill="#e0715a" opacity="0.28" />
		<ellipse cx="643" cy="45.5" rx="2.2" ry="2.6" fill="#1b120d" />
		<circle cx="642.4" cy="44.6" r="0.8" fill="#fff" />
		<path d="M631 41 Q634 34 641 34 Q646 31 652 34 Q658 34 657 39 Q651 43 643 42 Q636 43 631 41 Z" fill="#f0f0ea" stroke="#9a9a94" stroke-width="1.1" stroke-linejoin="round" />
		<path d="M640 46 Q628 46 627 55 Q627 61 635 60 Q641 59 642 54 Z" fill={`url(#${id('nose')})`} stroke="#2a1a10" stroke-width="1.8" stroke-linejoin="round" />
		<!-- beard + moustache -->
		<path d="M670 52 C674 72 666 94 652 108 Q641 116 634 102 C627 88 625 72 631 59 Q641 64 652 60 Q662 58 670 52 Z" fill={`url(#${id('beard')})`} stroke="#8e8e88" stroke-width="1.4" stroke-linejoin="round" />
		<g fill="none" stroke="#a9a9a3" stroke-width="1.2" stroke-linecap="round" opacity="0.7">
			<path d="M640 70 Q642 86 640 100" /><path d="M650 68 Q654 84 648 100" /><path d="M660 66 Q662 80 656 92" />
		</g>
		<path d="M631 58 Q640 53 653 59 Q648 67 638 66 Q629 66 625 61 Q627 57 631 58 Z" fill="#f2f2ec" stroke="#9a9a94" stroke-width="1.2" stroke-linejoin="round" />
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

	<!-- his far hand in a thick leather glove, gripping the hot stock (the cuff covers the wrist) -->
	<g class="gs-body">
		<path d="M600 137 C593 139 588 145 588 151 C588 158 594 162 601 161 C610 160 617 155 618 147 L617 137 Z" fill={`url(#${id('glove')})`} stroke="#160d07" stroke-width="2" stroke-linejoin="round" />
		<g fill="none" stroke="#2a180b" stroke-width="1.3" stroke-linecap="round" opacity="0.75">
			<path d="M589 147 Q593 148 597 146" /><path d="M589 152.5 Q593 154 598 152" /><path d="M591 158 Q595 159 599 157" />
		</g>
		<path d="M606 141 Q612 141 615 146" fill="none" stroke="#c48a55" stroke-width="1.6" stroke-linecap="round" opacity="0.55" />
		<path d="M597 131 Q607 129 619 131 L618 139 Q607 141 598 139 Z" fill="#4a2d16" stroke="#160d07" stroke-width="2" stroke-linejoin="round" />
	</g>

	<!-- the hammer arm: one shape from the round shoulder (centred on the pivot, so the swing never shows a seam)
	     to the fist, swinging a long sledgehammer -->
	<g class="gs-arm">
		<path d="M522 122 L602 100" stroke="#24150b" stroke-width="7.5" stroke-linecap="round" />
		<path d="M522 122 L602 100" stroke={`url(#${id('wood')})`} stroke-width="5" stroke-linecap="round" />
		<g transform="rotate(-15 516 122)">
			<rect x="503" y="104" width="26" height="36" rx="3" fill={`url(#${id('sledge')})`} stroke="#0e1012" stroke-width="2" />
			<rect x="505" y="106" width="5" height="32" rx="2" fill="#fff" opacity="0.18" />
			<rect x="503" y="135" width="26" height="5" rx="2" fill="#aab3bc" />
			<rect x="503" y="104" width="26" height="5" rx="2" fill="#8b949d" />
		</g>
		<path d="M674 73 A17 17 0 0 1 686 102 C670 114 656 120 643 125 Q636 127 630 122 C620 118 608 115 600 114 C594 118 582 116 580 108 C578 98 586 92 596 94 C608 94 622 92 632 98 C632 84 650 72 674 73 Z" fill={`url(#${id('skin')})`} stroke="#2a1a10" stroke-width="2.2" stroke-linejoin="round" />
		<ellipse cx="652" cy="90" rx="13" ry="6" transform="rotate(-32 652 90)" fill="#fff" opacity="0.2" />
		<ellipse cx="614" cy="101" rx="11" ry="3.5" transform="rotate(-6 614 101)" fill="#fff" opacity="0.18" />
		<ellipse cx="676" cy="84" rx="8" ry="5" transform="rotate(-20 676 84)" fill="#fff" opacity="0.18" />
		<g fill="none" stroke="#8a4f30" stroke-width="1.3" stroke-linecap="round" opacity="0.7">
			<path d="M584 101 Q588 104 592 102" /><path d="M583 107 Q587 110 592 108" /><path d="M586 113 Q589 115 593 113" />
		</g>
	</g>

	<!-- sparks + CLANG! on each hit -->
	<g class="gs-sparks" transform="translate(522 137)">
		{#each SPARKS as s, i (i)}
			<line x1={s.x * 0.35} y1={s.y * 0.35} x2={s.x} y2={s.y} stroke={i % 2 ? '#fff3b0' : '#ffb21f'} stroke-width="2.2" stroke-linecap="round" />
		{/each}
	</g>
	<text class="gs-clang" x="500" y="64" font-size="22" font-weight="900" fill="#ffd23a" stroke="#3b0c04" stroke-width="3" paint-order="stroke" transform="rotate(-8 500 64)">CLANG!</text>
</svg>

<style>
	.gs {
		display: block;
		width: 100%;
		height: 100%;
		/* a touch of the war film's grade (muted, warm) so the cartoon smith sits in the dusk palette */
		filter: saturate(0.8) sepia(0.1) contrast(1.04);
	}
	.gs-arm {
		transform-box: view-box;
		transform-origin: 674px 90px;
		animation: gs-swing 1.3s ease-in infinite;
	}
	.gs-body {
		transform-box: view-box;
		transform-origin: 672px 206px;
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
			transform: rotate(32deg);
		}
		48% {
			transform: rotate(36deg);
			animation-timing-function: cubic-bezier(0.7, 0, 1, 1);
		}
		62% {
			transform: rotate(0deg);
		}
		68% {
			transform: rotate(4deg);
		}
		76% {
			transform: rotate(1deg);
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: rotate(32deg);
		}
	}
	@keyframes gs-bob {
		0%,
		48%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		62% {
			transform: translateY(2px);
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

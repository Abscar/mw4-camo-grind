<!--
	The banner at the top of Abscars Madness' Armory panel (2026-11-29, the user: "Måla någon jävla gammal gubbe
	som sitter i bakgrunden och slår med en hammare på en AK47 som är glödande het istället för ett svärd"):
	an old bald gunsmith with a big grey beard and a leather apron hammers a glowing-hot AK on an anvil, holding
	it with tongs; sparks + "CLANG!" on every hit, a forge glowing behind him. Our own drawing, decoration only
	(aria-hidden). Endless CSS animations: app.html's frame cap steps them; reduced motion = a still picture.
	Redrawn 2026-11-30 (the user: "biffigare o större, snyggare ritad, utan att se ledlinjer"): a huge smith, each body
	part ONE filled shape (never stacked strokes = no seams), the shoulder a circle on the swing's pivot,
	a leather-gloved hand on the stock instead of tongs, a long sledgehammer (smaller arc so it stays in the picture).
	War-film look 2026-11-30 (ritningar/art-style/STILGUIDE.md, style 9): the same smith and shapes, but muted colours
	shaded warm on the left / teal on the right, no black outlines (a soft 0.6 edge), a lamp from the upper left, a
	concrete-block wall like the HQ armory room, a chrome sledge head, a three-layer forge fire, soft contact shadows.
-->
<script lang="ts">
	import { WF, WF_FONT, alpha, litCol, mix, shadeCol } from '#lib/mayhem/warfilm.ts';

	const uid = $props.id();
	const id = (s: string) => `gs-${uid}-${s}`;
	const url = (s: string) => `url(#${id(s)})`;
	// the guide's soft edge (no black cartoon outlines); only chrome gets the thin dark contour
	const EDGE = 'rgba(10,14,14,0.5)';
	const EW = 0.6;
	// sparks fly from where the hammer lands
	const SPARKS = [-160, -135, -115, -95, -75, -55, -35, -15, -175, 5].map((deg, i) => {
		const a = (deg * Math.PI) / 180;
		const r = 16 + (i % 3) * 9;
		return { x: Math.cos(a) * r, y: Math.sin(a) * r, d: (i % 4) * 0.012 };
	});
	const EMBERS = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 732 + i * 11, d: -i * 0.55, s: 1.4 + (i % 3) * 0.6 }));

	// the wall: concrete blocks (the picture reaches left to x -360 so wide banners never crop his head: xMaxYMid slice)
	const BLOCK = '#37352f';
	const BLOCK_TONES = [BLOCK, mix(BLOCK, '#000000', 0.08), mix(BLOCK, WF.warm, 0.035), mix(BLOCK, WF.cool, 0.12)];
	const BRICKS: { x: number; y: number; f: string }[] = [];
	const EDGES = { lit: '', dark: '' };
	for (let r = 0; r < 9; r++)
		for (let c = -8; c < 17; c++) {
			const x = c * 52 + (r % 2) * 26;
			const y = r * 24;
			BRICKS.push({ x, y, f: BLOCK_TONES[(c * 7 + r * 3 + 40) % 4] });
			EDGES.lit += `M${x + 1.5} ${y + 0.8}h47`; // the lamp-lit top lip of each block
			EDGES.dark += `M${x + 1.5} ${y + 21.4}h47M${x + 49.3} ${y + 2}v19`; // teal shadow under and right of it
		}

	// side gradients (STILGUIDE §4 "Ytor"): warm side 30 % → base → teal side 42 %, as SVG bbox gradients
	const side = (col: string): [string, string, string] => [litCol(col), col, shadeCol(col)];
	const SKIN = WF.skin;
	const SIDE: Record<string, [string, string, string]> = {
		skin: side(SKIN),
		skinFar: side(mix(SKIN, WF.cool, 0.16)),
		shirt: side('#3e3d35'),
		apron: side('#6b4a2f'),
		pocket: side('#4e3522'),
		pants: side('#383b36'),
		boot: side(WF.boot),
		glove: side('#6a4a2e'),
		cuff: side('#4a3322'),
		beard: side('#c9c4b8'),
		nose: side(mix(SKIN, '#c0503a', 0.18)),
		stone: side('#45423b'),
		stump: side(WF.woodDark),
		crate: side('#565a3e'),
		gun: side(WF.gun),
		lampShade: side('#4d5254')
	};
	// top → bottom ones (lit top, teal bottom)
	const top = (col: string): [string, string, string] => [litCol(col), col, shadeCol(col)];
	const TOP: Record<string, [string, string, string]> = {
		iron: top(WF.steel),
		wood: top(WF.wood),
		floor: [WF.groundTop, mix(WF.groundTop, WF.groundBot, 0.55), WF.groundBot]
	};
	const CLANG_FONT = WF_FONT;
	// the lamp cone as stacked wedges, each narrower: a soft edge without a (costly) blur filter
	const CONE = [0, 1, 2, 3, 4, 5];
</script>

<svg class="gs" viewBox="-360 0 1160 230" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
	<defs>
		{#each Object.entries(SIDE) as [k, c] (k)}
			<linearGradient id={id(k)} x1="0" y1="0" x2="1" y2="0.18">
				<stop offset="0" stop-color={c[0]} />
				<stop offset="0.5" stop-color={c[1]} />
				<stop offset="1" stop-color={c[2]} />
			</linearGradient>
		{/each}
		{#each Object.entries(TOP) as [k, c] (k)}
			<linearGradient id={id(k)} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color={c[0]} />
				<stop offset="0.38" stop-color={c[1]} />
				<stop offset="1" stop-color={c[2]} />
			</linearGradient>
		{/each}
		<!-- the hot steel: the fire's colours, darker at the ends where it cools -->
		<linearGradient id={id('hot')} gradientUnits="userSpaceOnUse" x1="425" y1="0" x2="630" y2="0">
			<stop offset="0" stop-color="#3e1309" />
			<stop offset="0.2" stop-color="#c2380e" />
			<stop offset="0.38" stop-color={WF.fire2} />
			<stop offset="0.46" stop-color="#ffe9b0" />
			<stop offset="0.56" stop-color={WF.fire3} />
			<stop offset="0.78" stop-color="#d4440f" />
			<stop offset="1" stop-color="#3a1208" />
		</linearGradient>
		<radialGradient id={id('glow')} cx="520" cy="148" r="150" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#ffa448" stop-opacity="0.55" />
			<stop offset="0.4" stop-color={WF.hotGlow} stop-opacity="0.2" />
			<stop offset="1" stop-color={WF.fire1} stop-opacity="0" />
		</radialGradient>
		<radialGradient id={id('forge')} cx="770" cy="170" r="130" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#ffc45a" stop-opacity="0.8" />
			<stop offset="0.35" stop-color={WF.hotGlow} stop-opacity="0.38" />
			<stop offset="1" stop-color={WF.fire1} stop-opacity="0" />
		</radialGradient>
		<!-- the wall's light: warm low sun from the left, teal shadow on the right -->
		<linearGradient id={id('wallLight')} x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color={WF.warm} stop-opacity="0.12" />
			<stop offset="0.55" stop-color={WF.warm} stop-opacity="0" />
			<stop offset="1" stop-color={WF.cool} stop-opacity="0.42" />
		</linearGradient>
		<linearGradient id={id('wallShade')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#0a0e0e" stop-opacity="0.7" />
			<stop offset="0.35" stop-color="#0a0e0e" stop-opacity="0" />
			<stop offset="0.8" stop-color="#0a0e0e" stop-opacity="0" />
			<stop offset="1" stop-color="#0a0e0e" stop-opacity="0.45" />
		</linearGradient>
		<!-- the lamp's cone (light from the upper left onto the anvil) -->
		<linearGradient id={id('cone')} gradientUnits="userSpaceOnUse" x1="316" y1="30" x2="470" y2="205">
			<stop offset="0" stop-color={WF.warm} stop-opacity="0.3" />
			<stop offset="0.6" stop-color={WF.warm} stop-opacity="0.08" />
			<stop offset="1" stop-color={WF.warm} stop-opacity="0" />
		</linearGradient>
		<radialGradient id={id('bulb')}>
			<stop offset="0" stop-color="#fff2d0" stop-opacity="0.95" />
			<stop offset="0.25" stop-color="#ffd890" stop-opacity="0.45" />
			<stop offset="1" stop-color="#ffb860" stop-opacity="0" />
		</radialGradient>
		<!-- chrome (STILGUIDE §4 "Krom"): the hot gun is reflected at the bottom -->
		<linearGradient id={id('chrome')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#f6f8fa" />
			<stop offset="0.36" stop-color="#a9b2bc" />
			<stop offset="0.52" stop-color="#3a3f47" />
			<stop offset="0.8" stop-color="#6e625a" />
			<stop offset="1" stop-color="#ff9a4a" />
		</linearGradient>
		<radialGradient id={id('head')} cx="0.32" cy="0.28" r="0.82">
			<stop offset="0" stop-color={mix(litCol(SKIN), WF.warm, 0.2)} />
			<stop offset="0.55" stop-color={SKIN} />
			<stop offset="1" stop-color={shadeCol(SKIN)} />
		</radialGradient>
		<radialGradient id={id('mouth')} cx="0.55" cy="0.95" r="0.9">
			<stop offset="0" stop-color="#ff8a2a" stop-opacity="0.85" />
			<stop offset="0.45" stop-color="#5a1e0a" stop-opacity="0.9" />
			<stop offset="1" stop-color="#0c0a09" />
		</radialGradient>
		<radialGradient id={id('shadow')}>
			<stop offset="0" stop-color="#0a0c0a" stop-opacity="0.55" />
			<stop offset="1" stop-color="#0a0c0a" stop-opacity="0" />
		</radialGradient>
		<radialGradient id={id('pool')}>
			<stop offset="0" stop-color={WF.warm} stop-opacity="0.22" />
			<stop offset="1" stop-color={WF.warm} stop-opacity="0" />
		</radialGradient>
		<radialGradient id={id('smoke')}>
			<stop offset="0" stop-color="#151818" stop-opacity="0.55" />
			<stop offset="1" stop-color="#151818" stop-opacity="0" />
		</radialGradient>
		<linearGradient id={id('clang')} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0.1" stop-color={WF.scoreTop} />
			<stop offset="0.55" stop-color={WF.scoreMid} />
			<stop offset="1" stop-color={WF.scoreBot} />
		</linearGradient>
		<radialGradient id={id('vignette')} cx="0.62" cy="0.5" r="0.75">
			<stop offset="0.55" stop-color="#0a0402" stop-opacity="0" />
			<stop offset="1" stop-color="#0a0402" stop-opacity="0.48" />
		</radialGradient>
		<filter id={id('blur')} x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5" /></filter>
	</defs>

	<!-- the workshop: concrete-block wall (like the HQ armory room), warm light from the left, teal on the right -->
	<rect x="-360" width="1160" height="230" fill="#1c1e1b" />
	{#each BRICKS as b, i (i)}<rect x={b.x} y={b.y} width="50" height="22" rx="1.5" fill={b.f} />{/each}
	<path d={EDGES.lit} stroke={alpha(WF.warm, 0.09)} stroke-width="1" fill="none" />
	<path d={EDGES.dark} stroke="rgba(10,14,14,0.38)" stroke-width="1.2" fill="none" />
	<rect x="-360" width="1160" height="230" fill={url('wallLight')} />
	<rect x="-360" width="1160" height="230" fill={url('wallShade')} />

	<!-- tools on the wall: tongs, a hammer, a rack with two guns (muted steel, soft edges) -->
	<g fill="none" stroke-linecap="round">
		<g stroke="#20272a" stroke-width="3">
			<path d="M430 18 L430 70 M452 18 L452 70" />
		</g>
		<path d="M429 18 L429 70 M451 18 L451 70" stroke={alpha(WF.warm, 0.14)} stroke-width="0.8" />
		<path d="M420 22 H462" stroke="#272e30" stroke-width="5" />
		<path d="M478 30 L478 88" stroke={WF.woodDark} stroke-width="4.5" />
		<path d="M476.6 32 L476.6 86" stroke={alpha(WF.warm, 0.18)} stroke-width="1" />
		<rect x="466" y="26" width="26" height="8" rx="1.8" fill={url('iron')} stroke={EDGE} stroke-width={EW} />
	</g>
	<rect x="420" y="12" width="44" height="4" rx="2" fill={url('iron')} />
	<!-- the gun rack: pegs + two rifle silhouettes where the old ones hung -->
	<g fill={url('gun')} stroke={EDGE} stroke-width={EW} stroke-linejoin="round">
		<path d="M330 38 L350 37 L352 44 L333 46 Q329 45 330 38 Z" fill={url('stump')} />
		<path d="M350 36.5 H378 V43.5 H352 Z" />
		<path d="M362 43.5 H368 Q370 49 368 53 H363 Q364 48 362 43.5 Z" />
		<rect x="378" y="38.6" width="30" height="2.6" rx="1" />
		<rect x="403" y="36" width="2" height="3" rx="0.5" />
		<path d="M330 62 L356 61.5 L358 68 L333 70 Q329 69 330 62 Z" fill={url('stump')} />
		<path d="M356 61 H382 V67 H358 Z" />
		<rect x="382" y="62.6" width="28" height="2.6" rx="1" />
		<rect x="384" y="66" width="18" height="3.4" rx="1.4" fill={url('stump')} />
	</g>
	<path d="M352 37.4 H377 M358 61.8 H381" stroke={alpha(WF.warm, 0.25)} stroke-width="0.8" />
	<g fill={url('iron')}>
		<rect x="344" y="46" width="3" height="5" rx="1" />
		<rect x="392" y="42" width="3" height="5" rx="1" />
		<rect x="344" y="70" width="3" height="5" rx="1" />
		<rect x="394" y="70" width="3" height="5" rx="1" />
	</g>

	<!-- the fire light on the wall -->
	<rect x="-360" width="1160" height="230" fill={url('forge')} />
	<rect class="gs-glow" x="-360" width="1160" height="230" fill={url('glow')} />

	<!-- a hanging work lamp, upper left: the scene's key light falls from the left onto the anvil -->
	<g fill={url('cone')} style:mix-blend-mode="screen">
		{#each CONE as k (k)}<path d="M{310 + k * 0.4} 30 L{322 - k * 0.4} 30 L{650 - k * 18} 205 L{330 + k * 22} 205 Z" opacity="0.26" />{/each}
	</g>
	<path d="M316 0 V20" stroke="#1d2224" stroke-width="1.4" />
	<path d="M302 31 Q304 21 316 20 Q328 21 330 31 Z" fill={url('lampShade')} stroke={EDGE} stroke-width={EW} />
	<path d="M304.5 29 Q307 23 315 22" fill="none" stroke={alpha(WF.warm, 0.35)} stroke-width="0.8" stroke-linecap="round" />
	<circle cx="316" cy="32" r="16" fill={url('bulb')} />
	<ellipse cx="316" cy="31.2" rx="13" ry="1.6" fill="#ffe7b8" opacity="0.9" />

	<!-- the forge (right edge): stone body, glowing mouth, a three-layer fire, rising embers, soft smoke above -->
	<ellipse cx="772" cy="70" rx="34" ry="22" fill={url('smoke')} />
	<ellipse cx="790" cy="44" rx="30" ry="20" fill={url('smoke')} />
	<path d="M712 230 V128 Q712 96 744 92 H800 V230 Z" fill={url('stone')} stroke={EDGE} stroke-width={EW} />
	<path d="M714 112 H800 M713 134 H800 M713 158 H726 M713 182 H726 M738 98 V112 M768 92 V112 M754 112 V120 M786 112 V120" fill="none" stroke="rgba(10,14,14,0.35)" stroke-width="1" />
	<path d="M716 111 H800 M715 133 H726" fill="none" stroke={alpha(WF.warm, 0.12)} stroke-width="0.8" />
	<path d="M714 126 Q715 99 744 94" fill="none" stroke={alpha(WF.warm, 0.25)} stroke-width="1.2" stroke-linecap="round" />
	<path d="M726 230 V150 Q726 122 752 120 H800 V230 Z" fill={url('mouth')} />
	<path d="M727 150 Q727 122 752 120 H800" fill="none" stroke={WF.hotEdge} stroke-width="0.9" opacity="0.5" />
	<g class="gs-fire">
		<path d="M728 206 Q736 162 750 180 Q756 142 772 172 Q784 130 794 172 Q802 152 810 206 Z" fill={WF.fire1} opacity="0.9" />
		<path d="M732 206 Q740 170 752 186 Q758 150 772 178 Q782 140 792 176 Q800 160 806 206 Z" fill={WF.fire2} />
		<path d="M742 206 Q750 182 758 192 Q766 168 776 190 Q786 172 794 206 Z" fill={WF.fire3} />
	</g>
	{#each EMBERS as e, i (i)}
		<rect class="gs-ember" x={e.x - e.s / 2} y={180 - e.s / 2} width={e.s} height={e.s} fill={i % 2 ? WF.sparkOld : WF.sparkNew} style:animation-delay="{e.d}s" />
	{/each}

	<!-- floor: worn concrete with a faint warm hot edge (the Abscar detail) and a couple of cracks -->
	<rect x="-360" y="204" width="1160" height="26" fill={url('floor')} />
	<path d="M300 212 l18 4 l9 -2 l14 6 M560 220 l12 -3 l20 4 M180 216 l22 3" fill="none" stroke="rgba(10,14,14,0.45)" stroke-width="0.9" stroke-linecap="round" />
	<path d="M-360 204.6 H800" stroke={WF.hotGlow} stroke-width="2.4" opacity="0.12" />
	<path d="M-360 204.4 H800" stroke={WF.hotEdge} stroke-width="0.7" opacity="0.5" />
	<!-- the lamp light pooling on the floor -->
	<ellipse cx="480" cy="207" rx="120" ry="7" fill={url('pool')} style:mix-blend-mode="screen" />
	<!-- soft contact shadows, nudged right (away from the light) -->
	<ellipse cx="682" cy="207" rx="62" ry="5" fill={url('shadow')} />
	<ellipse cx="536" cy="206" rx="52" ry="4.5" fill={url('shadow')} />
	<ellipse cx="380" cy="206" rx="40" ry="4" fill={url('shadow')} />

	<!-- an ammo crate beside the anvil (the HQ armory's props) -->
	<g stroke={EDGE} stroke-width={EW} stroke-linejoin="round">
		<rect x="346" y="180" width="58" height="25" rx="2" fill={url('crate')} />
		<rect x="346" y="177" width="58" height="5" rx="1.5" fill={url('crate')} />
	</g>
	<path d="M347.5 177.6 H402.5" stroke={alpha(WF.warm, 0.3)} stroke-width="0.8" />
	<path d="M358 182 V204 M392 182 V204" stroke="rgba(10,14,14,0.35)" stroke-width="1" />
	<text x="375" y="197" font-family={CLANG_FONT} font-size="8" font-weight="700" letter-spacing="1" text-anchor="middle" fill="#c9c09a" opacity="0.55">7.62</text>

	<!-- the old man (drawn before the anvil and gun): a huge, broad-shouldered smith. Every body part is ONE filled
	     shape with a soft edge (no stacked strokes = no seams at shoulder / elbow / wrist) -->
	<g class="gs-body" stroke={EDGE} stroke-width={EW} stroke-linejoin="round">
		<!-- trousers (both legs in one shape) + heavy boots -->
		<path d="M640 158 L716 158 Q726 178 723 197 L698 197 Q694 184 683 175 Q676 186 671 197 L640 197 Q632 178 640 158 Z" fill={url('pants')} />
		<path d="M683 175 Q690 186 698 197" fill="none" stroke="rgba(10,14,14,0.4)" stroke-width="1.2" />
		<path d="M673 193 V207 H618 Q616 197 630 194 Q648 190 673 193 Z" fill={url('boot')} />
		<path d="M726 193 V207 H690 Q688 198 699 194 Q712 190 726 193 Z" fill={url('boot')} />
		<path d="M621 204.5 H672 M691 204.5 H725" stroke="#1a1612" stroke-width="2.6" stroke-linecap="round" />
		<path d="M630 197 Q646 194 664 196" fill="none" stroke={alpha(WF.warm, 0.35)} stroke-width="1.2" stroke-linecap="round" />

		<!-- thick neck -->
		<path d="M660 54 L694 58 Q702 70 700 80 L656 82 Z" fill={url('skin')} />

		<!-- the torso: barrel chest, big belly, dark work shirt; the forge paints an orange rim on his right side -->
		<path d="M646 66 Q680 60 700 72 Q717 82 719 104 Q721 140 713 166 L622 166 Q609 150 615 126 Q620 104 628 90 Q634 74 646 66 Z" fill={url('shirt')} />
		<path d="M700 78 Q714 92 714 118 Q714 146 708 162" fill="none" stroke="#ff8a3a" stroke-width="2.2" stroke-linecap="round" opacity="0.4" />

		<!-- leather apron: bib, strap, pocket, rivets, side string -->
		<path d="M660 95 Q664 80 672 66" fill="none" stroke={shadeCol('#4e3522')} stroke-width="5" stroke-linecap="round" />
		<path d="M628 96 L664 94 Q668 122 690 150 L702 201 Q660 207 615 201 Q606 162 619 128 Q622 108 628 96 Z" fill={url('apron')} />
		<path d="M688 148 Q702 146 716 150" fill="none" stroke={shadeCol('#4e3522')} stroke-width="2.6" stroke-linecap="round" />
		<path d="M632 100 Q626 140 624 196" fill="none" stroke={alpha(WF.warm, 0.3)} stroke-width="1.6" stroke-linecap="round" />
		<path d="M640 120 Q650 128 646 146 M660 176 Q672 182 690 178" fill="none" stroke="rgba(10,14,14,0.22)" stroke-width="1.2" stroke-linecap="round" />
		<path d="M636 150 H668 V170 Q652 175 636 170 Z" fill={url('pocket')} />
		<path d="M637 151 H667" stroke={alpha(WF.warm, 0.22)} stroke-width="0.8" />
		<g fill={mix(WF.gold, '#6e625a', 0.45)} stroke="none">
			<circle cx="632" cy="101" r="1.6" /><circle cx="661" cy="99" r="1.6" />
			<circle cx="639" cy="153" r="1.3" /><circle cx="665" cy="153" r="1.3" />
		</g>

		<!-- far arm reaching down to the gun (its shoulder hides under the beard), a bit in his own shadow -->
		<path d="M654 84 C640 82 628 90 620 102 C612 113 605 120 601 128 C598 134 597 138 597 143 L615 143 C615 138 617 133 621 128 C629 119 641 111 654 106 Z" fill={url('skinFar')} />
		<ellipse cx="616" cy="112" rx="4" ry="10" transform="rotate(38 616 112)" fill={WF.warm} opacity="0.2" stroke="none" />

		<!-- head: bald and shiny, grey fringe, bushy brow, big nose, huge grey beard -->
		<circle cx="660" cy="46" r="23" fill={url('head')} />
		<ellipse cx="652" cy="32" rx="9" ry="5" transform="rotate(-20 652 32)" fill="#ffe6c8" opacity="0.38" stroke="none" />
		<path d="M673 27 Q684 36 683 52" fill="none" stroke="#ff8a3a" stroke-width="1.4" stroke-linecap="round" opacity="0.32" />
		<path d="M668 39 Q676 34 682 39 Q689 42 686 49 Q691 55 685 60 Q686 67 678 68 Q672 70 669 64 Q673 58 671 52 Q666 46 668 39 Z" fill={url('beard')} />
		<path d="M670 46 Q677 44 678 52 Q678 60 670 59 Z" fill={url('nose')} />
		<circle cx="645" cy="55" r="5" fill="#c0503a" opacity="0.2" stroke="none" />
		<ellipse cx="643" cy="45.5" rx="2.1" ry="2.5" fill={WF.dark} stroke="none" />
		<circle cx="642.4" cy="44.6" r="0.7" fill="#ffe6c8" opacity="0.7" stroke="none" />
		<path d="M631 41 Q634 34 641 34 Q646 31 652 34 Q658 34 657 39 Q651 43 643 42 Q636 43 631 41 Z" fill={url('beard')} />
		<path d="M640 46 Q628 46 627 55 Q627 61 635 60 Q641 59 642 54 Z" fill={url('nose')} />
		<path d="M631 50 Q630 55 633 57" fill="none" stroke={alpha(WF.warm, 0.4)} stroke-width="1" stroke-linecap="round" />
		<!-- beard + moustache -->
		<path d="M670 52 C674 72 666 94 652 108 Q641 116 634 102 C627 88 625 72 631 59 Q641 64 652 60 Q662 58 670 52 Z" fill={url('beard')} />
		<g fill="none" stroke={shadeCol('#c9c4b8')} stroke-width="1" stroke-linecap="round" opacity="0.7">
			<path d="M640 70 Q642 86 640 100" /><path d="M650 68 Q654 84 648 100" /><path d="M660 66 Q662 80 656 92" />
		</g>
		<path d="M634 68 Q632 84 637 100" fill="none" stroke={alpha(WF.warm, 0.35)} stroke-width="1.2" stroke-linecap="round" />
		<path d="M631 58 Q640 53 653 59 Q648 67 638 66 Q629 66 625 61 Q627 57 631 58 Z" fill={url('beard')} />
	</g>

	<!-- the anvil on its stump: worn wood with rings + an iron band, a polished steel face lit by the hot gun -->
	<rect x="490" y="178" width="76" height="27" rx="2" fill={url('stump')} stroke={EDGE} stroke-width={EW} />
	<rect x="490" y="184.5" width="76" height="3.2" fill={url('iron')} />
	<path d="M500 192 Q512 196 520 192 M534 198 Q546 194 556 198" fill="none" stroke="rgba(10,14,14,0.3)" stroke-width="0.9" />
	<path d="M491.5 179 V204" stroke={alpha(WF.warm, 0.25)} stroke-width="1" />
	<path d="M410 152 Q440 150 458 148 H600 V162 H576 Q566 166 560 178 H498 Q490 166 480 162 H458 Q438 160 410 152 Z" fill={url('iron')} stroke={EDGE} stroke-width={EW} />
	<path d="M480 163 Q492 168 498 178 M560 178 Q566 166 576 163" fill="none" stroke="rgba(10,14,14,0.35)" stroke-width="1" />
	<path d="M458 149 H600" stroke={mix(litCol(WF.steel), '#ffffff', 0.25)} stroke-width="1.6" />
	<path d="M470 148.6 H592" stroke={WF.hotEdge} stroke-width="0.6" opacity="0.55" />

	<!-- the glowing-hot AK (muzzle left), a blurred copy behind it as the glow -->
	<g class="gs-ak">
		<g class="gs-akglow" filter={url('blur')} fill="#ff7a1a">
			<rect x="425" y="137" width="205" height="22" rx="6" />
			<path d="M520 153 L541 153 Q541 172 528 188 L509 184 Q521 168 520 153 Z" />
		</g>
		<g fill={url('hot')} stroke="rgba(40,8,2,0.6)" stroke-width="0.8" stroke-linejoin="round">
			<rect x="425" y="143" width="84" height="4.5" rx="1" />
			<path d="M430 143 V135 H434 V143 Z" />
			<rect x="448" y="138" width="54" height="4" rx="2" />
			<rect x="468" y="139" width="42" height="12" rx="4" />
			<path d="M505 136 Q542 132 580 137 V153 H505 Z" />
			<rect x="510" y="132" width="6" height="5" rx="1" />
			<path d="M520 153 L541 153 Q541 172 528 188 L509 184 Q521 168 520 153 Z" />
			<path d="M546 153 Q546 162 556 162 Q562 162 562 153" fill="none" stroke-width="2.2" stroke={url('hot')} />
			<path d="M562 153 H576 L584 176 L571 177 Z" />
			<path d="M580 139 L626 147 V162 L580 152 Z" />
			<rect x="625" y="146" width="5" height="17" rx="1.5" />
		</g>
		<path d="M508 140 Q540 136 576 140" fill="none" stroke="#fff4d6" stroke-width="1.4" opacity="0.75" />
	</g>

	<!-- his far hand in a thick leather glove, gripping the hot stock (the cuff covers the wrist) -->
	<g class="gs-body" stroke={EDGE} stroke-width={EW} stroke-linejoin="round">
		<path d="M600 137 C593 139 588 145 588 151 C588 158 594 162 601 161 C610 160 617 155 618 147 L617 137 Z" fill={url('glove')} />
		<g fill="none" stroke={shadeCol('#4a3322')} stroke-width="1.1" stroke-linecap="round" opacity="0.8">
			<path d="M589 147 Q593 148 597 146" /><path d="M589 152.5 Q593 154 598 152" /><path d="M591 158 Q595 159 599 157" />
		</g>
		<path d="M590 146 Q589 141 594 139" fill="none" stroke={alpha(WF.warm, 0.4)} stroke-width="1.2" stroke-linecap="round" />
		<path d="M589 156 Q592 161 599 161" fill="none" stroke="#ff9a4a" stroke-width="1.1" stroke-linecap="round" opacity="0.45" />
		<path d="M597 131 Q607 129 619 131 L618 139 Q607 141 598 139 Z" fill={url('cuff')} />
	</g>

	<!-- the hammer arm: one shape from the round shoulder (centred on the pivot, so the swing never shows a seam)
	     to the fist, swinging a long sledgehammer with a chrome head that mirrors the hot gun -->
	<g class="gs-arm">
		<path d="M522 122 L602 100" stroke={EDGE} stroke-width="6.2" stroke-linecap="round" />
		<path d="M522 122 L602 100" stroke={url('wood')} stroke-width="5" stroke-linecap="round" />
		<path d="M524 120.6 L600 99.6" stroke={alpha(WF.warm, 0.3)} stroke-width="1" stroke-linecap="round" />
		<g transform="rotate(-15 516 122)">
			<rect x="503" y="104" width="26" height="36" rx="3" fill={url('chrome')} stroke="#0e0805" stroke-width="0.7" />
			<rect x="505.5" y="106" width="3" height="14" rx="1.5" fill="#ffffff" opacity="0.55" />
			<rect x="503.4" y="104.4" width="25.2" height="4.4" rx="2" fill="#e6ebef" opacity="0.6" />
			<rect x="503.4" y="135.2" width="25.2" height="4.4" rx="2" fill="#ffb060" opacity="0.6" />
		</g>
		<path d="M674 73 A17 17 0 0 1 686 102 C670 114 656 120 643 125 Q636 127 630 122 C620 118 608 115 600 114 C594 118 582 116 580 108 C578 98 586 92 596 94 C608 94 622 92 632 98 C632 84 650 72 674 73 Z" fill={url('skin')} stroke={EDGE} stroke-width={EW} stroke-linejoin="round" />
		<ellipse cx="652" cy="90" rx="13" ry="6" transform="rotate(-32 652 90)" fill={WF.warm} opacity="0.24" />
		<ellipse cx="614" cy="101" rx="11" ry="3.5" transform="rotate(-6 614 101)" fill={WF.warm} opacity="0.22" />
		<ellipse cx="676" cy="84" rx="8" ry="5" transform="rotate(-20 676 84)" fill={WF.warm} opacity="0.16" />
		<path d="M640 120 Q632 122 628 118 M612 113 Q604 112 600 113" fill="none" stroke={shadeCol(SKIN)} stroke-width="1.6" stroke-linecap="round" opacity="0.55" />
		<g fill="none" stroke={shadeCol(SKIN)} stroke-width="1.1" stroke-linecap="round" opacity="0.8">
			<path d="M584 101 Q588 104 592 102" /><path d="M583 107 Q587 110 592 108" /><path d="M586 113 Q589 115 593 113" />
		</g>
	</g>

	<!-- the film grade over the picture: teal tone + darker corners (sparks and CLANG! stay bright on top) -->
	<rect x="-360" width="1160" height="230" fill="rgba(30,90,105,0.38)" style:mix-blend-mode="soft-light" />
	<rect x="-360" width="1160" height="230" fill={url('vignette')} />

	<!-- sparks + CLANG! on each hit -->
	<g class="gs-sparks" transform="translate(522 137)">
		{#each SPARKS as s, i (i)}
			<line x1={s.x * 0.35} y1={s.y * 0.35} x2={s.x} y2={s.y} stroke={i % 2 ? WF.sparkNew : WF.sparkOld} stroke-width="2" stroke-linecap="square" />
		{/each}
	</g>
	<text class="gs-clang" x="500" y="64" font-family={CLANG_FONT} font-size="22" font-weight="800" letter-spacing="1.5" fill={url('clang')} stroke="rgba(28,8,2,0.85)" stroke-width="3" stroke-linejoin="round" paint-order="stroke" transform="rotate(-8 500 64)">CLANG!</text>
</svg>

<style>
	.gs {
		display: block;
		width: 100%;
		height: 100%;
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

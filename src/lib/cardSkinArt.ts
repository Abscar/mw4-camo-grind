/**
 * Drawings for the weapon-card looks the user can pick in the theme menu (Abscar only, 2026-11-28,
 * the user: "lägg ut så att man kan välja vilka vapenkort man ska ha … ghillie, terminator, ammolåda
 * … mer detaljer o skuggor"). Pure, deterministic SVG strings (seeded randomness), our own drawings.
 *
 * - GHILLIE: a seamless 360 × 360 moss-poncho tile (three depths of leaf blades with drop shadows,
 *   burlap strands, a net, weed leaves and buds), wrapped at the edges so it tiles without seams.
 * - CRATE: a seamless 400 × 448 tile of four weathered planks (stitched wood grain, knots, scratches)
 *   + four steel corner brackets. The per-class stencil is drawn by CardSkinDeco.
 * - skull(): the red-chrome endoskeleton skull the Terminator look shows in each card's corner.
 * - weedLeaf(): the seven-finger leaf (ghillie tile + the bigger leaves CardSkinDeco puts in a corner).
 */

/** Seeded random 0–1 (Park–Miller), so every load draws the same tile. */
export function seeded(seed: number): () => number {
	let s = seed % 2147483647 || 1;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const f1 = (n: number) => n.toFixed(1);

/** A seven-finger cannabis leaf around 0,0 pointing up (~50 units tall), with veins and a light edge. */
export function weedLeaf(fill: string, vein: string, light = 'rgb(255 255 220 / 0.18)'): string {
	const fingers: [number, number][] = [
		[0, 1],
		[-27, 0.82],
		[27, 0.82],
		[-56, 0.62],
		[56, 0.62],
		[-92, 0.38],
		[92, 0.38]
	];
	let s = '';
	for (const [a, l] of fingers) {
		const L = 48 * l;
		// a serrated finger: zig-zag edges between the base and the tip
		const teeth = 6;
		let right = '';
		let left = '';
		for (let i = 1; i <= teeth; i++) {
			const t = i / (teeth + 1);
			const w = L * 0.15 * Math.sin(Math.PI * Math.min(1, t * 1.15));
			right += ` L${f1(w + L * 0.025)} ${f1(-L * t + L * 0.03)} L${f1(w * 0.82)} ${f1(-L * t)}`;
			left = ` L${f1(-w * 0.82)} ${f1(-L * t)} L${f1(-w - L * 0.025)} ${f1(-L * t + L * 0.03)}` + left;
		}
		s += `<g transform="rotate(${a})"><path d="M0 0${right} L0 ${f1(-L)}${left} Z" fill="${fill}"/>`;
		s += `<path d="M0 -1 L0 ${f1(-L * 0.93)}" stroke="${vein}" stroke-width="1.1" fill="none"/>`;
		s += `<path d="M${f1(L * 0.04)} ${f1(-L * 0.2)} Q${f1(L * 0.12)} ${f1(-L * 0.5)} ${f1(L * 0.02)} ${f1(-L * 0.85)}" stroke="${light}" stroke-width="1" fill="none"/>`;
		for (const t of [0.3, 0.5, 0.7])
			s += `<path d="M0 ${f1(-L * t)} l${f1(L * 0.09)} ${f1(-L * 0.08)} M0 ${f1(-L * t)} l${f1(-L * 0.09)} ${f1(-L * 0.08)}" stroke="${vein}" stroke-width="0.6" fill="none"/>`;
		s += '</g>';
	}
	return s + `<path d="M0 0 L0 16" stroke="${vein}" stroke-width="2.2" stroke-linecap="round"/>`;
}

/** A sticky bud with orange hairs and a few white trichomes. */
function bud(): string {
	const hairs = [
		[-3, -7],
		[3, -3],
		[-3, 2],
		[3, 6],
		[0, -10],
		[-4, 8],
		[4, -8]
	]
		.map(([x, y]) => `<path d="M${x} ${y} q2 -1 3 -3" stroke="#e08a2e" stroke-width="1.1" fill="none" stroke-linecap="round"/>`)
		.join('');
	return `<ellipse rx="8" ry="12" fill="#6e9a36"/><ellipse rx="5" ry="9" cx="-2" cy="-1" fill="#8cbc48"/><ellipse rx="2.5" ry="5" cx="-3" cy="-3" fill="#b2d870" opacity=".7"/>${hairs}<circle cx="2" cy="-4" r="1" fill="#f4f4dc"/><circle cx="-3" cy="2" r="1" fill="#f4f4dc"/><circle cx="1" cy="5" r=".8" fill="#f4f4dc"/>`;
}

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

// ---------------------------------------------------------------- ghillie

export const GHILLIE_SIZE = 360;

function ghillieSvg(): string {
	const T = GHILLIE_SIZE;
	const r = seeded(4207);
	/** One shape drawn again on the far side when it sits near an edge, so the tile has no seams. */
	const wrap = (x: number, y: number, m: number, draw: (x: number, y: number) => string) => {
		let s = '';
		for (const dx of [-T, 0, T])
			for (const dy of [-T, 0, T]) {
				const X = x + dx;
				const Y = y + dy;
				if (X > -m && X < T + m && Y > -m && Y < T + m) s += draw(X, Y);
			}
		return s;
	};
	const blades = (n: number, colors: string[], min: number, span: number) => {
		let s = '';
		for (let i = 0; i < n; i++) {
			const x = r() * T;
			const y = r() * T;
			// mostly hanging down-left, like a poncho's strips, some across
			const a = 8 + r() * 34 + (r() < 0.22 ? 70 : 0);
			const k = min + r() * span;
			const c = colors[Math.floor(r() * colors.length)];
			s += wrap(x, y, 30, (X, Y) => `<use href="#b" fill="${c}" transform="translate(${f1(X)} ${f1(Y)}) rotate(${a.toFixed(0)}) scale(${k.toFixed(2)} ${(k * (0.9 + r() * 0.5)).toFixed(2)})"/>`);
		}
		return s;
	};
	let strands = '';
	for (let i = 0; i < 46; i++) {
		const x = r() * T;
		const y = r() * T;
		const dx = (r() - 0.5) * 34;
		const dy = 26 + r() * 40;
		const c = r() < 0.5 ? '#a08e58' : '#77693c';
		const w = (1 + r() * 1.3).toFixed(1);
		const bend = (dx / 2 + (r() - 0.5) * 16).toFixed(0);
		strands += wrap(x, y, 70, (X, Y) => `<path d="M${f1(X)} ${f1(Y)} q${bend} ${(dy / 2).toFixed(0)} ${dx.toFixed(0)} ${dy.toFixed(0)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`);
	}
	const leaves = (
		[
			[70, 110, -22, 0.9, '#2f5a1c', '#1b360f', 0.75],
			[200, 250, 38, 0.8, '#2b501a', '#18300d', 0.7],
			[300, 60, 18, 1.0, '#4f8a2c', '#264a12', 1],
			[120, 300, -40, 0.95, '#5a9a32', '#2c5616', 1],
			[255, 170, 64, 0.72, '#4a7f2a', '#22420f', 1],
			[25, 225, 12, 0.8, '#447a26', '#213e10', 1]
		] as const
	)
		.map(([x, y, a, k, fill, vein, o]) =>
			wrap(x, y, 50, (X, Y) => `<g transform="translate(${X} ${Y}) rotate(${a}) scale(${k})" opacity="${o}">${weedLeaf(fill, vein)}</g>`)
		)
		.join('');
	const buds = [
		[90, 40],
		[230, 120],
		[320, 300],
		[170, 200],
		[30, 330]
	]
		.map(([x, y]) => wrap(x, y, 16, (X, Y) => `<g transform="translate(${X} ${Y}) rotate(${(r() * 40 - 20).toFixed(0)})">${bud()}</g>`))
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}">
<defs>
<g id="b"><path d="M0 -14 C4.6 -8 4.6 8 0 15 C-4.6 8 -4.6 -8 0 -14Z"/><path d="M0 -12 V13" stroke="#000" stroke-opacity=".25" stroke-width=".8"/><path d="M-1.6 -9 C-2.6 -3 -2.4 4 -1 10" stroke="#fff" stroke-opacity=".08" stroke-width="1" fill="none"/></g>
<filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="1.2" dy="2.4" stdDeviation="1.3" flood-color="#030701" flood-opacity=".75"/></filter>
<filter id="s2" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="2" dy="3.5" stdDeviation="2.2" flood-color="#000" flood-opacity=".7"/></filter>
<pattern id="m" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H15M0 0V15" stroke="#0c1407" stroke-width="1.8" opacity=".6"/></pattern>
</defs>
<rect width="${T}" height="${T}" fill="#152110"/>
${blades(210, ['#16240d', '#1b2c10', '#203413', '#1a2a0e', '#24331a', '#2a3416'], 0.75, 0.5)}
<rect width="${T}" height="${T}" fill="url(#m)"/>
<g filter="url(#s)">${blades(190, ['#2a4019', '#344f1f', '#3f5f25', '#2f4a1c', '#3a3a1c', '#4a4f22', '#36481c'], 0.85, 0.55)}</g>
<g opacity=".8">${strands}</g>
<g filter="url(#s2)">${leaves}</g>
<g filter="url(#s)">${blades(120, ['#4b6e2b', '#587d31', '#6a8a3a', '#5f7a2e', '#7a8a3e', '#506a28'], 0.8, 0.5)}</g>
<g filter="url(#s2)">${buds}</g>
</svg>`;
}

// ---------------------------------------------------------------- crate

export const CRATE_W = 400;
export const CRATE_H = 448;

function crateSvg(): string {
	const W = CRATE_W;
	const r = seeded(762);
	const tones = ['#7c5631', '#6c4827', '#835c32', '#73502c'];
	let s = '';
	for (let i = 0; i < 4; i++) {
		const y = i * 112;
		const h = 108;
		s += `<rect y="${y}" width="${W}" height="${h}" fill="${tones[i]}"/>`;
		s += `<rect y="${y}" width="${W}" height="${h}" filter="url(#g${i % 2})" opacity=".62"/>`;
		// rounded plank edges: light lip on top, shade at the bottom
		s += `<rect y="${y}" width="${W}" height="${h}" fill="url(#pe)"/>`;
		for (let k = 0; k < 2; k++) {
			const kx = 40 + r() * (W - 80);
			const ky = y + 22 + r() * 62;
			const rx = 7 + r() * 6;
			s += `<ellipse cx="${f1(kx)}" cy="${f1(ky)}" rx="${f1(rx * 2.4)}" ry="${f1(rx * 0.9)}" fill="none" stroke="#3a2410" stroke-width="1" opacity=".45"/>`;
			s += `<ellipse cx="${f1(kx)}" cy="${f1(ky)}" rx="${f1(rx)}" ry="${f1(rx * 0.55)}" fill="#3e2611" opacity=".85"/>`;
			s += `<ellipse cx="${f1(kx)}" cy="${f1(ky)}" rx="${f1(rx * 0.45)}" ry="${f1(rx * 0.26)}" fill="#1e1206"/>`;
			s += `<ellipse cx="${f1(kx - 1)}" cy="${f1(ky - 1.5)}" rx="${f1(rx * 0.7)}" ry="${f1(rx * 0.2)}" fill="#fff" opacity=".07"/>`;
		}
		// the gap between planks, with a soft shadow under the plank above
		s += `<rect y="${y + h}" width="${W}" height="4" fill="#0e0803"/><rect y="${y + h + 4}" width="${W}" height="5" fill="#000" opacity=".22"/>`;
	}
	for (let i = 0; i < 46; i++) {
		const x = 10 + r() * (W - 20);
		const y = 6 + r() * (CRATE_H - 12);
		const l = 8 + r() * 34;
		const a = ((r() - 0.5) * 50 * Math.PI) / 180;
		const ex = f1(x + l * Math.cos(a));
		const ey = f1(y + l * Math.sin(a));
		s += `<path d="M${f1(x)} ${f1(y + 0.8)} L${ex} ${f1(+ey + 0.8)}" stroke="#1a0e05" stroke-width="1" opacity=".4"/>`;
		s += `<path d="M${f1(x)} ${f1(y)} L${ex} ${ey}" stroke="#ecd0a0" stroke-width=".8" opacity="${(0.18 + r() * 0.3).toFixed(2)}"/>`;
	}
	s += `<ellipse cx="80" cy="70" rx="46" ry="24" fill="url(#burn)"/><ellipse cx="320" cy="380" rx="40" ry="20" fill="url(#burn)"/><ellipse cx="250" cy="200" rx="26" ry="12" fill="url(#burn)" opacity=".7"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${CRATE_H}" viewBox="0 0 ${W} ${CRATE_H}">
<defs>
<filter id="g0" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.005 0.17" numOctaves="4" seed="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .02  0 0 0 2.4 -1"/></filter>
<filter id="g1" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0045 0.2" numOctaves="4" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .02  0 0 0 2.4 -1"/></filter>
<linearGradient id="pe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2b0" stop-opacity=".16"/><stop offset=".06" stop-color="#ffe2b0" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
<radialGradient id="burn"><stop offset="0" stop-color="#140a04" stop-opacity=".6"/><stop offset="1" stop-color="#140a04" stop-opacity="0"/></radialGradient>
</defs>${s}</svg>`;
}

/** A steel corner bracket (top-left shape), turned for the other three corners. */
function cornerSvg(turn: 0 | 90 | 180 | 270): string {
	const rivet = (x: number, y: number) =>
		`<circle cx="${x}" cy="${y + 0.8}" r="3.2" fill="#000" opacity=".5"/><circle cx="${x}" cy="${y}" r="3" fill="#575c62"/><circle cx="${x - 0.8}" cy="${y - 0.8}" r="1.2" fill="#d8dde2"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs>
<linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9aa0a6"/><stop offset=".45" stop-color="#565b61"/><stop offset="1" stop-color="#2a2e32"/></linearGradient>
<filter id="d" x="-20%" y="-20%" width="160%" height="160%"><feDropShadow dx="2" dy="3" stdDeviation="2" flood-opacity=".7"/></filter></defs>
<g transform="rotate(${turn} 32 32)"><g filter="url(#d)"><path d="M0 0 H56 V15 H15 V56 H0Z" fill="url(#st)" stroke="#111" stroke-width="1.2"/></g>
<path d="M1.5 1.5 H54.5 M1.5 1.5 V54.5" stroke="#fff" stroke-opacity=".32" stroke-width="1.2"/>
<path d="M20 8 l7 3 l-4 2.5Z M6 26 l3 6 l-2.4 1Z" fill="#7a3a14" opacity=".75"/>
${rivet(8, 8)}${rivet(34, 8)}${rivet(48, 8)}${rivet(8, 34)}${rivet(8, 48)}</g></svg>`;
}

// ---------------------------------------------------------------- terminator skull

/**
 * The endoskeleton skull in red chrome (viewBox 0 0 200 240), eyes in `.cd-eye` (they pulse) and a
 * HUD target bracket on its left eye. Ids are scoped by `u` (several cards draw it at once).
 */
export function skull(u: string): string {
	const tooth = (x: number, y: number, h: number) =>
		`<rect x="${x}" y="${y}" width="5.4" height="${h}" rx="1.2" fill="url(#${u}t)" stroke="#2a0606" stroke-width=".6"/>`;
	let teeth = '';
	for (let i = 0; i < 10; i++) teeth += tooth(70 + i * 6, 152, 12) + tooth(70 + i * 6, 166, 11);
	let ribs = '';
	for (let i = 0; i < 6; i++) ribs += `<rect x="90" y="${200 + i * 8}" width="20" height="4" rx="1.4" fill="url(#${u}c)" stroke="#1a0404" stroke-width=".5"/>`;
	return `<defs>
<linearGradient id="${u}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0d8"/><stop offset=".3" stop-color="#a8483e"/><stop offset=".52" stop-color="#ffb4a4"/><stop offset=".78" stop-color="#3e100c"/><stop offset="1" stop-color="#b85a4e"/></linearGradient>
<linearGradient id="${u}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8665a"/><stop offset="1" stop-color="#3a0e0a"/></linearGradient>
<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2ee"/><stop offset="1" stop-color="#b87a72"/></linearGradient>
<radialGradient id="${u}g"><stop offset="0" stop-color="#ffd0a0"/><stop offset=".25" stop-color="#ff3a1a"/><stop offset=".6" stop-color="#ff1000" stop-opacity=".45"/><stop offset="1" stop-color="#ff0000" stop-opacity="0"/></radialGradient>
<filter id="${u}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="5" stdDeviation="4" flood-color="#000" flood-opacity=".8"/></filter>
</defs>
<g filter="url(#${u}s)">
<path d="M28 98 C22 36 60 6 100 6 C140 6 178 36 172 98 L166 128 C162 140 154 146 146 148 L54 148 C46 146 38 140 34 128Z" fill="url(#${u}c)" stroke="#220606" stroke-width="2"/>
<path d="M44 46 C66 20 134 20 156 46" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M100 8 V66 M66 18 L72 62 M134 18 L128 62 M40 70 C56 62 70 64 76 72 M160 70 C144 62 130 64 124 72" stroke="#3a0c08" stroke-width="1.5" fill="none"/>
<path d="M112 22 l6 14 l-5 8 l7 12" stroke="#1a0404" stroke-width="1.2" fill="none" opacity=".8"/>
<path d="M30 96 L44 92 L44 118 L34 122Z M170 96 L156 92 L156 118 L166 122Z" fill="url(#${u}d)" stroke="#220606"/>
<path d="M34 92 C52 76 84 78 98 92 C112 78 148 76 166 92 L162 104 L38 104Z" fill="url(#${u}d)" stroke="#1a0404" stroke-width="1.6"/>
<ellipse cx="72" cy="114" rx="20" ry="14" fill="#0a0101"/><ellipse cx="128" cy="114" rx="20" ry="14" fill="#0a0101"/>
<g class="cd-eye"><circle cx="72" cy="114" r="18" fill="url(#${u}g)"/><circle cx="128" cy="114" r="18" fill="url(#${u}g)"/>
<circle cx="72" cy="114" r="5.2" fill="#ff2a12"/><circle cx="128" cy="114" r="5.2" fill="#ff2a12"/>
<circle cx="72" cy="114" r="2" fill="#fff4cc"/><circle cx="128" cy="114" r="2" fill="#fff4cc"/></g>
<path d="M94 132 L100 118 L106 132 L103 142 L97 142Z" fill="#0a0101"/>
<path d="M36 126 L52 148 L56 176 L40 168Z M164 126 L148 148 L144 176 L160 168Z" fill="url(#${u}d)" stroke="#1a0404"/>
<rect x="26" y="134" width="9" height="52" rx="4" fill="url(#${u}c)" stroke="#1a0404"/><rect x="165" y="134" width="9" height="52" rx="4" fill="url(#${u}c)" stroke="#1a0404"/>
<rect x="27.5" y="158" width="6" height="26" fill="#d89a90"/><rect x="166.5" y="158" width="6" height="26" fill="#d89a90"/>
<path d="M56 150 L144 150 L140 188 C130 202 70 202 60 188Z" fill="url(#${u}c)" stroke="#1a0404" stroke-width="1.6"/>
${teeth}
<rect x="76" y="196" width="10" height="44" fill="url(#${u}c)" stroke="#1a0404"/><rect x="114" y="196" width="10" height="44" fill="url(#${u}c)" stroke="#1a0404"/>
<rect x="92" y="198" width="16" height="42" rx="2" fill="#4a1410" stroke="#1a0404"/>${ribs}
</g>
<g fill="none" stroke="#ff4a36" stroke-width="1.6"><path d="M50 100 V92 H58 M86 92 H94 V100 M94 128 V136 H86 M58 136 H50 V128"/></g>
<circle cx="72" cy="114" r="32" fill="none" stroke="#ff4a36" stroke-width=".9" stroke-dasharray="3 5"/>
<path d="M40 114 H10 L0 124" fill="none" stroke="#ff4a36" stroke-width="1"/>`;
}

// ---------------------------------------------------------------- lazily built CSS images

let cache: Record<string, string> | null = null;
/** The CSS custom properties the card looks read (built once, only when a look needs them). */
export function cardSkinVars(): Record<string, string> {
	if (cache) return cache;
	cache = {
		'--card-ghillie': svgUrl(ghillieSvg()),
		'--card-crate': svgUrl(crateSvg()),
		'--card-crate-tl': svgUrl(cornerSvg(0)),
		'--card-crate-tr': svgUrl(cornerSvg(90)),
		'--card-crate-br': svgUrl(cornerSvg(180)),
		'--card-crate-bl': svgUrl(cornerSvg(270))
	};
	return cache;
}

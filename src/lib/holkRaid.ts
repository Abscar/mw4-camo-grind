/**
 * Operation Holk's finale (mayhem/holkQuest.ts, 2026-11-29, the user: when the holk is finally rolled and lit, "så
 * bara invaderas hela hemsidan med poliser överallt"). The game closes and police storm the whole site: blue lights
 * round the edges, tape across the screen, a car skidding in, a helicopter with a searchlight, officers running in
 * from both sides and a megaphone. "Run!" (or Esc, or 30 s) and they scatter. All drawings are our own inline SVG.
 * Plain DOM on <body>, so it outlives the game; it cleans up after itself. A quiet siren unless the game is muted.
 */

const ROOT = 'holk-raid';
const LINES = [
	'THIS IS THE POLICE. STEP AWAY FROM THE HOLK.',
	'WE KNOW IT WAS ABSCAR.',
	'THE WHOLE SQUAD IS UNDER ARREST.',
	'DA JEEVEN, WE SEE YOU IN THE JACKET.',
	'THE PIZZA BOX IS EVIDENCE NOW.',
	'OPERATION HOLK: BUSTED.'
];

const COP = (vest: string) => `<svg viewBox="0 0 40 84" width="40" height="84" aria-hidden="true">
<ellipse cx="20" cy="82" rx="13" ry="2.5" fill="rgba(0,0,0,.35)"/>
<rect x="12" y="52" width="7" height="27" rx="2" fill="#141a2c"/><rect x="21" y="52" width="7" height="27" rx="2" fill="#141a2c"/>
<rect x="10" y="77" width="10" height="5" rx="2" fill="#07090f"/><rect x="20" y="77" width="10" height="5" rx="2" fill="#07090f"/>
<rect x="9" y="25" width="22" height="30" rx="5" fill="#1d2a4a"/>
<rect x="10" y="27" width="20" height="23" rx="4" fill="${vest}"/>
<rect x="10" y="37" width="20" height="3" fill="#e9eef5"/><rect x="10" y="44" width="20" height="2" fill="#e9eef5"/>
<text x="20" y="35" font-size="5" font-weight="900" text-anchor="middle" fill="#13203e" font-family="Arial,sans-serif">POLICE</text>
<rect class="hr-arm" x="28" y="27" width="6" height="20" rx="3" fill="#1d2a4a"/><rect x="6" y="27" width="6" height="20" rx="3" fill="#1d2a4a"/>
<circle cx="20" cy="16" r="8" fill="#f0c9a2"/>
<rect x="13" y="14" width="14" height="3.4" rx="1.5" fill="#0b0d12"/>
<path d="M10 11 Q20 2 30 11 L31 13 H9 Z" fill="#131c33"/><rect x="8" y="11" width="24" height="3" rx="1" fill="#0d1426"/>
<circle cx="20" cy="8.6" r="1.8" fill="#f1c84a"/>
<path d="M16 21 Q20 23 24 21" stroke="#7a3a2a" stroke-width="1" fill="none"/>
</svg>`;

const CAR = `<svg viewBox="0 0 220 80" width="220" height="80" aria-hidden="true">
<ellipse cx="110" cy="74" rx="100" ry="5" fill="rgba(0,0,0,.4)"/>
<path d="M14 58 Q12 40 30 38 L62 36 L84 16 H150 L176 36 L200 40 Q212 44 210 58 Z" fill="#f2f4f7"/>
<path d="M88 20 H146 L166 36 H72 Z" fill="#2a3a52"/><rect x="117" y="20" width="4" height="16" fill="#f2f4f7"/>
<g fill="#1d4fd0"><rect x="16" y="46" width="12" height="8"/><rect x="40" y="46" width="12" height="8"/><rect x="64" y="46" width="12" height="8"/><rect x="88" y="46" width="12" height="8"/><rect x="112" y="46" width="12" height="8"/><rect x="136" y="46" width="12" height="8"/><rect x="160" y="46" width="12" height="8"/><rect x="184" y="46" width="12" height="8"/></g>
<g fill="#f2d21b"><rect x="28" y="46" width="12" height="8"/><rect x="52" y="46" width="12" height="8"/><rect x="76" y="46" width="12" height="8"/><rect x="100" y="46" width="12" height="8"/><rect x="124" y="46" width="12" height="8"/><rect x="148" y="46" width="12" height="8"/><rect x="172" y="46" width="12" height="8"/><rect x="196" y="46" width="10" height="8"/></g>
<text x="128" y="44" font-size="9" font-weight="900" fill="#1d4fd0" text-anchor="middle" font-family="Arial,sans-serif">POLICE</text>
<rect class="hr-bar-r" x="100" y="9" width="17" height="7" rx="2" fill="#ff2a2a"/><rect class="hr-bar-b" x="119" y="9" width="17" height="7" rx="2" fill="#2a6bff"/>
<circle cx="56" cy="62" r="12" fill="#10131a"/><circle cx="56" cy="62" r="5" fill="#9aa3ad"/>
<circle cx="168" cy="62" r="12" fill="#10131a"/><circle cx="168" cy="62" r="5" fill="#9aa3ad"/>
<rect x="204" y="44" width="6" height="5" rx="1" fill="#fff6c2"/>
</svg>`;

const HELI = `<svg viewBox="0 0 160 60" width="160" height="60" aria-hidden="true">
<rect class="hr-rotor" x="10" y="2" width="140" height="3" rx="1.5" fill="#20262f"/>
<rect x="78" y="4" width="4" height="10" fill="#20262f"/>
<path d="M50 14 H112 Q132 16 132 32 Q130 44 110 44 H64 Q48 44 46 30 Z" fill="#1d2a4a"/>
<path d="M110 18 Q128 20 128 32 H104 Z" fill="#8fc4ff" opacity=".7"/>
<path d="M50 24 L6 20 L6 28 L48 32 Z" fill="#1d2a4a"/><rect x="2" y="14" width="6" height="18" rx="2" fill="#1d2a4a"/>
<text x="84" y="34" font-size="9" font-weight="900" fill="#f2d21b" text-anchor="middle" font-family="Arial,sans-serif">POLICE</text>
<rect x="60" y="48" width="56" height="3" rx="1.5" fill="#20262f"/><rect x="70" y="44" width="3" height="5" fill="#20262f"/><rect x="102" y="44" width="3" height="5" fill="#20262f"/>
</svg>`;

const CSS = `
.${ROOT}{position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden;font-family:system-ui,sans-serif;animation:hr-in .4s ease-out both}
.${ROOT}.out{animation:hr-out .9s ease-in 1.2s both}
.hr-glow{position:absolute;inset:0;box-shadow:inset 0 0 90px 24px rgba(255,30,30,.55);animation:hr-glow 1s steps(1) infinite}
.hr-tape{position:absolute;left:-10%;width:120%;height:34px;background:repeating-linear-gradient(90deg,#f2d21b 0 230px,#f2d21b 230px 260px);color:#111;font:900 15px/34px Arial,sans-serif;letter-spacing:.18em;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.45);overflow:hidden}
.hr-tape span{display:inline-block;animation:hr-slide 14s linear infinite}
.hr-tape.a{top:18%;transform:rotate(-6deg) scaleX(0);transform-origin:left;animation:hr-tape .5s ease-out .3s forwards}
.hr-tape.b{bottom:22%;transform:rotate(4deg) scaleX(0);transform-origin:right;animation:hr-tape2 .5s ease-out .6s forwards}
.hr-mega{position:absolute;left:50%;top:max(12px,4vh);transform:translateX(-50%);width:min(92vw,560px);background:#0d1426;color:#fff;border:3px solid #f2d21b;border-radius:14px;padding:12px 16px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)}
.hr-mega b{display:block;font:900 clamp(18px,5vw,30px)/1.1 Arial,sans-serif;letter-spacing:.06em;color:#f2d21b}
.hr-mega p{margin:6px 0 10px;font-weight:800;font-size:clamp(13px,3.6vw,17px);min-height:2.4em}
.hr-run{pointer-events:auto;min-height:44px;min-width:44px;padding:0 22px;border:0;border-radius:999px;background:#ff3b30;color:#fff;font:900 16px Arial,sans-serif;letter-spacing:.06em;cursor:pointer;box-shadow:0 4px 0 #8a140e}
.hr-run:active{transform:translateY(2px);box-shadow:0 2px 0 #8a140e}
.hr-cop{position:absolute;left:0;top:0;width:40px;height:84px;transform:translate(var(--fx),var(--y));animation:hr-cop 1.1s cubic-bezier(.2,.8,.3,1) var(--d) forwards}
.hr-cop>svg{display:block;animation:hr-bob .5s ease-in-out infinite alternate;transform:scaleX(var(--s))}
.hr-cop .hr-arm{transform-origin:31px 29px;animation:hr-point 1.4s ease-in-out infinite alternate}
.${ROOT}.out .hr-cop{animation:hr-flee .9s ease-in var(--d2) forwards;transform:translate(var(--tx),var(--y))}
.hr-car{position:absolute;bottom:4vh;left:0;transform:translateX(-260px);animation:hr-car 1.4s cubic-bezier(.2,.9,.25,1) .2s forwards}
.hr-car .hr-bar-r{animation:hr-blink .5s steps(1) infinite}.hr-car .hr-bar-b{animation:hr-blink .5s steps(1) .25s infinite}
.${ROOT}.out .hr-car{animation:hr-car-go 1.2s ease-in forwards;transform:translateX(var(--cx))}
.hr-heli{position:absolute;top:calc(max(12px,4vh) + 150px);left:0;transform:translateX(110vw);animation:hr-heli 2.4s ease-out .4s forwards}
.hr-heli .hr-rotor{transform-origin:80px 3px;animation:hr-rotor .12s linear infinite}
.hr-beam{position:absolute;top:56px;left:60px;width:260px;height:70vh;background:linear-gradient(rgba(255,250,210,.35),rgba(255,250,210,0));clip-path:polygon(45% 0,55% 0,100% 100%,0 100%);transform-origin:50% 0;animation:hr-sweep 3.2s ease-in-out infinite alternate;margin-left:-110px}
@keyframes hr-in{from{opacity:0}}
@keyframes hr-out{to{opacity:0}}
@keyframes hr-glow{0%{box-shadow:inset 0 0 90px 24px rgba(255,30,30,.55)}50%{box-shadow:inset 0 0 90px 24px rgba(40,100,255,.6)}}
@keyframes hr-tape{to{transform:rotate(-6deg) scaleX(1)}}
@keyframes hr-tape2{to{transform:rotate(4deg) scaleX(1)}}
@keyframes hr-slide{to{transform:translateX(-50%)}}
@keyframes hr-cop{to{transform:translate(var(--tx),var(--y))}}
@keyframes hr-flee{to{transform:translate(var(--ox),var(--y))}}
@keyframes hr-bob{to{translate:0 -3px}}
@keyframes hr-point{from{rotate:-10deg}to{rotate:-70deg}}
@keyframes hr-car{to{transform:translateX(var(--cx))}}
@keyframes hr-car-go{to{transform:translateX(120vw)}}
@keyframes hr-blink{50%{opacity:.15}}
@keyframes hr-heli{to{transform:translateX(var(--hx))}}
@keyframes hr-rotor{50%{transform:scaleX(.15)}}
@keyframes hr-sweep{from{rotate:-24deg}to{rotate:24deg}}
@media (prefers-reduced-motion:reduce){
.${ROOT} *,.${ROOT}{animation-duration:.01s!important;animation-iteration-count:1!important;animation-delay:0s!important}
.hr-glow{box-shadow:inset 50px 0 90px -20px rgba(255,30,30,.5),inset -50px 0 90px -20px rgba(40,100,255,.5)}
}`;

let active: (() => void) | null = null;

/** a quiet wailing siren (Web Audio), unless the game is muted; returns stop() */
export function startSiren(): () => void {
	try {
		const saved = JSON.parse(localStorage.getItem('mw4-camo-grind:mayhem') ?? '{}') as { mute?: boolean };
		if (saved.mute) return () => {};
	} catch {
		/* no storage: play it */
	}
	try {
		const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!A) return () => {};
		const ac = new A();
		const o = ac.createOscillator();
		const lfo = ac.createOscillator();
		const depth = ac.createGain();
		const g = ac.createGain();
		o.type = 'sawtooth';
		o.frequency.value = 760;
		lfo.frequency.value = 0.55;
		depth.gain.value = 260;
		lfo.connect(depth).connect(o.frequency);
		g.gain.setValueAtTime(0, ac.currentTime);
		g.gain.linearRampToValueAtTime(0.045, ac.currentTime + 0.6);
		const lp = ac.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.value = 1800;
		o.connect(lp).connect(g).connect(ac.destination);
		o.start();
		lfo.start();
		return () => {
			try {
				g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.8);
				window.setTimeout(() => void ac.close().catch(() => {}), 1000);
			} catch {
				/* already closed */
			}
		};
	} catch {
		return () => {};
	}
}

/** police everywhere on the site (a siren already wailing can be handed over); resolves when they're gone */
export function startRaid(siren: (() => void) | null = null): Promise<void> {
	if (typeof document === 'undefined' || active) {
		siren?.();
		return Promise.resolve();
	}
	return new Promise((done) => {
		const root = document.createElement('div');
		root.className = ROOT;
		root.setAttribute('role', 'alertdialog');
		root.setAttribute('aria-label', 'Police raid');
		const style = document.createElement('style');
		style.textContent = CSS;
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const n = vw < 600 ? 9 : 16;
		let cops = '';
		for (let i = 0; i < n; i++) {
			const fromLeft = i % 2 === 0;
			// spread out evenly (golden-ratio steps), so they don't line up in columns
			const tx = Math.round((((i * 0.618 + 0.11) % 1) * (vw - 48)) + 4);
			const y = Math.round(vh * 0.32 + (((i * 0.382 + 0.27) % 1) * (vh * 0.62 - 84)));
			const fx = fromLeft ? -60 : vw + 20;
			const vest = i % 3 === 0 ? '#f2d21b' : '#d7ff3a';
			cops += `<div class="hr-cop" style="--fx:${fx}px;--tx:${tx}px;--ox:${fromLeft ? vw + 60 : -80}px;--y:${y}px;--d:${(0.5 + i * 0.16).toFixed(2)}s;--d2:${(i * 0.04).toFixed(2)}s;--s:${tx < vw / 2 ? 1 : -1}">${COP(vest)}</div>`;
		}
		root.innerHTML = `<div class="hr-glow"></div>
<div class="hr-heli" style="--hx:${Math.round(vw * 0.58)}px">${HELI}<div class="hr-beam"></div></div>
<div class="hr-tape a"><span>${'POLICE LINE · DO NOT CROSS · '.repeat(12)}</span></div>
<div class="hr-tape b"><span>${'POLICE LINE · DO NOT CROSS · '.repeat(12)}</span></div>
${cops}
<div class="hr-car" style="--cx:${Math.round(Math.max(8, vw * 0.5 - 110))}px">${CAR}</div>
<div class="hr-mega"><b>📢 POLICE!</b><p aria-live="assertive">${LINES[0]}</p><button type="button" class="hr-run">RUN! 🏃</button></div>`;
		root.prepend(style);
		document.body.appendChild(root);
		const stopSiren = siren ?? startSiren();
		const line = root.querySelector('.hr-mega p')!;
		let li = 0;
		const talk = window.setInterval(() => {
			li = (li + 1) % LINES.length;
			line.textContent = LINES[li];
		}, 3200);
		const btn = root.querySelector<HTMLButtonElement>('.hr-run')!;
		btn.focus({ preventScroll: true });
		let over = false;
		const end = () => {
			if (over) return;
			over = true;
			clearInterval(talk);
			clearTimeout(auto);
			window.removeEventListener('keydown', key);
			stopSiren();
			line.textContent = 'GET BACK HERE!';
			btn.remove();
			root.classList.add('out');
			window.setTimeout(() => {
				root.remove();
				active = null;
				done();
			}, 2200);
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === 'Escape') end();
		};
		btn.addEventListener('click', end);
		window.addEventListener('keydown', key);
		const auto = window.setTimeout(end, 30000);
		active = end;
	});
}

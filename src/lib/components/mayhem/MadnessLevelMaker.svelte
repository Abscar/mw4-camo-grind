<!--
	Abscars Madness: the Level maker (2026-12-02, the user: "kan vi göra en 'Level maker' där jag själv kan sitta och göra
	banor till spelet … hur banorna ser ut, vad som finns på dom etc o sen kan du och gpt göra själva utseendejobbet?").
	The War room's drawing board (HQ station `maker`). levelMaker.ts = the rules and the storage; this is the board:
	the level drawn by the game's own renderer (render.ts, the real look of its theme) with outlines over every piece,
	the tools down the side, the options for the tool / the picked piece along the bottom, My levels, Test play (the
	page plays it, `onplay`) and "Send to Claude" (a file in Downloads that a Claude session turns into a real level).
	Everything is kept as you go (no save button). Uses the shared menu skin (madness-ui.css).
-->
<script lang="ts" module>
	/** the level that was open when the board closed (a test run comes back to it) */
	let lastOpen = '';
	let lastView = { x: 0, z: 0 };
</script>

<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Mayhem, VW, VH, H as WORLD_H } from '#lib/mayhem/engine.ts';
	import { filmGrade, render } from '#lib/mayhem/render.ts';
	import { FLOOR, type Level } from '#lib/mayhem/levels.ts';
	import {
		BRUSH,
		ENEMY_KINDS,
		GUN_KINDS,
		KEY_COLOURS,
		MAKER_THEMES,
		MAX_W,
		MIN_TOP,
		MIN_W,
		TOOLS,
		TOOL_BY_ID,
		blankLevel,
		boxOf,
		cleanLevel,
		dropMade,
		fileName,
		levelFile,
		move,
		newId,
		pick,
		place,
		playable,
		problems,
		readLevelFile,
		readMade,
		remove,
		resize,
		setBest,
		snap,
		upsert,
		writeMade,
		type Brush,
		type MadeSave,
		type Ref,
		type Tool
	} from '#lib/mayhem/levelMaker.ts';

	let {
		op = 'abscar',
		run = null,
		onplay,
		onclose
	}: {
		op?: string;
		/** the test run that just ended (the page hands it back once) */
		run?: { id: string; time: number; won: boolean } | null;
		onplay: (l: Level) => void;
		onclose: () => void;
	} = $props();

	// ---------- words ----------
	const T = {
		title: 'Level maker',
		kicker: 'War room · Drawing board',
		back: 'Back',
		myLevels: 'My levels',
		newLevel: 'New level',
		play: 'Test play',
		send: 'Send to Claude',
		undo: 'Undo',
		redo: 'Redo',
		name: 'Name',
		theme: 'Look',
		width: 'Length',
		height: 'Height',
		hint: 'Card text',
		hintPh: 'A line under the name on the level card',
		saved: 'Saved',
		look: 'Real look',
		zoomIn: 'Zoom in',
		zoomOut: 'Zoom out',
		del: 'Delete',
		tools: 'Tools',
		groups: { edit: 'Edit', build: 'Build', flow: 'Route', enemies: 'Enemies', stuff: 'Loot', danger: 'Danger' },
		tool: {
			select: 'Pick & move',
			erase: 'Eraser',
			ground: 'Ground',
			pit: 'Pit',
			platform: 'Platform',
			wall: 'Wall / box',
			mover: 'Moving platform',
			crumble: 'Rotten plank',
			belt: 'Conveyor belt',
			pad: 'Jump pad',
			door: 'Door',
			key: 'Key card',
			switch: 'Switch',
			cracked: 'Cracked wall',
			gate: 'Room gate',
			checkpoint: 'Checkpoint',
			start: 'Start',
			exit: 'Exit',
			enemy: 'Enemy',
			gun: 'Gun',
			burger: 'Burger',
			crate: 'Crate',
			barrel: 'Red barrel',
			spikes: 'Spikes',
			laser: 'Laser gate',
			crusher: 'Press'
		} as Record<Tool, string>,
		how: {
			select: 'Click a thing to pick it, drag to move it. Drag empty space to scroll. Delete removes the picked thing.',
			erase: 'Click a thing to take it away.',
			ground: 'Drag along the floor to fill in ground.',
			pit: 'Drag along the floor to dig a pit.',
			platform: 'Drag sideways where the platform should be (a click makes a short one).',
			wall: 'Drag a box: a wall, a pillar or a crate stack you can stand on.',
			mover: 'Drag where it starts. Set how far and how fast it goes below.',
			crumble: 'Drag a plank that gives way when you stand on it.',
			belt: 'Drag a belt on the floor or up high.',
			pad: 'Click where a jump pad should throw you up.',
			door: 'Click to put a door from floor to ceiling. Pick what opens it below.',
			key: 'Click to put a key card (opens doors of its colour).',
			switch: 'Click to put a switch. Pick it after and link the doors and lasers it opens.',
			cracked: 'Click: a wall you break with an explosion.',
			gate: 'Click: a glowing doorway into a random fight room.',
			checkpoint: 'Click: you come back here when you die.',
			start: 'Click where you start.',
			exit: 'Click where the EXIT stands.',
			enemy: 'Click to put an enemy. Pick the kind and its area below.',
			gun: 'Click to drop a gun of the kind below.',
			burger: 'Click to drop a burger (heals).',
			crate: 'Click to drop a crate (you can push it and stand on it).',
			barrel: 'Click to drop a red barrel (goes boom).',
			spikes: 'Drag a strip of spikes.',
			laser: 'Click to put a laser gate (a switch can turn it off).',
			crusher: 'Drag where a press slams down.'
		} as Record<Tool, string>,
		enemy: { random: 'Grunt', sweat: 'Sweat', shotty: 'Shotgun', camper: 'Camper', jugg: 'Juggernaut', zombie: 'Zombie' } as Record<string, string>,
		gun: { pistol: 'Pistol', smg: 'SMG', ar: 'Rifle', shotgun: 'Shotgun', lmg: 'LMG', marksman: 'Marksman', sniper: 'Sniper', launcher: 'Launcher' } as Record<string, string>,
		key: { red: 'Red', blue: 'Blue', yellow: 'Yellow' } as Record<string, string>,
		themes: { office: 'Office', diner: 'Diner', warehouse: 'Warehouse', tower: 'Tower', depths: 'Depths', factory: 'Factory', docks: 'Docks' } as Record<string, string>,
		area: 'Area',
		areaHelp: 'Doors set to "Kill all in area" open when every enemy with the same letter is down.',
		lock: 'Opens by',
		locks: { kill: 'Kill all in area', key: 'Key card', switch: 'Switch', none: 'Nothing (open)' },
		speed: 'Speed',
		dir: 'Direction',
		left: '← Left',
		right: 'Right →',
		power: 'Power',
		blink: 'Blinks by itself',
		far: 'Moves',
		up: 'Up / down',
		time: 'Round trip',
		link: 'Link doors & lasers',
		linking: 'Click doors, lasers and cracked walls this switch opens. Click here again when done.',
		opens: (n: number) => (n ? `Opens ${n} thing${n === 1 ? '' : 's'}` : 'Opens nothing yet'),
		w: 'Width',
		h: 'Height',
		problems: {
			noGroundStart: 'The start is over a pit.',
			noGroundExit: 'The EXIT is over a pit.',
			exitBeforeStart: 'The EXIT is to the left of the start.',
			tooClose: 'The EXIT is right next to the start.',
			switchOpensNothing: (a?: string) => `Switch ${a} opens nothing.`,
			keyNoDoor: (a?: string) => `The ${a} key card has no door.`,
			doorNoKey: (a?: string) => `A ${a} door has no key card.`,
			zoneEmpty: (a?: string) => `A door waits for area ${a?.toUpperCase()}, but no enemy is in it.`
		} as Record<string, string | ((a?: string) => string)>,
		list: {
			empty: 'No levels yet. Make your first one!',
			open: 'Open',
			play: 'Play',
			del: 'Delete',
			sure: 'Delete for good?',
			yes: 'Yes, delete',
			no: 'Keep it',
			best: (t: number) => `Best ${t.toFixed(2)} s`,
			never: 'Not cleared yet',
			load: 'Load a level file',
			copy: 'Copy',
			bad: 'That file is not a level.'
		},
		cleared: (t: number) => `Cleared in ${t.toFixed(2)} s!`,
		notCleared: 'Not cleared this time. Fix it up and try again.',
		sent: (f: string) => `Saved as "${f}" in your Downloads folder. Tell Claude: "lägg in min bana" and it becomes a real level with GPT art.`,
		copyName: (n: string) => `${n} (copy)`
	};

	// ---------- the levels ----------
	const store = () => {
		try {
			return localStorage;
		} catch {
			return null;
		}
	};
	let made = $state.raw<MadeSave>({ v: 1, list: [] });
	let level = $state.raw<Level>(blankLevel());
	let past = $state.raw<Level[]>([]);
	let future = $state.raw<Level[]>([]);
	let savedTick = $state(0);
	let saveTimer = 0;
	let toast = $state('');
	let toastTimer = 0;
	function say(t: string, ms = 4200) {
		toast = t;
		clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => (toast = ''), ms);
	}

	function keep() {
		clearTimeout(saveTimer);
		saveTimer = window.setTimeout(() => {
			made = upsert(made, level);
			if (writeMade(store(), made)) savedTick++;
		}, 350);
	}
	function flush() {
		clearTimeout(saveTimer);
		made = upsert(made, level);
		writeMade(store(), made);
	}
	/** a change to the level (undo-able) */
	function edit(n: Level) {
		if (n === level) return;
		past = [...past.slice(-79), level];
		future = [];
		level = n;
		keep();
		redraw(true);
	}
	function undo() {
		const p = past[past.length - 1];
		if (!p) return;
		past = past.slice(0, -1);
		future = [...future, level];
		level = p;
		sel = null;
		keep();
		redraw(true);
	}
	function redo() {
		const f = future[future.length - 1];
		if (!f) return;
		future = future.slice(0, -1);
		past = [...past, level];
		level = f;
		sel = null;
		keep();
		redraw(true);
	}
	function openLevel(l: Level) {
		if (l.id !== level.id) flush();
		level = l;
		past = [];
		future = [];
		sel = null;
		lastOpen = l.id;
		camX = Math.max(0, l.start - 200);
		showList = false;
		redraw(true);
	}
	function newLevel() {
		flush();
		const l = blankLevel(newId(), `Level ${made.list.length + 1}`);
		openLevel(l);
		made = upsert(made, l);
		writeMade(store(), made);
	}
	function copyLevel(l: Level) {
		const c = { ...JSON.parse(JSON.stringify(l)), id: newId(), name: T.copyName(l.name).slice(0, 40) } as Level;
		made = upsert(made, c);
		writeMade(store(), made);
	}
	let askDel = $state('');
	function delLevel(id: string) {
		made = dropMade(made, id);
		writeMade(store(), made);
		askDel = '';
		if (level.id === id) {
			const next = made.list[0]?.level;
			if (next) openLevel(next);
			else newLevel();
			showList = true;
		}
	}

	// ---------- tools ----------
	let tool = $state<Tool>('select');
	let brush = $state<Brush>({ ...BRUSH });
	let sel = $state<Ref | null>(null);
	let linking = $state(false);
	const issues = $derived(problems(level));
	const selBox = $derived(sel ? boxOf(level, sel) : null);
	const groups = ['edit', 'build', 'flow', 'enemies', 'stuff', 'danger'] as const;
	const DEFAULT_W: Partial<Record<Tool, number>> = { platform: 160, mover: 120, crumble: 100, belt: 200, spikes: 80, crusher: 80, ground: 100, pit: 100 };

	function setTool(t: Tool) {
		tool = t;
		linking = false;
		if (t !== 'select') sel = null;
	}

	// ---------- the view ----------
	let wrap: HTMLDivElement | undefined = $state();
	let cv: HTMLCanvasElement | undefined = $state();
	let cw = $state(800);
	let ch = $state(400);
	let dpr = 1;
	/** world x at the left edge, world units → css px */
	let camX = $state(lastView.x);
	let zoom = $state(lastView.z || 0);
	let realLook = $state(true);
	const top = $derived(Math.min(0, level.top ?? 0));
	/** the world shown top to bottom: from the level's top to a little under the floor */
	const viewTop = $derived(top - 20);
	const viewH = $derived(WORLD_H + 10 - viewTop);
	const fitZ = $derived(ch / viewH);
	const z = $derived(zoom > 0 ? zoom : fitZ);
	const maxCam = $derived(Math.max(0, level.w + 80 - cw / z));
	$effect(() => {
		if (camX > maxCam) camX = maxCam;
		if (camX < -40) camX = -40;
	});
	const toWX = (px: number) => camX + px / z;
	const toWY = (py: number) => viewTop + py / z;

	// the game's own renderer draws the level, one VW × VH window at a time, kept until the level or the zoom changes
	let game: Mayhem | null = null;
	let tiles = new Map<string, HTMLCanvasElement>();
	let tileZ = 0;
	let builtFor = '';
	let lookBroken = false;
	function buildGame() {
		const key = JSON.stringify(level);
		if (key === builtFor && game) return;
		builtFor = key;
		tiles = new Map();
		try {
			game = new Mayhem(level.id, undefined, [], 7, null, playable(level));
			game.popups = [];
			lookBroken = false;
		} catch {
			game = null;
			lookBroken = true;
		}
	}
	function tile(tx: number, ty: number): HTMLCanvasElement | null {
		if (!game) return null;
		const s = z * dpr;
		if (s !== tileZ) {
			tiles = new Map();
			tileZ = s;
		}
		const k = `${tx},${ty}`;
		let c = tiles.get(k);
		if (c) return c;
		c = document.createElement('canvas');
		c.width = Math.ceil(VW * s);
		c.height = Math.ceil(VH * s);
		const x = c.getContext('2d');
		if (!x) return null;
		game.cam.x = tx;
		game.cam.y = ty;
		game.shake = 0;
		try {
			render(x, game, { op, scale: s, pw: c.width, ph: c.height, gun: null, shake: false, bare: true });
		} catch {
			lookBroken = true;
			return null;
		}
		tiles.set(k, c);
		return c;
	}

	let raf = 0;
	let rebuildTimer = 0;
	function redraw(changed = false) {
		if (changed) {
			clearTimeout(rebuildTimer);
			// while dragging the look follows a moment later; the outlines move at once
			rebuildTimer = window.setTimeout(() => {
				buildGame();
				queue();
			}, drag ? 400 : 60);
		}
		queue();
	}
	function queue() {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(paint);
	}

	const COL: Record<string, string> = {
		build: '#e8b84a',
		flow: '#6fc4cf',
		enemies: '#e8483a',
		stuff: '#9fd06a',
		danger: '#e8893a',
		start: '#9fd06a',
		exit: '#ffd34e'
	};
	const LIST_GROUP: Record<string, string> = {
		platforms: 'build',
		movers: 'build',
		crumbles: 'build',
		belts: 'build',
		pads: 'build',
		blocks: 'build',
		keys: 'flow',
		switches: 'flow',
		checkpoints: 'flow',
		enemies: 'enemies',
		guns: 'stuff',
		burgers: 'stuff',
		crates: 'stuff',
		barrels: 'stuff',
		spikes: 'danger',
		lasers: 'danger',
		crushers: 'danger',
		start: 'start',
		exit: 'exit'
	};
	function groupOf(ref: Ref): string {
		if (ref.list === 'blocks') {
			const b = level.blocks[ref.i];
			if (b && b.kind !== 'wall' && b.kind !== 'shelf') return 'flow';
		}
		return LIST_GROUP[ref.list] ?? 'build';
	}
	function allRefs(): Ref[] {
		const out: Ref[] = [];
		const L = level as unknown as Record<string, unknown[]>;
		for (const list of ['platforms', 'movers', 'crumbles', 'belts', 'blocks', 'crushers', 'lasers', 'spikes', 'pads', 'crates', 'barrels', 'guns', 'burgers', 'keys', 'switches', 'checkpoints', 'enemies'] as const)
			for (let i = 0; i < (L[list]?.length ?? 0); i++) out.push({ list, i });
		out.push({ list: 'start', i: 0 }, { list: 'exit', i: 0 });
		return out;
	}
	const same = (a: Ref | null, b: Ref | null) => !!a && !!b && a.list === b.list && a.i === b.i;

	function paint() {
		const c = cv?.getContext('2d');
		if (!c || !cv) return;
		const W = Math.round(cw * dpr);
		const Hh = Math.round(ch * dpr);
		if (cv.width !== W || cv.height !== Hh) {
			cv.width = W;
			cv.height = Hh;
		}
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.fillStyle = '#0b0c0a';
		c.fillRect(0, 0, W, Hh);
		const s = z * dpr;
		// the level's real look
		if (realLook && !lookBroken) {
			if (!game) buildGame();
			const x0 = Math.floor(Math.max(0, camX) / VW) * VW;
			const x1 = Math.min(level.w, camX + cw / z);
			// windows from the bottom of the world up to the level's top
			const ys: number[] = [];
			for (let ty = WORLD_H - VH; ty + VH > viewTop; ty -= VH) ys.push(ty);
			for (let tx = x0; tx < x1; tx += VW)
				for (const ty of ys) {
					const t = tile(tx, ty);
					if (t) c.drawImage(t, Math.round((tx - camX) * s), Math.round((ty - viewTop) * s));
				}
			// the film's colour grade + vignette once over the whole board (the windows are drawn bare)
			c.setTransform(1, 0, 0, 1, 0, 0);
			filmGrade(c, W, Hh, false);
		}
		c.setTransform(s, 0, 0, s, -camX * s, -viewTop * s);
		// outside the level: dimmed
		c.fillStyle = 'rgb(0 0 0 / 0.6)';
		c.fillRect(-200, viewTop - 50, 200, viewH + 100);
		c.fillRect(level.w, viewTop - 50, cw / z + 200, viewH + 100);
		// the schematic (always when the real look is off; the grid lines + floor line always)
		if (!realLook || lookBroken) {
			c.fillStyle = '#1a1b17';
			c.fillRect(0, viewTop, level.w, viewH);
			c.fillStyle = '#3a3a2e';
			for (const [a, b] of level.ground) c.fillRect(a, FLOOR, b - a, WORLD_H - FLOOR + 20);
		}
		// the grid every 100
		c.lineWidth = 1 / s;
		c.strokeStyle = 'rgb(255 236 204 / 0.06)';
		c.beginPath();
		for (let gx = Math.floor(camX / 100) * 100; gx < camX + cw / z; gx += 100) {
			c.moveTo(gx, viewTop);
			c.lineTo(gx, viewTop + viewH);
		}
		for (let gy = Math.ceil(viewTop / 100) * 100; gy < viewTop + viewH; gy += 100) {
			c.moveTo(camX, gy);
			c.lineTo(camX + cw / z, gy);
		}
		c.stroke();
		// pits: a red dashed line along the floor where there's no ground
		c.strokeStyle = 'rgb(232 72 58 / 0.85)';
		c.lineWidth = 3 / s;
		c.setLineDash([8 / s, 6 / s]);
		let gx = 0;
		const gr = [...level.ground].sort((a, b) => a[0] - b[0]);
		c.beginPath();
		for (const [a, b] of gr) {
			if (a > gx) {
				c.moveTo(gx, FLOOR + 2);
				c.lineTo(a, FLOOR + 2);
			}
			gx = Math.max(gx, b);
		}
		if (gx < level.w) {
			c.moveTo(gx, FLOOR + 2);
			c.lineTo(level.w, FLOOR + 2);
		}
		c.stroke();
		c.setLineDash([]);
		// every piece's outline (the picked one bright, with its name)
		const solid = !realLook || lookBroken;
		for (const r of allRefs()) {
			const b = boxOf(level, r);
			if (!b) continue;
			const col = COL[groupOf(r)];
			const on = same(r, sel) || (linking && isLinked(r));
			if (solid) {
				c.fillStyle = col + '55';
				c.fillRect(b.x, b.y, b.w, b.h);
			}
			c.strokeStyle = on ? '#fff' : col + (solid ? 'cc' : '88');
			c.lineWidth = (on ? 2.5 : 1.25) / s;
			c.strokeRect(b.x, b.y, b.w, b.h);
			if (solid || on || r.list === 'start' || r.list === 'exit') label(c, r, b, col, s);
		}
		// switch links: dashed lines to what it opens
		const linkSw = sel?.list === 'switches' ? level.switches[sel.i] : null;
		if (linkSw) {
			c.strokeStyle = 'rgb(111 196 207 / 0.9)';
			c.lineWidth = 2 / s;
			c.setLineDash([6 / s, 5 / s]);
			for (const id of linkSw.opens) {
				const t = level.blocks.find((x) => x.id === id) ?? level.lasers.find((x) => x.id === id);
				if (!t) continue;
				const tx = t.x + ('w' in t ? t.w / 2 : 0);
				c.beginPath();
				c.moveTo(linkSw.x, linkSw.y - 20);
				c.lineTo(tx, FLOOR - 60);
				c.stroke();
			}
			c.setLineDash([]);
		}
		// what is being drawn right now
		if (ghost) {
			c.fillStyle = 'rgb(255 211 78 / 0.25)';
			c.strokeStyle = '#ffd34e';
			c.lineWidth = 2 / s;
			c.fillRect(ghost.x, ghost.y, ghost.w, ghost.h);
			c.strokeRect(ghost.x, ghost.y, ghost.w, ghost.h);
		}
		// the hover crosshair (snapped)
		if (hover && tool !== 'select' && tool !== 'erase') {
			c.strokeStyle = 'rgb(255 236 204 / 0.5)';
			c.lineWidth = 1 / s;
			c.beginPath();
			c.moveTo(hover.x, viewTop);
			c.lineTo(hover.x, viewTop + viewH);
			c.stroke();
		}
	}
	function label(c: CanvasRenderingContext2D, r: Ref, b: { x: number; y: number; w: number; h: number }, col: string, s: number) {
		const t = nameOf(r);
		if (!t) return;
		c.save();
		c.setTransform(1, 0, 0, 1, 0, 0);
		const px = (b.x - camX) * s;
		const py = (b.y - viewTop) * s - 4 * dpr;
		c.font = `600 ${11 * dpr}px Bahnschrift, 'Segoe UI', sans-serif`;
		const w = c.measureText(t).width + 8 * dpr;
		c.fillStyle = 'rgb(10 10 8 / 0.82)';
		c.fillRect(px, py - 14 * dpr, w, 15 * dpr);
		c.fillStyle = col;
		c.fillText(t, px + 4 * dpr, py - 3 * dpr);
		c.restore();
	}
	function nameOf(r: Ref): string {
		switch (r.list) {
			case 'start':
				return 'START';
			case 'exit':
				return 'EXIT';
			case 'enemies': {
				const e = level.enemies[r.i];
				return `${T.enemy[e.kind] ?? e.kind}${e.zone ? ` · ${e.zone.toUpperCase()}` : ''}`;
			}
			case 'guns':
				return T.gun[level.guns[r.i].kind] ?? '';
			case 'keys':
				return `${T.key[level.keys[r.i].colour]} key`;
			case 'switches':
				return `Switch ${level.switches[r.i].id}`;
			case 'blocks': {
				const b = level.blocks[r.i];
				if (b.kind === 'door') {
					const l = b.lock;
					return `Door${l ? ('kill' in l ? ` · ${l.kill.toUpperCase()}` : 'key' in l ? ` · ${T.key[l.key]}` : ` · ${l.sw}`) : ''}`;
				}
				return b.kind === 'cracked' ? 'Cracked' : b.kind === 'gate' ? 'Gate' : '';
			}
			case 'checkpoints':
				return 'Checkpoint';
			case 'lasers':
				return `Laser ${level.lasers[r.i].id}`;
			default:
				return '';
		}
	}

	// ---------- the mouse ----------
	let drag: null | { kind: 'pan'; px: number; cam: number } | { kind: 'move'; ref: Ref; wx: number; wy: number; base: Level; moved: boolean } | { kind: 'draw'; wx: number; wy: number } = null;
	let ghost = $state<{ x: number; y: number; w: number; h: number } | null>(null);
	let hover = $state<{ x: number; y: number } | null>(null);
	function local(e: PointerEvent) {
		const r = cv!.getBoundingClientRect();
		return { px: e.clientX - r.left, py: e.clientY - r.top };
	}
	function isLinked(r: Ref) {
		const sw = sel?.list === 'switches' ? level.switches[sel.i] : null;
		if (!sw) return false;
		const id = r.list === 'blocks' ? level.blocks[r.i]?.id : r.list === 'lasers' ? level.lasers[r.i]?.id : null;
		return !!id && sw.opens.includes(id);
	}
	function down(e: PointerEvent) {
		if (!cv) return;
		cv.setPointerCapture(e.pointerId);
		const { px, py } = local(e);
		const wx = toWX(px);
		const wy = toWY(py);
		// right / middle button: scroll
		if (e.button === 1 || e.button === 2) {
			drag = { kind: 'pan', px, cam: camX };
			return;
		}
		if (linking && sel?.list === 'switches') {
			const r = pick(level, wx, wy);
			const id = r?.list === 'blocks' ? level.blocks[r.i].id : r?.list === 'lasers' ? level.lasers[r.i].id : null;
			if (id && r && (r.list === 'lasers' || level.blocks[r.i].kind !== 'wall')) {
				const n = JSON.parse(JSON.stringify(level)) as Level;
				const sw = n.switches[sel.i];
				sw.opens = sw.opens.includes(id) ? sw.opens.filter((x) => x !== id) : [...sw.opens, id];
				// a door this switch opens is a switch door
				const d = n.blocks.find((b) => b.id === id);
				if (d?.kind === 'door' && sw.opens.includes(id)) d.lock = { sw: sw.id };
				edit(n);
			}
			return;
		}
		const def = TOOL_BY_ID.get(tool)!;
		if (tool === 'select') {
			const r = pick(level, wx, wy);
			sel = r;
			if (r) drag = { kind: 'move', ref: r, wx, wy, base: level, moved: false };
			else drag = { kind: 'pan', px, cam: camX };
			queue();
			return;
		}
		if (tool === 'erase') {
			const r = pick(level, wx, wy);
			if (r) edit(remove(level, r));
			return;
		}
		if (def.use === 'click') {
			const r = place(level, tool, brush, wx, wy);
			edit(r.l);
			sel = r.ref;
			return;
		}
		drag = { kind: 'draw', wx, wy };
		ghostFor(wx, wy, wx, wy);
	}
	function ghostFor(x0: number, y0: number, x1: number, y1: number) {
		const a = snap(Math.min(x0, x1));
		const b = snap(Math.max(x0, x1));
		const w = Math.max(10, b - a);
		const def = TOOL_BY_ID.get(tool)!;
		if (def.use === 'drag-box') {
			const t = snap(Math.min(y0, y1));
			ghost = { x: a, y: t, w, h: Math.max(20, snap(Math.max(y0, y1)) - t) };
		} else if (def.use === 'drag-x') ghost = { x: a, y: FLOOR - 6, w, h: 12 };
		else ghost = { x: a, y: snap(y0) - 4, w, h: 16 };
		queue();
	}
	function moveP(e: PointerEvent) {
		if (!cv) return;
		const { px, py } = local(e);
		const wx = toWX(px);
		const wy = toWY(py);
		hover = { x: snap(wx), y: snap(wy) };
		if (!drag) {
			queue();
			return;
		}
		if (drag.kind === 'pan') {
			camX = Math.max(-40, Math.min(maxCam, drag.cam - (px - drag.px) / z));
			queue();
		} else if (drag.kind === 'move') {
			const dx = wx - drag.wx;
			const dy = wy - drag.wy;
			if (!drag.moved && Math.abs(dx) * z < 4 && Math.abs(dy) * z < 4) return;
			drag.moved = true;
			level = move(drag.base, drag.ref, dx, dy);
			redraw(true);
		} else if (drag.kind === 'draw') ghostFor(drag.wx, drag.wy, wx, wy);
	}
	function upP(e: PointerEvent) {
		if (!drag || !cv) return;
		const d = drag;
		drag = null;
		if (d.kind === 'move' && d.moved) {
			const n = level;
			level = d.base;
			edit(n);
		} else if (d.kind === 'draw') {
			const { px, py } = local(e);
			let wx = toWX(px);
			const wy = toWY(py);
			const def = TOOL_BY_ID.get(tool)!;
			if (Math.abs(wx - d.wx) * z < 8) wx = d.wx + (DEFAULT_W[tool] ?? 100);
			const y1 = def.use === 'drag-box' && Math.abs(wy - d.wy) * z < 8 ? FLOOR : wy;
			const y0 = def.use === 'drag-box' && Math.abs(wy - d.wy) * z < 8 ? d.wy : d.wy;
			const r = place(level, tool, brush, d.wx, y0, wx, y1);
			ghost = null;
			edit(r.l);
			sel = r.ref;
		}
		queue();
	}
	function wheel(e: WheelEvent) {
		e.preventDefault();
		if (e.ctrlKey) {
			const { px } = { px: e.clientX - cv!.getBoundingClientRect().left };
			const wx = toWX(px);
			setZoom(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), wx, px);
			return;
		}
		const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
		camX = Math.max(-40, Math.min(maxCam, camX + d / z));
		queue();
	}
	function setZoom(nz: number, wx = camX + cw / z / 2, px = cw / 2) {
		const zz = Math.max(fitZ * 0.35, Math.min(fitZ * 3, nz));
		zoom = Math.abs(zz - fitZ) < 0.01 ? 0 : zz;
		camX = wx - px / zz;
		queue();
	}

	// ---------- the picked piece's settings ----------
	function patch(f: (n: Level) => void) {
		const n = JSON.parse(JSON.stringify(level)) as Level;
		f(n);
		edit(cleanLevel(n) ?? n);
	}
	const selItem = $derived.by(() => {
		if (!sel || sel.list === 'start' || sel.list === 'exit') return null;
		return ((level as unknown as Record<string, unknown[]>)[sel.list]?.[sel.i] ?? null) as Record<string, unknown> | null;
	});
	function delSel() {
		if (!sel) return;
		edit(remove(level, sel));
		sel = null;
		linking = false;
	}
	const zones = ['a', 'b', 'c', 'd', 'e'];

	// ---------- the level's settings ----------
	function setName(v: string) {
		edit({ ...level, name: v.slice(0, 40) || 'My level' });
	}
	function setW(v: number) {
		edit(resize(level, v));
	}
	function setTop(v: number) {
		const t = Math.max(MIN_TOP, Math.min(0, snap(v)));
		const n = { ...level } as Level;
		if (t < 0) n.top = t;
		else delete n.top;
		edit(cleanLevel(n) ?? n);
	}

	// ---------- My levels, files ----------
	let showList = $state(false);
	let fileIn: HTMLInputElement | undefined = $state();
	function sendToClaude() {
		flush();
		const f = levelFile(level);
		const name = fileName(level);
		try {
			const url = URL.createObjectURL(new Blob([JSON.stringify(f, null, '\t')], { type: 'application/json' }));
			const a = document.createElement('a');
			a.href = url;
			a.download = name;
			document.body.append(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 4000);
			say(T.sent(name), 9000);
		} catch {
			say('Could not save the file.');
		}
	}
	async function loadFile(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		(e.currentTarget as HTMLInputElement).value = '';
		if (!f) return;
		const l = readLevelFile(await f.text());
		if (!l) return say(T.list.bad);
		// a file might be a level that's already here: keep both (the file as a fresh copy)
		const mine = made.list.some((x) => x.level.id === l.id) ? { ...l, id: newId() } : l;
		made = upsert(made, mine);
		writeMade(store(), made);
		openLevel(mine);
	}
	function play() {
		flush();
		lastOpen = level.id;
		lastView = { x: camX, z: zoom };
		onplay(playable(level));
	}

	// ---------- keys ----------
	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
		if (e.code === 'Escape') {
			e.stopPropagation();
			e.preventDefault();
			if (askDel) askDel = '';
			else if (showList && made.list.length) showList = false;
			else if (linking) linking = false;
			else if (sel) sel = null;
			else close();
			queue();
			return;
		}
		if (typing) {
			e.stopPropagation();
			return;
		}
		e.stopPropagation();
		if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
			e.preventDefault();
			if (e.shiftKey) redo();
			else undo();
		} else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
			e.preventDefault();
			redo();
		} else if ((e.code === 'Delete' || e.code === 'Backspace') && sel) {
			e.preventDefault();
			delSel();
		} else if (sel && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
			e.preventDefault();
			const st = e.shiftKey ? 50 : 10;
			const dx = e.code === 'ArrowLeft' ? -st : e.code === 'ArrowRight' ? st : 0;
			const dy = e.code === 'ArrowUp' ? -st : e.code === 'ArrowDown' ? st : 0;
			edit(move(level, sel, dx, dy));
		} else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
			e.preventDefault();
			camX = Math.max(-40, Math.min(maxCam, camX + (e.code === 'ArrowLeft' ? -1 : 1) * (cw / z) * 0.25));
			queue();
		}
	}
	function close() {
		flush();
		lastOpen = level.id;
		lastView = { x: camX, z: zoom };
		onclose();
	}

	let root: HTMLDivElement | undefined = $state();
	onMount(() => {
		dpr = Math.min(2, window.devicePixelRatio || 1);
		made = readMade(store());
		if (run) made = run.won ? setBest(made, run.id, run.time) : made;
		if (run?.won) writeMade(store(), made);
		const open = made.list.find((e) => e.level.id === (run?.id || lastOpen))?.level ?? made.list[0]?.level;
		if (open) {
			level = open;
			camX = run || lastOpen === open.id ? lastView.x : Math.max(0, open.start - 200);
		} else {
			level = blankLevel(newId(), 'Level 1');
			made = upsert(made, level);
			writeMade(store(), made);
		}
		if (run) say(run.won ? T.cleared(run.time) : T.notCleared, 6000);
		lastOpen = level.id;
		const ro = new ResizeObserver(() => {
			if (!wrap) return;
			cw = wrap.clientWidth;
			ch = wrap.clientHeight;
			tiles = new Map();
			queue();
		});
		if (wrap) ro.observe(wrap);
		tick().then(() => {
			root?.focus();
			buildGame();
			queue();
		});
		return () => {
			ro.disconnect();
			cancelAnimationFrame(raf);
			clearTimeout(rebuildTimer);
			clearTimeout(toastTimer);
			flush();
		};
	});
	$effect(() => {
		void realLook;
		queue();
	});
	const bestOf = $derived(made.list.find((e) => e.level.id === level.id)?.best ?? 0);
	const counts = $derived({ enemies: level.enemies.length, burgers: level.burgers.length, guns: level.guns.length });
	const minimap = $derived({ left: (Math.max(0, camX) / level.w) * 100, width: Math.min(100, (cw / z / level.w) * 100) });
	function miniJump(e: PointerEvent) {
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const f = (e.clientX - r.left) / r.width;
		camX = Math.max(-40, Math.min(maxCam, f * level.w - cw / z / 2));
		queue();
	}
</script>

<div class="lm" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.title} onkeydown={key}>
	<header class="lm-top">
		<div class="lm-title">
			<small>{T.kicker}</small>
			<b class="font-head">{T.title}</b>
		</div>
		<label class="lm-field lm-name">
			<span>{T.name}</span>
			<input type="text" maxlength="40" value={level.name} onchange={(e) => setName(e.currentTarget.value)} />
		</label>
		<div class="lm-actions">
			<button type="button" class="mh-btn sm" onclick={undo} disabled={!past.length} title="Ctrl+Z" aria-label={T.undo}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			<button type="button" class="mh-btn sm" onclick={redo} disabled={!future.length} title="Ctrl+Y" aria-label={T.redo}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 7 5 5-5 5M20 12H9a5 5 0 0 0 0 10h3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			<button type="button" class="mh-btn" onclick={() => (showList = true)}>{T.myLevels} <span class="lm-count num">{made.list.length}</span></button>
			<button type="button" class="mh-btn" onclick={sendToClaude}>{T.send}</button>
			<button type="button" class="mh-btn primary" onclick={play}>▶ {T.play}</button>
			<button type="button" class="mh-btn" onclick={close}><span aria-hidden="true">←</span> {T.back}</button>
		</div>
	</header>

	<div class="lm-main">
		<nav class="lm-tools" aria-label={T.tools}>
			{#each groups as g (g)}
				<p class="lm-g">{T.groups[g]}</p>
				<div class="lm-gt">
					{#each TOOLS.filter((t) => t.group === g) as t (t.id)}
						<button type="button" class="lm-tool" class:on={tool === t.id} data-g={g} aria-pressed={tool === t.id} onclick={() => setTool(t.id)} title={T.how[t.id]}>
							<span class="lm-dot" aria-hidden="true"></span>{T.tool[t.id]}
						</button>
					{/each}
				</div>
			{/each}
		</nav>

		<div class="lm-stage">
			<div class="lm-view" bind:this={wrap}>
				<canvas
					bind:this={cv}
					style:width="{cw}px"
					style:height="{ch}px"
					class:pan={tool === 'select'}
					onpointerdown={down}
					onpointermove={moveP}
					onpointerup={upP}
					onpointercancel={upP}
					onpointerleave={() => ((hover = null), queue())}
					onwheel={wheel}
					oncontextmenu={(e) => e.preventDefault()}
				></canvas>
				<div class="lm-zoom">
					<button type="button" class="mh-btn sm" onclick={() => setZoom(z / 1.25)} aria-label={T.zoomOut}>−</button>
					<button type="button" class="mh-btn sm" onclick={() => setZoom(z * 1.25)} aria-label={T.zoomIn}>+</button>
					<label class="lm-look"><input type="checkbox" bind:checked={realLook} /> {T.look}</label>
				</div>
				{#if savedTick}<span class="lm-saved" aria-live="polite">{#key savedTick}<i>✓ {T.saved}</i>{/key}</span>{/if}
				{#if toast}<p class="lm-toast" role="status">{toast}</p>{/if}
			</div>
			<!-- the whole level in a strip: click to jump there -->
			<div class="lm-mini" role="presentation" onpointerdown={miniJump}>
				{#each level.ground as [a, b], i (i)}
					<span class="gr" style:left="{(a / level.w) * 100}%" style:width="{((b - a) / level.w) * 100}%"></span>
				{/each}
				{#each level.enemies as e, i (i)}<span class="en" style:left="{(e.x / level.w) * 100}%"></span>{/each}
				<span class="st" style:left="{(level.start / level.w) * 100}%"></span>
				<span class="ex" style:left="{(level.exit / level.w) * 100}%"></span>
				<span class="win" style:left="{minimap.left}%" style:width="{minimap.width}%"></span>
			</div>

			<div class="lm-bottom">
				{#if linking && sel?.list === 'switches'}
					<p class="lm-how hot">{T.linking}</p>
					<button type="button" class="mh-btn sm primary" onclick={() => (linking = false)}>✓</button>
				{:else if sel && (selItem || sel.list === 'start' || sel.list === 'exit')}
					<!-- the picked piece -->
					<b class="lm-selname">{sel.list === 'start' ? 'START' : sel.list === 'exit' ? 'EXIT' : nameOf(sel) || T.tool[({ platforms: 'platform', movers: 'mover', crumbles: 'crumble', belts: 'belt', pads: 'pad', blocks: 'wall', crates: 'crate', barrels: 'barrel', burgers: 'burger', spikes: 'spikes', crushers: 'crusher' } as Record<string, Tool>)[sel.list] ?? 'select']}</b>
					{#if sel.list === 'enemies' && selItem}
						<div class="lm-chips">
							{#each ENEMY_KINDS as k (k)}<button type="button" class="lm-chip" class:on={selItem.kind === k} onclick={() => patch((n) => (n.enemies[sel!.i].kind = k))}>{T.enemy[k]}</button>{/each}
						</div>
						<div class="lm-chips" title={T.areaHelp}>
							<span class="lm-k">{T.area}</span>
							{#each zones as zn (zn)}<button type="button" class="lm-chip" class:on={selItem.zone === zn} onclick={() => patch((n) => (n.enemies[sel!.i].zone = zn))}>{zn.toUpperCase()}</button>{/each}
							<button type="button" class="lm-chip" class:on={!selItem.zone} onclick={() => patch((n) => delete n.enemies[sel!.i].zone)}>–</button>
						</div>
					{:else if sel.list === 'guns' && selItem}
						<div class="lm-chips">
							{#each GUN_KINDS as k (k)}<button type="button" class="lm-chip" class:on={selItem.kind === k} onclick={() => patch((n) => (n.guns[sel!.i].kind = k))}>{T.gun[k]}</button>{/each}
						</div>
					{:else if sel.list === 'keys' && selItem}
						<div class="lm-chips">
							{#each KEY_COLOURS as k (k)}<button type="button" class="lm-chip key" data-k={k} class:on={selItem.colour === k} onclick={() => patch((n) => (n.keys[sel!.i].colour = k))}>{T.key[k]}</button>{/each}
						</div>
					{:else if sel.list === 'blocks' && selItem?.kind === 'door'}
						{@const lk = selItem.lock as Record<string, string> | undefined}
						<div class="lm-chips">
							<span class="lm-k">{T.lock}</span>
							{#each zones.slice(0, 4) as zn (zn)}<button type="button" class="lm-chip" class:on={lk?.kill === zn} onclick={() => patch((n) => (n.blocks[sel!.i].lock = { kill: zn }))}>{T.area} {zn.toUpperCase()}</button>{/each}
							{#each KEY_COLOURS as k (k)}<button type="button" class="lm-chip key" data-k={k} class:on={lk?.key === k} onclick={() => patch((n) => (n.blocks[sel!.i].lock = { key: k }))}>{T.key[k]}</button>{/each}
							{#if level.switches.length}<button type="button" class="lm-chip" class:on={!!lk?.sw} onclick={() => patch((n) => { const sw = n.switches[n.switches.length - 1]; const id = n.blocks[sel!.i].id; n.blocks[sel!.i].lock = { sw: sw.id }; if (!sw.opens.includes(id)) sw.opens.push(id); })}>{T.locks.switch}</button>{/if}
							<button type="button" class="lm-chip" class:on={!lk} onclick={() => patch((n) => delete n.blocks[sel!.i].lock)}>{T.locks.none}</button>
						</div>
					{:else if sel.list === 'switches' && selItem}
						<span class="lm-k">{T.opens((selItem.opens as string[]).length)}</span>
						<button type="button" class="mh-btn sm" onclick={() => ((linking = true), queue())}>{T.link}</button>
					{:else if sel.list === 'lasers' && selItem}
						<label class="lm-field row"><input type="checkbox" checked={!!selItem.cycle} onchange={(e) => patch((n) => { if (e.currentTarget.checked) n.lasers[sel!.i].cycle = { on: 1.4, off: 1.2 }; else delete n.lasers[sel!.i].cycle; })} /> {T.blink}</label>
					{:else if sel.list === 'blocks' && selItem?.kind === 'wall'}
						<label class="lm-field num"><span>{T.w}</span><input type="number" step="10" min="20" value={selItem.w} onchange={(e) => patch((n) => (n.blocks[sel!.i].w = +e.currentTarget.value))} /></label>
						<label class="lm-field num"><span>{T.h}</span><input type="number" step="10" min="20" value={selItem.h} onchange={(e) => patch((n) => { const b = n.blocks[sel!.i]; const bot = b.y + b.h; b.h = +e.currentTarget.value; b.y = bot - b.h; })} /></label>
					{:else if (sel.list === 'platforms' || sel.list === 'crumbles' || sel.list === 'spikes' || sel.list === 'crushers') && selItem}
						<label class="lm-field num"><span>{T.w}</span><input type="number" step="10" min="40" value={selItem.w} onchange={(e) => patch((n) => (((n as unknown as Record<string, { w: number }[]>)[sel!.list][sel!.i].w = +e.currentTarget.value)))} /></label>
						{#if sel.list === 'crushers'}<label class="lm-field num"><span>{T.time}</span><input type="number" step="0.5" min="1" max="12" value={selItem.period} onchange={(e) => patch((n) => (n.crushers![sel!.i].period = +e.currentTarget.value))} /></label>{/if}
					{:else if sel.list === 'belts' && selItem}
						<label class="lm-field num"><span>{T.w}</span><input type="number" step="10" min="40" value={selItem.w} onchange={(e) => patch((n) => (n.belts![sel!.i].w = +e.currentTarget.value))} /></label>
						<div class="lm-chips"><span class="lm-k">{T.dir}</span>
							<button type="button" class="lm-chip" class:on={(selItem.speed as number) < 0} onclick={() => patch((n) => (n.belts![sel!.i].speed = -Math.abs(n.belts![sel!.i].speed)))}>{T.left}</button>
							<button type="button" class="lm-chip" class:on={(selItem.speed as number) > 0} onclick={() => patch((n) => (n.belts![sel!.i].speed = Math.abs(n.belts![sel!.i].speed)))}>{T.right}</button>
						</div>
					{:else if sel.list === 'movers' && selItem}
						<label class="lm-field num"><span>{T.w}</span><input type="number" step="10" min="40" value={selItem.w} onchange={(e) => patch((n) => (n.movers![sel!.i].w = +e.currentTarget.value))} /></label>
						<label class="lm-field num"><span>{T.far}</span><input type="number" step="10" value={selItem.dx} onchange={(e) => patch((n) => (n.movers![sel!.i].dx = +e.currentTarget.value))} /></label>
						<label class="lm-field num"><span>{T.up}</span><input type="number" step="10" value={selItem.dy} onchange={(e) => patch((n) => (n.movers![sel!.i].dy = +e.currentTarget.value))} /></label>
						<label class="lm-field num"><span>{T.time}</span><input type="number" step="0.5" min="1" max="20" value={selItem.period} onchange={(e) => patch((n) => (n.movers![sel!.i].period = +e.currentTarget.value))} /></label>
					{:else if sel.list === 'pads' && selItem}
						<label class="lm-field range"><span>{T.power}</span><input type="range" min="800" max="2400" step="50" value={selItem.power ?? 1450} onchange={(e) => patch((n) => (n.pads![sel!.i].power = +e.currentTarget.value))} /></label>
					{/if}
					{#if sel.list !== 'start' && sel.list !== 'exit'}<button type="button" class="mh-btn sm lm-del" onclick={delSel}>{T.del}</button>{/if}
				{:else}
					<!-- the tool's options -->
					<p class="lm-how">{T.how[tool]}</p>
					{#if tool === 'enemy'}
						<div class="lm-chips">{#each ENEMY_KINDS as k (k)}<button type="button" class="lm-chip" class:on={brush.enemy === k} onclick={() => (brush.enemy = k)}>{T.enemy[k]}</button>{/each}</div>
						<div class="lm-chips" title={T.areaHelp}><span class="lm-k">{T.area}</span>{#each zones as zn (zn)}<button type="button" class="lm-chip" class:on={brush.zone === zn} onclick={() => (brush.zone = zn)}>{zn.toUpperCase()}</button>{/each}<button type="button" class="lm-chip" class:on={!brush.zone} onclick={() => (brush.zone = '')}>–</button></div>
					{:else if tool === 'gun'}
						<div class="lm-chips">{#each GUN_KINDS as k (k)}<button type="button" class="lm-chip" class:on={brush.gun === k} onclick={() => (brush.gun = k)}>{T.gun[k]}</button>{/each}</div>
					{:else if tool === 'key'}
						<div class="lm-chips">{#each KEY_COLOURS as k (k)}<button type="button" class="lm-chip key" data-k={k} class:on={brush.key === k} onclick={() => (brush.key = k)}>{T.key[k]}</button>{/each}</div>
					{:else if tool === 'door'}
						<div class="lm-chips"><span class="lm-k">{T.lock}</span>{#each ['kill', 'key', 'switch', 'none'] as const as k (k)}<button type="button" class="lm-chip" class:on={brush.lock === k} onclick={() => (brush.lock = k)}>{T.locks[k]}</button>{/each}</div>
						{#if brush.lock === 'kill'}<div class="lm-chips"><span class="lm-k">{T.area}</span>{#each zones as zn (zn)}<button type="button" class="lm-chip" class:on={brush.zone === zn} onclick={() => (brush.zone = zn)}>{zn.toUpperCase()}</button>{/each}</div>{/if}
						{#if brush.lock === 'key'}<div class="lm-chips">{#each KEY_COLOURS as k (k)}<button type="button" class="lm-chip key" data-k={k} class:on={brush.key === k} onclick={() => (brush.key = k)}>{T.key[k]}</button>{/each}</div>{/if}
					{:else if tool === 'belt'}
						<div class="lm-chips"><span class="lm-k">{T.dir}</span><button type="button" class="lm-chip" class:on={brush.beltSpeed < 0} onclick={() => (brush.beltSpeed = -140)}>{T.left}</button><button type="button" class="lm-chip" class:on={brush.beltSpeed > 0} onclick={() => (brush.beltSpeed = 140)}>{T.right}</button></div>
					{:else if tool === 'pad'}
						<label class="lm-field range"><span>{T.power}</span><input type="range" min="800" max="2400" step="50" bind:value={brush.padPower} /></label>
					{:else if tool === 'laser'}
						<label class="lm-field row"><input type="checkbox" bind:checked={brush.laserBlink} /> {T.blink}</label>
					{/if}
				{/if}
			</div>
		</div>

		<aside class="lm-side">
			<label class="lm-field">
				<span>{T.theme}</span>
				<select value={level.theme} onchange={(e) => edit({ ...level, theme: e.currentTarget.value as Level['theme'] })}>
					{#each MAKER_THEMES as th (th)}<option value={th}>{T.themes[th]}</option>{/each}
				</select>
			</label>
			<label class="lm-field">
				<span>{T.width} <i class="num">{level.w}</i></span>
				<input type="range" min={MIN_W} max={MAX_W} step="100" value={level.w} onchange={(e) => setW(+e.currentTarget.value)} />
			</label>
			<label class="lm-field">
				<span>{T.height} <i class="num">{level.top ? `+${-level.top}` : '0'}</i></span>
				<input type="range" min="0" max={-MIN_TOP} step="100" value={-(level.top ?? 0)} onchange={(e) => setTop(-e.currentTarget.value)} />
			</label>
			<label class="lm-field">
				<span>{T.hint}</span>
				<textarea rows="3" maxlength="140" placeholder={T.hintPh} value={level.hint} onchange={(e) => edit({ ...level, hint: e.currentTarget.value.slice(0, 140) })}></textarea>
			</label>
			<dl class="lm-stats">
				<div><dt>{T.tool.enemy}</dt><dd class="num">{counts.enemies}</dd></div>
				<div><dt>{T.tool.gun}</dt><dd class="num">{counts.guns}</dd></div>
				<div><dt>{T.tool.burger}</dt><dd class="num">{counts.burgers}</dd></div>
			</dl>
			{#if bestOf}<p class="lm-best num">★ {T.list.best(bestOf)}</p>{/if}
			{#if issues.length}
				<ul class="lm-issues">
					{#each issues as it, i (i)}
						{@const m = T.problems[it.p]}
						<li>{typeof m === 'function' ? m(it.arg) : m}</li>
					{/each}
				</ul>
			{/if}
		</aside>
	</div>

	{#if showList}
		<div class="lm-modal" role="dialog" aria-modal="true" aria-label={T.myLevels}>
			<div class="lm-list">
				<div class="lm-list-head">
					<b class="font-head">{T.myLevels}</b>
					<div class="lm-actions">
						<button type="button" class="mh-btn sm" onclick={() => fileIn?.click()}>{T.list.load}</button>
						<button type="button" class="mh-btn sm primary" onclick={newLevel}>+ {T.newLevel}</button>
						{#if made.list.length}<button type="button" class="mh-btn sm" onclick={() => (showList = false)} aria-label={T.back}>✕</button>{/if}
					</div>
					<input bind:this={fileIn} type="file" accept=".json,application/json" hidden onchange={loadFile} />
				</div>
				{#if !made.list.length}<p class="lm-how">{T.list.empty}</p>{/if}
				<ul>
					{#each made.list as e (e.level.id)}
						<li class:on={e.level.id === level.id} data-theme-l={e.level.theme}>
							<div class="lm-li-t">
								<b>{e.level.name}</b>
								<small>{T.themes[e.level.theme] ?? e.level.theme} · <span class="num">{e.level.w}</span> · {e.level.enemies.length} {e.level.enemies.length === 1 ? 'enemy' : 'enemies'}{' · '}{e.best ? T.list.best(e.best) : T.list.never}</small>
							</div>
							{#if askDel === e.level.id}
								<span class="lm-k">{T.list.sure}</span>
								<button type="button" class="mh-btn sm lm-del" onclick={() => delLevel(e.level.id)}>{T.list.yes}</button>
								<button type="button" class="mh-btn sm" onclick={() => (askDel = '')}>{T.list.no}</button>
							{:else}
								<button type="button" class="mh-btn sm" onclick={() => openLevel(e.level)}>{T.list.open}</button>
								<button type="button" class="mh-btn sm" onclick={() => { openLevel(e.level); play(); }}>▶ {T.list.play}</button>
								<button type="button" class="mh-btn sm" onclick={() => copyLevel(e.level)}>{T.list.copy}</button>
								<button type="button" class="mh-btn sm" onclick={() => (askDel = e.level.id)} aria-label="{T.list.del} {e.level.name}">{T.list.del}</button>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		</div>
	{/if}
</div>

<style>
	.lm {
		position: absolute;
		inset: 0;
		z-index: 6;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px 12px 12px;
		color: var(--mx-ink);
		background:
			radial-gradient(70% 60% at 15% 0%, rgb(255 170 90 / 0.1), transparent 70%),
			linear-gradient(180deg, #1d1c16, #0e0f0c);
		outline: none;
		--mx-acc: #e8893a;
		--mx-acc-ink: #1a0a02;
		font-family: var(--mx-font);
		animation: lm-in 0.2s ease-out both;
	}
	@keyframes lm-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.lm-top {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 10px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		border: 1px solid var(--mx-line);
	}
	.lm-title {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
		margin-right: 6px;
	}
	.lm-title small {
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.lm-title b {
		font-size: 22px;
		letter-spacing: 0.03em;
		background: linear-gradient(180deg, #ffe7a0, #f0a43c 60%, #c4621c);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.lm-actions {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-left: auto;
		align-items: center;
	}
	.lm-actions svg {
		width: 18px;
		height: 18px;
	}
	.lm-count {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.35);
		font-size: 11px;
	}
	.lm-field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 11px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mx-dim);
	}
	.lm-field.row {
		flex-direction: row;
		align-items: center;
		gap: 8px;
		text-transform: none;
		font-size: 13px;
		letter-spacing: 0;
		color: var(--mx-ink);
	}
	.lm-field i {
		font-style: normal;
		color: var(--mx-ink);
		float: right;
	}
	.lm-field input[type='text'],
	.lm-field input[type='number'],
	.lm-field select,
	.lm-field textarea {
		font: inherit;
		font-size: 14px;
		text-transform: none;
		letter-spacing: 0;
		color: var(--mx-ink);
		background: var(--mx-well);
		border: 1px solid var(--mx-line-hi);
		border-radius: var(--mx-r);
		padding: 8px 10px;
		min-height: 40px;
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45);
	}
	.lm-field textarea {
		resize: vertical;
		min-height: 64px;
	}
	.lm-field select option {
		background: #1c1c17;
	}
	.lm-field input:focus-visible,
	.lm-field select:focus-visible,
	.lm-field textarea:focus-visible {
		outline: 2px solid var(--mx-hot);
		outline-offset: 1px;
	}
	.lm-field.num input {
		width: 92px;
	}
	.lm-name {
		min-width: 200px;
		flex: 1 1 220px;
		max-width: 340px;
	}
	.lm-main {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 168px 1fr 210px;
		gap: 8px;
	}
	.lm-tools,
	.lm-side {
		overflow: auto;
		padding: 8px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.lm-g {
		margin: 8px 4px 4px;
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.lm-g:first-child {
		margin-top: 0;
	}
	.lm-gt {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.lm-tool {
		--c: #e8b84a;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 34px;
		padding: 6px 9px;
		border-radius: var(--mx-r);
		border: 1px solid transparent;
		background: transparent;
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		text-align: left;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s,
			border-color 0.15s;
	}
	.lm-tool[data-g='edit'] {
		--c: #ece4d0;
	}
	.lm-tool[data-g='flow'] {
		--c: #6fc4cf;
	}
	.lm-tool[data-g='enemies'] {
		--c: #e8483a;
	}
	.lm-tool[data-g='stuff'] {
		--c: #9fd06a;
	}
	.lm-tool[data-g='danger'] {
		--c: #e8893a;
	}
	.lm-dot {
		width: 9px;
		height: 9px;
		flex: none;
		border-radius: 3px;
		background: var(--c);
		box-shadow: 0 0 8px -1px var(--c);
		opacity: 0.7;
	}
	.lm-tool:hover {
		background: var(--mx-card-hover);
		color: var(--mx-ink);
	}
	.lm-tool:active {
		transform: translateY(1px);
	}
	.lm-tool.on {
		color: var(--mx-ink);
		background: linear-gradient(180deg, rgb(255 196 60 / 0.16), rgb(255 120 24 / 0.06));
		border-color: var(--mx-hot);
		box-shadow: var(--mx-hot-glow);
	}
	.lm-tool.on .lm-dot {
		opacity: 1;
	}
	.lm-tool:focus-visible {
		outline: 2px solid var(--mx-hot);
	}
	.lm-stage {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		min-height: 0;
	}
	.lm-view {
		position: relative;
		flex: 1;
		min-height: 160px;
		overflow: hidden;
		border-radius: var(--mx-r-lg);
		border: 1px solid var(--mx-line-hi);
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.6),
			0 14px 30px -14px rgb(0 0 0 / 0.9);
		background: #0b0c0a;
	}
	.lm-view canvas {
		position: absolute;
		inset: 0;
		display: block;
		cursor: crosshair;
		touch-action: none;
	}
	.lm-view canvas.pan {
		cursor: grab;
	}
	.lm-zoom {
		position: absolute;
		right: 8px;
		top: 8px;
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.lm-zoom .mh-btn {
		min-width: 40px;
		font-size: 18px;
	}
	.lm-look {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 10px;
		border-radius: var(--mx-r);
		background: rgb(10 10 8 / 0.75);
		font-size: 12px;
	}
	.lm-saved {
		position: absolute;
		left: 10px;
		top: 10px;
		pointer-events: none;
	}
	.lm-saved i {
		font-style: normal;
		font-size: 12px;
		padding: 4px 9px;
		border-radius: 999px;
		background: rgb(10 10 8 / 0.75);
		color: #9fd06a;
		animation: lm-fade 1.6s ease-out both;
	}
	@keyframes lm-fade {
		0%,
		60% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	.lm-toast {
		position: absolute;
		left: 50%;
		bottom: 14px;
		transform: translateX(-50%);
		max-width: min(560px, 90%);
		margin: 0;
		padding: 10px 16px;
		border-radius: var(--mx-r);
		background: linear-gradient(180deg, #2b2a22, #16160f);
		border: 1px solid var(--mx-hot);
		box-shadow: var(--mx-hot-glow), var(--mx-shadow);
		font-size: 14px;
		line-height: 1.35;
		text-align: center;
	}
	.lm-mini {
		position: relative;
		height: 20px;
		border-radius: var(--mx-r-sm);
		background: rgb(232 72 58 / 0.18);
		border: 1px solid var(--mx-line);
		overflow: hidden;
		cursor: pointer;
	}
	.lm-mini span {
		position: absolute;
		top: 0;
		bottom: 0;
	}
	.lm-mini .gr {
		background: linear-gradient(180deg, #5a5440, #3a3628);
	}
	.lm-mini .en {
		width: 3px;
		margin-left: -1px;
		top: 4px;
		bottom: 4px;
		border-radius: 2px;
		background: #e8483a;
	}
	.lm-mini .st,
	.lm-mini .ex {
		width: 4px;
		margin-left: -2px;
		background: #9fd06a;
	}
	.lm-mini .ex {
		background: #ffd34e;
	}
	.lm-mini .win {
		border: 2px solid rgb(255 236 204 / 0.85);
		border-radius: 3px;
		background: rgb(255 236 204 / 0.08);
	}
	/* a fixed height: the drawing area must never grow or shrink when something is picked (the level would jump) */
	.lm-bottom {
		display: flex;
		align-items: center;
		align-content: center;
		gap: 8px 10px;
		flex-wrap: wrap;
		flex: none;
		height: 96px;
		overflow-y: auto;
		padding: 8px 10px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.lm-how {
		margin: 0;
		font-size: 13px;
		color: var(--mx-dim);
		flex: 1 1 260px;
	}
	.lm-how.hot {
		color: #9fe0e8;
	}
	.lm-selname {
		font-size: 14px;
		color: var(--mx-gold);
		letter-spacing: 0.04em;
	}
	.lm-k {
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
		margin-right: 2px;
	}
	.lm-chips {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
		align-items: center;
	}
	.lm-chip {
		min-height: 34px;
		padding: 5px 11px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-card);
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		cursor: pointer;
		box-shadow: var(--mx-hi);
		transition:
			background 0.15s,
			color 0.15s;
	}
	.lm-chip:hover {
		background: var(--mx-card-hover);
		color: var(--mx-ink);
	}
	.lm-chip:active {
		transform: translateY(1px);
	}
	.lm-chip.on {
		color: var(--mx-acc-ink);
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 210 140 / 0.7);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 4px 10px -4px rgb(232 137 58 / 0.7);
	}
	.lm-chip.key[data-k='red'] {
		border-color: rgb(232 72 58 / 0.7);
	}
	.lm-chip.key[data-k='blue'] {
		border-color: rgb(80 150 232 / 0.7);
	}
	.lm-chip.key[data-k='yellow'] {
		border-color: rgb(255 211 78 / 0.7);
	}
	.lm-del {
		margin-left: auto;
		color: #ffb3a8 !important;
	}
	.lm-side {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.lm-stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
		margin: 0;
	}
	.lm-stats div {
		padding: 6px;
		border-radius: var(--mx-r);
		background: var(--mx-well);
		text-align: center;
	}
	.lm-stats dt {
		font-size: 10px;
		color: var(--mx-faint);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.lm-stats dd {
		margin: 0;
		font-size: 18px;
	}
	.lm-best {
		margin: 0;
		color: var(--mx-gold);
		font-size: 13px;
	}
	.lm-issues {
		margin: 0;
		padding: 8px 10px 8px 26px;
		border-radius: var(--mx-r);
		background: rgb(232 72 58 / 0.1);
		border: 1px solid rgb(232 72 58 / 0.35);
		font-size: 12.5px;
		line-height: 1.4;
		color: #ffcfc7;
	}
	.lm-modal {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: grid;
		place-items: center;
		padding: 20px;
		background: rgb(4 4 3 / 0.7);
		backdrop-filter: blur(5px);
	}
	.lm-list {
		width: min(760px, 100%);
		max-height: 100%;
		overflow: auto;
		padding: 14px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-hot);
		box-shadow: var(--mx-hot-glow), var(--mx-shadow-lg);
	}
	.lm-list-head {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 10px;
	}
	.lm-list-head b {
		font-size: 20px;
	}
	.lm-list ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.lm-list li {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		padding: 10px 12px;
		border-radius: var(--mx-r);
		background: var(--mx-card);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi);
	}
	.lm-list li.on {
		border-color: var(--mx-hot);
	}
	.lm-li-t {
		display: flex;
		flex-direction: column;
		flex: 1 1 220px;
		min-width: 0;
	}
	.lm-li-t b {
		font-size: 15px;
	}
	.lm-li-t small {
		font-size: 12px;
		color: var(--mx-faint);
	}
	@media (max-width: 900px) {
		.lm-main {
			grid-template-columns: 1fr;
			grid-template-rows: auto 1fr auto;
		}
		.lm-tools {
			display: flex;
			gap: 4px;
			overflow-x: auto;
		}
		.lm-tools .lm-g {
			display: none;
		}
		.lm-gt {
			flex-direction: row;
		}
		.lm-tool {
			white-space: nowrap;
		}
		.lm-side {
			display: none;
		}
	}
</style>

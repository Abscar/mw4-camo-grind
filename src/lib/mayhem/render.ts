/**
 * Abscars Madness' canvas drawing (2026-11-22; levels 2026-11-23). Our own drawings throughout:
 * - three indoor arenas (the user: "more zoomed in, indoors"): a dark office floor at night, the Burgi Burgers
 *   diner and a warehouse; each with a ceiling, lamps and a vignette;
 * - enemies drawn as CoD-style operators (the user: "opponents that look like cod operators"): a rookie in
 *   woodland camo with a balaclava and chest rig, a black-kit sweat in a FAST helmet with quad night vision, a
 *   breacher with a visored helmet and heavy vest, a camper in a ghillie hood, and the juggernaut suit;
 * - the level pieces (levels.ts): pits, walkways, walls, doors with lock lights, cracked walls, crates, red
 *   barrels, laser gates, switches, key cards, checkpoint flags and the EXIT;
 * - bullets, ketchup, explosions, floating texts, arrows for enemies off camera.
 * - the secret gun effects (perks.ts, 2026-11-29): coloured tracers, flying burgers, lightning bolts, flames on
 *   burning enemies, firework rockets and glitter, the PPSh-41's glowing barrel, a sparkle over a secret gun.
 * - chapter 2 (2026-11-23): two more arenas, a skyscraper going up at night (tower) and the depths under the
 *   city (sewer bricks, pipes, glowing slime), each with a tile that repeats upwards for the tall levels; moving
 *   platforms, jump pads, spikes and the rising sludge.
 * - chapter 3 (2026-11-29): Burgi Industries' burger factory (steel panels, vats, a lit BURGI sign, hazard floor)
 *   and the docks at night (moon, stacked containers, cranes, water under the pier); conveyor belts, rotten
 *   planks that crumble, hydraulic presses and blinking lasers. The factory's rising "sludge" is fryer oil.
 * The arena picture is one W-wide tile, repeated along the level (its patterns repeat every W).
 * The camera (engine `cam`, VW × VH) is zoomed in and follows the player. The player's head + gun and the guns
 * on the floor are SVG on top (MayhemPage); every character is painted by painter.ts.
 */
import { drawCarRun, drawMunchHud } from './carRunArt.ts';
import { drawArenaFx, fireSpots, isTall, paintArena, paintUpper, UH } from './levelBackArt.ts';
import { drawMadnessCard, warmCard } from './madnessCardArt.ts';
import { drawShowdownScreen, drawShowdownWorld } from './showdownArt.ts';
import { drawDrift } from './driftArt.ts';
import { CAR_RIDE, DRIFT_RIDE, drawRideArriving } from './rideArt.ts';
import { drawBag, drawHomeBack, drawHomeHud, drawHomeProps, homeBlock, homeTable } from './homeArt.ts';
import { bodyOf, SPIN_T, BREACH_ARRIVE, PEE_T, CAR_ARRIVE, CEIL, CRUMBLE_T, CRUSHER_HEAD, FAINT_DELAY, FAINT_IN, FLOOR, H, PAD_W, SMOKE_ARRIVE, SPECIAL_DELAY, SPIKE_H, VH, VW, W, type Arena, type Corpse, type Fighter, type Mayhem, type Crumble, type Crusher, type Platform } from './engine.ts';
import { gunOf, type GunKind } from './guns.ts';
import { perkOf } from './perks.ts';
import { BARRICADE_HP, DOOR_H, isWallDoor, type PortalStyle } from './levels.ts';
import { caveCracked, cavePlank, drawCaveBack, drawCaveDark, drawCaveProps, drawCaveRock } from './caveArt.ts';
import { drawBreach, drawBreachDoor, drawLootRush } from './breachArt.ts';
import { drawSmokeOff } from './smokeArt.ts';
import { drawMini } from './madMinisArt.ts';
import { drawArc } from './madArcadeArt.ts';
import { danceAround, drawClouds, drawCrate, drawFieldsBack, drawGadgetHud, drawGadgetsFront } from './gadgetArt.ts';
import { paintBuilt } from './gymArt.ts';
import { drawJeeven, drawKebab } from './kebabArt.ts';
import { alarmDoorLook, drawHideSpots, drawStealthHud, drawStealthLights } from './stealthArt.ts';
import { drawBackdrop } from './backdropPics.ts';
import { filePic } from './sceneBackdrops.ts';
import { climbPose, drawClimbs } from './climbArt.ts';
import { contactShadow, gunPaint, LOOKS, paintFigure, paintRagdoll, RIG, type GunPic, type Pose } from './painter.ts';
import { RECORDER } from './takes.ts';
import { playerGunPic } from './playerGuns.ts';
import { paintFx, paintShot } from './sceneArt.ts';
import { myLook } from './myLook.ts';
import { meleePose, type MeleeKit } from './melee.ts';
import { drawMeleeFx, meleePic } from './meleeArt.ts';
import { alpha, mix, smokeBall, WF } from './warfilm.ts';
import { introPhase, introPose, INTRO_LEN, INTRO_DRAG_T } from './intro.ts';
import { hintPlate, hudText } from './roomFx.ts';
import { drawFreeze, drawGear } from './gearArt.ts';
import { barricade, belt, burger, cashBundle, crate, cracked, door, exitDoor, flag, glow, keyCard, laser, moverDeco, onFire, pad, pit, plank, platform, portalDoor, press, roomBack, roomExit, secretVent, sludge, spikes, switchBox, twinkle, wallBlock, wallDoor, barrel, arrowSpot, drawAirDust, drawEnemyArrow, drawPart, drawRocket, drawSplat, drawTracer, popupFont } from './levelPropsArt.ts';

/** friendly name tags (squad mates, hacked enemies): a muted war-film green that still reads as "on your side" */
const FRIEND = '#a8cc8c';

/** this frame's melee kit (the player's swing / guard pose) */
let meleeKit: MeleeKit | null = null;

type Ctx = CanvasRenderingContext2D;
// ---------- the arenas (whole world, drawn once per scale into an offscreen canvas; pictures in levelBackArt.ts) ----------

const bgCache = new Map<string, HTMLCanvasElement>();

/** the repeating tile above the base picture (tall levels) */
function upperTile(id: Arena['id'], scale: number): HTMLCanvasElement | null {
	if (!isTall(id)) return null;
	const sc = Math.min(scale, 2.2);
	const key = `up:${id}:${sc.toFixed(3)}`;
	const hit = bgCache.get(key);
	if (hit) return hit;
	const cv = document.createElement('canvas');
	cv.width = Math.ceil(W * sc);
	cv.height = Math.ceil(UH * sc);
	const c = cv.getContext('2d')!;
	c.setTransform(cv.width / W, 0, 0, cv.height / UH, 0, 0);
	paintUpper(c, id);
	bgCache.set(key, cv);
	if (bgCache.size > 10) bgCache.delete(bgCache.keys().next().value!);
	return cv;
}

/** the Studio's recording stage: its painting standing still, feet line on the floor (sceneBackdrops.ts); false while loading */
function scenePicBack(c: Ctx, p: { file: string; w: number; h: number; floor: number }, cx: number, cy: number): boolean {
	const img = filePic(p.file);
	if (!img) return false;
	c.fillStyle = '#0c0d0b';
	c.fillRect(cx - 4, cy - 4, VW + 8, VH + 8);
	const top = FLOOR - p.floor;
	// (above the painting: its top row stretched up, so the wall goes on instead of a black band)
	if (cy < top) c.drawImage(img, 0, 0, img.naturalWidth, 2, 0, cy - 4, p.w, top - cy + 5);
	c.drawImage(img, 0, top, p.w, p.h);
	return true;
}
/** a level's painted parallax backdrop (backdropPics.ts), drawn in view units; false while it hasn't loaded */
function paintedBack(c: Ctx, name: string, s: number, cx: number, cy: number): boolean {
	c.setTransform(s, 0, 0, s, 0, 0);
	const ok = drawBackdrop(c, name, cx, cy, VW, VH, H - VH);
	c.setTransform(s, 0, 0, s, -cx * s, -cy * s);
	return ok;
}

function background(a: Arena, scale: number): HTMLCanvasElement {
	const s = Math.min(scale, 2.2);
	const key = `${a.id}:${s.toFixed(3)}`; // the picture has no level pieces: one per theme
	const hit = bgCache.get(key);
	if (hit) return hit;
	const cv = document.createElement('canvas');
	cv.width = Math.ceil(W * s);
	cv.height = Math.ceil(H * s);
	const c = cv.getContext('2d')!;
	c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
	paintArena(c, a.id);
	bgCache.set(key, cv);
	if (bgCache.size > 8) bgCache.delete(bgCache.keys().next().value!);
	return cv;
}

/** this level's burning-drum spots (levelBackArt fireSpots), worked out once per level: never where people stand or
 * walk through (doors, gates, the EXIT, checkpoints, the start, portals, room doors, switches, props), never over a pit */
const fireCache = new WeakMap<object, { L: unknown; spots: number[] }>();
function firesOf(g: Mayhem): number[] {
	const L = g.level;
	const hit = fireCache.get(g);
	if (hit && hit.L === L) return hit.spots;
	const avoid: number[] = [];
	const span = (a: number, b: number) => avoid.push(a, b);
	const near = (x: number, r: number) => span(x - r, x + r);
	near(L.start, 70);
	near(L.exit, 70);
	for (const cp of g.cps) near(cp.x + 10, 56);
	for (const b of L.blocks) {
		const doorway = b.kind === 'door' || b.kind === 'gate';
		if (!doorway && b.y + b.h < FLOOR - 4) continue;
		span(b.x - (doorway ? 52 : 18), b.x + b.w + (doorway ? 52 : 18));
	}
	for (const o of g.portals) near(o.x, 56);
	for (const r of g.rooms) {
		near(r.entry.x, 56);
		near(r.exit.x, 56);
	}
	for (const s of L.switches) near(s.x, 30);
	for (const l of L.lasers) near(l.x, 24);
	for (const k of L.crushers ?? []) span(k.x - 16, k.x + k.w + 16);
	for (const b of L.belts ?? []) if ((b.y ?? FLOOR) >= FLOOR - 1) span(b.x - 10, b.x + b.w + 10);
	for (const p of L.pads ?? []) span(p.x - 16, p.x + PAD_W + 16);
	for (const sp of L.spikes ?? []) if ((sp.y ?? FLOOR) >= FLOOR - 1) span(sp.x - 12, sp.x + sp.w + 12);
	for (const k of L.crates) if ((k.y ?? FLOOR) >= FLOOR - 1) near(k.x + 12, 34);
	for (const b of L.barrels) if ((b.y ?? FLOOR) >= FLOOR - 1) near(b.x, 28);
	// where the enemies on the floor stand at the start (they're often still there when you arrive)
	for (const e of L.enemies) if ((e.y ?? FLOOR) >= FLOOR - 1) near(e.x, 34);
	const onGround = (x: number) => L.ground.some(([a, b]) => x >= a && x <= b);
	const blocked = (x: number) => {
		for (let i = 0; i < avoid.length; i += 2) if (x > avoid[i] && x < avoid[i + 1]) return true;
		return false;
	};
	const spots = fireSpots(g.arena.id, g.w, onGround, blocked);
	fireCache.set(g, { L, spots });
	return spots;
}

// ---------- characters (painter.ts) ----------

const gunShape = gunPaint;

function poseOf(f: Fighter, t: number, wind = 0, swing?: number): Pose {
	const pose: Pose = { facing: f.facing, aim: f.aim, walk: f.walk, onGround: f.onGround, vx: f.vx, recoil: f.recoil, gun: f.held ? gunOf(f.held.id).kind : null, punch: f.punch, t };
	if (wind > 0) pose.wind = wind;
	if (wind > 0 && swing !== undefined) pose.swing = swing;
	if (f.player) {
		// crouch / slide / dive / lying flat / sprint: the engine says how the body sits, the painter draws it the same way
		const b = bodyOf(f);
		if (b.drop) pose.drop = b.drop;
		if (b.lean) pose.lean = b.lean;
		pose.slide = f.stance === 'slide';
		pose.lie = f.stance === 'dive' || f.stance === 'prone';
		if (f.spinT) pose.spin = 1 - f.spinT / SPIN_T;
	}
	// a melee swing (melee.ts): the arm and the weapon sweep round the shoulder; a jab / thrust pushes the hand out
	if (pose.gun === 'melee') {
		const sw = meleePose(f, f.player ? meleeKit : null, t);
		if (sw) {
			pose.meleeSwing = true;
			pose.aim = f.aim + f.facing * sw.a;
			if (sw.recoil !== undefined) pose.recoil = sw.recoil;
		}
	}
	return pose;
}

function drawEnemy(c: Ctx, f: Fighter, t: number) {
	const L = LOOKS[f.kind] ?? LOOKS.random;
	const pose = poseOf(f, t);
	// the record button records everyone near you (takes.ts)
	if (RECORDER.on) RECORDER.body(f.uid, LOOKS[f.kind] ? f.kind : 'random', t, f.x, f.y, f.scale, pose);
	paintFigure(c, L, f.x, f.y, f.scale, pose, f.uid, meleePic(f.held?.id));
	if (f.hurt > 0) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		const g = c.createRadialGradient(f.x, f.y - 50 * f.scale, 2, f.x, f.y - 50 * f.scale, 40 * f.scale);
		g.addColorStop(0, 'rgba(255,80,60,0.35)');
		g.addColorStop(1, 'rgba(255,80,60,0)');
		c.fillStyle = g;
		c.fillRect(f.x - 40 * f.scale, f.y - 95 * f.scale, 80 * f.scale, 100 * f.scale);
		c.restore();
	}
	c.save();
	c.font = '600 8px Segoe UI, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = f.kind === 'jugg' ? '#ff6a5a' : 'rgba(255,255,255,0.7)';
	c.fillText(f.tag, f.x, f.y - (RIG.top + 9) * f.scale);
	if (f.hp < f.maxHp) {
		const w = f.kind === 'jugg' ? 50 : 26;
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillRect(f.x - w / 2, f.y - (RIG.top + 5) * f.scale, w, 2.6);
		c.fillStyle = '#ff4433';
		c.fillRect(f.x - w / 2, f.y - (RIG.top + 5) * f.scale, (w * f.hp) / f.maxHp, 2.6);
	}
	c.restore();
}

/** the squad airdrop's mates: who they are (never the operator you play) and their callsigns over their heads */
const MATE_LOOKS = ['phillestar', 'lars', 'jeeven', 'ingman', 'aw', 'joker', 'meili', 'abscar'];
const MATE_NAMES: Record<string, string> = { phillestar: 'Phillestar', lars: 'Drängen', jeeven: 'Da Jeeven', ingman: 'Ingman', aw: 'AW', joker: 'TheJoker', meili: 'Meili', abscar: 'Abscar' };
function mateLook(m: Fighter, op: string) {
	const list = MATE_LOOKS.filter((x) => x !== op);
	return list[(Math.floor(m.uid / 3) * 3 + +m.tag) % list.length];
}
function drawMate(c: Ctx, m: Fighter, op: string, t: number, chute: boolean) {
	const look = mateLook(m, op);
	if (chute) {
		// a parachute: a striped canopy with lines to the shoulders
		const cy = m.y - 150;
		c.strokeStyle = 'rgba(30,30,30,0.7)';
		c.lineWidth = 0.8;
		c.beginPath();
		for (const dx of [-28, -10, 10, 28]) {
			c.moveTo(m.x + dx, cy + 4);
			c.lineTo(m.x + (dx < 0 ? -6 : 6), m.y - 70);
		}
		c.stroke();
		for (let i = 0; i < 6; i++) {
			c.fillStyle = i % 2 ? '#a8503a' : '#d8cfbc';
			c.beginPath();
			c.moveTo(m.x, cy - 14);
			c.arc(m.x, cy + 6, 34, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
			c.closePath();
			c.fill();
		}
	}
	const pose = poseOf(m, t);
	if (RECORDER.on) RECORDER.body(m.uid, LOOKS[look] ? look : 'random', t, m.x, m.y, 1, pose);
	paintFigure(c, LOOKS[look] ?? LOOKS.random, m.x, m.y, 1, pose, 11 + +m.tag, null);
	c.save();
	c.font = popupFont(8);
	c.textAlign = 'center';
	c.lineJoin = 'round';
	c.lineWidth = 2.6;
	c.strokeStyle = 'rgba(8,12,10,0.7)';
	c.strokeText(MATE_NAMES[look] ?? look, m.x, m.y - 100);
	c.fillStyle = FRIEND;
	c.fillText(MATE_NAMES[look] ?? look, m.x, m.y - 100);
	c.restore();
}

/** Munchies: the Holk Cannon in your hands, a giant one with a burning tip, pointing where you aim */
function holkCannon(c: Ctx, f: Fighter, t: number) {
	const s = f.scale;
	c.save();
	c.translate(f.x + f.facing * 4 * s, f.y - 62 * s);
	c.rotate(f.aim);
	c.translate(-f.recoil * 4, 0);
	const L = 46 * s;
	// the paper: thin at your hand, fat at the end
	c.fillStyle = '#f2ead6';
	c.strokeStyle = '#b8ae96';
	c.lineWidth = 1;
	c.beginPath();
	c.moveTo(-6 * s, -2.5 * s);
	c.lineTo(L, -7 * s);
	c.lineTo(L, 7 * s);
	c.lineTo(-6 * s, 2.5 * s);
	c.closePath();
	c.fill();
	c.stroke();
	// the filter end, a twist of paper, a green leaf print
	c.fillStyle = '#d8c8a0';
	c.fillRect(-6 * s, -2.5 * s, 7 * s, 5 * s);
	c.fillStyle = '#4a9a3a';
	c.beginPath();
	c.ellipse(L * 0.55, 0, 4 * s, 2 * s, 0.6, 0, Math.PI * 2);
	c.ellipse(L * 0.55, 0, 4 * s, 2 * s, -0.6, 0, Math.PI * 2);
	c.fill();
	// the burning tip
	c.fillStyle = '#5a5048';
	c.fillRect(L, -7 * s, 3 * s, 14 * s);
	c.save();
	c.globalCompositeOperation = 'lighter';
	const glow = c.createRadialGradient(L + 3 * s, 0, 0, L + 3 * s, 0, 12 * s);
	glow.addColorStop(0, `rgba(255,160,60,${0.8 + Math.sin(t * 12) * 0.2})`);
	glow.addColorStop(1, 'rgba(255,90,20,0)');
	c.fillStyle = glow;
	c.fillRect(L - 9 * s, -12 * s, 24 * s, 24 * s);
	c.restore();
	// a lazy wisp of smoke
	c.fillStyle = 'rgba(200,230,200,0.35)';
	for (let i = 0; i < 3; i++) {
		const k = (t * 0.8 + i / 3) % 1;
		c.beginPath();
		c.arc(L + 4 * s + Math.sin(t * 3 + i) * 4, -k * 30 * s, (3 + k * 6) * s, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();
}


function drawPlayer(c: Ctx, f: Fighter, op: string, t: number, pic: GunPic | null, wind = 0, grow = 0, swing?: number, over?: Partial<Pose>, back: GunPic | null = null) {
	if (back) drawOnBack(c, f, back);
	// the player's own scale (Munchies makes you bigger); your own look (myLook); the HQ gym (gym.ts) builds you up: bulkier and a bit taller, drawn only
	const pose = over ? { ...poseOf(f, t, wind, swing), ...over } : poseOf(f, t, wind, swing);
	// the record button (takes.ts): the body exactly as it is drawn
	if (RECORDER.on) RECORDER.sample(t, f.x, f.y, f.scale, pose, f.held?.id);
	const look = myLook(op);
	const gun = meleePic(f.held?.id) ?? pic;
	if (pose.spin === undefined) return paintBuilt(c, look, f.x, f.y, f.scale, pose, 7, gun, grow);
	// the landing 360 (2026-12-01, "ser väldigt platt ut"): the whirl's far half behind you, two fading afterimages a
	// step behind in the turn, you, then the whirl's near half in front, so the spin reads as going round a body
	const ph = pose.spin;
	spinWhirl(c, f, ph, false);
	for (const [lag, a] of [[0.2, 0.16], [0.1, 0.3]] as const) {
		if (ph - lag <= 0) continue;
		c.save();
		c.globalAlpha = a * Math.sin(Math.PI * ph);
		paintBuilt(c, look, f.x, f.y, f.scale, { ...pose, spin: ph - lag }, 7, gun, grow);
		c.restore();
	}
	paintBuilt(c, look, f.x, f.y, f.scale, pose, 7, gun, grow);
	spinWhirl(c, f, ph, true);
}

/** the primary on your back (weapon slots, 2026-12-08): its own picture, slung diagonally behind you, muzzle up and back */
function drawOnBack(c: Ctx, f: Fighter, pic: GunPic) {
	const s = f.scale;
	c.save();
	c.translate(f.x - f.facing * 3 * s, f.y - 54 * s);
	c.scale(-f.facing * s, s);
	c.rotate(-0.95);
	c.drawImage(pic.img, -pic.w * 0.5, -pic.h * 0.5, pic.w, pic.h);
	c.restore();
}

/**
 * the speedrun ghost (ghost.ts, 2026-12-08): your own figure painted on a side canvas first, so the limbs don't show
 * through each other, washed in a pale teal from the war-film palette and laid over the world see-through
 */
let ghostCv: HTMLCanvasElement | OffscreenCanvas | null = null;
const GHOST_TINT = mix(WF.cool, '#ffffff', 0.72);
function drawGhost(c: Ctx, f: Fighter, op: string, t: number, a: number) {
	if (a <= 0.01) return;
	const m = c.getTransform();
	// the figure's box on the screen (device px), a bit roomy for the head, a dive and the gun
	const sx = m.a * f.x + m.c * f.y + m.e, sy = m.b * f.x + m.d * f.y + m.f;
	const k = Math.hypot(m.a, m.b) * f.scale;
	const w = Math.ceil(150 * k), h = Math.ceil(150 * k);
	const x0 = Math.floor(sx - w / 2), y0 = Math.floor(sy - h * 0.8);
	if (x0 > c.canvas.width || y0 > c.canvas.height || x0 + w < 0 || y0 + h < 0) return;
	if (!ghostCv || ghostCv.width < w || ghostCv.height < h) {
		ghostCv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
	}
	const g = ghostCv.getContext('2d') as Ctx | null;
	if (!g) return;
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.globalCompositeOperation = 'source-over';
	g.globalAlpha = 1;
	g.clearRect(0, 0, w, h);
	g.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
	drawPlayer(g, f, op, t, null);
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.globalCompositeOperation = 'source-atop';
	g.globalAlpha = 0.55;
	g.fillStyle = GHOST_TINT;
	g.fillRect(0, 0, w, h);
	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 0.52 * a;
	c.drawImage(ghostCv, 0, 0, w, h, x0, y0, w, h);
	c.restore();
}

/** the 360's whirl: two tilted rings of streaks round the waist and the chest, drawn as trails behind the turning edge;
 *  `front` = only the near half (in front of the body), else only the far half (behind it, dimmer) */
function spinWhirl(c: Ctx, f: Fighter, ph: number, front: boolean) {
	const s = f.scale;
	const e = ph * ph * (3 - 2 * ph);
	const fade = Math.sin(Math.PI * ph);
	if (fade < 0.02) return;
	const lift = fade * 5 * s;
	c.save();
	c.lineCap = 'round';
	c.globalCompositeOperation = 'lighter';
	for (const [h, rx, ry, w, off] of [[34, 21, 5.5, 2.4, 0], [58, 17, 4.5, 1.7, 1.9]] as const) {
		const cx = f.x, cy = f.y - h * s - lift;
		// the head of the trail runs round with the turn; the trail is about 2/3 of a lap behind it
		const head = -Math.PI / 2 + f.facing * (e * Math.PI * 2 + off);
		const N = 18, len = 4.2;
		for (let i = 0; i < N; i++) {
			const a0 = head - f.facing * (len * i) / N, a1 = head - f.facing * (len * (i + 1)) / N;
			const near = Math.sin((a0 + a1) / 2) > 0;
			if (near !== front) continue;
			const k = (1 - i / N) * fade * (front ? 1 : 0.45);
			c.strokeStyle = i < 3 ? `rgba(255,240,205,${0.85 * k})` : `rgba(255,${170 + i * 2},${90 + i * 3},${0.6 * k})`;
			c.lineWidth = w * s * (1 - (0.6 * i) / N);
			c.beginPath();
			c.ellipse(cx, cy, rx * s, ry * s, -0.08 * f.facing, a0, a1, f.facing > 0);
			c.stroke();
		}
	}
	c.restore();
}

/** the secret pee (engine startPee): a golden stream arcing from the hips to the floor in front of you, wobbling a little,
 *  starting thin, full in the middle, dribbling off at the end */
function peeStream(c: Ctx, g: Mayhem) {
	const p = g.player;
	const s = p.scale;
	const done = PEE_T - g.pee;
	const flow = Math.min(1, done / 0.35, g.pee / 0.5);
	if (flow <= 0.02) return;
	const x0 = p.x + p.facing * 5 * s, y0 = p.y - 37 * s;
	const end = g.peeSpot();
	// a weak start and a dribbling end land short
	const ex = x0 + (end.x - x0) * (0.35 + 0.65 * flow);
	const wob = Math.sin(g.t * 9) * 3 * s + Math.sin(g.t * 23) * 1.2 * s;
	const cx = (x0 + ex) / 2 + p.facing * 6 * s, cy = y0 - 10 * s * flow + wob;
	c.save();
	c.lineCap = 'round';
	// a soft glow, the stream, a bright core
	c.strokeStyle = 'rgba(255,220,80,0.25)';
	c.lineWidth = 4.5 * s * flow;
	c.beginPath();
	c.moveTo(x0, y0);
	c.quadraticCurveTo(cx, cy, ex, end.y);
	c.stroke();
	const sg = c.createLinearGradient(x0, y0, ex, end.y);
	sg.addColorStop(0, '#f8de5a');
	sg.addColorStop(1, '#e8b828');
	c.strokeStyle = sg;
	c.lineWidth = 2 * s * flow;
	c.stroke();
	c.strokeStyle = 'rgba(255,250,210,0.8)';
	c.lineWidth = 0.7 * s;
	c.stroke();
	c.restore();
}

/** the secret pee's puddle: a flat golden ellipse with a light rim and a shine, drying up at the end */
function peePuddle(c: Ctx, g: Mayhem) {
	const q = g.puddle;
	if (!q) return;
	const a = q.t > 25 ? Math.max(0, 1 - (q.t - 25) / 5) : 1;
	c.save();
	c.globalAlpha = a;
	const pg = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
	pg.addColorStop(0, 'rgba(240,200,50,0.75)');
	pg.addColorStop(0.8, 'rgba(225,180,40,0.6)');
	pg.addColorStop(1, 'rgba(200,150,30,0.25)');
	c.fillStyle = pg;
	c.beginPath();
	c.ellipse(q.x, q.y, q.r, q.r * 0.18 + 1, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = 'rgba(255,250,220,0.55)';
	c.beginPath();
	c.ellipse(q.x - q.r * 0.3, q.y - q.r * 0.04, q.r * 0.3, q.r * 0.05 + 0.4, 0, 0, Math.PI * 2);
	c.fill();
	c.restore();
}

function drawCorpse(c: Ctx, k: Corpse, op: string, now: number) {
	const f = k.f;
	if (RECORDER.on) RECORDER.limp(f.player ? null : f.uid, now, k.rag.p, k.rag.s, k.rag.facing);
	const L = f.player ? myLook(op) : (LOOKS[f.kind] ?? LOOKS.random);
	c.save();
	c.globalAlpha = k.t > 9 ? Math.max(0, 1 - (k.t - 9) / 2) : 1;
	paintRagdoll(c, L, k.rag.p, k.rag.s, k.rag.facing, k.t, f.uid);
	if (k.stuck) {
		// a skewering long gun stuck right through the chest, poking out on both sides
		const r = k.rag.p;
		const sx = (r[0].x + r[1].x) / 2, sy = (r[0].y + r[1].y) / 2, hx = (r[2].x + r[3].x) / 2, hy = (r[2].y + r[3].y) / 2;
		const ang = Math.atan2(sy - hy, sx - hx) + k.stuck.rel;
		c.translate(hx + (sx - hx) * 0.6, hy + (sy - hy) * 0.6);
		c.rotate(ang);
		c.scale(k.rag.s, k.rag.s);
		c.translate(-18, 0);
		gunShape(c, gunOf(k.stuck.id).kind);
	}
	c.restore();
}

/** the barricade moved to levelPropsArt.ts; still exported here (scripts/madness-barricades.test.js draws it) */
export { barricade };

/** tracer colours for the secret gun effects (perks.ts) */
const TRACER: Record<string, { head: string; tail: string; glow: string; w: number }> = {
	gold: { head: 'rgba(255,236,140,1)', tail: 'rgba(255,200,40,0)', glow: '#ffc93a', w: 2.6 },
	fire: { head: 'rgba(255,180,80,1)', tail: 'rgba(255,60,20,0)', glow: '#ff5a1a', w: 2 },
	bolt: { head: 'rgba(220,250,255,1)', tail: 'rgba(90,200,255,0)', glow: '#7fdcff', w: 1.8 },
	cannon: { head: 'rgba(255,255,255,1)', tail: 'rgba(200,210,255,0)', glow: '#c8d4ff', w: 3 },
	bounce: { head: 'rgba(210,240,255,1)', tail: 'rgba(140,190,255,0)', glow: '#9cc8ff', w: 1.6 }
};

/** a throwing knife, pointing along +x, centred on its balance point */
function knife(c: Ctx) {
	c.fillStyle = '#1c1d20';
	c.fillRect(-10, -1.8, 8, 3.6);
	c.fillStyle = '#6b5a3a';
	c.fillRect(-9, -0.6, 6, 1.2);
	c.fillStyle = '#9aa1a8';
	c.fillRect(-2.5, -3, 1.6, 6);
	const bl = c.createLinearGradient(0, -2.4, 0, 2.4);
	bl.addColorStop(0, '#f2f5f8');
	bl.addColorStop(1, '#8c949c');
	c.fillStyle = bl;
	c.beginPath();
	c.moveTo(-1, -2.2);
	c.lineTo(9, -1.2);
	c.lineTo(12, 0.4);
	c.lineTo(-1, 2.2);
	c.closePath();
	c.fill();
}

export interface View {
	op: string;
	/** device px per world px (the camera's VW wide view fills the canvas) */
	scale: number;
	pw: number;
	ph: number;
	/** the player's gun picture (their camo), drawn in their hands */
	gun?: GunPic | null;
	/** the gun slung on your back (weapon slots), if one shows there */
	back?: GunPic | null;
	/** the key label for the body hints ("E: GRAB", "HOLD E … THROW"); touch shows the button name */
	grabKey?: string;
	/** the gadget key's label for the gadget readout (T, or GADGET on touch) */
	gadgetKey?: string;
	/** false = no screen shake (Settings / reduced motion) */
	shake?: boolean;
	/** only the world, nothing on the screen (no grade, grain, arrows, HUD, cards): the Level maker draws the level in
	 * windows side by side (MadnessLevelMaker.svelte) */
	bare?: boolean;
	/** speedruns: your best run's ghost (ghost.ts), painted see-through behind you, and how visible (0 … 1) */
	ghost?: Fighter | null;
	ghostA?: number;
}

/**
 * The war-film look over the whole picture (ritningar/art-style/STILGUIDE.md §8, 2026-11-30): a teal tone in the
 * shadows, warm light from the left, a dark vignette (green in Holk Time). Screen space, VW × VH.
 */
export function filmGrade(c: Ctx, VW: number, VH: number, holk = false) {
	c.save();
	c.globalCompositeOperation = 'soft-light';
	c.fillStyle = 'rgba(30,90,105,0.38)';
	c.fillRect(0, 0, VW, VH);
	c.globalCompositeOperation = 'screen';
	const wg = c.createLinearGradient(0, 0, VW, 0);
	wg.addColorStop(0, 'rgba(255,170,90,0.14)');
	wg.addColorStop(0.6, 'rgba(255,170,90,0)');
	c.fillStyle = wg;
	c.fillRect(0, 0, VW, VH);
	c.restore();
	const vg = c.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VH * 0.95);
	vg.addColorStop(0, holk ? 'rgba(60,255,90,0)' : 'rgba(10,4,2,0)');
	vg.addColorStop(1, holk ? 'rgba(60,255,90,0.34)' : 'rgba(10,4,2,0.48)');
	c.fillStyle = vg;
	c.fillRect(0, 0, VW, VH);
}

/** a ready-made noise tile, made once; null where there's no DOM (the Node tests) */
let grainTile: HTMLCanvasElement | null | undefined;
let grainPat: CanvasPattern | null = null;
/** film grain at 7 %, in device pixels (pw × ph); it jumps every frame unless motion is off (then it stands still) */
export function filmGrain(c: Ctx, pw: number, ph: number, moving: boolean) {
	if (grainTile === undefined) {
		grainTile = null;
		if (typeof document !== 'undefined') {
			const cv = document.createElement('canvas');
			cv.width = cv.height = 256;
			const d = cv.getContext('2d');
			if (d) {
				const im = d.createImageData(256, 256);
				let seed = 9;
				for (let i = 0; i < im.data.length; i += 4) {
					seed = (seed * 16807) % 2147483647;
					const v = seed & 255;
					im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
					im.data[i + 3] = (seed >> 8) & 255;
				}
				d.putImageData(im, 0, 0);
				grainTile = cv;
			}
		}
	}
	if (!grainTile) return;
	if (!grainPat) grainPat = c.createPattern(grainTile, 'repeat');
	if (!grainPat) return;
	c.save();
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 0.07;
	const ox = moving ? Math.floor(Math.random() * 256) : 0, oy = moving ? Math.floor(Math.random() * 256) : 0;
	c.translate(ox, oy);
	c.fillStyle = grainPat;
	c.fillRect(-ox, -oy, pw, ph);
	c.restore();
}

/** the Madness call-outs ("BREACH!", "SHOWDOWN", "GET IN!"): the score's fire gradient from the top (STILGUIDE §3) */
function fireText(c: Ctx, y: number, size: number, a: number) {
	c.globalAlpha = a;
	const g = c.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
	g.addColorStop(0, WF.scoreTop);
	g.addColorStop(0.5, WF.scoreMid);
	g.addColorStop(1, WF.scoreBot);
	return g;
}

export function render(c: Ctx, g: Mayhem, v: View) {
	meleeKit = g.melee;
	// a Madness special: the car run fills the screen
	if (g.special?.run) {
		drawCarRun(c, g.special.run, v.pw, v.ph, v.shake !== false, CAR_RIDE);
		return;
	}
	// the drift run fills the screen too
	if (g.special?.drift) {
		drawDrift(c, g.special.drift, v.pw, v.ph, v.shake !== false, g.ride);
		return;
	}
	if (g.special?.room) {
		drawBreach(c, g.special.room, v.pw, v.ph, v.gun ?? null, v.shake !== false);
		return;
	}
	if (g.special?.loot) {
		drawLootRush(c, g.special.loot, v.pw, v.ph);
		return;
	}
	if (g.special?.smoke) {
		drawSmokeOff(c, g.special.smoke, v.pw, v.ph);
		return;
	}
	if (g.special?.mini) {
		drawMini(c, g.special.mini, v.pw, v.ph);
		return;
	}
	if (g.special?.arc) {
		drawArc(c, g.special.arc, v.pw, v.ph, v.shake !== false);
		return;
	}
	const s = v.scale;
	const sx = g.shake ? (Math.random() - 0.5) * g.shake : 0;
	const sy = g.shake ? (Math.random() - 0.5) * g.shake : 0;
	const cx = g.cam.x - sx;
	const cy = g.cam.y - sy;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.fillStyle = '#000';
	c.fillRect(0, 0, v.pw, v.ph);
	c.setTransform(s, 0, 0, s, -cx * s, -cy * s);
	let painted = false;
	if (g.cave) drawCaveBack(c, g, cx, cy, VW, VH);
	else if (g.home) drawHomeBack(c, g, cx, cy, VW, VH);
	else if (g.level.backdrop && paintedBack(c, g.level.backdrop, s, cx, cy)) painted = true;
	else if (g.level.scenePic && scenePicBack(c, g.level.scenePic, cx, cy)) painted = true;
	else {
		const bg = background(g.arena, s);
		const ov = 1.5 / s;
		for (let tx = Math.floor(cx / W) * W; tx < cx + VW; tx += W) c.drawImage(bg, tx, 0, W + ov, H);
	}
	// tall levels: the arena's tile keeps going up to the world's top
	const up = g.top < 0 && cy < 40 && !g.cave && !painted ? upperTile(g.arena.id, s) : null;
	if (up) {
		const ov = 1.5 / s;
		for (let ty = 40 - UH; ty + UH > Math.max(cy, g.top - UH); ty -= UH)
			for (let tx = Math.floor(cx / W) * W; tx < cx + VW; tx += W) c.drawImage(up, tx, ty, W + ov, UH + ov);
	}
	// the arena's live bits over the baked picture: flames, smoke, sparks, dust, the searchlight chopper
	if (!g.cave && !g.home && !g.level.scenePic) drawArenaFx(c, g.arena.id, cx, cy, VW, VH, g.t, v.shake !== false, firesOf(g), Math.min(s, 3));
	const L = g.level;
	const inView = (x0: number, x1: number) => x1 > cx - 40 && x0 < cx + VW + 40;
	if (g.cave) drawCaveRock(c, g, cx, cy, VW, VH, s);
	// pits: the gaps between ground segments (and before / after them)
	let gx = 0;
	for (const [a, b] of [...L.ground].sort((p, q) => p[0] - q[0])) {
		if (a > gx && inView(gx, a) && !g.cave) pit(c, gx, a, g.arena.id, g.t);
		gx = Math.max(gx, b);
	}
	if (gx < g.w && inView(gx, g.w) && !g.cave) pit(c, gx, g.w + 60, g.arena.id, g.t);
	for (const p of L.platforms) if (inView(p.x, p.x + p.w) && p.y > cy - 20 && p.y < cy + VH + 80) (g.cave ? cavePlank(c, p) : g.home ? homeTable(c, p) : platform(c, g.arena.id, p));
	for (const m of g.movers)
		if (inView(m.x, m.x + m.w)) {
			platform(c, g.arena.id, m);
			moverDeco(c, m, g.t);
		}
	for (const b of L.belts ?? []) if (inView(b.x, b.x + b.w)) belt(c, b.x, b.y ?? FLOOR, b.w, b.speed, g.t);
	for (const k of g.crumbles) if (inView(k.x, k.x + k.w)) plank(c, k, g.t);
	for (const pd of L.pads ?? []) if (inView(pd.x, pd.x + PAD_W)) pad(c, pd.x, pd.y ?? FLOOR, g.t);
	for (const sp of L.spikes ?? []) if (inView(sp.x, sp.x + sp.w)) spikes(c, sp.x, sp.w, sp.y ?? FLOOR);
	for (let i = 0; i < g.cps.length; i++) if (inView(g.cps[i].x - 10, g.cps[i].x + 40)) flag(c, g.cps[i].x, g.checkpoint > i, g.t, g.cps[i].y);
	if (inView(L.exit - 50, L.exit + 60) && !g.home) exitDoor(c, L.exit, g.t, L.exitY ?? FLOOR);
	if (g.kebab && inView(L.exit, L.exit + 90)) drawJeeven(c, L.exit, L.exitY ?? FLOOR, g.player, g.t);
	if (L.secret && inView(L.secret.x - 40, L.secret.x + 40)) secretVent(c, L.secret.x, L.secret.y, g.t);
	g.rooms.forEach((r, i) => {
		if (inView(r.x0, r.x1)) roomBack(c, r, i + 1);
	});
	for (const l of g.lasers) if (inView(l.x - 10, l.x + 10)) laser(c, l, g.t);
	for (const b of g.blocks) {
		if (b.gone || !inView(b.x - 12, b.x + b.w + 12)) continue;
		if (g.cave && (b.kind === 'wall' || b.y > cy + VH + 20 || b.y + b.h < cy - 20)) continue;
		if (g.home && b.kind === 'wall') homeBlock(c, b);
		else if (g.cave && b.kind === 'cracked') caveCracked(c, b, g.cave.def.hard.includes(b.id), g.t);
		else if (b.kind === 'door') {
			if (isWallDoor(b)) wallDoor(c, g.arena.id, b, g.t, alarmDoorLook(g.stealth, b));
			else door(c, b, g.t);
		} else if (b.kind === 'gate') {
			// a gate: the doorway always glows (purple = a room waits behind it, green once you've been through)
			wallDoor(c, g.arena.id, { ...b, openT: 1 }, g.t, b.open ? { col: '#3bff6a', sign: 'OPEN', field: '#3bff6a' } : { col: '#b46bff', sign: 'ROOM', field: '#b46bff' });
		}
		else if (b.kind === 'cracked') cracked(c, b);
		else if (b.kind === 'barricade') barricade(c, b, L.blocks.find((x) => x.id === b.id)?.hp ?? BARRICADE_HP, g.t);
		else wallBlock(c, g.arena.id, b);
	}
	for (const k of g.crushers) if (inView(k.x - 10, k.x + k.w + 10)) press(c, k, g.t);
	for (const sw of g.switches) if (inView(sw.x - 12, sw.x + 12)) switchBox(c, sw, g.t);
	for (const r of g.rooms)
		if (r.entered && !r.done && inView(r.exit.x - 30, r.exit.x + 30)) roomExit(c, r.exit.x, r.exit.y, r.cleared, g.t, Math.abs(g.player.x - r.exit.x) < 60 && Math.abs(g.player.y - r.exit.y) < 40);
	const pNear = g.portalNear;
	for (const o of g.portals) if (inView(o.x - 30, o.x + 30)) portalDoor(c, o, g.t, pNear === o ? (v.grabKey ?? 'E') : null);
	for (const k of g.crates) if (!k.gone && inView(k.x, k.x + k.w)) crate(c, k);
	for (const b of g.barrels) if (b.alive && inView(b.x - 12, b.x + 12)) barrel(c, b.x, b.y, g.t, b.fuse);
	for (const k of g.keys) if (!k.taken && inView(k.x - 12, k.x + 12)) keyCard(c, k, g.t);
	// speedrun gear (gear.ts): cables, hook rings, things to take, the rope
	drawGear(c, g.gear, g.player, g.t, inView, v.grabKey ?? 'E');
	// climb surfaces (climb.ts): drainpipes, fences, ladders, ropes
	if (g.climb.climbs.length) drawClimbs(c, g.climb, g.t, inView);
	if (g.cave) drawCaveProps(c, g, inView);
	if (g.home) drawHomeProps(c, g, inView);
	void CEIL;

	for (const sp of g.splats) drawSplat(c, sp);
	peePuddle(c, g);
	for (const k of g.corpses) drawCorpse(c, k, v.op, g.t);
	if (g.butt) drawButt(c, g.butt, g.t);
	for (const k of g.pickups) if (k.heal > 0) burger(c, k.x, k.y, g.t);
	for (const k of g.pickups) if (k.cash && inView(k.x - 14, k.x + 14)) cashBundle(c, k.x, k.y, g.t, k.spin, k.onGround, k.life);
	// a holk on the floor (Holk Haze): small, glowing green, blinking before it fades
	for (const k of g.pickups) {
		if (!k.haze || !inView(k.x - 20, k.x + 20) || (k.life < 3 && Math.floor(k.life * 6) % 2)) continue;
		c.save();
		c.translate(k.x, k.y - 4 + (k.onGround ? Math.sin(g.t * 4) * 1.5 : 0));
		c.rotate(k.onGround ? -0.2 : g.t * k.spin);
		c.globalCompositeOperation = 'lighter';
		glow(c, 0, 0, 18, 18, '#8cc46a', 0.5);
		c.globalCompositeOperation = 'source-over';
		c.fillStyle = '#f2ead6';
		c.beginPath();
		c.moveTo(-9, -1.4);
		c.lineTo(9, -3);
		c.lineTo(9, 3);
		c.lineTo(-9, 1.4);
		c.fill();
		c.fillStyle = '#ff9a3a';
		c.fillRect(9, -3, 2, 6);
		c.fillStyle = '#4a9a3a';
		c.fillRect(0, -1, 3, 2);
		c.restore();
	}
	for (const k of g.pickups) {
		if (!k.knife || !inView(k.x - 20, k.x + 20)) continue;
		c.save();
		c.translate(k.x, k.y);
		// stuck in a wall / the floor at the angle it hit; loose ones spin, then lie flat
		c.rotate(k.onGround ? (k.ang ?? 0) : g.t * k.spin);
		if (k.onGround && k.ang) c.translate(-6, 0);
		glow(c, 1, 0, 14, 6, '#ffe6c0', 0.35 + Math.sin(g.t * 5) * 0.15);
		knife(c);
		c.restore();
	}

	// gadget crates (gadgets.ts): the name when you're close, the swap key when yours is different
	for (const k of g.pickups)
		if (k.gadget && k.life > 0 && inView(k.x - 30, k.x + 30)) drawCrate(c, k, g.t, Math.abs(k.x - g.player.x) < 70 && Math.abs(k.y - g.player.y) < 110, g.kit.near === k ? (v.grabKey ?? 'E') : null);

	// a camper's laser while they line up a shot
	for (const e of g.enemies) {
		if (e.charge <= 0) continue;
		const m = g.muzzle(e);
		c.strokeStyle = `rgba(255,30,30,${0.25 + e.charge * 0.55})`;
		c.lineWidth = 1 + e.charge;
		c.beginPath();
		c.moveTo(m.x, m.y);
		c.lineTo(m.x + Math.cos(e.aim) * 1400, m.y + Math.sin(e.aim) * 1400);
		c.stroke();
	}

	// soft contact shadows on whatever they stand over
	const groundUnder = (x: number, y: number) => {
		let gy = L.ground.some(([a, b]) => x >= a && x <= b) ? FLOOR : H + 200;
		for (const pl of g.plats) if (x > pl.x && x < pl.x + pl.w && pl.y >= y - 1 && pl.y < gy) gy = pl.y;
		for (const sd of g.solids()) if (x > sd.x && x < sd.x + sd.w && sd.y >= y - 1 && sd.y < gy) gy = sd.y;
		return gy;
	};
	for (const f of [...g.enemies, ...(g.player.hp > 0 ? [g.player] : [])]) {
		const gy = groundUnder(f.x, f.y);
		if (gy < H && gy - f.y < 400) contactShadow(c, f.x, gy, f.scale, gy - f.y);
	}
	drawFieldsBack(c, g.kit, g.t);
	// (an enemy that plays a part in a scene is drawn by the scene, engine.ts startScene)
	for (const e of g.enemies) if (!g.cut?.hide.has(e.uid)) danceAround(c, e, g.t, () => drawEnemy(c, e, g.t));
	// squad mates (the squad call): their own look, a green name tag and a ring showing the time they have left
	for (const a of g.allies) {
		if (!inView(a.x - 30, a.x + 30) || !a.ally) continue;
		paintFigure(c, LOOKS[a.ally] ?? LOOKS.abscar, a.x, a.y, a.scale, poseOf(a, g.t), a.uid);
		const ty = a.y - (RIG.top + 12) * a.scale;
		c.save();
		c.font = popupFont(8);
		c.textAlign = 'center';
		c.lineWidth = 3;
		c.lineJoin = 'round';
		c.strokeStyle = 'rgba(8,12,10,0.72)';
		c.strokeText(a.tag, a.x, ty);
		c.fillStyle = FRIEND;
		c.fillText(a.tag, a.x, ty);
		c.strokeStyle = alpha(FRIEND, 0.8);
		c.lineWidth = 2;
		c.beginPath();
		c.arc(a.x, ty - 10, 4, -Math.PI / 2, -Math.PI / 2 + Math.max(0, (a.allyT ?? 0) / 10) * Math.PI * 2);
		c.stroke();
		c.restore();
	}
	for (const e of g.enemies) if (e.burn && inView(e.x - 30, e.x + 30)) onFire(c, e, g.t);
	// hacked enemies fight for you (the hack special's reward): a green tag over them
	c.textAlign = 'center';
	for (const e of g.enemies) {
		if (!e.hacked || e.hacked <= 0 || e.hp <= 0 || !inView(e.x - 30, e.x + 30)) continue;
		c.font = popupFont(9);
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(8,12,10,0.72)';
		c.fillStyle = alpha(FRIEND, 0.78 + Math.sin(g.t * 8) * 0.22);
		c.strokeText('HACKED', e.x, e.y - 118 * e.scale);
		c.fillText('HACKED', e.x, e.y - 118 * e.scale);
	}
	c.textAlign = 'start';
	// Holk Haze: a green swirl over the confused ones
	if (g.hazeT > 0)
		for (const e of g.enemies) {
			if (e.foe === undefined || !inView(e.x - 20, e.x + 20)) continue;
			const hy = e.y - (RIG.top + 20) * e.scale;
			c.strokeStyle = 'rgba(140,255,120,0.85)';
			c.lineWidth = 1.5;
			c.beginPath();
			for (let a = 0; a < Math.PI * 4; a += 0.3) {
				const r = a * 1.1, an = a + g.t * 6;
				const x = e.x + Math.cos(an) * r, y = hy + Math.sin(an) * r * 0.4;
				if (a === 0) c.moveTo(x, y);
				else c.lineTo(x, y);
			}
			c.stroke();
		}
	// the car run: always Abscar's V70 (drawn to your size); the drift run: your garage car, otherwise its coupé
	if (g.special?.kind === 'car' && g.special.phase === 'arrive')
		drawRideArriving(c, CAR_RIDE, g.special.carX, g.player.y, g.special.t, g.special.t < CAR_ARRIVE, g.carSize);
	else if (g.special?.kind === 'drift' && g.special.phase === 'arrive')
		drawRideArriving(c, g.ride ?? DRIFT_RIDE, g.special.carX, g.player.y, g.special.t, g.special.t < CAR_ARRIVE, g.carSize);
	if (g.special?.kind === 'breach' && g.special.phase === 'arrive') drawBreachDoor(c, g.special.carX, g.player.y, g.special.t, BREACH_ARRIVE);
	for (const m of g.mates) drawMate(c, m, v.op, g.t, g.chutes.has(m.uid));
	// the Studio's recording stage: the scene's others stand where they are (sceneRec.ts)
	g.level.standIns?.forEach((o, i) => {
		contactShadow(c, o.x, FLOOR + o.y, 1, 0);
		paintFigure(c, LOOKS[o.who] ?? LOOKS.random, o.x, FLOOR + o.y, 1, { facing: o.face, aim: o.face > 0 ? 0.55 : Math.PI - 0.55, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: g.t + i, hang: true }, 40 + i, null);
	});
	if (v.ghost && !g.intro) drawGhost(c, v.ghost, v.op, g.t, v.ghostA ?? 1);
	// the Showdown is seen in first person (2026-11-29, the user): no figure of you, a gun at the bottom of the screen instead
	if (g.cut) cutActors(c, g, v.op);
	else if (g.player.hp > 0 && !g.inCar && g.special?.kind !== 'showdown') {
		// Run Home: a flip spins you round your middle; the bag swings in your other hand
		const flip = g.home?.flipA ?? 0;
		const pv = g.player;
		if (flip) {
			c.save();
			c.translate(pv.x, pv.y - 45);
			c.rotate(flip * pv.facing);
			c.translate(-pv.x, -(pv.y - 45));
		}
		if (g.intro) introPlayer(c, g, pv, v.op);
		else if (g.sativaToke > 0) sativaDrag(c, g, pv, v.op);
		else drawPlayer(c, pv, v.op, g.t, v.gun ?? null, g.windup >= 0 ? Math.max(0.05, g.windK()) : 0, g.gymGrow, g.windup >= 0 && !g.autoSwing ? g.swingA : undefined, climbPose(g.climb) ?? (g.kebab ? { carry: true } : undefined), v.back ?? null);
		if (g.pee > 0) peeStream(c, g);
		if (g.munchT > 0 && pv.hp > 0) holkCannon(c, pv, g.t);
		if (g.kebab) drawKebab(c, g.kebab, pv, g.t);
		if (g.home?.bag) drawBag(c, pv.x - pv.facing * 10, pv.y - 34 + Math.sin(pv.walk * 3) * 2);
		if (flip) c.restore();
	}
	drawMeleeFx(c, g, g.t);
	// stealth levels: the hiding spots in front of you, then the flashlights and searchlights over everything
	if (g.stealth) {
		drawHideSpots(c, g.stealth, g.player, inView);
		drawStealthLights(c, g.stealth, g.enemies, g.t, inView);
	}
	// a secret gun lying on the floor twinkles now and then
	for (const k of g.pickups) if (k.gun && perkOf(k.gun.id) && inView(k.x - 20, k.x + 20)) twinkle(c, k.x + 10, k.y - 14, g.t + k.uid * 0.37);
	// the PPSh-41 glows as it spins up; the Mosin's golden round glints in the chamber
	if (g.player.hp > 0 && g.player.held) {
		const perk = perkOf(g.player.held.id);
		const m = g.muzzle(g.player);
		if (perk === 'spin' && g.heat > 0.04) {
			c.save();
			c.globalCompositeOperation = 'lighter';
			const r = 7 + g.heat * 13;
			const hg = c.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
			hg.addColorStop(0, `rgba(255,${Math.round(220 - g.heat * 120)},90,${0.25 + g.heat * 0.6})`);
			hg.addColorStop(1, 'rgba(255,40,10,0)');
			c.fillStyle = hg;
			c.fillRect(m.x - r, m.y - r, r * 2, r * 2);
			c.restore();
		} else if (perk === 'gold' && g.player.held.ammo === 1) twinkle(c, m.x - Math.cos(g.player.aim) * 14, m.y - Math.sin(g.player.aim) * 14, g.t * 1.6, '#ffd84a');
	}
	drawClouds(c, g.kit, g.t);

	if (g.flood < Infinity && g.flood < cy + VH + 40) sludge(c, g.flood, cx - 20, cx + VW + 20, g.t, g.arena.id === 'factory');

	// who hasn't seen you yet: a "?" that fills up while they're seeing you; who you can take down
	const td = g.canTakedown();
	c.textAlign = 'center';
	for (const e of g.enemies) {
		if (!e.asleep || !inView(e.x - 20, e.x + 20)) continue;
		const hx = e.x, hy = e.y - 120 * e.scale;
		if (e === td) {
			c.font = popupFont(9);
			c.fillStyle = `rgba(190,140,255,${0.75 + Math.sin(g.t * 8) * 0.25})`;
			c.strokeStyle = 'rgba(0,0,0,0.75)';
			c.lineWidth = 3;
			c.strokeText('CLICK: TAKEDOWN', hx, hy - 4);
			c.fillText('CLICK: TAKEDOWN', hx, hy - 4);
			continue;
		}
		if (e.spot <= 0.02) continue;
		c.font = popupFont(15);
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.8)';
		c.strokeText('?', hx, hy);
		c.fillStyle = 'rgba(255,255,255,0.35)';
		c.fillText('?', hx, hy);
		// the meter: the ? fills from the bottom in yellow → red
		c.save();
		c.beginPath();
		c.rect(hx - 8, hy - 12 * e.spot + 1, 16, 14);
		c.clip();
		c.fillStyle = e.spot > 0.7 ? '#ff4a30' : '#ffd23a';
		c.fillText('?', hx, hy);
		c.restore();
	}

	// a body you can grab, or the one you carry
	const hint = (text: string, x: number, y: number, a: number) => {
		c.font = popupFont(9);
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.75)';
		c.fillStyle = `rgba(255,214,120,${a})`;
		// kept inside the view, so a long hint near the screen's edge isn't cut off
		const half = c.measureText(text).width / 2 + 6;
		x = Math.max(g.cam.x + half, Math.min(g.cam.x + VW - half, x));
		c.strokeText(text, x, y);
		c.fillText(text, x, y);
	};
	const grabKey = v.grabKey ?? 'E';
	const grab = g.player.hp > 0 ? g.canGrab() : null;
	if (grab) hint(`HOLD ${grabKey}: GRAB`, grab.x, grab.y - 34, 0.7 + Math.sin(g.t * 7) * 0.25);
	// an enemy's empty gun flying at you: catch it and send it back
	if (g.catchable()) hint(`${grabKey}: CATCH!`, g.player.x, g.player.y - 128 * g.player.scale, 0.8 + Math.sin(g.t * 14) * 0.2);
	// winding up: the swoosh behind the swinging hand (the power meter over the head is gone, the user 2026-12-01)
	if (g.windup >= 0 && g.player.hp > 0) {
		const k = g.windK();
		c.save();
		if (!g.autoSwing && Math.abs(g.swingW) > 2) {
			// the swoosh: a fading arc behind the swinging hand, brighter and longer the faster it goes
			const pv = g.swingPivot(), rr = (g.windFor === 'body' ? 40 : 46) * g.player.scale;
			const back = Math.min(2.4, Math.abs(g.swingW) * 0.11) * Math.sign(g.swingW);
			c.lineCap = 'round';
			for (let i = 0; i < 4; i++) {
				const a0 = g.swingA - back * (1 - i / 4), a1 = g.swingA - back * (1 - (i + 1) / 4);
				c.strokeStyle = `rgba(255,${Math.round(200 + 50 * k)},${Math.round(140 + 90 * k)},${(0.08 + 0.14 * i) * (0.4 + k)})`;
				c.lineWidth = 2 + i * 1.6 * (0.5 + k);
				c.beginPath();
				c.arc(pv.x, pv.y, rr, Math.min(a0, a1), Math.max(a0, a1));
				c.stroke();
			}
		}
		c.restore();
	}

	// the record button keeps what flies too (takes.ts fx): shots, sparks, blood, smoke
	if (RECORDER.on) RECORDER.fx(g.t, g.parts, g.bullets, g.splats, FLOOR, 1700);
	c.lineCap = 'round';
	for (const b of g.bullets) {
		if (b.holk) {
			// a Holk Cannon smoke ball: a fat green puff with a trail and an ember in it
			const sp = Math.hypot(b.vx, b.vy) || 1;
			c.save();
			for (let i = 3; i >= 0; i--) {
				const tx = b.x - (b.vx / sp) * i * 9, ty = b.y - (b.vy / sp) * i * 9;
				const r = 11 - i * 2;
				c.fillStyle = `rgba(150,230,120,${0.55 - i * 0.12})`;
				c.beginPath();
				c.arc(tx + Math.sin(g.t * 20 + i) * 1.5, ty + Math.cos(g.t * 17 + i) * 1.5, r, 0, Math.PI * 2);
				c.fill();
			}
			c.globalCompositeOperation = 'lighter';
			c.fillStyle = 'rgba(255,150,50,0.9)';
			c.beginPath();
			c.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (b.perk === 'burger') {
			c.save();
			c.translate(b.x, b.y);
			c.rotate(g.t * (b.spin ?? 8));
			c.scale(0.7, 0.7);
			burger(c, 0, 4, 0);
			c.restore();
		} else if (b.perk === 'mini') {
			c.save();
			c.globalCompositeOperation = 'lighter';
			glow(c, b.x, b.y, 8, 8, b.colour ?? '#ffe14a', 0.7);
			c.fillStyle = b.colour ?? '#ffe14a';
			c.beginPath();
			c.arc(b.x, b.y, 2.6, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (b.kind === 'rocket' && b.perk === 'fireworks') {
			// a firework rocket: striped body, a sparkling tail
			c.save();
			c.translate(b.x, b.y);
			c.rotate(Math.atan2(b.vy, b.vx));
			c.fillStyle = '#ff4fd8';
			c.fillRect(-10, -3, 20, 6);
			c.fillStyle = '#ffe14a';
			c.fillRect(-6, -3, 3, 6);
			c.fillRect(1, -3, 3, 6);
			c.fillStyle = '#4ff0ff';
			c.beginPath();
			c.moveTo(10, -3);
			c.lineTo(15, 0);
			c.lineTo(10, 3);
			c.fill();
			c.globalCompositeOperation = 'lighter';
			c.fillStyle = '#fff3a8';
			c.beginPath();
			c.arc(-12, 0, 3 + Math.random() * 2, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (b.kind === 'rocket') {
			drawRocket(c, b.x, b.y, Math.atan2(b.vy, b.vx), g.t);
		} else if (b.kind === 'knife') {
			c.save();
			c.translate(b.x, b.y);
			c.rotate(g.t * (b.spin ?? 20));
			c.scale(1.15, 1.15);
			knife(c);
			c.restore();
		} else if (b.kind === 'thrown') {
			c.save();
			c.translate(b.x, b.y);
			const mp = meleePic(b.gun!.id);
			if (mp) {
				// a melee weapon in the air (a thrown Pitchfork flies point first)
				c.rotate(b.spear ? Math.atan2(b.vy, b.vx) : g.t * (b.spin ?? 10));
				c.drawImage(mp.img, -mp.w / 2, -mp.h / 2, mp.w, mp.h);
			} else {
				const sp = Math.hypot(b.vx, b.vy);
				if (b.skewer || sp > 700) {
					// a hard swing throw: a hot streak behind it (a skewering long gun flies muzzle first)
					const ux = b.vx / (sp || 1), uy = b.vy / (sp || 1), len = Math.min(60, sp / 22);
					const tg = c.createLinearGradient(-ux * len, -uy * len, 0, 0);
					tg.addColorStop(0, 'rgba(255,220,150,0)');
					tg.addColorStop(1, b.skewer ? 'rgba(255,236,190,0.75)' : 'rgba(255,220,160,0.4)');
					c.strokeStyle = tg;
					c.lineWidth = b.skewer ? 5 : 3;
					c.lineCap = 'round';
					c.beginPath();
					c.moveTo(-ux * len, -uy * len);
					c.lineTo(0, 0);
					c.stroke();
				}
				c.rotate(b.skewer ? Math.atan2(b.vy, b.vx) : g.t * (b.spin ?? 10));
				gunShape(c, gunOf(b.gun!.id).kind);
			}
			c.restore();
		} else {
			// a glowing tracer
			const sp = Math.hypot(b.vx, b.vy) || 1;
			const tint = b.perk ? TRACER[b.perk] : null;
			const full = b.perk === 'gold' ? 46 : b.perk === 'cannon' ? 34 : 22;
			// 2026-12-02 (the user: "se till att på alla vapen så kommer kulorna ut ur pipan"): a young shot's streak reaches
			// back to exactly where it left the barrel (no gap in front of the muzzle, never back inside the gun)
			const flown = b.ox !== undefined && b.oy !== undefined && !b.bounced && !b.deflected ? Math.hypot(b.x - b.ox, b.y - b.oy) : Infinity;
			const young = flown < Math.max(60, full * 1.5);
			const len = young ? flown : full;
			const tx = b.x - (b.vx / sp) * len, ty = b.y - (b.vy / sp) * len;
			// war-film tracers: warm yellow-white for yours, hot orange-red for theirs (secret guns keep their tints); a young
			// shot's tail doesn't fade out yet, so the streak is lit right from the muzzle (no dark gap in front of the barrel)
			if (tint) drawTracer(c, tx, ty, b.x, b.y, tint.head, young ? tint.head : tint.tail, tint.glow + '40', tint.w);
			else if (b.mine) drawTracer(c, tx, ty, b.x, b.y, 'rgba(255,244,190,1)', young ? 'rgba(255,200,90,0.9)' : 'rgba(255,180,58,0)', 'rgba(255,170,60,0.22)', 1.4);
			else drawTracer(c, tx, ty, b.x, b.y, 'rgba(255,150,90,1)', young ? 'rgba(255,90,40,0.9)' : 'rgba(255,58,24,0)', 'rgba(255,80,30,0.22)', 1.4);
		}
	}

	drawGadgetsFront(c, g, g.t);

	for (const q of g.parts) {
		const k = Math.max(0, q.life / q.max);
		if (q.kind === 'ghost') {
			// a dash afterimage: the player's own figure, a few spaced-out sharp copies that fade fast
			// (2026-12-01: was many overlapping see-through ones = a blur)
			c.save();
			c.globalAlpha = 0.5 * k * k;
			paintFigure(c, myLook(v.op), q.x, q.y, 1, poseOf(g.player, g.t), 7, null);
			c.restore();
		} else drawPart(c, q, k);
	}

	for (const bo of g.bolts) {
		const k = Math.max(0, bo.life / bo.max);
		const flick = 0.6 + 0.4 * Math.sin(bo.life * 90);
		c.save();
		c.globalCompositeOperation = 'lighter';
		c.lineJoin = 'round';
		c.beginPath();
		c.moveTo(bo.pts[0], bo.pts[1]);
		for (let i = 2; i < bo.pts.length; i += 2) c.lineTo(bo.pts[i], bo.pts[i + 1]);
		c.strokeStyle = `rgba(90,200,255,${0.45 * k * flick})`;
		c.lineWidth = 7;
		c.stroke();
		c.strokeStyle = `rgba(255,255,255,${k * flick})`;
		c.lineWidth = 1.6;
		c.stroke();
		c.restore();
	}

	if (g.cave) drawCaveDark(c, g, cx, cy, VW, VH, v.pw, v.ph, s);
	drawShowdownWorld(c, g);

	const text = (u: (typeof g.popups)[number], x: number, y: number) => {
		const a = Math.max(0, 1 - u.t / 1.3);
		const big = u.tone === 'wave';
		c.font = popupFont(big ? 44 : u.tone === 'madness' ? 30 : u.screen ? 18 : u.tone === 'alert' ? 20 : u.tone === 'head' || u.tone === 'stealth' ? 13 : 11);
		c.lineJoin = 'round';
		c.fillStyle =
			u.tone === 'head' || u.tone === 'alert' ? `rgba(255,70,50,${a})` : u.tone === 'stealth' ? `rgba(196,160,236,${a})` : u.tone === 'madness' ? fireText(c, y - u.t * 24, 30, a) : u.tone === 'combo' ? `rgba(255,214,60,${a})` : u.tone === 'heal' ? `rgba(176,214,132,${a})` : u.tone === 'cash' ? `rgba(255,214,80,${a})` : u.tone === 'gun' ? `rgba(196,218,226,${a})` : `rgba(242,234,216,${a})`;
		c.strokeStyle = `rgba(8,10,10,${a * 0.72})`;
		c.lineWidth = big ? 6 : 3;
		const yy = y - u.t * (big ? 8 : 24);
		c.strokeText(u.text, x, yy);
		c.fillText(u.text, x, yy);
		c.globalAlpha = 1;
	};
	c.textAlign = 'center';
	for (const u of g.popups) if (!u.screen) text(u, u.x, u.y);

	// dust drifting in the light (still in reduced motion)
	if (!g.cave) drawAirDust(c, cx, cy, VW, VH, g.t, g.top < 0, FLOOR, v.shake !== false);

	// screen space: colour grade, vignette (green in Holk Time), arrows to enemies off camera, banners
	if (v.bare) return;
	// Holk Haze: the picture sways in slow waves (strips of the canvas shifted sideways), then a green fog
	if (g.hazeT > 0 && v.shake !== false) {
		const k = Math.min(1, g.hazeT / 1.5, (10 - g.hazeT) / 0.8 + 0.2);
		c.setTransform(1, 0, 0, 1, 0, 0);
		const strip = Math.max(4, Math.round(v.ph / 60));
		for (let y = 0; y < v.ph; y += strip) {
			const off = Math.sin(y * 0.02 + g.t * 3) * 6 * s * k;
			c.drawImage(c.canvas, 0, y, v.pw, strip, off, y, v.pw, strip);
		}
	}
	c.setTransform(s, 0, 0, s, 0, 0);
	drawFreeze(c, g.gear, 0, 0, VW, VH);
	if (g.hazeT > 0) {
		const a = Math.min(1, g.hazeT / 1.5);
		c.save();
		c.globalCompositeOperation = 'soft-light';
		c.fillStyle = `rgba(80,255,90,${0.55 * a})`;
		c.fillRect(0, 0, VW, VH);
		c.restore();
		for (let i = 0; i < 9; i++) {
			const fx = ((i * 97 + g.t * (12 + i * 3)) % (VW + 120)) - 60;
			const fy = 40 + ((i * 53) % (VH - 60)) + Math.sin(g.t + i) * 10;
			const fg = c.createRadialGradient(fx, fy, 0, fx, fy, 60);
			fg.addColorStop(0, `rgba(180,255,170,${0.13 * a})`);
			fg.addColorStop(1, 'rgba(180,255,170,0)');
			c.fillStyle = fg;
			c.fillRect(fx - 60, fy - 60, 120, 120);
		}
		c.font = popupFont(13);
		c.textAlign = 'center';
		c.lineWidth = 4;
		c.strokeStyle = 'rgba(0,0,0,0.8)';
		const ht = `HOLK HAZE ${Math.ceil(g.hazeT)}s`;
		c.strokeText(ht, VW / 2, 50);
		c.fillStyle = '#9dff7a';
		c.fillText(ht, VW / 2, 50);
	}
	filmGrade(c, VW, VH, g.holkOn);
	filmGrain(c, v.pw, v.ph, v.shake !== false);
	c.setTransform(s, 0, 0, s, 0, 0);
	// several enemies in the same direction share one arrow (no pile of chevrons on the edge); the heavy ones first
	const arrowsAt: number[] = [];
	for (const e of [...g.enemies].sort((p, q) => +(q.kind === 'jugg') - +(p.kind === 'jugg'))) {
		const ex = e.x - g.cam.x;
		const ey = e.y - 46 - g.cam.y;
		if (ex > -4 && ex < VW + 4 && ey > 0 && ey < VH) continue;
		// the cave: only the ones after you, close by
		if (g.cave && (e.asleep || Math.hypot(e.x - g.player.x, e.y - g.player.y) > 700)) continue;
		// clamped inside the picture: clear of the film bars, the radar and the HP meter (fxArt arrowSpot)
		const [ax, ay] = arrowSpot(ex, ey, VW, VH);
		let near = false;
		for (let i = 0; i < arrowsAt.length && !near; i += 2) near = Math.abs(arrowsAt[i] - ax) < 10 && Math.abs(arrowsAt[i + 1] - ay) < 12;
		if (near) continue;
		arrowsAt.push(ax, ay);
		drawEnemyArrow(c, ax, ay, Math.atan2(ey - ay, ex - ax), e.kind === 'jugg');
	}
	for (const u of g.popups) if (u.screen) text(u, VW / 2, u.tone === 'wave' ? 120 : 160);
	drawGadgetHud(c, g.kit, VW, VH, v.gadgetKey ?? 'T', g.t);
	// the smoke-off rolling in: the screen fills with smoke
	if (g.special?.kind === 'smoke' && g.special.phase === 'arrive') {
		const k = Math.min(1, g.special.t / SMOKE_ARRIVE);
		// soft warm-grey smoke balls (never sharp edges)
		for (let i = 0; i < 14; i++) {
			const a = i * 2.4;
			smokeBall(c, VW / 2 + Math.cos(a) * (60 + i * 14) * (1.2 - k * 0.4), VH / 2 + Math.sin(a) * (30 + i * 7), (30 + k * 90) * 1.25, 0.35 + k * 0.6, i % 3 ? [150, 146, 136] : [176, 166, 148]);
		}
	}
	// through a portal door: a quick white-purple flash
	if (g.portalT > 0) {
		c.fillStyle = `rgba(235,215,255,${Math.min(0.85, g.portalT * 1.9)})`;
		c.fillRect(0, 0, VW, VH);
	}
	drawShowdownScreen(c, g, VW, VH);
	if (g.home) drawHomeHud(c, g, VW);
	if (g.stealth) drawStealthHud(c, g.stealth, VW, VH, g.t);
	if (g.munchT > 0) drawMunchHud(c, g.munchT, g.munchAte, VW, VH, g.t);
	if (g.intro) introBars(c, g.intro.t);
	warmCard();
	if (g.madnessCard >= 0 && g.madnessFaint) faintVeil(c, Math.min(1, g.madnessCard / FAINT_DELAY));
	else if (g.madnessCard >= 0) drawMadnessCard(c, g.madnessCard, VW, VH, SPECIAL_DELAY, v.shake !== false, g.nextSpecial, g.madnessFills - 1);
	if (g.faintIn > 0) faintVeil(c, g.faintIn / FAINT_IN);
}

/** the Simulation room's faint between specials: black from the edges in, eased */
function faintVeil(c: Ctx, k: number) {
	const a = k * k * (3 - 2 * k);
	c.save();
	const gr = c.createRadialGradient(VW / 2, VH / 2, VH * 0.2 * (1 - a), VW / 2, VH / 2, VW * 0.7);
	gr.addColorStop(0, `rgba(4, 5, 6, ${a * 0.9})`);
	gr.addColorStop(1, `rgba(2, 3, 4, ${Math.min(1, a * 1.15)})`);
	c.fillStyle = gr;
	c.fillRect(0, 0, VW, VH);
	c.restore();
}

// ---------- a scene from the Director playing in the level (scenes.ts, engine "A SCENE IN THE LEVEL") ----------
/** everyone in the scene, drawn where the scene has them instead of you (you = your own look and build) */
function cutActors(c: Ctx, g: Mayhem, op: string) {
	const k = g.cut!;
	paintFx(c, k.shot.fx, k.ax, k.ay, 1, g.t, true);
	for (const a of k.shot.actors) {
		const x = k.ax + a.x, y = k.ay + a.y;
		contactShadow(c, x, k.ay, a.scale, k.ay - y);
		const pic = a.gun?.id ? playerGunPic(a.gun.id, a.gun.kind, null, () => {}) : null;
		const L = a.who === 'you' ? myLook(op) : (LOOKS[a.who] ?? myLook(op));
		paintShot(c, L, x, y, 1, a, pic, a.who === 'you' ? (s) => paintBuilt(c, L, x, y, s, a.pose, 7, pic, g.gymGrow) : undefined);
	}
	paintFx(c, k.shot.fx, k.ax, k.ay, 1, g.t, false);
}

// ---------- the level's opening cutscene (intro.ts, 2026-12-03) ----------

/** the GPT holk from the character select (451 × 241: lit end bottom left, twisted tip top right), loaded on first use
 *  (a URL like figPic's, so the Node tests can load this module) */
const holkUrl = new URL('../assets/mayhem/charselect/holk.webp', import.meta.url).href;
let holkImg: HTMLImageElement | null = null;
function holkPic(): HTMLImageElement | null {
	if (!holkImg && typeof Image !== 'undefined') {
		holkImg = new Image();
		holkImg.src = holkUrl;
	}
	return holkImg?.complete && holkImg.naturalWidth ? holkImg : null;
}
/** the holk at (x, y) = the point it is held at (~68 % / 30 % of the picture), lit end pointing along angle a, len px long */
function holkAt(c: Ctx, x: number, y: number, a: number, len: number, ember: number, facing: number) {
	const im = holkPic();
	// the ember's glow first, at the lit end
	const tip = len * 0.62;
	const ex = x + Math.cos(a) * tip * facing;
	const ey = y + Math.sin(a) * tip;
	c.save();
	c.globalCompositeOperation = 'lighter';
	glow(c, ex, ey, 6 + ember * 9, 6 + ember * 9, '#ff7a24', 0.25 + ember * 0.55);
	c.restore();
	if (!im) return;
	c.save();
	c.translate(x, y);
	c.scale(facing, 1);
	// the picture's own lit end points down-left (≈ 200° from its tip): turn it so the lit end leads along a
	c.rotate(a - Math.PI + 0.33);
	const w = len;
	const h = (len * 241) / 451;
	c.drawImage(im, -w * 0.68, -h * 0.3, w, h);
	c.restore();
}

/** the player during the cutscene: holstered, empty hands strutting in, then the holk at the mouth (painter strike spots) */
function introPlayer(c: Ctx, g: Mayhem, f: Fighter, op: string) {
	const it = g.intro!;
	const ip = introPose(it.t);
	const walking = introPhase(it.t) === 'walk';
	const over: Partial<Pose> = walking ? { gun: null } : { gun: null, strike: { hf: ip.hf, hb: ip.hb } };
	drawPlayer(c, f, op, g.t, null, 0, g.gymGrow, undefined, over);
	const s = f.scale;
	// the painter moves an empty front hand 9 px back on the parts figures: follow it
	const hx = f.x + f.facing * (ip.hf[0] - 9) * s;
	const hy = f.y + ip.hf[1] * s;
	if (ip.holk) holkAt(c, hx + f.facing * 2 * s, hy - 1 * s, ip.tilt, 30 * s, ip.ember, f.facing);
	// the lighter's little flame under the tip
	if (ip.lighter > 0.05) {
		const lx = hx + f.facing * 10 * s;
		const ly = hy + 4 * s;
		c.save();
		c.globalCompositeOperation = 'lighter';
		glow(c, lx, ly - 3, 10 * ip.lighter, 12 * ip.lighter, '#ffb040', 0.8 * ip.lighter);
		c.fillStyle = `rgba(255,226,140,${0.9 * ip.lighter})`;
		c.beginPath();
		c.ellipse(lx, ly - 3 * ip.lighter, 1.6, 4 * ip.lighter, 0, 0, Math.PI * 2);
		c.fill();
		c.restore();
	}
}

/** "Hitta sativan": the drag in mid-air, the intro's own drag pose (holk at the mouth, gun away for a moment) */
function sativaDrag(c: Ctx, g: Mayhem, f: Fighter, op: string) {
	const ip = introPose(INTRO_DRAG_T);
	drawPlayer(c, f, op, g.t, null, 0, g.gymGrow, undefined, { gun: null, strike: { hf: ip.hf, hb: ip.hb } });
	const s = f.scale;
	const hx = f.x + f.facing * (ip.hf[0] - 9) * s;
	const hy = f.y + ip.hf[1] * s;
	holkAt(c, hx + f.facing * 2 * s, hy - 1 * s, ip.tilt, 30 * s, 1, f.facing);
}

/** the flicked holk on the floor (or in the air): glows and blinks before it burns out */
function drawButt(c: Ctx, b: NonNullable<Mayhem['butt']>, t: number) {
	if (b.life < 3 && Math.floor(b.life * 6) % 2) return;
	const ember = b.down ? 0.35 + 0.25 * Math.sin(t * 3.1) : 0.7;
	holkAt(c, b.x, b.y - 1, b.a, 22, ember * Math.min(1, b.life / 6), 1);
}

/** the cutscene's small skip hint, low in the middle above the HUD's own film bar (the page's letterbox frames it already) */
function introBars(c: Ctx, t: number) {
	const a = Math.max(0, Math.min(1, (t - 0.5) / 0.4, (INTRO_LEN - t) / 0.3));
	if (a <= 0.02) return;
	c.save();
	c.globalAlpha = a;
	const w = 104;
	const y = VH - 66;
	hintPlate(c, VW / 2 - w / 2, y, w, 18);
	hudText(c, 'ANY KEY · SKIP', VW / 2, y + 13, 10, undefined, 'center');
	c.restore();
}

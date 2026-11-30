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
import { drawArrivingCar, drawCarRun, drawMunchHud } from './carRunArt.ts';
import { drawSedanSide } from './sedanArt.ts';
import { drawMadnessCard } from './madnessCardArt.ts';
import { drawShowdownScreen, drawShowdownWorld } from './showdownArt.ts';
import { drawDrift } from './driftArt.ts';
import { drawRideArriving } from './rideArt.ts';
import { drawBag, drawHomeBack, drawHomeHud, drawHomeProps, homeBlock, homeTable } from './homeArt.ts';
import { bodyOf, SPIN_T, BREACH_ARRIVE, PEE_T, CAR_ARRIVE, CEIL, CRUMBLE_T, CRUSHER_HEAD, FLOOR, H, PAD_W, SMOKE_ARRIVE, SPECIAL_DELAY, SPIKE_H, VH, VW, W, type Arena, type Corpse, type Fighter, type Mayhem, type Crumble, type Crusher, type Platform } from './engine.ts';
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
import { contactShadow, gunPaint, LOOKS, paintFigure, paintRagdoll, RIG, type GunPic, type Pose } from './painter.ts';
import { myLook } from './myLook.ts';
import { meleePose, type MeleeKit } from './melee.ts';
import { drawMeleeFx, meleePic } from './meleeArt.ts';

/** this frame's melee kit (the player's swing / guard pose) */
let meleeKit: MeleeKit | null = null;

type Ctx = CanvasRenderingContext2D;
// ---------- the arenas (whole world, drawn once per scale into an offscreen canvas) ----------

const bgCache = new Map<string, HTMLCanvasElement>();
function seeded(seed: number) {
	let s = (seed % 2147483646) + 1;
	return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function ceiling(c: Ctx, col: string, lamp: string) {
	c.fillStyle = col;
	c.fillRect(0, 0, W, 34);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	c.fillRect(0, 34, W, 4);
	for (let x = 90; x < W; x += 240) {
		c.fillStyle = lamp;
		c.fillRect(x - 30, 30, 60, 5);
		const g = c.createLinearGradient(0, 35, 0, FLOOR);
		g.addColorStop(0, 'rgba(255,240,200,0.14)');
		g.addColorStop(1, 'rgba(255,240,200,0)');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(x - 30, 35);
		c.lineTo(x + 30, 35);
		c.lineTo(x + 110, FLOOR);
		c.lineTo(x - 110, FLOOR);
		c.fill();
	}
}

function drawOffice(c: Ctx) {
	c.fillStyle = '#2a3236';
	c.fillRect(0, 0, W, H);
	for (let x = 0; x < W; x += 80) {
		c.fillStyle = x % 160 ? '#2e373b' : '#283034';
		c.fillRect(x, 38, 80, FLOOR - 38);
	}
	// night windows with half-open blinds
	const r = seeded(11);
	for (const x of [40, 280, 520, 760]) {
		c.fillStyle = '#0d1424';
		c.fillRect(x, 70, 160, 130);
		for (let i = 0; i < 18; i++) {
			c.fillStyle = 'rgba(255,214,140,0.55)';
			if (r() < 0.5) c.fillRect(x + 8 + r() * 140, 80 + r() * 100, 4, 5);
		}
		c.fillStyle = 'rgba(200,205,210,0.75)';
		for (let y = 72; y < 140; y += 7) c.fillRect(x, y, 160, 3);
		c.strokeStyle = '#151a1d';
		c.lineWidth = 6;
		c.strokeRect(x, 70, 160, 130);
	}
	// cubicle walls + desks with monitors in the back
	for (let x = 20; x < W; x += 160) {
		c.fillStyle = '#3d4a50';
		c.fillRect(x, FLOOR - 70, 120, 70);
		c.fillStyle = '#4a585f';
		c.fillRect(x, FLOOR - 70, 120, 5);
		c.fillStyle = '#111';
		c.fillRect(x + 40, FLOOR - 92, 34, 22);
		c.fillStyle = 'rgba(80,180,255,0.35)';
		c.fillRect(x + 43, FLOOR - 89, 28, 16);
	}
	c.fillStyle = '#b8d8ec';
	c.fillRect(905, FLOOR - 80, 22, 30);
	c.fillStyle = '#ddd';
	c.fillRect(902, FLOOR - 50, 28, 50);
	ceiling(c, '#1a1f22', '#e8f4ff');
	c.fillStyle = '#3a3f52';
	c.fillRect(0, FLOOR, W, H - FLOOR);
	c.fillStyle = '#4a5068';
	c.fillRect(0, FLOOR, W, 4);
}

function drawDiner(c: Ctx) {
	c.fillStyle = '#3b1414';
	c.fillRect(0, 0, W, H);
	for (let x = 0; x < W; x += 40) {
		c.fillStyle = x % 80 ? '#4a1818' : '#541c1c';
		c.fillRect(x, 0, 40, FLOOR);
	}
	c.fillStyle = '#c9ccd2';
	c.fillRect(0, 300, W, 8);
	for (const x of [70, 300, 530, 760]) {
		c.fillStyle = '#1a2a44';
		c.fillRect(x, 80, 150, 110);
		c.strokeStyle = '#c9ccd2';
		c.lineWidth = 5;
		c.strokeRect(x, 80, 150, 110);
		c.beginPath();
		c.moveTo(x + 75, 80);
		c.lineTo(x + 75, 190);
		c.stroke();
	}
	c.save();
	c.font = 'bold 34px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.shadowColor = '#ff3b7a';
	c.shadowBlur = 22;
	c.fillStyle = '#ffd0e0';
	c.fillText('BURGI BURGERS', W / 2, 72);
	c.restore();
	ceiling(c, '#240c0c', '#fff0d0');
	for (let x = 0; x < W; x += 30)
		for (let y = FLOOR; y < H; y += 20) {
			c.fillStyle = (x / 30 + (y - FLOOR) / 20) % 2 ? '#e8e4da' : '#1f1f22';
			c.fillRect(x, y, 30, 20);
		}
	c.fillStyle = '#c9ccd2';
	c.fillRect(0, FLOOR, W, 4);
}

function drawWarehouse(c: Ctx) {
	const g = c.createLinearGradient(0, 0, 0, FLOOR);
	g.addColorStop(0, '#15181c');
	g.addColorStop(1, '#2a2f35');
	c.fillStyle = g;
	c.fillRect(0, 0, W, H);
	for (let x = 0; x < W; x += 12) {
		c.fillStyle = x % 24 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.12)';
		c.fillRect(x, 38, 12, FLOOR - 38);
	}
	// shelving with boxes in the back
	for (let x = 30; x < W; x += 240) {
		c.fillStyle = '#1b1e22';
		c.fillRect(x, 120, 6, FLOOR - 120);
		c.fillRect(x + 150, 120, 6, FLOOR - 120);
		for (const y of [200, 300, 400]) {
			c.fillStyle = '#1b1e22';
			c.fillRect(x, y, 156, 5);
			c.fillStyle = '#4e3c24';
			c.fillRect(x + 12, y - 30, 40, 30);
			c.fillRect(x + 60, y - 22, 30, 22);
			c.fillRect(x + 100, y - 34, 44, 34);
		}
	}
	ceiling(c, '#0d0f12', '#e8d080');
	c.fillStyle = '#383d44';
	c.fillRect(0, FLOOR, W, H - FLOOR);
	for (let x = -20; x < W; x += 40) {
		c.fillStyle = '#d8b21c';
		c.beginPath();
		c.moveTo(x, FLOOR);
		c.lineTo(x + 20, FLOOR);
		c.lineTo(x + 30, FLOOR + 8);
		c.lineTo(x + 10, FLOOR + 8);
		c.fill();
	}
}

/** the HQ's Simulation room: a dark holo-deck with a glowing grid (2026-11-29) */
function drawSim(c: Ctx) {
	const g = c.createLinearGradient(0, 0, 0, FLOOR);
	g.addColorStop(0, '#04070e');
	g.addColorStop(1, '#0a1626');
	c.fillStyle = g;
	c.fillRect(0, 0, W, H);
	// wall grid
	c.strokeStyle = 'rgba(60,220,255,0.16)';
	c.lineWidth = 1;
	c.beginPath();
	for (let x = 0; x <= W; x += 48) {
		c.moveTo(x + 0.5, 34);
		c.lineTo(x + 0.5, FLOOR);
	}
	for (let y = 58; y < FLOOR; y += 48) {
		c.moveTo(0, y + 0.5);
		c.lineTo(W, y + 0.5);
	}
	c.stroke();
	// big panel seams + light strips
	for (let x = 0; x < W; x += 240) {
		c.fillStyle = 'rgba(0,0,0,0.45)';
		c.fillRect(x, 34, 3, FLOOR - 34);
		const ls = c.createLinearGradient(0, 60, 0, FLOOR - 40);
		ls.addColorStop(0, 'rgba(60,220,255,0)');
		ls.addColorStop(0.5, 'rgba(60,220,255,0.35)');
		ls.addColorStop(1, 'rgba(60,220,255,0)');
		c.fillStyle = ls;
		c.fillRect(x + 118, 60, 3, FLOOR - 100);
	}
	c.save();
	c.font = '900 26px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.shadowColor = '#3cdcff';
	c.shadowBlur = 16;
	c.fillStyle = 'rgba(170,240,255,0.55)';
	c.fillText('SIMULATION ACTIVE', W / 2, 92);
	c.font = '700 11px Bahnschrift, Arial, sans-serif';
	c.fillStyle = 'rgba(120,220,255,0.45)';
	c.fillText('ABSCAR HQ // HOLO-DECK 01 // HOSTILES: UNDEAD', W / 2, 112);
	c.restore();
	ceiling(c, '#05090f', '#9ef0ff');
	// floor: a glowing perspective grid
	c.fillStyle = '#061018';
	c.fillRect(0, FLOOR, W, H - FLOOR);
	c.strokeStyle = 'rgba(60,220,255,0.28)';
	c.beginPath();
	for (let x = -W; x <= W * 2; x += 60) {
		c.moveTo(W / 2 + (x - W / 2) * 0.35, FLOOR);
		c.lineTo(x, H);
	}
	for (let y = FLOOR + 6, k = 6; y < H; k *= 1.5, y = FLOOR + k) {
		c.moveTo(0, y + 0.5);
		c.lineTo(W, y + 0.5);
	}
	c.stroke();
	c.fillStyle = '#3cdcff';
	c.fillRect(0, FLOOR, W, 2);
}

// ---------- chapter 2 arenas: a tile UH tall that repeats upwards (the base picture uses it too) ----------
const UH = 480;

function towerTile(c: Ctx) {
	c.fillStyle = '#0a1230';
	c.fillRect(0, 0, W, UH);
	// distant skyscrapers with lit windows (rows every 24, so the tile repeats cleanly)
	const r = seeded(31);
	for (const [x, w, shade] of [[40, 130, '#121c3e'], [230, 90, '#0f1736'], [390, 160, '#141f44'], [610, 110, '#101a3a'], [790, 140, '#131d40']] as const) {
		c.fillStyle = shade;
		c.fillRect(x, 0, w, UH);
		for (let y = 6; y < UH; y += 24)
			for (let wx = x + 8; wx < x + w - 10; wx += 16) {
				if (r() < 0.32) {
					c.fillStyle = r() < 0.75 ? 'rgba(255,214,140,0.55)' : 'rgba(140,200,255,0.45)';
					c.fillRect(wx, y, 7, 10);
				}
			}
	}
	// the tower's own steel frame in front: columns, X-bracing and a girder at the tile's foot
	c.strokeStyle = 'rgba(150,160,175,0.18)';
	c.lineWidth = 5;
	for (const x0 of [0, 480]) {
		c.beginPath();
		c.moveTo(x0 + 26, 0);
		c.lineTo(x0 + 480, UH - 20);
		c.moveTo(x0 + 480, 0);
		c.lineTo(x0 + 26, UH - 20);
		c.stroke();
	}
	for (const x of [0, 480]) {
		const g = c.createLinearGradient(x, 0, x + 26, 0);
		g.addColorStop(0, '#2a3038');
		g.addColorStop(0.5, '#4a525c');
		g.addColorStop(1, '#2a3038');
		c.fillStyle = g;
		c.fillRect(x, 0, 26, UH);
		c.fillStyle = 'rgba(0,0,0,0.4)';
		for (let y = 12; y < UH; y += 40) c.fillRect(x + 5, y, 3, 3), c.fillRect(x + 18, y, 3, 3);
	}
	c.fillStyle = '#6a2a1c';
	c.fillRect(0, UH - 20, W, 20);
	c.fillStyle = '#8a3a24';
	c.fillRect(0, UH - 20, W, 4);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let x = 10; x < W; x += 30) c.fillRect(x, UH - 12, 3, 3);
	// a red warning light on each column
	c.fillStyle = '#ff3b3b';
	for (const x of [13, 493]) {
		c.beginPath();
		c.arc(x, 200, 3, 0, Math.PI * 2);
		c.fill();
	}
}

function depthsTile(c: Ctx) {
	c.fillStyle = '#101510';
	c.fillRect(0, 0, W, UH);
	// old bricks (30 tall, 16 rows a tile)
	for (let y = 0; y < UH; y += 30)
		for (let x = (y / 30) % 2 ? -30 : 0; x < W; x += 60) {
			c.fillStyle = ((x + y) / 30) % 3 === 0 ? '#1a2219' : '#161d15';
			c.fillRect(x + 1, y + 1, 58, 28);
		}
	// slime running down from the joints
	const r = seeded(53);
	for (let i = 0; i < 26; i++) {
		const x = r() * W, y = r() * UH, h = 20 + r() * 70;
		const g = c.createLinearGradient(0, y, 0, y + h);
		g.addColorStop(0, 'rgba(90,255,90,0.25)');
		g.addColorStop(1, 'rgba(90,255,90,0)');
		c.fillStyle = g;
		c.fillRect(x, y, 3 + r() * 4, h);
	}
	// pipes: two going up, one across
	for (const x of [190, 730]) {
		c.fillStyle = '#25332a';
		c.fillRect(x, 0, 30, UH);
		c.fillStyle = 'rgba(255,255,255,0.08)';
		c.fillRect(x + 5, 0, 5, UH);
		for (let y = 40; y < UH; y += 120) {
			c.fillStyle = '#37473b';
			c.fillRect(x - 4, y, 38, 12);
		}
	}
	c.fillStyle = '#2c3a30';
	c.fillRect(0, 236, W, 22);
	c.fillStyle = 'rgba(255,255,255,0.07)';
	c.fillRect(0, 240, W, 4);
	// glowing fungus
	for (let i = 0; i < 18; i++) {
		const x = r() * W, y = r() * UH;
		const g = c.createRadialGradient(x, y, 0, x, y, 12);
		g.addColorStop(0, 'rgba(140,255,120,0.55)');
		g.addColorStop(1, 'rgba(140,255,120,0)');
		c.fillStyle = g;
		c.fillRect(x - 12, y - 12, 24, 24);
	}
}

// ---------- chapter 3 arenas ----------
function factoryTile(c: Ctx) {
	c.fillStyle = '#1a1d22';
	c.fillRect(0, 0, W, UH);
	// riveted steel wall panels (96 × 120, so the tile repeats cleanly)
	for (let y = 0; y < UH; y += 120)
		for (let x = 0; x < W; x += 96) {
			c.fillStyle = ((x + y) / 24) % 2 ? '#22262c' : '#1e2227';
			c.fillRect(x + 2, y + 2, 92, 116);
			c.fillStyle = 'rgba(255,255,255,0.05)';
			c.fillRect(x + 2, y + 2, 92, 3);
			c.fillStyle = 'rgba(0,0,0,0.45)';
			for (const [rx, ry] of [[8, 8], [86, 8], [8, 110], [86, 110]]) c.fillRect(x + rx, y + ry, 3, 3);
		}
	// big fryer vats in the back, glowing oil at their rims
	for (const x of [120, 600]) {
		const g = c.createLinearGradient(x, 0, x + 220, 0);
		g.addColorStop(0, '#2c3036');
		g.addColorStop(0.5, '#5a626c');
		g.addColorStop(1, '#2c3036');
		c.fillStyle = g;
		c.fillRect(x, 150, 220, 260);
		c.fillStyle = '#3a4048';
		c.fillRect(x - 8, 140, 236, 16);
		const og = c.createLinearGradient(0, 110, 0, 142);
		og.addColorStop(0, 'rgba(255,170,40,0)');
		og.addColorStop(1, 'rgba(255,170,40,0.35)');
		c.fillStyle = og;
		c.fillRect(x, 110, 220, 32);
		c.fillStyle = 'rgba(0,0,0,0.35)';
		for (let y = 180; y < 400; y += 40) c.fillRect(x + 10, y, 200, 3);
		c.fillStyle = '#ffcc22';
		c.fillRect(x + 80, 260, 60, 22);
		c.fillStyle = '#1a1a1a';
		c.font = '900 13px Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillText('HOT', x + 110, 276);
	}
	// pipes across and down
	c.fillStyle = '#4a3a2a';
	c.fillRect(0, 60, W, 18);
	c.fillStyle = 'rgba(255,255,255,0.08)';
	c.fillRect(0, 63, W, 4);
	for (const x of [430, 900]) {
		c.fillStyle = '#3a4a52';
		c.fillRect(x, 0, 22, UH);
		c.fillStyle = 'rgba(255,255,255,0.07)';
		c.fillRect(x + 4, 0, 4, UH);
	}
	// a lit BURGI sign
	c.save();
	c.font = '900 34px Arial Black, sans-serif';
	c.textAlign = 'center';
	c.shadowColor = '#ff6a1a';
	c.shadowBlur = 16;
	c.fillStyle = '#ffb23a';
	c.fillText('BURGI', 480, 120);
	c.font = '800 11px Arial, sans-serif';
	c.shadowBlur = 6;
	c.fillText('INDUSTRIES', 480, 136);
	c.restore();
}

function docksTile(c: Ctx) {
	const g = c.createLinearGradient(0, 0, 0, UH);
	g.addColorStop(0, '#060a1c');
	g.addColorStop(1, '#152040');
	c.fillStyle = g;
	c.fillRect(0, 0, W, UH);
	const r = seeded(91);
	for (let i = 0; i < 60; i++) {
		c.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.5) + ')';
		c.fillRect(r() * W, r() * UH * 0.6, 1.2, 1.2);
	}
	// the moon
	const mg = c.createRadialGradient(760, 90, 0, 760, 90, 70);
	mg.addColorStop(0, 'rgba(255,250,220,0.95)');
	mg.addColorStop(0.35, 'rgba(255,250,220,0.85)');
	mg.addColorStop(0.4, 'rgba(255,250,220,0.15)');
	mg.addColorStop(1, 'rgba(255,250,220,0)');
	c.fillStyle = mg;
	c.fillRect(690, 20, 140, 140);
	// a gantry crane
	c.strokeStyle = '#3a2a24';
	c.lineWidth = 6;
	c.beginPath();
	c.moveTo(150, UH);
	c.lineTo(150, 90);
	c.moveTo(250, UH);
	c.lineTo(250, 90);
	c.moveTo(80, 90);
	c.lineTo(520, 90);
	c.stroke();
	c.lineWidth = 2;
	c.beginPath();
	for (let y = 110; y < UH; y += 50) {
		c.moveTo(150, y);
		c.lineTo(250, y + 50);
		c.moveTo(250, y);
		c.lineTo(150, y + 50);
	}
	c.moveTo(420, 92);
	c.lineTo(420, 210);
	c.stroke();
	c.fillStyle = '#ff3b3b';
	c.beginPath();
	c.arc(520, 88, 3, 0, Math.PI * 2);
	c.fill();
	// stacked containers in the back
	const cols = ['#5a2620', '#1e3a5a', '#2a4a2a', '#6a5020', '#4a2a4a'];
	for (let x = 300, i = 0; x < W; x += 132, i++)
		for (let lv = 0; lv < 2 + (i % 3); lv++) {
			const y = UH - 62 * (lv + 1);
			c.fillStyle = cols[(i + lv * 2) % cols.length];
			c.fillRect(x, y, 128, 60);
			c.fillStyle = 'rgba(0,0,0,0.3)';
			for (let rx = x + 6; rx < x + 124; rx += 8) c.fillRect(rx, y + 4, 2, 52);
			c.fillStyle = 'rgba(0,0,0,0.45)';
			c.fillRect(x, y + 58, 128, 2);
		}
	c.fillStyle = 'rgba(10,16,36,0.35)';
	c.fillRect(0, 0, W, UH);
}

const TILES: Partial<Record<Arena['id'], (c: Ctx) => void>> = { tower: towerTile, depths: depthsTile, factory: factoryTile, docks: docksTile };

function drawTall(c: Ctx, id: Arena['id']) {
	const tile = TILES[id]!;
	for (const y of [40 - UH, 40]) {
		c.save();
		c.translate(0, y);
		tile(c);
		c.restore();
	}
	if (id === 'tower') {
		c.fillStyle = '#2c3034';
		c.fillRect(0, FLOOR, W, H - FLOOR);
		for (let x = 0; x < W; x += 40) {
			c.fillStyle = (x / 40) % 2 ? '#ffcc22' : '#1a1a1a';
			c.fillRect(x, FLOOR, 40, 5);
		}
	} else if (id === 'factory') {
		c.fillStyle = '#34383d';
		c.fillRect(0, FLOOR, W, H - FLOOR);
		for (let x = 0; x < W; x += 24) {
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(x, FLOOR + 10, 12, 3);
		}
		for (let x = -20; x < W; x += 40) {
			c.fillStyle = '#d8b21c';
			c.beginPath();
			c.moveTo(x, FLOOR);
			c.lineTo(x + 20, FLOOR);
			c.lineTo(x + 30, FLOOR + 6);
			c.lineTo(x + 10, FLOOR + 6);
			c.fill();
		}
	} else if (id === 'docks') {
		// wooden pier planks
		c.fillStyle = '#4a3424';
		c.fillRect(0, FLOOR, W, H - FLOOR);
		for (let y = FLOOR; y < H; y += 10) {
			c.fillStyle = (y / 10) % 2 ? '#523a28' : '#45301f';
			c.fillRect(0, y, W, 9);
		}
		c.fillStyle = 'rgba(0,0,0,0.35)';
		for (let x = 30; x < W; x += 90) c.fillRect(x, FLOOR, 3, H - FLOOR);
	} else {
		c.fillStyle = '#1c241c';
		c.fillRect(0, FLOOR, W, H - FLOOR);
		c.fillStyle = 'rgba(90,255,90,0.18)';
		c.fillRect(0, FLOOR, W, 3);
	}
}

/** the repeating tile above the base picture (tall levels) */
function upperTile(id: Arena['id'], scale: number): HTMLCanvasElement | null {
	const tile = TILES[id];
	if (!tile) return null;
	const sc = Math.min(scale, 2.2);
	const key = `up:${id}:${sc.toFixed(3)}`;
	const hit = bgCache.get(key);
	if (hit) return hit;
	const cv = document.createElement('canvas');
	cv.width = Math.ceil(W * sc);
	cv.height = Math.ceil(UH * sc);
	const c = cv.getContext('2d')!;
	c.setTransform(sc, 0, 0, sc, 0, 0);
	tile(c);
	c.fillStyle = 'rgba(0,0,0,0.12)';
	c.fillRect(0, 0, W, UH);
	bgCache.set(key, cv);
	if (bgCache.size > 10) bgCache.delete(bgCache.keys().next().value!);
	return cv;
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
	c.setTransform(s, 0, 0, s, 0, 0);
	if (a.id === 'office') drawOffice(c);
	else if (a.id === 'diner') drawDiner(c);
	else if (a.id === 'warehouse') drawWarehouse(c);
	else if (a.id === 'sim') drawSim(c);
	else drawTall(c, a.id);
	// less flat: a haze that thickens towards the back wall, a sheen on the floor, film grain, darker corners
	const haze = c.createLinearGradient(0, 0, 0, FLOOR);
	haze.addColorStop(0, 'rgba(0,0,0,0.25)');
	haze.addColorStop(0.55, 'rgba(120,130,140,0.06)');
	haze.addColorStop(1, 'rgba(0,0,0,0.18)');
	c.fillStyle = haze;
	c.fillRect(0, 0, W, FLOOR);
	const sheen = c.createLinearGradient(0, FLOOR, 0, H);
	sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
	sheen.addColorStop(0.25, 'rgba(255,255,255,0.02)');
	sheen.addColorStop(1, 'rgba(0,0,0,0.35)');
	c.fillStyle = sheen;
	c.fillRect(0, FLOOR, W, H - FLOOR);
	// a shadow line where the wall meets the floor
	const ao = c.createLinearGradient(0, FLOOR - 14, 0, FLOOR);
	ao.addColorStop(0, 'rgba(0,0,0,0)');
	ao.addColorStop(1, 'rgba(0,0,0,0.35)');
	c.fillStyle = ao;
	c.fillRect(0, FLOOR - 14, W, 14);
	const rnd = seeded(77);
	for (let i = 0; i < 9000; i++) {
		c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
		c.fillRect(rnd() * W, rnd() * H, 0.6, 0.6);
	}
	bgCache.set(key, cv);
	if (bgCache.size > 8) bgCache.delete(bgCache.keys().next().value!);
	return cv;
}

function platform(c: Ctx, theme: Arena['id'], p: Platform) {
	if (theme === 'office') {
		// a mezzanine walkway with a railing
		c.fillStyle = '#5a646a';
		c.fillRect(p.x, p.y, p.w, 8);
		c.fillStyle = '#20262a';
		c.fillRect(p.x, p.y + 8, p.w, 14);
		c.strokeStyle = '#8a959c';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(p.x, p.y - 22);
		c.lineTo(p.x + p.w, p.y - 22);
		for (let x = p.x + 4; x < p.x + p.w; x += 22) {
			c.moveTo(x, p.y - 22);
			c.lineTo(x, p.y);
		}
		c.stroke();
	} else if (theme === 'diner') {
		c.fillStyle = '#d4202c';
		c.fillRect(p.x, p.y, p.w, 9);
		c.fillStyle = '#c9ccd2';
		c.fillRect(p.x, p.y + 9, p.w, 3);
		c.fillStyle = '#7a1218';
		c.fillRect(p.x + 8, p.y + 12, p.w - 16, 20);
	} else if (theme === 'tower') {
		// a steel I-beam with rivets
		c.fillStyle = '#7a838c';
		c.fillRect(p.x, p.y, p.w, 6);
		c.fillStyle = '#3a4048';
		c.fillRect(p.x + 4, p.y + 6, p.w - 8, 12);
		c.fillStyle = '#5a636c';
		c.fillRect(p.x, p.y + 18, p.w, 5);
		c.fillStyle = 'rgba(0,0,0,0.45)';
		for (let x = p.x + 8; x < p.x + p.w - 4; x += 18) c.fillRect(x, p.y + 10, 3, 3);
	} else if (theme === 'sim') {
		// a hard-light platform
		const g = c.createLinearGradient(0, p.y, 0, p.y + 46);
		g.addColorStop(0, 'rgba(60,220,255,0.22)');
		g.addColorStop(1, 'rgba(60,220,255,0)');
		c.fillStyle = g;
		c.fillRect(p.x, p.y + 8, p.w, 38);
		c.fillStyle = 'rgba(20,60,80,0.85)';
		c.fillRect(p.x, p.y, p.w, 8);
		c.fillStyle = '#9ef0ff';
		c.fillRect(p.x, p.y, p.w, 2);
		c.fillStyle = 'rgba(158,240,255,0.5)';
		for (let x = p.x + 10; x < p.x + p.w - 6; x += 20) c.fillRect(x, p.y + 4, 8, 1.5);
	} else if (theme === 'factory') {
		// a steel catwalk with a yellow kick plate
		c.fillStyle = '#ffcc22';
		c.fillRect(p.x, p.y, p.w, 4);
		c.fillStyle = '#4a5058';
		c.fillRect(p.x, p.y + 4, p.w, 8);
		c.fillStyle = 'rgba(0,0,0,0.5)';
		for (let x = p.x + 4; x < p.x + p.w - 4; x += 8) c.fillRect(x, p.y + 6, 4, 4);
		c.strokeStyle = 'rgba(160,170,180,0.6)';
		c.lineWidth = 2;
		c.beginPath();
		c.moveTo(p.x + 6, p.y + 12);
		c.lineTo(p.x + 6, p.y + 30);
		c.moveTo(p.x + p.w - 6, p.y + 12);
		c.lineTo(p.x + p.w - 6, p.y + 30);
		c.stroke();
	} else if (theme === 'docks') {
		// a wooden walkway with rope posts
		c.fillStyle = '#7a5838';
		c.fillRect(p.x, p.y, p.w, 9);
		c.fillStyle = '#4a3220';
		c.fillRect(p.x, p.y + 9, p.w, 6);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		for (let x = p.x + 18; x < p.x + p.w; x += 20) c.fillRect(x, p.y, 2, 9);
		c.fillStyle = '#3a2618';
		c.fillRect(p.x + 4, p.y + 15, 6, 18);
		c.fillRect(p.x + p.w - 10, p.y + 15, 6, 18);
	} else if (theme === 'depths') {
		// a rusty grate with a green glow under it
		const g = c.createLinearGradient(0, p.y, 0, p.y + 40);
		g.addColorStop(0, 'rgba(90,255,90,0.18)');
		g.addColorStop(1, 'rgba(90,255,90,0)');
		c.fillStyle = g;
		c.fillRect(p.x, p.y + 10, p.w, 30);
		c.fillStyle = '#6a5038';
		c.fillRect(p.x, p.y, p.w, 10);
		c.fillStyle = '#2a1e14';
		for (let x = p.x + 5; x < p.x + p.w - 6; x += 12) c.fillRect(x, p.y + 3, 6, 4);
		c.fillStyle = '#8a6a48';
		c.fillRect(p.x, p.y, p.w, 2);
	} else {
		c.fillStyle = '#8a6438';
		c.fillRect(p.x, p.y, p.w, 30);
		c.strokeStyle = '#5a3f20';
		c.lineWidth = 3;
		c.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, 27);
		c.beginPath();
		c.moveTo(p.x, p.y);
		c.lineTo(p.x + p.w, p.y + 30);
		c.stroke();
		c.fillStyle = '#a57a48';
		c.fillRect(p.x, p.y, p.w, 4);
	}
}

// ---------- characters (painter.ts) ----------

const gunShape = gunPaint;

function poseOf(f: Fighter, t: number, wind = 0): Pose {
	const pose: Pose = { facing: f.facing, aim: f.aim, walk: f.walk, onGround: f.onGround, vx: f.vx, recoil: f.recoil, gun: f.held ? gunOf(f.held.id).kind : null, punch: f.punch, t };
	if (wind > 0) pose.wind = wind;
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
			pose.aim = f.aim + f.facing * sw.a;
			if (sw.recoil !== undefined) pose.recoil = sw.recoil;
		}
	}
	return pose;
}

function drawEnemy(c: Ctx, f: Fighter, t: number) {
	const L = LOOKS[f.kind] ?? LOOKS.random;
	paintFigure(c, L, f.x, f.y, f.scale, poseOf(f, t), f.uid, meleePic(f.held?.id));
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
			c.fillStyle = i % 2 ? '#ff2aa8' : '#f2efe6';
			c.beginPath();
			c.moveTo(m.x, cy - 14);
			c.arc(m.x, cy + 6, 34, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
			c.closePath();
			c.fill();
		}
	}
	paintFigure(c, LOOKS[look] ?? LOOKS.random, m.x, m.y, 1, poseOf(m, t), 11 + +m.tag, null);
	c.save();
	c.font = '800 8px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = '#5fd06a';
	c.shadowColor = '#000';
	c.shadowBlur = 3;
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


function drawPlayer(c: Ctx, f: Fighter, op: string, t: number, pic: GunPic | null, wind = 0, grow = 0) {
	// the player's own scale (Munchies makes you bigger); your own look (myLook); the HQ gym (gym.ts) builds you up: bulkier and a bit taller, drawn only
	paintBuilt(c, myLook(op), f.x, f.y, f.scale, poseOf(f, t, wind), 7, meleePic(f.held?.id) ?? pic, grow);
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

function drawCorpse(c: Ctx, k: Corpse, op: string) {
	const f = k.f;
	const L = f.player ? myLook(op) : (LOOKS[f.kind] ?? LOOKS.random);
	c.save();
	c.globalAlpha = k.t > 9 ? Math.max(0, 1 - (k.t - 9) / 2) : 1;
	paintRagdoll(c, L, k.rag.p, k.rag.s, k.rag.facing, k.t, f.uid);
	c.restore();
}

/** a bundle of loot cash: a green banknote stack with a paper band, a soft gold glow, blinking before it fades */
function cashBundle(c: Ctx, x: number, y: number, t: number, spin: number, onGround: boolean, life: number) {
	if (life < 3 && Math.floor(life * 6) % 2) return;
	c.save();
	c.translate(x, y - 3 + (onGround ? Math.sin(t * 4 + x) * 1.2 : 0));
	c.rotate(onGround ? -0.08 : t * spin);
	c.shadowColor = 'rgba(255,220,90,0.75)';
	c.shadowBlur = 6 + Math.sin(t * 6 + x) * 3;
	c.fillStyle = '#1d5a2a';
	c.fillRect(-10, -3, 20, 8);
	c.shadowBlur = 0;
	c.fillStyle = '#4fa85a';
	c.fillRect(-10, -5, 20, 7);
	c.strokeStyle = '#173f20';
	c.lineWidth = 1;
	c.strokeRect(-9.5, -4.5, 19, 6);
	c.fillStyle = '#9fe0a0';
	c.beginPath();
	c.ellipse(0, -1.5, 3, 2.2, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#f2e6b8';
	c.fillRect(-2.2, -5.5, 4.4, 8.5);
	c.fillStyle = '#1d5a2a';
	c.font = 'bold 6px system-ui, sans-serif';
	c.textAlign = 'center';
	c.fillText('$', 0, 0.6);
	c.restore();
}

/** tracer colours for the secret gun effects (perks.ts) */
const TRACER: Record<string, { head: string; tail: string; glow: string; w: number }> = {
	gold: { head: 'rgba(255,236,140,1)', tail: 'rgba(255,200,40,0)', glow: '#ffc93a', w: 2.6 },
	fire: { head: 'rgba(255,180,80,1)', tail: 'rgba(255,60,20,0)', glow: '#ff5a1a', w: 2 },
	bolt: { head: 'rgba(220,250,255,1)', tail: 'rgba(90,200,255,0)', glow: '#7fdcff', w: 1.8 },
	cannon: { head: 'rgba(255,255,255,1)', tail: 'rgba(200,210,255,0)', glow: '#c8d4ff', w: 3 },
	bounce: { head: 'rgba(210,240,255,1)', tail: 'rgba(140,190,255,0)', glow: '#9cc8ff', w: 1.6 }
};

/** flames licking up a burning enemy (.50 GS) and the orange light around them */
function onFire(c: Ctx, f: Fighter, t: number) {
	const s = f.scale;
	c.save();
	c.globalCompositeOperation = 'lighter';
	const lg = c.createRadialGradient(f.x, f.y - 46 * s, 0, f.x, f.y - 46 * s, 70 * s);
	lg.addColorStop(0, 'rgba(255,140,40,0.32)');
	lg.addColorStop(1, 'rgba(255,60,10,0)');
	c.fillStyle = lg;
	c.fillRect(f.x - 70 * s, f.y - 116 * s, 140 * s, 140 * s);
	for (let i = 0; i < 5; i++) {
		const x = f.x + (i - 2) * 6 * s + Math.sin(t * 9 + i * 2.1) * 2 * s;
		const base = f.y - (18 + ((i * 17) % 50)) * s;
		const h = (16 + Math.sin(t * 13 + i * 1.7) * 6) * s;
		const fg = c.createLinearGradient(x, base, x, base - h);
		fg.addColorStop(0, 'rgba(255,90,20,0.85)');
		fg.addColorStop(0.6, 'rgba(255,190,60,0.7)');
		fg.addColorStop(1, 'rgba(255,240,170,0)');
		c.fillStyle = fg;
		c.beginPath();
		c.moveTo(x - 5 * s, base);
		c.quadraticCurveTo(x - 4 * s, base - h * 0.6, x + Math.sin(t * 11 + i) * 3 * s, base - h);
		c.quadraticCurveTo(x + 4 * s, base - h * 0.6, x + 5 * s, base);
		c.closePath();
		c.fill();
	}
	c.restore();
}

/** a four-point star that flashes now and then (secret guns on the floor, the Mosin's golden round) */
function twinkle(c: Ctx, x: number, y: number, t: number, col = '#fff6c8') {
	const k = Math.max(0, Math.sin(t * 2.4)) ** 6;
	if (k < 0.04) return;
	const r = 2 + k * 5;
	c.save();
	c.globalCompositeOperation = 'lighter';
	c.globalAlpha = k;
	c.fillStyle = col;
	c.shadowColor = col;
	c.shadowBlur = 8;
	c.beginPath();
	c.moveTo(x, y - r);
	c.lineTo(x + r * 0.22, y - r * 0.22);
	c.lineTo(x + r, y);
	c.lineTo(x + r * 0.22, y + r * 0.22);
	c.lineTo(x, y + r);
	c.lineTo(x - r * 0.22, y + r * 0.22);
	c.lineTo(x - r, y);
	c.lineTo(x - r * 0.22, y - r * 0.22);
	c.closePath();
	c.fill();
	c.restore();
}

function burger(c: Ctx, x: number, y: number, t: number) {
	c.save();
	c.translate(x, y - 4 + Math.sin(t * 4) * 2);
	c.fillStyle = '#d98a2b';
	c.beginPath();
	c.ellipse(0, -5, 11, 7, 0, Math.PI, 0);
	c.fill();
	c.fillStyle = '#5bbd3a';
	c.fillRect(-11, -5, 22, 2.5);
	c.fillStyle = '#ffcc33';
	c.fillRect(-10, -2.5, 20, 2);
	c.fillStyle = '#6b3a1f';
	c.fillRect(-11, -0.5, 22, 4);
	c.fillStyle = '#d98a2b';
	c.fillRect(-10, 3.5, 20, 4);
	c.restore();
}

// ---------- level pieces ----------

const KEY_COL = { red: '#ff3b3b', blue: '#3b8bff', yellow: '#ffd23b' } as const;

function pit(c: Ctx, x0: number, x1: number, theme?: Arena['id'], t = 0) {
	if (theme === 'docks') {
		const w = c.createLinearGradient(0, FLOOR, 0, H);
		w.addColorStop(0, '#0a1a30');
		w.addColorStop(1, '#02060e');
		c.fillStyle = w;
		c.fillRect(x0, FLOOR - 1, x1 - x0, H - FLOOR + 2);
		c.fillStyle = 'rgba(160,200,255,0.35)';
		for (let x = x0 + 4; x < x1 - 8; x += 26) c.fillRect(x + Math.sin(t * 2 + x) * 6, FLOOR + 30 + ((x * 7) % 18), 12, 1.5);
		c.fillStyle = '#3a2618';
		for (const x of [x0 - 2, x1 - 8]) c.fillRect(x, FLOOR - 4, 10, H - FLOOR + 4);
		return;
	}
	const g = c.createLinearGradient(0, FLOOR, 0, H);
	g.addColorStop(0, '#07080a');
	g.addColorStop(1, '#000');
	c.fillStyle = g;
	c.fillRect(x0, FLOOR - 1, x1 - x0, H - FLOOR + 2);
	// hazard edges
	for (const x of [x0, x1 - 6]) {
		for (let y = FLOOR; y < FLOOR + 22; y += 8) {
			c.fillStyle = (y / 8) % 2 ? '#ffcc22' : '#1a1a1a';
			c.fillRect(x, y, 6, 8);
		}
	}
	c.fillStyle = 'rgba(255,60,30,0.10)';
	c.fillRect(x0 + 6, H - 40, x1 - x0 - 12, 40);
}

function wallBlock(c: Ctx, theme: Arena['id'], b: { x: number; y: number; w: number; h: number; kind: string }) {
	if (theme === 'docks' && b.kind === 'wall' && b.w >= 60) {
		// a shipping container: its colour from where it stands
		const cols = ['#8a2a22', '#22508a', '#2e6a2e', '#a07a1e', '#6a2e6a'];
		c.fillStyle = cols[Math.abs(Math.round(b.x / 37 + b.y / 53)) % cols.length];
		c.fillRect(b.x, b.y, b.w, b.h);
		c.fillStyle = 'rgba(0,0,0,0.28)';
		for (let x = b.x + 6; x < b.x + b.w - 4; x += 9) c.fillRect(x, b.y + 5, 3, b.h - 10);
		c.fillStyle = 'rgba(255,255,255,0.14)';
		c.fillRect(b.x, b.y, b.w, 3);
		c.strokeStyle = 'rgba(0,0,0,0.6)';
		c.lineWidth = 2;
		c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
		return;
	}
	const base = theme === 'office' ? '#4a5358' : theme === 'diner' ? '#5a2a26' : theme === 'tower' ? '#3a4048' : theme === 'depths' ? '#24302a' : theme === 'factory' ? '#3e444c' : theme === 'docks' ? '#3a3026' : '#5a4a34';
	const g = c.createLinearGradient(b.x, 0, b.x + b.w, 0);
	g.addColorStop(0, base);
	g.addColorStop(0.5, '#6d777c');
	g.addColorStop(1, base);
	c.fillStyle = b.kind === 'shelf' ? '#3a3f44' : g;
	c.fillRect(b.x, b.y, b.w, b.h);
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(b.x, b.y, b.w, 3);
	c.fillStyle = 'rgba(0,0,0,0.35)';
	for (let y = b.y + 14; y < b.y + b.h; y += 18) c.fillRect(b.x, y, b.w, 1.5);
	c.strokeStyle = 'rgba(0,0,0,0.6)';
	c.lineWidth = 1.5;
	c.strokeRect(b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5);
}

function cracked(c: Ctx, b: { x: number; y: number; w: number; h: number }) {
	c.fillStyle = '#7a6e62';
	c.fillRect(b.x, b.y, b.w, b.h);
	for (let y = b.y; y < b.y + b.h; y += 14)
		for (let x = b.x + ((y / 14) % 2 ? -8 : 0); x < b.x + b.w; x += 17) {
			c.fillStyle = (x + y) % 3 ? '#8f8173' : '#83766a';
			c.fillRect(Math.max(b.x, x + 1), y + 1, Math.min(15, b.x + b.w - x - 1), 12);
		}
	c.strokeStyle = '#1b1612';
	c.lineWidth = 2;
	c.beginPath();
	const cx = b.x + b.w / 2;
	c.moveTo(cx - 6, b.y + 40);
	c.lineTo(cx + 5, b.y + 130);
	c.lineTo(cx - 4, b.y + 220);
	c.lineTo(cx + 7, b.y + 300);
	c.lineTo(cx - 3, b.y + 400);
	c.moveTo(cx + 5, b.y + 130);
	c.lineTo(b.x + b.w, b.y + 170);
	c.moveTo(cx - 4, b.y + 300);
	c.lineTo(b.x, b.y + 340);
	c.stroke();
	c.save();
	c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
	c.fillStyle = '#ffcc22';
	c.translate(cx + 3, FLOOR - 90);
	c.rotate(-Math.PI / 2);
	c.textAlign = 'center';
	c.fillText('WEAK', 0, 0);
	c.restore();
}

/** what each lock looks like: the light's colour, the sign over the doorway */
function lockLook(lock: unknown, open: boolean) {
	const L = lock as { key?: keyof typeof KEY_COL; kill?: string; sw?: string } | undefined;
	if (open) return { col: '#3bff6a', sign: 'OPEN', L };
	if (L?.key) return { col: KEY_COL[L.key], sign: `${L.key.toUpperCase()} KEY`, L };
	if (L?.sw) return { col: '#3be8ff', sign: 'SWITCH', L };
	return { col: '#ff3b3b', sign: 'CLEAR AREA', L };
}

/** the shimmer in an open doorway / a portal: swirling rings in the door's colour */
function portalField(c: Ctx, x: number, y: number, w: number, h: number, col: string, t: number, a = 1) {
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	const g = c.createRadialGradient(x + w / 2, y + h * 0.55, 2, x + w / 2, y + h * 0.55, h * 0.7);
	g.addColorStop(0, `rgba(255,255,255,${0.5 * a})`);
	g.addColorStop(0.35, col);
	g.addColorStop(1, 'rgba(0,0,0,0.85)');
	c.globalAlpha = 0.85 * a;
	c.fillStyle = g;
	c.fillRect(x, y, w, h);
	c.strokeStyle = 'rgba(255,255,255,0.55)';
	c.lineWidth = 1.2;
	for (let i = 0; i < 4; i++) {
		const k = (t * 0.7 + i / 4) % 1;
		c.globalAlpha = (1 - k) * 0.8 * a;
		c.beginPath();
		c.ellipse(x + w / 2, y + h * 0.55, w * 0.6 * k + 1, h * 0.55 * k + 1, Math.sin(t + i) * 0.2, 0, Math.PI * 2);
		c.stroke();
	}
	c.restore();
}

/**
 * A door in a solid wall (2026-11-29): a thick wall from the ceiling to the floor in the arena's colours, with a
 * doorway at the bottom. The door's look tells the lock: a steel blast door (clear the area), a key-coloured
 * security door with a card slot, a cyan roll-up shutter (a switch). Open = the panel slides up into the wall and
 * the doorway shimmers like a portal.
 */
function wallDoor(c: Ctx, theme: Arena['id'], b: { x: number; y: number; w: number; h: number; openT: number; lock?: unknown }, t: number, over?: { col: string; sign: string; field: string }) {
	const wx = b.x - 10, ww = b.w + 20;
	const dTop = b.y + b.h - DOOR_H;
	const base = theme === 'office' ? '#3e464b' : theme === 'diner' ? '#4d2622' : theme === 'tower' ? '#323840' : theme === 'depths' ? '#1f2a25' : '#4d402e';
	// the wall: blocks with mortar lines, light on the left edge
	const g = c.createLinearGradient(wx, 0, wx + ww, 0);
	g.addColorStop(0, base);
	g.addColorStop(0.45, '#616a70');
	g.addColorStop(1, base);
	c.fillStyle = g;
	c.fillRect(wx, b.y, ww, b.h);
	c.fillStyle = 'rgba(0,0,0,0.3)';
	for (let y = b.y + 16, i = 0; y < dTop - 4; y += 16, i++) {
		c.fillRect(wx, y, ww, 1.5);
		c.fillRect(wx + (i % 2 ? ww / 2 : ww / 4), y - 16, 1.5, 16);
	}
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.fillRect(wx, b.y, 2, b.h);
	c.fillStyle = 'rgba(0,0,0,0.4)';
	c.fillRect(wx + ww - 2, b.y, 2, b.h);
	// the doorway: a dark opening with a steel frame
	const look = lockLook(b.lock, b.openT > 0);
	const { L } = look;
	const col = over?.col ?? look.col, sign = over?.sign ?? look.sign;
	c.fillStyle = '#07080a';
	c.fillRect(b.x - 4, dTop, b.w + 8, DOOR_H);
	if (b.openT > 0.05) portalField(c, b.x - 4, dTop, b.w + 8, DOOR_H, over?.field ?? (L?.key ? KEY_COL[L.key] : L?.sw ? '#3be8ff' : '#ff4a8a'), t, Math.min(1, b.openT * 1.5));
	// the panel, sliding up into the wall
	const ph = DOOR_H * (1 - b.openT);
	if (ph > 1) {
		const px = b.x - 3, pw = b.w + 6;
		c.save();
		c.beginPath();
		c.rect(px, dTop, pw, ph);
		c.clip();
		const y0 = dTop - (DOOR_H - ph);
		if (L?.sw) {
			// roll-up shutter
			c.fillStyle = '#6d7880';
			c.fillRect(px, y0, pw, DOOR_H);
			c.fillStyle = 'rgba(0,0,0,0.35)';
			for (let y = y0 + 6; y < y0 + DOOR_H; y += 7) c.fillRect(px, y, pw, 2);
			c.fillStyle = '#3be8ff';
			c.fillRect(px, y0 + DOOR_H - 6, pw, 3);
		} else if (L?.key) {
			// security door in the key's colour with a card slot
			const kc = KEY_COL[L.key];
			c.fillStyle = '#41484e';
			c.fillRect(px, y0, pw, DOOR_H);
			c.fillStyle = kc;
			c.fillRect(px, y0 + 20, pw, 6);
			c.fillRect(px, y0 + DOOR_H - 34, pw, 6);
			c.fillStyle = '#16181a';
			c.fillRect(px + pw / 2 - 3, y0 + 54, 6, 14);
			c.fillStyle = kc;
			c.fillRect(px + pw / 2 - 1, y0 + 57, 2, 8);
		} else {
			// steel blast door, hazard foot
			const sg = c.createLinearGradient(px, 0, px + pw, 0);
			sg.addColorStop(0, '#5d666d');
			sg.addColorStop(0.5, '#9aa3a9');
			sg.addColorStop(1, '#4e565c');
			c.fillStyle = sg;
			c.fillRect(px, y0, pw, DOOR_H);
			c.fillStyle = 'rgba(0,0,0,0.3)';
			for (let y = y0 + 24; y < y0 + DOOR_H; y += 30) c.fillRect(px, y, pw, 3);
			for (let x = px; x < px + pw; x += 7) {
				c.fillStyle = (x - px) % 14 ? '#1a1a1a' : '#ffcc22';
				c.fillRect(x, y0 + DOOR_H - 10, 7, 10);
			}
		}
		c.restore();
	}
	// frame + lintel
	c.fillStyle = '#1c2024';
	c.fillRect(b.x - 7, dTop - 6, b.w + 14, 6);
	c.fillRect(b.x - 7, dTop, 3, DOOR_H);
	c.fillRect(b.x + b.w + 4, dTop, 3, DOOR_H);
	// the light + sign over the doorway
	c.save();
	c.shadowColor = col;
	c.shadowBlur = 10 + Math.sin(t * 5) * 3;
	c.fillStyle = col;
	c.fillRect(wx + 2, dTop - 22, ww - 4, 12);
	c.restore();
	c.save();
	c.font = '800 6px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = '#000';
	c.fillText(sign, b.x + b.w / 2, dTop - 13.5);
	c.restore();
}

const PORTAL_COL: Record<PortalStyle, string> = { stash: '#3bff6a', vault: '#ffcf3b', back: '#b46bff' };
const PORTAL_SIGN: Record<PortalStyle, string> = { stash: 'STASH', vault: 'VAULT', back: 'BACK' };
/** a portal door (levels.ts `portals`): a stone arch standing on the floor with a swirling field inside */
function portalDoor(c: Ctx, o: { x: number; y: number; style: PortalStyle }, t: number, near: string | null) {
	const w = 34, h = 96, x0 = o.x - w / 2, y0 = o.y - h;
	const col = PORTAL_COL[o.style];
	c.fillStyle = '#2a2d32';
	c.fillRect(x0 - 6, y0 - 8, w + 12, h + 8);
	c.fillStyle = '#3d4248';
	c.fillRect(x0 - 6, y0 - 8, w + 12, 5);
	portalField(c, x0, y0, w, h, col, t + o.x * 0.01);
	c.save();
	c.shadowColor = col;
	c.shadowBlur = 12;
	c.strokeStyle = col;
	c.lineWidth = 1.5;
	c.strokeRect(x0 - 1, y0 - 1, w + 2, h + 2);
	c.font = '800 8px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = col;
	c.fillText(PORTAL_SIGN[o.style], o.x, y0 - 13);
	if (near) {
		c.fillStyle = '#fff';
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.fillText(`${near}: ENTER`, o.x, y0 - 25);
	}
	c.restore();
}

/** a room's EXIT: a door frame at the room's way out; red and shut until the room is clear, then a green portal */
function roomExit(c: Ctx, x: number, y: number, open: boolean, t: number, near: boolean) {
	const w = 34, h = 96, x0 = x - w / 2, y0 = y - h;
	const col = open ? '#3bff6a' : '#ff3b3b';
	c.fillStyle = '#1c2024';
	c.fillRect(x0 - 6, y0 - 8, w + 12, h + 8);
	if (open) portalField(c, x0, y0, w, h, col, t);
	else {
		c.fillStyle = '#4a2226';
		c.fillRect(x0, y0, w, h);
		c.fillStyle = 'rgba(0,0,0,0.35)';
		for (let yy = y0 + 12; yy < y; yy += 14) c.fillRect(x0, yy, w, 2);
	}
	c.save();
	c.shadowColor = col;
	c.shadowBlur = 12;
	c.fillStyle = col;
	c.fillRect(x0 - 4, y0 - 22, w + 8, 12);
	c.shadowBlur = 0;
	c.font = '800 7px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = '#000';
	c.fillText(open ? 'EXIT' : 'CLEAR ROOM', x, y0 - 13.5);
	if (near && !open) {
		c.fillStyle = '#fff';
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.fillText('CLEAR THE ROOM FIRST', x, y0 - 30);
	}
	c.restore();
}

/** a room's back wall: darker than the level, its name painted big up top, a light strip along the ceiling */
function roomBack(c: Ctx, r: { x0: number; x1: number; top: number; name: string }, n: number) {
	// a tall room: above the arena's picture (which ends at the ceiling) its own wall of panels, pipes and lamps
	if (r.top < 40) {
		const top = r.top - 200;
		const g = c.createLinearGradient(0, top, 0, 40);
		g.addColorStop(0, '#15181d');
		g.addColorStop(1, '#262b32');
		c.fillStyle = g;
		c.fillRect(r.x0, top, r.x1 - r.x0, 40 - top);
		c.fillStyle = 'rgba(0,0,0,0.25)';
		for (let x = r.x0 + 60; x < r.x1; x += 120) c.fillRect(x, top, 3, 40 - top);
		for (let y = 40 - 90; y > top; y -= 90) c.fillRect(r.x0, y, r.x1 - r.x0, 2);
		c.fillStyle = '#3a4048';
		c.fillRect(r.x0, r.top + 14, r.x1 - r.x0, 6);
		for (let x = r.x0 + 140; x < r.x1 - 60; x += 260) {
			c.fillStyle = '#111';
			c.fillRect(x - 1, r.top + 20, 2, 18);
			c.fillStyle = '#ffe6a8';
			c.fillRect(x - 10, r.top + 38, 20, 4);
			const lg = c.createRadialGradient(x, r.top + 44, 2, x, r.top + 90, 120);
			lg.addColorStop(0, 'rgba(255,230,170,0.18)');
			lg.addColorStop(1, 'rgba(255,230,170,0)');
			c.fillStyle = lg;
			c.fillRect(x - 130, r.top + 40, 260, 200);
		}
	}
	c.fillStyle = 'rgba(8,10,14,0.3)';
	c.fillRect(r.x0, 40, r.x1 - r.x0, FLOOR - 40);
	c.save();
	c.font = '800 34px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillStyle = 'rgba(255,255,255,0.06)';
	const midY = Math.max(r.top + 80, 120);
	c.fillText(`ROOM ${n} · ${r.name.toUpperCase()}`, (r.x0 + r.x1) / 2, midY);
	c.restore();
}

function door(c: Ctx, b: { x: number; y: number; w: number; h: number; openT: number; lock?: unknown }, t: number) {
	const hh = b.h * (1 - b.openT);
	// the frame
	c.fillStyle = '#1c2024';
	c.fillRect(b.x - 4, b.y, b.w + 8, 8);
	if (hh > 1) {
		const g = c.createLinearGradient(b.x, 0, b.x + b.w, 0);
		g.addColorStop(0, '#5d666d');
		g.addColorStop(0.5, '#9aa3a9');
		g.addColorStop(1, '#4e565c');
		c.fillStyle = g;
		c.fillRect(b.x, b.y, b.w, hh);
		c.fillStyle = 'rgba(0,0,0,0.3)';
		for (let y = b.y + 30; y < b.y + hh; y += 40) c.fillRect(b.x, y, b.w, 3);
		// hazard foot
		for (let x = b.x; x < b.x + b.w; x += 8) {
			c.fillStyle = (x - b.x) % 16 ? '#1a1a1a' : '#ffcc22';
			c.fillRect(x, b.y + hh - 10, 8, 10);
		}
	}
	// the lock light: key colour, red = clear the area, cyan = a switch, green = open
	const L = b.lock as { key?: keyof typeof KEY_COL; kill?: string; sw?: string } | undefined;
	const col = b.openT > 0 ? '#3bff6a' : L?.key ? KEY_COL[L.key] : L?.sw ? '#3be8ff' : '#ff3b3b';
	const ly = b.w > b.h ? b.y - 12 : b.y + b.h - 120;
	c.save();
	c.shadowColor = col;
	c.shadowBlur = 10 + Math.sin(t * 5) * 3;
	c.fillStyle = col;
	c.fillRect(b.x - 2, ly, b.w + 4, 10);
	c.restore();
	if (b.openT === 0 && L) {
		c.save();
		c.font = '800 7px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = '#000';
		c.fillText(L.key ? 'KEY' : L.sw ? 'SW' : 'CLEAR', b.x + b.w / 2, ly + 7.5);
		c.restore();
	}
}

/** a barricade (2026-11-29): sandbags at the foot, bolted scrap plates and planks up to the ceiling, razor wire
 * along it; holes and bent plates show as it takes damage, a white flash when hit */
export function barricade(c: Ctx, b: { x: number; y: number; w: number; h: number; hp?: number; hitT?: number }, max: number, t: number) {
	const dmg = 1 - Math.max(0, b.hp ?? max) / max;
	let seed = Math.round(b.x * 7.31) | 0;
	const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
	const x0 = b.x, x1 = b.x + b.w, top = b.y, foot = b.y + b.h;
	// back frame: two posts
	c.fillStyle = '#23272b';
	c.fillRect(x0 + 2, top, 5, b.h);
	c.fillRect(x1 - 7, top, 5, b.h);
	// plates and planks stacked up from the sandbags
	let y = foot - 62;
	let i = 0;
	while (y > top + 2) {
		const ph = 46 + rnd() * 40;
		const yy = Math.max(top, y - ph);
		const metal = i % 3 !== 1;
		const tilt = (rnd() - 0.5) * 0.08 + (dmg > 0.5 ? (rnd() - 0.5) * 0.12 : 0);
		c.save();
		c.translate((x0 + x1) / 2, (yy + y) / 2);
		c.rotate(tilt);
		const w = b.w + 10, h = y - yy;
		if (metal) {
			const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
			g.addColorStop(0, '#4b5257');
			g.addColorStop(0.45, '#7d868b');
			g.addColorStop(1, '#41474b');
			c.fillStyle = g;
		} else c.fillStyle = '#8a6236';
		c.fillRect(-w / 2, -h / 2, w, h);
		c.fillStyle = metal ? 'rgba(120,60,30,0.35)' : 'rgba(0,0,0,0.25)';
		c.fillRect(-w / 2, h / 2 - 6, w, 6);
		if (!metal) for (let k = -h / 2 + 10; k < h / 2; k += 11) c.fillRect(-w / 2, k, w, 1.2);
		// bolts / nails
		c.fillStyle = metal ? '#c9ced1' : '#2a1d10';
		for (const bx of [-w / 2 + 4, w / 2 - 6]) for (const by of [-h / 2 + 4, h / 2 - 9]) c.fillRect(bx, by, 2.5, 2.5);
		if (i === 1) {
			// a hazard band
			for (let k = -w / 2; k < w / 2; k += 8) {
				c.fillStyle = Math.round((k + w / 2) / 8) % 2 ? '#1a1a1a' : '#ffcc22';
				c.fillRect(k, -5, 8, 10);
			}
		}
		c.strokeStyle = 'rgba(0,0,0,0.55)';
		c.lineWidth = 1.2;
		c.strokeRect(-w / 2 + 0.6, -h / 2 + 0.6, w - 1.2, h - 1.2);
		c.restore();
		if (yy <= top) break; // the top plate reached the ceiling (without this it looped forever and froze the game)
		y = yy + 4;
		i++;
	}
	// bullet holes as it takes damage
	const holes = Math.round(dmg * 26);
	for (let k = 0; k < holes; k++) {
		const hx = x0 + 3 + rnd() * (b.w - 6), hy = top + 20 + rnd() * (b.h - 90);
		c.fillStyle = '#0b0c0d';
		c.beginPath();
		c.arc(hx, hy, 1.6 + rnd() * 1.6, 0, Math.PI * 2);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,0.25)';
		c.fillRect(hx - 2, hy - 2.5, 2, 1);
	}
	// razor wire coils down the face
	c.strokeStyle = '#b8c0c4';
	c.lineWidth = 1.1;
	for (let wy = top + 30; wy < foot - 80; wy += 120) {
		c.beginPath();
		for (let a = 0; a <= Math.PI * 8; a += 0.35) {
			const px = x0 - 6 + (a / (Math.PI * 8)) * (b.w + 12);
			const py = wy + Math.sin(a) * 7;
			if (a === 0) c.moveTo(px, py);
			else c.lineTo(px, py);
		}
		c.stroke();
		c.fillStyle = '#dfe4e6';
		for (let a = 0; a <= Math.PI * 8; a += Math.PI) c.fillRect(x0 - 6 + (a / (Math.PI * 8)) * (b.w + 12) - 1.5, wy - 1.5, 3, 3);
	}
	// sandbags at the foot
	const bw = 22, bh = 13;
	for (let r = 0; r < 4; r++) {
		const yy = foot - (r + 1) * (bh + 1.5);
		const off = r % 2 ? bw / 2 : 0;
		for (let bx = x0 - 12 - off; bx < x1 + 12; bx += bw) {
			c.fillStyle = r % 2 ? '#8c7d5a' : '#9b8b65';
			c.beginPath();
			c.roundRect(bx, yy, bw - 1.5, bh, 5);
			c.fill();
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(bx + 2, yy + bh - 3, bw - 5, 2);
			c.fillStyle = 'rgba(255,255,255,0.15)';
			c.fillRect(bx + 3, yy + 2, bw - 8, 2);
		}
	}
	// hit flash
	if (b.hitT) {
		c.fillStyle = `rgba(255,255,255,${Math.min(0.45, b.hitT * 4)})`;
		c.fillRect(x0 - 6, top, b.w + 12, b.h);
	}
	// a little health strip once it's been hit
	if (dmg > 0) {
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillRect(x0 - 8, foot - 84, b.w + 16, 5);
		c.fillStyle = dmg > 0.66 ? '#ff4a2a' : '#ffcc22';
		c.fillRect(x0 - 8, foot - 84, (b.w + 16) * (1 - dmg), 5);
	}
	void t;
}

function crate(c: Ctx, k: { x: number; y: number; w: number; h: number }) {
	c.fillStyle = '#9a6a36';
	c.fillRect(k.x, k.y, k.w, k.h);
	c.strokeStyle = '#5a3a18';
	c.lineWidth = 4;
	c.strokeRect(k.x + 2, k.y + 2, k.w - 4, k.h - 4);
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(k.x + 4, k.y + 4);
	c.lineTo(k.x + k.w - 4, k.y + k.h - 4);
	c.moveTo(k.x + k.w - 4, k.y + 4);
	c.lineTo(k.x + 4, k.y + k.h - 4);
	c.stroke();
	c.fillStyle = 'rgba(255,230,180,0.25)';
	c.fillRect(k.x, k.y, k.w, 3);
}

function barrel(c: Ctx, x: number, y: number, t: number, fuse: number) {
	const g = c.createLinearGradient(x - 12, 0, x + 12, 0);
	g.addColorStop(0, '#7a0f0f');
	g.addColorStop(0.45, '#e0302a');
	g.addColorStop(1, '#6a0c0c');
	c.fillStyle = g;
	c.fillRect(x - 12, y - 36, 24, 36);
	c.fillStyle = '#3a0808';
	c.fillRect(x - 13, y - 26, 26, 3);
	c.fillRect(x - 13, y - 12, 26, 3);
	c.fillStyle = '#ffcc22';
	c.beginPath();
	c.moveTo(x, y - 23);
	c.lineTo(x + 6, y - 14);
	c.lineTo(x - 6, y - 14);
	c.closePath();
	c.fill();
	c.fillStyle = '#000';
	c.fillRect(x - 0.8, y - 21, 1.6, 4);
	if (fuse > 0 && Math.sin(t * 60) > 0) {
		c.fillStyle = 'rgba(255,240,180,0.6)';
		c.fillRect(x - 12, y - 36, 24, 36);
	}
}

function laser(c: Ctx, l: { x: number; top: number; bottom: number; on: boolean; warn?: number; cycle?: unknown; cut?: boolean }, t: number) {
	// emitters top and bottom
	c.fillStyle = '#2a2f35';
	c.fillRect(l.x - 7, l.top, 14, 10);
	c.fillRect(l.x - 7, l.bottom - 8, 14, 8);
	if (!l.on) {
		// a blinking one: a dim dotted line, flickering just before it comes back
		const warn = l.warn ?? 0;
		const blinking = !!l.cycle && !l.cut;
		c.fillStyle = blinking ? (warn > 0 && Math.sin(t * 50) > 0 ? '#ff4040' : '#7a2a2a') : '#444';
		c.fillRect(l.x - 2, l.top + 10, 4, 3);
		if (blinking) {
			c.fillStyle = 'rgba(255,60,60,' + (0.12 + warn * 0.4) + ')';
			for (let y = l.top + 16; y < l.bottom - 10; y += 14) c.fillRect(l.x - 1, y, 2, 6);
		}
		return;
	}
	c.save();
	c.globalCompositeOperation = 'lighter';
	const w = 3 + Math.sin(t * 30) * 0.8;
	const g = c.createLinearGradient(l.x - 10, 0, l.x + 10, 0);
	g.addColorStop(0, 'rgba(255,30,30,0)');
	g.addColorStop(0.5, 'rgba(255,40,40,0.55)');
	g.addColorStop(1, 'rgba(255,30,30,0)');
	c.fillStyle = g;
	c.fillRect(l.x - 10, l.top + 10, 20, l.bottom - l.top - 18);
	c.fillStyle = 'rgba(255,220,220,0.95)';
	c.fillRect(l.x - w / 2, l.top + 10, w, l.bottom - l.top - 18);
	c.restore();
}

function switchBox(c: Ctx, sw: { x: number; y: number; on: boolean }, t: number) {
	c.fillStyle = '#20252a';
	c.fillRect(sw.x - 10, sw.y - 14, 20, 28);
	c.strokeStyle = '#8a959c';
	c.lineWidth = 1.5;
	c.strokeRect(sw.x - 10, sw.y - 14, 20, 28);
	const col = sw.on ? '#3bff6a' : '#3be8ff';
	c.save();
	c.shadowColor = col;
	c.shadowBlur = sw.on ? 6 : 8 + Math.sin(t * 6) * 4;
	c.fillStyle = col;
	c.fillRect(sw.x - 5, sw.y - 9, 10, 5);
	c.restore();
	c.strokeStyle = '#d0d6da';
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(sw.x, sw.y + 6);
	c.lineTo(sw.x + (sw.on ? 7 : -7), sw.y - 2);
	c.stroke();
	if (!sw.on) {
		c.save();
		c.font = '800 8px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = 'rgba(59,232,255,' + (0.6 + Math.sin(t * 4) * 0.3) + ')';
		c.fillText('E / SHOOT', sw.x, sw.y - 20);
		c.restore();
	}
}

function keyCard(c: Ctx, k: { colour: keyof typeof KEY_COL; x: number; y: number }, t: number) {
	const y = k.y - 10 + Math.sin(t * 3 + k.x) * 3;
	c.save();
	c.shadowColor = KEY_COL[k.colour];
	c.shadowBlur = 14;
	c.fillStyle = KEY_COL[k.colour];
	c.translate(k.x, y);
	c.rotate(Math.sin(t * 2) * 0.2);
	c.fillRect(-10, -7, 20, 14);
	c.restore();
	c.fillStyle = 'rgba(0,0,0,0.5)';
	c.fillRect(k.x - 7, y - 3, 8, 3);
	c.fillStyle = 'rgba(255,255,255,0.8)';
	c.fillRect(k.x + 3, y - 4, 4, 5);
}

function flag(c: Ctx, x: number, got: boolean, t: number, fy = FLOOR) {
	c.save();
	c.translate(0, fy - FLOOR);
	c.fillStyle = '#9aa3a9';
	c.fillRect(x - 1.5, FLOOR - 80, 3, 80);
	c.fillStyle = got ? '#3bff6a' : '#6a7378';
	c.beginPath();
	const wave = Math.sin(t * 4) * 3;
	c.moveTo(x + 1.5, FLOOR - 80);
	c.quadraticCurveTo(x + 14, FLOOR - 76 + wave, x + 28, FLOOR - 72);
	c.lineTo(x + 1.5, FLOOR - 62);
	c.fill();
	c.restore();
}

function exitDoor(c: Ctx, x: number, t: number, ey = FLOOR) {
	c.save();
	c.translate(0, ey - FLOOR);
	c.fillStyle = '#0c1a10';
	c.fillRect(x - 6, FLOOR - 120, 60, 120);
	const g = c.createLinearGradient(x, FLOOR - 120, x, FLOOR);
	g.addColorStop(0, 'rgba(80,255,120,0.15)');
	g.addColorStop(1, 'rgba(80,255,120,0.55)');
	c.fillStyle = g;
	c.fillRect(x, FLOOR - 112, 48, 112);
	c.save();
	c.shadowColor = '#3bff6a';
	c.shadowBlur = 12 + Math.sin(t * 4) * 5;
	c.fillStyle = '#3bff6a';
	c.font = '800 16px Bahnschrift, Arial Black, sans-serif';
	c.textAlign = 'center';
	c.fillText('EXIT', x + 24, FLOOR - 128);
	c.restore();
	c.strokeStyle = '#3bff6a';
	c.lineWidth = 2;
	c.strokeRect(x - 6, FLOOR - 120, 60, 120);
	// a big arrow
	c.fillStyle = 'rgba(59,255,106,' + (0.5 + Math.sin(t * 5) * 0.4) + ')';
	const ax = x - 40 + Math.sin(t * 5) * 4;
	c.beginPath();
	c.moveTo(ax + 18, FLOOR - 60);
	c.lineTo(ax, FLOOR - 72);
	c.lineTo(ax, FLOOR - 48);
	c.closePath();
	c.fill();
	c.restore();
}

/** a secret entrance (levels.ts `secret`): an open vent in the wall over a high ledge, a faint gold glow inside */
function secretVent(c: Ctx, x: number, y: number, t: number) {
	c.save();
	const g = c.createRadialGradient(x, y - 22, 2, x, y - 22, 46);
	g.addColorStop(0, `rgba(255,207,64,${0.3 + Math.sin(t * 2.4) * 0.12})`);
	g.addColorStop(1, 'rgba(255,207,64,0)');
	c.fillStyle = g;
	c.fillRect(x - 48, y - 70, 96, 70);
	// the hole and its frame
	c.fillStyle = '#07080a';
	c.fillRect(x - 20, y - 40, 40, 40);
	c.strokeStyle = '#5a5f66';
	c.lineWidth = 3;
	c.strokeRect(x - 20, y - 40, 40, 40);
	// the grille, kicked loose and hanging off one screw
	c.translate(x - 20, y - 40);
	c.rotate(0.5);
	c.fillStyle = '#4a4f56';
	c.fillRect(0, 0, 38, 6);
	c.fillStyle = '#2a2d32';
	for (let i = 4; i < 36; i += 6) c.fillRect(i, 1, 3, 4);
	c.restore();
	// something shiny deep inside
	c.fillStyle = `rgba(255,226,138,${0.55 + Math.sin(t * 5) * 0.35})`;
	c.fillRect(x - 2, y - 22, 4, 4);
}

// ---------- chapter 2 pieces ----------

function moverDeco(c: Ctx, m: Platform, t: number) {
	// hazard stripes on its edge + lights so you can tell it moves
	c.save();
	c.beginPath();
	c.rect(m.x, m.y - 3, m.w, 4);
	c.clip();
	for (let x = m.x - 10; x < m.x + m.w; x += 10) {
		c.fillStyle = (x / 10) % 2 ? '#ffcc22' : '#1a1a1a';
		c.fillRect(x, m.y - 3, 10, 4);
	}
	c.restore();
	const on = Math.sin(t * 6) > 0;
	c.fillStyle = on ? '#3bff6a' : '#1a5a2a';
	c.fillRect(m.x + 3, m.y + 6, 4, 4);
	c.fillRect(m.x + m.w - 7, m.y + 6, 4, 4);
}

function pad(c: Ctx, x: number, y: number, t: number) {
	c.fillStyle = '#20262c';
	c.fillRect(x, y - 8, PAD_W, 8);
	c.strokeStyle = '#9aa3a9';
	c.lineWidth = 2;
	c.beginPath();
	for (let i = 0; i < 4; i++) {
		c.moveTo(x + 8 + i * 9, y - 8);
		c.lineTo(x + 12 + i * 9, y - 12);
	}
	c.stroke();
	c.save();
	c.shadowColor = '#3be8ff';
	c.shadowBlur = 10 + Math.sin(t * 6) * 4;
	c.fillStyle = '#3be8ff';
	c.fillRect(x - 2, y - 15, PAD_W + 4, 4);
	c.restore();
	// chevrons pulsing upwards
	for (let i = 0; i < 3; i++) {
		const k = (t * 1.6 + i / 3) % 1;
		c.strokeStyle = `rgba(59,232,255,${0.7 * (1 - k)})`;
		c.lineWidth = 2;
		const cy = y - 22 - k * 40;
		c.beginPath();
		c.moveTo(x + PAD_W / 2 - 9, cy + 6);
		c.lineTo(x + PAD_W / 2, cy);
		c.lineTo(x + PAD_W / 2 + 9, cy + 6);
		c.stroke();
	}
}

function spikes(c: Ctx, x: number, w: number, y: number) {
	const n = Math.max(1, Math.round(w / 12));
	const sw = w / n;
	for (let i = 0; i < n; i++) {
		const x0 = x + i * sw;
		const g = c.createLinearGradient(x0, 0, x0 + sw, 0);
		g.addColorStop(0, '#5a6066');
		g.addColorStop(0.5, '#c8ced4');
		g.addColorStop(1, '#4a5056');
		c.fillStyle = g;
		c.beginPath();
		c.moveTo(x0, y);
		c.lineTo(x0 + sw / 2, y - SPIKE_H);
		c.lineTo(x0 + sw, y);
		c.fill();
		c.fillStyle = '#c8161e';
		c.beginPath();
		c.moveTo(x0 + sw / 2 - 2, y - SPIKE_H + 4);
		c.lineTo(x0 + sw / 2, y - SPIKE_H);
		c.lineTo(x0 + sw / 2 + 2, y - SPIKE_H + 4);
		c.fill();
	}
	c.fillStyle = '#2a2e32';
	c.fillRect(x, y - 2, w, 2);
}

function sludge(c: Ctx, y: number, x0: number, x1: number, t: number, oil = false) {
	const g = c.createLinearGradient(0, y - 30, 0, y + 260);
	g.addColorStop(0, oil ? 'rgba(255,170,40,0)' : 'rgba(120,255,80,0)');
	g.addColorStop(0.12, oil ? 'rgba(255,170,40,0.4)' : 'rgba(120,255,80,0.35)');
	g.addColorStop(0.2, oil ? '#e8901a' : '#4ad62a');
	g.addColorStop(1, oil ? '#3a1a04' : '#0c3a08');
	c.fillStyle = g;
	c.beginPath();
	c.moveTo(x0, y + 400);
	for (let x = x0; x <= x1 + 20; x += 20) c.lineTo(x, y + Math.sin(x * 0.03 + t * 3) * 5 + Math.sin(x * 0.011 - t * 2) * 4);
	c.lineTo(x1 + 20, y + 400);
	c.closePath();
	c.fill();
	c.fillStyle = oil ? 'rgba(255,240,180,0.75)' : 'rgba(200,255,160,0.7)';
	for (let i = 0; i < 14; i++) {
		const bx = x0 + ((i * 97.3 + t * 20 * (1 + (i % 3))) % (x1 - x0 + 40));
		const by = y + 14 + ((i * 37 + t * 30) % 60);
		c.beginPath();
		c.arc(bx, by, 1.5 + (i % 3), 0, Math.PI * 2);
		c.fill();
	}
}

// ---------- chapter 3 pieces ----------
/** a conveyor belt: rubber with chevrons that run the way it carries you, rollers at the ends */
function belt(c: Ctx, x: number, y: number, w: number, speed: number, t: number) {
	const raised = y < FLOOR - 1;
	c.fillStyle = '#3a3f46';
	c.fillRect(x, y, w, raised ? 16 : 10);
	c.fillStyle = '#16181b';
	c.fillRect(x + 2, y, w - 4, 6);
	c.save();
	c.beginPath();
	c.rect(x + 2, y, w - 4, 6);
	c.clip();
	const dir = Math.sign(speed) || 1;
	const off = (((t * speed) % 24) + 24) % 24;
	c.fillStyle = 'rgba(255,204,34,0.75)';
	for (let cx = x - 24 + off; cx < x + w + 24; cx += 24) {
		c.beginPath();
		c.moveTo(cx, y + 1);
		c.lineTo(cx + 6 * dir, y + 3);
		c.lineTo(cx, y + 5);
		c.lineTo(cx + 3 * dir, y + 3);
		c.fill();
	}
	c.restore();
	c.fillStyle = '#6a737c';
	for (const rx of [x + 6, x + w - 6]) {
		c.beginPath();
		c.arc(rx, y + 6, 6, 0, Math.PI * 2);
		c.fill();
	}
	if (raised) {
		c.fillStyle = '#2a2e33';
		c.fillRect(x + 14, y + 16, 8, 16);
		c.fillRect(x + w - 22, y + 16, 8, 16);
	}
}

/** a rotten plank: shakes once you stand on it, gone (a dotted outline) while it's down */
function plank(c: Ctx, k: Crumble, t: number) {
	if (k.down > 0) {
		c.strokeStyle = k.down < 0.6 && Math.sin(t * 30) > 0 ? 'rgba(255,220,160,0.5)' : 'rgba(255,220,160,0.12)';
		c.setLineDash([4, 5]);
		c.lineWidth = 1;
		c.strokeRect(k.x, k.y, k.w, 9);
		c.setLineDash([]);
		return;
	}
	const sh = k.t > 0 ? Math.sin(t * 70) * 1.6 * (k.t / CRUMBLE_T + 0.3) : 0;
	c.save();
	c.translate(sh, k.t > 0 ? k.t * 3 : 0);
	c.fillStyle = '#6a4a2a';
	c.fillRect(k.x, k.y, k.w, 9);
	c.fillStyle = '#4a3018';
	c.fillRect(k.x, k.y + 9, k.w, 4);
	c.strokeStyle = 'rgba(20,10,4,0.75)';
	c.lineWidth = 1.2;
	c.beginPath();
	for (let x = k.x + 14; x < k.x + k.w - 6; x += 28) {
		c.moveTo(x, k.y);
		c.lineTo(x + 5, k.y + 5);
		c.lineTo(x + 1, k.y + 9);
	}
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.fillRect(k.x, k.y, k.w, 2);
	c.restore();
}

/** a hydraulic press: a piston down from above to a heavy striped head; a red light blinks before it drops */
function press(c: Ctx, k: Crusher, t: number) {
	const mid = k.x + k.w / 2;
	const headTop = k.y - CRUSHER_HEAD;
	const from = k.top - CRUSHER_HEAD - 600;
	c.fillStyle = '#7a838c';
	c.fillRect(mid - 9, from, 18, headTop - from);
	c.fillStyle = 'rgba(255,255,255,0.18)';
	c.fillRect(mid - 6, from, 4, headTop - from);
	c.fillStyle = '#2a2e33';
	c.fillRect(mid - 16, headTop - 10, 32, 10);
	const g = c.createLinearGradient(0, headTop, 0, k.y);
	g.addColorStop(0, '#5a626c');
	g.addColorStop(1, '#30353b');
	c.fillStyle = g;
	c.fillRect(k.x, headTop, k.w, CRUSHER_HEAD);
	c.save();
	c.beginPath();
	c.rect(k.x, k.y - 14, k.w, 10);
	c.clip();
	for (let x = k.x - 20; x < k.x + k.w + 20; x += 16) {
		c.fillStyle = '#ffcc22';
		c.beginPath();
		c.moveTo(x, k.y - 4);
		c.lineTo(x + 8, k.y - 4);
		c.lineTo(x + 18, k.y - 14);
		c.lineTo(x + 10, k.y - 14);
		c.fill();
	}
	c.restore();
	c.fillStyle = '#1a1c1f';
	c.fillRect(k.x, k.y - 4, k.w, 4);
	const lit = k.phase === 'warn' ? Math.sin(t * 40) > 0 : k.phase === 'slam' || k.phase === 'down';
	c.fillStyle = lit ? '#ff3030' : '#5a1a1a';
	c.beginPath();
	c.arc(mid, headTop + 12, 4, 0, Math.PI * 2);
	c.fill();
	if (k.phase === 'warn') {
		// a red strip on the floor where it lands
		c.fillStyle = 'rgba(255,40,40,' + (0.15 + 0.15 * Math.sin(t * 40)) + ')';
		c.fillRect(k.x, k.bottom - 3, k.w, 3);
	}
}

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
	/** key labels for the body hints ("E: GRAB", "Q: THROW"); touch shows the button names */
	grabKey?: string;
	throwKey?: string;
	/** the gadget key's label for the gadget readout (T, or GADGET on touch) */
	gadgetKey?: string;
	/** false = no screen shake (Settings / reduced motion) */
	shake?: boolean;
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

export function render(c: Ctx, g: Mayhem, v: View) {
	meleeKit = g.melee;
	// a Madness special: the car run fills the screen
	if (g.special?.run) {
		drawCarRun(c, g.special.run, v.pw, v.ph, v.shake !== false, g.ride);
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
		drawArc(c, g.special.arc, v.pw, v.ph);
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
	if (g.cave) drawCaveBack(c, g, cx, cy, VW, VH);
	else if (g.home) drawHomeBack(c, g, cx, cy, VW, VH);
	else {
		const bg = background(g.arena, s);
		for (let tx = Math.floor(cx / W) * W; tx < cx + VW; tx += W) c.drawImage(bg, tx, 0, W, H);
	}
	// tall levels: the arena's tile keeps going up to the world's top
	const up = g.top < 0 && cy < 40 && !g.cave ? upperTile(g.arena.id, s) : null;
	if (up)
		for (let ty = 40 - UH; ty + UH > Math.max(cy, g.top - UH); ty -= UH)
			for (let tx = Math.floor(cx / W) * W; tx < cx + VW; tx += W) c.drawImage(up, tx, ty, W, UH);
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
			if (isWallDoor(b)) wallDoor(c, g.arena.id, b, g.t);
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
	if (g.cave) drawCaveProps(c, g, inView);
	if (g.home) drawHomeProps(c, g, inView);
	void CEIL;

	for (const sp of g.splats) {
		c.fillStyle = `rgba(200,22,30,${sp.a})`;
		c.beginPath();
		c.ellipse(sp.x, sp.y - 0.5, sp.r, sp.r * 0.35, 0, 0, Math.PI * 2);
		c.fill();
	}
	peePuddle(c, g);
	for (const k of g.corpses) drawCorpse(c, k, v.op);
	for (const k of g.pickups) if (k.heal > 0) burger(c, k.x, k.y, g.t);
	for (const k of g.pickups) if (k.cash && inView(k.x - 14, k.x + 14)) cashBundle(c, k.x, k.y, g.t, k.spin, k.onGround, k.life);
	// a holk on the floor (Holk Haze): small, glowing green, blinking before it fades
	for (const k of g.pickups) {
		if (!k.haze || !inView(k.x - 20, k.x + 20) || (k.life < 3 && Math.floor(k.life * 6) % 2)) continue;
		c.save();
		c.translate(k.x, k.y - 4 + (k.onGround ? Math.sin(g.t * 4) * 1.5 : 0));
		c.rotate(k.onGround ? -0.2 : g.t * k.spin);
		c.globalCompositeOperation = 'lighter';
		const hg = c.createRadialGradient(0, 0, 0, 0, 0, 18);
		hg.addColorStop(0, 'rgba(120,255,120,0.45)');
		hg.addColorStop(1, 'rgba(120,255,120,0)');
		c.fillStyle = hg;
		c.fillRect(-18, -18, 36, 36);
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
		c.shadowColor = 'rgba(255,255,255,0.7)';
		c.shadowBlur = 4 + Math.sin(g.t * 5) * 3;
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
	for (const e of g.enemies) danceAround(c, e, g.t, () => drawEnemy(c, e, g.t));
	// squad mates (the squad call): their own look, a green name tag and a ring showing the time they have left
	for (const a of g.allies) {
		if (!inView(a.x - 30, a.x + 30) || !a.ally) continue;
		paintFigure(c, LOOKS[a.ally] ?? LOOKS.abscar, a.x, a.y, a.scale, poseOf(a, g.t), a.uid);
		const ty = a.y - (RIG.top + 12) * a.scale;
		c.save();
		c.font = '800 8px Bahnschrift, Arial Black, sans-serif';
		c.textAlign = 'center';
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.8)';
		c.strokeText(a.tag, a.x, ty);
		c.fillStyle = '#9dff7a';
		c.fillText(a.tag, a.x, ty);
		c.strokeStyle = 'rgba(157,255,122,0.8)';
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
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.8)';
		c.fillStyle = `rgba(0,255,110,${0.75 + Math.sin(g.t * 8) * 0.25})`;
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
	// your own car from the garage first; otherwise the car run's boxy sedan (drawn to your size) / the drift run's coupé
	if (g.ride && (g.special?.kind === 'car' || g.special?.kind === 'drift') && g.special.phase === 'arrive')
		drawRideArriving(c, g.ride, g.special.carX, g.player.y, g.special.t, g.special.t < CAR_ARRIVE, g.special.kind === 'car' ? g.carSize : undefined);
	else {
		if (g.special?.kind === 'car' && g.special.phase === 'arrive') drawSedanSide(c, g.special.carX, g.player.y, g.special.t, g.special.t < CAR_ARRIVE, g.carSize);
		if (g.special?.kind === 'drift' && g.special.phase === 'arrive') drawArrivingCar(c, g.special.carX, g.player.y, g.special.t, g.special.t < CAR_ARRIVE);
	}
	if (g.special?.kind === 'breach' && g.special.phase === 'arrive') drawBreachDoor(c, g.special.carX, g.player.y, g.special.t, BREACH_ARRIVE);
	for (const m of g.mates) drawMate(c, m, v.op, g.t, g.chutes.has(m.uid));
	// the Showdown is seen in first person (2026-11-29, the user): no figure of you, a gun at the bottom of the screen instead
	if (g.player.hp > 0 && !g.inCar && g.special?.kind !== 'showdown') {
		// Run Home: a flip spins you round your middle; the bag swings in your other hand
		const flip = g.home?.flipA ?? 0;
		const pv = g.player;
		if (flip) {
			c.save();
			c.translate(pv.x, pv.y - 45);
			c.rotate(flip * pv.facing);
			c.translate(-pv.x, -(pv.y - 45));
		}
		drawPlayer(c, pv, v.op, g.t, v.gun ?? null, g.windup >= 0 ? Math.max(0.05, g.windK()) : 0, g.gymGrow);
		if (g.pee > 0) peeStream(c, g);
		if (g.munchT > 0 && pv.hp > 0) holkCannon(c, pv, g.t);
		if (g.home?.bag) drawBag(c, pv.x - pv.facing * 10, pv.y - 34 + Math.sin(pv.walk * 3) * 2);
		if (flip) c.restore();
	}
	drawMeleeFx(c, g, g.t);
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
			c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
			c.fillStyle = `rgba(190,140,255,${0.75 + Math.sin(g.t * 8) * 0.25})`;
			c.strokeStyle = 'rgba(0,0,0,0.75)';
			c.lineWidth = 3;
			c.strokeText('CLICK: TAKEDOWN', hx, hy - 4);
			c.fillText('CLICK: TAKEDOWN', hx, hy - 4);
			continue;
		}
		if (e.spot <= 0.02) continue;
		c.font = '800 15px Bahnschrift, Arial Black, sans-serif';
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
		c.font = '800 9px Bahnschrift, Arial Black, sans-serif';
		c.lineWidth = 3;
		c.strokeStyle = 'rgba(0,0,0,0.75)';
		c.fillStyle = `rgba(255,214,120,${a})`;
		c.strokeText(text, x, y);
		c.fillText(text, x, y);
	};
	const grabKey = v.grabKey ?? 'E', throwKey = v.throwKey ?? 'Q';
	const grab = g.player.hp > 0 ? g.canGrab() : null;
	if (grab) hint(`${grabKey}: GRAB`, grab.x, grab.y - 34, 0.7 + Math.sin(g.t * 7) * 0.25);
	if (g.carry && g.carryT < 4 && g.windup < 0) hint(`HOLD ${throwKey}: THROW · ${grabKey}: DROP`, g.player.x, g.player.y - 112 * g.player.scale, Math.min(1, (4 - g.carryT) / 1.5));
	// winding up: a small power arc over the head that fills, white-hot when it's full
	if (g.windup >= 0 && g.player.hp > 0) {
		const k = g.windK(), px = g.player.x, py = g.player.y - 128 * g.player.scale;
		c.save();
		c.lineCap = 'round';
		c.lineWidth = 4;
		c.strokeStyle = 'rgba(0,0,0,0.55)';
		c.beginPath();
		c.arc(px, py, 11, Math.PI * 0.8, Math.PI * 2.2);
		c.stroke();
		c.lineWidth = 2.6;
		c.strokeStyle = k >= 1 ? `rgba(255,250,220,${0.75 + Math.sin(g.t * 30) * 0.25})` : `rgb(255,${Math.round(120 + 100 * k)},70)`;
		c.beginPath();
		c.arc(px, py, 11, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * Math.max(0.04, k)));
		c.stroke();
		c.restore();
	}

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
			c.fillStyle = b.colour ?? '#ffe14a';
			c.shadowColor = b.colour ?? '#ffe14a';
			c.shadowBlur = 8;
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
			c.fillStyle = '#2a2d33';
			c.save();
			c.translate(b.x, b.y);
			c.rotate(Math.atan2(b.vy, b.vx));
			c.fillRect(-10, -3, 20, 6);
			c.fillStyle = '#ff8a1a';
			c.beginPath();
			c.arc(-12, 0, 4, 0, Math.PI * 2);
			c.fill();
			c.restore();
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
				c.rotate(g.t * (b.spin ?? 10));
				gunShape(c, gunOf(b.gun!.id).kind);
			}
			c.restore();
		} else {
			// a glowing tracer
			const sp = Math.hypot(b.vx, b.vy) || 1;
			const tint = b.perk ? TRACER[b.perk] : null;
			const len = b.perk === 'gold' ? 46 : b.perk === 'cannon' ? 34 : 22;
			const tx = b.x - (b.vx / sp) * len, ty = b.y - (b.vy / sp) * len;
			const tg = c.createLinearGradient(tx, ty, b.x, b.y);
			tg.addColorStop(0, tint ? tint.tail : 'rgba(255,200,120,0)');
			tg.addColorStop(1, tint ? tint.head : b.mine ? 'rgba(255,240,170,1)' : 'rgba(255,140,100,1)');
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.strokeStyle = tg;
			c.lineWidth = tint ? tint.w : 1.4;
			c.shadowColor = tint ? tint.glow : b.mine ? '#ffd27a' : '#ff6a4a';
			c.shadowBlur = tint ? 10 : 6;
			c.beginPath();
			c.moveTo(tx, ty);
			c.lineTo(b.x, b.y);
			c.stroke();
			c.restore();
		}
	}

	drawGadgetsFront(c, g, g.t);

	for (const q of g.parts) {
		const k = Math.max(0, q.life / q.max);
		if (q.kind === 'ketchup') {
			c.fillStyle = '#c8161e';
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
			c.fill();
		} else if (q.kind === 'spark') {
			c.fillStyle = `rgba(255,220,120,${k})`;
			c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
		} else if (q.kind === 'shell') {
			c.fillStyle = '#d9a84a';
			c.fillRect(q.x - 2, q.y - 1, 4, 2);
		} else if (q.kind === 'flash') {
			// a muzzle flash that lights up its surroundings
			c.save();
			c.globalCompositeOperation = 'lighter';
			const lg = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * 5);
			lg.addColorStop(0, `rgba(255,220,140,${0.45 * k})`);
			lg.addColorStop(1, 'rgba(255,160,60,0)');
			c.fillStyle = lg;
			c.fillRect(q.x - q.r * 5, q.y - q.r * 5, q.r * 10, q.r * 10);
			c.fillStyle = `rgba(255,245,200,${k})`;
			c.beginPath();
			c.ellipse(q.x, q.y, q.r * 0.9, q.r * 0.45, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (q.kind === 'ring') {
			// a double jump / slam shockwave ring
			const r = q.r + (1 - k) * q.r * 2.2;
			c.strokeStyle = `rgba(220,240,255,${0.7 * k})`;
			c.lineWidth = 2.5 * k + 0.5;
			c.beginPath();
			c.ellipse(q.x, q.y, r, r * 0.28, 0, 0, Math.PI * 2);
			c.stroke();
		} else if (q.kind === 'ghost') {
			// a dash afterimage: the player's own figure, faded and tinted
			c.save();
			c.globalAlpha = 0.35 * k;
			paintFigure(c, myLook(v.op), q.x, q.y, 1, poseOf(g.player, g.t), 7, null);
			c.restore();
		} else if (q.kind === 'flame') {
			c.save();
			c.globalCompositeOperation = 'lighter';
			const fg = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * 1.6);
			fg.addColorStop(0, `rgba(255,240,160,${0.9 * k})`);
			fg.addColorStop(0.45, `rgba(255,130,30,${0.75 * k})`);
			fg.addColorStop(1, 'rgba(200,30,10,0)');
			c.fillStyle = fg;
			c.beginPath();
			c.arc(q.x, q.y, q.r * 1.6, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else if (q.kind === 'pee') {
			// a splash drop off the secret pee
			c.fillStyle = `rgba(246,214,64,${0.85 * k})`;
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
			c.fill();
		} else if (q.kind === 'glitter') {
			// a coloured spark that twinkles as it falls
			const tw = 0.55 + 0.45 * Math.sin(q.life * 40 + q.x);
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.globalAlpha = Math.min(1, k * 1.4) * tw;
			c.fillStyle = q.c ?? '#ffe14a';
			c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
			c.restore();
		} else if (q.kind === 'boom') {
			c.save();
			c.globalCompositeOperation = 'lighter';
			const bg2 = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
			bg2.addColorStop(0, `rgba(255,240,180,${k})`);
			bg2.addColorStop(0.4, `rgba(255,140,40,${k * 0.8})`);
			bg2.addColorStop(1, 'rgba(200,40,10,0)');
			c.fillStyle = bg2;
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
			c.fill();
			c.restore();
		} else {
			c.fillStyle = `rgba(120,120,120,${k * 0.45})`;
			c.beginPath();
			c.arc(q.x, q.y, q.r, 0, Math.PI * 2);
			c.fill();
		}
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
		c.lineWidth = 6;
		c.shadowColor = '#7fdcff';
		c.shadowBlur = 14;
		c.stroke();
		c.strokeStyle = `rgba(255,255,255,${k * flick})`;
		c.lineWidth = 1.6;
		c.shadowBlur = 0;
		c.stroke();
		c.restore();
	}

	if (g.cave) drawCaveDark(c, g, cx, cy, VW, VH, v.pw, v.ph, s);
	drawShowdownWorld(c, g);

	const text = (u: (typeof g.popups)[number], x: number, y: number) => {
		const a = Math.max(0, 1 - u.t / 1.3);
		const big = u.tone === 'wave';
		c.font = big ? '800 44px Bahnschrift, Arial Black, sans-serif' : `800 ${u.tone === 'madness' ? 30 : u.screen ? 18 : u.tone === 'alert' ? 20 : u.tone === 'head' || u.tone === 'stealth' ? 13 : 11}px Bahnschrift, Arial Black, sans-serif`;
		c.fillStyle =
			u.tone === 'head' || u.tone === 'alert' ? `rgba(255,70,50,${a})` : u.tone === 'stealth' ? `rgba(190,140,255,${a})` : u.tone === 'madness' ? `rgba(255,60,200,${a})` : u.tone === 'combo' ? `rgba(255,214,60,${a})` : u.tone === 'heal' ? `rgba(110,255,120,${a})` : u.tone === 'cash' ? `rgba(255,214,80,${a})` : u.tone === 'gun' ? `rgba(160,220,255,${a})` : `rgba(255,255,255,${a})`;
		c.strokeStyle = `rgba(0,0,0,${a * 0.7})`;
		c.lineWidth = big ? 6 : 3;
		const yy = y - u.t * (big ? 8 : 24);
		c.strokeText(u.text, x, yy);
		c.fillText(u.text, x, yy);
	};
	c.textAlign = 'center';
	for (const u of g.popups) if (!u.screen) text(u, u.x, u.y);

	// dust drifting in the lamp light
	c.save();
	c.globalCompositeOperation = 'lighter';
	for (let i = 0; i < (g.cave ? 0 : 46); i++) {
		const dx2 = cx + ((((i * 137.5 + g.t * (6 + (i % 5))) % VW) + VW) % VW);
		const dy2 = g.top < 0 ? cy + 10 + ((i * 89.3 + Math.sin(g.t * 0.6 + i) * 14) % (VH - 20)) : 60 + ((i * 89.3 + Math.sin(g.t * 0.6 + i) * 14) % (FLOOR - 80));
		c.fillStyle = `rgba(255,240,210,${0.05 + (i % 4) * 0.025})`;
		c.beginPath();
		c.arc(dx2, dy2, 0.6 + (i % 3) * 0.35, 0, Math.PI * 2);
		c.fill();
	}
	c.restore();

	// screen space: colour grade, vignette (green in Holk Time), arrows to enemies off camera, banners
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
		c.font = '900 13px Bahnschrift, Arial Black, sans-serif';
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
	for (const e of g.enemies) {
		const ex = e.x - g.cam.x;
		const ey = e.y - 46 - g.cam.y;
		if (ex > -4 && ex < VW + 4 && ey > 0 && ey < VH) continue;
		// the cave: only the ones after you, close by
		if (g.cave && (e.asleep || Math.hypot(e.x - g.player.x, e.y - g.player.y) > 700)) continue;
		const ax = Math.max(12, Math.min(VW - 12, ex));
		const ay = Math.max(48, Math.min(VH - 20, ey));
		c.save();
		c.translate(ax, ay);
		c.rotate(Math.atan2(ey - ay, ex - ax));
		c.fillStyle = e.kind === 'jugg' ? 'rgba(255,60,40,0.95)' : 'rgba(255,90,70,0.75)';
		c.beginPath();
		c.moveTo(9, 0);
		c.lineTo(-5, -6);
		c.lineTo(-5, 6);
		c.closePath();
		c.fill();
		c.restore();
	}
	for (const u of g.popups) if (u.screen) text(u, VW / 2, u.tone === 'wave' ? 120 : 160);
	drawGadgetHud(c, g.kit, VW, VH, v.gadgetKey ?? 'T', g.t);
	// the smoke-off rolling in: the screen fills with smoke
	if (g.special?.kind === 'smoke' && g.special.phase === 'arrive') {
		const k = Math.min(1, g.special.t / SMOKE_ARRIVE);
		for (let i = 0; i < 14; i++) {
			const a = i * 2.4;
			c.fillStyle = `rgba(220,222,228,${0.25 + k * 0.6})`;
			c.beginPath();
			c.arc(VW / 2 + Math.cos(a) * (60 + i * 14) * (1.2 - k * 0.4), VH / 2 + Math.sin(a) * (30 + i * 7), 30 + k * 90, 0, Math.PI * 2);
			c.fill();
		}
	}
	// through a portal door: a quick white-purple flash
	if (g.portalT > 0) {
		c.fillStyle = `rgba(235,215,255,${Math.min(0.85, g.portalT * 1.9)})`;
		c.fillRect(0, 0, VW, VH);
	}
	drawShowdownScreen(c, g, VW, VH);
	if (g.home) drawHomeHud(c, g, VW);
	if (g.munchT > 0) drawMunchHud(c, g.munchT, g.munchAte, VW, VH, g.t);
	if (g.madnessCard >= 0) drawMadnessCard(c, g.madnessCard, VW, VH, SPECIAL_DELAY, v.shake !== false, g.nextSpecial, g.madnessFills - 1);
}

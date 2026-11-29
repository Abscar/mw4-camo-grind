/** Strings for Abscars Madness' Customize your character page (MadnessCustomize.svelte, outfit.ts). */
import type { ColourKey, GearSlot } from '#lib/mayhem/outfit.ts';

export const outfitText = {
	open: 'Customize your character',
	openHint: 'Colours, hats, shades, chains and back gear, free.',
	title: 'Customize your character',
	back: 'Locker',
	tabs: { colours: 'Colours', hat: 'Hat', face: 'Face', neck: 'Neck', back: 'Back' } satisfies Record<'colours' | GearSlot, string>,
	col: {
		skin: 'Skin',
		top: 'Jacket',
		vest: 'Vest',
		pouch: 'Pouches',
		pants: 'Trousers',
		boot: 'Boots',
		glove: 'Gloves',
		accent: 'Glow',
		coat: 'Coat',
		cape: 'Cape',
		metal: 'Metal'
	} satisfies Record<ColourKey, string>,
	endoAccent: 'Eyes & core',
	pickColour: 'Pick a colour',
	ownColour: 'Any colour…',
	resetColour: 'Original colour',
	none: 'Nothing',
	move: 'Move it',
	up: 'Up',
	down: 'Down',
	left: 'Left',
	right: 'Right',
	centre: 'Back to the middle',
	pos: (x: number, y: number) => `Forward ${x > 0 ? '+' : ''}${x} · Up ${-y > 0 ? '+' : ''}${-y}`,
	pieceColour: 'Its colour',
	pose: { stand: 'Stand', walk: 'Walk', aim: 'Aim' },
	turn: 'Turn around',
	resetAll: 'Reset this operator',
	resetSure: 'Sure? Tap again',
	saved: 'Saved on this device. You wear it in every level and in the HQ.',
	wearing: (n: number) => (n ? `${n} piece${n === 1 ? '' : 's'} on` : 'No gear on'),
	gearCount: (n: number) => `${n} pieces`
};

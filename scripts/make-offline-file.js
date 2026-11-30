// Copies the inlined offline build to "MW4 Camo Grind.html" in the project folder,
// after checking that it really is one self-contained file.
import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// `node scripts/make-offline-file.js game` = the desktop game file (only Abscars Madness)
const game = process.argv[2] === 'game';
const source = `${root}${game ? 'build-game' : 'build-file'}/offline.html`;
const target = `${root}${game ? 'Abscars Madness.html' : 'MW4 Camo Grind.html'}`;

const html = readFileSync(source, 'utf8');

// Every src/href must be inline (data:) or an absolute web address; nothing may point at a
// sibling file, because there won't be any next to the HTML file.
const refs = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']/g)].map((m) => m[1]);
// (a ${…} is a placeholder inside the app's own code, filled in at runtime, not a file)
const local = refs.filter((r) => r && !/^(data:|https?:|#|mailto:)/i.test(r) && !/^\$\{\w+\}$/.test(r));
if (local.length > 0) {
	console.error('The offline file still points at other files:', local);
	process.exit(1);
}

copyFileSync(source, target);
console.log(`Wrote "${target}" (${Math.round(statSync(target).size / 1024)} kB)`);

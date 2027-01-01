// Bundles the extension into extension/dist. Load that folder with "Load unpacked" in chrome://extensions.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const out = 'extension/dist';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await build({
  entryPoints: {
    background: 'extension/src/background.ts',
    options: 'extension/src/options.ts',
  },
  outdir: out,
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  minify: true,
  legalComments: 'none',
});
// Content scripts can't be modules, so content.js is a plain script.
await build({
  entryPoints: ['extension/src/content.ts'],
  outfile: `${out}/content.js`,
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: true,
  legalComments: 'none',
});
await cp('extension/manifest.json', `${out}/manifest.json`);
await cp('extension/options.html', `${out}/options.html`);
await cp('extension/icons', `${out}/icons`, { recursive: true });
console.log(`Built ${out}`);

// Builds the Vercel deployment with the Build Output API: the app as static files,
// plus /api/card as one bundled Node function. Run after `vite build`.
import { build } from 'esbuild';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const out = '.vercel/output';
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/static`, { recursive: true });
await cp('dist', `${out}/static`, { recursive: true });

const func = `${out}/functions/api/card.func`;
await build({
  entryPoints: ['server/vercel.ts'],
  outfile: `${func}/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  loader: { '.woff2': 'base64' },
  minify: true,
  legalComments: 'none',
});
await writeFile(
  `${func}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', maxDuration: 30 }, null, 2),
);
await writeFile(`${out}/config.json`, JSON.stringify({ version: 3, routes: [{ handle: 'filesystem' }] }, null, 2));
console.log('Built .vercel/output with /api/card');

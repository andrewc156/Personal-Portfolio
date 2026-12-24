// Run the checker probes on the production build using 4321, one process at a time.
import { preview } from 'astro';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
const port = 4321;
const attempt = process.env.F31_ATTEMPT || '1';
const dir = 'docs/checks/F31/attempt-' + attempt + '/';
mkdirSync(dir, { recursive: true });
const server = await preview({ server: { port }, vite: { preview: { strictPort: true } } });
const suites = {
  drawer: ['docs/checks/tools/f31-drawer.mjs'],
  gallery: ['docs/checks/tools/f31-audit.mjs', 'gallery'],
  sheets: ['docs/checks/tools/f31-sheets.mjs'],
  pressure: ['docs/checks/tools/f31-audit.mjs', 'pressure'],
  cv: ['docs/checks/tools/f31-cv.mjs'],
  content: ['docs/checks/tools/f31-audit.mjs', 'content'],
  investigate: ['docs/checks/tools/f31-investigate.mjs'],
  tda: ['docs/checks/tools/f31-tda.mjs'],
  controls: ['docs/checks/tools/f31-controls.mjs'],
  social: [
    'scripts/og-image.mjs',
    '--base',
    'http://localhost:4321',
    '--out',
    dir + 'social-check.png',
  ],
};
let failures = 0;
try {
  for (const group of process.argv.slice(2)) {
    if (!Object.hasOwn(suites, group)) throw Error('Unknown probe ' + group);
    console.log('PROBE', group);
    const child = spawn(process.execPath, suites[group], { stdio: 'inherit' });
    const [code] = await once(child, 'close');
    console.log('END', group, code);
    if (code !== 0) failures++;
  }
} finally {
  await server.stop();
}
process.exitCode = failures > 0 ? 1 : 0;

// Packs the whole game into one HTML file that runs from a double click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), read = f => readFileSync(root + f, 'utf8');
const js = await build({ entryPoints: [root + 'src/main.js'], bundle: true, format: 'esm', minify: true, write: false, legalComments: 'inline', alias: { three: root + 'vendor/three.module.js' } });
const css = read('style.css').replace(/url\(\.\/(assets\/fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(root + f).toString('base64')})`);
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${css}</style>`)
  .replace(/<script type="importmap">.*?<\/script>\n?/s, '')
  .replace(/<script type="module" src="[^"]*"><\/script>/, () => `<script type="module">${code}</script>`);
mkdirSync(root + 'dist', { recursive: true });
const out = root + 'dist/the-house-wont-let-you-die.html';
writeFileSync(out, html);
console.log(out, (statSync(out).size / 1e6).toFixed(2) + ' MB');

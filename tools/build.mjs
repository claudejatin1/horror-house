// Packs each page into one HTML file that runs without a server: one for computers, one for phones.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), read = f => readFileSync(root + f, 'utf8');
const fonts = css => css.replace(/url\(\.\/(assets\/fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(root + f).toString('base64')})`);
mkdirSync(root + 'dist', { recursive: true });
for (const [page, entry, name] of [['index.html', 'src/main.js', 'the-house-wont-let-you-die'], ['mobile.html', 'src/mobile.js', 'the-house-wont-let-you-die-mobile']]) {
  const js = await build({ entryPoints: [root + entry], bundle: true, format: 'esm', target: 'es2022', minify: true, write: false, legalComments: 'inline', alias: { three: root + 'vendor/three.module.js' } });
  const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = read(page)
    .replace(/<!-- install -->[\s\S]*<!-- \/install -->\n/, '')
    .replace(/<link rel="stylesheet" href="\.\/([^"]*)">/g, (_, f) => `<style>\n${fonts(read(f))}</style>`)
    .replace(/<script type="importmap">.*?<\/script>\n?/s, '')
    .replace(/<script type="module" src="[^"]*"><\/script>/, () => `<script type="module">${code}</script>`);
  const out = `${root}dist/${name}.html`; writeFileSync(out, html); console.log(out, (statSync(out).size / 1e6).toFixed(2) + ' MB');
}

/* ============================================================
   SINGLE-FILE BUILD
   ------------------------------------------------------------
   Folds the built app into one self-contained HTML fragment:
   CSS inlined into a <style>, JS inlined into a module <script>,
   fonts already embedded as data URIs by the SINGLE_FILE build.

   Emits a fragment (title + style + #root + script) rather than
   a full document, because the artifact host supplies its own
   <!doctype>/<head>/<body> wrapper.

     SINGLE_FILE=1 npx vite build && node scripts/singlefile.mjs [out.html] [title]
   ============================================================ */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist-single';
const OUT = process.argv[2] ?? 'velour.html';
const TITLE_OVERRIDE = process.argv[3];

const html = readFileSync(join(DIST, 'index.html'), 'utf8');

const assets = readdirSync(join(DIST, 'assets'));
const cssFile = assets.find((f) => f.endsWith('.css'));
const jsFile = assets.find((f) => f.endsWith('.js'));
if (!cssFile || !jsFile) throw new Error('expected one .css and one .js in dist-single/assets');

const css = readFileSync(join(DIST, 'assets', cssFile), 'utf8');
const js = readFileSync(join(DIST, 'assets', jsFile), 'utf8');

// Anything still pointing at a separate file would 404 under the
// artifact CSP, so fail loudly rather than shipping a broken page.
// Fragment refs (`#id`, or `%23id` inside an SVG data URI, which is
// how the film-grain filter addresses itself) stay in the document
// and are not external.
const external = [...css.matchAll(/url\(\s*["']?([^)"']+)/g)]
  .map((m) => m[1])
  .filter((u) => !/^(data:|#|%23)/.test(u));
if (external.length) {
  throw new Error(`CSS still references external assets: ${external.slice(0, 5).join(', ')}`);
}

const title = TITLE_OVERRIDE ?? (html.match(/<title>([^<]*)<\/title>/) ?? [, 'Velour'])[1];

// </script> anywhere in the bundle would close the inline tag early.
const safeJs = js.replace(/<\/script>/gi, '<\\/script>');

const out = `<title>${title}</title>
<style>
${css}
</style>

<div id="root"></div>

<script type="module">
${safeJs}
</script>
`;

writeFileSync(OUT, out);

const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`\n  ${OUT}`);
console.log(`  css   ${kb(css.length)}`);
console.log(`  js    ${kb(js.length)}`);
console.log(`  total ${kb(out.length)}`);
console.log(`  external refs: 0\n`);

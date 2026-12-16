const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const index = read('index.html');
const scripts = read('static/js/scripts.js');
const mainCss = read('static/css/main.css');
const config = read('contents/config.yml');
const gitignore = read('.gitignore');

const { load } = require('../static/js/js-yaml.min.js');
const { parse } = require('../static/js/marked.min.js');
const projectConfig = load(config);
const projectBase = new URL('https://gwenstadii.github.io/monohair-io/');

assert.equal(index.includes('polyfill.io'), false, 'polyfill.io must not be loaded');
assert.doesNotMatch(index, /<(?:script|link)\b[^>]*(?:src|href)="https?:\/\//, 'page should not depend on external scripts or styles');
assert.equal(
  /<link[^>]+static\/css\/styles\.css/.test(index) && /@import\s+["']\.\/styles\.css["']/.test(mainCss),
  false,
  'styles.css should not be loaded both directly and through main.css'
);
assert.equal(index.includes(' mt5 '), false, 'invalid mt5 class should not be used');
assert.equal(index.includes(' md5'), false, 'invalid md5 class should not be used');
assert.match(index, /role="img" aria-label="[^"]+"/, 'comparison should have a text equivalent');
assert.match(index, /<label for="specimen-split">/, 'comparison slider should have a visible label');
assert.equal([...index.matchAll(/name="specimen-view"/g)].length, 3, 'comparison should offer three views');
const comparison = index.match(/<section [^>]*id="comparison"[\s\S]*?<\/section>/)[0];
assert.equal([...comparison.matchAll(/width="1600" height="1120"/g)].length, 2);
for (const angle of ['front', 'side', 'back']) {
  const matched = [...comparison.matchAll(new RegExp('data-' + angle + '="([^"]+)"', 'g'))].map(([, file]) => file);
  assert.deepEqual(matched.map(file => path.basename(file)), ['lob-' + angle + '-after.webp', 'lob-' + angle + '-before.webp']);
  for (const file of matched) {
    assert.ok(fs.statSync(path.join(root, file)).size > 0, 'both comparison images must exist for ' + angle);
  }
}
const outro = index.match(/<section [^>]*id="outro"[\s\S]*?<\/section>/)[0];
assert.match(outro, /href="#film"/);
assert.match(outro, /href="#showcase"/);
assert.equal(mainCss.includes('background-size: fill'), false, 'background-size: fill is invalid CSS');
assert.equal(index.includes('github.com/senli1073'), false, 'template should not hard-code the original author GitHub URL');
assert.equal(/<section[^>]+class="top-section"[^>]+style=/.test(index), false, 'hero background should not be defined with inline styles');
assert.ok(fs.existsSync(path.join(root, '.nojekyll')), 'GitHub Pages should serve static files as-is');
assert.match(scripts, /function\s+initBackgroundSlideshow/, 'background slideshow should be initialized from JS');
assert.match(mainCss, /prefers-reduced-motion:\s*reduce/, 'slideshow should respect reduced motion preferences');
assert.doesNotMatch(index, /static\/assets\/img\/photo\.png/, 'template avatar should not appear on the project site');
assert.match(gitignore, /^\.superpowers\/$/m, '.superpowers companion artifacts should be ignored');
assert.equal(/getElementById\(key\)\.innerHTML\s*=\s*yml\[key\]/.test(scripts), false, 'YAML config values should not be injected with innerHTML');
assert.match(scripts, /typesetPromise/, 'MathJax should be invoked with typesetPromise');
assert.equal(/MathJax\.typeset\(\)/.test(scripts), false, 'MathJax.typeset() should not be called repeatedly per section');
assert.equal(/const\s+section_names\s*=/.test(scripts), false, 'section list should come from configuration instead of a JS constant');
assert.equal(/^nav:\s*$/m.test(config), false, 'navigation should be derived from sections instead of a separate nav list');
assert.deepEqual(projectConfig.sections.map(({ id }) => id), ['film', 'planning', 'workbench']);
assert.doesNotMatch(index.replace(/<[^>]*>/g, '') + config, /monohair|项目与来源/i, 'removed project name and source navigation must not reappear');
assert.equal(/sections:\n(?:\s+-\s+\w+\n?)+$/m.test(config), false, 'sections should not be a plain string list');
assert.equal(/<ul class="navbar-nav ms-auto me-4 my-3 my-lg-0">\s*<li/s.test(index), false, 'navigation items should be rendered from configuration');
assert.match(index, /<main id="sections"[^>]*><\/main>/, 'content sections should be rendered into a single sections container');
assert.equal(/<section[^>]+id="home"/.test(index), false, 'home section should not be hard-coded in index.html');
assert.equal(/<section[^>]+id="publications"/.test(index), false, 'publications section should not be hard-coded in index.html');
assert.equal(/<section[^>]+id="awards"/.test(index), false, 'awards section should not be hard-coded in index.html');
const rendered = projectConfig.sections.map(({ id, nav, title }) => {
  assert.ok(nav && title, `missing display text for ${id}`);
  return parse(read(`contents/${id}.md`), { mangle: false, headerIds: false });
});
assert.match(rendered[0], /<video controls playsinline preload="none"[^>]*hair-principles-v2\.mp4/, 'film should not load or autoplay before the viewer plays it');
assert.ok(fs.statSync(path.join(root, 'static/assets/monohair/hair-principles-v2.mp4')).size < 100 * 1024 ** 2, 'film must fit the GitHub file size limit');
assert.deepEqual([...rendered[0].matchAll(/hair-principles-v2\.mp4#t=(\d+)"/g)].map(([, seconds]) => Number(seconds)), [16, 99, 182, 223]);
assert.equal(projectConfig['page-links'].find(link => link.href === '#comparison')?.after, '#workbench');
const planning = rendered[1];
const workbench = rendered[2];
assert.equal([...index.matchAll(/name="specimen-plan"/g)].length, 2, 'both stages of the cut should be available');
for (const view of ['front', 'side', 'back']) {
  assert.ok(fs.statSync(path.join(root, 'static/assets/monohair/outline-' + view + '.webp')).size > 0);
}
assert.equal(fs.readFileSync(path.join(root, 'static/assets/hair-lab-brief.pdf')).toString('ascii', 0, 5), '%PDF-');
assert.match(index, /<dialog[^>]+aria-labelledby="media-title"/);
assert.equal(new Set([...index.matchAll(/data-avg="([\d.]+)"/g)].map(match => match[1])).size, 3, 'show a distinct mean strand length for each model');

const gallery = index.match(/<figure class="portrait"[\s\S]*?<\/figure>/)[0];
const portraits = [...gallery.matchAll(/<div class="portrait-card" data-portrait-model="([^"]+)"([^>]*)>/g)];
assert.deepEqual(portraits.map(([, name]) => name), ['wavy', 'lob', 'curly']);
assert.equal([...gallery.matchAll(/<video\b/g)].length, 1, 'only the active portrait uses a video element');
assert.match(gallery, /<video class="portrait-orbit"[^>]*preload="none"[^>]*muted[^>]*playsinline[^>]*loop/);
assert.equal([...gallery.matchAll(/data-portrait-step="(?:-1|1)"/g)].length, 2);
for (const [, name, attributes] of portraits) {
  for (const key of ['orbit', 'orbit-hd', 'scrub', 'scrub-hd', 'geometry']) {
    const [, asset] = attributes.match(new RegExp('data-' + key + '="([^"]+)"'));
    assert.ok(fs.statSync(path.join(root, asset)).size > 0, name + ' must provide ' + key);
  }
  const [, geometry] = attributes.match(/data-geometry="([^"]+)"/);
  const strands = name === 'curly' ? 143516 : 173205;
  const portrait = require('node:zlib').gunzipSync(fs.readFileSync(path.join(root, geometry)));
  assert.equal(portrait.toString('ascii', 0, 4), 'MHP1');
  assert.equal(portrait.readUInt32LE(4), strands, 'each live view must keep all usable strands');
  assert.ok(attributes.includes('data-strands="' + strands.toLocaleString('en-US') + '"'));
}
const lab = read('lab.html');
for (const file of ['portrait-still-hd.webp', 'portrait-lob-still-hd.webp', 'portrait-curly-still-hd.webp']) {
  assert.ok(fs.statSync(path.join(root, 'static/assets/monohair', file)).size > 0, 'high-resolution portrait assets should exist');
}
assert.match(index, /href="#showcase"/, 'home must link to its video carousel');
assert.ok(projectConfig['page-links'].some(link => link.href === '#showcase'));
assert.match(scripts, /film\.append\(showcase\)/, 'carousel belongs beneath the principles video');
assert.match(lab, /http-equiv="refresh" content="0; url=\.\/#showcase"/, 'old links should jump to the home carousel');
const showcase = index.match(/<section [^>]*id="showcase"[\s\S]*?<\/section>/)[0];
assert.doesNotMatch(showcase + read('static/js/lab.js'), /<canvas\b|WebGL|three\.module|127\.0\.0\.1|\/api\//i, 'public carousel must not use 3D or depend on the local server');
const films = [...showcase.matchAll(/class="lab-slide" href="static\/assets\/monohair\/([^"]+)\.mp4"/g)];
assert.deepEqual(films.map(([, film]) => film), [
  'long-to-short', 'wavy-to-curly', 'swap-agent', 'layered-lob', 'swap-reverse', 'swap-solver',
], 'the carousel should show only the six workbench cases');
assert.deepEqual([...showcase.matchAll(/<img src="[^"]+\/([^"/]+-finished\.jpg)"/g)].map(([, poster]) => poster), [
  'long-to-short-finished.jpg', 'wavy-to-curly-finished.jpg',
]);
assert.doesNotMatch(index + config + rendered.join(''), /重建记录|whole-head\.mp4|regional\.mp4/);
for (const [, film] of films) {
  assert.ok(fs.statSync(path.join(root, 'static/assets/monohair', film + '.mp4')).size < 100 * 1024 ** 2, 'case films must fit the GitHub file size limit');
}
assert.doesNotMatch(read('static/js/portrait.js'), /^import\s|portrait\.bin\.gz/m, 'initial portrait must not import WebGL or fetch full geometry');
assert.match(read('static/js/portrait.js'), /await import\('\.\/portrait-live\.js'\)/, 'live rendering must remain lazy');
assert.match(planning, /<figure class="planning-flow" aria-label="[^"]+"/, 'method figure should have a descriptive name');
assert.equal([...planning.matchAll(/<img class="planning-illustration"[^>]*alt="[^"]+"/g)].length, 3, 'each planning branch should explain its image');
assert.match(planning, /id="planning-iou" aria-labelledby="planning-iou-title"/, 'the comparison chart should have a title and a link target');
assert.deepEqual([...planning.matchAll(/<meter[^>]*value="([\d.]+)"/g)].map((match) => match[1]), ['0.452', '0.588', '0.632', '0.758', '0.846', '0.943']);
assert.match(planning, /<h3 id="agent-planning">/);
assert.equal([...planning.matchAll(/<img src="[^"]+\/planning-agent-[^"]+\.webp"[^>]+alt="[^"]+"/g)].length, 4, 'Agent illustrations should have text alternatives');
assert.match(planning, /0\.919 不是可执行的理发方案/, 'constrained evaluation should distinguish the shortcut score');
assert.match(planning, /<table>[\s\S]*?0\.789[\s\S]*?0\.810[\s\S]*?0\.846[\s\S]*?0\.919[\s\S]*?<\/table>/, 'Agent results should be grouped by matching dry-trim constraints');
assert.deepEqual([...workbench.matchAll(/class="workbench-view" id="workbench-([^"]+)"/g)].map(([, panel]) => panel), ['edit', 'process', 'compare']);
assert.equal([...workbench.matchAll(/<img src="static\/assets\/workbench\/[^"]+"[^>]+alt="[^"]+"/g)].length, 3, 'workbench screenshots should have text alternatives');
assert.doesNotMatch(workbench, /127\.0\.0\.1|\/api\/|<canvas\b/i, 'workbench tour should use static media');
for (const [, asset] of [index, lab, ...rendered].join('\n').matchAll(/\b(?:src|href|poster)="([^"#:]+)"/g)) {
  const resolved = new URL(asset, projectBase);
  assert.ok(resolved.href.startsWith(projectBase.href), `${asset} must resolve inside the project site`);
  const stats = fs.statSync(path.join(root, resolved.href.slice(projectBase.href.length)));
  assert.ok(stats.isDirectory() || stats.size > 0, `${asset} should exist`);
}
assert.match(scripts, /function\s+renderSections/, 'sections should be generated from configuration');
assert.match(scripts, /bg-gradient-primary-to-secondary-light/, 'generated sections should include light background styling');
assert.match(scripts, /bg-gradient-primary-to-secondary-gray/, 'generated sections should include gray background styling');
assert.equal(/['"]mt-5['"]/.test(scripts), false, 'generated sections should not add extra top margins');
assert.equal(/['"]mb-5['"]/.test(scripts), false, 'generated sections should not add extra bottom margins');
assert.match(index, /<body[^>]*class="site-loading"/, 'page should start in a loading state before async content is ready');
assert.match(index, /id="page-skeleton"/, 'page should include skeleton placeholders for initial async loading');
assert.match(mainCss, /@keyframes\s+skeleton-shimmer/, 'skeleton placeholders should use a shimmer animation');
assert.match(mainCss, /animation:\s*skeleton-shimmer/, 'skeleton placeholders should show a moving shimmer while loading');
assert.match(mainCss, /prefers-reduced-motion:\s*reduce[\s\S]*\.skeleton-block/, 'skeleton animation should respect reduced motion preferences');
assert.match(scripts, /function\s+markSiteReady/, 'JS should expose a loading completion transition');
assert.match(scripts, /\.finally\(\(\)\s*=>\s*markSiteReady\(\)\)/, 'site should leave loading state even if content loading fails');
assert.doesNotMatch(index, /skeleton-nav/, 'navbar should not use skeleton placeholders');
assert.doesNotMatch(index, /skeleton-hero/, 'hero text should not use skeleton placeholder markup');
assert.doesNotMatch(index, /skeleton-avatar/, 'avatar should not use skeleton placeholders');
assert.doesNotMatch(mainCss, /\.skeleton-nav\b/, 'navbar skeleton CSS should not be kept');
assert.doesNotMatch(mainCss, /\.skeleton-hero\b/, 'hero text skeleton CSS should not be kept');
assert.doesNotMatch(mainCss, /\.skeleton-avatar\b/, 'avatar skeleton CSS should not be kept');
assert.match(mainCss, /\.page-skeleton\s*\{[\s\S]*top:\s*25rem/, 'section skeleton should start below the real hero area');
assert.match(mainCss, /\.page-skeleton\s*\{[\s\S]*padding-top:\s*2\.4rem/, 'section skeleton placeholders should sit one text line lower');
assert.match(mainCss, /\.site-loading \.top-section\s*\{[\s\S]*linear-gradient/, 'hero background should keep a loading placeholder');
assert.match(mainCss, /\.site-loading \.top-section::after\s*\{[\s\S]*animation:\s*skeleton-shimmer/, 'hero background placeholder should shimmer while loading');
assert.match(index, /id="page-top-title"[^>]*>HAIR LAB<\/a>/, 'navbar brand should identify the project before config loads');
assert.match(mainCss, /\.page-skeleton\s*\{[\s\S]*z-index:\s*8000/, 'section skeleton should stay below the avatar layer');
assert.match(mainCss, /#avatar\s*\{[\s\S]*z-index:\s*9000/, 'avatar should stay above the section skeleton while loading');
assert.match(mainCss, /\.skeleton-block\s*\{[\s\S]*max-width:\s*100%/, 'skeleton blocks should never overflow their container');
assert.match(mainCss, /\.skeleton-line-long\s*\{[\s\S]*width:\s*100%/, 'long skeleton lines should shrink with the content container');
assert.match(mainCss, /\.skeleton-line-short\s*\{[\s\S]*width:\s*68%/, 'short skeleton lines should use proportional width for narrow screens');

console.log('template quality checks passed');

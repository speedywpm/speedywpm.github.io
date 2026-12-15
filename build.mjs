// Builds the static site into docs/ (served by GitHub Pages). No dependencies.
//   node build.mjs
// Content: site.json, and one folder per extension in extensions/<slug>/:
//   extension.json, privacy.md, assets/ (logo.png, screenshots, social.png, video-poster.jpg)
// Folders whose extension.json has "draft": true are skipped (see extensions/_template).
// Behaviour lives in theme/site.js, looks in theme/style.css. Every page works without JS.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(root, 'docs');
const site = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8'));
const year = new Date().getFullYear();

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (rel, text) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const copyDir = (from, to) => fs.existsSync(from) && fs.cpSync(from, to, { recursive: true });
const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(c || '');

/* Minimal Markdown for the privacy pages: headings, paragraphs, lists, bold, italic, code, links. */
function markdown(md) {
  const inline = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_(.+?)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|\/|#|\.)[^)\s]*)\)/g, '<a href="$2">$1</a>');
  const out = [];
  let list = null, para = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`), (para = []);
    if (list) out.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`), (list = null);
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flush(); const n = Math.min(m[1].length + 1, 3); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^\s*[*-]\s+(.*)$/))) { if (para.length) flush(); (list ||= []).push(m[1]); continue; }
    if (list && /^\s{2,}\S/.test(raw)) { list[list.length - 1] += ' ' + line.trim(); continue; }
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

/* Icons: one 24px grid, stroke width set in CSS so it matches the weight of the text next to it. */
const ICON = {
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6L12 3z"/><path class="draw" d="M8.8 12.2l2.2 2.2 4.3-4.4"/>',
  spark: '<path d="M12 3c.7 5.1 3.9 8.3 9 9-5.1.7-8.3 3.9-9 9-.7-5.1-3.9-8.3-9-9 5.1-.7 8.3-3.9 9-9z"/>',
  check: '<path class="draw" d="M5 12.5l4.5 4.5L19 7.5"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path class="lift" d="M3 13l9 5 9-5"/>',
  volume: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path class="lift" d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
  volumeX: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path class="draw" d="M22 9l-6 6M16 9l6 6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle class="sun" cx="12" cy="9.5" r="2.4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path class="draw" d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  zap: '<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12l1-8z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle class="sun" cx="9" cy="10" r="1.8"/><path d="M21 15.5l-5-5L6 20"/>',
  cursor: '<path d="M5 3.5l14 6.2-6.1 1.8-1.8 6.1L5 3.5z"/><path d="M13 13l5.5 5.5"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path class="hand" d="M12 7v5l3 2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor"/>',
  circleCheck: '<circle cx="12" cy="12" r="9"/><path class="draw" d="M8 12.3l2.7 2.7L16 9.7"/>',
  store: '<path d="M5 8h14l-1 11.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.2-9.1C1.7 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.3 3.3 4.2 6.4C19.5 15.4 12 20 12 20z"/>',
  share: '<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  windows: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>',
  command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
  terminal: '<path d="M5 7l5 5-5 5"/><path d="M12 17h7"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5"/><path d="M12 16.2v.3"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-6.5 18-4.5-7-7-4.5L21 3z"/>',
};
const icon = (n, cls = '') => `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${ICON[n] || ICON.spark}</svg>`;
// Two icons in one spot: the first shows, the second takes over with a blurred swap (.is-swapped).
const iconSwap = (a, b) => `<span class="icon-swap" aria-hidden="true">${icon(a, 'a')}${icon(b, 'b')}</span>`;
const PLATFORM_ICON = { Windows: 'windows', macOS: 'command', Linux: 'terminal' };

const brandMark = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="url(#bm)"/><path d="M16 7.5c.5 3.9 3 6.4 6.9 6.9-3.9.5-6.4 3-6.9 6.9-.5-3.9-3-6.4-6.9-6.9 3.9-.5 6.4-3 6.9-6.9z" fill="#fff"/><circle cx="23.4" cy="22.6" r="1.6" fill="#fff" opacity=".7"/><defs><linearGradient id="bm" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#9e77ed"/><stop offset="1" stop-color="#53389e"/></linearGradient></defs></svg>`;

/* ------------------------------------------------------------------ content */
const extDir = path.join(root, 'extensions');
const exts = fs.readdirSync(extDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(extDir, d.name, 'extension.json')))
  .map((d) => ({ dir: path.join(extDir, d.name), ...JSON.parse(fs.readFileSync(path.join(extDir, d.name, 'extension.json'), 'utf8')) }))
  .filter((e) => !e.draft && /^[a-z0-9-]+$/.test(e.slug))
  .sort((a, b) => a.name.localeCompare(b.name));

/* -------------------------------------------------------------------- shell */
function page({ rel, title, description, body, accent, image, nav, sticky = '' }) {
  const depth = rel.split('/').length - 1;
  const up = depth ? '../'.repeat(depth) : './';
  const url = site.url + '/' + rel.replace(/index\.html$/, '');
  const fullTitle = title ? `${title} · ${site.name}` : `${site.name} · ${site.tagline}`;
  const style = hexOk(accent) ? ` style="--accent:${accent}"` : '';
  const cur = (key) => (nav === key ? ' aria-current="page"' : '');
  const first = exts.find((e) => e.slug === nav) || exts[0];   // the header button follows the page
  const menuItems = exts.map((e) => `
          <a class="menu-item" role="menuitem" href="${up}${e.slug}/"${cur(e.slug)}>
            <img src="${up}${e.slug}/assets/logo.png" alt="" width="36" height="36">
            <span><b>${esc(e.name)}</b><small>${esc(e.tagline)}</small></span>
          </a>`).join('') + `
          <span class="menu-item is-soon" aria-disabled="true">
            <span class="soon-dot" aria-hidden="true">${icon('plus')}</span>
            <span><b>More on the way</b><small>New extensions land here first</small></span>
          </span>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0c111d">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${up}theme/fonts/inter-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}theme/style.css">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(site.url + '/' + image)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
<script>document.documentElement.classList.add('js')</script>
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
<script src="${up}theme/site.js" defer></script>
</head>
<body${style}>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand hit" href="${up}" aria-label="${esc(site.name)} home">${brandMark}<span>${esc(site.name)}</span></a>
    <nav class="nav" aria-label="Main">
      <details class="menu" data-menu>
        <summary class="nav-link hit">Extensions ${icon('chevron', 'chev')}</summary>
        <div class="menu-panel" role="menu">${menuItems}
        </div>
      </details>
      <a class="nav-link hit" href="${up}support/"${cur('support')}>Support</a>
      ${first ? `<a class="btn small primary nav-cta" href="${up}${first.slug}/">Get ${esc(first.name)}</a>` : ''}
    </nav>
  </div>
</header>
<main id="main">
${body.replaceAll('{{up}}', up)}
</main>
<footer class="site-footer">
  <div class="wrap foot">
    <p>© ${year} ${esc(site.name)}. All rights reserved.</p>
    <nav aria-label="Footer">
      ${exts.map((e) => `<a href="${up}${e.slug}/">${esc(e.name)}</a><a href="${up}${e.slug}/privacy/">${esc(e.name)} privacy</a>`).join('')}
      <a href="${up}support/">Support</a>
      <button class="link-btn" type="button" data-copy="${esc(site.email)}" data-copy-label="Email address">${esc(site.email)}</button>
    </nav>
  </div>
</footer>
${sticky.replaceAll('{{up}}', up)}
<div class="toasts" aria-live="polite" aria-atomic="false"></div>
<svg class="defs" width="0" height="0" aria-hidden="true"><filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter></svg>
</body>
</html>
`;
}

function storeButton(e, cls = 'primary large') {
  if (e.store && e.store.url) {
    return `<a class="btn ${cls}" href="${esc(e.store.url)}" rel="noopener">${icon('store')}${esc(e.store.label || 'Get it')}</a>`;
  }
  return `<span class="btn ${cls}" aria-disabled="true">${icon('store')}<span class="shimmer">Coming soon to Edge Add-ons</span></span>`;
}

const swapWords = (words) => `<span class="swap" data-words="${esc(words.join('|'))}"><span class="swap-word">${esc(words[0])}</span></span>`;

/* --------------------------------------------------------------------- home */
function homePage() {
  const cards = exts.map((e) => `
      <article class="ext-card tilt" data-tilt style="--accent:${hexOk(e.accent) ? e.accent : '#7f56d9'}">
        <span class="glare" aria-hidden="true"></span>
        <div class="ext-head z2">
          <img class="app-icon" src="${e.slug}/assets/logo.png" alt="" width="56" height="56">
          <div>
            <h3><a class="stretched" href="${e.slug}/">${esc(e.name)}</a></h3>
            <span class="badge">${esc((e.browsers || ['Microsoft Edge'])[0])}</span>
          </div>
        </div>
        <p class="z1">${esc(e.summary)}</p>
        <span class="learn z2" aria-hidden="true">Learn more <span class="learn-arrow"><span class="shaft"></span>${icon('chevron', 'head')}</span></span>
      </article>`).join('');
  const soon = `
      <article class="ext-card soon" aria-label="More extensions are on the way">
        <div class="skeleton-card" aria-hidden="true">
          <span class="sk sk-icon"></span><span class="sk sk-title"></span>
          <span class="sk sk-line"></span><span class="sk sk-line short"></span>
        </div>
        <p>More extensions are on the way.</p>
      </article>`;
  const avatars = exts.map((e) => `<span class="avatar" data-name="${esc(e.name)}"><img src="${e.slug}/assets/logo.png" alt="" width="40" height="40"></span>`).join('')
    + `<span class="avatar ghost" data-name="Next extension">${icon('plus')}</span><span class="avatar ghost" data-name="And another">${icon('plus')}</span>`;
  const body = `
<section class="hero hero-home">
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap hero-inner">
    <p class="eyebrow">${icon('spark')}<span class="shimmer">Browser extensions</span></p>
    <h1 class="display" data-split>Small, ${swapWords(site.swapWords || ['careful'])} browser extensions</h1>
    <p class="lede" data-reveal>${esc(site.description)}</p>
    <div class="actions" data-reveal>
      <a class="btn primary large" href="#extensions">See the extensions ${icon('arrow')}</a>
      <a class="btn large" href="support/">${icon('mail')}Get support</a>
    </div>
    <div class="avatar-row" data-reveal>
      <div class="avatars">${avatars}</div>
      <span>${exts.length} extension${exts.length === 1 ? '' : 's'} today, more on the way</span>
    </div>
  </div>
</section>
<section class="section wrap" id="extensions">
  <div class="section-head">
    <h2 data-split>Extensions</h2>
    <p data-reveal>Each one is free, private and built to stay out of your way.</p>
  </div>
  <div class="grid cols-3">${cards}${soon}
  </div>
</section>
<section class="section wrap">
  <div class="section-head center">
    <h2 data-split>What every extension promises</h2>
  </div>
  <div class="grid cols-3">
    ${(site.values || []).map((v, i) => `
    <div class="card value" data-reveal style="--d:${i}">
      <span class="feature-icon">${icon(v.icon)}</span>
      <h3>${esc(v.title)}</h3>
      <p>${esc(v.text)}</p>
    </div>`).join('')}
  </div>
</section>`;
  write('index.html', page({ rel: 'index.html', title: '', description: site.description, body, image: exts[0] ? `${exts[0].slug}/assets/social.png` : '' }));
}

/* ---------------------------------------------------------------- extension */
function extensionPage(e) {
  const rel = `${e.slug}/index.html`;
  // "Alt+Shift+V" -> three keys; "⌥⇧V" -> one key; plain words ("Set your own") stay text.
  const kbd = (k) => /\s/.test(k) && !k.includes('+') ? `<span class="muted">${esc(k)}</span>`
    : k.includes('+') ? k.split('+').map((x) => `<kbd>${esc(x)}</kbd>`).join('') : `<kbd>${esc(k)}</kbd>`;
  const stats = (e.stats || []).length ? `
<section class="wrap stats" aria-label="${esc(e.name)} in numbers">
  ${e.stats.map((s) => `
  <div class="stat" data-reveal>
    <b class="num" data-count="${Number(s.value) || 0}" data-suffix="${esc(s.suffix || '')}">${Number(s.value) || 0}${esc(s.suffix || '')}</b>
    <span>${esc(s.label)}</span>
  </div>`).join('')}
</section>` : '';
  const video = e.youtube ? `
<section class="section wrap" id="video">
  <div class="video frame skel" data-video="${esc(e.youtube)}">
    <img src="assets/video-poster.jpg" alt="" width="1280" height="720" decoding="async">
    <button class="play hit" type="button" aria-label="Play the ${esc(e.name)} video (loads YouTube)">${iconSwap('play', 'spark')}</button>
    <span class="video-note">Plays from YouTube</span>
    <span class="video-ai">${icon('spark')}Contains AI-generated material</span>
    <noscript><a class="btn" href="https://youtu.be/${esc(e.youtube)}">Watch on YouTube</a></noscript>
  </div>
</section>` : '';
  const shots = (e.screenshots || []).length ? `
<section class="section wrap" id="screenshots">
  <div class="section-head">
    <h2 data-split>See it in action</h2>
    <p data-reveal><span class="on-fine">Hover to fan the cards, click to flip through them.</span><span class="on-touch">Swipe or tap the arrows to flip through them.</span></p>
  </div>
  <div class="stack" data-stack>
    <div class="stack-cards">
      ${e.screenshots.map((s, i) => `
      <figure class="stack-card" style="--pos:${i}" data-caption="${esc(s.caption)}">
        <div class="skel frame-inner"><img src="assets/${esc(s.src)}" alt="${esc(s.alt)}" width="1280" height="800" decoding="async"${i ? ' loading="lazy"' : ''}></div>
        <figcaption>${esc(s.caption)}</figcaption>
      </figure>`).join('')}
    </div>
    <div class="stack-ui">
      <button class="icon-btn hit" type="button" data-prev aria-label="Previous screenshot">${icon('arrowLeft')}</button>
      <p class="stack-caption" aria-live="polite"><span class="swap-word">${esc(e.screenshots[0].caption)}</span></p>
      <button class="icon-btn hit" type="button" data-next aria-label="Next screenshot">${icon('arrow')}</button>
    </div>
  </div>
</section>` : '';
  const shortcuts = (e.shortcuts || []).length ? `
<section class="section wrap">
  <div class="section-head">
    <h2 data-split>Keyboard shortcuts</h2>
    <p data-reveal>Change them any time at <code>edge://extensions/shortcuts</code>.</p>
  </div>
  <div class="table-wrap masked-x" data-reveal>
    <table class="table">
      <thead><tr><th scope="col">Action</th><th scope="col">Windows / Linux</th><th scope="col">macOS</th></tr></thead>
      <tbody>${e.shortcuts.map((s) => `<tr><td>${esc(s.action)}</td><td><span class="keys">${kbd(s.win)}</span></td><td><span class="keys">${kbd(s.mac)}</span></td></tr>`).join('')}</tbody>
    </table>
  </div>
</section>` : '';
  const faq = (e.faq || []).length ? `
<section class="section wrap narrow">
  <div class="section-head"><h2 data-split>Questions</h2></div>
  <div class="faq">${e.faq.map((f) => `
    <details name="faq" data-reveal>
      <summary><span>${esc(f.q)}</span><span class="pm" aria-hidden="true"><i></i><i></i></span></summary>
      <div class="answer"><p>${f.a}</p></div>
    </details>`).join('')}
  </div>
</section>` : '';
  const platforms = (e.platforms || []).map((p) => `<span class="avatar small" data-name="${esc(p)}">${icon(PLATFORM_ICON[p] || 'spark')}</span>`).join('');
  const body = `
<section class="hero hero-ext">
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap hero-inner">
    <div class="icon3d" data-tilt="icon" aria-hidden="true">
      <span class="icon3d-floor"></span>
      <span class="icon3d-tile"><img src="assets/logo.png" alt="" width="128" height="128"><span class="glint"></span></span>
    </div>
    <h1 class="display" data-split>${esc(e.name)}</h1>
    <p class="lede" data-reveal>${esc(e.tagline)}</p>
    <div class="actions" data-reveal data-hero-actions>
      ${storeButton(e)}
      ${e.youtube ? `<a class="btn large" href="#video">${icon('play')}Watch the video</a>` : ''}
    </div>
    <div class="meta" data-reveal>
      <span>Free · Version ${esc(e.version)}</span>
      <span class="avatars sm" aria-hidden="true">${platforms}</span>
      <span>${esc((e.platforms || []).join(', '))}</span>
    </div>
  </div>
</section>
${stats}
${video}
<section class="section wrap narrow">
  <p class="intro" data-split>${esc(e.intro)}</p>
</section>
<section class="section wrap">
  <div class="section-head"><h2 data-split>Features</h2></div>
  <div class="grid cols-3">
    ${(e.features || []).map((f, i) => `
    <div class="card feature" data-reveal style="--d:${i % 3}">
      <span class="feature-icon">${icon(f.icon)}</span>
      <h3>${esc(f.title)}</h3>
      <p>${esc(f.text)}</p>
    </div>`).join('')}
  </div>
</section>
${shots}
${shortcuts}
<section class="section wrap">
  <div class="privacy-band card">
    <div>
      <span class="feature-icon">${icon('shield')}</span>
      <h2 data-split>Private by design</h2>
      <p>The full details are in the <a href="privacy/">privacy policy</a>.</p>
    </div>
    <ul class="checklist" data-reveal>${(e.privacy || []).map((p, i) => `<li style="--d:${i}">${icon('circleCheck')}<span>${esc(p)}</span></li>`).join('')}</ul>
  </div>
</section>
${faq}
<section class="section wrap">
  <div class="love card" data-reveal>
    <div>
      <h2>Enjoying ${esc(e.name)}?</h2>
      <p>Tap the heart. It stays on this device; nothing is sent anywhere.</p>
    </div>
    <div class="love-actions">
      <button class="like hit" type="button" data-like="${esc(e.slug)}" aria-pressed="false">
        <span class="like-icon">${icon('heart')}</span><span class="like-label"><span class="swap-word">Like</span></span>
      </button>
      <div class="goo" data-goo>
        <div class="goo-blobs" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="goo-actions">
          <button class="goo-btn hit" type="button" data-share="copy" aria-label="Copy link to this page" style="--a:-90deg">${icon('link')}</button>
          <button class="goo-btn hit" type="button" data-share="native" aria-label="Share" style="--a:-135deg">${icon('share')}</button>
          <a class="goo-btn hit" data-share="mail" aria-label="Email this page to a friend" style="--a:-180deg" href="mailto:?subject=${encodeURIComponent(e.name)}&amp;body=${encodeURIComponent(`${e.tagline}: ${site.url}/${e.slug}/`)}">${icon('mail')}</a>
          <button class="goo-toggle hit" type="button" aria-expanded="false" aria-label="Share ${esc(e.name)}">${icon('plus')}</button>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="section wrap">
  <div class="callout">
    <div>
      <h2>Need help with ${esc(e.name)}?</h2>
      <p>Questions, bugs or a site that looks wrong: write to me and I'll take a look.</p>
    </div>
    <a class="btn primary large" href="../support/?ext=${esc(e.slug)}">${icon('mail')}Contact support</a>
  </div>
</section>`;
  const sticky = `
<div class="sticky-cta" data-sticky aria-hidden="true">
  <img src="assets/logo.png" alt="" width="36" height="36"><span><b>${esc(e.name)}</b><small>Free · ${esc((e.platforms || []).join(', '))}</small></span>
  ${storeButton(e, 'primary')}
</div>`;
  write(rel, page({ rel, title: e.name, description: e.summary, body, accent: e.accent, image: `${e.slug}/assets/social.png`, nav: e.slug, sticky }));
  copyDir(path.join(e.dir, 'assets'), path.join(OUT, e.slug, 'assets'));
}

function privacyPage(e) {
  const f = path.join(e.dir, 'privacy.md');
  if (!fs.existsSync(f)) return;
  const rel = `${e.slug}/privacy/index.html`;
  const body = `
<article class="doc wrap narrow">
  <a class="back hit" href="../">${icon('arrowLeft')}${esc(e.name)}</a>
  <div data-reveal>${markdown(fs.readFileSync(f, 'utf8'))}</div>
</article>`;
  write(rel, page({ rel, title: `${e.name} privacy policy`, description: `How ${e.name} handles your data: it collects nothing.`, body, accent: e.accent, nav: e.slug }));
}

/* ------------------------------------------------------------------ support */
function supportPage() {
  const rel = 'support/index.html';
  const field = (id, label, input, hint = '') => `
        <div class="field" data-field>
          <label for="${id}">${label}</label>
          <div class="control">${input}<button class="clear hit" type="button" tabindex="-1" aria-label="Clear ${esc(label.toLowerCase())}">${icon('x')}</button></div>
          <p class="hint" id="${id}-hint">${hint}</p>
        </div>`;
  const body = `
<section class="hero hero-support">
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap hero-inner">
    <h1 class="display" data-split>Support</h1>
    <p class="lede" data-reveal>Questions, bug reports or ideas: I'll get back to you, usually within a couple of days.</p>
    <div class="email-pill" data-reveal>
      <a href="mailto:${esc(site.email)}">${icon('mail')}${esc(site.email)}</a>
      <button class="copy-btn hit" type="button" data-copy="${esc(site.email)}" data-copy-label="Email address">${iconSwap('copy', 'check')}<span class="copy-label"><span class="swap-word">Copy</span></span></button>
    </div>
  </div>
</section>
<section class="section wrap support-grid">
  <form class="card composer" data-composer novalidate>
    <div class="composer-head">
      <h2>Write to me</h2>
      <p>This opens your own email app with everything filled in. Nothing is sent from this page.</p>
    </div>
    <fieldset class="segmented" data-remember="topic">
      <legend>What is it about?</legend>
      <label><input type="radio" name="topic" value="Bug" checked><span>Something's broken</span></label>
      <label><input type="radio" name="topic" value="Question"><span>A question</span></label>
      <label><input type="radio" name="topic" value="Idea"><span>An idea</span></label>
    </fieldset>
    <div class="row-2">
      <div class="field" data-field>
        <label for="ext">Extension</label>
        <div class="control select">
          <select id="ext" name="ext">${exts.map((e) => `<option value="${esc(e.slug)}">${esc(e.name)}</option>`).join('')}<option value="other">Something else</option></select>
          ${icon('chevron', 'chev')}
        </div>
      </div>
      ${field('url', 'Page address <span class="opt">optional</span>', '<input id="url" name="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="vinted.lt or a full link" aria-describedby="url-hint">', 'Any form works: example.com, www.example.com/page or a full link.')}
    </div>
    ${field('msg', 'Message', '<textarea id="msg" name="msg" rows="5" placeholder="What happened, and what did you expect?" aria-describedby="msg-hint" required></textarea>', 'A sentence or two is plenty.')}
    <label class="check">
      <input type="checkbox" name="sys" checked>
      <span class="box" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <span class="check-text">Add my system details<small data-sys>Detected on this page only</small></span>
    </label>
    <div class="composer-foot">
      <button class="btn primary large submit" type="submit">
        <span class="submit-idle">${icon('send')}Open my email app</span>
        <span class="submit-done" aria-hidden="true"><svg class="success" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5"/><path d="M7.8 12.4l2.9 2.9 5.6-5.8"/></svg>Ready</span>
      </button>
      <p class="supporting">Or email <button class="link-btn" type="button" data-copy="${esc(site.email)}" data-copy-label="Email address">${esc(site.email)}</button></p>
    </div>
  </form>
  <aside class="support-side">
    <h2>Help for each extension</h2>
    <div class="side-list">${exts.map((e) => `
      <a class="side-item card hit" href="../${e.slug}/">
        <img src="../${e.slug}/assets/logo.png" alt="" width="40" height="40">
        <span><b>${esc(e.name)}</b><small>Features, shortcuts and questions</small></span>
        ${icon('arrow', 'go')}
      </a>
      <a class="side-item card hit" href="../${e.slug}/privacy/">
        <span class="side-icon">${icon('shield')}</span>
        <span><b>${esc(e.name)} privacy</b><small>It collects nothing; the details</small></span>
        ${icon('arrow', 'go')}
      </a>`).join('')}
    </div>
    <h2>To get a fix faster</h2>
    <ul class="checklist">
      <li style="--d:0">${icon('circleCheck')}<span>Which extension and version (shown at <code>edge://extensions</code>).</span></li>
      <li style="--d:1">${icon('circleCheck')}<span>The page that looks wrong, and what you expected.</span></li>
      <li style="--d:2">${icon('circleCheck')}<span>A screenshot if you can.</span></li>
    </ul>
  </aside>
</section>`;
  write(rel, page({ rel, title: 'Support', description: `Get help with ${site.name}'s browser extensions.`, body, nav: 'support' }));
}

function notFound() {
  const body = `
<section class="hero hero-404">
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="wrap hero-inner">
    <p class="big-num"><span class="num" data-count="404">404</span></p>
    <h1 class="display small" data-split>This page wandered off</h1>
    <p class="lede" data-reveal>The link may be old or mistyped.</p>
    <div class="actions" data-reveal><a class="btn primary large" href="./">${icon('arrowLeft')}Back home</a><a class="btn large" href="./support/">Get support</a></div>
  </div>
</section>`;
  const html = page({ rel: '404.html', title: 'Page not found', description: 'This page does not exist.', body });
  write('404.html', html.replace(/(href|src)="\.\//g, '$1="/'));
}

/* -------------------------------------------------------------------- build */
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(root, 'theme'), path.join(OUT, 'theme'));
fs.copyFileSync(path.join(root, 'favicon.svg'), path.join(OUT, 'favicon.svg'));
homePage();
for (const e of exts) { extensionPage(e); privacyPage(e); }
supportPage();
notFound();
write('.nojekyll', '');
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
const locs = ['', 'support/', ...exts.flatMap((e) => [`${e.slug}/`, `${e.slug}/privacy/`])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs.map((l) => `  <url><loc>${site.url}/${l}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Built ${OUT} (${exts.length} extension${exts.length === 1 ? '' : 's'}: ${exts.map((e) => e.name).join(', ')})`);

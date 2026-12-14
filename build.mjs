// Builds the static site into docs/ (served by GitHub Pages). No dependencies.
//   node build.mjs
// Content: site.json, and one folder per extension in extensions/<slug>/:
//   extension.json, privacy.md, assets/ (logo.png, screenshots, video-poster.jpg, social.png)
// Folders whose extension.json has "draft": true (like _template) are skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(root, 'docs');
const site = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8'));
const year = new Date().getFullYear();

/* ------------------------------------------------------------------ helpers */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (rel, text) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
};
const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(c || '');

/** Minimal Markdown: headings, paragraphs, * / - lists, **bold**, _italic_, `code`, [links](url). */
function markdown(md) {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) =>
      /^(https?:|mailto:|\/|#|\.)/.test(u) ? `<a href="${u}">${t}</a>` : t);
  const out = [];
  let para = [], list = null;
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`), (para = []);
    if (list) out.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`), (list = null);
  };
  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flush(); const n = m[1].length + 1; out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^\s*[*-]\s+(.*)$/))) { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } (list ||= []).push(m[1]); continue; }
    if (list && /^\s{2,}\S/.test(raw)) { list[list.length - 1] += ' ' + line.trim(); continue; }
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

/* ------------------------------------------------------------------- icons */
const ICON = {
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  spark: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  cursor: '<path d="m4 4 7 17 2.5-7.5L21 11 4 4z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  arrow: '<path d="M5 12h14M13 5l7 7-7 7"/>',
  play: '<path d="M7 4v16l13-8L7 4z" fill="currentColor" stroke="none"/>',
  circleCheck: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
  edge: '<path d="M21 12a9 9 0 1 1-4.5-7.8"/><path d="M21 12c0 3-3 5-6.5 5S9 15 9 12.5 11 9 14 9s4.5 1.5 4.5 3.5"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ICON.spark}</svg>`;

/* ------------------------------------------------------------------ layout */
function page({ rel, title, description, body, accent, image, nav = '' }) {
  const depth = rel.split('/').length - 1;
  const up = depth ? '../'.repeat(depth) : './';
  const url = site.url + '/' + rel.replace(/index\.html$/, '');
  const fullTitle = title ? `${title} · ${site.name}` : `${site.name} · ${site.tagline}`;
  const og = image ? site.url + '/' + image : '';
  const style = hexOk(accent) ? ` style="--accent:${accent}"` : '';
  const link = (href, label, key) => `<a href="${up}${href}"${nav === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || site.description)}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0c111d">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description || site.description)}">
<meta property="og:url" content="${esc(url)}">${og ? `\n<meta property="og:image" content="${esc(og)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${up}theme/fonts/inter-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}theme/style.css">
</head>
<body${style}>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap">
  <a class="brand" href="${up}"><img src="${up}favicon.svg" alt="" width="28" height="28">${esc(site.name)}</a>
  <nav class="nav" aria-label="Main">
    ${link('#extensions', 'Extensions', 'extensions')}
    ${link('support/', 'Support', 'support')}
  </nav>
</div></header>
<main id="main">
${body.replace(/\{\{up\}\}/g, up)}
</main>
<footer class="site-footer"><div class="wrap">
  <span>© ${year} ${esc(site.name)}. All rights reserved.</span>
  <nav aria-label="Footer">
    ${exts.map((e) => `<a href="${up}${e.slug}/">${esc(e.name)}</a><a href="${up}${e.slug}/privacy/">${esc(e.name)} privacy</a>`).join('\n    ')}
    <a href="${up}support/">Support</a>
    <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>
  </nav>
</div></footer>
</body>
</html>
`;
}

/* ---------------------------------------------------------------- content */
const extDir = path.join(root, 'extensions');
const exts = fs.readdirSync(extDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => {
    const dir = path.join(extDir, d.name);
    const e = JSON.parse(fs.readFileSync(path.join(dir, 'extension.json'), 'utf8'));
    e.dir = dir;
    e.slug = e.slug || d.name;
    if (!/^[a-z0-9-]+$/.test(e.slug)) throw new Error(`bad slug "${e.slug}" in ${d.name}`);
    return e;
  })
  .filter((e) => !e.draft)
  .sort((a, b) => a.name.localeCompare(b.name));

const storeButton = (e, cls = 'primary') => e.store && e.store.url
  ? `<a class="btn ${cls}" href="${esc(e.store.url)}" rel="noopener">${icon('edge')}${esc(e.store.label || 'Get it')}</a>`
  : `<span class="btn ${cls}" aria-disabled="true">${icon('edge')}Coming soon to Edge Add-ons</span>`;

function homePage() {
  const cards = exts.map((e) => `
      <a class="card ext-card" href="{{up}}${e.slug}/"${hexOk(e.accent) ? ` style="--accent:${e.accent}"` : ''}>
        <div class="top"><img src="{{up}}${e.slug}/assets/logo.png" alt="" width="56" height="56">
          <div><h3>${esc(e.name)}</h3><div class="badges" style="margin-top:6px">${(e.browsers || []).map((b) => `<span class="badge gray">${esc(b)}</span>`).join('')}</div></div></div>
        <p>${esc(e.summary)}</p>
        <span class="more">Learn more →</span>
      </a>`).join('');
  const soon = `
      <div class="card ext-card soon"><div>${icon('spark')}</div><p style="margin:0">More extensions are on the way.</p></div>`;
  const body = `
<section class="hero"><div class="wrap">
  <span class="badge eyebrow">${icon('spark').replace('<svg', '<svg width="14" height="14"')}Browser extensions</span>
  <h1>${esc(site.tagline)}</h1>
  <p class="lead">${esc(site.description)}</p>
  <div class="actions">
    <a class="btn primary" href="#extensions">See the extensions ${icon('arrow')}</a>
    <a class="btn" href="{{up}}support/">${icon('mail')}Get support</a>
  </div>
</div></section>

<section id="extensions"><div class="wrap">
  <div class="section-head"><h2>Extensions</h2><p>Each one is free, private and built to stay out of your way.</p></div>
  <div class="grid cols-3">${cards}${soon}
  </div>
</div></section>

<section><div class="wrap">
  <div class="section-head center"><h2>What every extension promises</h2></div>
  <div class="grid cols-3">
${site.values.map((v) => `    <div class="card"><div class="icon-box">${icon(v.icon)}</div><h3>${esc(v.title)}</h3><p>${esc(v.text)}</p></div>`).join('\n')}
  </div>
</div></section>`;
  write('index.html', page({ rel: 'index.html', body, image: exts[0] && `${exts[0].slug}/assets/social.png` }));
}

function extensionPage(e) {
  const rel = `${e.slug}/index.html`;
  const video = e.youtube ? `
<section><div class="wrap">
  <div class="video" id="video">
    <img src="assets/video-poster.jpg" alt="" loading="lazy">
    <button type="button" aria-label="Play the ${esc(e.name)} video (opens YouTube)"><span class="play">${icon('play')}</span></button>
    <span class="note">Plays from YouTube</span>
  </div>
</div></section>
<script>
  // Click-to-load: nothing is loaded from YouTube until you press play.
  document.querySelector('#video button').addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/${encodeURIComponent(e.youtube)}?autoplay=1&rel=0&modestbranding=1';
    f.title = ${JSON.stringify(e.name + ' video')};
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    var v = document.getElementById('video'); v.innerHTML = ''; v.appendChild(f);
  });
</script>` : '';
  const shots = (e.screenshots || []).length ? `
<section id="screenshots"><div class="wrap">
  <div class="section-head"><h2>See it in action</h2></div>
  <div class="shots">
${e.screenshots.map((s) => `    <figure class="shot"><img src="assets/${esc(s.src)}" alt="${esc(s.alt)}" width="1280" height="800" loading="lazy"><figcaption>${esc(s.caption)}</figcaption></figure>`).join('\n')}
  </div>
</div></section>` : '';
  const keys = (k) => k.split('+').map((x) => `<kbd>${esc(x)}</kbd>`).join(' ');
  const shortcuts = (e.shortcuts || []).length ? `
<section><div class="wrap">
  <div class="section-head"><h2>Keyboard shortcuts</h2><p>Change them any time at <code>edge://extensions/shortcuts</code>.</p></div>
  <table class="table">
    <thead><tr><th>Action</th><th>Windows / Linux</th><th>macOS</th></tr></thead>
    <tbody>
${e.shortcuts.map((s) => `      <tr><td>${esc(s.action)}</td><td>${keys(s.win)}</td><td><kbd>${esc(s.mac)}</kbd></td></tr>`).join('\n')}
    </tbody>
  </table>
</div></section>` : '';
  const faq = (e.faq || []).length ? `
<section><div class="wrap">
  <div class="section-head"><h2>Questions</h2></div>
  <div class="faq">
${e.faq.map((f) => `    <details><summary>${esc(f.q)}</summary><p>${f.a}</p></details>`).join('\n')}
  </div>
</div></section>` : '';
  const body = `
<section class="hero"><div class="wrap">
  <img class="app-icon" src="assets/logo.png" alt="${esc(e.name)} logo" width="112" height="112">
  <h1>${esc(e.name)}</h1>
  <p class="lead">${esc(e.tagline)}</p>
  <div class="actions">${storeButton(e)}${e.youtube ? `<a class="btn" href="#video">${icon('play')}Watch the video</a>` : ''}</div>
  <p class="meta">Free · Version ${esc(e.version)} · ${esc((e.platforms || []).join(', '))}</p>
</div></section>
${video}
<section><div class="wrap"><p class="prose center">${esc(e.intro)}</p></div></section>

<section id="features"><div class="wrap">
  <div class="section-head"><h2>Features</h2></div>
  <div class="grid cols-3">
${(e.features || []).map((f) => `    <div class="card"><div class="icon-box">${icon(f.icon)}</div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></div>`).join('\n')}
  </div>
</div></section>
${shots}${shortcuts}
<section id="privacy"><div class="wrap">
  <div class="grid cols-2" style="align-items:center">
    <div><div class="icon-box">${icon('shield')}</div><h2>Private by design</h2><p style="margin-top:12px;color:var(--text-3)">The full details are in the <a href="privacy/">privacy policy</a>.</p></div>
    <ul class="checklist">
${(e.privacy || []).map((p) => `      <li>${icon('circleCheck')}<span>${esc(p)}</span></li>`).join('\n')}
    </ul>
  </div>
</div></section>
${faq}
<section><div class="wrap">
  <div class="callout">
    <div><h2>Need help with ${esc(e.name)}?</h2><p>Questions, bugs or a site that looks wrong: email me and I'll take a look.</p></div>
    <a class="btn primary" href="mailto:${esc(site.email)}?subject=${encodeURIComponent(e.name + ' support')}">${icon('mail')}${esc(site.email)}</a>
  </div>
</div></section>`;
  write(rel, page({ rel, title: `${e.name} – ${e.tagline}`, description: e.summary, body, accent: e.accent, image: `${e.slug}/assets/social.png` }));
  copyDir(path.join(e.dir, 'assets'), path.join(OUT, e.slug, 'assets'));
}

function privacyPage(e) {
  const f = path.join(e.dir, 'privacy.md');
  if (!fs.existsSync(f)) return;
  const rel = `${e.slug}/privacy/index.html`;
  const body = `
<article class="doc">
  <p class="crumbs"><a href="../">${esc(e.name)}</a> / Privacy policy</p>
  <h1>${esc(e.name)} privacy policy</h1>
${markdown(fs.readFileSync(f, 'utf8'))}
</article>`;
  write(rel, page({ rel, title: `${e.name} privacy policy`, description: `How ${e.name} handles your data: it collects nothing.`, body, accent: e.accent }));
}

function supportPage() {
  const rel = 'support/index.html';
  const body = `
<section class="hero"><div class="wrap">
  <h1>Support</h1>
  <p class="lead">Questions, bug reports or ideas: email me and I'll get back to you, usually within a couple of days.</p>
  <div class="actions"><a class="btn primary" href="mailto:${esc(site.email)}?subject=${encodeURIComponent('Extension support')}">${icon('mail')}${esc(site.email)}</a></div>
</div></section>

<section><div class="wrap">
  <div class="section-head"><h2>Help for each extension</h2></div>
  <div class="grid cols-3">
${exts.map((e) => `    <div class="card"${hexOk(e.accent) ? ` style="--accent:${e.accent}"` : ''}><img src="{{up}}${e.slug}/assets/logo.png" alt="" width="44" height="44" style="border-radius:10px;margin-bottom:16px"><h3>${esc(e.name)}</h3>
      <p><a href="{{up}}${e.slug}/#features">Features</a> · <a href="{{up}}${e.slug}/privacy/">Privacy policy</a> · <a href="mailto:${esc(site.email)}?subject=${encodeURIComponent(e.name + ' support')}">Email about ${esc(e.name)}</a></p></div>`).join('\n')}
  </div>
</div></section>

<section><div class="wrap">
  <div class="section-head"><h2>To get a fix faster</h2><p>Include these in your email:</p></div>
  <ul class="checklist">
    <li>${icon('circleCheck')}<span>Which extension and version (shown at <code>edge://extensions</code>).</span></li>
    <li>${icon('circleCheck')}<span>The address of the page that looks wrong, and what you expected.</span></li>
    <li>${icon('circleCheck')}<span>Your system (Windows, macOS or Linux) and a screenshot if you can.</span></li>
  </ul>
</div></section>`;
  write(rel, page({ rel, title: 'Support', description: `Get help with ${site.name} browser extensions.`, body, nav: 'support' }));
}

function notFound() {
  // 404 is served at any depth, so it uses absolute links.
  const body = `
<section class="hero"><div class="wrap">
  <span class="badge eyebrow">404</span>
  <h1>Page not found</h1>
  <p class="lead">That page doesn't exist, or it moved.</p>
  <div class="actions"><a class="btn primary" href="/">Back to the homepage</a></div>
</div></section>`;
  const html = page({ rel: '404.html', title: 'Page not found', body })
    .replace(/(href|src)="\.\/(?!\/)/g, '$1="/');
  write('404.html', html);
}

/* -------------------------------------------------------------------- build */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(root, 'theme'), path.join(OUT, 'theme'));
fs.copyFileSync(path.join(root, 'favicon.svg'), path.join(OUT, 'favicon.svg'));
homePage();
for (const e of exts) { extensionPage(e); privacyPage(e); }
supportPage();
notFound();
write('.nojekyll', '');
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
const urls = ['', 'support/', ...exts.flatMap((e) => [`${e.slug}/`, `${e.slug}/privacy/`])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.url}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Built ${OUT} (${exts.length} extension${exts.length === 1 ? '' : 's'}: ${exts.map((e) => e.name).join(', ')})`);

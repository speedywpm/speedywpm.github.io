/* speedywpm site behaviour. No dependencies, no tracking, nothing sent anywhere.
   Every feature is progressive: the pages work without this file. */
(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('ready');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const store = {
    get(k) { try { return localStorage.getItem('sw:' + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('sw:' + k, v); } catch (e) { /* private mode */ } },
  };
  const SVG = {
    check: '<svg class="i" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.7 2.7L16 9.7"/></svg>',
    alert: '<svg class="i" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5"/><path d="M12 16.2v.3"/></svg>',
    heart: '<svg class="i" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.2-9.1C1.7 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.3 3.3 4.2 6.4C19.5 15.4 12 20 12 20z" fill="currentColor"/></svg>',
  };

  /* ------------------------------------------------------------ toasts */
  const toastBox = $('.toasts');
  function toast(text, kind = 'ok') {
    if (!toastBox) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind === 'err' ? ' err' : '');
    t.setAttribute('role', 'status');
    t.innerHTML = (SVG[kind === 'err' ? 'alert' : kind === 'heart' ? 'heart' : 'check']) + '<span></span>';
    t.lastChild.textContent = text;
    if (kind === 'heart') t.firstChild.style.color = 'var(--heart)';
    toastBox.append(t);
    while (toastBox.children.length > 3) toastBox.firstChild.remove();
    setTimeout(() => {
      t.classList.add('leaving');
      t.addEventListener('animationend', () => t.remove(), { once: true });
      setTimeout(() => t.remove(), 600);
    }, 2600);
  }

  /* ---------------------------------------------------------- confetti */
  // Particles fly out on arcs (velocity + gravity), flutter as they turn, and fade.
  function confetti(x, y, { count = 90, spread = 75, power = 13, hues = [293, 330, 255, 160, 70] } = {}) {
    if (reduce) return;
    const c = document.createElement('canvas');
    c.className = 'confetti';
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    document.body.append(c);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const parts = Array.from({ length: count }, () => {
      const a = (-90 + (Math.random() - .5) * spread * 2) * Math.PI / 180;
      const v = power * (.55 + Math.random() * .6);
      return {
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: Math.random() * Math.PI, vr: (Math.random() - .5) * .35,
        w: 5 + Math.random() * 6, h: 7 + Math.random() * 8, phase: Math.random() * 6,
        round: Math.random() < .3,
        col: `oklch(${72 + Math.random() * 14}% .17 ${hues[(Math.random() * hues.length) | 0] + (Math.random() - .5) * 20})`,
      };
    });
    const t0 = performance.now();
    (function frame(now) {
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vx *= .985; p.vy = p.vy * .985 + .38; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.phase += .18;
        g.save();
        g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1) / .7);
        g.translate(p.x, p.y); g.rotate(p.r);
        g.fillStyle = p.col;
        const sy = Math.abs(Math.cos(p.phase));   // flutter: the piece turns edge-on and back
        if (p.round) { g.beginPath(); g.ellipse(0, 0, p.w / 2, p.w / 2 * sy + .5, 0, 0, Math.PI * 2); g.fill(); }
        else g.fillRect(-p.w / 2, -p.h / 2 * sy, p.w, p.h * sy + .5);
        g.restore();
      }
      if (t < 1.7) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }
  const burstFrom = (el, opts) => { const r = el.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, opts); };

  /* -------------------------------------------------- text state swaps */
  function swapText(host, text) {
    const cur = host.querySelector('.swap-word:not(.leave)');
    if (cur && cur.textContent === text) return;
    const nw = document.createElement('span');
    nw.className = 'swap-word enter';
    nw.textContent = text;
    host.append(nw);
    if (host.classList.contains('swap')) host.style.width = nw.getBoundingClientRect().width + 'px';
    nw.getBoundingClientRect();
    requestAnimationFrame(() => nw.classList.remove('enter'));
    if (cur) { cur.classList.add('leave'); setTimeout(() => cur.remove(), 550); }
  }
  for (const s of $$('.swap[data-words]')) {
    const words = s.dataset.words.split('|').filter(Boolean);
    if (words.length < 2 || reduce) continue;
    s.style.width = s.firstElementChild.getBoundingClientRect().width + 'px';
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      i = (i + 1) % words.length;
      swapText(s, words[i]);
    }, 2600);
  }
  // Keep the width right after the font loads or the window resizes.
  const fitSwaps = () => $$('.swap[data-words]').forEach((s) => { const w = s.querySelector('.swap-word:not(.leave)'); if (w) s.style.width = w.getBoundingClientRect().width + 'px'; });
  document.fonts && document.fonts.ready.then(fitSwaps);
  addEventListener('resize', fitSwaps);

  /* ------------------------------------------------------- text reveal */
  for (const el of $$('[data-split]')) {
    let i = 0;
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const part of n.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.append(part); continue; }
            const w = document.createElement('span');
            w.className = 'w'; w.style.setProperty('--i', i++); w.textContent = part;
            frag.append(w);
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains('w')) {
          if (n.matches('.swap, code, a, kbd')) { n.classList.add('w'); n.style.setProperty('--i', i++); }
          else walk(n);
        }
      }
    };
    walk(el);
  }

  /* ------------------------------------------------ number pop-in */
  function countUp(el) {
    const target = Number(el.dataset.count) || 0;
    const suf = el.dataset.suffix || '';
    const done = () => { el.textContent = target + suf; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
    if (reduce || !target) return done();
    const t0 = performance.now();
    const dur = 900 + Math.min(target, 400) * 1.4;
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);             // slow out
      el.textContent = Math.round(target * e) + suf;
      if (p < 1) requestAnimationFrame(step); else done();
    })(t0);
  }

  /* --------------------------------------- scroll reveal (one observer) */
  const revealTargets = $$('[data-reveal], [data-split], [data-count], .checklist');
  for (const n of $$('[data-count]')) n.textContent = '0' + (n.dataset.suffix || '');
  const reveal = (el) => {
    if (el.classList.contains('in')) return;
    el.classList.add('in');
    if (el.matches('[data-count]')) countUp(el);
    for (const c of $$('[data-count]', el)) countUp(c);
  };
  if (reduce || !('IntersectionObserver' in window)) revealTargets.forEach(reveal);
  else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
    revealTargets.forEach((t) => io.observe(t));
  }

  /* ------------------------------------------------- skeleton → image */
  for (const img of $$('.skel img')) {
    const box = img.closest('.skel');
    const done = () => box.classList.add('loaded');
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  }

  /* --------------------------------------------------------- 3D tilt */
  if (fine && !reduce) {
    for (const card of $$('[data-tilt]:not([data-tilt="icon"])')) {
      let raf = 0;
      card.addEventListener('pointermove', (e) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          card.classList.add('tilting');
          card.style.setProperty('--ry', ((x - .5) * 12).toFixed(2) + 'deg');
          card.style.setProperty('--rx', ((.5 - y) * 10).toFixed(2) + 'deg');
          card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        });
      });
      card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        card.classList.remove('tilting');            // springs back with follow-through
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    }
    const icon = $('[data-tilt="icon"]');
    if (icon) {
      const hero = icon.closest('.hero') || document.body;
      let raf = 0;
      hero.addEventListener('pointermove', (e) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = icon.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) / innerWidth;
          const dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
          icon.classList.add('tracking');
          icon.style.setProperty('--ry', (dx * 40).toFixed(2) + 'deg');
          icon.style.setProperty('--rx', (-dy * 40).toFixed(2) + 'deg');
        });
      });
      hero.addEventListener('pointerleave', () => {
        icon.classList.remove('tracking');
        icon.style.setProperty('--rx', '0deg');
        icon.style.setProperty('--ry', '0deg');
      });
    }
  }
  // The whole card is the target (Fitts), not just its title.
  for (const card of $$('.ext-card[data-tilt]')) {
    const link = $('a', card);
    if (!link) continue;
    card.addEventListener('click', (e) => {
      if (e.target.closest('a') || String(getSelection())) return;
      if (e.ctrlKey || e.metaKey) window.open(link.href, '_blank', 'noopener'); else link.click();
    });
  }

  /* ---------------------------------------------- dropdown menu morph */
  for (const menu of $$('details[data-menu]')) {
    const sum = $('summary', menu);
    const close = (focus) => {
      if (!menu.open || menu.classList.contains('closing')) return;
      menu.classList.add('closing');
      setTimeout(() => { menu.open = false; menu.classList.remove('closing'); }, reduce ? 0 : 200);
      if (focus) sum.focus();
    };
    sum.addEventListener('click', (e) => { if (menu.open) { e.preventDefault(); close(false); } });
    document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) close(false); });
    menu.addEventListener('keydown', (e) => {
      const items = $$('a.menu-item', menu);
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (!menu.open) menu.open = true; (items[i + 1] || items[0])?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1])?.focus(); }
    });
    menu.addEventListener('focusout', (e) => { if (!menu.contains(e.relatedTarget)) close(false); });
  }

  /* ------------------------------------------------------- copy buttons */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  }
  for (const b of $$('[data-copy]')) {
    let t = 0;
    b.addEventListener('click', async () => {
      const ok = await copy(b.dataset.copy);
      if (!ok) return toast('Copy did not work, select the address instead', 'err');
      toast(`${b.dataset.copyLabel || 'Text'} copied`);
      const label = $('.copy-label', b);
      b.classList.add('is-swapped');
      if (label) swapText(label, 'Copied');
      clearTimeout(t);
      t = setTimeout(() => { b.classList.remove('is-swapped'); if (label) swapText(label, 'Copy'); }, 1800);
    });
  }

  /* ---------------------------------------------------------- video */
  for (const v of $$('[data-video]')) {
    const btn = $('.play', v);
    btn && btn.addEventListener('click', () => {
      btn.classList.add('is-swapped');
      const f = document.createElement('iframe');
      f.title = 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.dataset.video)}?autoplay=1&rel=0&modestbranding=1`;
      f.addEventListener('load', () => v.classList.add('playing'), { once: true });
      v.append(f);
    }, { once: true });
  }

  /* ----------------------------------------------------- card stack */
  for (const stack of $$('[data-stack]')) {
    const cards = $$('.stack-card', stack);
    const n = cards.length;
    const cap = $('.stack-caption', stack);
    if (n < 2) continue;
    let cur = 0, busy = false;
    const apply = () => {
      cards.forEach((c, i) => {
        const k = (i - cur + n) % n;
        c.style.setProperty('--k', k);
        c.setAttribute('aria-hidden', k ? 'true' : 'false');
      });
      if (cap) swapText(cap, cards[cur].dataset.caption || '');
    };
    const move = (dir) => {
      if (busy) return;
      busy = !reduce;
      if (dir > 0) {
        const front = cards[cur];
        cur = (cur + 1) % n;
        front.classList.add('to-back');
        front.addEventListener('animationend', () => { front.classList.remove('to-back'); busy = false; }, { once: true });
      } else {
        cur = (cur - 1 + n) % n;
        const nf = cards[cur];
        nf.classList.add('to-front');
        nf.addEventListener('animationend', () => { nf.classList.remove('to-front'); busy = false; }, { once: true });
      }
      apply();
      setTimeout(() => { busy = false; }, 900);
    };
    apply();
    $('[data-next]', stack)?.addEventListener('click', () => move(1));
    $('[data-prev]', stack)?.addEventListener('click', () => move(-1));
    $('.stack-cards', stack).addEventListener('click', () => move(1));
    stack.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
    });
    let sx = null;
    stack.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    stack.addEventListener('pointerup', (e) => {
      if (sx !== null && Math.abs(e.clientX - sx) > 50) move(e.clientX < sx ? 1 : -1);
      sx = null;
    });
  }

  /* ------------------------------------------------------- masked edges */
  for (const m of $$('.masked-x')) {
    const upd = () => {
      m.classList.toggle('fade-l', m.scrollLeft > 2);
      m.classList.toggle('fade-r', m.scrollLeft + m.clientWidth < m.scrollWidth - 2);
    };
    m.addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', upd);
    upd();
  }

  /* ------------------------------------------------------------ like */
  for (const b of $$('[data-like]')) {
    const key = 'like:' + b.dataset.like;
    const label = $('.like-label', b);
    const set = (on, animate) => {
      b.setAttribute('aria-pressed', String(on));
      swapText(label, on ? 'Liked' : 'Like');
      if (on && animate) {
        b.classList.remove('squash'); void b.offsetWidth; b.classList.add('squash');
        burstFrom($('.like-icon', b), { count: 40, spread: 55, power: 9, hues: [8, 350, 20, 330] });
      }
    };
    if (store.get(key) === '1') set(true, false);
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      store.set(key, on ? '1' : '0');
      set(on, true);
      if (on) toast('Thank you! That means a lot', 'heart');
    });
  }

  /* -------------------------------------------------- gooey share menu */
  for (const goo of $$('[data-goo]')) {
    const tog = $('.goo-toggle', goo);
    const setOpen = (on) => { goo.classList.toggle('open', on); tog.setAttribute('aria-expanded', String(on)); };
    tog.addEventListener('click', () => setOpen(!goo.classList.contains('open')));
    document.addEventListener('pointerdown', (e) => { if (!goo.contains(e.target)) setOpen(false); });
    goo.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); tog.focus(); } });
    goo.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-share]');
      if (!b) return;
      const url = location.href.split('#')[0];
      if (b.dataset.share === 'copy') { e.preventDefault(); if (await copy(url)) toast('Link copied'); setOpen(false); }
      if (b.dataset.share === 'native') {
        e.preventDefault();
        if (navigator.share) { try { await navigator.share({ title: document.title, url }); } catch (err) { /* cancelled */ } }
        else if (await copy(url)) toast('Link copied');
        setOpen(false);
      }
      if (b.dataset.share === 'mail') setTimeout(() => setOpen(false), 300);
    });
  }

  /* ------------------------------------------------------ sticky CTA */
  const sticky = $('[data-sticky]');
  const heroActions = $('[data-hero-actions]');
  if (sticky && heroActions && 'IntersectionObserver' in window) {
    document.body.classList.add('has-sticky');
    sticky.inert = true;
    let pastHero = false, atFoot = false;
    const upd = () => {
      const on = pastHero && !atFoot;
      sticky.classList.toggle('show', on);
      sticky.inert = !on;
      sticky.setAttribute('aria-hidden', String(!on));
    };
    new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting && e.boundingClientRect.top < 0; upd(); }).observe(heroActions);
    const foot = $('.site-footer');
    foot && new IntersectionObserver(([e]) => { atFoot = e.isIntersecting; upd(); }).observe(foot);
  }

  /* ---------------------------------------------- support composer */
  const form = $('[data-composer]');
  if (form) {
    const email = ($('[data-copy]', form) || {}).dataset?.copy || '';
    const params = new URLSearchParams(location.search);
    const ext = $('#ext', form);
    // Frequency of use: remember the last choices; a link from an extension page wins.
    const wantExt = params.get('ext') || store.get('ext');
    if (wantExt && [...ext.options].some((o) => o.value === wantExt)) ext.value = wantExt;
    const lastTopic = store.get('topic');
    const radio = lastTopic && $(`input[name="topic"][value="${CSS.escape(lastTopic)}"]`, form);
    if (radio) radio.checked = true;

    // System details, only shown to you and only added to your own email.
    let sys = '';
    (async () => {
      const ua = navigator.userAgent;
      let br = '', os = '';
      try {
        if (navigator.userAgentData) {
          const h = await navigator.userAgentData.getHighEntropyValues(['platformVersion', 'fullVersionList']);
          const edge = (h.fullVersionList || []).find((b) => /Edge/.test(b.brand));
          if (edge) br = 'Edge ' + edge.version.split('.').slice(0, 2).join('.');
          os = navigator.userAgentData.platform;
          if (os === 'Windows') os = parseInt(h.platformVersion, 10) >= 13 ? 'Windows 11' : 'Windows 10';
        }
      } catch (e) { /* not available */ }
      if (!br) { const m = ua.match(/Edg\/([\d.]+)/) || ua.match(/(Chrome|Firefox|Version)\/([\d.]+)/); br = m ? (m[0].startsWith('Edg') ? 'Edge ' + m[1] : m[1].replace('Version', 'Safari') + ' ' + m[2]) : 'Unknown browser'; }
      if (!os) os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown system';
      sys = `${br} on ${os}`;
      const s = $('[data-sys]', form);
      if (s) s.textContent = sys + ' · added only to your email';
    })();

    // Postel: accept example.com, www.example.com/page, //example.com or a full link.
    const normUrl = (v) => {
      v = v.trim();
      if (!v) return '';
      if (/^(edge|chrome|about|file|extension|chrome-extension):/i.test(v)) return v;
      if (/\s/.test(v)) return null;
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
      try { const u = new URL(v); return /\.|^localhost$/.test(u.hostname) ? u.href : null; } catch (e) { return null; }
    };

    const fields = $$('[data-field]', form);
    const hints = new Map(fields.map((f) => [f, ($('.hint', f) || {}).textContent || '']));
    const setError = (f, msg) => {
      const input = $('input, textarea', f);
      const hint = $('.hint', f);
      f.classList.toggle('invalid', !!msg);
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (hint) hint.textContent = msg || hints.get(f);
      if (msg) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
    };
    for (const f of fields) {
      const input = $('input, textarea', f);
      const ctrl = $('.control', f);
      const clr = $('.clear', f);
      if (!input) continue;
      const upd = () => f.classList.toggle('has-value', !!input.value);
      input.addEventListener('input', () => { upd(); if (f.classList.contains('invalid')) setError(f, ''); });
      upd();
      clr && clr.addEventListener('click', () => {
        ctrl.classList.add('dissolving');
        setTimeout(() => {
          input.value = '';
          ctrl.classList.remove('dissolving');
          upd(); setError(f, '');
          input.focus();
        }, reduce ? 0 : 320);
      });
      f.addEventListener('animationend', () => f.classList.remove('shake'));
    }

    const submit = $('.submit', form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const urlF = $('#url', form).closest('[data-field]');
      const msgF = $('#msg', form).closest('[data-field]');
      const url = normUrl($('#url', form).value);
      const msg = $('#msg', form).value.trim();
      let bad = null;
      if (url === null) { setError(urlF, "That doesn't look like a web address. Try something like example.com."); bad = bad || $('#url', form); }
      if (msg.length < 3) { setError(msgF, 'Write a few words so I know what happened.'); bad = bad || $('#msg', form); }
      if (bad) { bad.focus(); return; }

      const topic = (form.querySelector('input[name="topic"]:checked') || {}).value || 'Question';
      const extName = ext.options[ext.selectedIndex].text;
      store.set('topic', topic); store.set('ext', ext.value);
      const lines = [msg, ''];
      if (url) lines.push('Page: ' + url);
      if ($('input[name="sys"]', form).checked && sys) lines.push('System: ' + sys);
      const subject = `[${extName}] ${topic}: ${msg.split(/\n/)[0].slice(0, 60)}`;
      const href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;

      // Doherty threshold: answer instantly, then hand over to the email app.
      submit.classList.add('done');
      submit.setAttribute('aria-label', 'Ready, opening your email app');
      burstFrom(submit, { count: 70, spread: 60, power: 12 });
      toast('Opening your email app…');
      setTimeout(() => { location.href = href; }, reduce ? 0 : 650);
      setTimeout(() => { submit.classList.remove('done'); submit.removeAttribute('aria-label'); }, 4000);
    });
  }
})();

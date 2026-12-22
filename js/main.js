/* Portfolio: renders js/content.js and runs every interaction on index.html */
(() => {
  'use strict';
  const S = window.SITE || {};
  const C = window.CONFIG || {};
  const SB = window.SB || { configured: false, client: null };
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animate = hasGsap && !reduce;
  root.classList.toggle('js-anim', animate);

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
  const pad2 = n => String(n).padStart(2, '0');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  };
  const PALETTE = ['#F49FCD', '#6AC4F9', '#6BDE84', '#F9FE5C', '#B4FCEE', '#FFC7A1'];
  const catLabel = id => ((S.categories || []).find(c => c.id === id) || { label: id }).label;
  let lenis = null;

  /* ---------------- text + meta ---------------- */
  const parts = String(S.name || '').trim().split(/\s+/);
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ');
  if (S.name) {
    document.title = `${S.name} | ${S.role || 'Portfolio'}`;
    $('meta[property="og:title"]').setAttribute('content', document.title);
  }
  if (S.intro) {
    $('meta[name="description"]').setAttribute('content', S.intro);
    $('meta[property="og:description"]').setAttribute('content', S.intro);
  }
  $$('[data-fill]').forEach(el => { const v = get(S, el.dataset.fill); if (v != null && v !== '') el.textContent = v; });
  $('#heroTitle').textContent = `${S.name || ''}, ${S.role || ''}`;
  $('#sampleTag').hidden = !S.placeholder;

  /* socials */
  const SOC = [['github', 'GitHub', 'i-github'], ['linkedin', 'LinkedIn', 'i-linkedin'], ['instagram', 'Instagram', 'i-instagram'], ['x', 'X', 'i-x']];
  const socials = SOC.filter(([k]) => S.socials && S.socials[k]);
  $$('[data-socials]').forEach(box => {
    const labels = 'labels' in box.dataset, plain = 'plain' in box.dataset;
    box.innerHTML = socials.map(([k, label, icon]) => {
      const href = esc(S.socials[k]);
      if (plain) return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
      return `<a href="${href}" target="_blank" rel="noopener"${labels ? '' : ` aria-label="${label}"`}><svg aria-hidden="true"><use href="#${icon}"/></svg>${labels ? `<span>${label}</span>` : ''}</a>`;
    }).join('');
  });

  /* ---------------- hero ---------------- */
  $('#heroMedia').innerHTML = S.photo
    ? `<img src="${esc(S.photo)}" alt="${esc(S.photoAlt || S.name)}" fetchpriority="high"${S.photoFocus ? ` style="object-position:${esc(S.photoFocus)}"` : ''}>`
    : `<div class="hero-ph">${S.placeholder ? '<span>your photo goes here</span>' : ''}</div>`;
  const track = $('#marqueeTrack');
  const unit = `<span><span class="mq-word">${esc(S.marquee)}</span><span class="mq-star">✦</span><span class="mq-name">${esc(S.name)}</span><span class="mq-star">✦</span></span>`;
  track.innerHTML = unit.repeat(6);

  const statsEl = $('#stats');
  statsEl.innerHTML = (S.stats || []).slice(0, 3).map(s => {
    const v = Number(s.value) || 0;
    return `<li data-anim><b data-count="${v}" data-suffix="${esc(s.suffix || '')}">${reduce ? v : 0}${esc(s.suffix || '')}</b><span>${esc(s.label)}</span></li>`;
  }).join('');
  const countUp = el => {
    const target = Number(el.dataset.count) || 0, suffix = el.dataset.suffix || '';
    if (reduce) { el.textContent = target + suffix; return; }
    const t0 = performance.now(), dur = 1400;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { countUp(e.target); io.unobserve(e.target); } }), { threshold: .6 });
    $$('[data-count]', statsEl).forEach(b => io.observe(b));
  } else $$('[data-count]', statsEl).forEach(countUp);

  /* ---------------- about: *word* → serif italic, split into words ---------------- */
  const statement = $('#aboutStatement');
  const raw = String(get(S, 'about.statement') || '');
  statement.innerHTML = raw.split(/(\*[^*]+\*)/).filter(Boolean).map(seg => {
    const em = /^\*.*\*$/.test(seg);
    const words = (em ? seg.slice(1, -1) : seg).trim().split(/\s+/).filter(Boolean).map(w => `<span class="w">${esc(w)}</span>`).join(' ');
    return em ? `<em>${words}</em>` : words;
  }).join(' ');

  /* ---------------- what I build: expanding cards ---------------- */
  const buildRow = $('#buildRow');
  buildRow.innerHTML = (S.focus || []).map((f, i) => `
    <article class="fc${i === 0 ? ' active' : ''}${f.img ? ' has-img' : ''}" style="--tint:${esc(f.tint || PALETTE[i % PALETTE.length])}">
      ${f.img ? `<img src="${esc(f.img)}" alt="" loading="lazy">` : ''}
      <span class="fc-big" aria-hidden="true">${pad2(i + 1)}</span>
      <span class="fc-idx" aria-hidden="true">${pad2(i + 1)}</span>
      <button class="fc-plus" type="button" aria-expanded="${i === 0}" aria-label="Open ${esc(f.title)}">+</button>
      <span class="fc-vert" aria-hidden="true">${esc(f.title)}</span>
      <div class="fc-body">
        ${f.note ? `<span class="fc-note">${esc(f.note)}</span>` : ''}
        <h3 class="fc-title">${esc(f.title)}</h3>
        <p class="fc-line">${esc(f.line || '')}</p>
        <ul class="chips">${(f.tools || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
    </article>`).join('');
  const fcs = $$('.fc', buildRow);
  const openFc = el => fcs.forEach(k => {
    const on = k === el;
    k.classList.toggle('active', on);
    $('.fc-plus', k).setAttribute('aria-expanded', on);
  });
  fcs.forEach(k => {
    k.addEventListener('click', () => openFc(k));
    if (fine) {
      let t;
      k.addEventListener('mouseenter', () => { t = setTimeout(() => openFc(k), 200); });
      k.addEventListener('mouseleave', () => clearTimeout(t));
    }
  });

  /* ---------------- projects ---------------- */
  const projects = (S.projects || []).map((p, i) => ({ ...p, i, color: PALETTE[i % PALETTE.length] }));
  const coverInner = p => p.img
    ? `<img src="${esc(p.img)}" alt="" loading="lazy" draggable="false">`
    : `<div class="cover-gen"><div class="g-top"><span>${esc((p.categories || []).map(catLabel).join(' · '))}</span><span>${esc(p.year || '')}</span></div><p class="g-title">${esc(p.title)}</p><span class="g-mark" aria-hidden="true">${esc((p.title || '?').charAt(0))}</span></div>`;
  const cover = p => `<div class="cover" style="--c:${p.color}">${coverInner(p)}</div>`;
  $('#projectCount').textContent = `${pad2(projects.length)} projects`;
  const ghAll = $('#githubAll');
  if (S.githubAll) { ghAll.href = S.githubAll; ghAll.target = '_blank'; ghAll.rel = 'noopener'; } else ghAll.hidden = true;

  /* curved carousel (idea from the pasted template), drag or let it drift */
  const curve = $('#curve'), curveTrack = $('#curveTrack');
  const featured = projects.filter(p => p.featured);
  const reelBase = featured.length >= 3 ? featured : projects;
  let reel = [...reelBase];
  while (reel.length && reel.length < 8) reel = reel.concat(reelBase);
  curveTrack.setAttribute('aria-hidden', 'true');
  curveTrack.innerHTML = reel.map(p => `<figure class="cv" data-i="${p.i}">${cover(p)}<figcaption><span class="cv-title">${esc(p.title)}</span><span class="cv-year">${esc(p.year || '')}</span></figcaption></figure>`).join('');
  const cvCards = $$('.cv', curveTrack);
  if (!cvCards.length) curve.hidden = true;
  let cvOff = 0, cvVel = 0, cvDrag = false, cvLastX = 0, cvHover = false, cvMoved = 0, cvVisible = true;
  const cvLayout = () => {
    if (!cvCards.length) return;
    const W = curve.clientWidth, cw = cvCards[0].offsetWidth, step = cw + Math.max(18, W * .014), total = step * cvCards.length;
    cvCards.forEach((c, i) => {
      let x = ((i * step - cvOff) % total + total) % total;
      if (x > total / 2) x -= total;
      const u = Math.max(-1.25, Math.min(1.25, x / (W / 2)));
      c.style.transform = `translate(-50%,-56%) translate3d(${x}px,${u * u * -10}px,${u * u * 240}px) rotateY(${-u * 40}deg)`;
      c.style.opacity = Math.abs(u) > 1.2 ? 0 : 1;
      c.style.zIndex = 100 - Math.round(Math.abs(u) * 10);
    });
  };
  const cvTick = () => {
    if (cvVisible) {
      if (!cvDrag) { cvVel *= .94; cvOff += cvVel + (reduce || cvHover ? 0 : .4); }
      cvLayout();
    }
    requestAnimationFrame(cvTick);
  };
  curve.addEventListener('pointerdown', e => {
    cvDrag = true; cvLastX = e.clientX; cvVel = 0; cvMoved = 0; curve.classList.add('grabbing');
  });
  addEventListener('pointermove', e => {
    if (!cvDrag) return;
    const dx = e.clientX - cvLastX; cvLastX = e.clientX; cvOff -= dx; cvVel = -dx; cvMoved += Math.abs(dx);
  });
  addEventListener('pointerup', e => {
    if (!cvDrag) return;
    cvDrag = false; curve.classList.remove('grabbing');
    if (cvMoved < 6) {
      const card = e.target.closest && e.target.closest('.cv');
      if (card && curve.contains(card)) openViewer(projects[Number(card.dataset.i)]);
    }
  });
  addEventListener('pointercancel', () => { cvDrag = false; curve.classList.remove('grabbing'); });
  curve.addEventListener('mouseenter', () => { cvHover = true; });
  curve.addEventListener('mouseleave', () => { cvHover = false; });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { cvVisible = e.isIntersecting; })).observe(curve);
  addEventListener('resize', cvLayout);
  cvLayout();
  requestAnimationFrame(cvTick);

  /* filters + search + grid */
  const grid = $('#projectGrid'), empty = $('#projectEmpty'), filters = $('#filters'), search = $('#projectSearch');
  const usedCats = new Set(projects.flatMap(p => p.categories || []));
  const cats = (S.categories || []).filter(c => usedCats.has(c.id));
  filters.innerHTML = [{ id: 'all', label: 'All' }, ...cats].map(c => `<button class="pill" type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === 'all'}">${esc(c.label)}</button>`).join('');
  let curCat = 'all', query = '', firstRender = true;
  const renderGrid = () => {
    const list = projects.filter(p => {
      if (curCat !== 'all' && !(p.categories || []).includes(curCat)) return false;
      if (!query) return true;
      return [p.title, p.summary, (p.stack || []).join(' '), (p.categories || []).map(catLabel).join(' '), p.year].join(' ').toLowerCase().includes(query);
    });
    grid.innerHTML = list.map(p => `
      <article class="pcard">
        ${cover(p)}
        <div class="pc-body">
          <div class="pc-top"><h3 class="pc-title"><button class="pc-open" type="button" data-i="${p.i}">${esc(p.title)}</button></h3><span class="pc-year">${esc(p.year || '')}</span></div>
          <p class="pc-sum">${esc(p.summary || '')}</p>
          <p class="pc-stack">${esc((p.stack || []).join(' · '))}</p>
          <span class="pc-cta" aria-hidden="true">View project <svg class="ic"><use href="#i-arrow"/></svg></span>
        </div>
      </article>`).join('');
    empty.hidden = list.length > 0;
    if (animate && !firstRender) gsap.from(grid.children, { y: 30, opacity: 0, duration: .55, stagger: .05, ease: 'power3.out', clearProps: 'transform,opacity' });
    firstRender = false;
  };
  filters.addEventListener('click', e => {
    const b = e.target.closest('.pill'); if (!b) return;
    curCat = b.dataset.cat;
    $$('.pill', filters).forEach(p => p.setAttribute('aria-pressed', p === b));
    renderGrid();
  });
  let sTimer;
  search.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(() => { query = search.value.trim().toLowerCase(); renderGrid(); }, 120); });
  grid.addEventListener('click', e => {
    const card = e.target.closest('.pcard'); if (!card) return;
    openViewer(projects[Number($('.pc-open', card).dataset.i)]);
  });
  renderGrid();

  /* ---------------- dialogs ---------------- */
  let lastFocus = null;
  const lockScroll = on => {
    root.style.overflow = on ? 'hidden' : '';
    if (lenis) on ? lenis.stop() : lenis.start();
  };
  function openDialog(d, focusSel) {
    lastFocus = document.activeElement;
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    lockScroll(true);
    setTimeout(() => { const f = (focusSel && $(focusSel, d)) || $('button, a, input', d); if (f) f.focus(); }, 60);
  }
  function closeDialog(d) {
    if (!d.classList.contains('open')) return;
    d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  const trapFocus = (d, e) => {
    const f = $$('a[href], button:not([disabled]), input:not([type="hidden"]):not([tabindex="-1"]), select, textarea', d).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  $$('.viewer').forEach(d => {
    d.addEventListener('click', e => { if (e.target === d) closeDialog(d); });
    d.addEventListener('keydown', e => { if (e.key === 'Tab') trapFocus(d, e); });
    $('.viewer-card', d).setAttribute('data-lenis-prevent', '');
  });

  const viewer = $('#viewer');
  function openViewer(p) {
    if (!p) return;
    $('#viewerCover').innerHTML = cover(p);
    $('#viewerMeta').textContent = [p.year, ...(p.categories || []).map(catLabel)].filter(Boolean).join(' · ');
    $('#viewerTitle').textContent = p.title || '';
    $('#viewerSummary').textContent = p.summary || '';
    $('#viewerDetails').textContent = p.details || '';
    $('#viewerDetails').hidden = !p.details;
    $('#viewerStack').innerHTML = (p.stack || []).map(t => `<li>${esc(t)}</li>`).join('');
    const links = [];
    if (p.live) links.push(`<a class="btn btn-neon" href="${esc(p.live)}" target="_blank" rel="noopener">Open live <svg class="ic"><use href="#i-arrow"/></svg></a>`);
    if (p.code) links.push(`<a class="btn btn-line" href="${esc(p.code)}" target="_blank" rel="noopener">Source code <svg class="ic"><use href="#i-arrow"/></svg></a>`);
    $('#viewerLinks').innerHTML = links.join('') || '<p class="muted">Links coming soon.</p>';
    openDialog(viewer, '#viewerClose');
  }
  $('#viewerClose').addEventListener('click', () => closeDialog(viewer));

  /* ---------------- achievements: expanding tabs with autoplay ---------------- */
  const tabsEl = $('#tabs');
  const ach = S.achievements || [];
  tabsEl.innerHTML = ach.map((a, i) => `
    <article class="tab${i === 0 ? ' open' : ''}" style="--c:${esc(a.tint || PALETTE[i % PALETTE.length])}">
      <button class="tab-btn" type="button" aria-expanded="${i === 0}" aria-controls="tabp-${i}"><span class="tab-name">${esc(a.category)}</span><span class="tab-num">${pad2(i + 1)}</span></button>
      <div class="tab-card" id="tabp-${i}" role="region" aria-label="${esc(a.category)}"${i === 0 ? '' : ' inert'}>
        <span class="tab-cat">${esc(a.category)}</span><span class="tab-n">${pad2(i + 1)} / ${pad2(ach.length)}</span>
        <p class="tab-head">${esc(a.headline)}</p>
        ${a.tag ? `<p class="tab-tag" aria-hidden="true">${esc(a.tag)}</p>` : ''}
        <ul class="tab-list">${(a.items || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
      <span class="tab-prog" aria-hidden="true"></span>
    </article>`).join('');
  const tabs = $$('.tab', tabsEl);
  let ti = 0, tabsVisible = false, tabsPaused = false;
  const runProg = () => {
    tabs.forEach(t => { const p = $('.tab-prog', t); p.style.animation = 'none'; });
    if (reduce || !tabs.length) return;
    const p = $('.tab-prog', tabs[ti]);
    void p.offsetWidth;
    p.style.animation = 'tabProg 5.2s linear forwards';
    p.style.animationPlayState = tabsVisible && !tabsPaused ? 'running' : 'paused';
  };
  const openTab = i => {
    ti = (i + tabs.length) % tabs.length;
    tabs.forEach((t, j) => {
      const on = j === ti;
      t.classList.toggle('open', on);
      $('.tab-btn', t).setAttribute('aria-expanded', on);
      $('.tab-card', t).inert = !on;
    });
    runProg();
  };
  const syncPlay = () => { const p = tabs[ti] && $('.tab-prog', tabs[ti]); if (p) p.style.animationPlayState = tabsVisible && !tabsPaused ? 'running' : 'paused'; };
  tabs.forEach((t, j) => {
    const btn = $('.tab-btn', t);
    t.addEventListener('click', () => { if (j !== ti) openTab(j); });
    btn.addEventListener('keydown', e => {
      if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); openTab(j + 1); $('.tab-btn', tabs[ti]).focus(); }
      if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openTab(j - 1); $('.tab-btn', tabs[ti]).focus(); }
    });
    $('.tab-prog', t).addEventListener('animationend', () => { if (!reduce) openTab(ti + 1); });
  });
  tabsEl.addEventListener('mouseenter', () => { tabsPaused = true; syncPlay(); });
  tabsEl.addEventListener('mouseleave', () => { tabsPaused = false; syncPlay(); });
  tabsEl.addEventListener('focusin', () => { tabsPaused = true; syncPlay(); });
  tabsEl.addEventListener('focusout', () => { tabsPaused = false; syncPlay(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { tabsVisible = e.isIntersecting; syncPlay(); }), { threshold: .35 }).observe(tabsEl);
  document.addEventListener('visibilitychange', () => { tabsPaused = document.hidden; syncPlay(); });
  runProg();

  /* ---------------- beyond code: draggable photo board ---------------- */
  const beyond = S.beyond || [];
  if (beyond.length >= 3) {
    const spots = [
      { x: 6, y: 30, w: 30, r: -6 }, { x: 33, y: 8, w: 17, r: 4 }, { x: 52, y: 36, w: 26, r: -3 }, { x: 72, y: 0, w: 24, r: 7 },
      { x: 18, y: 58, w: 15, r: 5 }, { x: 38, y: 62, w: 24, r: -5 }, { x: 79, y: 52, w: 15, r: -4 }, { x: 84, y: 76, w: 14, r: 3 }
    ];
    $('#beyond').hidden = false;
    $('#board').innerHTML = beyond.slice(0, 8).map((b, i) => {
      const s = spots[i];
      return `<img src="${esc(b.img)}" alt="${esc(b.alt || '')}" loading="lazy" draggable="false" style="--x:${s.x}%;--y:${s.y}%;--w:${s.w}%;--r:${s.r}deg">`;
    }).join('');
    let z = 10;
    $$('#board img').forEach(img => {
      let sx, sy, ox = 0, oy = 0, active = false;
      img.addEventListener('pointerdown', e => {
        active = true; img.classList.add('dragging'); e.preventDefault();
        img.setPointerCapture(e.pointerId);
        img.style.zIndex = ++z; sx = e.clientX - ox; sy = e.clientY - oy;
      });
      img.addEventListener('pointermove', e => { if (!active) return; ox = e.clientX - sx; oy = e.clientY - sy; img.style.translate = `${ox}px ${oy}px`; });
      const end = () => { active = false; img.classList.remove('dragging'); };
      img.addEventListener('pointerup', end); img.addEventListener('pointercancel', end);
    });
  }

  /* ---------------- FAQ ---------------- */
  const faqList = $('#faqList');
  faqList.innerHTML = (S.faq || []).map((f, i) => `
    <div class="qa">
      <h3><button class="qa-q" type="button" id="qaq-${i}" aria-expanded="false" aria-controls="qa-${i}"><span>${esc(f.q)}</span><span class="qa-ic" aria-hidden="true"></span></button></h3>
      <div class="qa-a" id="qa-${i}" role="region" aria-labelledby="qaq-${i}" inert><div><p>${esc(f.a)}</p></div></div>
    </div>`).join('');
  faqList.addEventListener('click', e => {
    const b = e.target.closest('.qa-q'); if (!b) return;
    const qa = b.closest('.qa'), open = !qa.classList.contains('open');
    qa.classList.toggle('open', open);
    b.setAttribute('aria-expanded', open);
    $('.qa-a', qa).inert = !open;
  });

  /* ---------------- enquiry form ---------------- */
  const form = $('#enquiryForm'), status = $('#formStatus');
  const services = (get(S, 'pricing.services') || []).map(s => s.name);
  $('#f-service').innerHTML = `<option value="">Choose one</option>` + [...services, 'Something else'].map(n => `<option>${esc(n)}</option>`).join('');
  $('#f-budget').innerHTML = (S.budgets || ['Not sure yet']).map(b => `<option>${esc(b)}</option>`).join('');
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  $('#f-deadline').min = today.toISOString().slice(0, 10);
  const preService = new URLSearchParams(location.search).get('service');
  if (preService && services.includes(preService)) $('#f-service').value = preService;

  const setErr = (field, msg) => {
    const box = field.closest('.field');
    box.classList.toggle('invalid', Boolean(msg));
    let err = $('.err', box);
    if (msg) {
      if (!err) { err = document.createElement('span'); err.className = 'err'; err.id = field.id + '-err'; box.appendChild(err); }
      err.textContent = msg; field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', err.id);
    } else if (err) { err.remove(); field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); }
  };
  const validate = () => {
    let first = null;
    const check = (id, msg, ok) => { const f = $(id); const bad = !ok(f.value.trim()); setErr(f, bad ? msg : ''); if (bad && !first) first = f; };
    check('#f-name', 'Please add your name.', v => v.length > 0);
    check('#f-email', 'Please add a valid email address.', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    check('#f-service', 'Choose what you need.', v => v.length > 0);
    check('#f-details', 'Tell me a little about the project.', v => v.length > 0);
    if (first) first.focus();
    return !first;
  };
  $$('input, select, textarea', form).forEach(f => f.addEventListener('input', () => { if (f.closest('.field.invalid')) setErr(f, ''); }));
  const setStatus = (el, msg, kind) => { el.textContent = msg; el.className = 'form-status' + (el.classList.contains('wide') ? ' wide' : '') + (kind ? ' ' + kind : ''); };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!validate()) { setStatus(status, 'A few fields need a look.', 'bad'); return; }
    const fd = new FormData(form);
    if (fd.get('website')) { form.reset(); setStatus(status, 'Thanks! Your enquiry is in.', 'ok'); return; }
    const data = {
      name: fd.get('name').trim(), email: fd.get('email').trim(), organisation: fd.get('organisation').trim() || null,
      service: fd.get('service'), budget: fd.get('budget') || null, deadline: fd.get('deadline') || null, details: fd.get('details').trim()
    };
    const btn = $('button[type="submit"]', form);
    btn.disabled = true; setStatus(status, 'Sending…');
    let saved = false, mailed = false;
    try {
      if (SB.configured) {
        const { data: sess } = await SB.client.auth.getSession();
        const { error } = await SB.client.from('enquiries').insert({ ...data, user_id: sess && sess.session ? sess.session.user.id : null });
        if (error) throw error;
        saved = true;
      }
      if (C.formspreeId) {
        try {
          const r = await fetch(`https://formspree.io/f/${encodeURIComponent(C.formspreeId)}`, { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          mailed = r.ok;
        } catch (err) { mailed = false; }
      }
      if (!saved && !mailed) {
        const body = `Name: ${data.name}\nEmail: ${data.email}\nOrganisation: ${data.organisation || '-'}\nService: ${data.service}\nBudget: ${data.budget || '-'}\nDeadline: ${data.deadline || '-'}\n\n${data.details}`;
        location.href = `mailto:${encodeURIComponent(S.email || '')}?subject=${encodeURIComponent('Project enquiry: ' + data.service)}&body=${encodeURIComponent(body)}`;
        setStatus(status, 'Opening your email app with the brief filled in…', 'ok');
      } else {
        form.reset();
        setStatus(status, saved
          ? 'Thanks! Your enquiry is in. Create a client account with the same email to follow it.'
          : 'Thanks! Your enquiry is in. I\'ll reply within two days.', 'ok');
      }
    } catch (err) {
      console.error(err);
      setStatus(status, err && err.code === 'PT429' ? err.message : `That didn't send. Please try again, or email ${S.email || 'me'} directly.`, 'bad');
    } finally { btn.disabled = false; }
  });

  /* ---------------- sign in ---------------- */
  const signin = $('#signin'), sForm = $('#signinForm'), sStatus = $('#signinStatus'), signinBtn = $('#signinBtn');
  const dashUrl = new URL('dashboard.html', location.href).href;
  let sMode = 'in', session = null;
  const setMode = m => {
    sMode = m;
    $$('.seg button', signin).forEach(b => b.setAttribute('aria-selected', b.dataset.mode === m));
    $$('.up-only', signin).forEach(el => { el.hidden = m !== 'up'; });
    $('#signinTitle').textContent = m === 'up' ? 'Create your account' : 'Sign in';
    $('#signinSubmit').textContent = m === 'up' ? 'Create account' : 'Sign in';
    $('#s-pass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    setStatus(sStatus, '');
  };
  $$('.seg button', signin).forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  // Supabase's sign-in errors, in words a visitor can act on
  const authMsg = err => {
    const m = (err && err.message) || '';
    if ((err && err.status === 429) || /rate limit/i.test(m)) return 'Too many emails have been sent in the last hour. Please try again a little later.';
    if (/not authori[sz]ed/i.test(m)) return 'Account emails can\'t be sent to this address yet. Please email me instead.';
    if (/invalid login credentials/i.test(m)) return 'That email and password don\'t match.';
    if (/email not confirmed/i.test(m)) return 'Confirm your email first: open the link we sent you.';
    if (/for security purposes|too many requests/i.test(m)) return 'Too many tries. Please wait a minute and try again.';
    if (/already (registered|exists)/i.test(m)) return 'There\'s already an account with this email. Sign in instead.';
    return m || 'Something went wrong. Please try again.';
  };
  const notLive = () => {
    if (SB.hasKeys) { setStatus(sStatus, 'Sign-in couldn\'t load. Check your connection and reload the page.', 'bad'); return; }
    sStatus.innerHTML = 'Client accounts aren\'t switched on yet. <a href="dashboard.html?demo=client" class="text-btn">Preview the dashboard demo</a>';
    sStatus.className = 'form-status wide';
  };
  const openSignin = () => {
    if (session) { location.href = dashUrl; return; }
    setMode('in'); openDialog(signin, '#s-email');
    if (!SB.configured) notLive();
  };
  signinBtn.addEventListener('click', openSignin);
  $('#signinClose').addEventListener('click', () => closeDialog(signin));
  sForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!SB.configured) { notLive(); return; }
    const email = $('#s-email').value.trim(), password = $('#s-pass').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus(sStatus, 'Enter a valid email address.', 'bad'); $('#s-email').focus(); return; }
    if (password.length < 8) { setStatus(sStatus, 'Passwords are at least 8 characters.', 'bad'); $('#s-pass').focus(); return; }
    const btn = $('#signinSubmit'); btn.disabled = true; setStatus(sStatus, 'One moment…');
    try {
      if (sMode === 'in') {
        const { error } = await SB.client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.href = dashUrl;
      } else {
        const { data, error } = await SB.client.auth.signUp({ email, password, options: { data: { full_name: $('#s-name').value.trim() }, emailRedirectTo: dashUrl } });
        if (error) throw error;
        if (data.session) location.href = dashUrl;
        else setStatus(sStatus, 'Check your inbox to confirm your email, then sign in.', 'ok');
      }
    } catch (err) { setStatus(sStatus, authMsg(err), 'bad'); }
    finally { btn.disabled = false; }
  });
  $('#magicBtn').addEventListener('click', async () => {
    if (!SB.configured) { notLive(); return; }
    const email = $('#s-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus(sStatus, 'Enter your email first.', 'bad'); $('#s-email').focus(); return; }
    setStatus(sStatus, 'Sending…');
    const { error } = await SB.client.auth.signInWithOtp({ email, options: { emailRedirectTo: dashUrl } });
    setStatus(sStatus, error ? authMsg(error) : 'Check your inbox for a sign-in link.', error ? 'bad' : 'ok');
  });
  if (SB.configured) {
    SB.client.auth.getSession().then(({ data }) => {
      session = data && data.session;
      if (session) signinBtn.textContent = 'Dashboard';
    });
  }
  if (location.hash === '#signin') setTimeout(openSignin, 300);

  /* ---------------- contact + footer ---------------- */
  const mail = S.email || '';
  $('#contactMail').textContent = mail; $('#contactMail').href = 'mailto:' + mail;
  $('#footMail').textContent = mail; $('#footMail').href = 'mailto:' + mail;
  $('#copyMail').addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(mail); b.textContent = 'Copied ✓'; }
    catch (err) { b.textContent = 'Copy failed'; }
    setTimeout(() => { b.textContent = 'Copy email'; }, 1600);
  });
  $('#footFirst').textContent = firstName;
  $('#footLast').textContent = lastName;
  $('#footLast').hidden = !lastName;
  $('#copyright').textContent = `© ${new Date().getFullYear()} ${S.name || ''}`;

  /* stickers: cursor-shy, peel and drag (idea from the pasted template) */
  const stickBox = $('#stickers');
  const stickerDefs = [
    { cls: 'stk-circle', x: 10, y: 12, r: -12, html: esc((S.stickers && S.stickers.badge) || '') },
    { cls: 'stk-photo', x: 74, y: 4, r: 8, html: (S.avatar || S.photo) ? `<img src="${esc(S.avatar || S.photo)}" alt="" draggable="false">` : esc(S.initial || '') },
    { cls: 'stk-star', x: 70, y: 56, r: 14, html: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2l9 22 22-10-10 22 22 9-22 9 10 22-22-10-9 22-9-22-22 10 10-22-22-9 22-9-10-22 22 10z"/></svg><span>open to<br>work</span>' },
    { cls: 'stk-pill', x: 20, y: 66, r: 6, html: esc((S.stickers && S.stickers.made) || '') },
    { cls: 'stk-code', x: 42, y: -6, r: -8, html: '&lt;/&gt;' },
    (S.stickers && S.stickers.photo)
      ? { cls: 'stk-mark stk-snap', x: 86, y: 34, r: -6, html: `<img src="${esc(S.stickers.photo)}" alt="" draggable="false">` }
      : { cls: 'stk-mark', x: 88, y: 42, r: -6, html: esc(S.initial || '') }
  ];
  stickBox.innerHTML = stickerDefs.map(d => `<div class="stk ${d.cls}" style="--x:${d.x}%;--y:${d.y}%;--r:${d.r}deg" aria-hidden="true">${d.html}</div>`).join('');
  const stks = $$('.stk', stickBox);
  let held = null, footVisible = false;
  stks.forEach(st => {
    let sx, sy, bx, by;
    st.addEventListener('pointerdown', e => {
      e.preventDefault(); held = st; st.classList.add('peeling');
      st.setPointerCapture(e.pointerId);
      st.style.setProperty('--peel', 1.1); st.style.setProperty('--dx', '0px'); st.style.setProperty('--dy', '0px');
      bx = st.offsetLeft; by = st.offsetTop; sx = e.clientX; sy = e.clientY;
      st._move = ev => {
        st.style.left = (bx + ev.clientX - sx) + 'px'; st.style.top = (by + ev.clientY - sy) + 'px';
        st.style.setProperty('--r', ((ev.clientX - sx) * .04).toFixed(1) + 'deg');
      };
    });
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { footVisible = e.isIntersecting; })).observe($('#footerName'));
  addEventListener('pointermove', e => {
    if (held) { held._move(e); return; }
    if (!fine || !footVisible || reduce) return;
    stks.forEach(st => {
      const r = st.getBoundingClientRect(), dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY, d = Math.hypot(dx, dy) || 1, R = 190;
      if (d < R) { const f = (1 - d / R) * 46; st.style.setProperty('--dx', (dx / d * f).toFixed(1) + 'px'); st.style.setProperty('--dy', (dy / d * f).toFixed(1) + 'px'); }
      else { st.style.setProperty('--dx', '0px'); st.style.setProperty('--dy', '0px'); }
    });
  });
  const drop = () => { if (!held) return; held.classList.remove('peeling'); held.style.removeProperty('--peel'); held = null; };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  /* ---------------- top bar, menu, theme, anchors ---------------- */
  const top = $('#topbar'), prog = $('#topProgress'), hero = $('.hero');
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    top.classList.toggle('solid', y > hero.offsetHeight - 70);
    prog.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const spyLinks = $$('.top-links a');
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      spyLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    spyLinks.forEach(a => { const s = $(a.getAttribute('href')); if (s) spy.observe(s); });
  }

  const menuBtn = $('#menuBtn'), menu = $('#menu');
  menu.setAttribute('data-lenis-prevent', '');
  const setMenu = open => {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    lockScroll(open);
  };
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
    $$('.viewer.open').forEach(closeDialog);
  });

  const themeBtn = $('#themeBtn'), themeMeta = $('meta[name="theme-color"]');
  const applyThemeUI = t => {
    themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    themeMeta.setAttribute('content', t === 'light' ? '#f5f4ef' : '#050505');
  };
  applyThemeUI(root.dataset.theme || 'dark');
  themeBtn.addEventListener('click', () => {
    const next = (root.dataset.theme || 'dark') === 'light' ? 'dark' : 'light';
    root.dataset.theme = next; store.set('theme', next); applyThemeUI(next);
  });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href');
    if (id === '#' || id === '#signin') return;
    const target = id === '#top' ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    if (document.body.classList.contains('menu-open')) setMenu(false);
    if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { duration: 1.3 });
    else (id === '#top' ? scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }) : target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
    history.replaceState(null, '', id === '#top' ? location.pathname + location.search : id);
  });

  window.__mainReady = true;

  /* ---------------- motion (GSAP + Lenis) ---------------- */
  if (!animate) { stickBox.classList.add('in'); return; }
  gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const ease = 'power3.out';

  /* hero intro */
  gsap.timeline({ defaults: { ease } })
    .from('.hero-media > *', { scale: 1.12, duration: 1.8, ease: 'power2.out' }, 0)
    .from('.marquee', { yPercent: 40, opacity: 0, duration: 1.2 }, .15)
    .to('.hero [data-anim]', { opacity: 1, y: 0, duration: .9, stagger: .09 }, .45)
    .to('.hero-note', { clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'power2.inOut' }, .9)
    .from('.hero .cross', { scale: 0, rotate: 90, duration: .7, stagger: .1 }, 1);
  gsap.to('.hero-media', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  /* marquee: loops, speeds up while you scroll, pauses off-screen */
  track.style.animation = 'none';
  const mq = gsap.to(track, { xPercent: -50, duration: 40, ease: 'none', repeat: -1 });
  let mqT;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: self => {
      mq.timeScale(1 + Math.min(Math.abs(self.getVelocity()) / 260, 6));
      clearTimeout(mqT); mqT = setTimeout(() => gsap.to(mq, { timeScale: 1, duration: .8 }), 120);
    }
  });
  ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top', onToggle: s => (s.isActive ? mq.play() : mq.pause()) });

  /* generic reveals */
  ScrollTrigger.batch('[data-reveal]', { start: 'top 88%', once: true, onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: .9, stagger: .08, ease }) });

  /* about: words un-blur as you scroll */
  gsap.fromTo('.blur-words .w', { opacity: .12, filter: 'blur(10px)', y: 10 },
    { opacity: 1, filter: 'blur(0px)', y: 0, stagger: .08, ease: 'none', scrollTrigger: { trigger: '.blur-words', start: 'top 85%', end: 'bottom 40%', scrub: true } });

  /* section entrances */
  gsap.from('.fc', { y: 110, opacity: 0, rotate: i => (i % 2 ? 3 : -3), duration: 1.1, stagger: .1, ease, scrollTrigger: { trigger: '#buildRow', start: 'top 85%' } });
  gsap.from('#curve', { opacity: 0, y: 80, duration: 1.2, ease, scrollTrigger: { trigger: '#curve', start: 'top 90%' } });
  gsap.from('#projectGrid .pcard', { y: 50, opacity: 0, duration: .9, stagger: .07, ease, clearProps: 'transform,opacity', scrollTrigger: { trigger: '#projectGrid', start: 'top 85%' } });
  gsap.from('#tabs .tab', { y: 80, opacity: 0, duration: 1, stagger: .08, ease, scrollTrigger: { trigger: '#tabs', start: 'top 85%' } });
  gsap.from('.qa', { y: 30, opacity: 0, duration: .8, stagger: .07, ease, scrollTrigger: { trigger: '#faqList', start: 'top 85%' } });
  gsap.from('#enquiryForm .field, #enquiryForm .form-foot', { y: 24, opacity: 0, duration: .7, stagger: .05, ease, scrollTrigger: { trigger: '#enquiryForm', start: 'top 85%' } });
  gsap.from('.contact-row, .contact-socials', { y: 30, opacity: 0, duration: .9, stagger: .1, ease, scrollTrigger: { trigger: '.contact-row', start: 'top 90%' } });
  if (!$('#beyond').hidden) {
    gsap.from('#board img', { y: () => innerHeight * .6, rotate: i => (i % 2 ? 1 : -1) * (18 + i * 3), opacity: 0, duration: 1.2, stagger: .09, ease, scrollTrigger: { trigger: '#beyond', start: 'top 60%' } });
  }
  $$('.faq-note, .beyond-hint, .curve-hint, .peel-hint').forEach(el => {
    gsap.from(el, { clipPath: 'inset(0 100% 0 0)', duration: 1.2, ease: 'power2.inOut', scrollTrigger: { trigger: el, start: 'top 92%' } });
  });

  /* footer: big name + stickers pop */
  gsap.from('.footer-name > span', { yPercent: 50, opacity: 0, filter: 'blur(12px)', duration: 1.2, stagger: .12, ease, scrollTrigger: { trigger: '.footer-name', start: 'top 88%' } });
  ScrollTrigger.create({ trigger: '.footer-name', start: 'top 80%', once: true, onEnter: () => stickBox.classList.add('in') });

  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();

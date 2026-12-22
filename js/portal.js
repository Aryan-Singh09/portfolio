/* Client area: auth, client dashboard, admin dashboard, chat, cost estimator.
   Runs on Supabase when js/config.js has keys; otherwise in demo mode with sample data. */
(() => {
  'use strict';
  const S = window.SITE || {};
  const C = window.CONFIG || {};
  const SB = window.SB || { configured: false, client: null };
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const byNew = (a, b) => new Date(b.created_at) - new Date(a.created_at);
  const byOld = (a, b) => new Date(a.created_at) - new Date(b.created_at);
  const fmtDate = d => d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const fmtTime = d => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const CUR = C.currency || '₹';
  const money = n => CUR + Math.round(n).toLocaleString(CUR === '₹' ? 'en-IN' : undefined);
  const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const firstName = s => String(s || '').trim().split(/\s+/)[0] || '';
  const LABEL = { new: 'New', reviewing: 'Reviewing', accepted: 'Accepted', declined: 'Declined', done: 'Done', planning: 'Planning', in_progress: 'In progress', review: 'In review', delivered: 'Delivered', paused: 'Paused', due: 'Due', paid: 'Paid', cancelled: 'Cancelled' };
  const statusPill = s => `<span class="status ${esc(s)}">${esc(LABEL[s] || s)}</span>`;
  const PRICING = S.pricing || { services: [], addons: [], rush: 0 };
  /* payments are stored in paise (₹1 = 100), the unit Razorpay uses */
  const inr = paise => '₹' + (Number(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: Number(paise) % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const METHOD = { upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', emi: 'EMI', paylater: 'Pay later', offline: 'Recorded by hand' };
  const sumPaise = rows => rows.reduce((t, r) => t + Number(r.status === 'paid' ? (r.amount_paid || r.amount) : r.amount), 0);

  /* ---------------- cost estimate (pure, testable) ---------------- */
  function estimate(serviceId, pages, addonIds, rush, pricing = PRICING) {
    const svc = (pricing.services || []).find(s => s.id === serviceId);
    if (!svc) return null;
    const p = Math.max(1, Math.min(svc.maxPages || 1, Number(pages) || 1));
    const base = svc.base + svc.perPage * (p - 1);
    const addons = (addonIds || []).map(id => (pricing.addons || []).find(a => a.id === id)).filter(Boolean);
    const add = addons.reduce((s, a) => s + a.price, 0);
    const rushAmt = rush ? (base + add) * (pricing.rush || 0) : 0;
    const total = base + add + rushAmt;
    const round = v => Math.round(v / 500) * 500;
    return { svc, pages: p, base, addons, add, rushAmt, total, low: round(total * 0.9), high: round(total * 1.15) };
  }
  window.PortalMath = { estimate };

  /* ---------------- theme ---------------- */
  const themeBtn = $('#themeBtn');
  const themeUI = t => {
    themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    $('meta[name="theme-color"]').setAttribute('content', t === 'light' ? '#f5f4ef' : '#050505');
  };
  themeUI(root.dataset.theme || 'dark');
  themeBtn.addEventListener('click', () => {
    const next = (root.dataset.theme || 'dark') === 'light' ? 'dark' : 'light';
    root.dataset.theme = next; store.set('theme', next); themeUI(next);
    if (chart) route();
  });

  /* ---------------- toast ---------------- */
  let toastT;
  const toast = (msg, bad) => {
    const t = $('#toast'); t.textContent = msg; t.classList.toggle('bad', Boolean(bad)); t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800);
  };

  /* ---------------- brand ---------------- */
  $('#pInitial').textContent = S.initial || 'Y';
  $('#pName').textContent = S.name || 'Portfolio';
  document.title = `Client area | ${S.name || 'Portfolio'}`;

  const titleFor = e => `${e.service} · ${e.organisation || e.name}`;

  /* ---------------- demo data ---------------- */
  function makeDemo(role) {
    const now = Date.now(), DAY = 864e5;
    const ago = d => new Date(now - d * DAY).toISOString();
    const inDays = d => new Date(now + d * DAY).toISOString().slice(0, 10);
    const svc = i => ((PRICING.services || [])[i] || { name: 'Website' }).name;
    const bud = i => (S.budgets || [])[i] || null;
    const admin = { id: 'a1', email: (S.email || 'you@example.com').toLowerCase(), full_name: S.name || 'You', role: 'admin', created_at: ago(60) };
    const clients = [
      { id: 'c1', email: 'client@example.com', full_name: 'Demo Client', organisation: 'Demo Club', phone: '', role: 'client', created_at: ago(20) },
      { id: 'c2', email: 'cafe@example.com', full_name: 'Sample Cafe', organisation: 'Sample Cafe', phone: '', role: 'client', created_at: ago(12) },
      { id: 'c3', email: 'robotics@example.com', full_name: 'Robotics Club', organisation: 'School Robotics Club', phone: '', role: 'client', created_at: ago(5) }
    ];
    const enquiries = [
      { id: 1, created_at: ago(18), user_id: 'c1', name: 'Demo Client', email: 'client@example.com', organisation: 'Demo Club', service: svc(1), budget: bud(2), deadline: inDays(10), details: 'A site for our club with an events page and a sign-up form.', status: 'accepted' },
      { id: 2, created_at: ago(9), user_id: 'c2', name: 'Sample Cafe', email: 'cafe@example.com', organisation: 'Sample Cafe', service: svc(0), budget: bud(1), deadline: inDays(3), details: 'A simple landing page with our menu and opening hours.', status: 'accepted' },
      { id: 3, created_at: ago(4), user_id: 'c3', name: 'Robotics Club', email: 'robotics@example.com', organisation: 'School Robotics Club', service: svc(3), budget: bud(0), deadline: null, details: 'A dashboard for the sensor readings from our robot.', status: 'reviewing' },
      { id: 4, created_at: ago(2), user_id: null, name: 'Visitor Example', email: 'visitor@example.com', organisation: null, service: svc(6), budget: bud(1), deadline: inDays(5), details: 'Polish our hackathon demo before Friday.', status: 'new' },
      { id: 5, created_at: ago(1), user_id: 'c1', name: 'Demo Client', email: 'client@example.com', organisation: 'Demo Club', service: svc(4), budget: bud(0), deadline: null, details: 'A study helper chatbot for our class.', status: 'new' },
      { id: 6, created_at: ago(26), user_id: null, name: 'Another Visitor', email: 'other@example.com', organisation: null, service: svc(1), budget: bud(1), deadline: null, details: 'A portfolio, but we need it tomorrow.', status: 'declined' },
      { id: 7, created_at: ago(40), user_id: 'c1', name: 'Demo Client', email: 'client@example.com', organisation: 'Demo Club', service: svc(1), budget: bud(1), deadline: null, details: 'Poster generator for club events.', status: 'done' }
    ];
    const projects = [
      { id: 1, created_at: ago(16), client_id: 'c1', client_email: 'client@example.com', enquiry_id: 1, title: 'Club website', status: 'in_progress', progress: 65, due_date: inDays(10),
        project_updates: [{ id: 11, created_at: ago(15), note: 'Kick-off call done, sitemap agreed.' }, { id: 12, created_at: ago(8), note: 'Home and events pages built, preview link shared.' }, { id: 13, created_at: ago(2), note: 'Sign-up form connected. Next: final content and testing.' }] },
      { id: 2, created_at: ago(8), client_id: 'c2', client_email: 'cafe@example.com', enquiry_id: 2, title: 'Cafe landing page', status: 'review', progress: 90, due_date: inDays(3),
        project_updates: [{ id: 21, created_at: ago(7), note: 'Design approved.' }, { id: 22, created_at: ago(1), note: 'Built and sent for review.' }] },
      { id: 3, created_at: ago(38), client_id: 'c1', client_email: 'client@example.com', enquiry_id: 7, title: 'Poster generator', status: 'delivered', progress: 100, due_date: inDays(-25),
        project_updates: [{ id: 31, created_at: ago(30), note: 'Delivered with a short how-to video.' }] }
    ];
    const messages = [
      { id: 1, created_at: ago(3), client_id: 'c1', sender_id: 'c1', body: 'Hi! Could we add a photo gallery to the events page?' },
      { id: 2, created_at: ago(2.95), client_id: 'c1', sender_id: 'a1', body: 'Yes, that fits the current scope. I\'ll add it this week.' },
      { id: 3, created_at: ago(0.2), client_id: 'c1', sender_id: 'c1', body: 'Amazing, thank you!' },
      { id: 4, created_at: ago(1), client_id: 'c2', sender_id: 'c2', body: 'Our menu prices changed, sending the new list.' },
      { id: 5, created_at: ago(0.9), client_id: 'c2', sender_id: 'a1', body: 'Got it, I\'ll update them today.' }
    ];
    const payments = [
      { id: 1, created_at: ago(16), project_id: 1, description: 'Advance (50%)', amount: 600000, status: 'paid', method: 'upi', razorpay_payment_id: 'pay_DEMOSAMPLE01', amount_paid: 600000, paid_at: ago(15.8) },
      { id: 2, created_at: ago(1), project_id: 1, description: 'Final payment (50%)', amount: 600000, status: 'due' },
      { id: 3, created_at: ago(2), project_id: 2, description: 'Full payment', amount: 400000, status: 'due' },
      { id: 4, created_at: ago(36), project_id: 3, description: 'Full payment', amount: 650000, status: 'paid', method: 'card', razorpay_payment_id: 'pay_DEMOSAMPLE04', amount_paid: 650000, paid_at: ago(26) }
    ];
    const me = role === 'admin' ? admin : clients[0];
    const profiles = [admin, ...clients];
    const subs = new Set();
    let nextId = 1000;
    const stamp = () => new Date().toISOString();
    const find = (arr, id) => arr.find(x => x.id === id);
    const mineE = e => role === 'admin' || e.user_id === me.id || e.email === me.email;
    const mineP = p => role === 'admin' || p.client_id === me.id || p.client_email === me.email;
    const emit = m => subs.forEach(f => f(clone(m)));
    return {
      me, demo: true, role,
      async enquiries() { return clone(enquiries.filter(mineE)).sort(byNew); },
      async projects() { return clone(projects.filter(mineP)).sort(byNew); },
      async setEnquiryStatus(id, status) { find(enquiries, id).status = status; },
      async acceptEnquiry(e) {
        const email = e.email.toLowerCase(), prof = profiles.find(p => p.email === email);
        projects.unshift({ id: ++nextId, created_at: stamp(), client_id: prof ? prof.id : null, client_email: email, enquiry_id: e.id, title: titleFor(e), status: 'planning', progress: 0, due_date: e.deadline, project_updates: [] });
        find(enquiries, e.id).status = 'accepted';
      },
      async updateProject(id, patch) { Object.assign(find(projects, id), patch); },
      async addUpdate(id, note) { find(projects, id).project_updates.push({ id: ++nextId, created_at: stamp(), note }); },
      async clients() { return clone(clients); },
      async recentMessages() { return clone(messages).sort(byNew); },
      async messages(cid) { return clone(messages.filter(m => m.client_id === cid)).sort(byOld); },
      async send(cid, body) {
        const m = { id: ++nextId, created_at: stamp(), client_id: cid, sender_id: me.id, body };
        messages.push(m);
        if (role === 'client') setTimeout(() => {
          const r = { id: ++nextId, created_at: stamp(), client_id: cid, sender_id: 'a1', body: 'Thanks! (Demo auto-reply. On the live site I answer here myself.)' };
          messages.push(r); emit(r);
        }, 1400);
        return clone(m);
      },
      subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
      async updateProfile(patch) { Object.assign(me, patch); },
      async createEnquiry(d) { enquiries.unshift({ id: ++nextId, created_at: stamp(), user_id: me.id, status: 'new', ...d }); },
      async payments() {
        return clone(payments.map(x => { const pr = find(projects, x.project_id); return { ...x, projects: pr && mineP(pr) ? { title: pr.title, client_email: pr.client_email } : null }; })
          .filter(x => x.projects)).sort(byNew);
      },
      async createPayment(d) { payments.unshift({ id: ++nextId, created_at: stamp(), status: 'due', method: null, ...d }); },
      async updatePayment(id, patch) { const x = find(payments, id); Object.assign(x, patch); if (patch.status === 'paid') x.paid_at = stamp(); },
      async deletePayment(id) { payments.splice(payments.findIndex(x => x.id === id), 1); },
      async payDemo(id) { Object.assign(find(payments, id), { status: 'paid', method: 'upi', razorpay_payment_id: 'pay_DEMO' + (++nextId), amount_paid: find(payments, id).amount, paid_at: stamp() }); },
      async signOut() { location.href = 'index.html'; }
    };
  }

  /* ---------------- live data (Supabase) ---------------- */
  /* calls the Razorpay server function in supabase/functions/razorpay */
  async function razorpayFn(sb, body) {
    const { data, error } = await sb.functions.invoke('razorpay', { body });
    if (!error) return data;
    let msg = 'Payments are not set up yet.';
    const res = error.context;
    if (res && typeof res.json === 'function' && res.status !== 404) {
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (e) { msg = error.message || msg; }
    }
    throw new Error(msg);
  }

  function makeLive(sb, me) {
    const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
    return {
      me, demo: false, role: me.role,
      enquiries: () => q(sb.from('enquiries').select('*').order('created_at', { ascending: false })),
      projects: () => q(sb.from('projects').select('*, project_updates(id, note, created_at)').order('created_at', { ascending: false })),
      setEnquiryStatus: (id, status) => q(sb.from('enquiries').update({ status }).eq('id', id)),
      async acceptEnquiry(e) {
        const email = e.email.toLowerCase();
        const prof = await q(sb.from('profiles').select('id').eq('email', email).maybeSingle());
        await q(sb.from('projects').insert({ client_id: prof ? prof.id : null, client_email: email, enquiry_id: e.id, title: titleFor(e), due_date: e.deadline }));
        await q(sb.from('enquiries').update({ status: 'accepted' }).eq('id', e.id));
      },
      updateProject: (id, patch) => q(sb.from('projects').update(patch).eq('id', id)),
      addUpdate: (project_id, note) => q(sb.from('project_updates').insert({ project_id, note })),
      clients: () => q(sb.from('profiles').select('*').eq('role', 'client').order('created_at', { ascending: false })),
      recentMessages: () => q(sb.from('messages').select('client_id, body, created_at').order('created_at', { ascending: false }).limit(300)),
      messages: cid => q(sb.from('messages').select('*').eq('client_id', cid).order('created_at', { ascending: true })),
      send: (cid, body) => q(sb.from('messages').insert({ client_id: cid, body }).select().single()),
      subscribe(cb) {
        const ch = sb.channel('messages-' + Math.random().toString(36).slice(2))
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => cb(p.new))
          .subscribe();
        return () => sb.removeChannel(ch);
      },
      updateProfile: patch => q(sb.from('profiles').update(patch).eq('id', me.id)),
      createEnquiry: d => q(sb.from('enquiries').insert({ ...d, user_id: me.id })),
      payments: () => q(sb.from('payments').select('*, projects(title, client_email)').order('created_at', { ascending: false })),
      createPayment: d => q(sb.from('payments').insert(d)),
      updatePayment: (id, patch) => q(sb.from('payments').update(patch).eq('id', id)),
      deletePayment: id => q(sb.from('payments').delete().eq('id', id)),
      createOrder: id => razorpayFn(sb, { action: 'order', payment_id: id }),
      verifyPayment: resp => razorpayFn(sb, { action: 'verify', ...resp }),
      async signOut() { await sb.auth.signOut(); location.href = 'index.html'; }
    };
  }

  /* ---------------- shell ---------------- */
  let api = null, chart = null, unsub = null, renderToken = 0;
  const main = $('#pMain'), nav = $('#pNav');
  const NAV = {
    client: [['overview', 'Overview'], ['projects', 'Work progress'], ['payments', 'Payments'], ['enquiries', 'My enquiries'], ['estimator', 'Cost estimator'], ['messages', 'Talk to me'], ['profile', 'My profile']],
    admin: [['overview', 'Overview'], ['enquiries', 'Enquiries'], ['projects', 'Projects'], ['payments', 'Payments'], ['messages', 'Chat with clients'], ['profile', 'My profile']]
  };

  function showGate(kind, err) {
    $('#pShell').hidden = true;
    const g = $('#gate'); g.hidden = false;
    if (kind === 'signedout') {
      g.innerHTML = `<div class="gate-box"><p class="hand">welcome back</p><h1 class="p-h1">You're <em>signed out.</em></h1><p class="p-sub">Sign in to see your projects, enquiries and messages.</p><a class="btn btn-neon" href="index.html#signin">Sign in <svg class="ic"><use href="#i-arrow"/></svg></a><a class="text-btn" href="index.html">Back to the site</a></div>`;
    } else if (kind === 'offline') {
      g.innerHTML = `<div class="gate-box"><h1 class="p-h1">Can't <em>connect.</em></h1><p class="p-sub">The client area couldn't load. Check your connection, turn off any script blocker for this page, then reload.</p><a class="btn btn-neon" href="dashboard.html">Reload</a><a class="text-btn" href="index.html">Back to the site</a></div>`;
    } else {
      g.innerHTML = `<div class="gate-box"><h1 class="p-h1">Almost <em>there.</em></h1><p class="p-sub">You're signed in, but your profile couldn't be loaded. Check that <code>supabase/schema.sql</code> has been run, then sign out and in again.</p>${err ? `<p class="meta">${esc(err.message || err)}</p>` : ''}<button class="btn btn-neon" id="gateOut" type="button">Sign out</button></div>`;
      $('#gateOut').addEventListener('click', async () => { await SB.client.auth.signOut(); location.href = 'index.html'; });
    }
  }

  function start(a) {
    api = a;
    const me = api.me;
    $('#pShell').hidden = false;
    $('#pChip').hidden = false; $('#signOut').hidden = false;
    $('#pAvatar').textContent = initials(me.full_name || me.email);
    $('#pUser').textContent = me.full_name || me.email;
    $('#pRole').textContent = api.demo ? `${api.role} · demo` : api.role;
    $('#signOut').addEventListener('click', () => api.signOut());
    if (api.demo) {
      $('#demoBanner').hidden = false;
      $(api.role === 'admin' ? '#demoAdmin' : '#demoClient').setAttribute('aria-current', 'true');
    }
    nav.innerHTML = NAV[api.role].map(([id, label]) => `<button type="button" data-go="${id}"><span class="nav-dot" aria-hidden="true"></span>${label}</button>`).join('')
      + `<a class="p-back" href="index.html">← Back to the site</a>`;
    nav.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) location.hash = b.dataset.go; });
    main.addEventListener('click', e => { const b = e.target.closest('[data-pay]'); if (b && payIndex[b.dataset.pay]) startPayment(payIndex[b.dataset.pay], b); });
    addEventListener('hashchange', route);
    route();
  }

  function route() {
    const items = NAV[api.role].map(n => n[0]);
    const id = items.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
    $$('[data-go]', nav).forEach(b => { if (b.dataset.go === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (unsub) { unsub(); unsub = null; }
    if (chart) { chart.destroy(); chart = null; }
    const token = ++renderToken;
    paint = html => { if (token === renderToken) main.innerHTML = html; return token === renderToken; };
    main.innerHTML = '<div class="skeleton"></div>';
    const fn = PANELS[api.role][id];
    Promise.resolve().then(fn).then(() => { if (token === renderToken && !main.contains(document.activeElement)) main.focus({ preventScroll: true }); })
      .catch(err => {
        if (token !== renderToken) return;
        console.error(err);
        main.innerHTML = `<div class="empty-state">Couldn't load this page: ${esc(err.message || err)}</div>`;
      });
  }
  let paint = () => false;

  const head = (title, sub, actions = '') => `<div class="p-head"><div><h1 class="p-h1">${title}</h1>${sub ? `<p class="p-sub">${sub}</p>` : ''}</div>${actions}</div>`;
  const emptyState = (msg, action = '') => `<div class="empty-state">${msg}${action}</div>`;
  const progressBar = p => `<div class="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.progress}"><i style="width:${Number(p.progress) || 0}%"></i></div>`;
  const updatesList = p => {
    const ups = [...(p.project_updates || [])].sort(byNew);
    return ups.length ? `<ol class="timeline">${ups.map(u => `<li><time datetime="${esc(u.created_at)}">${fmtDate(u.created_at)}</time>${esc(u.note)}</li>`).join('')}</ol>` : '<p class="meta">No updates yet.</p>';
  };

  /* ---------------- payments (both roles) ---------------- */
  let payIndex = {};
  const loadPayments = async () => {
    let rows;
    try { rows = await api.payments(); }
    catch (err) {
      // the payments table only exists once the updated supabase/schema.sql has been run
      if (/payments/i.test(err.message || '') && /(schema cache|does not exist|not find)/i.test(err.message || '')) throw new Error('Payments aren\'t switched on yet.');
      throw err;
    }
    payIndex = {}; rows.forEach(r => { payIndex[r.id] = r; });
    return rows;
  };
  const paymentsOrNone = () => loadPayments().catch(err => { console.warn('Payments unavailable:', err.message); return []; });
  const payButton = r => r.status === 'due' && api.role === 'client' ? `<button class="btn btn-neon btn-sm" type="button" data-pay="${r.id}">Pay ${inr(r.amount)}</button>` : '';
  const payDetail = r => r.status === 'paid'
    ? `Paid ${fmtDate(r.paid_at)}${r.method ? ' · ' + esc(METHOD[r.method] || r.method) : ''}${r.razorpay_payment_id ? ` · <span class="mono">${esc(r.razorpay_payment_id)}</span>` : ''}`
    : r.status === 'due' ? `Requested ${fmtDate(r.created_at)}` : `Cancelled · requested ${fmtDate(r.created_at)}`;
  const payRow = (r, extra = '') => `
    <li class="pay-row ${esc(r.status)}">
      <div class="pay-what"><b>${esc(r.description)}</b><span class="meta">${r.projects && api.role === 'admin' ? `${esc(r.projects.title)} · ${esc(r.projects.client_email)} · ` : r.projects && extra !== 'inproject' ? `${esc(r.projects.title)} · ` : ''}${payDetail(r)}</span></div>
      <b class="pay-amt">${inr(r.status === 'paid' ? (r.amount_paid || r.amount) : r.amount)}</b>
      ${statusPill(r.status)}
      ${payButton(r)}${extra && extra !== 'inproject' ? extra : ''}
    </li>`;
  const payList = (rows, inProject) => rows.length ? `<ul class="pay-list">${rows.map(r => payRow(r, inProject ? 'inproject' : '')).join('')}</ul>` : '';

  let rzLoading = null;
  const loadCheckout = () => window.Razorpay ? Promise.resolve() : (rzLoading = rzLoading || new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => { rzLoading = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
    document.head.appendChild(s);
  }));

  async function startPayment(row, btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      if (api.demo) {
        await api.payDemo(row.id);
        toast(`Demo: ${inr(row.amount)} marked paid. On the live site this opens Razorpay.`);
        route(); return;
      }
      const order = await api.createOrder(row.id);
      await loadCheckout();
      await new Promise(resolve => {
        const rz = new window.Razorpay({
          key: order.key_id,
          order_id: order.order_id,
          amount: order.amount,
          currency: order.currency,
          name: S.name || 'Payment',
          description: row.description,
          image: new URL(S.avatar || 'img/favicon.svg', location.href).href,
          prefill: { name: api.me.full_name || '', email: api.me.email || '', contact: api.me.phone || '' },
          notes: { payment_id: String(row.id) },
          theme: { color: '#0b0a10' },
          modal: { confirm_close: true, ondismiss: () => resolve() },
          handler: async resp => {
            try {
              const r = await api.verifyPayment(resp);
              toast(r && r.paid ? 'Payment received. Thank you!' : 'Payment is processing. This page will update once it clears.');
            } catch (err) { toast('Your payment went through, but confirming it here failed. It will update shortly.', true); }
            resolve(); route();
          }
        });
        rz.on('payment.failed', r => toast((r && r.error && r.error.description) || 'The payment failed. You can try again.', true));
        rz.open();
      });
    } catch (err) { toast(err.message || 'Could not start the payment.', true); }
    finally { btn.disabled = false; }
  }

  /* ---------------- panels: client ---------------- */
  async function clientOverview() {
    const [enqs, projs, pays] = await Promise.all([api.enquiries(), api.projects(), paymentsOrNone()]);
    const due = pays.filter(r => r.status === 'due');
    const active = projs.filter(p => p.status !== 'delivered');
    const open = enqs.filter(e => ['new', 'reviewing'].includes(e.status));
    const latest = projs.flatMap(p => (p.project_updates || []).map(u => ({ ...u, title: p.title }))).sort(byNew)[0];
    paint(head(`Hi, <em>${esc(firstName(api.me.full_name) || 'there')}</em>`, 'Here is where your work stands.') + `
      <div class="kpis">
        <div class="kpi accent"><b>${active.length}</b><span>Active projects</span></div>
        <div class="kpi"><b>${open.length}</b><span>Open enquiries</span></div>
        <div class="kpi"><b>${projs.filter(p => p.status === 'delivered').length}</b><span>Delivered</span></div>
        <div class="kpi money"><b>${inr(sumPaise(due))}</b><span>${due.length ? 'To pay' : 'Nothing to pay'}</span></div>
      </div>
      ${due.length ? `<section class="card pay-due"><h2 class="card-h">Payment due <small>Card, UPI, netbanking or wallet</small></h2>${payList(due)}</section>` : ''}
      <div class="cols">
        <section class="card"><h2 class="card-h">Latest update ${latest ? `<small>${fmtDate(latest.created_at)}</small>` : ''}</h2>
          ${latest ? `<p><b>${esc(latest.title)}</b></p><p>${esc(latest.note)}</p>` : '<p class="meta">Updates from me will show up here.</p>'}</section>
        <section class="card"><h2 class="card-h">In progress</h2>
          ${active.length ? `<ul class="mini">${active.map(p => `<li><div class="mini-top"><b>${esc(p.title)}</b><span>${p.progress}%</span></div>${progressBar(p)}</li>`).join('')}</ul>` : '<p class="meta">No active projects yet.</p>'}</section>
        <section class="card"><h2 class="card-h">Need something new?</h2>
          <p class="meta">Get a ballpark price in a minute, or just ask me.</p>
          <div class="row-actions" style="margin-top:16px"><a class="btn btn-neon btn-sm" href="#estimator">Estimate a project</a><a class="btn btn-line btn-sm" href="#messages">Message me</a></div></section>
      </div>`);
  }

  async function clientProjects() {
    const [projs, pays] = await Promise.all([api.projects(), paymentsOrNone()]);
    paint(head('Work <em>progress</em>', 'Every update I post on your projects.') + (projs.length
      ? `<div class="stack">${projs.map(p => `
        <article class="card proj">
          <div class="card-h"><span>${esc(p.title)}</span>${statusPill(p.status)}</div>
          <div class="proj-meta"><span>Due ${fmtDate(p.due_date)}</span><span>Started ${fmtDate(p.created_at)}</span></div>
          <div>${progressBar(p)}<p class="pct">${p.progress}% complete</p></div>
          ${updatesList(p)}
          ${payList(pays.filter(r => r.project_id === p.id && r.status !== 'cancelled'), true)}
        </article>`).join('')}</div>`
      : emptyState('No projects yet. Once I accept one of your enquiries it shows up here.')));
  }

  const enquiryRow = (e, admin) => `
    <article class="row" data-id="${e.id}">
      <div><p class="row-title">${esc(e.service)}</p><p class="meta">${admin ? `${esc(e.name)} · <a href="mailto:${esc(e.email)}">${esc(e.email)}</a>${e.organisation ? ' · ' + esc(e.organisation) : ''}` : `Sent ${fmtDate(e.created_at)}`}</p></div>
      <div class="meta row-when">${admin ? `Sent ${fmtDate(e.created_at)}<br>` : ''}Budget: ${esc(e.budget || '—')}<br>Deadline: ${fmtDate(e.deadline)}</div>
      ${statusPill(e.status)}
      <details><summary>Details</summary><p>${esc(e.details)}</p></details>
      ${admin ? `<div class="row-actions">${adminActions(e)}</div>` : ''}
    </article>`;

  async function clientEnquiries() {
    const enqs = await api.enquiries();
    paint(head('My <em>enquiries</em>', 'Everything you have sent me, and where it stands.', `<a class="btn btn-neon btn-sm" href="#estimator">New enquiry <svg class="ic"><use href="#i-arrow"/></svg></a>`)
      + (enqs.length ? `<div class="rows">${enqs.map(e => enquiryRow(e, false)).join('')}</div>` : emptyState('No enquiries yet.', '<br><a class="btn btn-neon btn-sm" href="#estimator">Start one</a>')));
  }

  async function clientEstimator() {
    const svcs = PRICING.services || [];
    if (!svcs.length) { paint(head('Cost <em>estimator</em>') + emptyState('Pricing hasn\'t been set up yet.')); return; }
    paint(head('Cost <em>estimator</em>', 'A ballpark in a minute. Send it to me as an enquiry when it looks right.') + `
      <div class="est">
        <form class="card est-form" id="estForm">
          <div class="field"><label for="e-svc">What do you need?</label><select id="e-svc">${svcs.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="e-pages">Pages or screens</label><div class="range"><input id="e-pages" type="range" min="1" value="1" step="1"><output id="e-pagesOut" for="e-pages">1</output></div></div>
          <fieldset><legend>Add-ons</legend>${(PRICING.addons || []).map(a => `<label class="check"><input type="checkbox" value="${esc(a.id)}"><span>${esc(a.name)}</span><em>+${money(a.price)}</em></label>`).join('')}</fieldset>
          <label class="check"><input type="checkbox" id="e-rush"><span>Deadline under two weeks</span><em>+${Math.round((PRICING.rush || 0) * 100)}%</em></label>
          <div class="field"><label for="e-note">Anything else I should know? <span class="opt">optional</span></label><textarea id="e-note" rows="3" maxlength="3000"></textarea></div>
        </form>
        <aside class="est-out" aria-live="polite">
          <p class="eyebrow">Estimated cost</p>
          <p class="est-total" id="estTotal"></p>
          <ul class="est-break" id="estBreak"></ul>
          <p class="est-note">A ballpark, not a quote. The final price is agreed after we talk.</p>
          <button class="btn btn-ink" type="button" id="estSend">Send as enquiry <svg class="ic"><use href="#i-arrow"/></svg></button>
        </aside>
      </div>`);
    const svcSel = $('#e-svc'), pages = $('#e-pages'), out = $('#e-pagesOut');
    let current = null;
    const calc = () => {
      const s = svcs.find(x => x.id === svcSel.value);
      pages.max = s.maxPages || 1; pages.disabled = (s.maxPages || 1) <= 1;
      if (Number(pages.value) > Number(pages.max)) pages.value = pages.max;
      out.textContent = pages.value;
      const addonIds = $$('.est-form fieldset input:checked').map(i => i.value);
      current = estimate(s.id, pages.value, addonIds, $('#e-rush').checked);
      $('#estTotal').textContent = `${money(current.low)} – ${money(current.high)}`;
      $('#estBreak').innerHTML = [
        [`${s.name} (${current.pages} ${current.pages === 1 ? 'page' : 'pages'})`, current.base],
        ...current.addons.map(a => [a.name, a.price]),
        ...(current.rushAmt ? [['Rush deadline', current.rushAmt]] : []),
        ['Midpoint', current.total]
      ].map(([k, v]) => `<li><span>${esc(k)}</span><span>${money(v)}</span></li>`).join('');
    };
    $('#estForm').addEventListener('input', calc);
    calc();
    $('#estSend').addEventListener('click', async e => {
      const btn = e.currentTarget; btn.disabled = true;
      const note = $('#e-note').value.trim();
      const details = [`Estimator: ${current.svc.name}, ${current.pages} page(s)`,
        current.addons.length ? `Add-ons: ${current.addons.map(a => a.name).join(', ')}` : '',
        $('#e-rush').checked ? 'Deadline under two weeks' : '',
        `Estimate: ${money(current.low)} – ${money(current.high)}`, note ? `\n${note}` : ''].filter(Boolean).join('\n');
      try {
        await api.createEnquiry({ name: api.me.full_name || api.me.email, email: api.me.email, organisation: api.me.organisation || null, service: current.svc.name, budget: `${money(current.low)} – ${money(current.high)}`, deadline: null, details });
        toast('Sent! You can follow it under My enquiries.');
        location.hash = 'enquiries';
      } catch (err) { toast(err.message || 'Could not send.', true); btn.disabled = false; }
    });
  }

  async function clientPayments() {
    const pays = await loadPayments();
    const due = pays.filter(r => r.status === 'due'), paid = pays.filter(r => r.status === 'paid');
    paint(head('Your <em>payments</em>', 'Pay securely by card, UPI, netbanking or wallet through Razorpay. Your card and bank details never reach this site.') + `
      <div class="kpis">
        <div class="kpi money${due.length ? ' accent' : ''}"><b>${inr(sumPaise(due))}</b><span>To pay</span></div>
        <div class="kpi money"><b>${inr(sumPaise(paid))}</b><span>Paid so far</span></div>
      </div>
      <section class="card"><h2 class="card-h">Due now</h2>${due.length ? payList(due) : '<p class="meta">Nothing to pay right now. Payment requests for your projects appear here.</p>'}</section>
      <section class="card" style="margin-top:14px"><h2 class="card-h">History</h2>${pays.filter(r => r.status !== 'due').length ? payList(pays.filter(r => r.status !== 'due')) : '<p class="meta">No payments yet.</p>'}</section>
      <p class="meta pay-legal">Refunds and cancellations follow the <a href="refunds.html">refund policy</a>. Questions about a payment? <a href="#messages">Message me</a>.</p>`);
  }

  /* ---------------- chat (both roles) ---------------- */
  function mountChat(box, clientId, otherName) {
    box.innerHTML = `
      <div class="chat-head"><span class="avatar" aria-hidden="true">${esc(initials(otherName))}</span><div>${esc(otherName)}<small>${api.demo ? 'Demo thread' : 'Messages update live'}</small></div></div>
      <div class="chat-log" id="chatLog" aria-live="polite"><div class="skeleton" style="height:60px"></div></div>
      <form class="chat-form" id="chatForm"><label class="sr-only" for="chatInput">Message</label><input id="chatInput" maxlength="2000" autocomplete="off" placeholder="Write a message…"><button class="btn btn-neon btn-sm" type="submit">Send</button></form>`;
    const log = $('#chatLog', box), shown = new Set();
    const add = m => {
      if (!m || shown.has(m.id) || m.client_id !== clientId) return;
      shown.add(m.id);
      const el = document.createElement('p');
      el.className = 'msg' + (m.sender_id === api.me.id ? ' mine' : '');
      el.innerHTML = `${esc(m.body)}<time datetime="${esc(m.created_at)}">${fmtTime(m.created_at)}</time>`;
      log.appendChild(el); log.scrollTop = log.scrollHeight;
    };
    const token = renderToken;
    api.messages(clientId).then(ms => {
      if (token !== renderToken) return;
      log.innerHTML = ms.length ? '' : '<p class="meta" id="chatEmpty">No messages yet. Say hello!</p>';
      ms.forEach(add);
    });
    if (unsub) unsub();
    unsub = api.subscribe(m => { const e = $('#chatEmpty', log); if (e && m.client_id === clientId) e.remove(); add(m); });
    $('#chatForm', box).addEventListener('submit', async e => {
      e.preventDefault();
      const input = $('#chatInput', box), body = input.value.trim();
      if (!body) return;
      input.value = '';
      try { const e2 = $('#chatEmpty', log); if (e2) e2.remove(); add(await api.send(clientId, body)); }
      catch (err) { input.value = body; toast(err.message || 'Message not sent.', true); }
    });
  }

  async function clientMessages() {
    paint(head('Talk to <em>me</em>', 'Questions, changes, files to send: it all lives in one thread.') + '<section class="chat" id="chatBox"></section>');
    mountChat($('#chatBox'), api.me.id, S.name || 'Me');
  }

  async function profilePanel() {
    const me = api.me;
    paint(head('My <em>profile</em>', 'How I address you and reach you.') + `
      <form class="card" id="profileForm" style="max-width:760px">
        <div class="profile">
          <div class="field"><label for="p-name">Full name</label><input id="p-name" name="full_name" maxlength="120" value="${esc(me.full_name || '')}" autocomplete="name"></div>
          <div class="field"><label for="p-email">Email</label><input id="p-email" value="${esc(me.email)}" readonly></div>
          <div class="field"><label for="p-org">Organisation</label><input id="p-org" name="organisation" maxlength="160" value="${esc(me.organisation || '')}" autocomplete="organization"></div>
          <div class="field"><label for="p-phone">Phone</label><input id="p-phone" name="phone" maxlength="40" value="${esc(me.phone || '')}" autocomplete="tel"></div>
        </div>
        <div class="form-foot" style="margin-top:20px"><button class="btn btn-neon btn-sm" type="submit">Save changes</button></div>
      </form>`);
    $('#profileForm').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const patch = { full_name: fd.get('full_name').trim(), organisation: fd.get('organisation').trim() || null, phone: fd.get('phone').trim() || null };
      try {
        await api.updateProfile(patch); Object.assign(api.me, patch);
        $('#pUser').textContent = api.me.full_name || api.me.email; $('#pAvatar').textContent = initials(api.me.full_name || api.me.email);
        toast('Profile saved.');
      } catch (err) { toast(err.message || 'Could not save.', true); }
    });
  }

  /* ---------------- panels: admin ---------------- */
  function adminActions(e) {
    const b = (act, label, cls = 'btn-line') => `<button class="btn btn-sm ${cls}" type="button" data-act="${act}" data-id="${e.id}">${label}</button>`;
    const reply = `<a class="btn btn-sm btn-line" href="mailto:${esc(e.email)}?subject=${encodeURIComponent('Re: ' + e.service)}">Reply by email</a>`;
    if (e.status === 'new') return b('accept', 'Accept', 'btn-neon') + b('reviewing', 'Mark reviewing') + b('decline', 'Decline', 'btn-danger') + reply;
    if (e.status === 'reviewing') return b('accept', 'Accept', 'btn-neon') + b('decline', 'Decline', 'btn-danger') + reply;
    if (e.status === 'accepted') return b('done', 'Mark done') + reply;
    return b('reopen', 'Reopen') + reply;
  }

  async function adminOverview() {
    const [enqs, projs, clients] = await Promise.all([api.enquiries(), api.projects(), api.clients()]);
    const active = projs.filter(p => p.status !== 'delivered');
    const avg = active.length ? Math.round(active.reduce((s, p) => s + p.progress, 0) / active.length) : 0;
    const fresh = enqs.filter(e => e.status === 'new');
    const counts = {};
    enqs.forEach(e => { counts[e.service] = (counts[e.service] || 0) + 1; });
    const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const ok = paint(head('Studio <em>overview</em>', 'Enquiries, projects and clients at a glance.') + `
      <div class="kpis">
        <div class="kpi accent"><b>${fresh.length}</b><span>New enquiries</span></div>
        <div class="kpi"><b>${active.length}</b><span>Active projects</span></div>
        <div class="kpi"><b>${clients.length}</b><span>Clients</span></div>
        <div class="kpi"><b>${avg}%</b><span>Average progress</span></div>
      </div>
      <div class="cols">
        <section class="card"><h2 class="card-h">Service popularity <small>All enquiries, by service</small></h2>
          ${rows.length ? `<div class="chart-box"><canvas id="svcChart" role="img" aria-label="Bar chart of enquiries per service"></canvas></div>
          <table class="sr-only"><caption>Enquiries per service</caption><thead><tr><th>Service</th><th>Enquiries</th></tr></thead><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table>` : '<p class="meta">No enquiries yet.</p>'}
        </section>
        <section class="card"><h2 class="card-h">Needs a reply <small>${fresh.length} new</small></h2>
          ${fresh.length ? `<ul class="mini">${fresh.slice(0, 5).map(e => `<li><div class="mini-top"><b>${esc(e.name)}</b><span class="meta">${fmtDate(e.created_at)}</span></div><span class="meta">${esc(e.service)}</span></li>`).join('')}</ul>
          <a class="btn btn-neon btn-sm" href="#enquiries" style="margin-top:18px">Open enquiries</a>` : '<p class="meta">All caught up.</p>'}
        </section>
      </div>`);
    if (ok && rows.length) drawChart($('#svcChart'), rows.map(r => r[0]), rows.map(r => r[1]));
  }

  function drawChart(canvas, labels, values) {
    if (!window.Chart || !canvas) return;
    const cs = getComputedStyle(root);
    const light = root.dataset.theme === 'light';
    const text = cs.getPropertyValue('--muted').trim(), grid = cs.getPropertyValue('--line').trim();
    Chart.defaults.font.family = '"DM Sans", system-ui, sans-serif';
    chart = new Chart(canvas, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Enquiries', data: values, backgroundColor: light ? '#0b0a10' : '#F7FF19', hoverBackgroundColor: light ? '#3a3940' : '#ffffff', borderRadius: 4, maxBarThickness: 26 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { label: c => `${c.parsed.x} ${c.parsed.x === 1 ? 'enquiry' : 'enquiries'}` } } },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0, color: text }, grid: { color: grid }, border: { display: false } },
          y: { ticks: { color: text, callback(v) { const l = this.getLabelForValue(v); return l.length > 22 ? l.slice(0, 21) + '…' : l; } }, grid: { display: false }, border: { display: false } }
        }
      }
    });
  }

  let enqFilter = 'all';
  async function adminEnquiries() {
    const enqs = await api.enquiries();
    const statuses = ['all', 'new', 'reviewing', 'accepted', 'declined', 'done'];
    const list = enqFilter === 'all' ? enqs : enqs.filter(e => e.status === enqFilter);
    if (!paint(head('All <em>enquiries</em>', `${enqs.length} total · ${enqs.filter(e => e.status === 'new').length} new`) + `
      <div class="pills" id="enqFilters" role="group" aria-label="Filter by status">${statuses.map(s => `<button class="pill" type="button" data-f="${s}" aria-pressed="${s === enqFilter}">${s === 'all' ? 'All' : LABEL[s]} <span class="meta">${s === 'all' ? enqs.length : enqs.filter(e => e.status === s).length}</span></button>`).join('')}</div>
      ${list.length ? `<div class="rows" id="enqRows">${list.map(e => enquiryRow(e, true)).join('')}</div>` : emptyState('Nothing here.')}`)) return;
    $('#enqFilters').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { enqFilter = b.dataset.f; adminEnquiries(); } });
    const rowsEl = $('#enqRows');
    if (rowsEl) rowsEl.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const enq = enqs.find(x => String(x.id) === b.dataset.id); if (!enq) return;
      b.disabled = true;
      try {
        if (b.dataset.act === 'accept') { await api.acceptEnquiry(enq); toast('Accepted. A project was created for this client.'); }
        else {
          const map = { reviewing: 'reviewing', decline: 'declined', done: 'done', reopen: 'new' };
          await api.setEnquiryStatus(enq.id, map[b.dataset.act]); toast(`Marked ${LABEL[map[b.dataset.act]].toLowerCase()}.`);
        }
        adminEnquiries();
      } catch (err) { toast(err.message || 'That didn\'t work.', true); b.disabled = false; }
    });
  }

  async function adminProjects() {
    const [projs, pays] = await Promise.all([api.projects(), paymentsOrNone()]);
    const paySummary = p => {
      const mine = pays.filter(r => r.project_id === p.id);
      const paid = mine.filter(r => r.status === 'paid'), due = mine.filter(r => r.status === 'due');
      return `<p class="meta pay-sum">Payments: <b>${inr(sumPaise(paid))}</b> received · <b>${inr(sumPaise(due))}</b> due · <a href="#payments" data-req="${p.id}">Request a payment</a></p>`;
    };
    const statuses = ['planning', 'in_progress', 'review', 'delivered', 'paused'];
    if (!paint(head('Client <em>projects</em>', 'Move the slider, post an update: your client sees it straight away.') + (projs.length
      ? `<div class="stack" id="projList">${projs.map(p => `
        <article class="card proj" data-id="${p.id}">
          <div class="card-h"><span>${esc(p.title)}</span>${statusPill(p.status)}</div>
          <div class="proj-meta"><span>${esc(p.client_email)}</span><span>Due ${fmtDate(p.due_date)}</span></div>
          <div>${progressBar(p)}<p class="pct">${p.progress}% complete</p></div>
          ${paySummary(p)}
          ${updatesList(p)}
          <form class="edit" data-form="save">
            <div class="field"><label for="pr-${p.id}">Progress</label><div class="range"><input id="pr-${p.id}" name="progress" type="range" min="0" max="100" step="5" value="${p.progress}"><output>${p.progress}%</output></div></div>
            <div class="field"><label for="st-${p.id}">Status</label><select id="st-${p.id}" name="status">${statuses.map(s => `<option value="${s}"${s === p.status ? ' selected' : ''}>${LABEL[s]}</option>`).join('')}</select></div>
            <button class="btn btn-neon btn-sm" type="submit">Save</button>
          </form>
          <form class="edit-note" data-form="note"><label class="sr-only" for="nt-${p.id}">New update</label><div class="field" style="flex:1"><input id="nt-${p.id}" name="note" maxlength="1000" placeholder="Post an update your client will see" required></div><button class="btn btn-line btn-sm" type="submit">Post</button></form>
        </article>`).join('')}</div>`
      : emptyState('No projects yet. Accept an enquiry to create one.', '<br><a class="btn btn-neon btn-sm" href="#enquiries">Open enquiries</a>')))) return;
    const listEl = $('#projList'); if (!listEl) return;
    listEl.addEventListener('click', e => { const a = e.target.closest('[data-req]'); if (a) reqProject = a.dataset.req; });
    listEl.addEventListener('input', e => { if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value + '%'; });
    listEl.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, id = Number(f.closest('.proj').dataset.id), btn = $('button', f);
      btn.disabled = true;
      try {
        if (f.dataset.form === 'save') {
          const fd = new FormData(f);
          await api.updateProject(id, { progress: Number(fd.get('progress')), status: fd.get('status') });
          toast('Project saved.');
        } else {
          const note = new FormData(f).get('note').trim(); if (!note) { btn.disabled = false; return; }
          await api.addUpdate(id, note); toast('Update posted.');
        }
        adminProjects();
      } catch (err) { toast(err.message || 'That didn\'t work.', true); btn.disabled = false; }
    });
  }

  let reqProject = '';
  async function adminPayments() {
    const [projs, pays] = await Promise.all([api.projects(), loadPayments()]);
    const paid = pays.filter(r => r.status === 'paid'), due = pays.filter(r => r.status === 'due');
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const thisMonth = paid.filter(r => r.paid_at && new Date(r.paid_at) >= monthStart);
    const actions = r => r.status === 'due'
      ? `<span class="pay-acts"><button class="btn btn-line btn-sm" type="button" data-pact="offline" data-id="${r.id}">Mark paid by hand</button><button class="btn btn-danger btn-sm" type="button" data-pact="cancel" data-id="${r.id}">Cancel</button></span>`
      : r.status === 'cancelled' ? `<span class="pay-acts"><button class="btn btn-line btn-sm" type="button" data-pact="reopen" data-id="${r.id}">Reopen</button><button class="btn btn-danger btn-sm" type="button" data-pact="delete" data-id="${r.id}">Delete</button></span>` : '';
    const pre = reqProject; reqProject = '';
    if (!paint(head('Client <em>payments</em>', 'Ask for a payment on a project. Your client pays from their dashboard by card, UPI, netbanking or wallet, and Razorpay sends the money to your bank account.') + `
      <div class="kpis">
        <div class="kpi money accent"><b>${inr(sumPaise(paid))}</b><span>Received in total</span></div>
        <div class="kpi money"><b>${inr(sumPaise(thisMonth))}</b><span>Received this month</span></div>
        <div class="kpi money"><b>${inr(sumPaise(due))}</b><span>Waiting to be paid</span></div>
      </div>
      ${projs.length ? `<form class="card pay-form" id="payForm">
        <h2 class="card-h">Request a payment</h2>
        <div class="field"><label for="pf-proj">Project</label><select id="pf-proj" name="project_id" required>${projs.map(p => `<option value="${p.id}"${String(p.id) === pre ? ' selected' : ''}>${esc(p.title)} · ${esc(p.client_email)}</option>`).join('')}</select></div>
        <div class="field"><label for="pf-desc">What it's for</label><input id="pf-desc" name="description" maxlength="160" required placeholder="e.g. Advance (50%)"></div>
        <div class="field"><label for="pf-amt">Amount (₹)</label><input id="pf-amt" name="amount" type="number" inputmode="decimal" min="1" max="500000" step="0.01" required placeholder="5000"></div>
        <button class="btn btn-neon btn-sm" type="submit">Send request</button>
      </form>` : emptyState('Accept an enquiry first. Payments are requested on a project.', '<br><a class="btn btn-neon btn-sm" href="#enquiries">Open enquiries</a>')}
      <section class="card" style="margin-top:14px"><h2 class="card-h">All payments <small>${pays.length} total</small></h2>
        ${pays.length ? `<ul class="pay-list" id="payRows">${pays.map(r => payRow(r, actions(r))).join('')}</ul>` : '<p class="meta">No payment requests yet.</p>'}
      </section>`)) return;
    const form = $('#payForm');
    if (form) {
      if (pre) $('#pf-desc').focus();
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(form), btn = $('button[type="submit"]', form);
        const rupees = Number(fd.get('amount'));
        if (!(rupees >= 1 && rupees <= 500000)) { toast('Enter an amount between ₹1 and ₹5,00,000.', true); return; }
        btn.disabled = true;
        try {
          await api.createPayment({ project_id: Number(fd.get('project_id')), description: String(fd.get('description')).trim(), amount: Math.round(rupees * 100) });
          toast('Payment request sent. Your client can pay it from their dashboard.');
          adminPayments();
        } catch (err) { toast(err.message || 'Could not create the request.', true); btn.disabled = false; }
      });
    }
    const rowsEl = $('#payRows');
    if (rowsEl) rowsEl.addEventListener('click', async e => {
      const b = e.target.closest('[data-pact]'); if (!b) return;
      const r = pays.find(x => String(x.id) === b.dataset.id); if (!r) return;
      const act = b.dataset.pact;
      if (act === 'offline' && !confirm(`Mark "${r.description}" (${inr(r.amount)}) as paid outside Razorpay, e.g. cash or bank transfer?`)) return;
      if (act === 'delete' && !confirm(`Delete the cancelled request "${r.description}"? This can't be undone.`)) return;
      b.disabled = true;
      try {
        if (act === 'offline') { await api.updatePayment(r.id, { status: 'paid', method: 'offline' }); toast('Marked paid.'); }
        else if (act === 'cancel') { await api.updatePayment(r.id, { status: 'cancelled' }); toast('Request cancelled.'); }
        else if (act === 'reopen') { await api.updatePayment(r.id, { status: 'due' }); toast('Request reopened.'); }
        else if (act === 'delete') { await api.deletePayment(r.id); toast('Request deleted.'); }
        adminPayments();
      } catch (err) { toast(err.message || 'That didn\'t work.', true); b.disabled = false; }
    });
  }

  async function adminMessages() {
    const [clients, recent] = await Promise.all([api.clients(), api.recentMessages()]);
    const last = {};
    recent.forEach(m => { if (!last[m.client_id]) last[m.client_id] = m; });
    clients.sort((a, b) => new Date((last[b.id] || b).created_at) - new Date((last[a.id] || a).created_at));
    if (!paint(head('Chat with <em>clients</em>', 'One thread per client.') + (clients.length ? `
      <div class="inbox">
        <div class="inbox-list" id="inboxList">${clients.map(c => `<button type="button" data-c="${esc(c.id)}"><b>${esc(c.full_name || c.email)}</b><span>${last[c.id] ? esc(last[c.id].body) : 'No messages yet'}</span></button>`).join('')}</div>
        <section class="chat" id="chatBox"></section>
      </div>` : emptyState('No clients yet. They appear here once they create an account.')))) return;
    if (!clients.length) return;
    const pick = id => {
      $$('#inboxList button').forEach(b => b.setAttribute('aria-current', b.dataset.c === id));
      const c = clients.find(x => x.id === id);
      mountChat($('#chatBox'), id, c.full_name || c.email);
    };
    $('#inboxList').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) pick(b.dataset.c); });
    pick(clients[0].id);
  }

  const PANELS = {
    client: { overview: clientOverview, projects: clientProjects, payments: clientPayments, enquiries: clientEnquiries, estimator: clientEstimator, messages: clientMessages, profile: profilePanel },
    admin: { overview: adminOverview, enquiries: adminEnquiries, projects: adminProjects, payments: adminPayments, messages: adminMessages, profile: profilePanel }
  };

  /* ---------------- boot ---------------- */
  async function boot() {
    const params = new URLSearchParams(location.search);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const demo = !SB.hasKeys || (params.has('demo') && local);   // never on the live site
    if (demo) { start(makeDemo(params.get('demo') === 'admin' ? 'admin' : 'client')); return; }
    if (!SB.configured) { showGate('offline'); return; }
    const { data } = await SB.client.auth.getSession();
    const session = data && data.session;
    if (!session) { showGate('signedout'); return; }
    const { data: prof, error } = await SB.client.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error || !prof) { showGate('noprofile', error); return; }
    SB.client.auth.onAuthStateChange(evt => { if (evt === 'SIGNED_OUT') location.href = 'index.html'; });
    start(makeLive(SB.client, prof));
  }
  boot().catch(err => { console.error(err); showGate('noprofile', err); });
})();

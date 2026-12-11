// Entry point. Every section works without JavaScript (content is in the HTML); this adds behaviour.
import { mountReel } from './reels.js';
import { $, $$, MOTION, finePointer, formatDate, formatINR, reduced, roving, splitWords } from './ui.js';
import { initStudio } from './studio.js';
import { initCompare } from './compare.js';
import { initHookLab, initFormation, initAI, initTools, initAnalytics, initPeople } from './interactive.js';
import { initRegister } from './register.js';
import { loadBootcamp, renderSupport, fillYear } from './site.js';

document.documentElement.classList.add('js');
const gsap = window.gsap;
const ST = window.ScrollTrigger;
if (gsap && ST) gsap.registerPlugin(ST);

/* ---------- navigation ---------- */
function initNav() {
  const nav = $('[data-nav]');
  const toggle = $('[data-menu-toggle]');
  const menu = $('[data-menu]');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const close = (focusToggle = true) => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.querySelector('.sr-only').textContent = 'Open menu';
    toggle.querySelector('use').setAttribute('href', '#i-menu');
    document.body.style.overflow = '';
    if (focusToggle) toggle.focus();
  };
  toggle.addEventListener('click', () => {
    if (!menu.hidden) return close();
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.querySelector('.sr-only').textContent = 'Close menu';
    toggle.querySelector('use').setAttribute('href', '#i-x');
    document.body.style.overflow = 'hidden';
    menu.querySelector('a').focus();
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) close(); });
  matchMedia('(min-width: 1081px)').addEventListener('change', (e) => { if (e.matches && !menu.hidden) close(false); });

  // Active-section indicator
  const links = $$('.nav__links a');
  const targets = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      links.forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${entry.target.id}`));
      links.forEach((a) => { if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'true'); });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach((t) => io.observe(t));

  // Compact sticky CTA on phones: visible after the hero, hidden while the registration form is on screen.
  const sticky = $('[data-sticky-cta]');
  let pastHero = false; let atRegister = false;
  const update = () => sticky.classList.toggle('is-visible', pastHero && !atRegister);
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; update(); }).observe($('#top'));
  new IntersectionObserver(([e]) => { atRegister = e.isIntersecting; update(); }, { rootMargin: '0px 0px -20% 0px' }).observe($('#register'));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { atRegister = true; update(); } }).observe($('.footer'));
}

/* ---------- process + roadmap tabs ---------- */
function initTabs() {
  const ptabs = $$('[data-tabs="process"] [role="tab"]');
  const fill = $('[data-process-fill]');
  roving(ptabs, (btn, i) => {
    $$('#curriculum [role="tabpanel"]').forEach((p) => { p.hidden = p.id !== btn.getAttribute('aria-controls'); });
    fill.style.transform = `scaleX(${i / (ptabs.length - 1)})`;
    const panel = $(`#${btn.getAttribute('aria-controls')}`);
    if (gsap && !reduced()) gsap.fromTo(panel.querySelector('.pstage__text'), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: MOTION.base, ease: MOTION.ease });
  });

  const dtabs = $$('[data-days] [role="tab"]');
  const dfill = $('[data-days-fill]');
  roving(dtabs, (btn, i) => {
    $$('[data-days] [role="tabpanel"]').forEach((p) => { p.hidden = p.id !== btn.getAttribute('aria-controls'); });
    dfill.style.width = `${((i + 1) / dtabs.length) * 100}%`;
    const panel = $(`#${btn.getAttribute('aria-controls')}`);
    if (gsap && !reduced()) {
      gsap.fromTo(panel.querySelector('.day__num'), { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: MOTION.slow, ease: MOTION.ease });
      gsap.fromTo(panel.querySelectorAll('.day__title, .day__theme, .topics li, .day__meta > div'), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: MOTION.base, ease: MOTION.ease, stagger: 0.025 });
    }
  });
}

/* ---------- FAQ accordion with height animation ---------- */
function initFaq() {
  for (const d of $$('[data-faq] details')) {
    const summary = d.querySelector('summary');
    const body = d.querySelector('.faq__a');
    summary.addEventListener('click', (e) => {
      if (reduced() || !body.animate) return;
      e.preventDefault();
      if (d.open) {
        const a = body.animate({ height: [`${body.offsetHeight}px`, '0px'], opacity: [1, 0] }, { duration: 220, easing: 'cubic-bezier(.65,0,.35,1)' });
        a.onfinish = () => { d.open = false; };
      } else {
        d.open = true;
        body.animate({ height: ['0px', `${body.offsetHeight}px`], opacity: [0, 1] }, { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
      }
    });
  }
}

/* ---------- bootcamp facts from the API (only confirmed values are shown) ---------- */
async function initFacts() {
  const data = await loadBootcamp(); // null when the API is offline: the static page stays, payment stays disabled
  window.NF_BOOTCAMP = data;
  document.dispatchEvent(new CustomEvent('bootcamp:loaded', { detail: data }));
  if (!data) return;

  const p = data.pricing;
  const values = {
    name: data.name,
    startDate: data.startDate && formatDate(data.startDate),
    sessionTimings: data.sessionTimings,
    totalHours: data.totalHours && (/^\d+$/.test(data.totalHours) ? `${data.totalHours} hours` : data.totalHours),
    learningMode: data.learningMode,
    fee: p && formatINR(p.feePaise),
    original: p?.originalPaise && formatINR(p.originalPaise),
    tax: p?.taxPaise ? formatINR(p.taxPaise) : null,
    taxLabel: p?.taxPaise ? `${p.taxLabel || 'Tax'} (${p.taxPercent}%)` : null,
    total: p && formatINR(p.totalPaise),
    availability: { open: 'Open', closed: 'Closed', waitlist: 'Waitlist', upcoming: null }[data.registration.status] ?? null,
  };
  for (const el of $$('[data-fact]')) {
    const v = values[el.dataset.fact];
    if (v) el.textContent = v;
  }
  for (const el of $$('[data-fact-item]')) {
    const k = el.dataset.factItem;
    el.hidden = k === 'benefits' ? !data.benefits.length : !values[k];
  }
  const anyConfirmed = ['startDate', 'sessionTimings', 'totalHours', 'learningMode', 'fee'].some((k) => values[k]);
  $('[data-fact-pending]').hidden = anyConfirmed;
  $('[data-price]').hidden = !p;
  $('[data-price-pending]').hidden = Boolean(p);
  const list = $('[data-benefits]');
  list.replaceChildren(...data.benefits.map((b) => Object.assign(document.createElement('li'), { textContent: b })));

  for (const el of $$('[data-faq-fact]')) {
    const v = values[el.dataset.faqFact];
    if (v) el.textContent = el.dataset.faqFact === 'learningMode' ? `This batch is ${v.toLowerCase()}.` : `Sessions run ${v}.`;
  }
  for (const el of $$('[data-faq-benefit]')) {
    if (data.benefits.some((b) => b.toLowerCase().includes(el.dataset.faqBenefit))) el.textContent = el.dataset.yes;
  }

  renderSupport(data.support);
}

/* ---------- motion ---------- */
function initMotion() {
  const heroIn = $$('[data-hero-in]');
  const title = $('#hero-title');
  if (!gsap || reduced()) return;
  const words = splitWords(title);
  const tl = gsap.timeline({ defaults: { ease: MOTION.ease } });
  tl.from(words, { yPercent: 110, duration: MOTION.slow, stagger: 0.06 })
    .from(heroIn, { y: 20, autoAlpha: 0, duration: MOTION.base, stagger: 0.07 }, 0.1)
    .from('.reel--hero', { y: 80, autoAlpha: 0, rotate: (i) => [-4, 0, 4][i], duration: 1.2, stagger: 0.12, clearProps: 'transform' }, 0.25)
    .from('.facts .fact', { autoAlpha: 0, y: 12, duration: MOTION.base, stagger: 0.05 }, 0.7);

  // Section headings: masked word reveal
  for (const el of $$('[data-reveal-words]')) {
    const w = splitWords(el);
    gsap.from(w, { yPercent: 110, duration: MOTION.slow, ease: MOTION.ease, stagger: 0.04, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  }
  // Editorial lists and cards
  const groups = ['.pain li', '.aud li', '.fcard', '.compare__list li', '.faq__list details', '.tool', '.aiflow__steps li'];
  for (const sel of groups) {
    const items = $$(sel);
    if (!items.length) continue;
    ST.batch(items, { start: 'top 88%', once: true, onEnter: (batch) => gsap.from(batch, { y: 28, autoAlpha: 0, duration: MOTION.base, ease: MOTION.ease, stagger: 0.06 }) });
  }
  // Draw the "lost in 3 seconds" curve as it scrolls in
  for (const path of $$('[data-draw]')) {
    const len = path.getTotalLength();
    gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: path, start: 'top 85%', end: 'top 35%', scrub: 0.6 } });
  }
  // Section colour transition: light sections ease in from a slightly darker tone
  for (const sec of $$('.t-light')) {
    gsap.fromTo(sec, { backgroundColor: '#E2DCD0' }, { backgroundColor: '#F4F0E8', ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 40%', scrub: true } });
  }
  // Clip-path reveal for the editor and the dashboard
  for (const el of $$('.editor, .dash, .day__visual')) {
    gsap.from(el, { clipPath: 'inset(12% 8% 12% 8% round 20px)', duration: 1.2, ease: MOTION.ease, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    // Film strip moves sideways with scroll (controlled parallax, never hijacks scrolling)
    const track = $('[data-filmstrip-track]');
    gsap.to(track, { x: () => -(track.scrollWidth - innerWidth + 80), ease: 'none', scrollTrigger: { trigger: '[data-filmstrip]', start: 'top bottom', end: 'bottom top', scrub: 0.8, invalidateOnRefresh: true } });
    // Final CTA reels drift at different rates
    $$('[data-final-reels] .reel').forEach((r, i) => gsap.fromTo(r, { yPercent: 18 + i * 6 }, { yPercent: -18 - i * 4, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'bottom top', scrub: true } }));
  });

  if (finePointer() && !(navigator.hardwareConcurrency <= 4)) {
    // Cursor-responsive depth on the hero reels
    const stage = $('[data-depth]');
    const layers = $$('[data-depth-layer]', stage).map((el) => ({ el, k: Number(el.dataset.depthLayer), x: gsap.quickTo(el, 'x', { duration: 0.8, ease: 'power3.out' }), y: gsap.quickTo(el, 'y', { duration: 0.8, ease: 'power3.out' }) }));
    $('.hero').addEventListener('pointermove', (e) => {
      if (innerWidth < 1024) return;
      const nx = e.clientX / innerWidth - 0.5; const ny = e.clientY / innerHeight - 0.5;
      for (const l of layers) { l.x(nx * 26 * l.k); l.y(ny * 18 * l.k); }
    });
    // Magnetic CTAs
    for (const btn of $$('[data-magnetic]')) {
      const x = gsap.quickTo(btn, 'x', { duration: 0.5, ease: 'power3.out' });
      const y = gsap.quickTo(btn, 'y', { duration: 0.5, ease: 'power3.out' });
      btn.addEventListener('pointermove', (e) => { const r = btn.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.3); });
      btn.addEventListener('pointerleave', () => { x(0); y(0); });
    }
  }
  // Fonts change line breaks; recompute trigger positions once they are ready.
  document.fonts?.ready.then(() => ST.refresh());
}

/* ---------- boot ---------- */
function boot() {
  initNav();
  initTabs();
  initFaq();
  document.fonts?.ready.then(() => $$('[data-reel]').forEach((fig) => {
    if (fig.closest('[data-hooklab]') || fig.closest('[data-formation]')) return;
    const ghost = fig.classList.contains('reel--ghost');
    const player = mountReel(fig, { controls: !ghost });
    if (ghost) player.draw();
  }));
  initStudio();
  initCompare();
  initHookLab();
  initFormation();
  initAI();
  initTools();
  initAnalytics();
  initPeople();
  initRegister();
  initFacts();
  initMotion();
  fillYear();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

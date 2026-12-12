// Entry point. Every section works without JavaScript (content is in the HTML); this adds behaviour.
import { initDays } from './days.js';
import { initHero } from './hero.js';
import { mountReel } from './reels.js';
import { $, $$, MOTION, finePointer, formatDate, formatINR, reduced, roving, splitWords } from './ui.js';
import { initPeople } from './interactive.js';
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
  // Register buttons jump straight to the form instead of smooth-scrolling through the page.
  // Bubbles after the menu's handler above, so the menu is closed (and the page unlocked) first.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="#register"], a[href="/#register"]');
    const form = $('#register-form');
    if (!link || !form || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    form.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (location.hash !== '#register') history.pushState(null, '', '#register');
  });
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

  const sticky = $('[data-sticky-cta]');
  let registrationOpen = false;
  let atRegister = false;
  let pastHero = false; // hidden at the very top; appears as soon as the visitor starts scrolling the hero
  const updateBar = () => { sticky.hidden = !registrationOpen || !pastHero || atRegister || !menu.hidden; };
  const trackHeroScroll = () => {
    const scrolled = window.scrollY > 40;
    if (scrolled !== pastHero) { pastHero = scrolled; updateBar(); }
  };
  addEventListener('scroll', trackHeroScroll, { passive: true });
  trackHeroScroll();
  document.addEventListener('bootcamp:loaded', ({ detail }) => {
    registrationOpen = detail?.registration?.status === 'open';
    // Only state what the API confirms: the closing date when one is set, otherwise just "open".
    const closes = detail?.registration?.closesAt && new Date(detail.registration.closesAt);
    $('[data-sticky-note]', sticky).textContent = closes && !Number.isNaN(+closes)
      ? `Registration closes ${closes.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}`
      : 'Registration open';
    updateBar();
  });
  new IntersectionObserver(([entry]) => {
    atRegister = entry.isIntersecting;
    updateBar();
  }).observe($('#register'));
  new MutationObserver(updateBar).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
}

/* ---------- process + roadmap tabs ---------- */
function initTabs() {
  const bar = $('[data-tabs="process"]');
  const ptabs = $$('[role="tab"]', bar);
  const fills = ptabs.map((tab) => {
    const track = document.createElement('span');
    track.className = 'process__connector';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    track.append(fill);
    tab.append(track);
    return fill;
  });
  const toggle = $('[data-process-toggle]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let visible = false;
  let active = 0;
  let animation;

  function schedule() {
    if (!animation) return;
    if (visible && !paused && !document.hidden) {
      animation.play();
    } else animation.pause();
  }

  const tabs = roving(ptabs, (btn, i) => {
    active = i;
    $$('#curriculum [role="tabpanel"]').forEach((p) => { p.hidden = p.id !== btn.getAttribute('aria-controls'); });
    ptabs.forEach((tab, index) => tab.classList.toggle('is-complete', index < i));
    const panel = $(`#${btn.getAttribute('aria-controls')}`);
    if (bar.scrollWidth > bar.clientWidth) {
      const left = btn.getBoundingClientRect().left - bar.getBoundingClientRect().left
        + bar.scrollLeft - (bar.clientWidth - btn.offsetWidth) / 2;
      bar.scrollTo({ left, behavior: reduced() ? 'instant' : 'smooth' });
    }
    if (gsap && !reduced()) gsap.fromTo(panel.querySelector('.pstage__text'), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: MOTION.base, ease: MOTION.ease });
    startConnector();
  });

  function startConnector() {
    animation?.cancel();
    animation = fills[active].animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 6000, easing: 'linear', fill: 'both' },
    );
    animation.onfinish = (event) => {
      if (event.target === animation) tabs.select((active + 1) % ptabs.length);
    };
    schedule();
  }

  function setPaused(value) {
    paused = value;
    toggle.textContent = paused ? 'Play walkthrough' : 'Pause walkthrough';
    schedule();
  }
  toggle.hidden = false;
  startConnector();
  setPaused(paused);
  toggle.addEventListener('click', () => setPaused(!paused));
  motion.addEventListener('change', () => setPaused(motion.matches));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe($('#curriculum'));
  document.addEventListener('visibilitychange', schedule);

  // The 5-day roadmap is a story-style player (js/days.js).
  initDays();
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

  renderSupport(data.support);
}

/* ---------- motion ---------- */
function initMotion() {
  // The hero has its own entrance (js/hero.js).
  if (!gsap || reduced()) return;

  // Section headings: masked word reveal
  for (const el of $$('[data-reveal-words]')) {
    const w = splitWords(el);
    gsap.from(w, { yPercent: 110, duration: MOTION.slow, ease: MOTION.ease, stagger: 0.04, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  }
  // Editorial lists and cards
  const groups = ['.pain li', '.aud li'];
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
  // Clip-path reveal for the roadmap visuals
  for (const el of $$('.day__visual')) {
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
  initHero();
  initNav();
  initTabs();
  document.fonts?.ready.then(() => $$('[data-reel]').forEach((fig) => {
    const ghost = fig.classList.contains('reel--ghost');
    const player = mountReel(fig, { controls: !ghost });
    if (ghost) player.draw();
  }));
  initPeople();
  initRegister();
  initFacts();
  initMotion();
  fillYear();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

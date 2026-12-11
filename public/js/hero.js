// Plays the floating reel cards and coordinates the hero entrance.
import { $, $$, reduced, splitWords } from './ui.js';

export const HERO_TIMING = {
  wall: { at: 0, duration: 0.5 },                         // dark background and reels appear
  label: { at: 0.35, duration: 0.7 },                     // "NF Skills presents" and the program label
  person: { at: 0.3, duration: 1.5, y: 25, scale: 0.97 }, // main person fades and rises into place
  headline: { at: 0.6, end: 1.6, word: 0.7 },             // masked word-by-word reveal
  description: { at: 1.2, duration: 0.6 },
  ctas: { at: 1.5, duration: 0.5, y: 14 },
  facts: { at: 1.7, duration: 0.5 },
  ease: 'expo.out',
  personEase: 'power3.out',
};




function initWall(hero) {
  const track = $('[data-hero-track]', hero);
  if (!track) return { reveal() {} };
  const state = { heroVisible: true, tabVisible: !document.hidden };
  const sync = () => {
    hero.classList.toggle('is-paused', reduced());
    hero.classList.toggle('is-offscreen', !state.heroVisible || !state.tabVisible);
  };

  new IntersectionObserver(([e]) => { state.heroVisible = e.isIntersecting; sync(); }, { threshold: 0.02 }).observe(hero);
  document.addEventListener('visibilitychange', () => { state.tabVisible = !document.hidden; sync(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', sync);

  hero.classList.add('is-live');
  return { reveal: sync };
}

function intro(hero, personReady) {
  const gsap = window.gsap;
  const root = document.documentElement;
  const targets = (name) => $$(`[data-intro="${name}"]`, hero);
  if (!gsap || reduced() || !root.classList.contains('hero-intro')) {
    root.classList.remove('hero-intro');
    return;
  }
  const T = HERO_TIMING;
  const title = $('#hero-title', hero);
  const words = splitWords(title);
  const all = $$('[data-intro]', hero);
  // Take over from the CSS pre-hide: GSAP now owns opacity.
  gsap.set(all, { opacity: 0 });
  root.classList.remove('hero-intro');

  const tl = gsap.timeline({ defaults: { ease: T.ease } });
  tl.to(targets('wall'), { opacity: 1, duration: T.wall.duration, ease: 'power1.out' }, T.wall.at);
  tl.fromTo(targets('label'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: T.label.duration, stagger: 0.08 }, T.label.at);
  if (words.length) {
    const stagger = Math.max(0, (T.headline.end - T.headline.at - T.headline.word) / Math.max(1, words.length - 1));
    tl.set(title, { opacity: 1 }, T.headline.at);
    tl.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: T.headline.word, stagger }, T.headline.at);
  } else {
    tl.to(title, { opacity: 1, duration: T.headline.end - T.headline.at }, T.headline.at);
  }
  tl.fromTo(targets('description'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: T.description.duration }, T.description.at);
  tl.fromTo(targets('ctas'), { opacity: 0, y: T.ctas.y }, { opacity: 1, y: 0, duration: T.ctas.duration }, T.ctas.at);
  tl.fromTo(targets('facts'), { opacity: 0 }, { opacity: 1, duration: T.facts.duration, stagger: 0.06 }, T.facts.at);

  const person = targets('person');
  if (personReady) {
    tl.pause();
    // Wait briefly for the photo so it fades in sharp, but never hold the page back for long.
    Promise.race([personReady, new Promise((r) => setTimeout(r, 700))]).then(() => {
      tl.fromTo(person, { opacity: 0, y: T.person.y, scale: T.person.scale, transformOrigin: '50% 100%' },
        { opacity: 1, y: 0, scale: 1, duration: T.person.duration, ease: T.personEase, clearProps: 'transform' }, T.person.at);
      tl.play(0);
    });
  }
}

export function initHero() {
  const hero = $('[data-hero]');
  if (!hero) return;
  const wall = initWall(hero);
  const personReady = $('.hero__person img', hero).decode().catch(() => {});
  intro(hero, personReady);
  wall.reveal();
}

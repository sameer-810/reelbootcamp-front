// Hook Lab, scroll-controlled reel formation, AI workflow, tools, analytics and data-driven people sections.
import { ReelPlayer } from './reel-engine.js';
import { FINAL_EDIT, REELS, TALK } from './reels.js';
import { $, $$, MOTION, reduced, roving, splitWords } from './ui.js';

const gsap = () => window.gsap;

/* =================== HOOK LAB =================== */
const HOOKS = {
  curiosity: {
    kind: 'Curiosity hook', text: 'Most people make this mistake when creating reels.',
    why: 'It opens a gap: the viewer learns there is a common mistake but not what it is. Wanting to close that gap can encourage people to keep watching.',
    how: 'Works best when the reel quickly delivers the answer it promised. A curiosity hook that never pays off feels like clickbait.',
  },
  question: {
    kind: 'Question hook', text: 'Why do some videos keep you watching until the end?',
    why: 'A direct question invites the viewer to think of their own answer, and to stay to hear yours.',
    how: 'Ask a question your audience genuinely has, then answer it clearly and early enough that they feel rewarded.',
  },
  story: {
    kind: 'Storytelling hook', text: "I used to spend hours editing a single reel. Here's what changed.",
    why: 'A personal before-and-after promises a transformation. People tend to stay to see how the story turns out.',
    how: 'Keep the story short and the change real and specific. Invented drama erodes trust.',
  },
  educational: {
    kind: 'Educational hook', text: 'Three simple editing techniques that can improve your videos.',
    why: 'A specific number sets expectations: viewers know what they will get and roughly how long it will take.',
    how: 'Deliver exactly what you promised, in the order you promised it. Number them on screen.',
  },
  problem: {
    kind: 'Problem-solving hook', text: 'Struggling to find content ideas? Try this approach.',
    why: 'Naming a problem the viewer already has makes the reel feel relevant to them within the first second.',
    how: "Get to the solution fast. The hook's only job is to signal who the reel is for.",
  },
};

export function initHookLab() {
  const root = $('[data-hooklab]');
  if (!root) return;
  const fig = $('[data-reel="hook"]', root);
  const def = REELS.hook;
  const player = new ReelPlayer($('canvas', fig), def.reel, def.edit);
  player.seek(0.6);
  const overlay = $('[data-hook-text]', root);
  const clock = $('[data-hook-clock]', root);
  let tl = null;

  const show = (key) => {
    const h = HOOKS[key];
    $('[data-hook-kind]', root).textContent = h.kind;
    $('[data-hook-example]', root).textContent = `"${h.text}"`;
    $('[data-hook-why]', root).textContent = h.why;
    $('[data-hook-how]', root).textContent = h.how;
    overlay.removeAttribute('data-split-done');
    overlay.textContent = h.text;
    const g = gsap();
    tl?.kill();
    if (!g || reduced()) { clock.style.transform = 'scaleX(1)'; return; }
    const words = splitWords(overlay);
    tl = g.timeline();
    tl.fromTo(words, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.55, ease: MOTION.ease, stagger: 0.07 })
      .fromTo(clock, { scaleX: 0 }, { scaleX: 1, duration: 3, ease: 'none' }, 0);
    player.seek(0);
    player.play();
    g.delayedCall(3, () => player.pause());
  };
  roving($$('[data-hook]', root), (btn) => show(btn.dataset.hook));
  // First reveal when the lab scrolls into view
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { show('curiosity'); io.disconnect(); } }, { threshold: 0.4 });
  io.observe(root);
}

/* =================== SCROLL-CONTROLLED REEL FORMATION =================== */
export function initFormation() {
  const section = $('[data-formation]');
  if (!section) return;
  const g = gsap();
  const ST = window.ScrollTrigger;
  const canvas = $('[data-formation-canvas]', section);
  const player = new ReelPlayer(canvas, TALK, { raw: true });
  player.seek(1);
  const steps = $$('[data-formation-steps] li', section);
  const edits = [{ raw: true }, { raw: true }, { raw: true }, { raw: true }, { raw: true, cuts: true }, { raw: true, cuts: true, captions: true }, FINAL_EDIT];

  if (!g || !ST) { section.classList.add('is-static'); return; }
  const mm = g.matchMedia();
  mm.add({ big: '(min-width: 1000px) and (prefers-reduced-motion: no-preference)', small: '(max-width: 999px), (prefers-reduced-motion: reduce)' }, (ctx) => {
    if (ctx.conditions.small) {
      section.classList.add('is-static');
      return () => section.classList.remove('is-static');
    }
    const q = (s) => section.querySelector(s);
    let stage = -1;
    const setStage = (i) => {
      if (i === stage) return;
      stage = i;
      steps.forEach((li, k) => { li.classList.toggle('is-active', k === i); li.classList.toggle('is-done', k < i); });
      const e = edits[i];
      if (player.edit !== e) player.setEdit(e);
    };
    const tl = g.timeline({
      defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: {
        trigger: section, start: 'top top', end: '+=360%', scrub: 0.6, pin: '.formation__pin', anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress;
          setStage(Math.min(6, Math.floor(p * 7)));
          // The recorded clip is scrubbed by scroll from "Recording" onward: a scroll-linked video sequence.
          if (p > 3 / 7) player.seek(((p - 3 / 7) / (4 / 7)) * player.duration * 0.98);
        },
      },
    });
    tl.fromTo(q('.fm-notes'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0 })
      .fromTo(q('.fm-notes').children, { scale: 0.8, rotate: -6 }, { scale: 1, rotate: 0, stagger: 0.1 }, '<')
      // notes condense into a hook
      .to(q('.fm-notes'), { autoAlpha: 0, scale: 0.6, y: 40 })
      .fromTo(q('.fm-hook'), { autoAlpha: 0, clipPath: 'inset(0 100% 0 0)' }, { autoAlpha: 1, clipPath: 'inset(0 0% 0 0)' }, '<0.3')
      // hook becomes the first line of a script
      .to(q('.fm-hook'), { autoAlpha: 0, y: -60, scale: 0.85 })
      .fromTo(q('.fm-script'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0 }, '<0.2')
      // script becomes a storyboard
      .to(q('.fm-script'), { autoAlpha: 0, scaleY: 0.4 })
      .fromTo(q('.fm-board').children, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, stagger: 0.12 }, '<0.2')
      .set(q('.fm-board'), { autoAlpha: 1 }, '<')
      // storyboard becomes recorded footage
      .to(q('.fm-board'), { autoAlpha: 0, scale: 0.5 })
      .fromTo(q('.fm-phone'), { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1 }, '<0.2')
      // footage enters the timeline
      .to(q('.fm-phone'), { scale: 0.78, y: -20, transformOrigin: '50% 0%' })
      .fromTo(q('.fm-timeline'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0 }, '<')
      .to(q('.fm-rec'), { autoAlpha: 0 }, '<')
      // captions and audio are added
      .to(q('.fm-timeline .c'), { opacity: 1 })
      .to(q('.fm-timeline .a'), { opacity: 1 }, '<0.3')
      // the final reel is revealed
      .to(q('.fm-timeline'), { autoAlpha: 0, y: 40 })
      .to(q('.fm-phone'), { scale: 1, y: 0 }, '<')
      .fromTo(q('.fm-final'), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0 }, '<0.4');
    setStage(0);
    return () => { tl.scrollTrigger?.kill(); tl.kill(); };
  });
}

/* =================== AI WORKFLOW (pre-written, no AI call) =================== */
const IDEAS = {
  bakery: {
    concepts: '1. "From my kitchen to your door": launch story\n2. 60-second cake decorating timelapse\n3. "What ₹300 gets you at a home bakery"',
    hooks: '"I turned my mum\'s recipe into a business." · "This cake took 4 hours. Watch it in 40 seconds."',
    script: 'HOOK: I turned my mum\'s recipe into a business.\nVALUE: Three things I learned in the first month.\nCTA: Follow for launch-day offers.',
    storyboard: '01 Close-up of flour hitting the bowl · 02 Hands kneading · 03 Oven light on · 04 Reveal, slow push-in',
    captions: 'Launch day. Small kitchen, big dream. Order link in bio.',
    visuals: 'Warm morning light, cream and terracotta tones, overhead shots of the counter, one hero shot per reel.',
    voiceover: '"Every recipe has a story. This one started in my mum\'s kitchen, and today, it\'s yours."',
  },
  study: {
    concepts: '1. "The 25-minute method that saved my exams"\n2. Desk setup in 30 seconds\n3. Three apps I actually use',
    hooks: '"Stop re-reading your notes." · "I studied less and scored more. Here\'s how."',
    script: 'HOOK: Stop re-reading your notes.\nVALUE: Test yourself instead: three quick ways.\nCTA: Save this for exam week.',
    storyboard: '01 Notes being pushed away · 02 Flashcards on desk · 03 Timer on phone · 04 Ticked checklist',
    captions: 'Active recall > re-reading. Save for exam week.',
    visuals: 'Top-down desk, clean white notebook, one accent colour, on-screen text for each step.',
    voiceover: '"Re-reading feels productive. Testing yourself actually is. Here are three ways to start tonight."',
  },
  travel: {
    concepts: '1. "Two days, one backpack, ₹5,000"\n2. Sunrise spot locals love\n3. What I would skip next time',
    hooks: '"You don\'t need a big budget for a great weekend." · "I spent ₹5,000 on this trip. Here\'s the breakdown."',
    script: 'HOOK: I spent ₹5,000 on this trip.\nVALUE: Travel, stay and food, in that order.\nCTA: Comment where I should go next.',
    storyboard: '01 Bus window at dawn · 02 Hostel key · 03 Street food close-up · 04 Sunset wide shot',
    captions: 'Weekend trip, ₹5,000 total. Full breakdown inside.',
    visuals: 'Golden-hour footage, handheld but steady, cost labels popping on screen per segment.',
    voiceover: '"Big trips get the views. Small trips make the memories. Here\'s how I did this one for five thousand."',
  },
};

export function initAI() {
  const root = $('[data-ai]');
  if (!root) return;
  const steps = $$('[data-ai-steps] li', root);
  const list = $('[data-ai-steps]', root);
  list.removeAttribute('aria-live');
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  root.append(status);
  let idea = 'bakery';
  let run = 0;

  roving($$('[data-idea]', root), (btn) => { idea = btn.dataset.idea; });
  const type = (el, text, id) => new Promise((resolve) => {
    if (reduced()) { el.textContent = text; resolve(); return; }
    let i = 0;
    const tick = () => {
      if (id !== run) return resolve();
      i = Math.min(text.length, i + 3);
      el.textContent = text.slice(0, i);
      if (i < text.length) setTimeout(tick, 16); else resolve();
    };
    tick();
  });
  $('[data-ai-run]', root).addEventListener('click', async () => {
    const id = ++run;
    const data = IDEAS[idea];
    list.setAttribute('aria-busy', 'true');
    status.textContent = '';
    steps.forEach((li) => { li.classList.remove('is-on'); li.querySelector('[data-out]').textContent = ''; });
    for (const li of steps) {
      if (id !== run) return;
      li.classList.add('is-on');
      await type(li.querySelector('[data-out]'), data[li.dataset.step], id);
      await new Promise((r) => setTimeout(r, reduced() ? 0 : 120));
    }
    list.setAttribute('aria-busy', 'false');
    status.textContent = 'Workflow shown: concepts, hooks, script, storyboard, captions, visual concept and voiceover.';
  });
}

/* =================== TOOLS: marquee + categories =================== */
export function initTools() {
  const marquee = $('[data-marquee]');
  if (!marquee) return;
  const track = $('[data-marquee-track]', marquee);
  const list = $('[data-tool-list]', marquee);
  const clone = list.cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  track.append(clone);
  const pauseBtn = $('[data-marquee-pause]', marquee);
  pauseBtn.addEventListener('click', () => {
    const paused = marquee.classList.toggle('is-paused');
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
    pauseBtn.querySelector('.sr-only').textContent = paused ? 'Resume scrolling tools' : 'Pause scrolling tools';
  });
  const setStatic = (on) => marquee.classList.toggle('is-static', on);
  if (reduced()) setStatic(true);
  roving($$('[data-tool-filter] [role="radio"]'), (btn) => {
    const cat = btn.dataset.cat;
    setStatic(cat !== 'all' || reduced());
    for (const tool of $$('.tool', list)) tool.hidden = cat !== 'all' && !tool.dataset.cat.split(' ').includes(cat);
  });
}

/* =================== ANALYTICS (sample data, single series per chart) =================== */
const METRICS = {
  retention: {
    name: 'Audience retention', title: 'Share of viewers still watching, by second', kind: 'line', unit: '%',
    data: [100, 82, 66, 58, 55, 53, 51, 50, 49, 48, 47, 46, 44, 42, 40, 38].map((v, i) => [`${i}s`, v]),
    what: 'The percentage of viewers still watching at each moment of the reel.',
    use: 'Look for the steepest drops. A sharp fall in the first seconds points to the hook; a dip mid-way often marks a slow section worth cutting.',
  },
  watch: {
    name: 'Average watch time', title: 'Average watch time per reel, in seconds', kind: 'bar', unit: 's',
    data: [['Reel A', 7.2], ['Reel B', 9.8], ['Reel C', 11.4], ['Reel D', 6.1], ['Reel E', 10.3]],
    what: 'How long, on average, each view lasted.',
    use: 'Compare it with the reel length. Short reels with high watch time are often rewatched; long reels with low watch time may need tighter edits.',
  },
  completion: {
    name: 'Completion rate', title: 'Share of views that reached the end, per reel', kind: 'bar', unit: '%',
    data: [['Reel A', 21], ['Reel B', 28], ['Reel C', 34], ['Reel D', 15], ['Reel E', 30]],
    what: 'The percentage of views that watched to the final frame.',
    use: 'A strong ending and a clear payoff raise completion. If it is low, check whether the reel delivers what the hook promised.',
  },
  shares: {
    name: 'Shares', title: 'Shares per reel', kind: 'bar', unit: '',
    data: [['Reel A', 64], ['Reel B', 141], ['Reel C', 212], ['Reel D', 38], ['Reel E', 120]],
    what: 'How many times viewers sent the reel to someone else or to their story.',
    use: 'Shares suggest the reel was useful, relatable or entertaining enough to pass on. Note which topics get shared and make more of them.',
  },
  saves: {
    name: 'Saves', title: 'Saves per reel', kind: 'bar', unit: '',
    data: [['Reel A', 102], ['Reel B', 244], ['Reel C', 389], ['Reel D', 51], ['Reel E', 205]],
    what: 'How many viewers bookmarked the reel to come back to it.',
    use: 'Saves often signal practical value: tutorials, checklists and tips. A high save count is a good sign a format is worth repeating.',
  },
  engagement: {
    name: 'Engagement', title: 'Engagement rate per reel (interactions ÷ views)', kind: 'bar', unit: '%',
    data: [['Reel A', 3.2], ['Reel B', 4.8], ['Reel C', 6.1], ['Reel D', 2.4], ['Reel E', 5.2]],
    what: 'Likes, comments, shares and saves as a share of views.',
    use: 'Use it to compare reels of different reach. Read the comments too: they tell you what to make next.',
  },
};

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.append(n);
  return n;
};

function renderChart(box, m) {
  box.replaceChildren();
  const W = 640; const Hh = 300; const pad = { l: 44, r: 16, t: 26, b: 34 };
  const svg = el('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img', 'aria-label': `${m.title}. Sample data. ${m.data.map(([k, v]) => `${k}: ${v}${m.unit}`).join(', ')}.` });
  box.append(svg);
  const defs = el('defs', {}, svg);
  const grad = el('linearGradient', { id: 'chart-fill', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#C9A45F', 'stop-opacity': 0.28 }, grad);
  el('stop', { offset: 1, 'stop-color': '#C9A45F', 'stop-opacity': 0 }, grad);
  const max = m.kind === 'line' ? 100 : Math.max(...m.data.map((d) => d[1])) * 1.15;
  const iw = W - pad.l - pad.r; const ih = Hh - pad.t - pad.b;
  const y = (v) => pad.t + ih - (v / max) * ih;
  const gridG = el('g', { class: 'grid' }, svg);
  for (let k = 0; k <= 4; k++) {
    const v = (max / 4) * k;
    el('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }, gridG);
    const t = el('text', { x: pad.l - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis-t' }, svg);
    t.textContent = `${Math.round(v * 10) / 10}${m.unit === '%' ? '%' : ''}`;
  }
  const cav = el('text', { x: W - pad.r, y: 12, 'text-anchor': 'end', class: 'caveat' }, svg);
  cav.textContent = 'Sample data · for teaching';
  const tip = document.createElement('div');
  tip.className = 'chart__tip';
  tip.hidden = true;
  box.append(tip);
  const showTip = (x, yy, text) => { tip.hidden = false; tip.textContent = text; tip.style.left = `${(x / W) * 100}%`; tip.style.top = `${(yy / Hh) * 100}%`; };

  if (m.kind === 'line') {
    const x = (i) => pad.l + (i / (m.data.length - 1)) * iw;
    const pts = m.data.map(([, v], i) => `${x(i)},${y(v)}`);
    el('path', { d: `M${pts.join(' L')} L${x(m.data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`, class: 'area' }, svg);
    const line = el('path', { d: `M${pts.join(' L')}`, class: 'series' }, svg);
    m.data.forEach(([k], i) => { if (i % 3 === 0) { const t = el('text', { x: x(i), y: Hh - 10, 'text-anchor': 'middle', class: 'axis-t' }, svg); t.textContent = k; } });
    const last = m.data[m.data.length - 1];
    const end = el('text', { x: x(m.data.length - 1), y: y(last[1]) - 10, 'text-anchor': 'end', class: 'bar-label' }, svg);
    end.textContent = `${last[1]}% at ${last[0]}`;
    const xh = el('line', { y1: pad.t, y2: pad.t + ih, class: 'xhair', visibility: 'hidden' }, svg);
    const dot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' }, svg);
    const move = (e) => {
      const r = svg.getBoundingClientRect();
      const sx = ((e.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(m.data.length - 1, Math.round(((sx - pad.l) / iw) * (m.data.length - 1))));
      const [k, v] = m.data[i];
      xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(v)); dot.setAttribute('visibility', 'visible');
      showTip(x(i), y(v), `${k}: ${v}% still watching`);
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); });
    if (window.gsap && !reduced()) {
      const len = line.getTotalLength();
      window.gsap.fromTo(line, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.out' });
    }
  } else {
    const n = m.data.length; const slot = iw / n; const bw = Math.min(56, slot * 0.56);
    const top = Math.max(...m.data.map((d) => d[1]));
    m.data.forEach(([k, v], i) => {
      const cx = pad.l + slot * i + slot / 2;
      const h = (v / max) * ih;
      const r = 4;
      const x0 = cx - bw / 2; const y0 = pad.t + ih - h;
      const bar = el('path', { d: `M${x0},${pad.t + ih} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${pad.t + ih} Z`, class: 'bar', opacity: v === top ? 1 : 0.55 }, svg);
      const hit = el('rect', { x: cx - slot / 2, y: pad.t, width: slot, height: ih, fill: 'transparent' }, svg);
      const t = el('text', { x: cx, y: Hh - 10, 'text-anchor': 'middle', class: 'axis-t' }, svg);
      t.textContent = k;
      if (v === top) { const lbl = el('text', { x: cx, y: y0 - 8, 'text-anchor': 'middle', class: 'bar-label' }, svg); lbl.textContent = `${v}${m.unit}`; }
      hit.addEventListener('pointerenter', () => showTip(cx, y0, `${k}: ${v}${m.unit}`));
      hit.addEventListener('pointerdown', () => showTip(cx, y0, `${k}: ${v}${m.unit}`));
      hit.addEventListener('pointerleave', () => { tip.hidden = true; });
      if (window.gsap && !reduced()) window.gsap.from(bar, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, delay: i * 0.06, ease: 'expo.out' });
    });
  }
}

function renderTable(box, m) {
  const head = m.kind === 'line' ? ['Second', 'Still watching'] : ['Reel', m.name];
  box.innerHTML = `<table><caption class="sr-only">${m.title} (sample data)</caption><thead><tr><th scope="col">${head[0]}</th><th scope="col">${head[1]}</th></tr></thead><tbody>${m.data.map(([k, v]) => `<tr><td>${k}</td><td>${v}${m.unit}</td></tr>`).join('')}</tbody></table>`;
}

export function initAnalytics() {
  const root = $('[data-dash]');
  if (!root) return;
  const chart = $('[data-chart]', root);
  const table = $('[data-chart-table]', root);
  const toggle = $('[data-table-toggle]', root);
  const panel = $('#dash-panel');
  let drawn = false;
  let current = METRICS.retention;
  const draw = () => { renderChart(chart, current); renderTable(table, current); };
  roving($$('[data-metric]', root), (btn) => {
    current = METRICS[btn.dataset.metric];
    panel.setAttribute('aria-labelledby', btn.id);
    $('[data-chart-title]', root).textContent = current.title;
    $('[data-metric-name]', root).textContent = current.name;
    $('[data-metric-what]', root).textContent = current.what;
    $('[data-metric-use]', root).textContent = current.use;
    if (drawn) draw();
  });
  toggle.addEventListener('click', () => {
    const open = table.hidden;
    table.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Hide table' : 'View as table';
  });
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !drawn) { drawn = true; draw(); io.disconnect(); } }, { threshold: 0.3 });
  io.observe(chart);
}

/* =================== INSTRUCTORS + STUDENT WORK (hidden until genuine data exists) =================== */
const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);
const text = (tag, value, cls) => Object.assign(document.createElement(tag), { textContent: value, className: cls || '' });

export async function initPeople() {
  const load = (p) => fetch(p).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const [instructors, work] = await Promise.all([load('/data/instructors.json'), load('/data/student-work.json')]);
  const active = (list) => (Array.isArray(list) ? list.filter((x) => x && x.active !== false && x.name) : []);
  const ins = active(instructors);
  if (ins.length) {
    const box = $('[data-instructor-list]');
    for (const p of ins) {
      const card = document.createElement('article');
      card.className = 'person';
      if (p.photo) card.append(Object.assign(document.createElement('img'), { src: `/assets/instructors/${p.photo}`, alt: `Portrait of ${p.name}`, loading: 'lazy', width: 400, height: 500 }));
      card.append(text('h3', p.name));
      if (p.designation) card.append(text('p', p.designation, 'kicker'));
      if (p.experience) card.append(text('p', p.experience));
      if (p.expertise?.length) { const ul = document.createElement('ul'); ul.className = 'chips'; p.expertise.forEach((x) => ul.append(text('li', x))); card.append(ul); }
      for (const l of p.links || []) { const href = safeUrl(l.href); if (href) { const a = text('a', l.label); a.href = href; a.rel = 'noopener'; card.append(a, document.createTextNode(' ')); } }
      box.append(card);
    }
    $('[data-instructors]').hidden = false;
  }
  const wk = active(work);
  if (wk.length) {
    const box = $('[data-work-list]');
    for (const w of wk) {
      const card = document.createElement('article');
      card.className = 'person';
      if (w.video && /^\/media\//.test(w.video)) {
        const v = Object.assign(document.createElement('video'), { src: w.video, controls: true, preload: 'none', playsInline: true });
        if (w.poster) v.poster = w.poster;
        v.style.aspectRatio = '9/16'; v.style.borderRadius = '14px'; v.style.width = '100%';
        card.append(v);
      }
      card.append(text('h3', w.name));
      if (w.testimonial) card.append(text('p', `"${w.testimonial}"`));
      if (w.verifiedResult) card.append(text('p', w.verifiedResult, 'muted small'));
      box.append(card);
    }
    $('[data-student-work]').hidden = false;
  }
}

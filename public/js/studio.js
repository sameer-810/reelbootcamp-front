// Reel Editing Studio: one take, six techniques. Every control is functional (play, pause, mute, seek,
// technique selection) and the timeline is generated from the same edit decision list the engine plays.
import { ReelPlayer } from './reel-engine.js';
import { FINAL_EDIT, TALK } from './reels.js';
import { $, $$, roving } from './ui.js';

const TECH = {
  raw: { edit: { raw: true }, focus: 'video', name: 'Raw footage', desc: 'The take straight from the phone: flat colour, a slightly tilted frame, pauses between sentences and room noise. Everything else is built from this.' },
  cuts: { edit: { raw: true, cuts: true }, focus: 'video', name: 'Jump cuts', desc: 'The pauses are cut out and alternate clips punch in slightly, so the cuts feel intentional. Same words, a third shorter, no dead air.' },
  captions: { edit: { raw: true, captions: true }, focus: 'captions', name: 'Animated captions', desc: 'Word-by-word captions with the current word highlighted. Many people watch with the sound off, and captions keep them following along.' },
  sfx: { edit: { raw: true, sfx: true }, focus: 'sfx', name: 'Sound effects', desc: 'A short whoosh marks each new point. Unmute to hear it: sound effects add rhythm and act as pattern interrupts that re-catch attention.' },
  grade: { edit: { raw: true, grade: true }, focus: 'video', name: 'Colour grading', desc: 'Contrast, warm skin tones, cooler shadows, a vignette and fine grain. The same pixels, now with a consistent, cinematic mood.' },
  final: { edit: FINAL_EDIT, focus: 'all', name: 'Final edited reel', desc: 'All of it together: straightened framing, jump cuts, captions, sound effects, music and a colour grade. Compare its length and feel with the raw take.' },
};

const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export function initStudio() {
  const root = $('[data-studio]');
  if (!root) return;
  const canvas = $('[data-studio-canvas]', root);
  const player = new ReelPlayer(canvas, TALK, TECH.raw.edit);
  const playBtn = $('[data-studio-play]', root);
  const muteBtn = $('[data-studio-mute]', root);
  const seek = $('[data-studio-seek]', root);
  const tc = $('[data-studio-tc]', root);
  const head = $('[data-playhead]', root);
  const timeline = $('[data-timeline]', root);
  const lanes = { video: $('[data-lane-video]', root), captions: $('[data-lane-captions]', root), music: $('[data-lane-music]', root), sfx: $('[data-lane-sfx]', root) };
  const ruler = $('[data-ruler]', root);
  let current = 'raw';

  const pct = (t) => `${(t / player.duration) * 100}%`;
  const block = (lane, start, end, cls = '') => {
    const i = document.createElement('i');
    i.className = cls;
    i.style.left = pct(start);
    i.style.width = `calc(${pct(end - start)} - 2px)`;
    lane.append(i);
  };

  function drawTimeline() {
    const e = player.edit;
    const take = TALK.take;
    Object.values(lanes).forEach((l) => l.replaceChildren());
    // V1: either the full take with its pauses hatched, or the cut segments back to back.
    if (e.cuts) {
      let acc = 0;
      take.speech.forEach(([a, b]) => { block(lanes.video, acc, acc + (b - a)); acc += b - a; });
    } else {
      let last = 0;
      take.speech.forEach(([a, b]) => { if (a > last) block(lanes.video, last, a, 'gap'); block(lanes.video, a, b); last = b; });
      if (last < take.duration) block(lanes.video, last, take.duration, 'gap');
    }
    if (e.captions) (e.cuts ? TALK.captions : TALK.srcCaptions).forEach((c) => block(lanes.captions, c.start, c.end));
    const sound = document.createElement('span');
    sound.className = e.music ? 'wave' : 'room';
    lanes.music.append(sound);
    if (e.sfx) {
      for (const t of e.cuts ? player.cutTimes() : TALK.sfxCues) {
        const m = document.createElement('span');
        m.className = 'sfx';
        m.style.left = pct(t);
        lanes.sfx.append(m);
      }
    }
    const focus = TECH[current].focus;
    $$('.track', root).forEach((tr) => {
      const k = tr.dataset.track;
      const on = k === 'video' || k === 'music' || (k === 'captions' && e.captions) || (k === 'sfx' && e.sfx);
      tr.classList.toggle('is-on', on);
      tr.classList.toggle('is-focus', focus === k || (focus === 'all' && on));
    });
    ruler.replaceChildren();
    for (let s = 0; s <= Math.floor(player.duration); s += 2) {
      const tick = document.createElement('span');
      tick.textContent = `${s}s`;
      tick.style.left = pct(s);
      ruler.append(tick);
    }
    $('[data-dur]', root).textContent = `0:${String(Math.round(player.duration)).padStart(2, '0')}`;
    $('[data-cuts]', root).textContent = String(player.cutTimes().length);
  }

  function update() {
    tc.textContent = `${fmt(player.time)} / ${fmt(player.duration)}`;
    seek.value = String(Math.round((player.time / player.duration) * 1000));
    seek.setAttribute('aria-valuetext', `${player.time.toFixed(1)} of ${player.duration.toFixed(1)} seconds`);
    const lane = lanes.video.getBoundingClientRect();
    const box = timeline.getBoundingClientRect();
    head.style.left = `${lane.left - box.left + (player.time / player.duration) * lane.width}px`;
    playBtn.setAttribute('aria-label', player.playing ? 'Pause' : 'Play');
    playBtn.querySelector('use').setAttribute('href', player.playing ? '#i-pause' : '#i-play');
    muteBtn.setAttribute('aria-label', player.muted ? 'Unmute' : 'Mute');
    muteBtn.setAttribute('aria-pressed', String(!player.muted));
    muteBtn.querySelector('use').setAttribute('href', player.muted ? '#i-muted' : '#i-sound');
  }

  roving($$('[data-tech]', root), (btn) => {
    current = btn.dataset.tech;
    const t = TECH[current];
    player.setEdit(t.edit);
    $('[data-tech-name]', root).textContent = t.name;
    $('[data-tech-desc]', root).textContent = t.desc;
    drawTimeline();
    update();
  });
  playBtn.addEventListener('click', () => player.toggle());
  muteBtn.addEventListener('click', () => { player.setMuted(!player.muted); if (!player.muted && !player.playing) player.play(); });
  seek.addEventListener('input', () => player.seek((Number(seek.value) / 1000) * player.duration));
  timeline.addEventListener('pointerdown', (e) => {
    const lane = lanes.video.getBoundingClientRect();
    const k = (e.clientX - lane.left) / lane.width;
    if (k >= 0 && k <= 1) player.seek(k * player.duration);
  });
  player.on(update);
  addEventListener('resize', update);
  drawTimeline();
  player.draw();
  update();
}

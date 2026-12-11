// Reel definitions and the shared on-screen player controls.
import { ReelPlayer, TALK_TAKE, VideoPlayer, prefersReducedMotion } from './reel-engine.js';

/** Converts captions timed to the source take into captions timed to the jump-cut edit. */
function toEditTime(srcCaptions, take) {
  let offset = 0;
  return take.speech.map(([a, b], i) => {
    const cue = srcCaptions[i];
    const out = { ...cue, start: offset + (cue.start - a), end: offset + (cue.end - a) };
    offset += b - a;
    return out;
  });
}

const talkSrcCaptions = [
  { start: 0.05, end: 1.5, text: 'Three editing tricks' },
  { start: 2.6, end: 4.4, text: 'that keep people watching' },
  { start: 5.4, end: 7.6, text: 'One: cut every pause' },
  { start: 8.9, end: 11.4, text: 'Two: caption everything' },
];

export const TALK = {
  scene: 'talk', duration: TALK_TAKE.duration, take: TALK_TAKE,
  srcCaptions: talkSrcCaptions, captions: toEditTime(talkSrcCaptions, TALK_TAKE),
  sfxCues: TALK_TAKE.speech.slice(1).map(([a]) => a),
};

export const FINAL_EDIT = { cuts: true, captions: true, grade: true, sfx: true, music: true, framing: true };
export const RAW_EDIT = { raw: true };

export const REELS = {
  cinematic: { reel: { scene: 'city', duration: 10, grain: true, captionStyle: 'pop', captions: [{ start: 0.3, end: 4.5, text: 'Some cities never sleep.' }, { start: 5, end: 9.6, text: 'Neither do their stories.' }] }, edit: { grade: true, captions: true, music: true } },
  educational: { reel: TALK, edit: FINAL_EDIT },
  promo: { reel: { scene: 'product', duration: 9, start: 1, captions: [{ start: 0.4, end: 3.6, text: 'New drop.' }, { start: 4, end: 8.6, text: 'Made to move with you.' }] }, edit: { grade: true, captions: true, music: true } },
  hook: { reel: { scene: 'talk', duration: 3, take: { duration: 3, speech: [[0, 3]] } }, edit: { grade: true, framing: true } },
  'f-educational': { reel: TALK, edit: FINAL_EDIT },
  'f-cinematic': { reel: { scene: 'city', duration: 10, grain: true, start: 3 }, edit: { grade: true, music: true } },
  'f-talking': { reel: TALK, edit: { cuts: true, grade: true, framing: true, captions: true } },
  'f-product': { reel: { scene: 'product', duration: 9, start: 2.5, captions: [{ start: 0, end: 9, text: 'Built for creators' }] }, edit: { grade: true, captions: true, music: true } },
  'f-story': { reel: { scene: 'nature', duration: 14, start: 5, captions: [{ start: 0, end: 7, text: 'Day 1. Sunrise at the coast.' }, { start: 7, end: 14, text: 'I almost stayed in bed.' }] }, edit: { grade: true, captions: true, music: true } },
  'f-promo': { reel: { scene: 'kinetic', duration: 5.5 }, edit: { music: true } },
  'f-ai': { reel: { scene: 'ai', duration: 12, start: 2 }, edit: { music: true } },
  'f-faceless': { reel: { scene: 'desk', duration: 10, start: 4, captions: [{ start: 0, end: 10, text: 'How I plan a week of content' }] }, edit: { grade: true, captions: true, music: true } },
  'ghost-1': { reel: { scene: 'city', duration: 10, start: 6 }, edit: { grade: true } },
  'ghost-2': { reel: { scene: 'product', duration: 9, start: 4 }, edit: { grade: true } },
  'ghost-3': { reel: { scene: 'nature', duration: 14, start: 9 }, edit: { grade: true } },
  'ghost-4': { reel: { scene: 'talk', duration: 12, start: 3, take: TALK_TAKE }, edit: { grade: true, framing: true } },
};

const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const icon = (id) => `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/**
 * Mounts a reel inside a <figure data-reel>. Adds REC indicator, timecode, progress and functional
 * play/pause + mute buttons. A data-src attribute (real .mp4/.webm) swaps in a native <video>.
 */
export function mountReel(figure, { controls = true, label } = {}) {
  const def = REELS[figure.dataset.reel];
  const screen = figure.querySelector('.reel__screen');
  let player;
  if (figure.dataset.src) {
    const video = document.createElement('video');
    video.src = figure.dataset.src;
    if (figure.dataset.poster) video.poster = figure.dataset.poster;
    video.loop = true; video.preload = 'none'; video.muted = true; video.playsInline = true;
    screen.querySelector('canvas').replaceWith(video);
    player = new VideoPlayer(video);
  } else {
    player = new ReelPlayer(screen.querySelector('canvas'), def.reel, def.edit);
  }
  if (controls) {
    const name = label || figure.querySelector('.reel__label, h3')?.textContent || figure.closest('[data-format]')?.querySelector('h3')?.textContent || 'reel';
    const ui = document.createElement('div');
    ui.className = 'reel-ui is-paused';
    ui.innerHTML = `
      <div class="reel-ui__top"><span class="reel-ui__rec">REC</span><span class="reel-ui__tc">00:00</span></div>
      <div class="reel-ui__bottom">
        <div class="reel-ui__ctrls">
          <button type="button" data-act="play" aria-label="Play ${name}">${icon('play')}</button>
          <button type="button" data-act="mute" aria-label="Unmute ${name}" aria-pressed="false">${icon('muted')}</button>
        </div>
        <div class="reel-ui__bar"><i></i></div>
      </div>`;
    screen.append(ui);
    const tc = ui.querySelector('.reel-ui__tc');
    const bar = ui.querySelector('.reel-ui__bar i');
    const playBtn = ui.querySelector('[data-act="play"]');
    const muteBtn = ui.querySelector('[data-act="mute"]');
    playBtn.addEventListener('click', () => player.toggle());
    muteBtn.addEventListener('click', () => { player.setMuted(!player.muted); if (!player.muted && !player.playing) player.play(); });
    let lastPlaying = null; let lastMuted = null;
    player.on((p) => {
      tc.textContent = fmt(p.time);
      bar.style.transform = `scaleX(${p.time / p.duration})`;
      if (p.playing !== lastPlaying) {
        lastPlaying = p.playing;
        ui.classList.toggle('is-paused', !p.playing);
        playBtn.innerHTML = icon(p.playing ? 'pause' : 'play');
        playBtn.setAttribute('aria-label', `${p.playing ? 'Pause' : 'Play'} ${name}`);
      }
      if (p.muted !== lastMuted) {
        lastMuted = p.muted;
        muteBtn.innerHTML = icon(p.muted ? 'muted' : 'sound');
        muteBtn.setAttribute('aria-label', `${p.muted ? 'Unmute' : 'Mute'} ${name}`);
        muteBtn.setAttribute('aria-pressed', String(!p.muted));
      }
    });
  }
  player.draw();
  player.emit?.();
  if (figure.hasAttribute('data-autoplay') && !prefersReducedMotion()) player.play();
  return player;
}

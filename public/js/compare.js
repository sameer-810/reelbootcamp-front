// Raw versus edited: one canvas, the same source take drawn twice per frame (edited on the left of the
// handle, raw on the right), so both sides are always the same moment. Pointer, touch and keyboard.
import { H, ReelPlayer, W, renderFrame } from './reel-engine.js';
import { TALK } from './reels.js';
import { $, $$, roving } from './ui.js';

const RAW = { raw: true };
// Edited side keeps source timing (so the two stay in sync) and covers pauses with B-roll instead of cutting.
const EDITED = { grade: true, captions: true, framing: true, broll: true, sfx: true, music: true };

export function initCompare() {
  const frame = $('[data-compare]');
  if (!frame) return;
  const canvas = $('[data-compare-canvas]', frame);
  const handle = $('[data-compare-handle]', frame);
  let pos = 0.5;

  // The player owns time and audio; drawing is overridden to render both versions.
  const player = new ReelPlayer(canvas, TALK, RAW);
  player.draw = function draw() {
    const s = canvas.width / W;
    const ctx = this.ctx;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    renderFrame(ctx, canvas, TALK, this.time, RAW);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W * pos, H);
    ctx.clip();
    renderFrame(ctx, canvas, TALK, this.time, EDITED);
    ctx.restore();
  };

  const setPos = (k) => {
    pos = Math.max(0, Math.min(1, k));
    frame.style.setProperty('--pos', `${pos * 100}%`);
    const v = Math.round(pos * 100);
    handle.setAttribute('aria-valuenow', String(v));
    handle.setAttribute('aria-valuetext', `${v}% edited`);
    player.draw();
  };

  let dragging = false;
  const fromEvent = (e) => { const r = frame.getBoundingClientRect(); setPos((e.clientX - r.left) / r.width); };
  frame.addEventListener('pointerdown', (e) => { dragging = true; frame.setPointerCapture(e.pointerId); fromEvent(e); });
  frame.addEventListener('pointermove', (e) => { if (dragging) fromEvent(e); });
  frame.addEventListener('pointerup', () => { dragging = false; });
  frame.addEventListener('pointercancel', () => { dragging = false; });
  handle.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const map = { ArrowLeft: pos - step, ArrowDown: pos - step, ArrowRight: pos + step, ArrowUp: pos + step, Home: 0, End: 1, PageDown: pos - 0.1, PageUp: pos + 0.1 };
    if (e.key in map) { e.preventDefault(); setPos(map[e.key]); }
  });

  const playBtn = $('[data-compare-play]');
  playBtn.addEventListener('click', () => player.toggle());
  player.on((p) => {
    playBtn.setAttribute('aria-label', p.playing ? 'Pause comparison' : 'Play comparison');
    playBtn.querySelector('use').setAttribute('href', p.playing ? '#i-pause' : '#i-play');
  });

  // Audio choice: raw room tone, or the edited mix. Uses the engine's audio by swapping the edit's sound flags.
  roving($$('[data-compare-audio]'), (btn) => {
    const which = btn.dataset.compareAudio;
    if (which === 'off') { player.setMuted(true); return; }
    player.edit = which === 'raw' ? RAW : { ...EDITED, raw: false };
    player.sound.stop();
    player.setMuted(false);
    if (!player.playing) player.play();
  });
  setPos(0.5);
}

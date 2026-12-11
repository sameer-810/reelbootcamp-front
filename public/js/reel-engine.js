/*
 * NF Skills reel engine
 * ---------------------
 * Original, procedurally drawn "footage" for the illustrative demos on this page. Nothing here is stock
 * media: every frame is drawn on a canvas from code, so it is fully licensed and weighs a few KB.
 *
 * A ReelPlayer has a real clock (play, pause, seek, loop), real sound through Web Audio (mute/unmute
 * changes what you hear), and an edit pipeline (jump cuts, animated captions, sound effects, colour
 * grade, framing) so the Editing Studio and the raw-versus-edited comparison demonstrate actual effects
 * on the same source footage. Any reel can be swapped for a real video file with data-src (see
 * createReel), which uses a native <video> element instead.
 */

export const W = 360;
export const H = 640;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = () => (navigator.connection && navigator.connection.saveData) || (navigator.hardwareConcurrency || 8) <= 4;

/* ---------- helpers ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - Math.pow(1 - clamp01(k), 3);

function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Film grain tile, generated once.
let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  grainTile = document.createElement('canvas');
  grainTile.width = grainTile.height = 128;
  const g = grainTile.getContext('2d');
  const img = g.createImageData(128, 128);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 22;
  }
  g.putImageData(img, 0, 0);
  return grainTile;
}

/* ---------- scenes: (ctx, t, state) in a 360x640 space ---------- */
const skylines = (() => {
  const r = rng(42);
  return [0, 1, 2].map((layer) => {
    const buildings = [];
    let x = 0;
    while (x < 900) {
      const w = 26 + r() * (layer === 2 ? 60 : 44);
      const h = (layer === 0 ? 90 : layer === 1 ? 140 : 190) * (0.45 + r() * 0.75);
      buildings.push({ x, w, h, seed: r() * 1000, spire: r() > 0.85 });
      x += w + r() * 6;
    }
    return { buildings, span: x };
  });
})();

const SCENES = {
  city(ctx, t) {
    ctx.fillStyle = lin(ctx, 0, 0, 0, H, [[0, '#141832'], [0.42, '#4b3150'], [0.64, '#c4643f'], [0.74, '#f0a35f'], [1, '#2a1a1a']]);
    ctx.fillRect(0, 0, W, H);
    const sunY = 430 - Math.sin(t * 0.2) * 6;
    ctx.fillStyle = rad(ctx, 230, sunY, 0, 210, [[0, 'rgba(255,196,128,.75)'], [0.35, 'rgba(255,150,90,.25)'], [1, 'rgba(255,120,80,0)']]);
    ctx.fillRect(0, 200, W, 440);
    disc(ctx, 230, sunY, 30, '#ffe0b0');
    // haze
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(255,190,150,${0.05 + i * 0.02})`;
      ctx.fillRect(0, 380 + i * 26 + Math.sin(t * 0.5 + i) * 3, W, 10);
    }
    const colors = ['#45304a', '#2b1f33', '#120f16'];
    const bases = [470, 505, 560];
    const speeds = [3, 7, 13];
    skylines.forEach((layer, li) => {
      const off = (t * speeds[li]) % layer.span;
      ctx.fillStyle = colors[li];
      for (const b of layer.buildings) {
        for (const shift of [0, layer.span]) {
          const x = b.x - off + shift - 60;
          if (x > W || x + b.w < 0) continue;
          ctx.fillRect(x, bases[li] - b.h, b.w, b.h + 140);
          if (b.spire) ctx.fillRect(x + b.w / 2 - 1.5, bases[li] - b.h - 26, 3, 26);
          if (li > 0) {
            const r = rng(b.seed | 0);
            for (let wy = bases[li] - b.h + 10; wy < bases[li] - 6; wy += 12) {
              for (let wx = x + 5; wx < x + b.w - 6; wx += 9) {
                if (r() > 0.68) {
                  const flicker = 0.55 + 0.45 * Math.sin(t * (0.6 + r()) + b.seed);
                  ctx.fillStyle = `rgba(255,${190 + li * 10},120,${0.35 * flicker + 0.2})`;
                  ctx.fillRect(wx, wy, 3, 5);
                }
              }
            }
            ctx.fillStyle = colors[li];
          }
        }
      }
    });
    // bridge rail + walker
    ctx.fillStyle = '#08070a';
    ctx.fillRect(0, 568, W, 72);
    ctx.fillRect(0, 548, W, 4);
    for (let x = -((t * 13) % 40); x < W; x += 40) ctx.fillRect(x, 548, 3, 22);
    const wx = 120 + Math.sin(t * 0.25) * 10;
    const step = Math.sin(t * 5.2);
    ctx.save();
    ctx.translate(wx, 568);
    ctx.fillStyle = '#060507';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#060507';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(step * 9, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(-step * 9, 0); ctx.stroke();
    rrect(ctx, -10, -86, 20, 48, 9); ctx.fill();
    disc(ctx, 0, -98, 10, '#060507');
    ctx.restore();
    // birds
    ctx.strokeStyle = 'rgba(20,14,24,.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const bx = ((t * 18 + i * 70) % 460) - 50;
      const by = 220 + i * 18 + Math.sin(t * 2 + i) * 6;
      const f = Math.sin(t * 9 + i) * 4;
      ctx.beginPath(); ctx.moveTo(bx - 7, by - f); ctx.lineTo(bx, by); ctx.lineTo(bx + 7, by - f); ctx.stroke();
    }
  },

  talk(ctx, t, s) {
    const talking = s.talking ? s.talking(t) : 1;
    ctx.fillStyle = lin(ctx, 0, 0, W, H, [[0, '#3a2f29'], [1, '#17120f']]);
    ctx.fillRect(0, 0, W, H);
    // bokeh lamp + bokeh dots
    ctx.fillStyle = rad(ctx, 300, 150, 0, 170, [[0, 'rgba(255,190,120,.55)'], [1, 'rgba(255,170,100,0)']]);
    ctx.fillRect(0, 0, W, H);
    const r = rng(3);
    for (let i = 0; i < 9; i++) {
      const x = r() * W; const y = r() * 300 + 40; const rr = 10 + r() * 22;
      disc(ctx, x + Math.sin(t * 0.3 + i) * 3, y, rr, `rgba(255,${170 + (i % 3) * 25},${110 + i * 6},${0.07 + r() * 0.1})`);
    }
    ctx.fillStyle = '#231c18';
    ctx.fillRect(0, 250, 110, 6);
    ctx.fillStyle = '#1f3a2c';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(40 + i * 7, 230 - (i % 3) * 14, 7, 20, -0.5 + i * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    const bob = Math.sin(t * 2.1) * 2 * (0.4 + talking);
    const turn = talking ? 0 : Math.sin(t * 1.3) * 6 + 4;
    // torso
    ctx.fillStyle = '#2d5257';
    ctx.beginPath();
    ctx.moveTo(40, H);
    ctx.bezierCurveTo(46, 520, 90, 488, 180, 484 + bob);
    ctx.bezierCurveTo(270, 488, 314, 520, 320, H);
    ctx.fill();
    ctx.fillStyle = '#264649';
    ctx.beginPath(); ctx.moveTo(150, 486 + bob); ctx.lineTo(180, 540 + bob); ctx.lineTo(210, 486 + bob); ctx.fill();
    disc(ctx, 204, 540 + bob, 4, '#0d0d0d');
    // neck + head
    ctx.fillStyle = '#b57a54';
    ctx.fillRect(160, 420 + bob, 40, 72);
    const hx = 180 + turn * 0.4; const hy = 360 + bob;
    ctx.fillStyle = '#c98a60';
    ctx.beginPath(); ctx.ellipse(hx, hy, 60, 74, 0, 0, Math.PI * 2); ctx.fill();
    disc(ctx, hx - 60, hy + 6, 11, '#bb7d55');
    disc(ctx, hx + 60, hy + 6, 11, '#bb7d55');
    ctx.fillStyle = '#1c1411';
    ctx.beginPath();
    ctx.ellipse(hx, hy - 46, 64, 40, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx - 30, hy - 50, 40, 26, -0.4, 0, Math.PI * 2); ctx.fill();
    // eyes (blink every ~3.4s)
    const blink = (t % 3.4) < 0.12 ? 0.15 : 1;
    const gaze = turn * 0.6;
    ctx.fillStyle = '#1a1210';
    for (const ex of [-21, 21]) {
      ctx.beginPath(); ctx.ellipse(hx + ex + gaze, hy - 2, 5.5, 6.5 * blink, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const lift = talking ? Math.max(0, Math.sin(t * 3.1)) * 3 : 0;
    for (const ex of [-21, 21]) { ctx.beginPath(); ctx.moveTo(hx + ex - 9, hy - 18 - lift); ctx.lineTo(hx + ex + 9, hy - 19 - lift); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(80,40,25,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx + 2, hy + 4); ctx.lineTo(hx + 5, hy + 22); ctx.lineTo(hx - 2, hy + 24); ctx.stroke();
    const open = talking ? 2 + Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3)) * 10 : 1.5;
    ctx.fillStyle = '#5a1f1a';
    ctx.beginPath(); ctx.ellipse(hx + gaze * 0.3, hy + 42, 14, open, 0, 0, Math.PI * 2); ctx.fill();
    // gesture hand
    if (talking) {
      const g = Math.max(0, Math.sin(t * 1.7));
      if (g > 0.2) {
        ctx.fillStyle = '#c98a60';
        ctx.beginPath(); ctx.ellipse(278, 640 - g * 120, 24, 30, -0.3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (let i = 0; i < 3; i++) disc(ctx, 262 + i * 14, 268 - i * 8, 3 + i, `rgba(255,255,255,${0.35 + 0.3 * Math.sin(t * 4 + i)})`);
    }
  },

  product(ctx, t) {
    const push = 1 + (t % 12) * 0.006;
    ctx.fillStyle = lin(ctx, 0, 0, 0, H, [[0, '#1c120f'], [0.6, '#3a2117'], [1, '#110b09']]);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rad(ctx, 180, 170, 0, 330, [[0, 'rgba(214,170,96,.5)'], [0.5, 'rgba(226,205,164,.16)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(180, 420); ctx.scale(push, push); ctx.translate(-180, -420);
    // pedestal
    ctx.fillStyle = '#2b1c16';
    ctx.fillRect(70, 520, 220, 140);
    ctx.fillStyle = '#3d2a21';
    ctx.beginPath(); ctx.ellipse(180, 520, 110, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(180, 518, 56, 10, 0, 0, Math.PI * 2); ctx.fill();
    // bottle
    const bx = 132; const by = 266; const bw = 96; const bh = 252;
    ctx.save();
    rrect(ctx, bx, by, bw, bh, 26);
    ctx.fillStyle = lin(ctx, bx, 0, bx + bw, 0, [[0, '#6e2412'], [0.35, '#c4552c'], [0.6, '#e07446'], [1, '#5a1d0f']]);
    ctx.fill();
    ctx.clip();
    const sweep = ((t * 0.45) % 1.6) - 0.3;
    ctx.fillStyle = lin(ctx, bx + sweep * 200 - 40, by, bx + sweep * 200 + 20, by + bh, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,240,220,.55)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#f4f0e8';
    ctx.fillRect(bx, by + 110, bw, 74);
    ctx.fillStyle = '#141414';
    ctx.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NF', 180, by + 148);
    ctx.font = '600 8px Manrope, system-ui, sans-serif';
    ctx.fillText('C R E A T O R   O I L', 180, by + 166);
    ctx.restore();
    ctx.fillStyle = '#101010';
    rrect(ctx, 156, 222, 48, 48, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(162, 228, 6, 36);
    ctx.restore();
    // particles
    const r = rng(11);
    for (let i = 0; i < 26; i++) {
      const x = r() * W; const sp = 8 + r() * 16;
      const y = H - ((t * sp + r() * H) % H);
      disc(ctx, x, y, 1 + r() * 1.6, `rgba(255,200,150,${0.15 + r() * 0.35})`);
    }
  },

  nature(ctx, t) {
    const rise = Math.min(1, (t % 14) / 14);
    ctx.fillStyle = lin(ctx, 0, 0, 0, 420, [[0, '#24365a'], [0.55, lerpColor('#8f5d7a', '#e59a6b', rise)], [1, '#ffd29a']]);
    ctx.fillRect(0, 0, W, 420);
    const sy = 400 - rise * 90;
    ctx.fillStyle = rad(ctx, 180, sy, 0, 200, [[0, 'rgba(255,220,160,.8)'], [1, 'rgba(255,200,150,0)']]);
    ctx.fillRect(0, 0, W, 420);
    disc(ctx, 180, sy, 34, '#fff1d0');
    ctx.fillStyle = '#3c3350';
    ctx.beginPath(); ctx.moveTo(0, 420); ctx.lineTo(0, 330); ctx.lineTo(80, 290); ctx.lineTo(150, 360); ctx.lineTo(150, 420); ctx.fill();
    ctx.fillStyle = '#2c2540';
    ctx.beginPath(); ctx.moveTo(360, 420); ctx.lineTo(360, 300); ctx.lineTo(280, 270); ctx.lineTo(220, 340); ctx.lineTo(200, 420); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, 420, 0, H, [[0, '#e8a273'], [0.3, '#41466a'], [1, '#141a2e']]);
    ctx.fillRect(0, 420, W, 220);
    ctx.fillStyle = 'rgba(255,225,180,.55)';
    for (let i = 0; i < 18; i++) {
      const y = 428 + i * i * 0.7;
      const w = 80 - i * 3 + Math.sin(t * 2 + i) * 14;
      ctx.fillRect(180 - w / 2 + Math.sin(t + i) * 6, y, w, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, 460 + i * 20 + Math.sin(x * 0.04 + t * 1.5 + i) * 3);
      ctx.stroke();
    }
    const bxp = 70 + Math.sin(t * 0.2) * 20; const byp = 520 + Math.sin(t * 1.8) * 3;
    ctx.fillStyle = '#0c0f1c';
    ctx.beginPath(); ctx.moveTo(bxp - 30, byp); ctx.lineTo(bxp + 30, byp); ctx.lineTo(bxp + 22, byp + 9); ctx.lineTo(bxp - 22, byp + 9); ctx.fill();
    ctx.fillRect(bxp - 1, byp - 44, 2, 44);
    ctx.beginPath(); ctx.moveTo(bxp + 1, byp - 42); ctx.lineTo(bxp + 22, byp - 6); ctx.lineTo(bxp + 1, byp - 6); ctx.fill();
  },

  kinetic(ctx, t) {
    const words = ['NEW', 'DROP', 'MADE', 'TO', 'MOVE'];
    const beat = 1.1;
    const i = Math.floor(t / beat) % words.length;
    const k = (t % beat) / beat;
    const palette = [['#C9A45F', '#09090B'], ['#09090B', '#F4F0E8'], ['#E2CDA4', '#09090B'], ['#F4F0E8', '#C9A45F'], ['#17171B', '#E2CDA4']];
    const [bg, fg] = palette[i];
    const [pbg] = palette[(i + palette.length - 1) % palette.length];
    ctx.fillStyle = pbg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, H - H * ease(k * 2.2), W, H);
    ctx.save();
    ctx.translate(180, 330);
    ctx.rotate(-0.08 + Math.sin(t) * 0.02);
    ctx.fillStyle = fg;
    ctx.font = `700 ${words[i].length > 3 ? 104 : 130}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = ease(k * 3);
    ctx.fillText(words[i], 0, (1 - ease(k * 2.5)) * 60);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = fg; ctx.lineWidth = 2;
    ctx.save(); ctx.translate(290, 120); ctx.rotate(t * 0.6);
    ctx.strokeRect(-24, -24, 48, 48); ctx.restore();
    disc(ctx, 70, 520 + Math.sin(t * 2) * 8, 16, fg);
  },

  ai(ctx, t) {
    ctx.fillStyle = '#0b0a12'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const blobs = [['201,164,95', 0], ['226,205,164', 2], ['90,110,255', 4], ['180,80,200', 1]];
    for (const [c, ph] of blobs) {
      const x = 180 + Math.sin(t * 0.5 + ph) * 110;
      const y = 320 + Math.cos(t * 0.37 + ph * 1.3) * 190;
      ctx.fillStyle = rad(ctx, x, y, 0, 190, [[0, `rgba(${c},.55)`], [1, `rgba(${c},0)`]]);
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    for (let x = 0; x <= W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const n = 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * 0.4;
      const form = (Math.sin(t * 0.6) + 1) / 2;
      const r0 = 90 + Math.sin(i * 7.1) * 70;
      const rr = lerp(r0, 96, form);
      disc(ctx, 180 + Math.cos(a) * rr, 320 + Math.sin(a) * rr, 2, 'rgba(250,249,246,.8)');
    }
  },

  desk(ctx, t) {
    ctx.fillStyle = lin(ctx, 0, 0, W, H, [[0, '#3b2b20'], [1, '#22180f']]);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,.12)';
    for (let y = 0; y < H; y += 18) { ctx.beginPath(); ctx.moveTo(0, y + Math.sin(y) * 3); ctx.lineTo(W, y); ctx.stroke(); }
    // notebook
    ctx.save(); ctx.translate(60, 170); ctx.rotate(-0.06);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(8, 10, 230, 300);
    ctx.fillStyle = '#f4f0e8'; ctx.fillRect(0, 0, 230, 300);
    ctx.strokeStyle = '#d8d2c8';
    for (let y = 40; y < 290; y += 22) { ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(214, y); ctx.stroke(); }
    const written = (t % 10) / 10;
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 2;
    let pen = null;
    for (let line = 0; line < 9; line++) {
      const k = clamp01(written * 9 - line);
      if (k <= 0) break;
      const len = 180 * k * (line % 3 === 2 ? 0.6 : 1);
      ctx.beginPath();
      for (let x = 0; x <= len; x += 4) ctx.lineTo(20 + x, 36 + line * 22 + Math.sin(x * 0.5 + line) * 2);
      ctx.stroke();
      pen = [20 + len, 36 + line * 22];
    }
    if (pen) {
      ctx.fillStyle = '#c98a60';
      ctx.beginPath(); ctx.ellipse(pen[0] + 26, pen[1] + 40, 26, 34, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#C9A45F'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(pen[0], pen[1]); ctx.lineTo(pen[0] + 34, pen[1] + 44); ctx.stroke();
    }
    ctx.restore();
    // cup with steam
    disc(ctx, 290, 120, 36, '#e9e4da');
    disc(ctx, 290, 120, 28, '#4a2c1a');
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      for (let y = 0; y < 60; y += 4) ctx.lineTo(280 + i * 10 + Math.sin(y * 0.15 + t * 3 + i) * 5, 100 - y);
      ctx.stroke();
    }
    // phone
    ctx.save(); ctx.translate(250, 470); ctx.rotate(0.18);
    ctx.fillStyle = '#0e0e10'; rrect(ctx, 0, 0, 84, 150, 14); ctx.fill();
    ctx.fillStyle = (t % 2) < 1 ? '#C9A45F' : '#E2CDA4'; rrect(ctx, 6, 8, 72, 134, 10); ctx.fill();
    ctx.restore();
  },
};

function lerpColor(a, b, k) {
  const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16));
  const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], k))).join(',')})`;
}

/* ---------- edit pipeline ---------- */

// Edit decision list for the talking-head demo: the raw take includes pauses ("dead air").
export const TALK_TAKE = {
  duration: 12,
  speech: [[0, 1.5], [2.6, 4.4], [5.4, 7.6], [8.9, 11.4]],
};
export const talkingAt = (take) => (t) => (take.speech.some(([a, b]) => t >= a && t < b) ? 1 : 0);

/** Maps edited (output) time to source time by playing only the kept segments back to back. */
function cutMap(segments) {
  const total = segments.reduce((s, [a, b]) => s + (b - a), 0);
  return {
    total,
    toSource(out) {
      let rest = out;
      for (let i = 0; i < segments.length; i++) {
        const [a, b] = segments[i];
        if (rest < b - a) return { src: a + rest, index: i };
        rest -= b - a;
      }
      const last = segments[segments.length - 1];
      return { src: last[1] - 0.001, index: segments.length - 1 };
    },
    cutTimes() {
      const out = []; let acc = 0;
      segments.forEach(([a, b], i) => { if (i) out.push(acc); acc += b - a; });
      return out;
    },
  };
}

function drawCaptions(ctx, captions, t, style = 'pop') {
  const cue = captions.find((c) => t >= c.start && t < c.end);
  if (!cue) return;
  const words = cue.text.split(' ');
  const per = (cue.end - cue.start) / words.length;
  const active = Math.min(words.length - 1, Math.floor((t - cue.start) / per));
  ctx.save();
  ctx.font = '700 25px "Space Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const lines = [];
  let line = [];
  let width = 0;
  const space = ctx.measureText(' ').width;
  words.forEach((w, i) => {
    const ww = ctx.measureText(w.toUpperCase()).width;
    if (width + ww > 290 && line.length) { lines.push(line); line = []; width = 0; }
    line.push({ w: w.toUpperCase(), ww, i });
    width += ww + space;
  });
  lines.push(line);
  const baseY = cue.y ?? 482;
  lines.forEach((ln, li) => {
    const total = ln.reduce((s, x) => s + x.ww, 0) + space * (ln.length - 1);
    let x = 180 - total / 2;
    const y = baseY + li * 34;
    for (const { w, ww, i } of ln) {
      if (style === 'pop' && i > active) { x += ww + space; continue; }
      const age = style === 'pop' ? clamp01((t - cue.start - i * per) / 0.18) : 1;
      const s = style === 'pop' ? 0.7 + 0.3 * ease(age) : 1;
      ctx.save();
      ctx.translate(x + ww / 2, y);
      ctx.scale(s, s);
      if (i === active && style === 'pop') {
        ctx.fillStyle = '#C9A45F';
        rrect(ctx, -ww / 2 - 6, -17, ww + 12, 34, 6); ctx.fill();
        ctx.fillStyle = '#09090B';
      } else {
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineJoin = 'round';
        ctx.strokeText(w, -ww / 2, 1);
        ctx.fillStyle = '#FAF9F6';
      }
      ctx.fillText(w, -ww / 2, 1);
      ctx.restore();
      x += ww + space;
    }
  });
  ctx.restore();
}

function flatLook(ctx) {
  // Ungraded phone footage: washed-out, low contrast, slightly cool.
  ctx.save();
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = 'rgba(128,128,128,.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(150,160,170,.20)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function gradeLook(ctx, canvas) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.4;
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = lin(ctx, 0, 0, 0, H, [[0, 'rgba(40,90,110,.55)'], [0.6, 'rgba(244,140,80,.35)'], [1, 'rgba(20,30,40,.5)']]);
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rad(ctx, 180, 320, 160, 430, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

const BROLL = ['product', 'desk', 'city', 'ai'];

/**
 * Draws one frame. `edit` = { cuts, captions, grade, sfx, music, framing, broll }.
 * Returns the source time drawn (used by the timeline UI).
 */
export function renderFrame(ctx, canvas, reel, outT, edit = {}) {
  let src = outT;
  let segment = 0;
  let punch = 1;
  if (edit.cuts && reel.take) {
    const map = cutMap(reel.take.speech);
    const r = map.toSource(outT);
    src = r.src; segment = r.index;
    punch = segment % 2 ? 1.14 : 1;
  }
  const state = { talking: reel.take ? talkingAt(reel.take) : null };
  ctx.save();
  if (!edit.framing && edit.raw) {
    // Raw framing: slightly tilted and loose, with a little handheld wobble.
    ctx.translate(180, 320);
    ctx.rotate(-0.035 + Math.sin(src * 1.3) * 0.004);
    ctx.scale(0.93, 0.93);
    ctx.translate(-180 + Math.sin(src * 2.1) * 3, -300);
  }
  if (punch !== 1) {
    // Punch-in on alternate segments hides each jump cut.
    ctx.translate(180, 330); ctx.scale(punch, punch); ctx.translate(-180, -330);
  }
  // B-roll covers the pauses in the synced comparison, so the edited side never shows dead air.
  const inPause = reel.take && !talkingAt(reel.take)(src);
  if (edit.broll && inPause) {
    const which = BROLL[reel.take.speech.findIndex(([a]) => a > src) % BROLL.length] || 'product';
    SCENES[which](ctx, src);
  } else {
    SCENES[reel.scene](ctx, src, state);
  }
  ctx.restore();
  if (edit.raw && !edit.framing) {
    ctx.fillStyle = '#0c0c0e';
    ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6);
  }
  if (edit.grade) gradeLook(ctx, canvas);
  else if (edit.raw) flatLook(ctx);
  if (edit.grade || reel.grain) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    const g = grain();
    const ox = (outT * 997) % 128; const oy = (outT * 613) % 128;
    for (let x = -ox; x < W; x += 128) for (let y = -oy; y < H; y += 128) ctx.drawImage(g, x, y);
    ctx.restore();
  }
  if (edit.captions) {
    // Cut versions use captions timed to the edit; uncut versions use captions timed to the source take.
    const cues = edit.cuts ? reel.captions : (reel.srcCaptions || reel.captions);
    if (cues) drawCaptions(ctx, cues, edit.cuts ? outT : src, reel.captionStyle);
  }
  return src;
}

/* ---------- audio ---------- */
let audioCtx = null;
let noiseBuf = null;
let focused = null;
function audio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

const BPM = 96;
const BEAT = 60 / BPM;

class SoundTrack {
  constructor() { this.nodes = []; this.master = null; }
  start(mode) {
    const ac = audio();
    if (!ac) return;
    this.stop();
    this.mode = mode;
    this.master = ac.createGain();
    this.master.gain.value = 0.0001;
    this.master.gain.exponentialRampToValueAtTime(0.9, ac.currentTime + 0.25);
    this.master.connect(ac.destination);
    if (mode.room) {
      const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = ac.createGain(); g.gain.value = 0.05;
      n.connect(f).connect(g).connect(this.master); n.start();
      const hum = ac.createOscillator(); hum.frequency.value = 50;
      const hg = ac.createGain(); hg.gain.value = 0.015;
      hum.connect(hg).connect(this.master); hum.start();
      this.nodes.push(n, hum);
    }
    if (mode.music) {
      const pad = ac.createGain(); pad.gain.value = 0.035;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      pad.connect(lp).connect(this.master);
      for (const f of [110, 164.8, 220, 277.2]) {
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 12;
        o.connect(pad); o.start(); this.nodes.push(o);
      }
    }
  }
  stop() {
    for (const n of this.nodes) { try { n.stop(); } catch { /* already stopped */ } }
    this.nodes = [];
    if (this.master) { this.master.disconnect(); this.master = null; }
  }
  // Called every frame with the time range just played, so beats stay locked to the playhead after seeks.
  tick(from, to, cues) {
    const ac = audioCtx;
    if (!ac || !this.master || to < from) return;
    if (this.mode.music) {
      for (let b = Math.ceil(from / (BEAT / 2)); b * (BEAT / 2) < to; b++) {
        if (b % 2 === 0) this.kick(); else this.hat();
      }
    }
    if (this.mode.sfx && cues) for (const c of cues) if (c >= from && c < to) this.whoosh();
  }
  kick() {
    const ac = audioCtx; const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.setValueAtTime(120, ac.currentTime); o.frequency.exponentialRampToValueAtTime(42, ac.currentTime + 0.18);
    g.gain.setValueAtTime(0.5, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.25);
    o.connect(g).connect(this.master); o.start(); o.stop(ac.currentTime + 0.26);
  }
  hat() {
    const ac = audioCtx; const n = ac.createBufferSource(); n.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ac.createGain(); g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05);
    n.connect(f).connect(g).connect(this.master); n.start(); n.stop(ac.currentTime + 0.06);
  }
  whoosh() {
    const ac = audioCtx; const n = ac.createBufferSource(); n.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(400, ac.currentTime); f.frequency.exponentialRampToValueAtTime(4000, ac.currentTime + 0.3);
    const g = ac.createGain(); g.gain.setValueAtTime(0.001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + 0.12); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
    n.connect(f).connect(g).connect(this.master); n.start(); n.stop(ac.currentTime + 0.4);
  }
}

/* ---------- player ---------- */
const active = new Set();
let rafId = 0;
let last = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  for (const p of active) p.step(dt);
  rafId = active.size ? requestAnimationFrame(loop) : 0;
  if (!rafId) last = 0;
}
function wake() { if (!rafId) rafId = requestAnimationFrame(loop); }

export class ReelPlayer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} reel  { scene, duration, captions?, take?, captionStyle?, grain? }
   * @param {object} edit  see renderFrame
   */
  constructor(canvas, reel, edit = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.reel = reel;
    this.edit = edit;
    this.time = reel.start ?? 0;
    this.playing = false;
    this.muted = true;
    this.visible = false;
    this.wantPlay = false;
    this.listeners = new Set();
    this.sound = new SoundTrack();
    this.dprCap = lowPower() ? 1 : 2;
    this.resize();
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.sync();
      if (this.visible) this.draw();
    }, { rootMargin: '120px' });
    this.io.observe(canvas);
    this.ro = new ResizeObserver(() => { this.resize(); this.draw(); });
    this.ro.observe(canvas);
  }
  get duration() {
    return this.edit.cuts && this.reel.take ? cutMap(this.reel.take.speech).total : this.reel.duration;
  }
  cutTimes() { return this.edit.cuts && this.reel.take ? cutMap(this.reel.take.speech).cutTimes() : []; }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(this.dprCap, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round((rect.width || 180) * dpr));
    if (this.canvas.width !== w) {
      this.canvas.width = w;
      this.canvas.height = Math.round(w * (H / W));
    }
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }
  draw() {
    const s = this.canvas.width / W;
    this.ctx.setTransform(s, 0, 0, s, 0, 0);
    this.lastSrc = renderFrame(this.ctx, this.canvas, this.reel, this.time, this.edit);
  }
  step(dt) {
    const prev = this.time;
    this.time += dt;
    if (this.time >= this.duration) {
      this.time %= this.duration;
      this.soundTick(prev, this.duration);
      this.soundTick(0, this.time);
    } else this.soundTick(prev, this.time);
    this.draw();
    this.emit();
  }
  soundTick(a, b) { if (!this.muted) this.sound.tick(a, b, this.edit.sfx ? (this.edit.cuts ? this.cutTimes() : this.reel.sfxCues || []) : null); }
  sync() {
    const run = this.playing && this.visible && !document.hidden;
    if (run) { active.add(this); wake(); } else active.delete(this);
    if (run && !this.muted) { if (!this.sound.master) this.sound.start(this.audioMode()); } else this.sound.stop();
  }
  audioMode() {
    const e = this.edit;
    return { room: Boolean(e.raw && !e.music), music: Boolean(e.music), sfx: Boolean(e.sfx) };
  }
  play() { this.playing = true; this.sync(); this.emit(); }
  pause() { this.playing = false; this.sync(); this.emit(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  seek(t) { this.time = Math.max(0, Math.min(this.duration - 0.001, t)); this.draw(); this.emit(); }
  setMuted(m) {
    this.muted = m;
    if (!m) {
      if (focused && focused !== this) focused.setMuted(true);
      focused = this;
    } else if (focused === this) focused = null;
    this.sound.stop();
    this.sync();
    this.emit();
  }
  setEdit(edit) {
    const progress = this.time / this.duration;
    this.edit = edit;
    this.time = Math.min(progress * this.duration, this.duration - 0.001);
    this.sound.stop();
    this.sync();
    this.draw();
    this.emit();
  }
  setReel(reel) { this.reel = reel; this.time = 0; this.draw(); this.emit(); }
  destroy() { this.pause(); this.io.disconnect(); this.ro.disconnect(); this.listeners.clear(); }
}

document.addEventListener('visibilitychange', () => {
  for (const p of [...active]) p.sync();
});

/** Players for <video> files share the same minimal API, so a real clip can replace any canvas reel. */
export class VideoPlayer {
  constructor(video) {
    this.video = video;
    this.listeners = new Set();
    video.muted = true;
    video.playsInline = true;
    ['timeupdate', 'play', 'pause', 'volumechange', 'loadedmetadata'].forEach((e) => video.addEventListener(e, () => this.emit()));
    this.io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !video.paused) { this.wasPlaying = true; video.pause(); } else if (e.isIntersecting && this.wasPlaying) { this.wasPlaying = false; video.play().catch(() => {}); } });
    this.io.observe(video);
  }
  get time() { return this.video.currentTime; }
  get duration() { return this.video.duration || 1; }
  get playing() { return !this.video.paused; }
  get muted() { return this.video.muted; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }
  play() { this.video.play().catch(() => {}); }
  pause() { this.video.pause(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  seek(t) { this.video.currentTime = t; }
  setMuted(m) { this.video.muted = m; }
  draw() {}
}

export const prefersReducedMotion = reducedMotion;
export { SCENES };

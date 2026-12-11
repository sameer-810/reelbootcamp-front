// The sticky day navigation tracks the reading position in the document.
import { $, $$ } from './ui.js';

export function initDays() {
  const root = $('[data-days]');
  if (!root) return;
  const controls = $('.days__controls', root);
  const bar = $('.days__bar', controls);
  const links = $$('a', bar);
  const days = links.map(link => $(link.hash, root));
  const fill = $('[data-days-fill]', controls);
  let active = -1;
  let frame = 0;

  for (const link of links) {
    link.dataset.label = link.textContent;
    link.setAttribute('aria-label', link.textContent);
  }

  function update() {
    frame = 0;
    const readingLine = parseFloat(getComputedStyle(controls).top) + controls.offsetHeight;
    const bounds = days.map(day => day.getBoundingClientRect());
    let index = 0;
    while (index + 1 < bounds.length && bounds[index + 1].top <= readingLine + 1) index++;
    const rect = bounds[index];
    const progress = Math.min(1, Math.max(0, (readingLine - rect.top) / rect.height));
    if (index !== active) {
      links.forEach((link, i) => {
        link.classList.toggle('is-active', i === index);
        link.classList.toggle('is-done', i < index);
        if (i === index) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
      });
      active = index;
      const link = links[index];
      const offset = link.getBoundingClientRect().left - bar.getBoundingClientRect().left;
      if (offset < 0 || offset + link.offsetWidth > bar.clientWidth) {
        bar.scrollLeft += offset - (bar.clientWidth - link.offsetWidth) / 2;
      }
    }
    links[index].style.setProperty('--p', progress.toFixed(4));
    fill.style.transform = `scaleX(${(index + progress) / days.length})`;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  new ResizeObserver(() => {
    root.style.setProperty('--days-controls-height', controls.offsetHeight + 'px');
    schedule();
  }).observe(controls);
  new ResizeObserver(schedule).observe(root);
  update();
}

// Small accessible UI helpers shared by the sections.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** One place for durations and easing used by GSAP (CSS mirrors these in base.css). */
export const MOTION = { micro: 0.2, base: 0.7, slow: 1.1, ease: 'expo.out', easeIO: 'power2.inOut' };

/**
 * Roving-tabindex group for role="tab" or role="radio" buttons: arrow keys, Home and End move focus and
 * select; only the selected item is in the tab order (WAI-ARIA tabs / radio group patterns).
 */
export function roving(buttons, onSelect, { attr } = {}) {
  const key = attr || (buttons[0]?.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked');
  const select = (btn, focus = false) => {
    for (const b of buttons) {
      const on = b === btn;
      b.setAttribute(key, String(on));
      b.tabIndex = on ? 0 : -1;
    }
    if (focus) btn.focus();
    onSelect(btn, buttons.indexOf(btn));
  };
  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => select(btn));
    btn.addEventListener('keydown', (e) => {
      const n = buttons.length;
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + n) % n;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = n - 1;
      if (next === null) return;
      e.preventDefault();
      select(buttons[next], true);
    });
  });
  return { select: (i) => select(buttons[i]) };
}

/** Splits text into masked words for reveal animations. Keeps <em>/<br> and screen-reader text intact. */
export function splitWords(el) {
  if (el.dataset.splitDone) return $$('.word-mask > span', el);
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const mask = document.createElement('span');
          mask.className = 'word-mask';
          mask.setAttribute('aria-hidden', 'true');
          const inner = document.createElement('span');
          inner.textContent = part;
          mask.append(inner);
          frag.append(mask);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
    }
  };
  walk(el);
  el.dataset.splitDone = '1';
  return $$('.word-mask > span', el);
}

export function formatINR(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
}

export function formatDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00+05:30`);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export const api = (path, init) => fetch(`${window.NF_CONFIG.apiBase}${path}`, init).then(async (res) => {
  const body = await res.json().catch(() => ({ success: false, message: 'Unexpected response.' }));
  return { status: res.status, ...body };
});

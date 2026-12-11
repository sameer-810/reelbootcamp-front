// Shared by the landing page and the utility pages (success, legal, contact, 404).
import { $$, api } from './ui.js';

let bootcamp;
/** GET /api/bootcamp once per page. Resolves to null when the API is offline. */
export function loadBootcamp() {
  bootcamp ??= api('/api/bootcamp').then((res) => (res.success ? res.data : null)).catch(() => null);
  return bootcamp;
}

const icon = (id) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ic');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
};

/** Support links built from confirmed contact details only. Built with DOM APIs, never innerHTML. */
export function supportItems(s = {}) {
  const rows = [];
  if (s.phone) rows.push(['i-phone', `tel:${s.phone.replace(/[^\d+]/g, '')}`, s.phone]);
  if (s.whatsapp) rows.push(['i-chat', `https://wa.me/${s.whatsapp.replace(/\D/g, '')}`, 'WhatsApp enquiry']);
  if (s.email) rows.push(['i-mail', `mailto:${s.email}`, s.email]);
  return rows.map(([ic, href, text]) => {
    const li = document.createElement('li');
    const a = Object.assign(document.createElement('a'), { href, textContent: text });
    if (href.startsWith('https:')) a.rel = 'noopener';
    li.append(icon(ic), a);
    return li;
  });
}

/** Fills every [data-support-list]; keeps the "will be published soon" placeholder when nothing is confirmed. */
export function renderSupport(support) {
  const items = supportItems(support);
  if (!items.length) return false;
  for (const list of $$('[data-support-list]')) list.replaceChildren(...items.map((li) => li.cloneNode(true)));
  if (support?.hours) for (const el of $$('[data-support-hours]')) { el.textContent = support.hours; el.hidden = false; }
  return true;
}

export function fillYear() {
  for (const el of $$('[data-year]')) el.textContent = new Date().getFullYear();
}

/** Boot for the small utility pages. */
export async function initUtilityPage() {
  fillYear();
  const data = await loadBootcamp();
  renderSupport(data?.support);
  return data;
}

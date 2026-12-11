// Success page. Shows a confirmation only when the backend reports a verified, captured payment
// for this bootcamp. Access needs the payment ID plus the HMAC token issued at verification
// (or recovered with "Find my registration"); nothing on this page trusts the URL alone.
import { $, $$, api, formatDate, formatINR } from './ui.js';
import { fillYear, loadBootcamp, renderSupport } from './site.js';

const ACCESS = 'nf-reel-access';
const PAYMENT_ID = /^pay_[A-Za-z0-9]{6,32}$/;
const POLL_MS = 4000;
const SLOW_AFTER = 8; // polls (~30 s) before telling the participant they may close the page

const states = $$('[data-state]');
const show = (name) => {
  for (const s of states) s.hidden = s.dataset.state !== name;
  $('[data-find]').hidden = name !== 'find';
  if (name !== 'loading') $(`[data-state="${name}"] h1, [data-find] h1`)?.setAttribute('tabindex', '-1');
};
const setField = (name, value) => { for (const el of $$(`[data-field="${name}"]`)) el.textContent = value ?? ''; };

/** Reads the access pair from the URL fragment (then removes it from the address bar) or from this tab's session. */
function readAccess() {
  const hash = new URLSearchParams(location.hash.slice(1));
  let access = null;
  if (hash.get('p') && hash.get('t')) access = { paymentId: hash.get('p'), token: hash.get('t') };
  else {
    try { access = JSON.parse(sessionStorage.getItem(ACCESS) || 'null'); } catch { /* ignore */ }
  }
  if (location.hash && location.hash !== '#find') history.replaceState(null, '', location.pathname);
  if (!access || !PAYMENT_ID.test(access.paymentId) || !access.token) return null;
  try { sessionStorage.setItem(ACCESS, JSON.stringify(access)); } catch { /* ignore */ }
  return access;
}

function renderConfirmed(d, access) {
  const first = (d.participantName || '').split(' ')[0];
  setField('greeting', first ? `${first}, your payment is verified` : 'Your payment is verified');
  setField('participantName', d.participantName);
  setField('registrationId', d.registrationId);
  setField('programName', d.programName);
  setField('amount', formatINR(d.amountPaise));
  setField('paymentDate', d.paymentDate);
  setField('invoiceNo', d.invoiceNo);
  setField('paymentId', d.paymentId);
  const optional = { startDate: d.startDate && formatDate(d.startDate), sessionTimings: d.sessionTimings, learningMode: d.learningMode };
  for (const [k, v] of Object.entries(optional)) {
    setField(k, v);
    $(`[data-row="${k}"]`).hidden = !v;
  }
  const join = d.joining || {};
  const wa = $('[data-whatsapp]');
  if (join.groupUrl && /^https:\/\//.test(join.groupUrl)) { wa.href = join.groupUrl; wa.hidden = false; }
  $('[data-whatsapp-pending]').hidden = Boolean(join.groupUrl);
  const instr = $('[data-field="joiningInstructions"]');
  instr.textContent = join.instructions || '';
  instr.hidden = !join.instructions;
  $('[data-invoice]').href = `${window.NF_CONFIG.apiBase}/api/invoices/${encodeURIComponent(access.paymentId)}?token=${encodeURIComponent(access.token)}`;
  renderSupport(d.support);
  document.title = "You're in | NF Skills Reel Bootcamp";
  show('confirmed');
}

let polls = 0;
let timer;
async function check(access) {
  clearTimeout(timer);
  let res;
  try {
    res = await api(`/api/registrations/status?payment_id=${encodeURIComponent(access.paymentId)}&token=${encodeURIComponent(access.token)}`);
  } catch {
    $('[data-error-text]').textContent = 'We could not reach our server. Check your connection and try again. If you have paid, do not pay again.';
    return show('error');
  }
  if (res.status === 403 || res.status === 404) {
    try { sessionStorage.removeItem(ACCESS); } catch { /* ignore */ }
    $('[data-find-msg]').textContent = 'That link is not valid any more. Find your registration with your payment ID and mobile number.';
    return show('find');
  }
  if (!res.success) {
    $('[data-error-text]').textContent = `${res.message || 'Something went wrong.'} If you have paid, do not pay again.`;
    return show('error');
  }
  const d = res.data;
  if (d.state === 'confirmed') return renderConfirmed(d, access);
  if (d.state === 'processing') {
    setField('paymentId', access.paymentId);
    show('processing');
    polls += 1;
    $('[data-slow]').hidden = polls < SLOW_AFTER;
    timer = setTimeout(() => check(access), polls < 30 ? POLL_MS : POLL_MS * 4);
    return;
  }
  if (d.state === 'failed' || d.state === 'refunded') {
    try { sessionStorage.removeItem(ACCESS); } catch { /* ignore */ }
    if (d.state === 'refunded') loadBootcamp().then((b) => renderSupport(b?.support));
    return show(d.state);
  }
  show('error');
}

function initFind() {
  const form = $('[data-find-form]');
  const msg = $('[data-find-msg]');
  const btn = form.querySelector('button[type="submit"]');
  const fail = (input, text) => {
    const err = $(`#${input.getAttribute('aria-describedby')}`);
    err.textContent = text;
    input.setAttribute('aria-invalid', String(Boolean(text)));
    input.closest('.field').toggleAttribute('data-invalid', Boolean(text));
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pay = form.paymentId;
    const phone = form.phone;
    const paymentId = pay.value.trim();
    const digits = phone.value.replace(/\D/g, '').slice(-10);
    fail(pay, PAYMENT_ID.test(paymentId) ? '' : 'Enter the payment ID that starts with pay_.');
    fail(phone, /^[6-9]\d{9}$/.test(digits) ? '' : 'Enter the 10-digit mobile number you registered with.');
    msg.textContent = '';
    const bad = form.querySelector('[aria-invalid="true"]');
    if (bad) return bad.focus();
    btn.disabled = true;
    try {
      const res = await api('/api/registrations/find', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId, phone: digits }),
      });
      if (res.success && res.data?.token) {
        const access = { paymentId: res.data.paymentId, token: res.data.token };
        try { sessionStorage.setItem(ACCESS, JSON.stringify(access)); } catch { /* ignore */ }
        show('loading');
        return check(access);
      }
      msg.textContent = res.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.' : (res.message || 'No completed registration matches those details.');
    } catch {
      msg.textContent = 'We could not reach our server. Check your connection and try again.';
    } finally {
      btn.disabled = false;
    }
  });
}

function boot() {
  fillYear();
  initFind();
  const access = readAccess();
  $('[data-retry]').addEventListener('click', () => {
    const again = readAccess() || access;
    if (!again) return show('find');
    show('loading');
    check(again);
  });
  if (!access) {
    loadBootcamp();
    show('find');
    return;
  }
  check(access);
}

boot();

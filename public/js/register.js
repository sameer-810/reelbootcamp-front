// Registration form + Razorpay Checkout. The server decides the amount; the browser never sends one.
// Entered details survive a failed or cancelled checkout (sessionStorage, this tab only).
import { $, $$, api } from './ui.js';

const STORE = 'nf-reel-registration';
const ACCESS = 'nf-reel-access';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[A-Za-z]{2,24}$/;
const LATIN = /^[\x20-\x7EÀ-ÿ]+$/;

function validate(v) {
  const e = {};
  const name = v.name.replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 80) e.name = 'Enter your full name (2-80 characters).';
  else if (!LATIN.test(name)) e.name = 'Please use English letters so your name prints correctly on the invoice.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address, like name@example.com.';
  const phone = v.phone.replace(/[\s()-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (!v.acceptTerms) e.acceptTerms = 'Please accept the terms and conditions to continue.';
  if (!v.acknowledgePrivacy) e.acknowledgePrivacy = 'Please confirm you have read the privacy policy.';
  return e;
}

function loadCheckout() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });
}

export function initRegister() {
  const form = $('[data-register-form]');
  if (!form) return;
  const btn = $('[data-pay-btn]', form);
  const label = $('.btn__label', btn);
  const status = $('[data-form-status]', form);
  let busy = false;
  let enabled = false;

  if (/Instagram|FBAN|FBAV|WhatsApp|Line\/|Snapchat/i.test(navigator.userAgent)) $('[data-inapp]', form).hidden = false;

  const values = () => ({
    name: form.name.value, email: form.email.value, phone: form.phone.value,
    occupation: form.occupation.value, experience: form.experience.value, reason: form.reason.value,
    acceptTerms: form.acceptTerms.checked, acknowledgePrivacy: form.acknowledgePrivacy.checked, marketingConsent: form.marketingConsent.checked,
  });
  // Restore after a failed/cancelled checkout or a reload.
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (saved) for (const [k, v] of Object.entries(saved)) { const f = form.elements[k]; if (!f) continue; if (f.type === 'checkbox') f.checked = Boolean(v); else f.value = v; }
  } catch { /* storage unavailable */ }
  form.addEventListener('input', () => { try { sessionStorage.setItem(STORE, JSON.stringify(values())); } catch { /* ignore */ } });

  const say = (msg, kind = 'info') => {
    status.replaceChildren();
    if (!msg) return;
    const p = document.createElement('p');
    p.className = kind === 'error' ? 'is-error' : 'is-info';
    p.textContent = msg;
    status.append(p);
  };
  const showErrors = (errors) => {
    for (const el of $$('[data-err]', form)) {
      const msg = errors?.[el.dataset.err] || '';
      el.textContent = msg;
      const field = el.closest('.field') || form.elements[el.dataset.err]?.closest('.check');
      field?.toggleAttribute('data-invalid', Boolean(msg));
      form.elements[el.dataset.err]?.setAttribute('aria-invalid', String(Boolean(msg)));
    }
    const first = Object.keys(errors || {})[0];
    if (first) form.elements[first]?.focus();
  };
  // Re-validate a field once it has been flagged, so errors clear as the user fixes them.
  form.addEventListener('change', (e) => {
    const name = e.target.name;
    if (!name || !form.elements[name]?.getAttribute('aria-invalid')) return;
    const err = validate(values())[name] || '';
    const el = $(`[data-err="${name}"]`, form);
    if (el) { el.textContent = err; (el.closest('.field') || e.target.closest('.check'))?.toggleAttribute('data-invalid', Boolean(err)); e.target.setAttribute('aria-invalid', String(Boolean(err))); }
  });

  const setBusy = (on, text) => {
    busy = on;
    btn.disabled = on || !enabled;
    btn.classList.toggle('is-loading', on);
    btn.setAttribute('aria-busy', String(on));
    label.textContent = text || (enabled ? 'Proceed to Secure Payment' : 'Registration opens soon');
  };

  document.addEventListener('bootcamp:loaded', (e) => {
    const data = e.detail;
    enabled = Boolean(data?.registration?.paymentsEnabled);
    setBusy(false);
    if (!data) say('Online registration is temporarily unavailable. Please try again later or contact us.');
    else if (data.registration.status === 'closed') { say('Registration for this batch has closed. Contact us to hear about the next batch.'); label.textContent = 'Registration closed'; }
    else if (!enabled) say('Registration will open once the batch details and fee are confirmed. You can still contact us with questions.');
    else if (data.testMode) say('Test mode: payments use Razorpay test credentials. No real money is charged.');
  });
  setBusy(false);

  const finish = (paymentId, token) => {
    try { sessionStorage.setItem(ACCESS, JSON.stringify({ paymentId, token })); sessionStorage.removeItem(STORE); } catch { /* ignore */ }
    location.href = `/success#p=${encodeURIComponent(paymentId)}&t=${encodeURIComponent(token)}`;
  };

  async function verify(response) {
    setBusy(true, 'Confirming your payment…');
    say('Payment received by Razorpay. Confirming it with our server, please do not close this page.');
    try {
      const res = await api('/api/payments/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature }),
      });
      if (res.success && res.data?.token) return finish(res.data.paymentId, res.data.token);
      setBusy(false);
      say(`${res.message} If money was debited, do not pay again: use "Find my registration" with payment ID ${response.razorpay_payment_id}, or contact us.`, 'error');
    } catch {
      // Never treat a lost response as a failed payment: the webhook will still confirm it.
      setBusy(false);
      say(`We could not reach our server to confirm payment ${response.razorpay_payment_id}. Please do not pay again. In a few minutes, use "Find my registration" with this payment ID.`, 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !enabled) return;
    const v = values();
    const errors = validate(v);
    showErrors(errors);
    if (Object.keys(errors).length) { say('Please correct the highlighted fields.', 'error'); return; }
    setBusy(true, 'Preparing secure checkout…');
    say('');
    let res;
    try {
      res = await api('/api/payments/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
    } catch {
      setBusy(false);
      say('Could not reach the server. Check your connection and try again.', 'error');
      return;
    }
    if (!res.success) {
      setBusy(false);
      if (res.errors) showErrors(res.errors);
      say(res.message, 'error');
      return;
    }
    try {
      await loadCheckout();
    } catch {
      setBusy(false);
      say('Could not load the Razorpay checkout. Check your connection or disable content blockers, then try again.', 'error');
      return;
    }
    const order = res.data;
    let failure = '';
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'NF Skills',
      description: '5-Day Viral Reel Creation Bootcamp',
      prefill: order.prefill,
      notes: { registrationId: order.registrationId },
      theme: { color: '#C9A45F', backdrop_color: '#0A0A0C' },
      handler: verify,
      modal: {
        confirm_close: true,
        ondismiss: () => {
          setBusy(false);
          say(failure
            ? `Payment failed: ${failure} You have not been registered. Your details are saved, so you can try again.`
            : 'Payment cancelled. You have not been charged, and your details are saved for when you are ready.', failure ? 'error' : 'info');
        },
      },
    });
    checkout.on('payment.failed', (ev) => { failure = ev.error?.description || 'the bank declined it.'; });
    setBusy(true, 'Complete payment in the Razorpay window…');
    checkout.open();
  });
}

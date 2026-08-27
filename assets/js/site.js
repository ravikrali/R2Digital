/* ==========================================================================
   R2 Digital - site behaviour
   Nav, sticky header, contact modal, real email send, 10-second toast.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * EMAIL DELIVERY CONFIG
   *
   * ACTIVE: 'formsubmit' - the same relay already used on the article pages
   * (MDM-AI-Strategy, Data-Engineering), so the whole R2 estate sends through
   * one service to contact@r2dw.com. FormSubmit also auto-replies to the
   * sender with the AUTORESPONSE text below.
   *
   * NOTE: FormSubmit activates an address on its FIRST submission by mailing a
   * one-time confirmation link. contact@r2dw.com was activated for the article
   * pages, so this endpoint is already live.
   *
   * Two standby providers are kept wired up. To switch, change `provider`:
   *   'web3forms' - key already provisioned for contact@r2dw.com
   *   'formspree' - fill in formspree.endpoint first
   * ------------------------------------------------------------------ */
  var CONTACT = {
    provider: 'formsubmit',

    formsubmit: { endpoint: 'https://formsubmit.co/ajax/contact@r2dw.com' },
    web3forms: {
      endpoint: 'https://api.web3forms.com/submit',
      accessKey: '6294bbe8-0ac0-43f5-b390-e6fd5e69a088'
    },
    formspree: { endpoint: '' },

    to: 'contact@r2dw.com',
    subject: 'R2DW.com — Free consultation request'
  };

  /* Confirmation FormSubmit mails back to whoever submitted the form. */
  var AUTORESPONSE =
    'Hi,\n\n' +
    'Thank you for reaching out to R2 Digital. We have received your consultation ' +
    'request and will get back to you at the earliest — typically within two ' +
    'business days.\n\n' +
    'In the meantime, feel free to reply to this email with anything else you would ' +
    'like us to review ahead of the session.\n\n' +
    'Warm regards,\n' +
    'R2 Digital · Data & AI Advisory';

  var MAX_WORDS = 500;
  var TOAST_MS = 10000;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  /* ================================================================== *
   * Footer year
   * ================================================================== */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ================================================================== *
   * Sticky header shadow
   * ================================================================== */
  var header = $('#siteHeader');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ================================================================== *
   * Mobile nav
   * ================================================================== */
  var navToggle = $('#navToggle');
  var nav = $('#primaryNav');

  function closeNav() {
    if (!nav || !navToggle) return;
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open menu');
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    $$('a, button', nav).forEach(function (el) {
      el.addEventListener('click', closeNav);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) closeNav();
    });
  }

  /* ================================================================== *
   * Toast - shown for 10 seconds at the bottom of the window
   * ================================================================== */
  var toast = $('#toast');
  var toastText = $('#toastText');
  var toastClose = $('#toastClose');
  var toastTimer = null;

  function hideToast() {
    if (!toast) return;
    toast.classList.remove('is-visible');
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  }

  function showToast(message, isError) {
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.toggle('toast--error', !!isError);

    // Restart the countdown bar animation.
    toast.classList.remove('is-visible');
    void toast.offsetWidth;
    toast.classList.add('is-visible');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, TOAST_MS);
  }

  if (toastClose) toastClose.addEventListener('click', hideToast);

  /* ================================================================== *
   * Contact modal
   * ================================================================== */
  var modal = $('#contactModal');
  var modalClose = $('#modalClose');
  var form = $('#contactForm');
  var alertBox = $('#formAlert');
  var lastFocused = null;

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), ' +
                  'textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function openModal() {
    if (!modal) return;
    lastFocused = document.activeElement;
    modal.hidden = false;
    void modal.offsetWidth;
    modal.classList.add('is-open');
    document.body.classList.add('modal-open');
    closeNav();
    var first = $('#cfEmail');
    if (first) setTimeout(function () { first.focus(); }, 90);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    setTimeout(function () { modal.hidden = true; }, 220);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  $$('[data-open-contact]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openModal();
    });
  });

  if (modalClose) modalClose.addEventListener('click', closeModal);

  if (modal) {
    modal.addEventListener('mousedown', function (e) {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key !== 'Tab') return;

    var items = $$(FOCUSABLE, modal).filter(function (el) {
      return el.offsetParent !== null;
    });
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  /* ================================================================== *
   * Form: word counter, validation, submit
   * ================================================================== */
  var msg = $('#cfMessage');
  var counter = $('#cfCount');
  var emailInput = $('#cfEmail');
  var submitBtn = $('#cfSubmit');
  var submitLabel = $('#cfSubmitLabel');

  function wordCount(text) {
    var t = (text || '').trim();
    return t ? t.split(/\s+/).length : 0;
  }

  function updateCounter() {
    if (!msg || !counter) return 0;
    var n = wordCount(msg.value);
    counter.textContent = n + ' / ' + MAX_WORDS + ' words';
    counter.classList.toggle('is-warn', n > MAX_WORDS * 0.8 && n <= MAX_WORDS);
    counter.classList.toggle('is-over', n > MAX_WORDS);
    return n;
  }

  if (msg) {
    msg.addEventListener('input', updateCounter);
    updateCounter();
  }

  function setFieldError(wrapperId, on) {
    var wrap = $('#' + wrapperId);
    if (wrap) wrap.classList.toggle('has-error', !!on);
  }

  function showAlert(html) {
    if (!alertBox) return;
    alertBox.innerHTML = html;
    alertBox.classList.add('is-shown');
  }

  function clearAlert() {
    if (!alertBox) return;
    alertBox.classList.remove('is-shown');
    alertBox.innerHTML = '';
  }

  var EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function mailtoFallback(email, message, name, company) {
    var body = 'From: ' + (name || '(no name)') +
               (company ? '\nCompany: ' + company : '') +
               '\nEmail: ' + email + '\n\n' + message;
    return 'mailto:' + CONTACT.to +
           '?subject=' + encodeURIComponent(CONTACT.subject) +
           '&body=' + encodeURIComponent(body);
  }

  function buildPayload(data) {
    var name = data.name || '(not provided)';
    var company = data.company || '(not provided)';

    if (CONTACT.provider === 'formsubmit') {
      return {
        url: CONTACT.formsubmit.endpoint,
        body: {
          name: name,
          email: data.email,
          company: company,
          message: data.message,
          _subject: CONTACT.subject,
          _template: 'table',
          _autoresponse: AUTORESPONSE,
          _captcha: 'false',
          _honey: ''            // bots fill this; humans never see it
        }
      };
    }

    if (CONTACT.provider === 'formspree') {
      return {
        url: CONTACT.formspree.endpoint,
        body: {
          name: name,
          email: data.email,
          company: company,
          message: data.message,
          _subject: CONTACT.subject
        }
      };
    }

    // web3forms
    return {
      url: CONTACT.web3forms.endpoint,
      body: {
        access_key: CONTACT.web3forms.accessKey,
        subject: CONTACT.subject,
        from_name: 'R2DW.com website',
        name: name,
        email: data.email,
        company: company,
        message: data.message,
        replyto: data.email,
        botcheck: ''
      }
    };
  }

  function keyConfigured() {
    if (CONTACT.provider === 'formsubmit') {
      return /^https:\/\/formsubmit\.co\/ajax\/.+/.test(CONTACT.formsubmit.endpoint);
    }
    if (CONTACT.provider === 'formspree') {
      return /^https:\/\/formspree\.io\/f\/\w+/.test(CONTACT.formspree.endpoint);
    }
    var k = CONTACT.web3forms.accessKey;
    return !!k && k.indexOf('REPLACE_WITH') !== 0 && k.length > 12;
  }

  /* Providers disagree on the type of `success`: Web3Forms returns a boolean,
     FormSubmit returns the STRING "true"/"false". Normalise before trusting it,
     otherwise the string "false" passes a `!== false` test and a failed send
     gets reported to the visitor as a success. */
  function declaredFailure(json) {
    if (!json) return false;
    return json.success === false || json.success === 'false';
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearAlert();

      var botcheck = $('#cfBotcheck');
      if (botcheck && botcheck.value) return; // silently drop bots

      var name = ($('#cfName') || {}).value || '';
      var company = ($('#cfCompany') || {}).value || '';
      var email = (emailInput && emailInput.value || '').trim();
      var message = (msg && msg.value || '').trim();

      var emailBad = !EMAIL_RX.test(email);
      var messageBad = message.length < 10;
      setFieldError('fieldEmail', emailBad);
      setFieldError('fieldMessage', messageBad);

      if (emailBad) { if (emailInput) emailInput.focus(); return; }
      if (messageBad) { if (msg) msg.focus(); return; }

      var words = updateCounter();
      if (words > MAX_WORDS) {
        setFieldError('fieldMessage', true);
        showAlert('Your message is <strong>' + words + ' words</strong>. Please trim it to ' +
                  MAX_WORDS + ' words or fewer.');
        if (msg) msg.focus();
        return;
      }

      if (!keyConfigured()) {
        showAlert(
          '<strong>Email delivery is not configured yet.</strong><br>' +
          'Add your form access key in <code>assets/js/site.js</code>. ' +
          'In the meantime you can <a href="' +
          mailtoFallback(email, message, name, company) +
          '">send this message from your own mail client</a>.'
        );
        return;
      }

      var payload = buildPayload({ name: name, company: company, email: email, message: message });

      if (submitBtn) {
        submitBtn.disabled = true;
        if (submitLabel) submitLabel.textContent = 'Sending…';
      }

      fetch(payload.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload.body)
      })
        .then(function (res) {
          return res.json().catch(function () { return { success: res.ok }; })
            .then(function (json) { return { ok: res.ok, json: json }; });
        })
        .then(function (r) {
          var ok = r.ok && !declaredFailure(r.json) &&
                   !(r.json && r.json.errors);
          if (!ok) {
            throw new Error((r.json && (r.json.message ||
              (r.json.errors && r.json.errors[0] && r.json.errors[0].message))) ||
              'The mail service rejected the request.');
          }
          form.reset();
          updateCounter();
          setFieldError('fieldEmail', false);
          setFieldError('fieldMessage', false);
          closeModal();
          showToast('Your message has been sent to contact@r2dw.com. We will reply within two business days.');
        })
        .catch(function (err) {
          showAlert('<strong>We could not send that.</strong> ' +
            (err && err.message ? err.message : 'Please try again.') +
            '<br>You can also <a href="' + mailtoFallback(email, message, name, company) +
            '">email us directly</a>.');
          showToast('Message not sent — please try again or email contact@r2dw.com.', true);
        })
        .then(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            if (submitLabel) submitLabel.textContent = 'Send message';
          }
        });
    });

    // Clear the error styling as soon as the visitor starts fixing it.
    if (emailInput) emailInput.addEventListener('input', function () { setFieldError('fieldEmail', false); });
    if (msg) msg.addEventListener('input', function () { setFieldError('fieldMessage', false); });
  }

  /* Expose for the archive page, which reuses the modal + toast. */
  window.R2 = { openContact: openModal, toast: showToast };
})();

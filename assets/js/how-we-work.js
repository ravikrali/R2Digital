/* ==========================================================================
   R2 Digital - "How we work" process diagram (#approach)
   Hover (fine pointers), keyboard focus or tap opens a step's card; tap or
   click again, Escape, or a click elsewhere closes it. While nobody is using
   it, an idle tour highlights each step in turn. Without this script the
   section shows every card, stacked, so nothing is hidden.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-hw]');
  if (!root) return;

  var track = root.querySelector('.hw__body');
  var items = Array.prototype.slice.call(root.querySelectorAll('.hw__item'));
  var linear = items.filter(function (it) { return !it.classList.contains('hw__item--loop'); });

  var mm = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var wide = mm('(min-width: 900px)');
  var finePointer = mm('(hover: hover) and (pointer: fine)');
  var reduceMotion = mm('(prefers-reduced-motion: reduce)');

  var openItem = null;
  var pinned = false;
  var closeTimer = null;
  var tourTimer = null;
  var tourIndex = 0;
  var interacted = false;
  var inView = false;

  root.classList.add('hw--js');

  /* ---------- placing a card (wide layout only) ---------- */
  function place(item) {
    var card = item.querySelector('.hw__card');
    if (!wide.matches) {
      card.style.removeProperty('--hw-card-left');
      card.style.removeProperty('--hw-caret');
      return;
    }
    var bounds = track.getBoundingClientRect();
    var node = item.querySelector('.hw__icon').getBoundingClientRect();
    var itemBox = item.getBoundingClientRect();
    var width = card.offsetWidth || 360;
    var centre = node.left + node.width / 2;
    var left = centre - width / 2;
    left = Math.max(bounds.left, Math.min(left, bounds.right - width));
    card.style.setProperty('--hw-card-left', (left - itemBox.left) + 'px');
    card.style.setProperty('--hw-caret', Math.round(centre - left) + 'px');
  }

  /* ---------- state ---------- */
  function setActive(item) {
    if (item && item.dataset.phase) root.setAttribute('data-active-phase', item.dataset.phase);
    else root.removeAttribute('data-active-phase');
    var idx = item ? linear.indexOf(item) : -1;
    if (idx > -1) root.style.setProperty('--hw-progress', String(idx / (linear.length - 1)));
    else if (!item) root.style.setProperty('--hw-progress', '0');
  }

  function open(item, pin) {
    clearTimeout(closeTimer);
    stopTour();
    if (openItem && openItem !== item) close(openItem, true);
    place(item);
    item.classList.add('is-open');
    item.querySelector('.hw__node').setAttribute('aria-expanded', 'true');
    openItem = item;
    pinned = !!pin;
    setActive(item);
  }

  function close(item, keepState) {
    if (!item) return;
    item.classList.remove('is-open');
    item.querySelector('.hw__node').setAttribute('aria-expanded', 'false');
    if (openItem === item) { openItem = null; pinned = false; }
    if (!keepState) setActive(null);
  }

  function closeSoon(item) {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (openItem === item && !pinned && !item.contains(document.activeElement)) close(item);
    }, 160);
  }

  /* ---------- idle tour: highlight each step in turn ---------- */
  function tourStep() {
    linear.forEach(function (it) { it.classList.remove('is-tour'); });
    var item = linear[tourIndex % linear.length];
    item.classList.add('is-tour');
    setActive(item);
    tourIndex++;
  }
  function startTour() {
    if (interacted || tourTimer || reduceMotion.matches || openItem) return;
    tourStep();
    tourTimer = setInterval(tourStep, 2200);
  }
  function stopTour() {
    if (tourTimer) clearInterval(tourTimer);
    tourTimer = null;
    linear.forEach(function (it) { it.classList.remove('is-tour'); });
  }

  /* ---------- wiring ---------- */
  items.forEach(function (item) {
    var btn = item.querySelector('.hw__node');

    item.addEventListener('mouseenter', function () {
      if (!finePointer.matches) return;
      interacted = true;
      if (openItem !== item) open(item, false);
      else clearTimeout(closeTimer);
    });
    item.addEventListener('mouseleave', function () {
      if (!finePointer.matches) return;
      if (openItem === item && !pinned) closeSoon(item);
    });

    btn.addEventListener('focus', function () {
      interacted = true;
      // Focus that comes from a pointer press is handled by the click below.
      if (openItem !== item && btn.matches(':focus-visible')) open(item, false);
    });
    item.addEventListener('focusout', function (e) {
      if (openItem === item && !item.contains(e.relatedTarget)) close(item);
    });

    btn.addEventListener('click', function () {
      interacted = true;
      if (openItem === item && (pinned || !finePointer.matches)) close(item);
      else open(item, true);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !openItem) return;
    var btn = openItem.querySelector('.hw__node');
    var hadFocus = openItem.contains(document.activeElement);
    close(openItem);
    if (hadFocus) btn.focus({ preventScroll: true });
  });

  document.addEventListener('click', function (e) {
    if (openItem && !root.contains(e.target)) close(openItem);
  });

  window.addEventListener('resize', function () { if (openItem) place(openItem); });

  /* ---------- entrance + tour only while on screen ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        inView = entry.isIntersecting;
        if (inView) {
          root.classList.add('is-in');
          setTimeout(function () { if (inView) startTour(); }, 1200);
        } else {
          stopTour();
          if (!openItem) setActive(null);
        }
      });
    }, { threshold: 0.35 }).observe(root);
  } else {
    root.classList.add('is-in');
  }
})();

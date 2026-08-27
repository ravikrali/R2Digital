/* ==========================================================================
   R2 Digital - Industry Pulse renderer
   Reads /data/articles.json (regenerated daily from data/articles.csv by
   scripts/fetch_news.py) and renders either the 8-card homepage strip or the
   full date-grouped archive, depending on which container is present.
   ========================================================================== */
(function () {
  'use strict';

  var FEED = '/data/articles.json';

  var $ = function (s) { return document.querySelector(s); };

  var EXT_ICON =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M7 17L17 7M8 7h9v9"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* Safe outbound URL: only http(s), never javascript: or data:. */
  function safeUrl(raw) {
    var u = String(raw || '').trim();
    return /^https?:\/\//i.test(u) ? u : '';
  }

  function parseDate(iso) {
    if (!iso) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }

  function fmtDate(iso) {
    var d = parseDate(iso);
    if (!d) return '';
    return d.toLocaleDateString('en-US',
      { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  function fmtLongDate(iso) {
    var d = parseDate(iso);
    if (!d) return 'Undated';
    return d.toLocaleDateString('en-US',
      { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  }

  function relative(iso) {
    var d = parseDate(iso);
    if (!d) return '';
    var days = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + ' days ago';
    if (days < 14) return 'Last week';
    if (days < 60) return Math.floor(days / 7) + ' weeks ago';
    return fmtDate(iso);
  }

  /* ------------------------------------------------------------------ *
   * Card templates
   * ------------------------------------------------------------------ */
  function newsCard(a) {
    var url = safeUrl(a.url);
    if (!url) return '';
    return '' +
      '<a class="news-card" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
        '<p class="card__meta">' +
          '<span class="card__source">' + esc(a.source) + '</span>' +
          '<span>' + esc(relative(a.published)) + '</span>' +
        '</p>' +
        '<h3>' + esc(a.title) + '</h3>' +
        (a.summary ? '<p>' + esc(a.summary) + '</p>' : '') +
        '<span class="news-card__foot">' +
          '<span>' + esc(a.category || 'Insight') + '</span>' +
          '<span class="news-card__ext">Read' + EXT_ICON + '</span>' +
        '</span>' +
      '</a>';
  }

  function archiveItem(a) {
    var url = safeUrl(a.url);
    if (!url) return '';
    return '' +
      '<a class="archive-item" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
        '<div>' +
          '<h3>' + esc(a.title) + '</h3>' +
          (a.summary ? '<p>' + esc(a.summary) + '</p>' : '') +
        '</div>' +
        '<div class="archive-item__side">' +
          '<span class="archive-item__cat">' + esc(a.category || 'Insight') + '</span>' +
          '<span>' + esc(a.source) + '</span>' +
        '</div>' +
      '</a>';
  }

  function emptyState(msg) {
    return '<div class="news-state"><p>' + esc(msg) + '</p></div>';
  }

  /* ------------------------------------------------------------------ *
   * Homepage strip
   * ------------------------------------------------------------------ */
  function renderHome(articles, generated) {
    var grid = $('#newsGrid');
    if (!grid) return;
    var limit = parseInt(grid.getAttribute('data-limit'), 10) || 8;
    var slice = articles.slice(0, limit);

    grid.setAttribute('aria-busy', 'false');
    grid.innerHTML = slice.length
      ? slice.map(newsCard).join('')
      : emptyState('The first sweep has not run yet. Check back after 8:00 AM ET.');

    var updated = $('#newsUpdated');
    if (updated && generated) {
      var d = new Date(generated);
      if (!isNaN(d)) {
        updated.textContent = 'Last swept ' + d.toLocaleString('en-US', {
          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
        }) + ' · ' + articles.length + ' articles tracked';
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Archive page
   * ------------------------------------------------------------------ */
  function renderArchive(articles) {
    var root = $('#archive');
    if (!root) return;

    var activeCat = 'All';
    var query = '';

    function apply() {
      var list = articles.filter(function (a) {
        if (activeCat !== 'All' && (a.category || '') !== activeCat) return false;
        if (!query) return true;
        var hay = ((a.title || '') + ' ' + (a.summary || '') + ' ' +
                   (a.source || '') + ' ' + (a.category || '')).toLowerCase();
        return hay.indexOf(query) !== -1;
      });

      var count = $('#archiveCount');
      if (count) {
        count.textContent = list.length + (list.length === 1 ? ' article' : ' articles');
      }

      if (!list.length) {
        root.innerHTML = emptyState('No articles match that filter.');
        return;
      }

      // Group by publication date, newest first.
      var order = [];
      var groups = {};
      list.forEach(function (a) {
        var key = a.published || 'undated';
        if (!groups[key]) { groups[key] = []; order.push(key); }
        groups[key].push(a);
      });
      order.sort().reverse();

      root.innerHTML = order.map(function (key) {
        var items = groups[key];
        return '' +
          '<section class="archive-group">' +
            '<h2 class="archive-group__date">' +
              esc(fmtLongDate(key === 'undated' ? '' : key)) +
              '<span class="archive-group__count">' + items.length + '</span>' +
            '</h2>' +
            '<div class="archive-list">' + items.map(archiveItem).join('') + '</div>' +
          '</section>';
      }).join('');
    }

    // Build the category filter from what is actually in the data.
    var filters = $('#archiveFilters');
    if (filters) {
      var cats = ['All'];
      articles.forEach(function (a) {
        if (a.category && cats.indexOf(a.category) === -1) cats.push(a.category);
      });
      cats.sort(function (a, b) {
        return a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b);
      });

      filters.innerHTML = cats.map(function (c) {
        return '<button class="filter-chip" type="button" aria-pressed="' +
               (c === 'All') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('');

      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cat]');
        if (!btn) return;
        activeCat = btn.getAttribute('data-cat');
        Array.prototype.forEach.call(filters.querySelectorAll('[data-cat]'), function (b) {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        apply();
      });
    }

    var search = $('#archiveSearch');
    if (search) {
      var t = null;
      search.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () {
          query = search.value.trim().toLowerCase();
          apply();
        }, 160);
      });
    }

    apply();
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  if (!$('#newsGrid') && !$('#archive')) return;

  fetch(FEED, { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      var articles = (data && data.articles) || [];
      renderHome(articles, data && data.generated);
      renderArchive(articles);
    })
    .catch(function () {
      var msg = 'The article feed could not be loaded right now. Please try again shortly.';
      var grid = $('#newsGrid');
      if (grid) { grid.setAttribute('aria-busy', 'false'); grid.innerHTML = emptyState(msg); }
      var arch = $('#archive');
      if (arch) arch.innerHTML = emptyState(msg);
    });
})();

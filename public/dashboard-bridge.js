(function (global) {
  'use strict';

  function getApiBase() {
    var currentScript = document.currentScript || document.querySelector('script[data-api]');
    if (currentScript && currentScript.getAttribute('data-api')) {
      return currentScript.getAttribute('data-api').replace(/\/$/, '');
    }
    return window.location.origin;
  }

  var apiBase = getApiBase();

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function fetchPublicData(customBase) {
    var base = (customBase || apiBase).replace(/\/$/, '');
    var res = await fetch(base + '/api/v1/public', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    }
    return res.json();
  }

  function renderBindings(payload) {
    var site = payload.site || {};
    var menus = Array.isArray(payload.menus) ? payload.menus : [];
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    var textBindings = {
      siteName: site.siteName || '',
      siteTagline: site.siteTagline || '',
      heroTitle: site.heroTitle || '',
      heroSubtitle: site.heroSubtitle || '',
    };

    Object.keys(textBindings).forEach(function (key) {
      var nodes = document.querySelectorAll('[data-cms="' + key + '"]');
      nodes.forEach(function (el) {
        el.textContent = textBindings[key];
      });
    });

    var maintenanceBanner = document.querySelector('[data-cms="maintenanceBanner"]');
    if (maintenanceBanner) {
      maintenanceBanner.style.display = site.maintenanceMode ? 'block' : 'none';
    }

    var menuContainer = document.querySelector('[data-cms="menus"]');
    if (menuContainer) {
      menuContainer.innerHTML = menus
        .filter(function (m) {
          return m.location === 'header';
        })
        .map(function (m) {
          return '<a class="cms-nav-link" href="' + escapeHtml(m.href || '#') + '">' + escapeHtml(m.label || '') + '</a>';
        })
        .join('');
    }

    var itemsContainer = document.querySelector('[data-cms="items"]');
    if (itemsContainer) {
      if (entries.length === 0) {
        itemsContainer.innerHTML =
          '<p class="cms-empty">لا يوجد محتوى منشور حالياً في لوحة التحكم.</p>';
        return;
      }
      itemsContainer.innerHTML = entries
        .filter(function (e) {
          return e.entryKind !== 'media';
        })
        .map(function (entry) {
          return (
            '<article class="cms-card">' +
            '<div class="cms-meta">' +
            escapeHtml(entry.category || '') +
            '</div>' +
            '<h3 class="cms-title">' +
            escapeHtml(entry.title || '') +
            '</h3>' +
            (entry.subtitle
              ? '<div class="cms-subtitle">' + escapeHtml(entry.subtitle) + '</div>'
              : '') +
            '<p class="cms-desc">' +
            escapeHtml(entry.summary || '') +
            '</p>' +
            '</article>'
          );
        })
        .join('');
    }
  }

  global.AdminBridge = {
    apiBase: apiBase,
    fetchPublicData: fetchPublicData,
    mount: async function (customBase) {
      try {
        var payload = await fetchPublicData(customBase);
        renderBindings(payload);
        return payload;
      } catch (err) {
        console.error('[AdminBridge]', err);
        throw err;
      }
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.querySelector('[data-cms]')) {
        global.AdminBridge.mount().catch(function () {});
      }
    });
  } else if (document.querySelector('[data-cms]')) {
    global.AdminBridge.mount().catch(function () {});
  }
})(window);

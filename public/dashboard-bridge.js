(function (global) {
  'use strict';

  var FIREBASE_CONFIG = {
    projectId: 'ai-studio-applet-webapp-61490',
    databaseId: 'ai-studio-649a79d8-cd42-4348-8e43-ab418631c409',
    apiKey: 'AIzaSyCPLSFCuy5PPD9SFmX4_aTIMvMwCjmvJ18',
  };

  function getApiBase() {
    var currentScript = document.currentScript || document.querySelector('script[data-api]');
    if (currentScript && currentScript.getAttribute('data-api')) {
      return currentScript.getAttribute('data-api').replace(/\/$/, '');
    }
    if (window.location && window.location.origin && window.location.origin !== 'null') {
      return window.location.origin;
    }
    return '';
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

  function decodeFirestoreFields(fields) {
    if (!fields) return {};
    var out = {};
    Object.keys(fields).forEach(function (k) {
      if (k === 'ownerId') return;
      var v = fields[k];
      if (v.stringValue !== undefined) out[k] = v.stringValue;
      else if (v.integerValue !== undefined) out[k] = Number(v.integerValue);
      else if (v.doubleValue !== undefined) out[k] = v.doubleValue;
      else if (v.booleanValue !== undefined) out[k] = v.booleanValue;
      else if (v.timestampValue !== undefined) out[k] = v.timestampValue;
    });
    return out;
  }

  async function fetchFromFirestoreDirect() {
    var base =
      'https://firestore.googleapis.com/v1/projects/' +
      FIREBASE_CONFIG.projectId +
      '/databases/' +
      FIREBASE_CONFIG.databaseId +
      '/documents';

    var results = await Promise.all([
      fetch(base + '/public_settings/main?key=' + FIREBASE_CONFIG.apiKey, { cache: 'no-store' }),
      fetch(base + ':runQuery?key=' + FIREBASE_CONFIG.apiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'content_entries' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 100,
          },
        }),
      }),
      fetch(base + ':runQuery?key=' + FIREBASE_CONFIG.apiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'nav_menus' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'visible' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 30,
          },
        }),
      }),
    ]);

    var site = null;
    if (results[0].ok) {
      var sJson = await results[0].json();
      site = decodeFirestoreFields(sJson.fields);
    }

    var entries = [];
    if (results[1].ok) {
      var eRows = await results[1].json();
      if (Array.isArray(eRows)) {
        eRows.forEach(function (row) {
          if (row.document) {
            var id = row.document.name.split('/').pop() || '';
            var decoded = decodeFirestoreFields(row.document.fields);
            decoded.id = id;
            entries.push(decoded);
          }
        });
      }
    }

    var menus = [];
    if (results[2].ok) {
      var mRows = await results[2].json();
      if (Array.isArray(mRows)) {
        mRows.forEach(function (row) {
          if (row.document) {
            var id = row.document.name.split('/').pop() || '';
            var decoded = decodeFirestoreFields(row.document.fields);
            decoded.id = id;
            menus.push(decoded);
          }
        });
        menus.sort(function (a, b) {
          return Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
        });
      }
    }

    return {
      site: site,
      menus: menus,
      entries: entries,
      count: entries.length,
    };
  }

  async function fetchPublicData(customBase) {
    var base = (customBase || apiBase || '').replace(/\/$/, '');
    if (base && base.indexOf('http') === 0) {
      try {
        var res = await fetch(base + '/api/v1/public', { cache: 'no-store' });
        if (res.ok) {
          var ct = res.headers.get('content-type') || '';
          if (ct.indexOf('application/json') !== -1) {
            return await res.json();
          }
        }
      } catch (_err) {
        // Fall through to direct Firestore REST query
      }
    }
    return fetchFromFirestoreDirect();
  }

  function renderBindings(payload) {
    var site = payload.site || {};
    var menus = Array.isArray(payload.menus) ? payload.menus : [];
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    var textBindings = {
      siteName: site.siteName || 'بوابة المحتوى والمعرفة',
      siteTagline: site.siteTagline || 'منصة إدارة المحتوى والكتب والدروس',
      heroTitle: site.heroTitle || 'مرحباً بكم في بوابة المحتوى والمعرفة',
      heroSubtitle: site.heroSubtitle || 'مرتبط مباشرة بقاعدة بيانات لوحة الإدارة.',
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
          return (
            '<a class="cms-nav-link" href="' +
            escapeHtml(m.href || '#') +
            '">' +
            escapeHtml(m.label || '') +
            '</a>'
          );
        })
        .join('');
    }

    var itemsContainer = document.querySelector('[data-cms="items"]');
    if (itemsContainer) {
      var visibleEntries = entries.filter(function (e) {
        return e.entryKind !== 'media';
      });
      if (visibleEntries.length === 0) {
        itemsContainer.innerHTML =
          '<p class="cms-empty">لا يوجد محتوى منشور حالياً في لوحة التحكم.</p>';
        return;
      }
      itemsContainer.innerHTML = visibleEntries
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

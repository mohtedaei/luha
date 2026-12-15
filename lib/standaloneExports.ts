import firebaseConfig from '@/firebase-applet-config.json';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '@/lib/types';

export function buildStandaloneSiteHtml(): string {
  const { projectId, firestoreDatabaseId, apiKey } = firebaseConfig;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>الواجهة الأمامية المرتبطة بلوحة الإدارة</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      line-height: 1.65;
    }
    .container { max-width: 1140px; margin: 0 auto; padding: 0 24px; }
    header { background: #0c3b35; color: #ffffff; padding: 16px 0; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
    .brand { font-size: 18px; font-weight: 700; }
    .nav-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .cms-nav-link { color: #d1fae5; text-decoration: none; font-size: 14px; }
    .cms-nav-link:hover { color: #e5b84b; }
    .maintenance {
      display: none;
      background: #fef3c7;
      color: #92400e;
      border-bottom: 1px solid #fde68a;
      padding: 10px 24px;
      font-size: 13px;
      text-align: center;
    }
    .hero {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      margin-top: 28px;
      padding: 36px 32px;
    }
    .hero h1 { margin: 0 0 10px; font-size: 28px; font-weight: 700; color: #0c3b35; }
    .hero p { margin: 0; color: #475569; max-width: 680px; }
    .section-title { margin: 32px 0 16px; font-size: 18px; font-weight: 700; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 16px;
      padding-bottom: 48px;
    }
    .cms-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .cms-meta { font-size: 12px; color: #0f766e; font-weight: 600; }
    .cms-title { margin: 0; font-size: 16px; font-weight: 700; }
    .cms-subtitle { font-size: 13px; color: #b45309; font-weight: 500; }
    .cms-desc { margin: 0; font-size: 13px; color: #475569; }
    .cms-empty { color: #64748b; font-size: 14px; }
  </style>
</head>
<body>
  <div class="maintenance" id="maintenanceBanner">
    الموقع حالياً في وضع الصيانة المجدولة.
  </div>

  <header>
    <div class="container header-inner">
      <div class="brand" id="siteName">بوابة المحتوى والمعرفة</div>
      <nav class="nav-links" id="navMenus"></nav>
    </div>
  </header>

  <main class="container">
    <section class="hero" id="hero">
      <h1 id="heroTitle">جاري الاتصال بقاعدة البيانات...</h1>
      <p id="heroSubtitle"></p>
    </section>

    <h2 class="section-title">المحتوى والمنشورات</h2>
    <section class="grid" id="entriesGrid">
      <p class="cms-empty">جاري جلب المحتوى المنشور...</p>
    </section>
  </main>

  <script>
    (function () {
      var BASE = "https://firestore.googleapis.com/v1/projects/${projectId}/databases/${firestoreDatabaseId}/documents";
      var KEY = "${apiKey}";

      function esc(str) {
        return String(str == null ? "" : str)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function decode(fields) {
        var out = {};
        if (!fields) return out;
        Object.keys(fields).forEach(function (k) {
          if (k === "ownerId") return;
          var v = fields[k];
          if (v.stringValue !== undefined) out[k] = v.stringValue;
          else if (v.integerValue !== undefined) out[k] = Number(v.integerValue);
          else if (v.doubleValue !== undefined) out[k] = v.doubleValue;
          else if (v.booleanValue !== undefined) out[k] = v.booleanValue;
          else if (v.timestampValue !== undefined) out[k] = v.timestampValue;
        });
        return out;
      }

      async function load() {
        try {
          var responses = await Promise.all([
            fetch(BASE + "/public_settings/main?key=" + KEY, { cache: "no-store" }),
            fetch(BASE + ":runQuery?key=" + KEY, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              cache: "no-store",
              body: JSON.stringify({
                structuredQuery: {
                  from: [{ collectionId: "content_entries" }],
                  where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
                  limit: 100
                }
              })
            }),
            fetch(BASE + ":runQuery?key=" + KEY, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              cache: "no-store",
              body: JSON.stringify({
                structuredQuery: {
                  from: [{ collectionId: "nav_menus" }],
                  where: { fieldFilter: { field: { fieldPath: "visible" }, op: "EQUAL", value: { booleanValue: true } } },
                  limit: 30
                }
              })
            })
          ]);

          var site = {};
          if (responses[0].ok) {
            var sJson = await responses[0].json();
            site = decode(sJson.fields);
          }
          document.getElementById("siteName").textContent = site.siteName || "بوابة المحتوى والمعرفة";
          document.getElementById("heroTitle").textContent = site.heroTitle || "مرحباً بكم في بوابة المحتوى والمعرفة";
          document.getElementById("heroSubtitle").textContent = site.heroSubtitle || "المحتوى متصل مباشرة بقاعدة بيانات لوحة الإدارة.";
          document.getElementById("maintenanceBanner").style.display = site.maintenanceMode ? "block" : "none";

          var menus = [];
          if (responses[2].ok) {
            var mRows = await responses[2].json();
            if (Array.isArray(mRows)) {
              mRows.forEach(function (r) {
                if (r.document) menus.push(decode(r.document.fields));
              });
              menus.sort(function (a, b) { return Number(a.sortOrder || 0) - Number(b.sortOrder || 0); });
            }
          }
          document.getElementById("navMenus").innerHTML = menus
            .filter(function (m) { return m.location === "header"; })
            .map(function (m) {
              return '<a class="cms-nav-link" href="' + esc(m.href || "#") + '">' + esc(m.label || "") + "</a>";
            })
            .join("");

          var entries = [];
          if (responses[1].ok) {
            var eRows = await responses[1].json();
            if (Array.isArray(eRows)) {
              eRows.forEach(function (r) {
                if (r.document) entries.push(decode(r.document.fields));
              });
            }
          }
          var visibleEntries = entries.filter(function (e) { return e.entryKind !== "media"; });
          var grid = document.getElementById("entriesGrid");
          if (visibleEntries.length === 0) {
            grid.innerHTML = '<p class="cms-empty">لا يوجد محتوى منشور حالياً في لوحة التحكم.</p>';
            return;
          }
          grid.innerHTML = visibleEntries
            .map(function (entry) {
              return (
                '<article class="cms-card">' +
                '<div class="cms-meta">' + esc(entry.category || "") + "</div>" +
                '<h3 class="cms-title">' + esc(entry.title || "") + "</h3>" +
                (entry.subtitle ? '<div class="cms-subtitle">' + esc(entry.subtitle) + "</div>" : "") +
                '<p class="cms-desc">' + esc(entry.summary || "") + "</p>" +
                "</article>"
              );
            })
            .join("");
        } catch (err) {
          document.getElementById("entriesGrid").innerHTML =
            '<p class="cms-empty">تعذر الاتصال بقاعدة البيانات حالياً.</p>';
          console.error(err);
        }
      }

      load();
    })();
  </script>
</body>
</html>
`;
}

export function buildStandaloneDashboardHtml(): string {
  const { projectId, appId, apiKey, authDomain, firestoreDatabaseId } = firebaseConfig;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>لوحة الإدارة الذكية | إدارة المحتوى والربط البرمجي</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: "IBM Plex Sans Arabic", system-ui, sans-serif; }
    h1, h2, h3, .font-display { font-family: "Cairo", "IBM Plex Sans Arabic", sans-serif; }
  </style>
</head>
<body class="min-h-screen bg-slate-50 text-slate-900">
  <div id="app"></div>

  <script type="module">
    import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
    import {
      getAuth,
      GoogleAuthProvider,
      onAuthStateChanged,
      signInWithPopup,
      signOut
    } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
    import {
      getFirestore,
      collection,
      doc,
      getDoc,
      getDocs,
      addDoc,
      setDoc,
      deleteDoc,
      writeBatch,
      query,
      orderBy,
      limit,
      serverTimestamp
    } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

    const firebaseConfig = {
      projectId: "${projectId}",
      appId: "${appId}",
      apiKey: "${apiKey}",
      authDomain: "${authDomain}",
      firestoreDatabaseId: "${firestoreDatabaseId}"
    };

    const BOOTSTRAPPED_ADMIN = "${BOOTSTRAPPED_ADMIN_EMAIL}";
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    const state = {
      user: null,
      authReady: false,
      role: null,
      section: "overview",
      mobileMenu: false,
      entries: [],
      menus: [],
      inquiries: [],
      auditLogs: [],
      settings: null,
      loading: false,
      signingIn: false,
      authError: "",
      statusMsg: ""
    };

    const NAV_GROUPS = [
      {
        heading: "",
        items: [{ id: "overview", label: "الرئيسية والإحصائيات" }]
      },
      {
        heading: "إدارة القوائم والمظهر",
        items: [
          { id: "menus", label: "القوائم والنصوص الرئيسية" },
          { id: "appearance", label: "المظهر والعناصر المميزة" }
        ]
      },
      {
        heading: "إدارة المحتوى",
        items: [
          { id: "platform", label: "الأقسام والمنصات" },
          { id: "author", label: "الكتّاب والمحاضرون" },
          { id: "publication", label: "الكتب والمؤلفات" },
          { id: "lesson", label: "الدروس والدورات" },
          { id: "media", label: "مكتبة الصور والوسائط" }
        ]
      },
      {
        heading: "التواصل والرقابة",
        items: [
          { id: "inquiries", label: "الرسائل والاستفسارات" },
          { id: "audit", label: "سجل النشاطات والرقابة" }
        ]
      }
    ];

    function esc(s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function slugify(s) {
      var clean = String(s || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\\-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      return clean || ("entry-" + Date.now().toString(36));
    }

    async function writeAudit(actionType, targetSection, title, details) {
      if (!state.user) return;
      try {
        await addDoc(collection(db, "audit_logs"), {
          actionType,
          targetSection,
          title: String(title || "عملية إدارية").slice(0, 160),
          details: String(details || "").slice(0, 400),
          actorEmail: state.user.email || BOOTSTRAPPED_ADMIN,
          ownerId: state.user.uid,
          createdAt: serverTimestamp()
        });
      } catch (e) {
        console.warn("Audit skipped:", e);
      }
    }

    async function loadAll() {
      if (!state.user || !state.role) return;
      state.loading = true;
      render();
      try {
        const [eSnap, mSnap, iSnap, aSnap, sSnap] = await Promise.all([
          getDocs(query(collection(db, "content_entries"), orderBy("updatedAt", "desc"), limit(150))),
          getDocs(query(collection(db, "nav_menus"), orderBy("sortOrder", "asc"), limit(50))),
          getDocs(query(collection(db, "inquiries"), orderBy("createdAt", "desc"), limit(50))),
          getDocs(query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(50))),
          getDoc(doc(db, "public_settings", "main"))
        ]);
        state.entries = eSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.menus = mSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.inquiries = iSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.auditLogs = aSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.settings = sSnap.exists() ? sSnap.data() : null;
      } catch (err) {
        state.statusMsg = "خطأ أثناء جلب البيانات: " + (err.message || err);
      } finally {
        state.loading = false;
        render();
      }
    }

    async function seedDemo() {
      if (!state.user) return;
      const batch = writeBatch(db);
      const now = serverTimestamp();
      batch.set(doc(db, "public_settings", "main"), {
        siteName: "بوابة المحتوى والمعرفة",
        siteTagline: "منصة شاملة لإدارة المقالات والكتب والدروس والمحاضرين",
        heroTitle: "مكتبة رقمية وبوابة دروس متكاملة",
        heroSubtitle: "تصفح أحدث الإصدارات والكتب المحققة والسلاسل العلمية المنظمة في مكان واحد.",
        websiteUrl: "",
        cacheVersion: 1,
        visitsCount: 313,
        maintenanceMode: false,
        ownerId: state.user.uid,
        updatedAt: now
      }, { merge: true });
      batch.set(doc(db, "content_entries", "ent_plat_1"), {
        entryKind: "platform",
        title: "منصة الفقه والأصول",
        slug: "fiqh-principles",
        subtitle: "أرشيف المتون والشروح",
        category: "منصات الكتب",
        externalUrl: "",
        imageKey: "none",
        status: "published",
        featured: true,
        summary: "منصة معرفية متخصصة تضم أمهات المصادر العلمية.",
        ownerId: state.user.uid,
        createdAt: now,
        updatedAt: now
      });
      batch.set(doc(db, "content_entries", "ent_pub_1"), {
        entryKind: "publication",
        title: "مدخل إلى مناهج البحث التراثي",
        slug: "intro-heritage-research",
        subtitle: "تأليف: د. عبد الله الحسيني",
        category: "أبحاث ومؤلفات",
        externalUrl: "",
        imageKey: "workspace",
        status: "published",
        featured: true,
        summary: "كتاب منهجي يشرح قواعد التحقيق والتوثيق العلمي.",
        ownerId: state.user.uid,
        createdAt: now,
        updatedAt: now
      });
      await batch.commit();
      await writeAudit("create", "إدارة المحتوى", "تهيئة بيانات تجريبية", "إضافة سجلات البداية");
      state.statusMsg = "تمت تهيئة البيانات التجريبية بنجاح.";
      await loadAll();
    }

    async function purgeCache() {
      if (!state.user) return;
      const nextVer = ((state.settings && state.settings.cacheVersion) || 1) + 1;
      await setDoc(doc(db, "public_settings", "main"), {
        siteName: (state.settings && state.settings.siteName) || "بوابة المحتوى والمعرفة",
        siteTagline: (state.settings && state.settings.siteTagline) || "",
        heroTitle: (state.settings && state.settings.heroTitle) || "",
        heroSubtitle: (state.settings && state.settings.heroSubtitle) || "",
        websiteUrl: (state.settings && state.settings.websiteUrl) || "",
        cacheVersion: nextVer,
        visitsCount: (state.settings && state.settings.visitsCount) || 0,
        maintenanceMode: Boolean(state.settings && state.settings.maintenanceMode),
        ownerId: (state.settings && state.settings.ownerId) || state.user.uid,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await writeAudit("cache_purge", "نظام الكاش", "تفريغ الكاش وتحديث الموقع (#" + nextVer + ")", "تم تحديث النسخة العامة.");
      state.statusMsg = "تم تفريغ الكاش وتحديث نسخة الموقع (#" + nextVer + ")";
      await loadAll();
    }

    window.__doSignIn = async function () {
      if (state.signingIn) return;
      state.signingIn = true;
      state.authError = "";
      render();
      try {
        await signInWithPopup(auth, provider);
      } catch (err) {
        if (err && err.code === "auth/unauthorized-domain") {
          state.authError = "النطاق (" + window.location.hostname + ") غير مضاف في Firebase Console -> Authentication -> Settings -> Authorized domains.";
        } else {
          state.authError = (err && err.message) || "تعذر تسجيل الدخول.";
        }
      } finally {
        state.signingIn = false;
        render();
      }
    };

    window.__doSignOut = async function () {
      await signOut(auth);
    };

    window.__nav = function (id) {
      state.section = id;
      state.mobileMenu = false;
      state.statusMsg = "";
      render();
    };

    window.__toggleMobile = function () {
      state.mobileMenu = !state.mobileMenu;
      render();
    };

    window.__refresh = function () { loadAll(); };
    window.__purge = function () { purgeCache(); };
    window.__seed = function () { seedDemo(); };

    window.__addEntry = async function (e) {
      e.preventDefault();
      const f = e.target;
      const title = f.title.value.trim();
      const subtitle = f.subtitle.value.trim();
      const category = f.category.value.trim() || "عام";
      const summary = f.summary.value.trim();
      if (!title) return;
      await addDoc(collection(db, "content_entries"), {
        entryKind: state.section,
        title,
        slug: slugify(f.slug.value || title),
        subtitle,
        category,
        externalUrl: "",
        imageKey: "none",
        status: "published",
        featured: false,
        summary,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await writeAudit("create", state.section, "إضافة: " + title, category);
      f.reset();
      await loadAll();
    };

    window.__deleteEntry = async function (id, title) {
      await deleteDoc(doc(db, "content_entries", id));
      await writeAudit("delete", state.section, "حذف: " + title, "");
      await loadAll();
    };

    window.__addMenu = async function (e) {
      e.preventDefault();
      const f = e.target;
      const label = f.label.value.trim();
      const href = f.href.value.trim() || "#";
      if (!label) return;
      await addDoc(collection(db, "nav_menus"), {
        label,
        href,
        location: "header",
        sortOrder: Number(f.sortOrder.value || 1),
        visible: true,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await writeAudit("create", "القوائم", "إضافة رابط: " + label, href);
      f.reset();
      await loadAll();
    };

    window.__deleteMenu = async function (id, label) {
      await deleteDoc(doc(db, "nav_menus", id));
      await writeAudit("delete", "القوائم", "حذف رابط: " + label, "");
      await loadAll();
    };

    window.__saveSettings = async function (e) {
      e.preventDefault();
      const f = e.target;
      await setDoc(doc(db, "public_settings", "main"), {
        siteName: f.siteName.value.trim() || "بوابة المحتوى والمعرفة",
        siteTagline: f.siteTagline.value.trim(),
        heroTitle: f.heroTitle.value.trim(),
        heroSubtitle: f.heroSubtitle.value.trim(),
        websiteUrl: f.websiteUrl.value.trim(),
        cacheVersion: (state.settings && state.settings.cacheVersion) || 1,
        visitsCount: Math.max(0, Number(f.visitsCount.value || 0)),
        maintenanceMode: Boolean(f.maintenanceMode.checked),
        ownerId: (state.settings && state.settings.ownerId) || state.user.uid,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await writeAudit("update", "المظهر والإعدادات", "تحديث إعدادات الموقع", "");
      state.statusMsg = "تم حفظ المظهر والإعدادات بنجاح.";
      await loadAll();
    };

    onAuthStateChanged(auth, async (u) => {
      state.user = u;
      state.role = null;
      if (u && u.emailVerified) {
        if (u.email === BOOTSTRAPPED_ADMIN) {
          state.role = "super_admin";
        } else {
          try {
            const snap = await getDoc(doc(db, "admins", u.uid));
            if (snap.exists()) state.role = snap.data().role || null;
          } catch (_e) {}
        }
      }
      state.authReady = true;
      render();
      if (state.role) await loadAll();
    });

    function renderMain() {
      const s = state.settings || {};
      const counts = {
        platform: state.entries.filter(x => x.entryKind === "platform").length,
        author: state.entries.filter(x => x.entryKind === "author").length,
        publication: state.entries.filter(x => x.entryKind === "publication").length,
        lesson: state.entries.filter(x => x.entryKind === "lesson").length,
        unread: state.inquiries.filter(x => x.status === "unread").length,
        visits: s.visitsCount || 0
      };

      if (state.section === "overview") {
        const isEmpty = state.entries.length === 0 && state.inquiries.length === 0;
        return \`
          <div class="space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0B3B35] p-6 text-white">
              <div>
                <p class="text-xs font-semibold text-[#E5B84B]">أهلاً بك في لوحة الإدارة</p>
                <h1 class="mt-1 text-2xl font-bold">\${esc(s.siteName || "إدارة بوابة المحتوى والمعرفة")}</h1>
                <p class="mt-1 text-sm text-emerald-100/80">منظومة إدارة المحتوى والكتّاب والمؤلفات والدروس — نظام التحديث التلقائي مفعل (إصدار الكاش #\${esc(s.cacheVersion || 1)})</p>
              </div>
              <div class="flex flex-wrap gap-2">
                \${isEmpty ? '<button onclick="__seed()" class="rounded-xl border border-emerald-300/30 bg-emerald-900/50 px-4 py-2.5 text-xs font-semibold text-white">تهيئة بيانات تجريبية</button>' : ""}
                <button onclick="__purge()" class="rounded-xl bg-[#E5B84B] px-5 py-2.5 text-xs font-bold text-[#0B3B35]">تفريغ الكاش وتحديث الموقع</button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              \${[
                ["الأقسام والمنصات", counts.platform, "platform", "إدارة المنصات"],
                ["الكتّاب والمحاضرون", counts.author, "author", "إدارة الكتّاب"],
                ["الكتب والمؤلفات", counts.publication, "publication", "إدارة الكتب"],
                ["الدروس والدورات", counts.lesson, "lesson", "إدارة الدروس"],
                ["استفسارات جديدة", counts.unread, "inquiries", "معالجة الرسائل"],
                ["زيارات الموقع", counts.visits, "appearance", "إدارة المظهر"]
              ].map(([lbl, val, target, cta]) => \`
                <button onclick="__nav('\${target}')" class="rounded-2xl border border-slate-200 bg-white p-4 text-center hover:border-[#0B3B35]">
                  <div class="text-xs text-slate-600">\${lbl}</div>
                  <div class="my-2 font-mono text-2xl font-bold tabular-nums">\${val}</div>
                  <div class="text-xs font-semibold text-[#0B3B35]">\${cta} ←</div>
                </button>
              \`).join("")}
            </div>

            <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div class="rounded-2xl border border-slate-200 bg-white lg:col-span-6">
                <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 class="text-sm font-bold text-slate-900">أحدث الاستفسارات الواردة</h2>
                  <button onclick="__nav('inquiries')" class="text-xs text-slate-500 hover:text-[#0B3B35]">عرض الكل ←</button>
                </div>
                <div class="divide-y divide-slate-100 p-2">
                  \${state.inquiries.length === 0 ? '<div class="py-10 text-center text-sm text-slate-400">لا توجد رسائل واردة حالياً.</div>' : state.inquiries.slice(0, 4).map(inq => \`
                    <div class="px-4 py-3">
                      <div class="text-sm font-semibold text-slate-900">\${esc(inq.subject)}</div>
                      <div class="text-xs text-slate-500">\${esc(inq.senderName)} · \${esc(inq.message)}</div>
                    </div>
                  \`).join("")}
                </div>
              </div>

              <div class="rounded-2xl border border-slate-200 bg-white lg:col-span-6">
                <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 class="text-sm font-bold text-slate-900">سجل النشاطات والعمليات الرقابية (Audit Log)</h2>
                  <button onclick="__nav('audit')" class="text-xs text-slate-500 hover:text-[#0B3B35]">عرض السجل ←</button>
                </div>
                <div class="divide-y divide-slate-100 p-2">
                  \${state.auditLogs.length === 0 ? '<div class="py-10 text-center text-sm text-slate-400">لم يتم تسجيل عمليات إدارية بعد.</div>' : state.auditLogs.slice(0, 4).map(log => \`
                    <div class="px-4 py-3">
                      <div class="text-sm font-semibold text-slate-900">[\${esc(log.actionType)}] \${esc(log.title)}</div>
                      <div class="text-xs text-slate-500">\${esc(log.targetSection)} \${log.details ? "· " + esc(log.details) : ""}</div>
                    </div>
                  \`).join("")}
                </div>
              </div>
            </div>
          </div>\`;
      }

      if (["platform", "author", "publication", "lesson", "media"].includes(state.section)) {
        const list = state.entries.filter(x => x.entryKind === state.section);
        return \`
          <div class="space-y-6">
            <form onsubmit="__addEntry(event)" class="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-5">
              <input name="title" required placeholder="العنوان" class="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input name="slug" placeholder="Slug إنجليزي (اختياري)" dir="ltr" class="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              <input name="subtitle" placeholder="التفاصيل الفرعية" class="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input name="category" placeholder="التصنيف" class="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <button type="submit" class="rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white">إضافة سجل</button>
              <textarea name="summary" rows="2" placeholder="الملخص..." class="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-5"></textarea>
            </form>
            <div class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              \${list.length === 0 ? '<div class="p-8 text-center text-sm text-slate-500">لا توجد عناصر مسجلة في هذا القسم.</div>' : list.map(item => \`
                <div class="flex items-center justify-between gap-4 p-4">
                  <div>
                    <div class="font-semibold text-sm">\${esc(item.title)}</div>
                    <div class="text-xs text-slate-500">\${esc(item.category)} \${item.subtitle ? "· " + esc(item.subtitle) : ""}</div>
                  </div>
                  <button data-id="\${esc(item.id)}" data-title="\${esc(item.title)}" onclick="__deleteEntry(this.dataset.id, this.dataset.title)" class="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600">حذف</button>
                </div>
              \`).join("")}
            </div>
          </div>\`;
      }

      if (state.section === "menus") {
        return \`
          <div class="space-y-5">
            <form onsubmit="__addMenu(event)" class="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              <input name="label" required placeholder="اسم الرابط" class="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input name="href" required placeholder="#section or https://..." dir="ltr" class="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              <input name="sortOrder" type="number" value="1" class="w-24 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              <button type="submit" class="rounded-xl bg-[#0B3B35] px-5 py-2 text-xs font-semibold text-white">إضافة رابط</button>
            </form>
            <div class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              \${state.menus.length === 0 ? '<div class="p-8 text-center text-sm text-slate-500">لا توجد روابط مضافة.</div>' : state.menus.map(m => \`
                <div class="flex items-center justify-between p-4 text-sm">
                  <div><strong>\${esc(m.label)}</strong> <span dir="ltr" class="font-mono text-xs text-slate-500">\${esc(m.href)}</span></div>
                  <button data-id="\${esc(m.id)}" data-title="\${esc(m.label)}" onclick="__deleteMenu(this.dataset.id, this.dataset.title)" class="text-xs text-red-600">حذف</button>
                </div>
              \`).join("")}
            </div>
          </div>\`;
      }

      if (state.section === "appearance") {
        return \`
          <form onsubmit="__saveSettings(event)" class="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 class="text-base font-bold">هوية الموقع والنصوص الرئيسية</h2>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <input name="siteName" value="\${esc(s.siteName || "بوابة المحتوى والمعرفة")}" placeholder="اسم المنصة" class="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input name="visitsCount" type="number" value="\${esc(s.visitsCount || 0)}" placeholder="عداد الزيارات" class="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
              <input name="siteTagline" value="\${esc(s.siteTagline || "")}" placeholder="الوصف المختصر" class="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2" />
              <input name="heroTitle" value="\${esc(s.heroTitle || "")}" placeholder="العنوان الترحيبي الرئيسي" class="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2" />
              <textarea name="heroSubtitle" rows="3" placeholder="النص التعريفي" class="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2">\${esc(s.heroSubtitle || "")}</textarea>
              <input name="websiteUrl" dir="ltr" value="\${esc(s.websiteUrl || "")}" placeholder="https://mohtedaei.github.io/..." class="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm md:col-span-2" />
            </div>
            <label class="flex items-center gap-2 text-xs font-medium">
              <input name="maintenanceMode" type="checkbox" \${s.maintenanceMode ? "checked" : ""} /> تفعيل وضع الصيانة
            </label>
            <button type="submit" class="rounded-xl bg-[#0B3B35] px-6 py-2.5 text-sm font-semibold text-white">حفظ المظهر والإعدادات</button>
          </form>\`;
      }

      if (state.section === "inquiries") {
        return \`<div class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          \${state.inquiries.length === 0 ? '<div class="p-8 text-center text-sm text-slate-500">لا توجد استفسارات واردة.</div>' : state.inquiries.map(i => \`
            <div class="p-5">
              <div class="font-semibold text-sm">\${esc(i.subject)}</div>
              <div class="text-xs text-slate-500 mt-1">\${esc(i.senderName)} · \${esc(i.senderEmail)}</div>
              <p class="text-sm text-slate-700 mt-2">\${esc(i.message)}</p>
            </div>
          \`).join("")}
        </div>\`;
      }

      return \`<div class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        \${state.auditLogs.length === 0 ? '<div class="p-8 text-center text-sm text-slate-500">لا توجد نشاطات مسجلة بعد.</div>' : state.auditLogs.map(l => \`
          <div class="flex items-center justify-between p-4 text-sm">
            <div><span class="font-semibold text-[#0B3B35]">[\${esc(l.actionType)}]</span> \${esc(l.title)} <span class="text-xs text-slate-500">· \${esc(l.targetSection)}</span></div>
            <span class="font-mono text-xs text-slate-400">\${esc(l.actorEmail)}</span>
          </div>
        \`).join("")}
      </div>\`;
    }

    function renderSidebarInner() {
      const s = state.settings || {};
      return \`
        <div>
          <div class="mb-4 border-b border-emerald-900 pb-4">
            <div class="font-display font-bold text-base">لوحة الإدارة الذكية</div>
            <div class="text-xs text-[#E5B84B]">\${esc(s.siteName || "بوابة إدارة المحتوى")}</div>
          </div>
          <nav class="space-y-3">
            \${NAV_GROUPS.map(g => \`
              <div class="space-y-1">
                \${g.heading ? '<div class="px-3 pt-1 text-[11px] font-semibold text-emerald-300/70">' + g.heading + '</div>' : ""}
                \${g.items.map(sec => \`
                  <button onclick="__nav('\${sec.id}')" class="w-full text-right rounded-xl px-3.5 py-2 text-sm \${state.section === sec.id ? "bg-[#E5B84B] font-bold text-[#0C3B35]" : "text-emerald-100/90 hover:bg-white/10"}">
                    \${sec.label}
                  </button>
                \`).join("")}
              </div>
            \`).join("")}
          </nav>
        </div>
        <button onclick="__doSignOut()" class="mt-6 w-full rounded-xl border border-emerald-800 py-2 text-xs text-emerald-100 hover:bg-emerald-900/60">تسجيل الخروج</button>\`;
    }

    function render() {
      const root = document.getElementById("app");
      if (!state.authReady) {
        root.innerHTML = '<div class="flex min-h-screen items-center justify-center text-sm text-slate-600">جاري التحقق من الجلسة...</div>';
        return;
      }

      if (!state.user) {
        root.innerHTML = \`
          <div class="flex min-h-screen items-center justify-center p-6">
            <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8">
              <h1 class="text-2xl font-bold text-[#0C3B35]">لوحة الإدارة الذكية</h1>
              <p class="mt-2 text-sm text-slate-600">منصة مركزية مستقلة لإدارة الأقسام والمحتوى والكتّاب والدروس والقوائم.</p>
              \${state.authError ? '<div class="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">' + esc(state.authError) + '</div>' : ""}
              <button onclick="__doSignIn()" \${state.signingIn ? "disabled" : ""} class="mt-6 w-full rounded-xl bg-[#0C3B35] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
                \${state.signingIn ? "جاري فتح نافذة تسجيل الدخول..." : "تسجيل الدخول بحساب المشرف (Google)"}
              </button>
            </div>
          </div>\`;
        return;
      }

      if (!state.role) {
        root.innerHTML = \`
          <div class="flex min-h-screen items-center justify-center p-6">
            <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8">
              <h1 class="text-lg font-bold">الحساب غير مصرح له</h1>
              <p class="mt-2 text-xs text-slate-600">\${esc(state.user.email)}</p>
              <button onclick="__doSignOut()" class="mt-5 w-full rounded-xl border border-slate-300 px-4 py-2 text-sm">تسجيل الخروج</button>
            </div>
          </div>\`;
        return;
      }

      const s = state.settings || {};
      const previewHref = (s.websiteUrl && s.websiteUrl.trim()) || "./public/site/index.html";

      root.innerHTML = \`
        <div class="flex min-h-screen">
          <aside class="hidden lg:flex w-64 shrink-0 bg-[#0C3B35] p-4 text-white flex-col justify-between">
            \${renderSidebarInner()}
          </aside>
          \${state.mobileMenu ? '<div class="fixed inset-0 z-50 flex lg:hidden"><div class="w-64 bg-[#0C3B35] p-4 text-white flex flex-col justify-between overflow-y-auto">' + renderSidebarInner() + '</div><button onclick="__toggleMobile()" class="flex-1 bg-slate-950/60"></button></div>' : ""}
          <div class="flex-1 flex flex-col min-w-0">
            <header class="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 lg:px-8">
              <div class="flex items-center gap-3">
                <button onclick="__toggleMobile()" class="lg:hidden rounded-xl border border-slate-200 px-3 py-1.5 text-xs">القائمة</button>
                <a href="\${esc(previewHref)}" target="_blank" rel="noopener noreferrer" class="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#0C3B35]">معاينة الموقع الرئيسي</a>
                <span class="hidden sm:inline text-xs font-semibold text-slate-700">\${esc(s.siteName || "بوابة إدارة المحتوى")}</span>
              </div>
              <div class="flex items-center gap-2">
                <button onclick="__refresh()" class="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700">تحديث</button>
                <button onclick="__purge()" class="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">تفريغ الكاش</button>
              </div>
            </header>
            <main class="p-5 lg:p-8 max-w-7xl w-full mx-auto">
              \${state.statusMsg ? '<div class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">' + esc(state.statusMsg) + '</div>' : ""}
              \${renderMain()}
            </main>
          </div>
        </div>\`;
    }

    render();
  </script>
</body>
</html>
`;
}

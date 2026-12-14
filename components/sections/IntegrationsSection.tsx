'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Copy, Download, ExternalLink, Play, Plus, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import {
  ApiIntegration,
  BLUEPRINT_LIMITS,
  IntegrationPermission,
  clampString,
} from '@/lib/types';
import { EmptyState, TableSkeleton } from '@/components/ui/DataState';
import firebaseConfig from '@/firebase-applet-config.json';

interface IntegrationsSectionProps {
  integrations: ApiIntegration[];
  loading: boolean;
  uid: string;
  actorEmail: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
}

const emptySubscribe = () => () => {};

export function IntegrationsSection({
  integrations,
  loading,
  uid,
  actorEmail,
  canWrite,
  onRefresh,
}: IntegrationsSectionProps) {
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => 'https://your-dashboard-url.com'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<'html' | 'fetch' | 'react' | 'firebase'>('html');
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: number;
    durationMs: number;
    body: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    originUrl: '',
    webhookUrl: '',
    permissions: ['read:content', 'read:menus', 'read:settings'] as IntegrationPermission[],
  });

  const publicEndpoint = `${origin}/api/v1/public`;
  const entriesEndpoint = `${origin}/api/v1/items`;
  const bridgeUrl = `${origin}/dashboard-bridge.js`;

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadExternalIndexHtm = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>الواجهة الأمامية المرتبطة بلوحة الإدارة</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.65; }
    .container { max-width: 1140px; margin: 0 auto; padding: 0 24px; }
    header { background: #0c3b35; color: #ffffff; padding: 16px 0; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
    .brand { font-size: 18px; font-weight: 700; }
    .nav-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .cms-nav-link { color: #d1fae5; text-decoration: none; font-size: 14px; }
    .cms-nav-link:hover { color: #e5b84b; }
    .maintenance { display: none; background: #fef3c7; color: #92400e; border-bottom: 1px solid #fde68a; padding: 10px 24px; font-size: 13px; text-align: center; }
    .hero { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; margin-top: 28px; padding: 36px 32px; }
    .hero h1 { margin: 0 0 10px; font-size: 28px; font-weight: 700; color: #0c3b35; }
    .hero p { margin: 0; color: #475569; max-width: 680px; }
    .section-title { margin: 32px 0 16px; font-size: 18px; font-weight: 700; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 16px; padding-bottom: 48px; }
    .cms-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 8px; }
    .cms-meta { font-size: 12px; color: #0f766e; font-weight: 600; }
    .cms-title { margin: 0; font-size: 16px; font-weight: 700; }
    .cms-subtitle { font-size: 13px; color: #b45309; font-weight: 500; }
    .cms-desc { margin: 0; font-size: 13px; color: #475569; }
    .cms-empty { color: #64748b; font-size: 14px; }
  </style>
</head>
<body>
  <div class="maintenance" data-cms="maintenanceBanner">
    الموقع حالياً في وضع الصيانة المجدولة.
  </div>
  <header>
    <div class="container header-inner">
      <div class="brand" data-cms="siteName">جاري التحميل...</div>
      <nav class="nav-links" data-cms="menus"></nav>
    </div>
  </header>
  <main class="container">
    <section class="hero" id="hero">
      <h1 data-cms="heroTitle">جاري الاتصال بلوحة الإدارة...</h1>
      <p data-cms="heroSubtitle"></p>
    </section>
    <h2 class="section-title">المحتوى والمنشورات</h2>
    <section class="grid" id="publications" data-cms="items">
      <p class="cms-empty">جاري جلب المحتوى المنشور...</p>
    </section>
  </main>
  <script src="${bridgeUrl}" data-api="${origin}"></script>
</body>
</html>
`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index.htm';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const runLiveEndpointTest = async (url: string) => {
    setTestLoading(true);
    const start = performance.now();
    try {
      const res = await fetch(url);
      const data = await res.json();
      const durationMs = Math.round(performance.now() - start);
      setTestResult({
        status: res.status,
        durationMs,
        body: JSON.stringify(data, null, 2),
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      setTestResult({
        status: 500,
        durationMs,
        body: err instanceof Error ? err.message : 'Request failed',
      });
    } finally {
      setTestLoading(false);
    }
  };

  const handleCreateIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const name = clampString(form.name, BLUEPRINT_LIMITS.integrationName.max);
    const originUrl = clampString(form.originUrl, BLUEPRINT_LIMITS.originUrl.max);
    const webhookUrl = clampString(form.webhookUrl, BLUEPRINT_LIMITS.webhookUrl.max);
    if (!name || !originUrl || form.permissions.length === 0) return;

    const randomPrefix = `pk_live_${Math.random().toString(36).slice(2, 10)}`;
    setSaving(true);
    try {
      await addDoc(collection(db, 'integrations'), {
        name,
        originUrl,
        keyPrefix: randomPrefix,
        webhookUrl,
        permissions: form.permissions.slice(0, 5),
        active: true,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'create',
        targetSection: 'بوابة الربط (API)',
        title: `إضافة ربط موقع: ${name}`,
        details: originUrl,
        actorEmail,
        ownerId: uid,
      });
      setModalOpen(false);
      setForm({
        name: '',
        originUrl: '',
        webhookUrl: '',
        permissions: ['read:content', 'read:menus', 'read:settings'],
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'integrations');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: ApiIntegration) => {
    if (!canWrite) return;
    try {
      await updateDoc(doc(db, 'integrations', item.id), {
        active: !item.active,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'update',
        targetSection: 'بوابة الربط (API)',
        title: item.active ? `تعطيل ربط: ${item.name}` : `تفعيل ربط: ${item.name}`,
        details: item.originUrl,
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `integrations/${item.id}`);
    }
  };

  const handleDelete = async (item: ApiIntegration) => {
    if (!canWrite) return;
    try {
      await deleteDoc(doc(db, 'integrations', item.id));
      await recordAuditLog({
        actionType: 'delete',
        targetSection: 'بوابة الربط (API)',
        title: `حذف ربط: ${item.name}`,
        details: item.originUrl,
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `integrations/${item.id}`);
    }
  };

  const snippets = {
    html: `<!-- أضف هذا السطر داخل ملف index.htm الخارجي قبل إغلاق </body> -->
<script src="${bridgeUrl}" data-api="${origin}"></script>

<!-- ثم أضف سمات الربط data-cms للعناصر داخل index.htm -->
<nav data-cms="menus"></nav>
<h1 data-cms="heroTitle"></h1>
<p data-cms="heroSubtitle"></p>
<div data-cms="items"></div>`,
    fetch: `// جلب إعدادات الموقع والقوائم والمحتوى المنشور مباشرة في الواجهة الأمامية
const response = await fetch('${publicEndpoint}');
const { site, menus, entries, count } = await response.json();

console.log(site.siteName, menus, entries);`,
    react: `// مكون React / Next.js لجلب المحتوى والقوائم من لوحة الإدارة
import { useEffect, useState } from 'react';

export function useDashboardData() {
  const [data, setData] = useState({ site: null, menus: [], entries: [] });

  useEffect(() => {
    fetch('${publicEndpoint}')
      .then((res) => res.json())
      .then((payload) => setData(payload));
  }, []);

  return data;
}`,
    firebase: `// أو الاتصال المباشر بقاعدة بيانات Firestore عبر SDK من واجهتك الأمامية
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';

const app = initializeApp({
  projectId: '${firebaseConfig.projectId}',
  apiKey: '${firebaseConfig.apiKey}',
  appId: '${firebaseConfig.appId}',
});

const db = getFirestore(app, '${firebaseConfig.firestoreDatabaseId}');
const q = query(collection(db, 'content_entries'), where('status', '==', 'published'));
const snap = await getDocs(q);`,
  };

  return (
    <div className="space-y-6">
      {/* External index.htm & Bridge File */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            ربط ملف <span dir="ltr" className="font-mono">index.htm</span> الخارجي
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            يمكنك تحميل ملف <span dir="ltr" className="font-mono">index.htm</span> خارجي جاهز للعمل مباشرة أو تضمين ملف الجسر البرمجي{' '}
            <span dir="ltr" className="font-mono">dashboard-bridge.js</span> داخل ملفك الحالي.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={downloadExternalIndexHtm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#092E29] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            تحميل ملف index.htm خارجي
          </button>
          <a
            href="/site/index.htm"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            معاينة /site/index.htm
          </a>
        </div>
      </div>

      {/* Live Endpoints & Tester */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            نقاط الاتصال البرمجية المباشرة (REST API)
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            استخدم هذه الروابط في الواجهة الأمامية لموقعك لجلب إعدادات الموقع والقوائم والمحتوى المنشور بشكل فوري ومفعل مع CORS.
          </p>

          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  بيانات الموقع الشاملة (الإعدادات + القوائم + المحتوى المنشور)
                </span>
                <span className="font-mono text-xs font-semibold text-[#0B3B35] dark:text-emerald-400">GET</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950">
                <code dir="ltr" className="truncate font-mono text-xs text-slate-800 dark:text-slate-200">
                  {publicEndpoint}
                </code>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText('pub', publicEndpoint)}
                    className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    title="نسخ الرابط"
                  >
                    {copiedId === 'pub' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => runLiveEndpointTest('/api/v1/public')}
                    disabled={testLoading}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B3B35] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#092E29] disabled:opacity-60"
                  >
                    <Play className="h-3 w-3" />
                    اختبار
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  قائمة السجلات والمحتوى المنشور (مع دعم الفلترة حسب النوع والتصنيف)
                </span>
                <span className="font-mono text-xs font-semibold text-[#0B3B35] dark:text-emerald-400">GET</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950">
                <code dir="ltr" className="truncate font-mono text-xs text-slate-800 dark:text-slate-200">
                  {entriesEndpoint}
                </code>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText('entries', entriesEndpoint)}
                    className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    title="نسخ الرابط"
                  >
                    {copiedId === 'entries' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => runLiveEndpointTest('/api/v1/items')}
                    disabled={testLoading}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B3B35] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#092E29] disabled:opacity-60"
                  >
                    <Play className="h-3 w-3" />
                    اختبار
                  </button>
                </div>
              </div>
            </div>
          </div>

          {testResult && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">نتيجة الاختبار المباشر</span>
                <span dir="ltr" className="font-mono text-slate-600 tabular-nums dark:text-slate-400">
                  HTTP {testResult.status} · {testResult.durationMs}ms
                </span>
              </div>
              <pre
                dir="ltr"
                className="mt-2 max-h-52 overflow-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200"
              >
                {testResult.body}
              </pre>
            </div>
          )}
        </div>

        {/* Copy-Ready Integration Snippets */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              كود الربط الجاهز للواجهة الأمامية
            </h2>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'html', label: 'index.htm' },
                  { id: 'fetch', label: 'Fetch JS' },
                  { id: 'react', label: 'React Hook' },
                  { id: 'firebase', label: 'Firestore SDK' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSnippetTab(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    snippetTab === tab.id
                      ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-4 rounded-xl border border-slate-200 bg-slate-950 p-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => copyText('snippet', snippets[snippetTab])}
              className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
            >
              {copiedId === 'snippet' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === 'snippet' ? 'تم النسخ' : 'نسخ الكود'}
            </button>
            <pre
              dir="ltr"
              className="mt-6 max-h-72 overflow-auto font-mono text-xs leading-relaxed text-slate-100"
            >
              {snippets[snippetTab]}
            </pre>
          </div>
        </div>
      </div>

      {/* Connected Origins & Keys Registry */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              سجل المواقع المرتبطة ومفاتيح التكامل
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              إدارة نطاقات الواجهة الأمامية المصرح لها بالربط وروابط التحديث التلقائي (Webhook).
            </p>
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#092E29] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              ربط واجهة موقع جديدة
            </button>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={3} cols={5} />
        ) : integrations.length === 0 ? (
          <EmptyState
            title="لم يتم تسجيل نطاقات ربط بعد"
            description="أضف رابط الواجهة الأمامية لموقعك لتوثيق مفاتيح الربط وإعدادات التحديث التلقائي (Webhook)."
            actionLabel={canWrite ? 'إضافة ربط جديد' : undefined}
            onAction={canWrite ? () => setModalOpen(true) : undefined}
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">التطبيق / الواجهة</th>
                  <th className="px-5 py-3 font-medium">النطاق (Origin)</th>
                  <th className="px-5 py-3 font-medium">معرف المفتاح</th>
                  <th className="px-5 py-3 font-medium">الصلاحيات</th>
                  <th className="px-5 py-3 font-medium">الحالة</th>
                  {canWrite && <th className="px-5 py-3 text-left font-medium">إدارة</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {integrations.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {item.name}
                    </td>
                    <td dir="ltr" className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                      {item.originUrl}
                    </td>
                    <td dir="ltr" className="px-5 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300">
                      {item.keyPrefix}••••
                    </td>
                    <td dir="ltr" className="px-5 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {item.permissions.join(' · ')}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">
                      <span className={item.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>
                        {item.active ? 'مفعل' : 'متوقف'}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => toggleActive(item)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            {item.active ? 'تعطيل' : 'تفعيل'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            aria-label="حذف"
                            className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                إضافة ربط واجهة أمامية
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateIntegration} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  اسم الواجهة / الموقع
                </label>
                <input
                  type="text"
                  required
                  placeholder="الواجهة الرئيسية للموقع"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  رابط الموقع الأمامي (Origin URL)
                </label>
                <input
                  type="url"
                  required
                  dir="ltr"
                  placeholder="https://my-site.com"
                  value={form.originUrl}
                  onChange={(e) => setForm({ ...form, originUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  رابط التحديث التلقائي Webhook (اختياري)
                </label>
                <input
                  type="url"
                  dir="ltr"
                  placeholder="https://my-site.com/api/revalidate"
                  value={form.webhookUrl}
                  onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0B3B35] px-5 py-2 text-xs font-semibold text-white hover:bg-[#092E29] disabled:opacity-60"
                >
                  {saving ? 'جاري الإنشاء...' : 'حفظ الاتصال'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

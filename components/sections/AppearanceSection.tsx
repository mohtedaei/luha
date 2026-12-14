'use client';

import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Star } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import {
  BLUEPRINT_LIMITS,
  ContentEntry,
  PrivateSiteSettings,
  PublicSiteSettings,
  clampString,
} from '@/lib/types';

interface AppearanceSectionProps {
  publicSettings: PublicSiteSettings | null;
  privateSettings: PrivateSiteSettings | null;
  entries: ContentEntry[];
  uid: string;
  actorEmail: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
}

export function AppearanceSection({
  publicSettings,
  privateSettings,
  entries,
  uid,
  actorEmail,
  canWrite,
  onRefresh,
}: AppearanceSectionProps) {
  const [siteName, setSiteName] = useState(publicSettings?.siteName ?? 'بوابة المحتوى والمعرفة');
  const [siteTagline, setSiteTagline] = useState(publicSettings?.siteTagline ?? '');
  const [heroTitle, setHeroTitle] = useState(publicSettings?.heroTitle ?? '');
  const [heroSubtitle, setHeroSubtitle] = useState(publicSettings?.heroSubtitle ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(publicSettings?.websiteUrl ?? '');
  const [visitsCount, setVisitsCount] = useState(String(publicSettings?.visitsCount ?? 0));
  const [maintenanceMode, setMaintenanceMode] = useState(
    publicSettings?.maintenanceMode ?? false
  );

  const [supportEmail, setSupportEmail] = useState(
    privateSettings?.supportEmail ?? 'editorial@example.com'
  );
  const [alertEmail, setAlertEmail] = useState(
    privateSettings?.alertEmail ?? 'admin@example.com'
  );
  const [inquiryNotifications, setInquiryNotifications] = useState(
    privateSettings?.inquiryNotifications ?? true
  );

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const featuredEntries = entries.filter((e) => e.featured);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    setSaving(true);
    setSavedBanner(false);

    try {
      await setDoc(
        doc(db, 'public_settings', 'main'),
        {
          siteName: clampString(siteName || 'بوابة المحتوى والمعرفة', BLUEPRINT_LIMITS.siteName.max),
          siteTagline: clampString(siteTagline, BLUEPRINT_LIMITS.siteTagline.max),
          heroTitle: clampString(heroTitle, BLUEPRINT_LIMITS.heroTitle.max),
          heroSubtitle: clampString(heroSubtitle, BLUEPRINT_LIMITS.heroSubtitle.max),
          websiteUrl: clampString(websiteUrl, BLUEPRINT_LIMITS.websiteUrl.max),
          cacheVersion: publicSettings?.cacheVersion ?? 1,
          visitsCount: Math.max(0, Math.min(100000000, Math.floor(Number(visitsCount) || 0))),
          maintenanceMode: Boolean(maintenanceMode),
          ownerId: publicSettings?.ownerId || uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'private_settings', 'main'),
        {
          supportEmail: clampString(supportEmail || 'editorial@example.com', BLUEPRINT_LIMITS.email.max),
          alertEmail: clampString(alertEmail || 'admin@example.com', BLUEPRINT_LIMITS.email.max),
          inquiryNotifications: Boolean(inquiryNotifications),
          ownerId: privateSettings?.ownerId || uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await recordAuditLog({
        actionType: 'update',
        targetSection: 'المظهر والعناصر المميزة',
        title: 'تحديث المظهر والصور المميزة',
        details: 'تم تحديث النصوص الرئيسية وإعدادات الظهور للموقع.',
        actorEmail,
        ownerId: uid,
      });

      setSavedBanner(true);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'public_settings/main');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Check className="h-4 w-4" />
          تم حفظ المظهر وإعدادات الواجهة الرئيسية بنجاح.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              هوية الموقع والنصوص الرئيسية
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              تُعرض هذه الإعدادات مباشرة في الواجهة الأمامية عبر نقطة الربط البرمجي.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                اسم المنصة / الموقع
              </label>
              <input
                type="text"
                required
                disabled={!canWrite}
                maxLength={BLUEPRINT_LIMITS.siteName.max}
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                عداد الزيارات المسجل
              </label>
              <input
                type="number"
                min={0}
                disabled={!canWrite}
                value={visitsCount}
                onChange={(e) => setVisitsCount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              الوصف المختصر في الترويسة
            </label>
            <input
              type="text"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.siteTagline.max}
              value={siteTagline}
              onChange={(e) => setSiteTagline(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              العنوان الترحيبي الرئيسي (Hero Title)
            </label>
            <input
              type="text"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.heroTitle.max}
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              النص التعريفي في الواجهة الرئيسية
            </label>
            <textarea
              rows={3}
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.heroSubtitle.max}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              رابط الواجهة الأمامية للمعاينة
            </label>
            <input
              type="url"
              dir="ltr"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.websiteUrl.max}
              placeholder="https://example.com"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="h-4 w-4 accent-[#0B3B35]"
            />
            تفعيل شريط وضع الصيانة في الواجهة الأمامية
          </label>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Featured Items Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" fill="currentColor" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                العناصر المميزة حالياً ({featuredEntries.length})
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              يمكنك تمييز أو إلغاء تمييز أي كتاب أو درس أو منصة من أيقونة النجمة في جداول المحتوى.
            </p>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {featuredEntries.length === 0 ? (
                <p className="py-3 text-xs text-slate-400">لا توجد عناصر مميزة حالياً.</p>
              ) : (
                featuredEntries.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.title}
                    </span>
                    <span className="text-slate-500">{item.category}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Private Operational Settings */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              بريد التحرير والتنبيهات
            </h2>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                بريد هيئة التحرير والدعم
              </label>
              <input
                type="email"
                required
                dir="ltr"
                disabled={!canWrite}
                maxLength={BLUEPRINT_LIMITS.email.max}
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                بريد تنبيهات الاستفسارات
              </label>
              <input
                type="email"
                required
                dir="ltr"
                disabled={!canWrite}
                maxLength={BLUEPRINT_LIMITS.email.max}
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                disabled={!canWrite}
                checked={inquiryNotifications}
                onChange={(e) => setInquiryNotifications(e.target.checked)}
                className="h-4 w-4 accent-[#0B3B35]"
              />
              تفعيل إشعارات الرسائل والاستفسارات الجديدة
            </label>

            {canWrite && (
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-[#0B3B35] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#092E29] disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ المظهر والإعدادات'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}

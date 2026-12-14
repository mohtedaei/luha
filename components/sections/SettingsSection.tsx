'use client';

import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import {
  BLUEPRINT_LIMITS,
  PrivateSiteSettings,
  PublicSiteSettings,
  clampString,
} from '@/lib/types';

interface SettingsSectionProps {
  publicSettings: PublicSiteSettings | null;
  privateSettings: PrivateSiteSettings | null;
  uid: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
}

export function SettingsSection({
  publicSettings,
  privateSettings,
  uid,
  canWrite,
  onRefresh,
}: SettingsSectionProps) {
  const [siteName, setSiteName] = useState(publicSettings?.siteName ?? 'موقعي الإلكتروني');
  const [siteTagline, setSiteTagline] = useState(publicSettings?.siteTagline ?? '');
  const [heroTitle, setHeroTitle] = useState(publicSettings?.heroTitle ?? '');
  const [heroSubtitle, setHeroSubtitle] = useState(publicSettings?.heroSubtitle ?? '');
  const [currency, setCurrency] = useState(publicSettings?.currency ?? 'SAR');
  const [websiteUrl, setWebsiteUrl] = useState(publicSettings?.websiteUrl ?? '');
  const [maintenanceMode, setMaintenanceMode] = useState(
    publicSettings?.maintenanceMode ?? false
  );

  const [supportEmail, setSupportEmail] = useState(
    privateSettings?.supportEmail ?? 'support@example.com'
  );
  const [alertEmail, setAlertEmail] = useState(
    privateSettings?.alertEmail ?? 'alerts@example.com'
  );
  const [orderNotifications, setOrderNotifications] = useState(
    privateSettings?.orderNotifications ?? true
  );

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    setSaving(true);
    setSavedBanner(false);

    const safeSiteName = clampString(siteName || 'موقعي الإلكتروني', BLUEPRINT_LIMITS.siteName.max);
    const safeTagline = clampString(siteTagline, BLUEPRINT_LIMITS.siteTagline.max);
    const safeHeroTitle = clampString(heroTitle, BLUEPRINT_LIMITS.heroTitle.max);
    const safeHeroSubtitle = clampString(heroSubtitle, BLUEPRINT_LIMITS.heroSubtitle.max);
    const safeCurrency = clampString(currency || 'SAR', BLUEPRINT_LIMITS.currency.max);
    const safeWebsiteUrl = clampString(websiteUrl, BLUEPRINT_LIMITS.websiteUrl.max);

    const safeSupportEmail = clampString(
      supportEmail || 'support@example.com',
      BLUEPRINT_LIMITS.email.max
    );
    const safeAlertEmail = clampString(
      alertEmail || 'alerts@example.com',
      BLUEPRINT_LIMITS.email.max
    );

    try {
      await setDoc(
        doc(db, 'public_settings', 'main'),
        {
          siteName: safeSiteName,
          siteTagline: safeTagline,
          heroTitle: safeHeroTitle,
          heroSubtitle: safeHeroSubtitle,
          currency: safeCurrency,
          websiteUrl: safeWebsiteUrl,
          maintenanceMode: Boolean(maintenanceMode),
          ownerId: publicSettings?.ownerId || uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'private_settings', 'main'),
        {
          supportEmail: safeSupportEmail,
          alertEmail: safeAlertEmail,
          orderNotifications: Boolean(orderNotifications),
          ownerId: privateSettings?.ownerId || uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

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
        <div className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Check className="h-4 w-4" />
          تم حفظ الإعدادات العامة والداخلية بنجاح وتحديث نقطة الـ API.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Public Settings */}
        <div className="space-y-4 border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              إعدادات الواجهة الأمامية للموقع
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              تُرسل هذه البيانات مباشرة عبر نقطة <code dir="ltr" className="font-mono">/api/v1/public</code> لمتجرك أو موقعك.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                اسم الموقع
              </label>
              <input
                type="text"
                required
                disabled={!canWrite}
                maxLength={BLUEPRINT_LIMITS.siteName.max}
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                العملة الافتراضية
              </label>
              <select
                disabled={!canWrite}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="SAR">SAR</option>
                <option value="AED">AED</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="KWD">KWD</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              الوصف التعريفي المختصر
            </label>
            <input
              type="text"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.siteTagline.max}
              value={siteTagline}
              onChange={(e) => setSiteTagline(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              عنوان القسم الرئيسي (Hero Title)
            </label>
            <input
              type="text"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.heroTitle.max}
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              النص الفرعي للقسم الرئيسي
            </label>
            <textarea
              rows={3}
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.heroSubtitle.max}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              رابط الواجهة الأمامية للموقع
            </label>
            <input
              type="url"
              dir="ltr"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.websiteUrl.max}
              placeholder="https://example.com"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            تفعيل وضع الصيانة على واجهة الموقع الأمامية
          </label>
        </div>

        {/* Private Operational Settings */}
        <div className="space-y-4 border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              الإعدادات التشغيلية الداخلية
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              بيانات معزولة لا تظهر للزوار وتُستخدم لإدارة التنبيهات والدعم الفني.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              بريد الدعم الفني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.email.max}
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              بريد تنبيهات الطلبات
            </label>
            <input
              type="email"
              required
              dir="ltr"
              disabled={!canWrite}
              maxLength={BLUEPRINT_LIMITS.email.max}
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={orderNotifications}
              onChange={(e) => setOrderNotifications(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            تفعيل إشعارات الطلبات والرسائل الجديدة
          </label>

          {canWrite && (
            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

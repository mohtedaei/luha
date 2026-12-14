'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  LayoutGrid,
  Library,
  List,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  PenTool,
  Plug,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import { seedSampleDashboardData } from '@/lib/seedData';
import {
  AdminProfile,
  ApiIntegration,
  AuditLogEntry,
  ContactInquiry,
  ContentEntry,
  DashboardSection,
  NavMenuItem,
  PrivateSiteSettings,
  PublicSiteSettings,
} from '@/lib/types';
import { useFirebase } from '@/components/FirebaseProvider';
import { useTheme } from '@/components/ThemeProvider';
import { ADMIN_AVATAR } from '@/components/CatalogAssets';
import { RoleText } from '@/components/ui/DataState';
import { OverviewSection } from '@/components/sections/OverviewSection';
import { ContentEntriesSection } from '@/components/sections/ContentEntriesSection';
import { MenusSection } from '@/components/sections/MenusSection';
import { AppearanceSection } from '@/components/sections/AppearanceSection';
import { InquiriesSection } from '@/components/sections/InquiriesSection';
import { AuditLogSection } from '@/components/sections/AuditLogSection';
import { IntegrationsSection } from '@/components/sections/IntegrationsSection';
import { TeamSection } from '@/components/sections/TeamSection';

interface NavGroup {
  heading?: string;
  items: Array<{
    id: DashboardSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [{ id: 'overview', label: 'الرئيسية والإحصائيات', icon: LayoutGrid }],
  },
  {
    heading: 'إدارة القوائم والمظهر',
    items: [
      { id: 'menus', label: 'القوائم والنصوص الرئيسية', icon: List },
      { id: 'appearance', label: 'المظهر والعناصر المميزة', icon: Palette },
    ],
  },
  {
    heading: 'إدارة المحتوى',
    items: [
      { id: 'platforms', label: 'الأقسام والمنصات', icon: Library },
      { id: 'authors', label: 'الكتّاب والمحاضرون', icon: Users },
      { id: 'publications', label: 'الكتب والمؤلفات', icon: BookOpen },
      { id: 'lessons', label: 'الدروس والدورات', icon: GraduationCap },
      { id: 'media', label: 'مكتبة الصور والوسائط', icon: ImageIcon },
    ],
  },
  {
    heading: 'التواصل والرقابة',
    items: [
      { id: 'inquiries', label: 'الرسائل والاستفسارات', icon: MessageSquare },
      { id: 'audit', label: 'سجل النشاطات والرقابة', icon: ShieldCheck },
      { id: 'integrations', label: 'بوابة الربط (API)', icon: Plug },
      { id: 'team', label: 'فريق الإدارة', icon: Shield },
    ],
  },
];

export function AdminDashboardApp() {
  const {
    user,
    authReady,
    adminRole,
    isAuthorized,
    canWrite,
    isSuperAdmin,
    signingIn,
    authError,
    signIn,
    signOut,
  } = useFirebase();
  const { theme, toggleTheme } = useTheme();

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [purgingCache, setPurgingCache] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const [entries, setEntries] = useState<ContentEntry[]>([]);
  const [menus, setMenus] = useState<NavMenuItem[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [integrations, setIntegrations] = useState<ApiIntegration[]>([]);
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSiteSettings | null>(null);
  const [privateSettings, setPrivateSettings] = useState<PrivateSiteSettings | null>(null);

  const fetchAllData = useCallback(async () => {
    if (!authReady || !isAuthorized) return;
    setLoadingData(true);

    try {
      const [
        entriesSnap,
        menusSnap,
        inquiriesSnap,
        auditSnap,
        integrationsSnap,
        adminsSnap,
        pubSnap,
        privSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'content_entries'), orderBy('updatedAt', 'desc'), limit(150))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'content_entries')
        ),
        getDocs(query(collection(db, 'nav_menus'), orderBy('sortOrder', 'asc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'nav_menus')
        ),
        getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries')
        ),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
        ),
        getDocs(query(collection(db, 'integrations'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'integrations')
        ),
        getDocs(query(collection(db, 'admins'), limit(50))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'admins')
        ),
        getDoc(doc(db, 'public_settings', 'main')).catch((err) =>
          handleFirestoreError(err, OperationType.GET, 'public_settings/main')
        ),
        getDoc(doc(db, 'private_settings', 'main')).catch((err) =>
          handleFirestoreError(err, OperationType.GET, 'private_settings/main')
        ),
      ]);

      setEntries(
        entriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContentEntry, 'id'>) }))
      );
      setMenus(
        menusSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NavMenuItem, 'id'>) }))
      );
      setInquiries(
        inquiriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactInquiry, 'id'>) }))
      );
      setAuditLogs(
        auditSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }))
      );
      setIntegrations(
        integrationsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApiIntegration, 'id'>),
        }))
      );
      setAdmins(
        adminsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminProfile, 'id'>) }))
      );

      if (pubSnap.exists()) {
        setPublicSettings(pubSnap.data() as PublicSiteSettings);
      }
      if (privSnap.exists()) {
        setPrivateSettings(privSnap.data() as PrivateSiteSettings);
      }
    } finally {
      setLoadingData(false);
    }
  }, [authReady, isAuthorized]);

  useEffect(() => {
    if (!authReady || !isAuthorized) return;
    const timer = window.setTimeout(() => {
      void fetchAllData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authReady, isAuthorized, fetchAllData]);

  useEffect(() => {
    if (!authReady || !isAuthorized || !user || !canWrite) return;
    const sessionKey = 'cms_audit_login_uid';
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(sessionKey) !== user.uid) {
      window.sessionStorage.setItem(sessionKey, user.uid);
      void recordAuditLog({
        actionType: 'login',
        targetSection: 'جلسة المشرف',
        title: 'دخول إداري موثق',
        details: 'تسجيل دخول إداري موثق إلى لوحة الإدارة',
        actorEmail: user.email || 'admin@example.com',
        ownerId: user.uid,
      });
    }
  }, [authReady, isAuthorized, user, canWrite]);

  const handleSeedData = async () => {
    if (!user || !canWrite) return;
    setIsSeeding(true);
    try {
      await seedSampleDashboardData(user.uid, user.email || 'admin@example.com');
      await fetchAllData();
    } finally {
      setIsSeeding(false);
    }
  };

  const handlePurgeCache = async () => {
    if (!user || !canWrite) return;
    setPurgingCache(true);
    try {
      const nextVersion = (publicSettings?.cacheVersion ?? 1) + 1;
      await setDoc(
        doc(db, 'public_settings', 'main'),
        {
          siteName: publicSettings?.siteName || 'بوابة المحتوى والمعرفة',
          siteTagline: publicSettings?.siteTagline || '',
          heroTitle: publicSettings?.heroTitle || '',
          heroSubtitle: publicSettings?.heroSubtitle || '',
          websiteUrl: publicSettings?.websiteUrl || '',
          cacheVersion: nextVersion,
          visitsCount: publicSettings?.visitsCount ?? 0,
          maintenanceMode: publicSettings?.maintenanceMode ?? false,
          ownerId: publicSettings?.ownerId || user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await recordAuditLog({
        actionType: 'cache_purge',
        targetSection: 'نظام الكاش والربط',
        title: `تفريغ الكاش وتحديث الموقع (#${nextVersion})`,
        details: 'تم تحديث نسخة البيانات المنشورة للواجهة الأمامية.',
        actorEmail: user.email || 'admin@example.com',
        ownerId: user.uid,
      });
      await fetchAllData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'public_settings/main');
    } finally {
      setPurgingCache(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          جاري التحقق من الجلسة...
        </div>
      </div>
    );
  }

  // Unauthenticated Sign-In Gate
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-slate-50 p-6 dark:bg-slate-950">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تبديل المظهر"
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <main className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl bg-[#0C3B35] text-[#E5B84B]">
            <PenTool className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            لوحة الإدارة الذكية
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            منصة مركزية مستقلة لإدارة الأقسام والمحتوى والكتّاب والدروس والقوائم، وربطها مباشرة مع الواجهة الأمامية للموقع.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signIn}
            disabled={signingIn}
            className="mt-6 w-full rounded-xl bg-[#0C3B35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#092E29] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingIn ? 'جاري فتح نافذة تسجيل الدخول...' : 'تسجيل الدخول بحساب المشرف (Google)'}
          </button>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            الوصول محصور بحسابات المشرفين المصرح لهم فقط.
          </p>
        </main>

        <footer className="text-center text-xs text-slate-500 dark:text-slate-500">
          نظام إدارة المحتوى والربط البرمجي
        </footer>
      </div>
    );
  }

  // Authenticated but not in admin allowlist
  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            الحساب غير مصرح له بالدخول
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            تم تسجيل دخولك بحساب <span dir="ltr" className="font-mono">{user.email}</span>، لكنه غير مدرج ضمن قائمة فريق الإدارة بعد.
          </p>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs text-slate-500 dark:text-slate-400">معرف الحساب (UID) لمشاركته مع المدير العام:</p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <code dir="ltr" className="truncate font-mono text-xs text-slate-800 dark:text-slate-200">
                {user.uid}
              </code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(user.uid);
                  setCopiedUid(true);
                  setTimeout(() => setCopiedUid(false), 1800);
                }}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                {copiedUid ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="mt-6 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            تسجيل الخروج والتبديل لحساب آخر
          </button>
        </div>
      </div>
    );
  }

  const actorEmail = user.email || 'admin@example.com';
  const sitePreviewHref = publicSettings?.websiteUrl?.trim() || '/site/index.htm';
  const portalName = publicSettings?.siteName || 'بوابة إدارة المحتوى';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0C3B35] text-white dark:bg-[#082A25]">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Emerald-Gold Brand Header */}
        <div className="flex items-center justify-between border-b border-emerald-900/80 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5B84B] text-[#0C3B35]">
              <PenTool className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-white">
                لوحة الإدارة الذكية
              </div>
              <div className="truncate text-[11px] font-medium text-[#E5B84B]">
                {portalName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1 text-emerald-200 hover:text-white lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group, idx) => (
            <div key={group.heading || `group-${idx}`} className="space-y-1">
              {group.heading && (
                <div className="px-3 pb-1 pt-1 text-[11px] font-semibold text-emerald-300/65">
                  {group.heading}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#E5B84B] font-bold text-[#0C3B35]'
                        : 'font-medium text-emerald-100/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Admin Identity & Sign-Out */}
      <div className="border-t border-emerald-900/80 p-4">
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-emerald-700/70">
            <Image
              src={ADMIN_AVATAR}
              alt={user.displayName || 'المشرف'}
              fill
              sizes="40px"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {user.displayName || 'مدير النظام'}
            </p>
            <div className="mt-0.5">{adminRole && <RoleText role={adminRole} onDark />}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-700/70 bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-100 transition-colors hover:bg-emerald-900/60"
        >
          <LogOut className="h-3.5 w-3.5" />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar (Right in RTL) */}
      <aside className="hidden w-[264px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[264px]">{SidebarContent}</div>
          <button
            type="button"
            aria-label="إغلاق الخلفية"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-950/60"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar matching screenshot */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8 dark:border-slate-800 dark:bg-slate-900">
          {/* Start (Right in RTL): Preview Main Site + Portal Label */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              aria-label="فتح القائمة"
            >
              <Menu className="h-4 w-4" />
            </button>

            <a
              href={sitePreviewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-semibold text-[#0C3B35] transition-colors hover:bg-emerald-100/80 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5" />
              معاينة الموقع الرئيسي
            </a>

            <div className="hidden items-center gap-1.5 text-xs font-semibold text-slate-700 sm:flex dark:text-slate-300 truncate">
              <GraduationCap className="h-4 w-4 text-[#E5B84B] shrink-0" />
              <span className="truncate">{portalName}</span>
            </div>
          </div>

          {/* End (Left in RTL): Refresh + Purge Cache + Theme Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchAllData()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              تحديث
            </button>

            {canWrite && (
              <button
                type="button"
                onClick={handlePurgeCache}
                disabled={purgingCache}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100/80 disabled:opacity-60 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 whitespace-nowrap shrink-0"
              >
                <Zap className="h-3.5 w-3.5" />
                {purgingCache ? 'جاري التفريغ...' : 'تفريغ الكاش'}
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-5 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'overview' && (
                <OverviewSection
                  loading={loadingData}
                  entries={entries}
                  inquiries={inquiries}
                  auditLogs={auditLogs}
                  siteSettings={publicSettings}
                  canWrite={canWrite}
                  isSeeding={isSeeding}
                  purgingCache={purgingCache}
                  onSeedData={handleSeedData}
                  onPurgeCache={handlePurgeCache}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'menus' && (
                <MenusSection
                  menus={menus}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'appearance' && (
                <AppearanceSection
                  key={`${publicSettings?.siteName ?? 'empty'}-${privateSettings?.supportEmail ?? 'empty'}`}
                  publicSettings={publicSettings}
                  privateSettings={privateSettings}
                  entries={entries}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'platforms' && (
                <ContentEntriesSection
                  kind="platform"
                  entries={entries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'authors' && (
                <ContentEntriesSection
                  kind="author"
                  entries={entries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'publications' && (
                <ContentEntriesSection
                  kind="publication"
                  entries={entries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'lessons' && (
                <ContentEntriesSection
                  kind="lesson"
                  entries={entries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'media' && (
                <ContentEntriesSection
                  kind="media"
                  entries={entries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'inquiries' && (
                <InquiriesSection
                  inquiries={inquiries}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  isSuperAdmin={isSuperAdmin}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'audit' && (
                <AuditLogSection logs={auditLogs} loading={loadingData} />
              )}

              {activeSection === 'integrations' && (
                <IntegrationsSection
                  integrations={integrations}
                  loading={loadingData}
                  uid={user.uid}
                  actorEmail={actorEmail}
                  canWrite={canWrite}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'team' && (
                <TeamSection
                  admins={admins}
                  loading={loadingData}
                  isSuperAdmin={isSuperAdmin}
                  currentUid={user.uid}
                  actorEmail={actorEmail}
                  onRefresh={fetchAllData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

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
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  MessageSquare,
  Users,
  Plug,
  Shield,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Lock,
  Copy,
  Check,
} from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { seedSampleDashboardData } from '@/lib/seedData';
import {
  AdminProfile,
  ApiIntegration,
  CatalogItem,
  ContactInquiry,
  DashboardSection,
  OrderRecord,
  PrivateSiteSettings,
  PublicSiteSettings,
  SiteCustomer,
} from '@/lib/types';
import { useFirebase } from '@/components/FirebaseProvider';
import { useTheme } from '@/components/ThemeProvider';
import { ADMIN_AVATAR } from '@/components/CatalogAssets';
import { RoleText } from '@/components/ui/DataState';
import { OverviewSection } from '@/components/sections/OverviewSection';
import { ItemsSection } from '@/components/sections/ItemsSection';
import { OrdersSection } from '@/components/sections/OrdersSection';
import { InquiriesSection } from '@/components/sections/InquiriesSection';
import { CustomersSection } from '@/components/sections/CustomersSection';
import { IntegrationsSection } from '@/components/sections/IntegrationsSection';
import { TeamSection } from '@/components/sections/TeamSection';
import { SettingsSection } from '@/components/sections/SettingsSection';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'items', label: 'المحتوى والمنتجات', icon: Package },
  { id: 'orders', label: 'الطلبات', icon: ShoppingCart },
  { id: 'inquiries', label: 'الرسائل والاستفسارات', icon: MessageSquare },
  { id: 'customers', label: 'العملاء', icon: Users },
  { id: 'integrations', label: 'بوابة الربط (API)', icon: Plug },
  { id: 'team', label: 'فريق الإدارة', icon: Shield },
  { id: 'settings', label: 'إعدادات الموقع', icon: Settings },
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
  const [copiedUid, setCopiedUid] = useState(false);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [customers, setCustomers] = useState<SiteCustomer[]>([]);
  const [integrations, setIntegrations] = useState<ApiIntegration[]>([]);
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSiteSettings | null>(null);
  const [privateSettings, setPrivateSettings] = useState<PrivateSiteSettings | null>(null);

  const fetchAllData = useCallback(async () => {
    if (!authReady || !isAuthorized) return;
    setLoadingData(true);

    try {
      const [
        itemsSnap,
        ordersSnap,
        inquiriesSnap,
        customersSnap,
        integrationsSnap,
        adminsSnap,
        pubSnap,
        privSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'items'), orderBy('updatedAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'items')
        ),
        getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
        ),
        getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'inquiries')
        ),
        getDocs(query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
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

      setItems(
        itemsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }))
      );
      setOrders(
        ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
      );
      setInquiries(
        inquiriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactInquiry, 'id'>) }))
      );
      setCustomers(
        customersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteCustomer, 'id'>) }))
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

  const handleSeedData = async () => {
    if (!user || !canWrite) return;
    setIsSeeding(true);
    try {
      await seedSampleDashboardData(user.uid);
      await fetchAllData();
    } finally {
      setIsSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="border border-slate-200 bg-white px-8 py-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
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
            className="border border-slate-200 bg-white p-2.5 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <main className="mx-auto w-full max-w-md border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex h-10 w-10 items-center justify-center border border-slate-200 bg-slate-50 text-teal-700 dark:border-slate-800 dark:bg-slate-950 dark:text-teal-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            لوحة التحكم الإدارية المتكاملة
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            منصة مركزية منفصلة لإدارة المحتوى والمنتجات والطلبات والعملاء، وتزويد واجهة موقعك الأمامية بالبيانات عبر بوابة الـ API.
          </p>

          {authError && (
            <div className="mt-4 border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signIn}
            disabled={signingIn}
            className="mt-6 w-full bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingIn ? 'جاري فتح نافذة تسجيل الدخول...' : 'تسجيل الدخول بحساب المشرف (Google)'}
          </button>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            الوصول محصور بحسابات المشرفين المصرح لهم فقط.
          </p>
        </main>

        <footer className="text-center text-xs text-slate-500 dark:text-slate-500">
          نظام إدارة المواقع والربط البرمجي
        </footer>
      </div>
    );
  }

  // Authenticated but not in admin allowlist
  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            الحساب غير مصرح له بالدخول
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            تم تسجيل دخولك بحساب <span dir="ltr" className="font-mono">{user.email}</span>، لكنه غير مدرج ضمن قائمة فريق الإدارة بعد.
          </p>

          <div className="mt-4 border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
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
            className="mt-6 w-full border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            تسجيل الخروج والتبديل لحساب آخر
          </button>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];
  const defaultCurrency = publicSettings?.currency || 'SAR';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <span className="font-display text-base font-bold text-slate-900 whitespace-nowrap dark:text-slate-100">
            مركز التحكم الإداري
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1 text-slate-500 lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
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
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700">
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
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {user.displayName || 'مدير النظام'}
            </p>
            <div className="mt-0.5">{adminRole && <RoleText role={adminRole} />}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="mt-4 flex w-full items-center justify-center gap-2 border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[260px] shrink-0 border-l border-slate-200 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {SidebarContent}
          </div>
          <button
            type="button"
            aria-label="إغلاق الخلفية"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-950/50"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on start, max 1-2 controls on end */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              aria-label="فتح القائمة"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400">لوحة التحكم</span>
              <span aria-hidden="true" className="text-slate-400">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {activeSection !== 'integrations' && (
              <button
                type="button"
                onClick={() => setActiveSection('integrations')}
                className="bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                بوابة الربط (API)
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-5 lg:p-8">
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
                  items={items}
                  orders={orders}
                  inquiries={inquiries}
                  customersCount={customers.length}
                  siteSettings={publicSettings}
                  canWrite={canWrite}
                  isSeeding={isSeeding}
                  onSeedData={handleSeedData}
                  onNavigate={setActiveSection}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'items' && (
                <ItemsSection
                  items={items}
                  loading={loadingData}
                  uid={user.uid}
                  canWrite={canWrite}
                  defaultCurrency={defaultCurrency}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'orders' && (
                <OrdersSection
                  orders={orders}
                  loading={loadingData}
                  uid={user.uid}
                  canWrite={canWrite}
                  isSuperAdmin={isSuperAdmin}
                  defaultCurrency={defaultCurrency}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'inquiries' && (
                <InquiriesSection
                  inquiries={inquiries}
                  loading={loadingData}
                  uid={user.uid}
                  canWrite={canWrite}
                  isSuperAdmin={isSuperAdmin}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'customers' && (
                <CustomersSection
                  customers={customers}
                  loading={loadingData}
                  uid={user.uid}
                  canWrite={canWrite}
                  isSuperAdmin={isSuperAdmin}
                  defaultCurrency={defaultCurrency}
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'integrations' && (
                <IntegrationsSection
                  integrations={integrations}
                  loading={loadingData}
                  uid={user.uid}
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
                  onRefresh={fetchAllData}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsSection
                  key={`${publicSettings?.siteName ?? 'empty'}-${privateSettings?.supportEmail ?? 'empty'}`}
                  publicSettings={publicSettings}
                  privateSettings={privateSettings}
                  uid={user.uid}
                  canWrite={canWrite}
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

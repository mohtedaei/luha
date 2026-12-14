'use client';

import React from 'react';
import { ArrowUpLeft, Database, RefreshCw } from 'lucide-react';
import {
  CatalogItem,
  ContactInquiry,
  DashboardSection,
  OrderRecord,
  PublicSiteSettings,
  formatTimestamp,
} from '@/lib/types';
import { InquiryStatusLabel, ItemStatusLabel, OrderStatusLabel, TableSkeleton } from '@/components/ui/DataState';
import { ItemThumbnail } from '@/components/CatalogAssets';

interface OverviewSectionProps {
  loading: boolean;
  items: CatalogItem[];
  orders: OrderRecord[];
  inquiries: ContactInquiry[];
  customersCount: number;
  siteSettings: PublicSiteSettings | null;
  canWrite: boolean;
  isSeeding: boolean;
  onSeedData: () => Promise<void>;
  onNavigate: (section: DashboardSection) => void;
  onRefresh: () => Promise<void>;
}

export function OverviewSection({
  loading,
  items,
  orders,
  inquiries,
  customersCount,
  siteSettings,
  canWrite,
  isSeeding,
  onSeedData,
  onNavigate,
  onRefresh,
}: OverviewSectionProps) {
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + (Number(o.amount) || 0), 0);

  const publishedCount = items.filter((i) => i.status === 'published').length;
  const activeOrdersCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'processing'
  ).length;
  const unreadInquiriesCount = inquiries.filter((inq) => inq.status === 'unread').length;

  const isDatabaseEmpty = items.length === 0 && orders.length === 0 && inquiries.length === 0;
  const currency = siteSettings?.currency || 'SAR';

  return (
    <div className="space-y-6">
      {/* Contextual Operational Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {siteSettings?.siteName || 'مركز العمليات الإداري'}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{siteSettings?.siteTagline || 'إدارة مركزية للمحتوى والطلبات والربط البرمجي'}</span>
            <span aria-hidden="true">·</span>
            <span>
              وضع الموقع:{' '}
              <strong className="font-medium text-slate-700 dark:text-slate-200">
                {siteSettings?.maintenanceMode ? 'وضع الصيانة' : 'متاح للزوار'}
              </strong>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {isDatabaseEmpty && canWrite && (
            <button
              type="button"
              onClick={onSeedData}
              disabled={isSeeding}
              className="inline-flex items-center gap-2 bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5" />
              {isSeeding ? 'جاري التهيئة...' : 'تهيئة بيانات تجريبية'}
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            تحديث البيانات
          </button>
        </div>
      </div>

      {/* 4-Column Single-Elevation KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">إجمالي المبيعات المعتمدة</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {totalRevenue.toLocaleString('en-US')}{' '}
            <span className="text-xs font-normal text-slate-500">{currency}</span>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            من إجمالي {orders.length} طلب مسجل
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">العناصر المنشورة بالموقع</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {publishedCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            من أصل {items.length} منتج وخدمة ومقال
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">طلبات قيد المتابعة</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {activeOrdersCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            بانتظار التأكيد أو التجهيز
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">رسائل واستفسارات جديدة</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {unreadInquiriesCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            إجمالي قاعدة العملاء: {customersCount}
          </p>
        </div>
      </div>

      {/* Main Split: Recent Orders + Published Catalog */}
      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Orders */}
          <div className="border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">أحدث الطلبات</h2>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 whitespace-nowrap"
              >
                عرض الكل
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </button>
            </div>
            {orders.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد طلبات مسجلة حتى الآن.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3 font-medium">رقم الطلب</th>
                      <th className="px-5 py-3 font-medium">العميل</th>
                      <th className="px-5 py-3 font-medium">الحالة</th>
                      <th className="px-5 py-3 text-left font-medium">القيمة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {orders.slice(0, 5).map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900 tabular-nums dark:text-slate-100">
                          {order.orderNumber}
                        </td>
                        <td className="px-5 py-3">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {order.customerName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {order.itemTitle}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <OrderStatusLabel status={order.status} />
                        </td>
                        <td
                          dir="ltr"
                          className="px-5 py-3 text-left font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100"
                        >
                          {Number(order.amount).toLocaleString('en-US')} {order.currency}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Catalog Items & Inquiries */}
          <div className="space-y-6 lg:col-span-5">
            <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  المحتوى المربوط بالموقع
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('items')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 whitespace-nowrap"
                >
                  إدارة المحتوى
                  <ArrowUpLeft className="h-3.5 w-3.5" />
                </button>
              </div>
              {items.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  لا توجد عناصر مضافة بعد.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {items.slice(0, 3).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ItemThumbnail imageKey={item.imageKey} title={item.title} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.category} · <span className="font-mono tabular-nums">{item.price} {item.currency}</span>
                          </p>
                        </div>
                      </div>
                      <ItemStatusLabel status={item.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  أحدث الرسائل الواردة
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('inquiries')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 whitespace-nowrap"
                >
                  البريد الوارد
                  <ArrowUpLeft className="h-3.5 w-3.5" />
                </button>
              </div>
              {inquiries.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  صندوق الرسائل فارغ.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {inquiries.slice(0, 3).map((inq) => (
                    <div key={inq.id} className="flex items-start justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {inq.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {inq.senderName} · {formatTimestamp(inq.createdAt)}
                        </p>
                      </div>
                      <InquiryStatusLabel status={inq.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

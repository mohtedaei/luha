'use client';

import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import {
  BLUEPRINT_LIMITS,
  CustomerSegment,
  CustomerStatus,
  SiteCustomer,
  clampString,
} from '@/lib/types';
import {
  CustomerStatusLabel,
  EmptyState,
  TableSkeleton,
  formatSegment,
} from '@/components/ui/DataState';

interface CustomersSectionProps {
  customers: SiteCustomer[];
  loading: boolean;
  uid: string;
  canWrite: boolean;
  isSuperAdmin: boolean;
  defaultCurrency: string;
  onRefresh: () => Promise<void>;
}

export function CustomersSection({
  customers,
  loading,
  uid,
  canWrite,
  isSuperAdmin,
  defaultCurrency,
  onRefresh,
}: CustomersSectionProps) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'all' | CustomerSegment>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    segment: 'regular' as CustomerSegment,
    ordersCount: '0',
    totalSpent: '0',
  });

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    });
  }, [customers, search, segmentFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const fullName = clampString(form.fullName, BLUEPRINT_LIMITS.displayName.max);
    const email = clampString(form.email, BLUEPRINT_LIMITS.email.max);
    const ordersCount = Math.max(0, Math.min(100000, Math.floor(Number(form.ordersCount) || 0)));
    const totalSpent = Math.max(0, Math.min(10000000, Number(form.totalSpent) || 0));

    if (!fullName || !email) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'customers'), {
        fullName,
        email,
        segment: form.segment,
        status: 'active',
        ordersCount,
        totalSpent,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      setForm({ fullName: '', email: '', segment: 'regular', ordersCount: '0', totalSpent: '0' });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'customers');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (customer: SiteCustomer) => {
    if (!canWrite) return;
    const nextStatus: CustomerStatus = customer.status === 'active' ? 'blocked' : 'active';
    try {
      await updateDoc(doc(db, 'customers', customer.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${customer.id}`);
    }
  };

  const handleDelete = async (customer: SiteCustomer) => {
    if (!isSuperAdmin) return;
    try {
      await deleteDoc(doc(db, 'customers', customer.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customers/${customer.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم العميل أو البريد..."
              className="w-full border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'vip', label: 'عميل مميز' },
                { id: 'regular', label: 'عميل دائم' },
                { id: 'lead', label: 'عميل محتمل' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegmentFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  segmentFilter === tab.id
                    ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            إضافة عميل
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا يوجد عملاء مسجلون"
          description="أدر قائمة عملاء موقعك وتصنيفاتهم وحالة نشاط حساباتهم من هنا."
          actionLabel={canWrite ? 'إضافة عميل جديد' : undefined}
          onAction={canWrite ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">العميل</th>
                <th className="px-5 py-3 font-medium">التصنيف</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                <th className="px-5 py-3 font-medium">عدد الطلبات</th>
                <th className="px-5 py-3 text-left font-medium">إجمالي الإنفاق</th>
                {(canWrite || isSuperAdmin) && (
                  <th className="px-5 py-3 text-left font-medium">إجراءات</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((customer) => (
                <tr key={customer.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {customer.fullName}
                    </div>
                    <div dir="ltr" className="text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {customer.email}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatSegment(customer.segment)}
                  </td>
                  <td className="px-5 py-3">
                    <CustomerStatusLabel status={customer.status} />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {customer.ordersCount}
                  </td>
                  <td
                    dir="ltr"
                    className="px-5 py-3 text-left font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100"
                  >
                    {Number(customer.totalSpent).toLocaleString('en-US')} {defaultCurrency}
                  </td>
                  {(canWrite || isSuperAdmin) && (
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => toggleStatus(customer)}
                            className="border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            {customer.status === 'active' ? 'حظر' : 'تفعيل'}
                          </button>
                        )}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(customer)}
                            aria-label="حذف"
                            className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">إضافة عميل جديد</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الشريحة
                  </label>
                  <select
                    value={form.segment}
                    onChange={(e) => setForm({ ...form, segment: e.target.value as CustomerSegment })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="vip">عميل مميز</option>
                    <option value="regular">عميل دائم</option>
                    <option value="lead">عميل محتمل</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الطلبات
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.ordersCount}
                    onChange={(e) => setForm({ ...form, ordersCount: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    إجمالي الإنفاق
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.totalSpent}
                    onChange={(e) => setForm({ ...form, totalSpent: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'إضافة العميل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

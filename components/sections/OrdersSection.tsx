'use client';

import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import {
  BLUEPRINT_LIMITS,
  OrderRecord,
  OrderStatus,
  clampString,
  formatTimestamp,
  sanitizeOrderNumber,
} from '@/lib/types';
import { EmptyState, OrderStatusLabel, TableSkeleton } from '@/components/ui/DataState';

interface OrdersSectionProps {
  orders: OrderRecord[];
  loading: boolean;
  uid: string;
  canWrite: boolean;
  isSuperAdmin: boolean;
  defaultCurrency: string;
  onRefresh: () => Promise<void>;
}

export function OrdersSection({
  orders,
  loading,
  uid,
  canWrite,
  isSuperAdmin,
  defaultCurrency,
  onRefresh,
}: OrdersSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<OrderStatus>('pending');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newOrder, setNewOrder] = useState({
    orderNumber: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    itemTitle: '',
    amount: '0',
    notes: '',
  });

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q) ||
        order.itemTitle.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const openDetails = (order: OrderRecord) => {
    setSelectedOrder(order);
    setNotesDraft(order.notes || '');
    setStatusDraft(order.status);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !canWrite) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'orders', selectedOrder.id), {
        status: statusDraft,
        notes: clampString(notesDraft, BLUEPRINT_LIMITS.notes.max),
        updatedAt: serverTimestamp(),
      });
      setSelectedOrder(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${selectedOrder.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const orderNumber = sanitizeOrderNumber(
      newOrder.orderNumber || `ORD-${Date.now().toString(36).toUpperCase()}`
    );
    const customerName = clampString(newOrder.customerName, BLUEPRINT_LIMITS.displayName.max);
    const customerEmail = clampString(newOrder.customerEmail, BLUEPRINT_LIMITS.email.max);
    const customerPhone = clampString(newOrder.customerPhone, BLUEPRINT_LIMITS.customerPhone.max);
    const itemTitle = clampString(newOrder.itemTitle, BLUEPRINT_LIMITS.title.max);
    const amount = Math.max(0, Math.min(1000000, Number(newOrder.amount) || 0));
    const notes = clampString(newOrder.notes, BLUEPRINT_LIMITS.notes.max);

    if (!customerName || !customerEmail || !itemTitle) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'orders'), {
        orderNumber,
        customerName,
        customerEmail,
        customerPhone,
        itemTitle,
        amount,
        currency: defaultCurrency,
        status: 'pending',
        notes,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreateOpen(false);
      setNewOrder({
        orderNumber: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
        itemTitle: '',
        amount: '0',
        notes: '',
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (order: OrderRecord) => {
    if (!isSuperAdmin) return;
    try {
      await deleteDoc(doc(db, 'orders', order.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${order.id}`);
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
              placeholder="بحث برقم الطلب أو العميل..."
              className="w-full border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'pending', label: 'قيد الانتظار' },
                { id: 'processing', label: 'قيد التجهيز' },
                { id: 'completed', label: 'مكتمل' },
                { id: 'cancelled', label: 'ملغي' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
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
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            تسجيل طلب جديد
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد طلبات مطابقة"
          description="ستظهر هنا جميع طلبات الشراء والحجوزات الواردة من الموقع أو المسجلة يدوياً."
          actionLabel={canWrite ? 'تسجيل طلب يدوي' : undefined}
          onAction={canWrite ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">رقم الطلب</th>
                <th className="px-5 py-3 font-medium">العميل</th>
                <th className="px-5 py-3 font-medium">العنصر المطلوب</th>
                <th className="px-5 py-3 font-medium">التاريخ</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                <th className="px-5 py-3 text-left font-medium">المبلغ</th>
                <th className="px-5 py-3 text-left font-medium">إدارة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {order.orderNumber}
                  </td>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {order.customerName}
                    </div>
                    <div dir="ltr" className="text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {order.customerEmail}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-slate-700 dark:text-slate-300">{order.itemTitle}</td>
                  <td className="px-5 py-3 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {formatTimestamp(order.createdAt)}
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
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openDetails(order)}
                        className="border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        تحديث الحالة
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(order)}
                          aria-label="حذف الطلب"
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Order Status & Notes Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                تفاصيل الطلب <span className="font-mono">{selectedOrder.orderNumber}</span>
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateOrder} className="mt-5 space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <p>
                  العميل: <strong className="text-slate-900 dark:text-slate-100">{selectedOrder.customerName}</strong>
                  {' · '}
                  <span dir="ltr" className="font-mono">{selectedOrder.customerPhone || 'بدون هاتف'}</span>
                </p>
                <p className="mt-1">العنصر: {selectedOrder.itemTitle}</p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  حالة التنفيذ
                </label>
                <select
                  disabled={
                    !canWrite ||
                    (!isSuperAdmin &&
                      (selectedOrder.status === 'completed' || selectedOrder.status === 'cancelled'))
                  }
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as OrderStatus)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="pending">قيد الانتظار</option>
                  <option value="processing">قيد التجهيز</option>
                  <option value="completed">مكتمل</option>
                  <option value="cancelled">ملغي</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ملاحظات إدارية
                </label>
                <textarea
                  rows={3}
                  disabled={!canWrite}
                  maxLength={BLUEPRINT_LIMITS.notes.max}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إغلاق
                </button>
                {canWrite && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {saving ? 'جاري التحديث...' : 'حفظ التغييرات'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">تسجيل طلب جديد</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    اسم العميل
                  </label>
                  <input
                    type="text"
                    required
                    value={newOrder.customerName}
                    onChange={(e) => setNewOrder({ ...newOrder, customerName: e.target.value })}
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
                    value={newOrder.customerEmail}
                    onChange={(e) => setNewOrder({ ...newOrder, customerEmail: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    رقم الهاتف
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newOrder.customerPhone}
                    onChange={(e) => setNewOrder({ ...newOrder, customerPhone: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    المبلغ ({defaultCurrency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={newOrder.amount}
                    onChange={(e) => setNewOrder({ ...newOrder, amount: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  المنتج أو الخدمة المطلوبة
                </label>
                <input
                  type="text"
                  required
                  value={newOrder.itemTitle}
                  onChange={(e) => setNewOrder({ ...newOrder, itemTitle: e.target.value })}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ملاحظات
                </label>
                <textarea
                  rows={2}
                  value={newOrder.notes}
                  onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ الطلب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

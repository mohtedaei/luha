'use client';

import React, { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import { BLUEPRINT_LIMITS, MenuLocation, NavMenuItem, clampString } from '@/lib/types';
import { EmptyState, TableSkeleton } from '@/components/ui/DataState';

interface MenusSectionProps {
  menus: NavMenuItem[];
  loading: boolean;
  uid: string;
  actorEmail: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
}

export function MenusSection({
  menus,
  loading,
  uid,
  actorEmail,
  canWrite,
  onRefresh,
}: MenusSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    label: '',
    href: '#',
    location: 'header' as MenuLocation,
    sortOrder: '1',
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    const label = clampString(form.label, BLUEPRINT_LIMITS.menuLabel.max);
    const href = clampString(form.href || '#', BLUEPRINT_LIMITS.menuHref.max);
    const sortOrder = Math.max(0, Math.min(1000, Math.floor(Number(form.sortOrder) || 1)));
    if (!label || !href) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'nav_menus'), {
        label,
        href,
        location: form.location,
        sortOrder,
        visible: true,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'create',
        targetSection: 'القوائم والنصوص الرئيسية',
        title: `إضافة رابط قائمة: ${label}`,
        details: `الموضع: ${form.location === 'header' ? 'القائمة العلوية' : 'التذييل'}`,
        actorEmail,
        ownerId: uid,
      });
      setModalOpen(false);
      setForm({ label: '', href: '#', location: 'header', sortOrder: '1' });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'nav_menus');
    } finally {
      setSaving(false);
    }
  };

  const toggleVisible = async (item: NavMenuItem) => {
    if (!canWrite) return;
    try {
      await updateDoc(doc(db, 'nav_menus', item.id), {
        visible: !item.visible,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'update',
        targetSection: 'القوائم والنصوص الرئيسية',
        title: item.visible ? `إخفاء رابط: ${item.label}` : `إظهار رابط: ${item.label}`,
        details: 'تحديث ظهور الرابط في واجهة الموقع',
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `nav_menus/${item.id}`);
    }
  };

  const handleDelete = async (item: NavMenuItem) => {
    if (!canWrite) return;
    try {
      await deleteDoc(doc(db, 'nav_menus', item.id));
      await recordAuditLog({
        actionType: 'delete',
        targetSection: 'القوائم والنصوص الرئيسية',
        title: `حذف رابط: ${item.label}`,
        details: 'إزالة رابط من قائمة التنقل',
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `nav_menus/${item.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            إدارة القوائم وروابط التنقل في الموقع
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            تظهر هذه الروابط في شريط التنقل العلوي أو التذييل لملف <span dir="ltr" className="font-mono">index.htm</span> المرتبط.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#092E29] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            إضافة رابط قائمة
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : menus.length === 0 ? (
        <EmptyState
          title="لا توجد روابط قوائم مضافة"
          description="أضف روابط التنقل الخاصة بواجهة موقعك ليتم تحديثها ديناميكياً من لوحة الإدارة."
          actionLabel={canWrite ? 'إضافة أول رابط' : undefined}
          onAction={canWrite ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">الترتيب</th>
                <th className="px-5 py-3 font-medium">عنوان الرابط</th>
                <th className="px-5 py-3 font-medium">الوجهة (URL / Anchor)</th>
                <th className="px-5 py-3 font-medium">الموضع</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                {canWrite && <th className="px-5 py-3 text-left font-medium">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {menus.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    {item.sortOrder}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </td>
                  <td dir="ltr" className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400">
                    {item.href}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {item.location === 'header' ? 'القائمة العلوية' : 'التذييل'}
                  </td>
                  <td className="px-5 py-3 text-xs font-medium">
                    <span className={item.visible ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}>
                      {item.visible ? 'ظاهر' : 'مخفي'}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => toggleVisible(item)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400"
                          title={item.visible ? 'إخفاء' : 'إظهار'}
                        >
                          {item.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400"
                          aria-label="حذف"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">إضافة رابط قائمة</h2>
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
                  النص الظاهر
                </label>
                <input
                  type="text"
                  required
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الرابط أو القسم
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={form.href}
                  onChange={(e) => setForm({ ...form, href: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الموضع
                  </label>
                  <select
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value as MenuLocation })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="header">القائمة العلوية</option>
                    <option value="footer">التذييل</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الترتيب
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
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
                  {saving ? 'جاري الحفظ...' : 'إضافة الرابط'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

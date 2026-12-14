'use client';

import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import {
  BLUEPRINT_LIMITS,
  CatalogItem,
  ItemStatus,
  ItemType,
  clampString,
  sanitizeSlug,
} from '@/lib/types';
import { ITEM_IMAGE_PRESETS, ItemThumbnail } from '@/components/CatalogAssets';
import { EmptyState, ItemStatusLabel, TableSkeleton, formatItemType } from '@/components/ui/DataState';

interface ItemsSectionProps {
  items: CatalogItem[];
  loading: boolean;
  uid: string;
  canWrite: boolean;
  defaultCurrency: string;
  onRefresh: () => Promise<void>;
}

interface ItemFormState {
  title: string;
  slug: string;
  itemType: ItemType;
  category: string;
  price: string;
  currency: string;
  stock: string;
  status: ItemStatus;
  description: string;
  imageKey: string;
  featured: boolean;
}

const INITIAL_FORM = (currency: string): ItemFormState => ({
  title: '',
  slug: '',
  itemType: 'product',
  category: 'تجهيزات المكتب',
  price: '0',
  currency,
  stock: '10',
  status: 'published',
  description: '',
  imageKey: 'audio',
  featured: false,
});

export function ItemsSection({
  items,
  loading,
  uid,
  canWrite,
  defaultCurrency,
  onRefresh,
}: ItemsSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ItemStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [form, setForm] = useState<ItemFormState>(() => INITIAL_FORM(defaultCurrency));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const openCreate = () => {
    setEditingItem(null);
    setForm(INITIAL_FORM(defaultCurrency));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: CatalogItem) => {
    setEditingItem(item);
    setForm({
      title: item.title,
      slug: item.slug,
      itemType: item.itemType,
      category: item.category,
      price: String(item.price),
      currency: item.currency,
      stock: String(item.stock),
      status: item.status,
      description: item.description,
      imageKey: item.imageKey || 'none',
      featured: item.featured,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const title = clampString(form.title, BLUEPRINT_LIMITS.title.max);
    const category = clampString(form.category, BLUEPRINT_LIMITS.category.max);
    const slug = sanitizeSlug(form.slug || title);
    const currency = clampString(form.currency || defaultCurrency, BLUEPRINT_LIMITS.currency.max);
    const description = clampString(form.description, BLUEPRINT_LIMITS.description.max);
    const imageKey = clampString(form.imageKey || 'none', BLUEPRINT_LIMITS.imageKey.max);
    const price = Math.max(0, Math.min(1000000, Number(form.price) || 0));
    const stock = Math.max(0, Math.min(1000000, Math.floor(Number(form.stock) || 0)));

    if (!title || !category) {
      setFormError('يرجى إدخال عنوان العنصر والتصنيف.');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (editingItem) {
        await updateDoc(doc(db, 'items', editingItem.id), {
          title,
          slug,
          itemType: form.itemType,
          category,
          price,
          currency,
          stock,
          status: form.status,
          description,
          imageKey,
          featured: Boolean(form.featured),
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'items'), {
          title,
          slug,
          itemType: form.itemType,
          category,
          price,
          currency,
          stock,
          status: form.status,
          description,
          imageKey,
          featured: Boolean(form.featured),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(
        err,
        editingItem ? OperationType.UPDATE : OperationType.CREATE,
        editingItem ? `items/${editingItem.id}` : 'items'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: CatalogItem) => {
    if (!canWrite) return;
    try {
      await deleteDoc(doc(db, 'items', item.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `items/${item.id}`);
    }
  };

  const handleQuickStatus = async (item: CatalogItem, nextStatus: ItemStatus) => {
    if (!canWrite) return;
    try {
      await updateDoc(doc(db, 'items', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `items/${item.id}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في العناصر أو التصنيف..."
              className="w-full border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'published', label: 'منشور' },
                { id: 'draft', label: 'مسودة' },
                { id: 'archived', label: 'مؤرشف' },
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
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            إضافة عنصر جديد
          </button>
        )}
      </div>

      {/* Data Grid */}
      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد عناصر مطابقة"
          description="أضف منتجات أو خدمات أو مقالات ليتم مزامنتها تلقائياً مع واجهة موقعك الأمامية عبر بوابة الـ API."
          actionLabel={canWrite ? 'إضافة أول عنصر' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">العنصر</th>
                <th className="px-5 py-3 font-medium">النوع والتصنيف</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                <th className="px-5 py-3 font-medium">المخزون</th>
                <th className="px-5 py-3 text-left font-medium">السعر</th>
                {canWrite && <th className="px-5 py-3 text-left font-medium">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <ItemThumbnail imageKey={item.imageKey} title={item.title} />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
                        <p dir="ltr" className="text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                          /{item.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatItemType(item.itemType)} · {item.category}
                  </td>
                  <td className="px-5 py-3">
                    <ItemStatusLabel status={item.status} />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {item.stock}
                  </td>
                  <td
                    dir="ltr"
                    className="px-5 py-3 text-left font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100"
                  >
                    {Number(item.price).toLocaleString('en-US')} {item.currency}
                  </td>
                  {canWrite && (
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStatus(
                              item,
                              item.status === 'published' ? 'draft' : 'published'
                            )
                          }
                          className="border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          {item.status === 'published' ? 'تحويل لمسودة' : 'نشر'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label="تعديل"
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        >
                          <Edit3 className="h-4 w-4" />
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingItem ? 'تعديل العنصر' : 'إضافة عنصر جديد للموقع'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {formError && (
                <div className="border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    العنوان
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.title.max}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    المعرف اللطيف (Slug بالإنجليزية)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={BLUEPRINT_LIMITS.slug.max}
                    placeholder="wireless-speaker"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    النوع
                  </label>
                  <select
                    value={form.itemType}
                    onChange={(e) => setForm({ ...form, itemType: e.target.value as ItemType })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="product">منتج</option>
                    <option value="service">خدمة</option>
                    <option value="article">مقال</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    التصنيف
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.category.max}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    حالة النشر
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ItemStatus })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="published">منشور</option>
                    <option value="draft">مسودة</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    السعر
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الكمية المتوفرة
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الصورة المرفقة
                  </label>
                  <select
                    value={form.imageKey}
                    onChange={(e) => setForm({ ...form, imageKey: e.target.value })}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {Object.entries(ITEM_IMAGE_PRESETS).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الوصف التفصيلي
                </label>
                <textarea
                  rows={3}
                  maxLength={BLUEPRINT_LIMITS.description.max}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="h-4 w-4 accent-teal-700"
                />
                تمييز العنصر في الصفحة الرئيسية للموقع
              </label>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : editingItem ? 'حفظ التعديلات' : 'إنشاء العنصر'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

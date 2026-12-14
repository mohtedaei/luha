'use client';

import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Edit3, ExternalLink, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import {
  BLUEPRINT_LIMITS,
  ContentEntry,
  ContentEntryKind,
  ContentStatus,
  clampString,
  sanitizeSlug,
} from '@/lib/types';
import { ITEM_IMAGE_PRESETS, ItemThumbnail } from '@/components/CatalogAssets';
import { ContentStatusLabel, EmptyState, TableSkeleton } from '@/components/ui/DataState';

interface ContentEntriesSectionProps {
  kind: ContentEntryKind;
  entries: ContentEntry[];
  loading: boolean;
  uid: string;
  actorEmail: string;
  canWrite: boolean;
  onRefresh: () => Promise<void>;
}

const KIND_COPY: Record<
  ContentEntryKind,
  {
    sectionTitle: string;
    addLabel: string;
    emptyTitle: string;
    emptyDesc: string;
    titleLabel: string;
    subtitleLabel: string;
    categoryDefault: string;
    urlLabel: string;
  }
> = {
  platform: {
    sectionTitle: 'الأقسام والمنصات',
    addLabel: 'إضافة منصة / قسم',
    emptyTitle: 'لا توجد منصات أو أقسام مسجلة',
    emptyDesc: 'أضف المنصات والأقسام الرئيسية لتنظيم الكتب والمقالات والدروس في واجهة موقعك.',
    titleLabel: 'اسم المنصة / القسم',
    subtitleLabel: 'وصف مختصر للمنصة',
    categoryDefault: 'منصات الكتب',
    urlLabel: 'رابط المنصة (اختياري)',
  },
  author: {
    sectionTitle: 'الكتّاب والمحاضرون',
    addLabel: 'إضافة كاتب / محاضر',
    emptyTitle: 'لا يوجد كتّاب أو محاضرون بعد',
    emptyDesc: 'أضف ملفات العلماء والكتّاب والمحاضرين لربطها بالمؤلفات والدروس.',
    titleLabel: 'الاسم الكامل',
    subtitleLabel: 'الصفة العلمية / التخصص',
    categoryDefault: 'العلماء والمحاضرون',
    urlLabel: 'رابط الصفحة التعريفية (اختياري)',
  },
  publication: {
    sectionTitle: 'الكتب والمؤلفات والمقالات',
    addLabel: 'إضافة كتاب / مقال',
    emptyTitle: 'لا توجد كتب أو مقالات منشورة',
    emptyDesc: 'أضف الكتب والمؤلفات والأبحاث ليتم عرضها تلقائياً في واجهة الموقع الأمامية.',
    titleLabel: 'عنوان الكتاب أو المقال',
    subtitleLabel: 'اسم المؤلف / المحقق',
    categoryDefault: 'أبحاث ومؤلفات',
    urlLabel: 'رابط القراءة أو التحميل (اختياري)',
  },
  lesson: {
    sectionTitle: 'الدروس والدورات العلمية',
    addLabel: 'إضافة درس / دورة',
    emptyTitle: 'لا توجد دروس أو دورات مسجلة',
    emptyDesc: 'أضف الدروس والسلاسل الصوتية أو المرئية مع تفاصيل المحاضر والتصنيف.',
    titleLabel: 'عنوان الدرس أو السلسلة',
    subtitleLabel: 'اسم المحاضر والمدة',
    categoryDefault: 'دروس علمية',
    urlLabel: 'رابط الدرس (صوتي أو مرئي)',
  },
  media: {
    sectionTitle: 'مكتبة الصور والوسائط',
    addLabel: 'إضافة ملف وسائط',
    emptyTitle: 'مكتبة الوسائط فارغة',
    emptyDesc: 'أضف الصور والأغلفة البصرية المستخدمة في الواجهة الرئيسية والمقالات.',
    titleLabel: 'عنوان الوسيط البصري',
    subtitleLabel: 'النص البديل (Alt Text)',
    categoryDefault: 'صور الواجهة',
    urlLabel: 'رابط الصورة الخارجي (اختياري)',
  },
};

export function ContentEntriesSection({
  kind,
  entries,
  loading,
  uid,
  actorEmail,
  canWrite,
  onRefresh,
}: ContentEntriesSectionProps) {
  const copy = KIND_COPY[kind];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContentEntry | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    subtitle: '',
    category: copy.categoryDefault,
    externalUrl: '',
    imageKey: kind === 'media' ? 'workspace' : 'none',
    status: 'published' as ContentStatus,
    featured: false,
    summary: '',
  });

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (entry.entryKind !== kind) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [entries, kind, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      slug: '',
      subtitle: '',
      category: copy.categoryDefault,
      externalUrl: '',
      imageKey: kind === 'media' ? 'workspace' : 'none',
      status: 'published',
      featured: false,
      summary: '',
    });
    setModalOpen(true);
  };

  const openEdit = (entry: ContentEntry) => {
    setEditing(entry);
    setForm({
      title: entry.title,
      slug: entry.slug,
      subtitle: entry.subtitle,
      category: entry.category,
      externalUrl: entry.externalUrl,
      imageKey: entry.imageKey || 'none',
      status: entry.status,
      featured: entry.featured,
      summary: entry.summary,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;

    const title = clampString(form.title, BLUEPRINT_LIMITS.title.max);
    const category = clampString(form.category || copy.categoryDefault, BLUEPRINT_LIMITS.category.max);
    if (!title || !category) return;

    const payload = {
      entryKind: kind,
      title,
      slug: sanitizeSlug(form.slug || title),
      subtitle: clampString(form.subtitle, BLUEPRINT_LIMITS.subtitle.max),
      category,
      externalUrl: clampString(form.externalUrl, BLUEPRINT_LIMITS.externalUrl.max),
      imageKey: clampString(form.imageKey || 'none', BLUEPRINT_LIMITS.imageKey.max),
      status: form.status,
      featured: Boolean(form.featured),
      summary: clampString(form.summary, BLUEPRINT_LIMITS.summary.max),
      updatedAt: serverTimestamp(),
    };

    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'content_entries', editing.id), payload);
        await recordAuditLog({
          actionType: 'update',
          targetSection: copy.sectionTitle,
          title: `تعديل: ${title}`,
          details: `تم تحديث بيانات العنصر في قسم ${copy.sectionTitle}`,
          actorEmail,
          ownerId: uid,
        });
      } else {
        await addDoc(collection(db, 'content_entries'), {
          ...payload,
          ownerId: uid,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actionType: 'create',
          targetSection: copy.sectionTitle,
          title: `إضافة: ${title}`,
          details: `تمت إضافة سجل جديد في قسم ${copy.sectionTitle}`,
          actorEmail,
          ownerId: uid,
        });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(
        err,
        editing ? OperationType.UPDATE : OperationType.CREATE,
        editing ? `content_entries/${editing.id}` : 'content_entries'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (entry: ContentEntry) => {
    if (!canWrite) return;
    try {
      await updateDoc(doc(db, 'content_entries', entry.id), {
        featured: !entry.featured,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'update',
        targetSection: copy.sectionTitle,
        title: entry.featured ? `إلغاء تمييز: ${entry.title}` : `تمييز: ${entry.title}`,
        details: 'تحديث حالة العرض المميز على الواجهة الرئيسية',
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `content_entries/${entry.id}`);
    }
  };

  const handleDelete = async (entry: ContentEntry) => {
    if (!canWrite) return;
    try {
      await deleteDoc(doc(db, 'content_entries', entry.id));
      await recordAuditLog({
        actionType: 'delete',
        targetSection: copy.sectionTitle,
        title: `حذف: ${entry.title}`,
        details: `تم حذف السجل من قسم ${copy.sectionTitle}`,
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `content_entries/${entry.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`بحث في ${copy.sectionTitle}...`}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-[#0B3B35] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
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
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#092E29] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {copy.addLabel}
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={copy.emptyTitle}
          description={copy.emptyDesc}
          actionLabel={canWrite ? copy.addLabel : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">العنوان</th>
                <th className="px-5 py-3 font-medium">التفاصيل / الوصف الفرعي</th>
                <th className="px-5 py-3 font-medium">التصنيف</th>
                <th className="px-5 py-3 font-medium">الحالة</th>
                {canWrite && <th className="px-5 py-3 text-left font-medium">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <ItemThumbnail imageKey={entry.imageKey} title={entry.title} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {entry.title}
                          </span>
                          {entry.externalUrl && (
                            <a
                              href={entry.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-teal-700"
                              title="فتح الرابط"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        <p dir="ltr" className="text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                          /{entry.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {entry.subtitle || '—'}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {entry.category}
                  </td>
                  <td className="px-5 py-3">
                    <ContentStatusLabel status={entry.status} />
                  </td>
                  {canWrite && (
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFeatured(entry)}
                          title={entry.featured ? 'إزالة من المميزة' : 'إضافة للمميزة'}
                          className={`rounded-lg p-1.5 transition-colors ${
                            entry.featured
                              ? 'text-amber-500 hover:text-amber-600'
                              : 'text-slate-400 hover:text-amber-500'
                          }`}
                        >
                          <Star className="h-4 w-4" fill={entry.featured ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(entry)}
                          aria-label="تعديل"
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editing ? `تعديل في ${copy.sectionTitle}` : copy.addLabel}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {copy.titleLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.title.max}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    المعرف المختصر (Slug بالإنجليزية)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={BLUEPRINT_LIMITS.slug.max}
                    placeholder="sample-entry"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {copy.subtitleLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.subtitle.max}
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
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
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    حالة النشر
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ContentStatus })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="published">منشور</option>
                    <option value="draft">مسودة</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الغلاف / الصورة
                  </label>
                  <select
                    value={form.imageKey}
                    onChange={(e) => setForm({ ...form, imageKey: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(ITEM_IMAGE_PRESETS).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {copy.urlLabel}
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={BLUEPRINT_LIMITS.externalUrl.max}
                    placeholder="https://..."
                    value={form.externalUrl}
                    onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الملخص والمحتوى
                </label>
                <textarea
                  rows={3}
                  maxLength={BLUEPRINT_LIMITS.summary.max}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="h-4 w-4 accent-[#0B3B35]"
                />
                تمييز هذا العنصر في الصفحة الرئيسية للموقع
              </label>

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
                  {saving ? 'جاري الحفظ...' : editing ? 'حفظ التعديلات' : 'إضافة للمحتوى'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

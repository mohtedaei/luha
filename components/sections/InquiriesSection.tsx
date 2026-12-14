'use client';

import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import {
  BLUEPRINT_LIMITS,
  ContactInquiry,
  InquiryStatus,
  clampString,
  formatTimestamp,
} from '@/lib/types';
import { EmptyState, InquiryStatusLabel, TableSkeleton } from '@/components/ui/DataState';

interface InquiriesSectionProps {
  inquiries: ContactInquiry[];
  loading: boolean;
  uid: string;
  actorEmail: string;
  canWrite: boolean;
  isSuperAdmin: boolean;
  onRefresh: () => Promise<void>;
}

export function InquiriesSection({
  inquiries,
  loading,
  uid,
  actorEmail,
  canWrite,
  isSuperAdmin,
  onRefresh,
}: InquiriesSectionProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | InquiryStatus>('all');
  const [activeInquiry, setActiveInquiry] = useState<ContactInquiry | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<InquiryStatus>('replied');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newInq, setNewInq] = useState({
    senderName: '',
    senderEmail: '',
    subject: '',
    message: '',
  });

  const filtered = useMemo(() => {
    return inquiries.filter((inq) => {
      if (filter !== 'all' && inq.status !== filter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        inq.senderName.toLowerCase().includes(q) ||
        inq.subject.toLowerCase().includes(q) ||
        inq.senderEmail.toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, filter]);

  const openReply = (inq: ContactInquiry) => {
    setActiveInquiry(inq);
    setReplyDraft(inq.adminReply || '');
    setStatusDraft(inq.status === 'unread' ? 'replied' : inq.status);
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInquiry || !canWrite) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'inquiries', activeInquiry.id), {
        status: statusDraft,
        adminReply: clampString(replyDraft, BLUEPRINT_LIMITS.adminReply.max),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'update',
        targetSection: 'الرسائل والاستفسارات',
        title: `معالجة استفسار: ${activeInquiry.subject}`,
        details: `الرد على رسالة ${activeInquiry.senderName}`,
        actorEmail,
        ownerId: uid,
      });
      setActiveInquiry(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `inquiries/${activeInquiry.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    const senderName = clampString(newInq.senderName, BLUEPRINT_LIMITS.displayName.max);
    const senderEmail = clampString(newInq.senderEmail, BLUEPRINT_LIMITS.email.max);
    const subject = clampString(newInq.subject, BLUEPRINT_LIMITS.subject.max);
    const message = clampString(newInq.message, BLUEPRINT_LIMITS.message.max);
    if (!senderName || !senderEmail || !subject || !message) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'inquiries'), {
        senderName,
        senderEmail,
        subject,
        message,
        status: 'unread',
        adminReply: '',
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'create',
        targetSection: 'الرسائل والاستفسارات',
        title: subject,
        details: `تسجيل رسالة واردة من ${senderName}`,
        actorEmail,
        ownerId: uid,
      });
      setCreateOpen(false);
      setNewInq({ senderName: '', senderEmail: '', subject: '', message: '' });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'inquiries');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (inq: ContactInquiry) => {
    if (!isSuperAdmin) return;
    try {
      await deleteDoc(doc(db, 'inquiries', inq.id));
      await recordAuditLog({
        actionType: 'delete',
        targetSection: 'الرسائل والاستفسارات',
        title: inq.subject,
        details: `حذف رسالة من ${inq.senderName}`,
        actorEmail,
        ownerId: uid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `inquiries/${inq.id}`);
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
              placeholder="بحث في المرسلين أو الموضوع..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-[#0B3B35] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'unread', label: 'جديد' },
                { id: 'replied', label: 'تم الرد' },
                { id: 'archived', label: 'مؤرشف' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#092E29] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            تسجيل استفسار وارد
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد رسائل مطابقة"
          description="ستظهر هنا رسائل نموذج التواصل والاستفسارات العلمية الواردة من زوار موقعك."
          actionLabel={canWrite ? 'تسجيل استفسار' : undefined}
          onAction={canWrite ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filtered.map((inq) => (
            <div key={inq.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {inq.subject}
                  </h3>
                  <InquiryStatusLabel status={inq.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {inq.senderName} · <span dir="ltr" className="font-mono">{inq.senderEmail}</span> ·{' '}
                  {formatTimestamp(inq.createdAt)}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {inq.message}
                </p>
                {inq.adminReply && (
                  <div className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    <span className="font-semibold text-[#0B3B35] dark:text-emerald-400">رد الإدارة: </span>
                    {inq.adminReply}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openReply(inq)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {inq.adminReply ? 'تعديل الرد' : 'كتابة رد'}
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(inq)}
                    aria-label="حذف"
                    className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                الرد على: {activeInquiry.senderName}
              </h2>
              <button
                type="button"
                onClick={() => setActiveInquiry(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveReply} className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activeInquiry.message}
              </p>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الحالة
                </label>
                <select
                  disabled={!canWrite}
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as InquiryStatus)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="unread">جديد</option>
                  <option value="replied">تم الرد</option>
                  <option value="archived">مؤرشف</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  نص الرد / الملاحظة الداخلية
                </label>
                <textarea
                  rows={4}
                  disabled={!canWrite}
                  maxLength={BLUEPRINT_LIMITS.adminReply.max}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveInquiry(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إغلاق
                </button>
                {canWrite && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#0B3B35] px-5 py-2 text-xs font-semibold text-white hover:bg-[#092E29] disabled:opacity-60"
                  >
                    {saving ? 'جاري الحفظ...' : 'حفظ الرد'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">تسجيل رسالة واردة</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInquiry} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    اسم المرسل
                  </label>
                  <input
                    type="text"
                    required
                    value={newInq.senderName}
                    onChange={(e) => setNewInq({ ...newInq, senderName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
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
                    value={newInq.senderEmail}
                    onChange={(e) => setNewInq({ ...newInq, senderEmail: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الموضوع
                </label>
                <input
                  type="text"
                  required
                  value={newInq.subject}
                  onChange={(e) => setNewInq({ ...newInq, subject: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  نص الرسالة
                </label>
                <textarea
                  rows={3}
                  required
                  value={newInq.message}
                  onChange={(e) => setNewInq({ ...newInq, message: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0B3B35] px-5 py-2 text-xs font-semibold text-white hover:bg-[#092E29] disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ الرسالة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

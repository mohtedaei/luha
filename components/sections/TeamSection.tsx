'use client';

import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { recordAuditLog } from '@/lib/auditLogger';
import {
  AdminProfile,
  AdminRole,
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampString,
  formatTimestamp,
} from '@/lib/types';
import { EmptyState, RoleText, TableSkeleton } from '@/components/ui/DataState';

interface TeamSectionProps {
  admins: AdminProfile[];
  loading: boolean;
  isSuperAdmin: boolean;
  currentUid: string;
  actorEmail: string;
  onRefresh: () => Promise<void>;
}

export function TeamSection({
  admins,
  loading,
  isSuperAdmin,
  currentUid,
  actorEmail,
  onRefresh,
}: TeamSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    uid: '',
    email: '',
    displayName: '',
    role: 'editor' as AdminRole,
  });

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    const uid = clampString(form.uid, BLUEPRINT_LIMITS.id.max);
    const email = clampString(form.email, BLUEPRINT_LIMITS.email.max);
    const displayName = clampString(form.displayName, BLUEPRINT_LIMITS.displayName.max);

    if (!BLUEPRINT_LIMITS.id.pattern.test(uid)) {
      setErrorMsg('معرف المستخدم (UID) يجب أن يحتوي على حروف إنجليزية وأرقام أو شرطة فقط.');
      return;
    }
    if (!email || !displayName) {
      setErrorMsg('يرجى تعبئة جميع الحقول المطلوبة.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        displayName,
        role: form.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'create',
        targetSection: 'فريق الإدارة',
        title: `إضافة مشرف: ${displayName}`,
        details: `${email} (${form.role})`,
        actorEmail,
        ownerId: currentUid,
      });
      setModalOpen(false);
      setForm({ uid: '', email: '', displayName: '', role: 'editor' });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (admin: AdminProfile, nextRole: AdminRole) => {
    if (!isSuperAdmin) return;
    try {
      await updateDoc(doc(db, 'admins', admin.id), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actionType: 'update',
        targetSection: 'فريق الإدارة',
        title: `تغيير صلاحية: ${admin.displayName}`,
        details: `الدور الجديد: ${nextRole}`,
        actorEmail,
        ownerId: currentUid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${admin.id}`);
    }
  };

  const handleDelete = async (admin: AdminProfile) => {
    if (!isSuperAdmin || admin.uid === currentUid) return;
    try {
      await deleteDoc(doc(db, 'admins', admin.id));
      await recordAuditLog({
        actionType: 'delete',
        targetSection: 'فريق الإدارة',
        title: `إزالة مشرف: ${admin.displayName}`,
        details: admin.email,
        actorEmail,
        ownerId: currentUid,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${admin.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            صلاحيات المشرفين وفريق العمل
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            المشرف الأساسي ({BOOTSTRAPPED_ADMIN_EMAIL}) يمتلك صلاحية المدير العام بشكل دائم.
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#092E29] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            إضافة مشرف جديد
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={3} cols={5} />
      ) : admins.length === 0 ? (
        <EmptyState
          title="لا يوجد مشرفون إضافيون مسجلون"
          description="يمكن للمدير العام إضافة محررين أو مشاهدين لمنحهم صلاحية الدخول إلى لوحة الإدارة."
          actionLabel={isSuperAdmin ? 'إضافة عضو للفريق' : undefined}
          onAction={isSuperAdmin ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">الاسم والبريد</th>
                <th className="px-5 py-3 font-medium">معرف Firebase UID</th>
                <th className="px-5 py-3 font-medium">الصلاحية</th>
                <th className="px-5 py-3 font-medium">تاريخ الإضافة</th>
                {isSuperAdmin && <th className="px-5 py-3 text-left font-medium">إدارة</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {admins.map((admin) => (
                <tr key={admin.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {admin.displayName}
                    </div>
                    <div dir="ltr" className="text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                      {admin.email}
                    </div>
                  </td>
                  <td dir="ltr" className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400">
                    {admin.uid}
                  </td>
                  <td className="px-5 py-3">
                    {isSuperAdmin && admin.uid !== currentUid ? (
                      <select
                        value={admin.role}
                        onChange={(e) => handleRoleChange(admin, e.target.value as AdminRole)}
                        className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="super_admin">مدير عام</option>
                        <option value="editor">محرر محتوى</option>
                        <option value="viewer">مشاهد فقط</option>
                      </select>
                    ) : (
                      <RoleText role={admin.role} />
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {formatTimestamp(admin.createdAt)}
                  </td>
                  {isSuperAdmin && (
                    <td className="px-5 py-3 text-left">
                      {admin.uid !== currentUid && (
                        <button
                          type="button"
                          onClick={() => handleDelete(admin)}
                          aria-label="إزالة"
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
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
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">إضافة عضو للفريق</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddAdmin} className="mt-5 space-y-4">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {errorMsg}
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  معرف Firebase UID الخاص بالحساب
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="Abc123xyz..."
                  value={form.uid}
                  onChange={(e) => setForm({ ...form, uid: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    الدور الوظيفي
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="editor">محرر محتوى</option>
                    <option value="viewer">مشاهد فقط</option>
                    <option value="super_admin">مدير عام</option>
                  </select>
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
                  {saving ? 'جاري الحفظ...' : 'منح الصلاحية'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

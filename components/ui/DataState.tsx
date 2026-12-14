'use client';

import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Archive,
  FileEdit,
  ShieldCheck,
} from 'lucide-react';
import {
  AdminRole,
  AuditActionType,
  ContentStatus,
  InquiryStatus,
} from '@/lib/types';

export function TableSkeleton({ rows = 4, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid grid-cols-5 gap-4 px-5 py-3.5">
            {Array.from({ length: cols }).map((__, c) => (
              <div
                key={c}
                className="h-4 animate-pulse rounded bg-slate-100 dark:bg-slate-800"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-6">
          <button
            type="button"
            onClick={onAction}
            className="rounded-xl bg-[#0C3B35] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#092E29] whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function ContentStatusLabel({ status }: { status: ContentStatus }) {
  if (status === 'published') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        منشور
      </span>
    );
  }
  if (status === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <FileEdit className="h-3.5 w-3.5 shrink-0" />
        مسودة
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
      <Archive className="h-3.5 w-3.5 shrink-0" />
      مؤرشف
    </span>
  );
}

export function InquiryStatusLabel({ status }: { status: InquiryStatus }) {
  switch (status) {
    case 'unread':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          جديد
        </span>
      );
    case 'replied':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          تم الرد
        </span>
      );
    case 'archived':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <Archive className="h-3.5 w-3.5 shrink-0" />
          مؤرشف
        </span>
      );
  }
}

export function AuditActionLabel({ action }: { action: AuditActionType }) {
  switch (action) {
    case 'delete':
      return (
        <span className="text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
          حذف
        </span>
      );
    case 'login':
      return (
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          دخول
        </span>
      );
    case 'update':
      return (
        <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
          تعديل
        </span>
      );
    case 'cache_purge':
      return (
        <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
          تحديث كاش
        </span>
      );
    case 'create':
      return (
        <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
          إضافة
        </span>
      );
  }
}

export function RoleText({ role, onDark = false }: { role: AdminRole; onDark?: boolean }) {
  const labels: Record<AdminRole, string> = {
    super_admin: 'مدير عام',
    editor: 'محرر محتوى',
    viewer: 'مشاهد فقط',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
        onDark
          ? 'text-emerald-100/90'
          : 'text-slate-700 dark:text-slate-300'
      }`}
    >
      <ShieldCheck
        className={`h-3.5 w-3.5 shrink-0 ${
          onDark ? 'text-[#E5B84B]' : 'text-[#0B3B35] dark:text-[#E5B84B]'
        }`}
      />
      {labels[role]}
    </span>
  );
}

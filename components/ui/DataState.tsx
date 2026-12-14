'use client';

import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle, Archive, FileEdit, ShieldCheck } from 'lucide-react';
import {
  ItemStatus,
  OrderStatus,
  InquiryStatus,
  CustomerStatus,
  CustomerSegment,
  AdminRole,
  ItemType,
} from '@/lib/types';

export function TableSkeleton({ rows = 4, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid grid-cols-5 gap-4 px-5 py-3.5">
            {Array.from({ length: cols }).map((__, c) => (
              <div
                key={c}
                className="h-4 animate-pulse bg-slate-100 dark:bg-slate-800"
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
  secondaryLabel,
  onSecondaryAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ItemStatusLabel({ status }: { status: ItemStatus }) {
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

export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          مكتمل
        </span>
      );
    case 'processing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          قيد التجهيز
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          قيد الانتظار
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          ملغي
        </span>
      );
  }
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

export function CustomerStatusLabel({ status }: { status: CustomerStatus }) {
  return status === 'active' ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      نشط
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      محظور
    </span>
  );
}

export function formatItemType(itemType: ItemType): string {
  switch (itemType) {
    case 'product':
      return 'منتج';
    case 'service':
      return 'خدمة';
    case 'article':
      return 'مقال';
  }
}

export function formatSegment(segment: CustomerSegment): string {
  switch (segment) {
    case 'vip':
      return 'عميل مميز';
    case 'regular':
      return 'عميل دائم';
    case 'lead':
      return 'عميل محتمل';
  }
}

export function RoleText({ role }: { role: AdminRole }) {
  const labels: Record<AdminRole, string> = {
    super_admin: 'مدير عام',
    editor: 'محرر محتوى',
    viewer: 'مشاهد فقط',
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
      <ShieldCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
      {labels[role]}
    </span>
  );
}

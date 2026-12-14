'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AuditActionType, AuditLogEntry, formatRelativeTime, formatTimestamp } from '@/lib/types';
import { AuditActionLabel, EmptyState, TableSkeleton } from '@/components/ui/DataState';

interface AuditLogSectionProps {
  logs: AuditLogEntry[];
  loading: boolean;
}

export function AuditLogSection({ logs, loading }: AuditLogSectionProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | AuditActionType>('all');

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      if (filter !== 'all' && log.actionType !== filter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        log.title.toLowerCase().includes(q) ||
        log.targetSection.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [logs, search, filter]);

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
              placeholder="بحث في سجل النشاطات..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm outline-none focus:border-[#0B3B35] dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'create', label: 'إضافة' },
                { id: 'update', label: 'تعديل' },
                { id: 'delete', label: 'حذف' },
                { id: 'cache_purge', label: 'تحديث كاش' },
                { id: 'login', label: 'دخول' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد عمليات مطابقة في السجل"
          description="تُوثّق جميع عمليات الإضافة والتعديل والحذف وتفريغ الكاش هنا بشكل تلقائي وغير قابل للتعديل."
        />
      ) : (
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filtered.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2.5">
                  <AuditActionLabel action={log.actionType} />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {log.title}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {log.targetSection}
                  {log.details ? ` · ${log.details}` : ''} ·{' '}
                  <span dir="ltr" className="font-mono">
                    {log.actorEmail}
                  </span>
                </p>
              </div>
              <div className="text-left text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <div>{formatRelativeTime(log.createdAt)}</div>
                <div className="text-[11px] text-slate-400">{formatTimestamp(log.createdAt)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

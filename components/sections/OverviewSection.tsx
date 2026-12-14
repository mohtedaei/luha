'use client';

import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Database,
  Eye,
  GraduationCap,
  Library,
  MessageSquare,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  AuditLogEntry,
  ContactInquiry,
  ContentEntry,
  DashboardSection,
  PublicSiteSettings,
  formatRelativeTime,
} from '@/lib/types';
import { AuditActionLabel, InquiryStatusLabel, TableSkeleton } from '@/components/ui/DataState';

interface OverviewSectionProps {
  loading: boolean;
  entries: ContentEntry[];
  inquiries: ContactInquiry[];
  auditLogs: AuditLogEntry[];
  siteSettings: PublicSiteSettings | null;
  canWrite: boolean;
  isSeeding: boolean;
  purgingCache: boolean;
  onSeedData: () => Promise<void>;
  onPurgeCache: () => Promise<void>;
  onNavigate: (section: DashboardSection) => void;
}

export function OverviewSection({
  loading,
  entries,
  inquiries,
  auditLogs,
  siteSettings,
  canWrite,
  isSeeding,
  purgingCache,
  onSeedData,
  onPurgeCache,
  onNavigate,
}: OverviewSectionProps) {
  const platformsCount = entries.filter((e) => e.entryKind === 'platform').length;
  const authorsCount = entries.filter((e) => e.entryKind === 'author').length;
  const publicationsCount = entries.filter((e) => e.entryKind === 'publication').length;
  const lessonsCount = entries.filter((e) => e.entryKind === 'lesson').length;
  const unreadInquiriesCount = inquiries.filter((i) => i.status === 'unread').length;
  const visitsCount = siteSettings?.visitsCount ?? 0;
  const cacheVersion = siteSettings?.cacheVersion ?? 1;

  const isEmpty = entries.length === 0 && inquiries.length === 0;

  const statCards: Array<{
    id: string;
    label: string;
    value: number;
    actionLabel: string;
    target: DashboardSection;
    icon: React.ComponentType<{ className?: string }>;
    valueColor?: string;
    actionColor?: string;
  }> = [
    {
      id: 'platforms',
      label: 'الأقسام والمنصات',
      value: platformsCount,
      actionLabel: 'إدارة المنصات',
      target: 'platforms',
      icon: Library,
    },
    {
      id: 'authors',
      label: 'الكتّاب والمحاضرون',
      value: authorsCount,
      actionLabel: 'إدارة الكتّاب',
      target: 'authors',
      icon: Users,
    },
    {
      id: 'publications',
      label: 'الكتب والمؤلفات',
      value: publicationsCount,
      actionLabel: 'إدارة الكتب',
      target: 'publications',
      icon: BookOpen,
    },
    {
      id: 'lessons',
      label: 'الدروس والدورات',
      value: lessonsCount,
      actionLabel: 'إدارة الدروس',
      target: 'lessons',
      icon: GraduationCap,
    },
    {
      id: 'inquiries',
      label: 'استفسارات جديدة',
      value: unreadInquiriesCount,
      actionLabel: 'معالجة الرسائل',
      target: 'inquiries',
      icon: MessageSquare,
      valueColor: 'text-amber-600 dark:text-amber-400',
      actionColor: 'text-amber-700 dark:text-amber-400',
    },
    {
      id: 'visits',
      label: 'زيارات الموقع',
      value: visitsCount,
      actionLabel: 'إدارة المظهر',
      target: 'appearance',
      icon: Eye,
      valueColor: 'text-blue-600 dark:text-blue-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Dark Forest Emerald Hero Welcome Banner */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#0B3B35] p-6 text-white sm:flex-row sm:items-center dark:bg-[#092E29]">
        <div>
          <p className="text-xs font-semibold text-[#E5B84B]">أهلاً بك في لوحة الإدارة</p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {siteSettings?.siteName || 'إدارة بوابة المحتوى والمعرفة'}
          </h1>
          <p className="mt-1.5 text-sm text-emerald-100/80">
            منظومة إدارة المحتوى والكتّاب والمؤلفات والدروس — نظام التحديث التلقائي مفعل ونشط (إصدار الكاش #{cacheVersion}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isEmpty && canWrite && (
            <button
              type="button"
              onClick={onSeedData}
              disabled={isSeeding}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-900/50 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="h-4 w-4" />
              {isSeeding ? 'جاري التهيئة...' : 'تهيئة بيانات تجريبية'}
            </button>
          )}
          {canWrite && (
            <button
              type="button"
              onClick={onPurgeCache}
              disabled={purgingCache}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5B84B] px-5 py-2.5 text-xs font-bold text-[#0B3B35] transition-colors hover:bg-[#d8aa3e] disabled:opacity-60 whitespace-nowrap"
            >
              <Zap className="h-4 w-4" />
              {purgingCache ? 'جاري التحديث...' : 'تفريغ الكاش وتحديث الموقع'}
            </button>
          )}
        </div>
      </div>

      {/* 6-Column Stat Cards Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-teal-600/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/50"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-slate-400 group-hover:text-teal-700 dark:text-slate-500 dark:group-hover:text-teal-400 shrink-0" />
              </div>

              <div
                className={`my-3 text-center font-mono text-2xl font-bold tabular-nums ${
                  card.valueColor || 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {card.value.toLocaleString('en-US')}
              </div>

              <div
                className={`flex items-center justify-center gap-1 text-xs font-medium ${
                  card.actionColor || 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{card.actionLabel}</span>
                <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom 2-Column Split: Latest Inquiries + Audit Log */}
      {loading ? (
        <TableSkeleton rows={4} cols={4} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Latest Inquiries */}
          <div className="rounded-2xl border border-slate-200 bg-white lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  أحدث الاستفسارات الواردة
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inquiries')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 whitespace-nowrap"
              >
                عرض الكل
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            {inquiries.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد رسائل أو استفسارات واردة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 p-2 dark:divide-slate-800">
                {inquiries.slice(0, 4).map((inq) => (
                  <div
                    key={inq.id}
                    className="flex items-start justify-between gap-3 rounded-xl px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {inq.subject}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {inq.senderName} · {inq.message}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <InquiryStatusLabel status={inq.status} />
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatRelativeTime(inq.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Log */}
          <div className="rounded-2xl border border-slate-200 bg-white lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0B3B35] dark:text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  سجل النشاطات والعمليات الرقابية (Audit Log)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('audit')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400 whitespace-nowrap"
              >
                عرض السجل
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            {auditLogs.length === 0 ? (
              <div className="px-5 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
                لم يتم تسجيل عمليات إدارية بعد.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 p-2 dark:divide-slate-800">
                {auditLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <AuditActionLabel action={log.actionType} />
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {log.title}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {log.targetSection}
                        {log.details ? ` · ${log.details}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

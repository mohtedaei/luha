export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type ContentEntryKind = 'platform' | 'author' | 'publication' | 'lesson' | 'media';
export type ContentStatus = 'published' | 'draft' | 'archived';
export type MenuLocation = 'header' | 'footer';
export type InquiryStatus = 'unread' | 'replied' | 'archived';
export type AuditActionType = 'login' | 'create' | 'update' | 'delete' | 'cache_purge';
export type IntegrationPermission = 'read:content' | 'read:menus' | 'read:settings';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mohtedaei@gmail.com';

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_\-]+$/ },
  email: { min: 3, max: 254 },
  displayName: { min: 1, max: 120 },
  title: { min: 1, max: 160 },
  slug: { min: 1, max: 160, pattern: /^[a-z0-9\-]+$/ },
  subtitle: { min: 0, max: 200 },
  category: { min: 1, max: 80 },
  externalUrl: { min: 0, max: 500 },
  imageKey: { min: 0, max: 120 },
  summary: { min: 0, max: 2000 },
  menuLabel: { min: 1, max: 80 },
  menuHref: { min: 1, max: 300 },
  subject: { min: 1, max: 200 },
  message: { min: 1, max: 2000 },
  adminReply: { min: 0, max: 2000 },
  auditDetails: { min: 0, max: 400 },
  siteName: { min: 1, max: 120 },
  siteTagline: { min: 0, max: 240 },
  heroTitle: { min: 0, max: 200 },
  heroSubtitle: { min: 0, max: 400 },
  websiteUrl: { min: 0, max: 300 },
  integrationName: { min: 1, max: 100 },
  originUrl: { min: 1, max: 300 },
  keyPrefix: { min: 4, max: 24 },
  webhookUrl: { min: 0, max: 300 },
} as const;

export interface AdminProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContentEntry {
  id: string;
  entryKind: ContentEntryKind;
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  externalUrl: string;
  imageKey: string;
  status: ContentStatus;
  featured: boolean;
  summary: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NavMenuItem {
  id: string;
  label: string;
  href: string;
  location: MenuLocation;
  sortOrder: number;
  visible: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactInquiry {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  adminReply: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actionType: AuditActionType;
  targetSection: string;
  title: string;
  details: string;
  actorEmail: string;
  ownerId: string;
  createdAt?: unknown;
}

export interface PublicSiteSettings {
  siteName: string;
  siteTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  websiteUrl: string;
  cacheVersion: number;
  visitsCount: number;
  maintenanceMode: boolean;
  ownerId: string;
  updatedAt?: unknown;
}

export interface PrivateSiteSettings {
  supportEmail: string;
  alertEmail: string;
  inquiryNotifications: boolean;
  ownerId: string;
  updatedAt?: unknown;
}

export interface ApiIntegration {
  id: string;
  name: string;
  originUrl: string;
  keyPrefix: string;
  webhookUrl: string;
  permissions: IntegrationPermission[];
  active: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DashboardSection =
  | 'overview'
  | 'menus'
  | 'appearance'
  | 'platforms'
  | 'authors'
  | 'publications'
  | 'lessons'
  | 'media'
  | 'inquiries'
  | 'audit'
  | 'integrations'
  | 'team';

export function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function sanitizeSlug(val: string): string {
  const cleaned = val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || `entry-${Date.now().toString(36)}`).slice(0, BLUEPRINT_LIMITS.slug.max);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatRelativeTime(ts: unknown): string {
  if (!ts) return 'الآن';
  let date: Date | null = null;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'الآن';
  if (mins < 60) return `منذ ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} يوم`;
}

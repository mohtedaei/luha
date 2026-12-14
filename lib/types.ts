export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type ItemType = 'product' | 'service' | 'article';
export type ItemStatus = 'published' | 'draft' | 'archived';
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';
export type InquiryStatus = 'unread' | 'replied' | 'archived';
export type CustomerSegment = 'vip' | 'regular' | 'lead';
export type CustomerStatus = 'active' | 'blocked';
export type IntegrationPermission =
  | 'read:items'
  | 'read:settings'
  | 'write:orders'
  | 'write:inquiries';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mohtedaei@gmail.com';

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_\-]+$/ },
  email: { min: 3, max: 254 },
  displayName: { min: 1, max: 120 },
  title: { min: 1, max: 160 },
  slug: { min: 1, max: 160, pattern: /^[a-z0-9\-]+$/ },
  category: { min: 1, max: 80 },
  currency: { min: 1, max: 10 },
  description: { min: 0, max: 2000 },
  imageKey: { min: 0, max: 120 },
  orderNumber: { min: 3, max: 40, pattern: /^[A-Z0-9\-]+$/ },
  customerPhone: { min: 0, max: 40 },
  notes: { min: 0, max: 1000 },
  subject: { min: 1, max: 200 },
  message: { min: 1, max: 2000 },
  adminReply: { min: 0, max: 2000 },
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

export interface CatalogItem {
  id: string;
  title: string;
  slug: string;
  itemType: ItemType;
  category: string;
  price: number;
  currency: string;
  stock: number;
  status: ItemStatus;
  description: string;
  imageKey: string;
  featured: boolean;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  itemTitle: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  notes: string;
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

export interface SiteCustomer {
  id: string;
  fullName: string;
  email: string;
  segment: CustomerSegment;
  status: CustomerStatus;
  ordersCount: number;
  totalSpent: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicSiteSettings {
  siteName: string;
  siteTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  currency: string;
  websiteUrl: string;
  maintenanceMode: boolean;
  ownerId: string;
  updatedAt?: unknown;
}

export interface PrivateSiteSettings {
  supportEmail: string;
  alertEmail: string;
  orderNotifications: boolean;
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
  | 'items'
  | 'orders'
  | 'inquiries'
  | 'customers'
  | 'integrations'
  | 'team'
  | 'settings';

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
  return (cleaned || `item-${Date.now().toString(36)}`).slice(0, BLUEPRINT_LIMITS.slug.max);
}

export function sanitizeOrderNumber(val: string): string {
  const cleaned = val
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9\-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned.length >= 3 ? cleaned : `ORD-${Date.now().toString(36).toUpperCase()}`).slice(
    0,
    BLUEPRINT_LIMITS.orderNumber.max
  );
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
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

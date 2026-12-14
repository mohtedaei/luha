/**
 * Dirty Dozen Security Rules Verification Spec
 * Documents adversarial payloads expected to return PERMISSION_DENIED under firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Admin Spoof',
    collectionPath: 'orders/ord_1',
    operation: 'get',
    auth: { uid: 'spoof1', email: 'mohtedaei@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Assigned Admin Escalation',
    collectionPath: 'admins/user1',
    operation: 'create',
    auth: { uid: 'user1', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'user1',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      role: 'super_admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Item Create',
    collectionPath: 'items/item_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: {
      title: 'Test',
      slug: 'test',
      itemType: 'product',
      category: 'Hardware',
      price: 100,
      currency: 'SAR',
      stock: 5,
      status: 'published',
      description: 'desc',
      imageKey: 'audio',
      featured: false,
      ownerId: 'admin1',
      shadowFlag: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'ID Poisoning with Oversized Document ID',
    collectionPath: `items/${'x'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'OwnerId Spoofing on Create',
    collectionPath: 'items/item_2',
    operation: 'create',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: { ownerId: 'someone_else' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable createdAt Tampering on Update',
    collectionPath: 'items/item_1',
    operation: 'update',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp on Create',
    collectionPath: 'orders/ord_2',
    operation: 'create',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: { createdAt: '2021-05-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Draft Item Scraping via Unscoped List',
    collectionPath: 'items',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'PII Leak Attempt on Orders',
    collectionPath: 'orders',
    operation: 'list',
    auth: { uid: 'user2', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'PII Leak Attempt on Customers',
    collectionPath: 'customers/cust_1',
    operation: 'get',
    auth: { uid: 'user2', email: 'visitor@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded Array Injection on Integrations',
    collectionPath: 'integrations/int_1',
    operation: 'create',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: { permissions: [123, 456, 789, 10, 11, 12] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Invalid Status Value Poisoning on Order Update',
    collectionPath: 'orders/ord_1',
    operation: 'update',
    auth: { uid: 'admin1', email: 'mohtedaei@gmail.com', email_verified: true },
    payload: { status: 'hacked', notes: 'x'.repeat(1500) },
    expected: 'PERMISSION_DENIED',
  },
];

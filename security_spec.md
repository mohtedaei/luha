# Security Specification — Admin Dashboard

## 1. Data Invariants
1. **Verified Admin Gate**: Every privileged read/write (`orders`, `inquiries`, `customers`, `private_settings`, `integrations`, `admins`, `meta`, and non-published `items`) requires `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped super-admin email (`mohtedaei@gmail.com`) or an active `admins/{uid}` document with role `super_admin` or `editor`.
2. **PII Isolation**: Customer PII (`customerEmail`, `customerPhone`, `senderEmail`, `email`, `supportEmail`, `alertEmail`) is strictly segregated into admin-only collections (`orders`, `inquiries`, `customers`, `private_settings`, `admins`). `items` (when `status == 'published'`) and `public_settings` contain zero PII.
3. **Immutability & Ownership**: `ownerId` and `createdAt` are validated on creation (`ownerId == request.auth.uid`, `createdAt == request.time`) and locked immutable on update (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
4. **Strict Keys & Types**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, bounded string lengths, regex IDs (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).
5. **Privilege Escalation Prevention**: Only `isSuperAdmin()` can create, update, or delete `/admins/{adminUid}` records. Non-super-admins cannot self-register or elevate roles.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Admin Spoof**: Token has `email: "mohtedaei@gmail.com"`, `email_verified: false` -> Must return `PERMISSION_DENIED` on all admin collections.
2. **Self-Assigned Admin Escalation**: Non-admin authenticated user attempts `setDoc('/admins/user1', { uid: 'user1', role: 'super_admin', ... })` -> Must return `PERMISSION_DENIED`.
3. **Shadow Field Injection on Item Create**: Admin attempts creating an item with extra ghost key `isVerified: true` -> Must return `PERMISSION_DENIED` (`hasOnly` rejection).
4. **ID Poisoning**: Admin attempts write to `/items/${'a'.repeat(300)}` or `/items/bad$id` -> Must return `PERMISSION_DENIED` (`isValidId` failure).
5. **OwnerId Spoofing on Create**: Admin attempts creating an item with `ownerId: 'another_uid'` -> Must return `PERMISSION_DENIED`.
6. **Immutable `createdAt` Tampering on Update**: Admin attempts updating an item while mutating `createdAt` -> Must return `PERMISSION_DENIED`.
7. **Client-Forged Timestamp**: Create payload passes `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> Must return `PERMISSION_DENIED`.
8. **Draft Item Scraping (Public List)**: Unauthenticated client runs `list` on `/items` without `where('status', '==', 'published')` -> Must return `PERMISSION_DENIED`.
9. **PII Leak Attempt on Orders**: Non-admin signed-in user attempts `get` or `list` on `/orders` -> Must return `PERMISSION_DENIED`.
10. **PII Leak Attempt on Customers**: Non-admin signed-in user attempts `get` on `/customers/c1` -> Must return `PERMISSION_DENIED`.
11. **Unbounded Array Injection on Integrations**: Admin attempts creating integration with `permissions` array of 12 items (`> 5`) or non-string first element `[123]` -> Must return `PERMISSION_DENIED`.
12. **Terminal State Bypass without Valid Schema**: Attempting partial update on `/orders/o1` with invalid status `'hacked'` or oversized `notes` (`> 1000` chars) -> Must return `PERMISSION_DENIED`.

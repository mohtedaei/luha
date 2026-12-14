'use client';

import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export async function seedSampleDashboardData(uid: string): Promise<'seeded' | 'already_seeded'> {
  const sentinelRef = doc(db, 'meta', 'seed_status');
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists() && existing.data()?.seeded === true) {
      return 'already_seeded';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'meta/seed_status');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Public & Private Settings
  batch.set(doc(db, 'public_settings', 'main'), {
    siteName: 'منصة أفق للأجهزة والحلول الذكية',
    siteTagline: 'تجهيزات مكتبية وتقنية بمعايير هندسية دقيقة',
    heroTitle: 'أدوات عمل مصممة للإنجاز اليومي',
    heroSubtitle: 'مجموعة مختارة من الأجهزة الصوتية ولوحات المفاتيح والعدسات الاحترافية مع شحن مباشر وضمان شامل.',
    currency: 'SAR',
    websiteUrl: 'https://my-frontend-site.example.com',
    maintenanceMode: false,
    ownerId: uid,
    updatedAt: now,
  });

  batch.set(doc(db, 'private_settings', 'main'), {
    supportEmail: 'support@ofoq-store.example.com',
    alertEmail: 'ops@ofoq-store.example.com',
    orderNotifications: true,
    ownerId: uid,
    updatedAt: now,
  });

  // 2. Catalog Items (4 items: 3 products with crisp studio assets + 1 service)
  const sampleItems = [
    {
      id: 'item_audio_studio',
      title: 'مكبر صوت مكتبي ألومنيوم لاسلكي',
      slug: 'wireless-aluminum-speaker',
      itemType: 'product',
      category: 'صوتيات',
      price: 1290,
      currency: 'SAR',
      stock: 24,
      status: 'published',
      description: 'مكبر صوت مكتبي مصنوع من الألومنيوم المؤكسد الأسود مع معالجة صوتية متوازنة واتصال لاسلكي منخفض الكمون.',
      imageKey: 'audio',
      featured: true,
    },
    {
      id: 'item_titanium_keyboard',
      title: 'لوحة مفاتيح ميكانيكية تيتانيوم',
      slug: 'titanium-mechanical-keyboard',
      itemType: 'product',
      category: 'تجهيزات المكتب',
      price: 940,
      currency: 'SAR',
      stock: 15,
      status: 'published',
      description: 'هيكل من التيتانيوم المصقول بدقة عالية مع مفاتيح هادئة وإضاءة خلفية متدرجة ومفرش جلد طبيعي.',
      imageKey: 'workspace',
      featured: true,
    },
    {
      id: 'item_prime_lens',
      title: 'عدسة تصوير احترافية 35 ملم F1.4',
      slug: 'prime-camera-lens-35mm',
      itemType: 'product',
      category: 'تصوير وبصريات',
      price: 3450,
      currency: 'SAR',
      stock: 7,
      status: 'published',
      description: 'عدسة بصرية سريعة بفتحة F1.4 وهيكل معدني مدمج مقاومة للغبار والرطوبة لتصوير الاستوديو والوثائقي.',
      imageKey: 'optics',
      featured: false,
    },
    {
      id: 'item_studio_setup',
      title: 'باقة تهيئة استوديو البث والإنتاج',
      slug: 'studio-setup-consultation',
      itemType: 'service',
      category: 'خدمات استشارية',
      price: 1800,
      currency: 'SAR',
      stock: 10,
      status: 'draft',
      description: 'خدمة ميدانية متكاملة لمعايرة الصوت والإضاءة وربط المعدات داخل مقرات الشركات وصناع المحتوى.',
      imageKey: 'none',
      featured: false,
    },
  ];

  for (const item of sampleItems) {
    batch.set(doc(db, 'items', item.id), {
      title: item.title,
      slug: item.slug,
      itemType: item.itemType,
      category: item.category,
      price: item.price,
      currency: item.currency,
      stock: item.stock,
      status: item.status,
      description: item.description,
      imageKey: item.imageKey,
      featured: item.featured,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Orders (3 realistic records)
  const sampleOrders = [
    {
      id: 'ord_2026_1041',
      orderNumber: 'ORD-2026-1041',
      customerName: 'سلمان عبد الله الحربي',
      customerEmail: 'salman.harbi@example.com',
      customerPhone: '+966501234567',
      itemTitle: 'مكبر صوت مكتبي ألومنيوم لاسلكي',
      amount: 1290,
      currency: 'SAR',
      status: 'completed',
      notes: 'تم التسليم عبر شركة الشحن السريع في الرياض.',
    },
    {
      id: 'ord_2026_1042',
      orderNumber: 'ORD-2026-1042',
      customerName: 'نورة فهد القحطاني',
      customerEmail: 'noura.q@example.com',
      customerPhone: '+966559876543',
      itemTitle: 'لوحة مفاتيح ميكانيكية تيتانيوم',
      amount: 940,
      currency: 'SAR',
      status: 'processing',
      notes: 'قيد التغليف والتجهيز في المستودع المركزي.',
    },
    {
      id: 'ord_2026_1043',
      orderNumber: 'ORD-2026-1043',
      customerName: 'طارق زياد المنصور',
      customerEmail: 'tariq.m@example.com',
      customerPhone: '+966543219876',
      itemTitle: 'عدسة تصوير احترافية 35 ملم F1.4',
      amount: 3450,
      currency: 'SAR',
      status: 'pending',
      notes: 'بانتظار تأكيد موعد الاستلام من الفرع.',
    },
  ];

  for (const order of sampleOrders) {
    batch.set(doc(db, 'orders', order.id), {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      itemTitle: order.itemTitle,
      amount: order.amount,
      currency: order.currency,
      status: order.status,
      notes: order.notes,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Inquiries (2 records)
  batch.set(doc(db, 'inquiries', 'inq_101'), {
    senderName: 'مها خالد العتيبي',
    senderEmail: 'maha.otaibi@example.com',
    subject: 'طلب عرض سعر لتجهيز 15 محطة عمل',
    message: 'مرحباً، نرغب في الحصول على عرض سعر رسمي لتوريد 15 لوحة مفاتيح تيتانيوم ومكبرات صوت لمقر شركتنا الجديد.',
    status: 'unread',
    adminReply: '',
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'inquiries', 'inq_102'), {
    senderName: 'فيصل بدر الدوسري',
    senderEmail: 'faisal.d@example.com',
    subject: 'استفسار حول توافق العدسة',
    message: 'هل تتوفر العدسة بمقاس E-Mount بشكل فوري أم تتطلب حجزاً مسبقاً؟',
    status: 'replied',
    adminReply: 'أهلاً فيصل، النسخة المتوفرة حالياً متوافقة مباشرة وجاهزة للشحن خلال 24 ساعة.',
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 5. Customers (2 records)
  batch.set(doc(db, 'customers', 'cust_101'), {
    fullName: 'سلمان عبد الله الحربي',
    email: 'salman.harbi@example.com',
    segment: 'vip',
    status: 'active',
    ordersCount: 4,
    totalSpent: 5480,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'customers', 'cust_102'), {
    fullName: 'نورة فهد القحطاني',
    email: 'noura.q@example.com',
    segment: 'regular',
    status: 'active',
    ordersCount: 2,
    totalSpent: 1880,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 6. Default API Integration Connection
  batch.set(doc(db, 'integrations', 'int_main_site'), {
    name: 'الواجهة الأمامية الرئيسية للموقع',
    originUrl: 'https://my-frontend-site.example.com',
    keyPrefix: 'pk_live_ofoq98',
    webhookUrl: 'https://my-frontend-site.example.com/api/revalidate',
    permissions: ['read:items', 'read:settings'],
    active: true,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 7. Sentinel doc
  batch.set(sentinelRef, {
    seeded: true,
    seededBy: uid,
    seededAt: now,
  });

  try {
    await batch.commit();
    return 'seeded';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}

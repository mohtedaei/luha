'use client';

import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export async function seedSampleDashboardData(
  uid: string,
  actorEmail: string
): Promise<'seeded' | 'already_seeded'> {
  const sentinelRef = doc(db, 'meta', 'cms_seed_v2');
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists() && existing.data()?.seeded === true) {
      return 'already_seeded';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'meta/cms_seed_v2');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Public & Private Settings (No currency/prices)
  batch.set(doc(db, 'public_settings', 'main'), {
    siteName: 'بوابة المحتوى والمعرفة',
    siteTagline: 'منصة شاملة لإدارة المقالات والكتب والدروس والمحاضرين',
    heroTitle: 'مكتبة رقمية وبوابة دروس متكاملة',
    heroSubtitle: 'تصفح أحدث الإصدارات والكتب المحققة والسلاسل العلمية المنظمة في مكان واحد.',
    websiteUrl: 'https://my-frontend-site.example.com',
    cacheVersion: 1,
    visitsCount: 313,
    maintenanceMode: false,
    ownerId: uid,
    updatedAt: now,
  });

  batch.set(doc(db, 'private_settings', 'main'), {
    supportEmail: 'editorial@knowledge-portal.example.com',
    alertEmail: 'admin@knowledge-portal.example.com',
    inquiryNotifications: true,
    ownerId: uid,
    updatedAt: now,
  });

  // 2. Navigation Menus
  const sampleMenus = [
    { id: 'menu_home', label: 'الرئيسية', href: '#hero', location: 'header', sortOrder: 1 },
    { id: 'menu_platforms', label: 'المنصات والأقسام', href: '#platforms', location: 'header', sortOrder: 2 },
    { id: 'menu_books', label: 'الكتب والمؤلفات', href: '#publications', location: 'header', sortOrder: 3 },
    { id: 'menu_lessons', label: 'الدروس العلمية', href: '#lessons', location: 'header', sortOrder: 4 },
  ];

  for (const menu of sampleMenus) {
    batch.set(doc(db, 'nav_menus', menu.id), {
      label: menu.label,
      href: menu.href,
      location: menu.location,
      sortOrder: menu.sortOrder,
      visible: true,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Content Entries across platforms, authors, publications, lessons, media
  const sampleEntries = [
    {
      id: 'ent_plat_fiqh',
      entryKind: 'platform',
      title: 'منصة الفقه والأصول',
      slug: 'fiqh-principles-platform',
      subtitle: 'أرشيف المتون والشروح الفقهية المصنفة',
      category: 'منصات الكتب',
      externalUrl: '',
      imageKey: 'none',
      status: 'published',
      featured: true,
      summary: 'منصة معرفية متخصصة تضم أمهات المصادر الفقهية مع فهرسة موضوعية دقيقة.',
    },
    {
      id: 'ent_plat_thought',
      entryKind: 'platform',
      title: 'منصة الفكر والمنطق',
      slug: 'thought-and-logic',
      subtitle: 'دراسات وأبحاث في الفلسفة الإسلامية والمنطق',
      category: 'منصات الكتب',
      externalUrl: '',
      imageKey: 'none',
      status: 'published',
      featured: false,
      summary: 'تجمع الكتب والمقالات التحليلية في علم الكلام والمنطق والفكر المعاصر.',
    },
    {
      id: 'ent_auth_1',
      entryKind: 'author',
      title: 'الشيخ د. عبد الله الحسيني',
      slug: 'sheikh-abdullah-husseini',
      subtitle: 'أستاذ الفقه والأصول — كلية الدراسات العليا',
      category: 'العلماء والمحاضرون',
      externalUrl: '',
      imageKey: 'none',
      status: 'published',
      featured: true,
      summary: 'باحث ومحاضر في أصول الفقه المقارن وله عدة مؤلفات محققة وسلاسل صوتية.',
    },
    {
      id: 'ent_auth_2',
      entryKind: 'author',
      title: 'أ. د. ناصر الدين الموسوي',
      slug: 'prof-nasser-mousawi',
      subtitle: 'محقق ومؤرخ للتراث المخطوط',
      category: 'العلماء والمحاضرون',
      externalUrl: '',
      imageKey: 'none',
      status: 'published',
      featured: false,
      summary: 'متخصص في تحقيق المخطوطات التاريخية والأدبية وتوثيق الأسانيد.',
    },
    {
      id: 'ent_pub_1',
      entryKind: 'publication',
      title: 'مدخل إلى مناهج البحث التراثي',
      slug: 'intro-heritage-research',
      subtitle: 'تأليف: د. عبد الله الحسيني',
      category: 'أبحاث ومؤلفات',
      externalUrl: '',
      imageKey: 'workspace',
      status: 'published',
      featured: true,
      summary: 'كتاب منهجي يشرح قواعد التحقيق والمقابلة بين النسخ الخطية وأساليب التوثيق العلمي.',
    },
    {
      id: 'ent_pub_2',
      entryKind: 'publication',
      title: 'قراءة في الرسائل المنطقية الكلاسيكية',
      slug: 'classical-logic-treatises',
      subtitle: 'تأليف: أ. د. ناصر الدين الموسوي',
      category: 'الفكر والمنطق',
      externalUrl: '',
      imageKey: 'optics',
      status: 'published',
      featured: false,
      summary: 'دراسة تحليلية لنشأة التصنيف المنطقي وتطور المصطلح العلمي عبر القرون.',
    },
    {
      id: 'ent_les_1',
      entryKind: 'lesson',
      title: 'سلسلة شرح أصول الاستنباط — الدرس الأول',
      slug: 'usul-istinbat-lesson-1',
      subtitle: 'المحاضر: د. عبد الله الحسيني · 42 دقيقة',
      category: 'دروس تمهيدية',
      externalUrl: '',
      imageKey: 'audio',
      status: 'published',
      featured: true,
      summary: 'الدرس الافتتاحي في مبادئ علم الأصول وتعريف الدليل والحكم الشرعي.',
    },
    {
      id: 'ent_med_1',
      entryKind: 'media',
      title: 'صورة غلاف القاعة العلمية',
      slug: 'study-hall-cover-media',
      subtitle: 'أصول واجهة القسم الرئيسي',
      category: 'صور الواجهة',
      externalUrl: '',
      imageKey: 'workspace',
      status: 'published',
      featured: true,
      summary: 'ملف بصري بدقة عالية مخصص للبانر الرئيسي للمنصة.',
    },
  ];

  for (const entry of sampleEntries) {
    batch.set(doc(db, 'content_entries', entry.id), {
      entryKind: entry.entryKind,
      title: entry.title,
      slug: entry.slug,
      subtitle: entry.subtitle,
      category: entry.category,
      externalUrl: entry.externalUrl,
      imageKey: entry.imageKey,
      status: entry.status,
      featured: entry.featured,
      summary: entry.summary,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Inquiries
  batch.set(doc(db, 'inquiries', 'inq_cms_1'), {
    senderName: 'محمود كريم العاملي',
    senderEmail: 'mahmoud.amili@example.com',
    subject: 'اقتراح إضافة فهرس موضوعي للمحاضرات الصوتية',
    message: 'السلام عليكم، نقترح تصنيف المحاضرات حسب المستوى الدراسي لتسهيل وصول الطلبة الجدد.',
    status: 'unread',
    adminReply: '',
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 5. Initial Audit Log
  batch.set(doc(db, 'audit_logs', 'log_seed_1'), {
    actionType: 'create',
    targetSection: 'إدارة المحتوى',
    title: 'تهيئة البيانات الأساسية للمنصة',
    details: 'تمت إضافة المنصات والكتّاب والمؤلفات والدروس الأولية.',
    actorEmail,
    ownerId: uid,
    createdAt: now,
  });

  // 6. Default Integration
  batch.set(doc(db, 'integrations', 'int_main_site'), {
    name: 'الواجهة الأمامية للموقع (index.htm)',
    originUrl: 'https://my-frontend-site.example.com',
    keyPrefix: 'pk_live_cms98',
    webhookUrl: '',
    permissions: ['read:content', 'read:menus', 'read:settings'],
    active: true,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  });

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

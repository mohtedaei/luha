'use client';

import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { AuditActionType, BLUEPRINT_LIMITS, clampString } from './types';

export async function recordAuditLog(params: {
  actionType: AuditActionType;
  targetSection: string;
  title: string;
  details: string;
  actorEmail: string;
  ownerId: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actionType: params.actionType,
      targetSection: clampString(params.targetSection, BLUEPRINT_LIMITS.category.max) || 'النظام',
      title: clampString(params.title, BLUEPRINT_LIMITS.title.max) || 'عملية إدارية',
      details: clampString(params.details, BLUEPRINT_LIMITS.auditDetails.max),
      actorEmail: clampString(params.actorEmail, BLUEPRINT_LIMITS.email.max) || 'admin@example.com',
      ownerId: params.ownerId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

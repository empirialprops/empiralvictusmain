import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { hasAdminClaim } from './authorization.js';

if (!getApps().length) initializeApp();

export const adminAuth = getAuth();
export const adminDb = getFirestore();
export const adminStorage = getStorage();
export { FieldValue, Timestamp, HttpsError, logger };

export function requireUser(request: CallableRequest<unknown>): string {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  return request.auth.uid;
}

export function requireAdmin(request: CallableRequest<unknown>): string {
  const uid = requireUser(request);
  if (!hasAdminClaim(request.auth?.token)) throw new HttpsError('permission-denied', 'Administrator access is required.');
  return uid;
}

export function validateId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) {
    throw new HttpsError('invalid-argument', `${label} is invalid.`);
  }
  return value;
}

export function validateText(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string') throw new HttpsError('invalid-argument', `${label} must be text.`);
  const cleaned = value.trim();
  if (required && !cleaned) throw new HttpsError('invalid-argument', `${label} is required.`);
  if (cleaned.length > max) throw new HttpsError('invalid-argument', `${label} is too long.`);
  return cleaned;
}

export function asDate(value: unknown, label: string): Date {
  const date = value instanceof Date ? value : typeof value === 'string' ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) throw new HttpsError('invalid-argument', `${label} must be a valid date.`);
  return date;
}

export function iso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date(0).toISOString();
}

export function safeLog(error: unknown, context: string): void {
  logger.error(context, error instanceof Error ? { message: error.message } : { error: String(error) });
}

export async function assertOwnerProof(path: string, giveawayId: string, uid: string, kind: 'social' | 'tournament'): Promise<void> {
  const expectedPrefix = `giveaway-proofs/${giveawayId}/${uid}/${kind}-`;
  if (!path.startsWith(expectedPrefix) || path.includes('..')) throw new HttpsError('permission-denied', 'The uploaded file does not belong to your account.');
  const file = adminStorage.bucket().file(path);
  const [exists] = await file.exists();
  if (!exists) throw new HttpsError('failed-precondition', 'Upload the proof file before submitting.');
  const [metadata] = await file.getMetadata();
  const metadataUid = metadata.metadata?.ownerUid;
  const metadataGiveaway = metadata.metadata?.giveawayId;
  const metadataKind = metadata.metadata?.kind;
  const size = Number(metadata.size || 0);
  const contentType = metadata.contentType || '';
  if (metadataUid !== uid || metadataGiveaway !== giveawayId || metadataKind !== kind || size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(contentType)) {
    throw new HttpsError('permission-denied', 'The uploaded proof does not meet the file requirements.');
  }
}
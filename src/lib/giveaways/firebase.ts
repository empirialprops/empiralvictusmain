import { auth, db, isFirebaseConfigured, storage, app } from '@/lib/firebase/config';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';
import type { Giveaway, GiveawayDeliveryLog, GiveawayEntry, SocialVerification } from './types';

const functions = getFunctions(app, 'us-central1');

function serializeValue(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serializeValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeValue(item)]));
  }
  return value;
}

function serializeRecord(value: unknown): Record<string, unknown> {
  const serialized = serializeValue(value);
  return serialized && typeof serialized === 'object' && !Array.isArray(serialized)
    ? serialized as Record<string, unknown>
    : {};
}

export type GiveawayActionResult<T = Record<string, unknown>> = T & { ok: boolean; message?: string };

export function subscribeGiveaways(onData: (items: Giveaway[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'giveaways'), where('status', 'in', ['live', 'ended']), orderBy('startAt', 'asc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as Giveaway)),
    (error) => onError?.(error),
  );
}

export function subscribeAdminGiveaways(onData: (items: Giveaway[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  return onSnapshot(query(collection(db, 'giveaways'), orderBy('updatedAt', 'desc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as Giveaway)),
    (error) => onError?.(error));
}

export async function getGiveaway(id: string): Promise<Giveaway | null> {
  if (!db) return null;
  const snapshot = await getDoc(doc(db, 'giveaways', id));
  return snapshot.exists() ? ({ ...serializeRecord(snapshot.data()), id: snapshot.id } as Giveaway) : null;
}

export function subscribeGiveaway(id: string, onData: (item: Giveaway | null) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) { onData(null); return () => {}; }
  return onSnapshot(doc(db, 'giveaways', id),
    (snapshot) => onData(snapshot.exists() ? ({ ...serializeRecord(snapshot.data()), id: snapshot.id } as Giveaway) : null),
    (error) => onError?.(error));
}

export async function getMyGiveawayEntries(uid: string): Promise<GiveawayEntry[]> {
  if (!db) return [];
  const snapshot = await getDocs(query(collection(db, 'users', uid, 'giveawayEntries'), orderBy('createdAt', 'desc')));
  return snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id } as GiveawayEntry));
}

export function subscribeMyEntries(uid: string, onData: (items: GiveawayEntry[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  return onSnapshot(query(collection(db, 'users', uid, 'giveawayEntries'), orderBy('createdAt', 'desc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as GiveawayEntry)),
    (error) => onError?.(error));
}

export function subscribeGiveawayEntries(giveawayId: string, onData: (items: GiveawayEntry[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  return onSnapshot(query(collection(db, 'giveaways', giveawayId, 'entries'), orderBy('createdAt', 'desc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as GiveawayEntry)),
    (error) => onError?.(error));
}

export function subscribeSocialVerifications(giveawayId: string, onData: (items: SocialVerification[]) => void, onError?: (error: Error) => void, ownerUid?: string): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const filters = ownerUid ? [where('uid', '==', ownerUid), orderBy('updatedAt', 'desc')] as const : [orderBy('updatedAt', 'desc')] as const;
  return onSnapshot(query(collection(db, 'giveaways', giveawayId, 'socialVerifications'), ...filters),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as SocialVerification)),
    (error) => onError?.(error));
}

export function subscribeReviewQueue(onSocial: (items: SocialVerification[]) => void, onEntries: (items: GiveawayEntry[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) {
    onSocial([]);
    onEntries([]);
    return () => {};
  }
  const socialUnsubscribe = onSnapshot(query(collectionGroup(db, 'socialVerifications'), where('status', '==', 'awaiting_review')),
    (snapshot) => onSocial(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as SocialVerification)),
    (error) => onError?.(error));
  const entriesUnsubscribe = onSnapshot(query(collectionGroup(db, 'entries'), where('status', '==', 'pending_review')),
    (snapshot) => onEntries(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }) as GiveawayEntry)),
    (error) => onError?.(error));
  return () => {
    socialUnsubscribe();
    entriesUnsubscribe();
  };
}

export function subscribeGiveawayWinners(giveawayId: string, onData: (items: NonNullable<Giveaway['winners']>) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) { onData([]); return () => {}; }
  return onSnapshot(query(collection(db, 'giveaways', giveawayId, 'winners'), orderBy('winnerNumber', 'asc')),
    (snapshot) => onData(snapshot.docs.map((item) => serializeValue(item.data()) as NonNullable<Giveaway['winners']>[number])),
    (error) => onError?.(error));
}

export function subscribeSpinAudit(giveawayId: string, onData: (items: Array<Record<string, unknown> & { id: string }>) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) { onData([]); return () => {}; }
  return onSnapshot(query(collection(db, 'giveaways', giveawayId, 'spinAudit'), orderBy('createdAt', 'desc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id }))),
    (error) => onError?.(error));
}

export function subscribeGiveawayDeliveryLogs(giveawayId: string, onData: (items: GiveawayDeliveryLog[]) => void, onError?: (error: Error) => void): Unsubscribe {
  if (!db) { onData([]); return () => {}; }
  return onSnapshot(query(collection(db, 'dmLogs'), where('giveawayId', '==', giveawayId), orderBy('createdAt', 'desc')),
    (snapshot) => onData(snapshot.docs.map((item) => ({ ...serializeRecord(item.data()), id: item.id } as GiveawayDeliveryLog))),
    (error) => onError?.(error));
}

export async function uploadGiveawayProof(giveawayId: string, uid: string, file: File, kind: 'social' | 'tournament'): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured yet.');
  if (!['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(file.type)) throw new Error('Upload a PNG, JPG, WebP, or PDF file.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Files must be 5 MB or smaller.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'proof';
  const path = `giveaway-proofs/${giveawayId}/${uid}/${kind}-${Date.now()}-${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type, customMetadata: { ownerUid: uid, giveawayId, kind } });
  return path;
}

export async function uploadGiveawayBanner(giveawayId: string, file: File): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured yet.');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG, or WebP banner.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Banners must be 8 MB or smaller.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'banner';
  const path = `giveaway-banners/${giveawayId}/${Date.now()}-${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadGiveawayBannerFile(file: File): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured yet.');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG, or WebP banner.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Banners must be 8 MB or smaller.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'banner';
  const path = `giveaway-banners/new-${Date.now()}/${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function getGiveawayProofUrl(path: string): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured yet.');
  return getDownloadURL(ref(storage, path));
}

async function callFunction<T>(name: string, data: Record<string, unknown> = {}): Promise<T> {
  if (!isFirebaseConfigured || !auth.currentUser) throw new Error('Sign in to continue.');
  const callable = httpsCallable<Record<string, unknown>, T>(functions, name);
  const result = await callable(data);
  return result.data;
}

export const callGiveawayFunction = callFunction;

export async function beginDiscordSignInOrLink(): Promise<void> {
  const endpoint = import.meta.env.VITE_DISCORD_AUTH_FUNCTION_URL as string | undefined;
  const siteUrl = import.meta.env.VITE_SITE_URL as string | undefined;
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined;
  if (!endpoint || !siteUrl || !clientId) throw new Error('Discord sign-in is not configured yet. Add the Discord settings to the app environment.');
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : undefined;
  const response = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}action=start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ clientId, siteUrl }),
  });
  const data = await response.json() as { authorizationUrl?: string; error?: string };
  if (!response.ok || !data.authorizationUrl) throw new Error(data.error || 'Could not start Discord sign-in.');
  window.location.assign(data.authorizationUrl);
}

export async function consumeDiscordSession(session: string): Promise<string> {
  const endpoint = import.meta.env.VITE_DISCORD_AUTH_FUNCTION_URL as string | undefined;
  if (!endpoint) throw new Error('Discord sign-in is not configured yet.');
  const response = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}action=consume&session=${encodeURIComponent(session)}`);
  const data = await response.json() as { customToken?: string; error?: string };
  if (!response.ok || !data.customToken) throw new Error(data.error || 'Discord sign-in could not be completed.');
  return data.customToken;
}

export async function beginSocialOAuth(giveawayId: string, linkId: string, platform: string): Promise<{ authorizationUrl?: string; manualFallback?: boolean }> {
  return callFunction('beginSocialOAuth', { giveawayId, linkId, platform, siteOrigin: window.location.origin });
}

import { randomBytes, randomInt } from 'node:crypto';
import { onCall, onRequest } from 'firebase-functions/v2/https';
import { defineBoolean, defineSecret, defineString } from 'firebase-functions/params';
import { Timestamp, FieldValue, HttpsError, adminAuth, adminDb, adminStorage, logger, requireAdmin, requireUser, safeLog, validateId, validateText, asDate, assertOwnerProof, iso } from './shared.js';
import { hasMatchingVerifiedTasks, isValidGiveawayTaskCount } from './validation.js';

const DISCORD_BOT_TOKEN = defineSecret('DISCORD_BOT_TOKEN');
const DISCORD_CLIENT_ID = defineString('DISCORD_CLIENT_ID', { default: '' });
const DISCORD_CLIENT_SECRET = defineSecret('DISCORD_CLIENT_SECRET');
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const SITE_URL = defineString('SITE_URL', { default: '' });
const DISCORD_REDIRECT_URI = defineString('DISCORD_REDIRECT_URI', { default: '' });
const GOOGLE_SOCIAL_REDIRECT_URI = defineString('GOOGLE_SOCIAL_REDIRECT_URI', { default: '' });
const TWITCH_SOCIAL_REDIRECT_URI = defineString('TWITCH_SOCIAL_REDIRECT_URI', { default: '' });
const DISCORD_GUILD_ID = defineString('DISCORD_GUILD_ID', { default: '' });
const EMAIL_FROM = defineString('EMAIL_FROM', { default: '' });
const GOOGLE_CLIENT_ID = defineString('GOOGLE_CLIENT_ID', { default: '' });
const TWITCH_CLIENT_ID = defineString('TWITCH_CLIENT_ID', { default: '' });
const YOUTUBE_OAUTH_ENABLED = defineBoolean('YOUTUBE_OAUTH_ENABLED', { default: false });
const TWITCH_OAUTH_ENABLED = defineBoolean('TWITCH_OAUTH_ENABLED', { default: false });
const GOOGLE_CLIENT_SECRET = defineSecret('GOOGLE_CLIENT_SECRET');
const TWITCH_CLIENT_SECRET = defineSecret('TWITCH_CLIENT_SECRET');

const DISCORD_API = 'https://discord.com/api/v10';
const MAX_TITLE = 120;
const MAX_TEXT = 10000;
const SOCIAL_PLATFORMS = new Set(['DISCORD', 'YOUTUBE', 'TWITCH', 'TWITTER_X', 'INSTAGRAM', 'TIKTOK', 'OTHER']);
const VERIFY_METHODS = new Set(['DISCORD_SERVER', 'YOUTUBE', 'TWITCH', 'MANUAL']);
const GIVEAWAY_TYPES = new Set(['THIRD_PARTY', 'SPIN_WHEEL', 'GAMING_TOURNAMENT']);

interface SocialLinkInput {
  id: string;
  platform: string;
  url: string;
  verificationMethod: string;
  guildId?: string;
  channelId?: string;
}

function secret(name: string): string {
  const value = oauthSecret(name);
  if (!value || value.startsWith('replace-with-')) throw new HttpsError('failed-precondition', `${name} is not configured.`);
  return value;
}

function siteOrigins(): string[] {
  return SITE_URL.value().split(',').map((entry) => entry.trim()).filter(Boolean).map((entry) => new URL(entry).origin);
}

function oauthSecret(name: string): string {
  if (name === 'DISCORD_CLIENT_ID') return DISCORD_CLIENT_ID.value();
  if (name === 'DISCORD_CLIENT_SECRET') return DISCORD_CLIENT_SECRET.value();
  if (name === 'DISCORD_BOT_TOKEN') return DISCORD_BOT_TOKEN.value();
  if (name === 'RESEND_API_KEY') return RESEND_API_KEY.value();
  if (name === 'GOOGLE_CLIENT_SECRET') return GOOGLE_CLIENT_SECRET.value();
  if (name === 'TWITCH_CLIENT_SECRET') return TWITCH_CLIENT_SECRET.value();
  return '';
}

function optionalOAuthSecret(name: string): string {
  try { return oauthSecret(name); } catch { return ''; }
}

function siteOriginOrThrow(origin: string): string {
  let normalized: string;
  try { normalized = new URL(origin).origin; } catch { throw new HttpsError('invalid-argument', 'The return address is invalid.'); }
  if (!siteOrigins().includes(normalized)) throw new HttpsError('permission-denied', 'The return address is not permitted.');
  return normalized;
}

function normalizeSiteOrigin(origin: string): string | null {
  try {
    const normalized = new URL(origin).origin;
    return siteOrigins().includes(normalized) ? normalized : null;
  } catch { return null; }
}

function setCors(request: Parameters<Parameters<typeof onRequest>[0]>[0], response: Parameters<Parameters<typeof onRequest>[0]>[1]): boolean {
  const origin = normalizeSiteOrigin(String(request.headers.origin || ''));
  if (!origin) {
    response.status(403).json({ error: 'This website is not permitted to use the sign-in service.' });
    return false;
  }
  response.set('Access-Control-Allow-Origin', origin);
  response.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  response.set('Access-Control-Max-Age', '3600');
  response.set('Vary', 'Origin');
  if (request.method === 'OPTIONS') {
    response.status(204).send('');
    return false;
  }
  return true;
}

function validateSocialLinks(value: unknown): SocialLinkInput[] {
  if (!isValidGiveawayTaskCount(value)) {
    throw new HttpsError('invalid-argument', 'Add between two and four social links.');
  }
  return value.map((item) => {
    if (!item || typeof item !== 'object') throw new HttpsError('invalid-argument', 'A social link is invalid.');
    const raw = item as Record<string, unknown>;
    const platform = validateText(raw.platform, 'Social platform', 24);
    const verificationMethod = validateText(raw.verificationMethod, 'Verification method', 24);
    if (!SOCIAL_PLATFORMS.has(platform) || !VERIFY_METHODS.has(verificationMethod)) throw new HttpsError('invalid-argument', 'A social platform or verification method is not supported.');
    const link = validateText(raw.url, 'Social link', 2048);
    let parsed: URL;
    try { parsed = new URL(link); } catch { throw new HttpsError('invalid-argument', 'Enter a valid social link.'); }
    if (parsed.protocol !== 'https:') throw new HttpsError('invalid-argument', 'Social links must use HTTPS.');
    const id = typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(raw.id) ? raw.id : randomBytes(8).toString('hex');
    const platformExpectedMethod: Record<string, string> = {
      DISCORD: 'DISCORD_SERVER',
      YOUTUBE: 'YOUTUBE',
      TWITCH: 'TWITCH',
    };
    if (platformExpectedMethod[platform] && platformExpectedMethod[platform] !== verificationMethod) throw new HttpsError('invalid-argument', 'Choose the supported verification method for this platform.');
    const output: SocialLinkInput = { id, platform, url: parsed.toString(), verificationMethod };
    if (typeof raw.guildId === 'string' && /^[0-9]{5,25}$/.test(raw.guildId)) output.guildId = raw.guildId;
    if (typeof raw.channelId === 'string' && /^[0-9A-Za-z_-]{3,100}$/.test(raw.channelId)) output.channelId = raw.channelId;
    return output;
  });
}

function validateGiveawayPayload(input: Record<string, unknown>, previous?: FirebaseFirestore.DocumentData): FirebaseFirestore.DocumentData {
  const title = validateText(input.title, 'Title', MAX_TITLE);
  const type = validateText(input.type, 'Giveaway type', 32);
  if (!GIVEAWAY_TYPES.has(type)) throw new HttpsError('invalid-argument', 'Choose a supported giveaway type.');
  const status = validateText(input.status, 'Status', 16);
  if (!['draft', 'live', 'ended'].includes(status)) throw new HttpsError('invalid-argument', 'Choose draft, live, or ended.');
  const startAt = asDate(input.startAt, 'Start time');
  const endAt = asDate(input.endAt, 'End time');
  if (endAt <= startAt) throw new HttpsError('invalid-argument', 'The end time must be after the start time.');
  const previousStatus = previous?.status;
  const socialLinks = validateSocialLinks(input.socialLinks);
  const taskIds = new Set<string>();
  for (const link of socialLinks) {
    if (taskIds.has(link.id)) link.id = randomBytes(8).toString('hex');
    taskIds.add(link.id);
  }
  const result: FirebaseFirestore.DocumentData = {
    title,
    description: validateText(input.description, 'Description', MAX_TEXT, false),
    type,
    status,
    startAt: Timestamp.fromDate(startAt),
    endAt: Timestamp.fromDate(endAt),
    prize: validateText(input.prize, 'Prize', 240),
    socialLinks,
    entriesCount: previous?.entriesCount ?? 0,
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (previousStatus === 'live') {
    result.entriesCount = Number(previous?.entriesCount || 0);
  }
  if (previous) result.winners = FieldValue.delete();
  if (typeof input.bannerUrl === 'string' && input.bannerUrl.startsWith('https://')) result.bannerUrl = validateText(input.bannerUrl, 'Banner URL', 2048);
  if (type === 'THIRD_PARTY') {
    const data = input.thirdParty as Record<string, unknown> | undefined;
    if (!data) throw new HttpsError('invalid-argument', 'Enter the external giveaway instructions.');
    let external: URL;
    try { external = new URL(validateText(data.externalLink, 'External link', 2048)); } catch { throw new HttpsError('invalid-argument', 'Enter a valid external link.'); }
    if (external.protocol !== 'https:') throw new HttpsError('invalid-argument', 'The external link must use HTTPS.');
    result.thirdParty = { details: validateText(data.details, 'Entry instructions', MAX_TEXT), externalLink: external.toString(), codeOrInstructions: validateText(data.codeOrInstructions, 'Code or instructions', 1000, false) };
  }
  if (type === 'SPIN_WHEEL') {
    const data = input.spinWheel as Record<string, unknown> | undefined;
    if (!data) throw new HttpsError('invalid-argument', 'Enter the spin schedule.');
    const count = Number(data.winnerCount ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > 100) throw new HttpsError('invalid-argument', 'Winner count must be from 1 to 100.');
    const spinDateTime = asDate(data.spinDateTime, 'Spin date and time');
    const timeZone = validateText(data.timeZone || 'UTC', 'Time zone', 100);
    try { new Intl.DateTimeFormat('en', { timeZone }); } catch { throw new HttpsError('invalid-argument', 'Choose a valid time zone.'); }
    result.spinWheel = { spinDateTime: Timestamp.fromDate(spinDateTime), timeZone, winnerCount: count };
  }
  if (type === 'GAMING_TOURNAMENT') {
    const data = input.tournament as Record<string, unknown> | undefined;
    if (!data) throw new HttpsError('invalid-argument', 'Enter the tournament details.');
    const maxParticipants = data.maxParticipants === undefined || data.maxParticipants === '' ? null : Number(data.maxParticipants);
    if (maxParticipants !== null && (!Number.isInteger(maxParticipants) || maxParticipants < 1 || maxParticipants > 100000)) throw new HttpsError('invalid-argument', 'Maximum participants must be a positive whole number.');
    const accepted = Array.isArray(data.acceptedProofTypes) ? data.acceptedProofTypes.filter((item): item is string => typeof item === 'string' && ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(item)) : [];
    if (!accepted.length) throw new HttpsError('invalid-argument', 'Choose at least one accepted proof type.');
    result.tournament = { gameName: validateText(data.gameName, 'Game name', 120), rules: validateText(data.rules, 'Tournament rules', MAX_TEXT), maxParticipants, acceptedProofTypes: accepted };
  }
  return result;
}

async function discordApi(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${DISCORD_API}${path}`, {
    ...init,
    headers: { Authorization: `Bot ${secret('DISCORD_BOT_TOKEN')}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(10000),
  });
  return response;
}

async function sendDiscordMessage(uid: string, giveawayId: string, title: string, description: string, url?: string): Promise<{ success: boolean; error?: string }> {
  const userSnap = await adminDb.collection('users').doc(uid).get();
  const discordId = userSnap.get('discordId');
      const botTokenAvailable = Boolean(optionalOAuthSecret('DISCORD_BOT_TOKEN') && !optionalOAuthSecret('DISCORD_BOT_TOKEN').startsWith('replace-with-'));
  let errorMessage = '';
  if (typeof discordId !== 'string' || !/^\d{17,20}$/.test(discordId)) errorMessage = 'Discord account is not linked.';
  else if (!botTokenAvailable) errorMessage = 'Discord bot is not configured.';
  else {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const channelResponse = await discordApi('/users/@me/channels', { method: 'POST', body: JSON.stringify({ recipient_id: discordId }) });
        if (!channelResponse.ok) {
          errorMessage = `Discord could not open a direct message (HTTP ${channelResponse.status}).`;
          if (channelResponse.status < 500 && channelResponse.status !== 429) break;
          const waitSeconds = Number(channelResponse.headers.get('retry-after')) || 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, Math.min(waitSeconds * 1000, 8000)));
          continue;
        }
        const channel = await channelResponse.json() as { id?: string };
        if (!channel.id) throw new Error('Discord returned no message channel.');
        const messageBody: Record<string, unknown> = { embeds: [{ title: title.slice(0, 256), description: description.slice(0, 4000), color: 0x1b1b1b, ...(url ? { url } : {}) }] };
        const messageResponse = await discordApi(`/channels/${encodeURIComponent(channel.id)}/messages`, { method: 'POST', body: JSON.stringify(messageBody) });
        if (!messageResponse.ok) {
          errorMessage = `Discord did not deliver the message (HTTP ${messageResponse.status}).`;
          if (messageResponse.status < 500 && messageResponse.status !== 429) break;
          const waitSeconds = Number(messageResponse.headers.get('retry-after')) || 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, Math.min(waitSeconds * 1000, 8000)));
          continue;
        }
        errorMessage = '';
        break;
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : 'Discord message failed.';
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500 * (2 ** attempt)));
      }
    }
  }
  const status = errorMessage ? 'failed' : 'sent';
  await adminDb.collection('dmLogs').add({ channel: 'discord', userId: uid, giveawayId, title: title.slice(0, 256), description: description.slice(0, 4000), ...(url ? { url: url.slice(0, 2048) } : {}), status, error: errorMessage || null, createdAt: FieldValue.serverTimestamp() });
  return errorMessage ? { success: false, error: errorMessage } : { success: true };
}

async function sendEmail(uid: string, giveawayId: string, subject: string, body: string, spinId?: string): Promise<{ success: boolean; error?: string }> {
  const userSnap = await adminDb.collection('users').doc(uid).get();
  const email = userSnap.get('email');
  const key = optionalOAuthSecret('RESEND_API_KEY');
  const from = EMAIL_FROM.value();
  let errorMessage = '';
  if (typeof email !== 'string' || !email.includes('@')) errorMessage = 'Winner email is unavailable.';
  else if (!key || key.startsWith('replace-with-') || !from) errorMessage = 'Email delivery is not configured.';
  else {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [email], subject: subject.slice(0, 240), text: body.slice(0, 10000) }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) errorMessage = `Email provider returned HTTP ${response.status}.`;
    } catch (error) { errorMessage = error instanceof Error ? error.message : 'Email delivery failed.'; }
  }
  await adminDb.collection('dmLogs').add({ channel: 'email', userId: uid, giveawayId, ...(spinId ? { spinId } : {}), title: subject.slice(0, 240), status: errorMessage ? 'failed' : 'sent', error: errorMessage || null, createdAt: FieldValue.serverTimestamp() });
  return errorMessage ? { success: false, error: errorMessage } : { success: true };
}

async function verifyDiscordMembership(uid: string, giveawayId: string, link: SocialLinkInput): Promise<boolean> {
  const user = await adminDb.collection('users').doc(uid).get();
  const discordId = user.get('discordId');
  const guildId = link.guildId || DISCORD_GUILD_ID.value();
  if (typeof discordId !== 'string' || !/^\d{17,20}$/.test(discordId)) throw new HttpsError('failed-precondition', 'Link your Discord account before verifying this server.');
  if (!guildId || !/^\d{17,20}$/.test(guildId)) throw new HttpsError('failed-precondition', 'The Discord server is not configured.');
  const response = await discordApi(`/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordId)}`);
  const status = response.status === 200 ? 'verified' : response.status === 404 ? 'failed' : 'pending';
  await adminDb.collection('giveaways').doc(giveawayId).collection('socialVerifications').doc(`${uid}_${link.id}`).set({ uid, giveawayId, socialLinkId: link.id, platform: link.platform, taskUrl: link.url, verificationMethod: link.verificationMethod, status, updatedAt: FieldValue.serverTimestamp(), serverStatus: response.status }, { merge: true });
  if (response.status === 200) return true;
  if (response.status === 404) return false;
  throw new HttpsError('unavailable', 'Discord could not verify membership right now. Try again later.');
}

export const discordAuth = onRequest({ secrets: [DISCORD_CLIENT_SECRET], maxInstances: 20, timeoutSeconds: 30 }, async (request, response) => {
  if (request.method === 'OPTIONS' || request.query.action === 'start' || request.query.action === 'consume') {
    if (!setCors(request, response)) return;
  }
  if (request.method === 'POST' && request.query.action === 'start') {
    try {
      const { clientId, siteUrl } = (request.body || {}) as { clientId?: unknown; siteUrl?: unknown };
      if (typeof clientId !== 'string' || clientId !== secret('DISCORD_CLIENT_ID')) throw new HttpsError('failed-precondition', 'Discord application settings do not match.');
      if (typeof siteUrl !== 'string') throw new HttpsError('invalid-argument', 'The website address is missing.');
      const siteOrigin = siteOriginOrThrow(siteUrl);
      const redirectUri = DISCORD_REDIRECT_URI.value();
      if (!redirectUri) throw new HttpsError('failed-precondition', 'Discord sign-in is not configured.');
      const state = randomBytes(32).toString('hex');
      let uid: string | null = null;
      const authorization = request.headers.authorization;
      if (authorization?.startsWith('Bearer ')) {
        const decoded = await adminAuth.verifyIdToken(authorization.slice(7));
        uid = decoded.uid;
      }
      await adminDb.collection('discordOAuthStates').doc(state).set({ uid, siteOrigin, redirectUri, createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000), processing: false });
      const authorizationUrl = new URL('https://discord.com/oauth2/authorize');
      authorizationUrl.searchParams.set('client_id', secret('DISCORD_CLIENT_ID'));
      authorizationUrl.searchParams.set('redirect_uri', redirectUri);
      authorizationUrl.searchParams.set('response_type', 'code');
      authorizationUrl.searchParams.set('scope', 'identify email guilds');
      authorizationUrl.searchParams.set('state', state);
      response.status(200).json({ authorizationUrl: authorizationUrl.toString() });
    } catch (error) {
      safeLog(error, 'Discord OAuth start failed');
      const code = error instanceof HttpsError ? error.code : 'internal';
      response.status(code === 'permission-denied' ? 403 : code === 'failed-precondition' ? 503 : 400).json({ error: error instanceof Error ? error.message : 'Could not start Discord sign-in.' });
    }
    return;
  }

  if (request.method === 'GET' && request.query.action === 'consume') {
    const session = typeof request.query.session === 'string' ? request.query.session : '';
    if (!/^[a-f0-9]{48}$/.test(session)) { response.status(400).json({ error: 'The sign-in session is invalid.' }); return; }
    try {
      let token = '';
      await adminDb.runTransaction(async (transaction) => {
        const sessionRef = adminDb.collection('discordSessions').doc(session);
        const snap = await transaction.get(sessionRef);
        const expiresAt = snap.get('expiresAt') as Timestamp | undefined;
        if (!snap.exists || !expiresAt || expiresAt.toMillis() < Date.now()) throw new HttpsError('deadline-exceeded', 'The sign-in session expired. Start again.');
        token = String(snap.get('customToken') || '');
        transaction.delete(sessionRef);
      });
      if (!token) throw new Error('No sign-in token was prepared.');
      response.status(200).json({ customToken: token });
    } catch (error) {
      safeLog(error, 'Discord session consume failed');
      response.status(400).json({ error: error instanceof Error ? error.message : 'Could not complete Discord sign-in.' });
    }
    return;
  }

  if (request.method !== 'GET' || !request.query.code || !request.query.state) { response.status(405).json({ error: 'Unsupported request.' }); return; }
  const code = String(request.query.code);
  const state = String(request.query.state);
  if (code.length > 2048 || !/^[a-f0-9]{64}$/.test(state)) { response.status(400).send('Discord sign-in request is invalid.'); return; }
  const stateRef = adminDb.collection('discordOAuthStates').doc(state);
  let claimedState = false;
  try {
    const stateSnap = await stateRef.get();
    const expiresAt = stateSnap.get('expiresAt') as Timestamp | undefined;
    const siteOrigin = stateSnap.get('siteOrigin');
    const redirectUri = stateSnap.get('redirectUri');
    if (!stateSnap.exists || !expiresAt || expiresAt.toMillis() < Date.now() || typeof siteOrigin !== 'string' || !normalizeSiteOrigin(siteOrigin) || typeof redirectUri !== 'string') throw new Error('Discord sign-in expired or could not be validated. Start again.');
    await adminDb.runTransaction(async (transaction) => {
      const fresh = await transaction.get(stateRef);
      const freshExpires = fresh.get('expiresAt') as Timestamp | undefined;
      if (!fresh.exists || fresh.get('processing') === true || !freshExpires || freshExpires.toMillis() < Date.now()) throw new Error('Discord sign-in state has already been used. Start again.');
      transaction.update(stateRef, { processing: true });
    });
    claimedState = true;

    const tokenResponse = await fetch(`${DISCORD_API}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: secret('DISCORD_CLIENT_ID'), client_secret: secret('DISCORD_CLIENT_SECRET'), grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenResponse.ok) throw new Error('Discord could not confirm the sign-in. Try again.');
    const oauth = await tokenResponse.json() as { access_token?: string; token_type?: string };
    if (!oauth.access_token) throw new Error('Discord did not return an access token.');
    const userResponse = await fetch(`${DISCORD_API}/users/@me`, { headers: { Authorization: `Bearer ${oauth.access_token}` }, signal: AbortSignal.timeout(10000) });
    if (!userResponse.ok) throw new Error('Discord account details could not be loaded.');
    const discordUser = await userResponse.json() as { id?: string; username?: string; global_name?: string; email?: string; verified?: boolean; avatar?: string; discriminator?: string };
    if (!discordUser.id || !/^\d{17,20}$/.test(discordUser.id) || !discordUser.email || discordUser.verified !== true) throw new Error('A verified Discord email is required to enter giveaways.');
    const discordUsername = validateText(discordUser.global_name || discordUser.username || 'Discord user', 'Discord name', 100);
    const avatarUrl = discordUser.avatar ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.${discordUser.avatar.startsWith('a_') ? 'gif' : 'png'}?size=256` : null;
    let token = '';
    const existingStateUid = stateSnap.get('uid');

    if (typeof existingStateUid === 'string' && existingStateUid) {
      const accountRef = adminDb.collection('discordAccounts').doc(discordUser.id);
      const userRef = adminDb.collection('users').doc(existingStateUid);
      await adminDb.runTransaction(async (transaction) => {
        const [accountSnap, userSnap] = await Promise.all([transaction.get(accountRef), transaction.get(userRef)]);
        if (accountSnap.exists && accountSnap.get('uid') !== existingStateUid) throw new Error('This Discord account is linked to another EMPIRIAL account.');
        const existingDiscordId = userSnap.get('discordId');
        if (existingDiscordId && existingDiscordId !== discordUser.id) throw new Error('Unlink the current Discord account before linking another.');
        transaction.set(accountRef, { uid: existingStateUid, linkedAt: FieldValue.serverTimestamp() });
        transaction.set(userRef, { uid: existingStateUid, discordId: discordUser.id, discordUsername, discordEmail: discordUser.email, avatar: avatarUrl, email: discordUser.email, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        transaction.delete(stateRef);
      });
      response.redirect(302, `${siteOrigin}/giveaways?discord_linked=1`);
      return;
    }

      const accountRef = adminDb.collection('discordAccounts').doc(discordUser.id);
    const accountSnap = await accountRef.get();
    let uid: string;
    if (accountSnap.exists) {
      uid = String(accountSnap.get('uid'));
    } else {
      const stableUid = `discord_${discordUser.id}`;
      try {
        await adminAuth.getUser(stableUid);
        uid = stableUid;
      } catch {
        try {
          const sameEmail = await adminAuth.getUserByEmail(discordUser.email);
          throw new Error(`An EMPIRIAL account already uses ${sameEmail.email || 'this email'}. Sign in to that account and link Discord from your profile.`);
        } catch (error) {
          if (error instanceof Error && error.message.startsWith('An EMPIRIAL account already uses ')) throw error;
          const created = await adminAuth.createUser({ uid: stableUid, email: discordUser.email, emailVerified: true, displayName: discordUsername, ...(avatarUrl ? { photoURL: avatarUrl } : {}) });
          uid = created.uid;
        }
      }
    }
    const userRef = adminDb.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const traderId = `EMP-${uid.slice(0, 5).toUpperCase()}`;
    await adminDb.runTransaction(async (transaction) => {
      transaction.set(accountRef, { uid, linkedAt: FieldValue.serverTimestamp() });
      transaction.set(userRef, {
        uid,
        email: discordUser.email,
        displayName: discordUsername,
        discordId: discordUser.id,
        discordUsername,
        discordEmail: discordUser.email,
        avatar: avatarUrl,
        avatarUrl: avatarUrl,
        role: userSnap.get('role') || 'trader',
        traderId: userSnap.get('traderId') || traderId,
        referral_code: userSnap.get('referral_code') || traderId,
        points: userSnap.get('points') ?? 0,
        accountsPurchased: userSnap.get('accountsPurchased') || [],
        createdAt: userSnap.get('createdAt') || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.delete(stateRef);
    });
    token = await adminAuth.createCustomToken(uid);
    const session = randomBytes(24).toString('hex');
    await adminDb.collection('discordSessions').doc(session).set({ customToken: token, uid, expiresAt: Timestamp.fromMillis(Date.now() + 2 * 60 * 1000), createdAt: FieldValue.serverTimestamp() });
    response.redirect(302, `${siteOrigin}/giveaways?discord_session=${session}`);
  } catch (error) {
    safeLog(error, 'Discord OAuth callback failed');
    if (claimedState) {
      try { await stateRef.delete(); } catch { /* State may already have been consumed. */ }
    }
    const safeOrigin = typeof request.headers.origin === 'string' ? normalizeSiteOrigin(request.headers.origin) : null;
    response.status(400).type('text/plain').send(`Discord sign-in failed. ${error instanceof Error ? error.message : 'Please try again.'}${safeOrigin ? ` Return to ${safeOrigin}/giveaways.` : ''}`);
  }
});

export const manageGiveaway = onCall(async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const action = validateText(data.action, 'Action', 20);
  if (action === 'create') {
    const payload = validateGiveawayPayload(data.giveaway as Record<string, unknown>);
    const giveawayRef = adminDb.collection('giveaways').doc();
    await giveawayRef.set({ ...payload, createdAt: FieldValue.serverTimestamp(), createdBy: adminUid });
    return { ok: true, id: giveawayRef.id };
  }
  const id = validateId(data.giveawayId, 'Giveaway ID');
  const giveawayRef = adminDb.collection('giveaways').doc(id);
  const existing = await giveawayRef.get();
  if (!existing.exists) throw new HttpsError('not-found', 'Giveaway not found.');
  if (action === 'delete') {
    const bucket = adminStorage.bucket();
    await bucket.deleteFiles({ prefix: `giveaway-proofs/${id}/` });
    await bucket.deleteFiles({ prefix: `giveaway-banners/${id}/` });
    await adminDb.recursiveDelete(giveawayRef);
    return { ok: true };
  }
  if (action !== 'update' && action !== 'publish' && action !== 'end') throw new HttpsError('invalid-argument', 'Unsupported giveaway action.');
  const payload = validateGiveawayPayload({ ...(data.giveaway as Record<string, unknown>), status: action === 'publish' ? 'live' : action === 'end' ? 'ended' : (data.giveaway as Record<string, unknown>)?.status }, existing.data());
  await giveawayRef.set(payload, { merge: true });
  return { ok: true, id };
});

export const verifySocial = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  const uid = requireUser(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const linkId = validateId(data.linkId, 'Social link ID');
  const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
  const giveawaySnap = await giveawayRef.get();
  if (!giveawaySnap.exists || giveawaySnap.get('status') !== 'live') throw new HttpsError('failed-precondition', 'This giveaway is not open.');
  const links = validateSocialLinks(giveawaySnap.get('socialLinks'));
  const link = links.find((item) => item.id === linkId);
  if (!link) throw new HttpsError('not-found', 'Social task not found.');
  if (link.verificationMethod === 'DISCORD_SERVER') {
    const success = await verifyDiscordMembership(uid, giveawayId, link);
    return { ok: success, status: success ? 'verified' : 'failed' };
  }
  const manualFallback = data.manualFallback === true && (link.verificationMethod === 'YOUTUBE' || link.verificationMethod === 'TWITCH');
  if (link.verificationMethod !== 'MANUAL' && !manualFallback) {
    const verificationRef = giveawayRef.collection('socialVerifications').doc(`${uid}_${link.id}`);
    const existing = await verificationRef.get();
    if (existing.exists && existing.get('status') === 'verified') return { ok: true, status: 'verified' };
    throw new HttpsError('failed-precondition', 'Complete the connected platform check before continuing.');
  }
  const verificationRef = giveawayRef.collection('socialVerifications').doc(`${uid}_${link.id}`);
  const proofPath = validateText(data.proofPath, 'Proof file', 1024);
  const username = validateText(data.username, 'Social username', 100);
  if (!proofPath.startsWith(`giveaway-proofs/${giveawayId}/${uid}/social-`)) throw new HttpsError('permission-denied', 'The proof file does not belong to your account.');
  await assertOwnerProof(proofPath, giveawayId, uid, 'social');
  const updatedAt = FieldValue.serverTimestamp();
  await verificationRef.set({ uid, giveawayId, socialLinkId: link.id, platform: link.platform, taskUrl: link.url, verificationMethod: link.verificationMethod, status: 'awaiting_review', username, proofPath, updatedAt }, { merge: true });
  return { ok: true, status: 'awaiting_review' };
});

export const beginSocialOAuth = onCall(async (request) => {
  const uid = requireUser(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const linkId = validateId(data.linkId, 'Social link ID');
  const platform = validateText(data.platform, 'Platform', 20);
  if (platform !== 'YOUTUBE' && platform !== 'TWITCH') throw new HttpsError('invalid-argument', 'This platform uses another verification method.');
  const giveaway = await adminDb.collection('giveaways').doc(giveawayId).get();
  if (!giveaway.exists || giveaway.get('status') !== 'live') throw new HttpsError('failed-precondition', 'This giveaway is not open.');
  const link = validateSocialLinks(giveaway.get('socialLinks')).find((item) => item.id === linkId);
  if (!link || link.platform !== platform || link.verificationMethod !== platform) throw new HttpsError('invalid-argument', 'This social task does not match the selected platform.');
  const clientId = platform === 'YOUTUBE' ? GOOGLE_CLIENT_ID.value() : TWITCH_CLIENT_ID.value();
  const redirectUri = platform === 'YOUTUBE' ? GOOGLE_SOCIAL_REDIRECT_URI.value() : TWITCH_SOCIAL_REDIRECT_URI.value();
  const oauthEnabled = platform === 'YOUTUBE' ? YOUTUBE_OAUTH_ENABLED.value() : TWITCH_OAUTH_ENABLED.value();
  if (!oauthEnabled || !clientId || !redirectUri) return { ok: true, manualFallback: true, message: 'Automatic verification is not configured. Upload proof for manual review.' };
  const siteOrigin = siteOriginOrThrow(validateText(data.siteOrigin, 'Website address', 2048));
  const state = randomBytes(32).toString('hex');
  await adminDb.collection('socialOAuthStates').doc(state).set({ uid, giveawayId, linkId, platform, taskUrl: link.url, redirectUri, siteOrigin, expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000), createdAt: FieldValue.serverTimestamp() });
  const url = new URL(platform === 'YOUTUBE' ? 'https://accounts.google.com/o/oauth2/v2/auth' : 'https://id.twitch.tv/oauth2/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  if (platform === 'YOUTUBE') {
    url.searchParams.set('scope', 'https://www.googleapis.com/auth/youtube.readonly');
    url.searchParams.set('access_type', 'online');
  } else {
    url.searchParams.set('scope', 'user:read:follows');
  }
  return { ok: true, authorizationUrl: url.toString() };
});

async function verifyYoutubeSubscription(accessToken: string, channelUrl: string): Promise<boolean> {
  const match = channelUrl.match(/youtube\.com\/(?:channel\/([A-Za-z0-9_-]+)|@([A-Za-z0-9._-]+))/i);
  let channelId = match?.[1] || '';
  if (!channelId && match?.[2]) {
    const channelLookup = new URL('https://www.googleapis.com/youtube/v3/channels');
    channelLookup.searchParams.set('part', 'id');
    channelLookup.searchParams.set('forHandle', match[2]);
    const lookupResponse = await fetch(channelLookup, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) });
    if (!lookupResponse.ok) return false;
    const lookup = await lookupResponse.json() as { items?: Array<{ id?: string }> };
    channelId = lookup.items?.[0]?.id || '';
  }
  if (!channelId) return false;
  let pageToken = '';
  for (let page = 0; page < 20; page += 1) {
    const url = new URL('https://www.googleapis.com/youtube/v3/subscriptions');
    url.searchParams.set('part', 'snippet'); url.searchParams.set('mine', 'true'); url.searchParams.set('maxResults', '50');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) return false;
    const data = await response.json() as { items?: Array<{ snippet?: { resourceId?: { channelId?: string } } }>; nextPageToken?: string };
    if (data.items?.some((item) => item.snippet?.resourceId?.channelId === channelId)) return true;
    if (!data.nextPageToken) return false;
    pageToken = data.nextPageToken;
  }
  return false;
}

async function verifyTwitchFollow(accessToken: string, clientId: string, userId: string, channelUrl: string): Promise<boolean> {
  const channelMatch = channelUrl.match(/twitch\.tv\/([A-Za-z0-9_]+)/i);
  if (!channelMatch?.[1]) return false;
  const channelResponse = await fetch(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(channelMatch[1])}`, { headers: { Authorization: `Bearer ${accessToken}`, 'Client-Id': clientId }, signal: AbortSignal.timeout(10000) });
  if (!channelResponse.ok) return false;
  const channelData = await channelResponse.json() as { data?: Array<{ id: string }> };
  const broadcasterId = channelData.data?.[0]?.id;
  if (!broadcasterId) return false;
  const followsResponse = await fetch(`https://api.twitch.tv/helix/channels/followed?user_id=${encodeURIComponent(userId)}&broadcaster_id=${encodeURIComponent(broadcasterId)}`, { headers: { Authorization: `Bearer ${accessToken}`, 'Client-Id': clientId }, signal: AbortSignal.timeout(10000) });
  if (!followsResponse.ok) return false;
  const follows = await followsResponse.json() as { data?: unknown[] };
  return Boolean(follows.data?.length);
}

async function handleSocialAuth(expectedPlatform: 'YOUTUBE' | 'TWITCH', request: Parameters<Parameters<typeof onRequest>[0]>[0], response: Parameters<Parameters<typeof onRequest>[0]>[1]): Promise<void> {
  if (request.method === 'OPTIONS') {
    if (!setCors(request, response)) return;
  }
  if (request.method !== 'GET') { response.status(405).send('Unsupported request.'); return; }
  const state = typeof request.query.state === 'string' ? request.query.state : '';
  const code = typeof request.query.code === 'string' ? request.query.code : '';
  if (!/^[a-f0-9]{64}$/.test(state) || !code || code.length > 2048) { response.status(400).send('Social verification request is invalid.'); return; }
  const stateRef = adminDb.collection('socialOAuthStates').doc(state);
  let claimedState = false;
  try {
    const stateSnap = await adminDb.runTransaction(async (transaction) => {
      const pending = await transaction.get(stateRef);
      const pendingExpiry = pending.get('expiresAt') as Timestamp | undefined;
      if (!pending.exists || pending.get('processing') === true || !pendingExpiry || pendingExpiry.toMillis() < Date.now()) throw new Error('Social verification expired or was already used. Start again.');
      if (pending.get('platform') !== expectedPlatform) throw new Error('This callback does not match the requested social account.');
      transaction.update(stateRef, { processing: true });
      return pending;
    });
    claimedState = true;
    const expiresAt = stateSnap.get('expiresAt') as Timestamp | undefined;
    if (!stateSnap.exists || !expiresAt || expiresAt.toMillis() < Date.now()) throw new Error('Social verification expired. Start again.');
    const uid = String(stateSnap.get('uid'));
    const giveawayId = String(stateSnap.get('giveawayId'));
    const linkId = String(stateSnap.get('linkId'));
    const platform = String(stateSnap.get('platform'));
    if (platform !== expectedPlatform) throw new Error('This callback does not match the requested social account.');
    const redirectUri = String(stateSnap.get('redirectUri'));
    const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
    const giveaway = await giveawayRef.get();
    const link = validateSocialLinks(giveaway.get('socialLinks')).find((item) => item.id === linkId);
    if (!giveaway.exists || giveaway.get('status') !== 'live' || !link || link.platform !== platform || link.verificationMethod !== platform || link.url !== stateSnap.get('taskUrl')) throw new Error('The giveaway task changed or is no longer open. Start verification again.');
    let verified = false;
    if (platform === 'YOUTUBE') {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: GOOGLE_CLIENT_ID.value(), client_secret: secret('GOOGLE_CLIENT_SECRET'), redirect_uri: redirectUri, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) });
      if (tokenResponse.ok) {
        const token = await tokenResponse.json() as { access_token?: string };
        if (token.access_token) verified = await verifyYoutubeSubscription(token.access_token, link.url);
      }
    } else if (platform === 'TWITCH') {
      const tokenResponse = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: TWITCH_CLIENT_ID.value(), client_secret: secret('TWITCH_CLIENT_SECRET'), redirect_uri: redirectUri, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) });
      if (tokenResponse.ok) {
        const token = await tokenResponse.json() as { access_token?: string };
        if (token.access_token) {
          const meResponse = await fetch('https://api.twitch.tv/helix/users', { headers: { Authorization: `Bearer ${token.access_token}`, 'Client-Id': TWITCH_CLIENT_ID.value() }, signal: AbortSignal.timeout(10000) });
          if (meResponse.ok) {
            const me = await meResponse.json() as { data?: Array<{ id: string }> };
            const userId = me.data?.[0]?.id;
            if (userId) verified = await verifyTwitchFollow(token.access_token, TWITCH_CLIENT_ID.value(), userId, link.url);
          }
        }
      }
    }
    await giveawayRef.collection('socialVerifications').doc(`${uid}_${linkId}`).set({ uid, giveawayId, socialLinkId: linkId, platform, taskUrl: link.url, verificationMethod: link.verificationMethod, status: verified ? 'verified' : 'failed', updatedAt: FieldValue.serverTimestamp(), method: 'oauth' }, { merge: true });
    await stateRef.delete();
    const origin = String(stateSnap.get('siteOrigin') || '');
    if (!normalizeSiteOrigin(origin)) throw new Error('The website return address could not be validated.');
    response.redirect(302, `${origin}/giveaways/${encodeURIComponent(giveawayId)}?social=${verified ? 'verified' : 'failed'}`);
  } catch (error) {
    safeLog(error, 'Social OAuth callback failed');
    if (claimedState) {
      try { await stateRef.delete(); } catch { /* State may already have been consumed. */ }
    }
    response.status(400).send('Social verification failed. Return to the giveaway and try manual review or reconnect.');
  }
}

export const socialAuthYoutube = onRequest({ secrets: [GOOGLE_CLIENT_SECRET], maxInstances: 20, timeoutSeconds: 30 }, (request, response) => handleSocialAuth('YOUTUBE', request, response));
export const socialAuthTwitch = onRequest({ secrets: [TWITCH_CLIENT_SECRET], maxInstances: 20, timeoutSeconds: 30 }, (request, response) => handleSocialAuth('TWITCH', request, response));

export const enterGiveaway = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  const uid = requireUser(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
  const entryRef = giveawayRef.collection('entries').doc(uid);
  const userRef = adminDb.collection('users').doc(uid);
  const preflightGiveaway = await giveawayRef.get();
  if (!preflightGiveaway.exists || preflightGiveaway.get('status') !== 'live') throw new HttpsError('failed-precondition', 'This giveaway is not open.');
  const preflightType = preflightGiveaway.get('type');
  if (preflightType === 'GAMING_TOURNAMENT') {
    const proofPath = validateText(data.proofPath, 'Tournament proof', 1024);
    await assertOwnerProof(proofPath, giveawayId, uid, 'tournament');
  }
  let entryData: Record<string, unknown> | null = null;
  let giveawayData: FirebaseFirestore.DocumentData | undefined;
  let entryStatus = 'entered';
  await adminDb.runTransaction(async (transaction) => {
    const [giveawaySnap, existingEntry, userSnap] = await Promise.all([transaction.get(giveawayRef), transaction.get(entryRef), transaction.get(userRef)]);
    if (!giveawaySnap.exists || giveawaySnap.get('status') !== 'live') throw new HttpsError('failed-precondition', 'This giveaway is not open.');
    if (existingEntry.exists) throw new HttpsError('already-exists', 'You have already entered this giveaway.');
    const now = Date.now();
    const startAt = (giveawaySnap.get('startAt') as Timestamp).toMillis();
    const endAt = (giveawaySnap.get('endAt') as Timestamp).toMillis();
    if (now < startAt || now >= endAt) throw new HttpsError('failed-precondition', 'This giveaway is not currently accepting entries.');
    const discordId = userSnap.get('discordId');
    if (typeof discordId !== 'string' || !/^\d{17,20}$/.test(discordId)) throw new HttpsError('failed-precondition', 'Link your Discord account before entering.');
    const links = validateSocialLinks(giveawaySnap.get('socialLinks'));
    const verificationRefs = links.map((link) => giveawayRef.collection('socialVerifications').doc(`${uid}_${link.id}`));
    const verificationSnaps = await Promise.all(verificationRefs.map((ref) => transaction.get(ref)));
    const verificationRecords = verificationSnaps.map((snap) => snap.data() || {});
    if (!hasMatchingVerifiedTasks(links, verificationRecords)) throw new HttpsError('failed-precondition', 'Complete all verified social tasks before entering.');
    const baseEntry: Record<string, unknown> = {
      giveawayId, userId: uid,
      discordUsername: validateText(userSnap.get('discordUsername') || userSnap.get('displayName'), 'Discord username', 100),
      email: validateText(userSnap.get('discordEmail') || userSnap.get('email'), 'Email', 255),
      createdAt: FieldValue.serverTimestamp(),
    };
    const type = giveawaySnap.get('type');
    if (type !== preflightType) throw new HttpsError('aborted', 'The giveaway changed. Please review it and try again.');
    if (type === 'GAMING_TOURNAMENT') {
      const tournamentSubmissionRef = giveawayRef.collection('tournamentSubmissions').doc(uid);
      const previousSubmission = await transaction.get(tournamentSubmissionRef);
      if (previousSubmission.exists) throw new HttpsError('already-exists', 'You have already registered for this tournament.');
      const username = validateText(data.inGameUsername, 'In-game username', 100);
      const gameUid = validateText(data.gameUid, 'Game UID', 100);
      const proofPath = validateText(data.proofPath, 'Tournament proof', 1024);
      if (!proofPath.startsWith(`giveaway-proofs/${giveawayId}/${uid}/tournament-`)) throw new HttpsError('permission-denied', 'The tournament proof does not belong to your account.');
      const tournament = giveawaySnap.get('tournament') as Record<string, unknown> | undefined;
      const max = Number(tournament?.maxParticipants || 0);
      if (max && Number(giveawaySnap.get('entriesCount') || 0) >= max) throw new HttpsError('resource-exhausted', 'This tournament is full.');
      entryStatus = 'pending_review';
      entryData = { ...baseEntry, inGameUsername: username, gameUid, proofPath, status: entryStatus };
      transaction.set(tournamentSubmissionRef, { ...entryData, submittedAt: FieldValue.serverTimestamp() });
    } else {
      const thirdParty = giveawaySnap.get('thirdParty') as Record<string, unknown> | undefined;
      const spin = giveawaySnap.get('spinWheel') as Record<string, unknown> | undefined;
      entryData = {
        ...baseEntry,
        status: entryStatus,
        ...(giveawaySnap.get('type') === 'THIRD_PARTY' ? { fallbackDetails: thirdParty?.details || '', externalLink: thirdParty?.externalLink || '' } : {}),
        ...(giveawaySnap.get('type') === 'SPIN_WHEEL' ? { spinDateTime: iso(spin?.spinDateTime), timeZone: spin?.timeZone || 'UTC' } : {}),
      };
    }
    giveawayData = giveawaySnap.data();
    transaction.set(entryRef, entryData);
    transaction.set(adminDb.collection('users').doc(uid).collection('giveawayEntries').doc(giveawayId), {
      ...entryData,
      giveawayTitle: validateText(giveawaySnap.get('title'), 'Giveaway title', MAX_TITLE),
      prize: validateText(giveawaySnap.get('prize'), 'Giveaway prize', 240),
      entryPath: `giveaways/${giveawayId}/entries/${uid}`,
    });
    transaction.update(giveawayRef, { entriesCount: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() });
  });
  const type = giveawayData?.type;
  let dm: { success: boolean; error?: string } = { success: false, error: 'Discord messaging is not configured.' };
  if (type === 'THIRD_PARTY') {
    const thirdParty = giveawayData?.thirdParty as Record<string, unknown> | undefined;
    const instructions = [thirdParty?.details, thirdParty?.codeOrInstructions].filter((value): value is string => typeof value === 'string' && value.length > 0).join('\n\n');
    dm = await sendDiscordMessage(uid, giveawayId, String(giveawayData?.title || 'Giveaway'), `Details and steps to enter or claim:\n${instructions || 'Follow the giveaway instructions on the website.'}`, String(thirdParty?.externalLink || ''));
  } else if (type === 'SPIN_WHEEL') {
    const spin = giveawayData?.spinWheel as Record<string, unknown> | undefined;
    dm = await sendDiscordMessage(uid, giveawayId, `You're entered: ${String(giveawayData?.title || 'Giveaway')}`, `Spin scheduled for ${iso(spin?.spinDateTime)} (${String(spin?.timeZone || 'UTC')}).`);
  } else if (type === 'GAMING_TOURNAMENT') {
    dm = await sendDiscordMessage(uid, giveawayId, `Tournament registration received: ${String(giveawayData?.title || 'Giveaway')}`, 'Your registration is pending review. We will message you when it is reviewed.');
  }
  return { ok: true, status: entryStatus, dm, fallbackDetails: type === 'THIRD_PARTY' ? giveawayData?.thirdParty : undefined, spinWheel: type === 'SPIN_WHEEL' ? giveawayData?.spinWheel : undefined };
});

export const reviewSocialVerification = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const verificationId = validateId(data.verificationId, 'Verification ID');
  const approved = data.approved === true;
  const reason = validateText(data.reason, 'Review note', 1000, false);
  const ref = adminDb.collection('giveaways').doc(giveawayId).collection('socialVerifications').doc(verificationId);
  let uid = '';
  await adminDb.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists || snap.get('status') !== 'awaiting_review') throw new HttpsError('not-found', 'Pending social proof not found.');
    uid = validateId(snap.get('uid'), 'User ID');
    transaction.update(ref, { status: approved ? 'verified' : 'rejected', reviewReason: approved ? '' : reason, reviewedBy: adminUid, reviewedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  });
  if (!approved && reason) await sendDiscordMessage(uid, giveawayId, 'Social task needs attention', `Your social verification was not approved: ${reason}`);
  return { ok: true };
});

export const reviewTournamentEntry = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const uid = validateId(data.uid, 'User ID');
  const approved = data.approved === true;
  const reason = validateText(data.reason, 'Review note', 1000, false);
  const entryRef = adminDb.collection('giveaways').doc(giveawayId).collection('entries').doc(uid);
  const next = approved ? 'approved' : 'rejected';
  const entryProjectionRef = adminDb.collection('users').doc(uid).collection('giveawayEntries').doc(giveawayId);
  await adminDb.runTransaction(async (transaction) => {
    const [entry, projection] = await Promise.all([transaction.get(entryRef), transaction.get(entryProjectionRef)]);
    if (!entry.exists || entry.get('status') !== 'pending_review') throw new HttpsError('not-found', 'Pending tournament submission not found.');
    transaction.update(entryRef, { status: next, reviewReason: reason, reviewedBy: adminUid, reviewedAt: FieldValue.serverTimestamp() });
    transaction.set(adminDb.collection('giveaways').doc(giveawayId).collection('tournamentSubmissions').doc(uid), { status: next, reviewReason: reason, reviewedBy: adminUid, reviewedAt: FieldValue.serverTimestamp() }, { merge: true });
    if (projection.exists) transaction.update(entryProjectionRef, { status: next, reviewReason: reason, reviewedAt: FieldValue.serverTimestamp() });
  });
  await sendDiscordMessage(uid, giveawayId, approved ? 'Tournament entry approved' : 'Tournament entry not approved', approved ? 'Your tournament registration has been approved.' : `Your tournament registration needs attention: ${reason || 'Please contact the giveaway team.'}`);
  return { ok: true };
});

export const spinWheel = onCall(async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const previousSpinId = typeof data.previousSpinId === 'string' ? validateId(data.previousSpinId, 'Previous spin ID') : '';
  const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
  const entriesQuery = giveawayRef.collection('entries');
  const auditCollection = giveawayRef.collection('spinAudit');
  const result = await adminDb.runTransaction(async (transaction) => {
    const giveaway = await transaction.get(giveawayRef);
    if (!giveaway.exists || giveaway.get('type') !== 'SPIN_WHEEL') throw new HttpsError('failed-precondition', 'This is not an active spin giveaway.');
    if (giveaway.get('status') !== 'live') throw new HttpsError('failed-precondition', 'This giveaway is not live.');
    const spin = giveaway.get('spinWheel') as Record<string, unknown> | undefined;
    if (!spin || (spin.spinDateTime as Timestamp).toMillis() > Date.now()) throw new HttpsError('failed-precondition', 'The scheduled spin time has not arrived.');
    const [entries, audit] = await Promise.all([transaction.get(entriesQuery), transaction.get(auditCollection)]);
    if (entries.size > 500) throw new HttpsError('resource-exhausted', 'This giveaway exceeds the supported draw size. Contact the project administrator.');
    const winnerCount = Number(spin.winnerCount || 1);
    const confirmedSpins = audit.docs.filter((item) => item.get('status') === 'confirmed');
    if (confirmedSpins.length >= winnerCount) throw new HttpsError('failed-precondition', 'All winners have already been confirmed.');
    const pendingSpins = audit.docs.filter((item) => item.get('status') === 'selected');
    if (pendingSpins.length > 0 && (pendingSpins.length !== 1 || pendingSpins[0]?.id !== previousSpinId)) {
      throw new HttpsError('failed-precondition', 'Confirm or replace the pending selection before drawing another winner.');
    }
    const pendingSpinId = giveaway.get('pendingSpinId');
    if ((typeof pendingSpinId === 'string' && pendingSpinId !== previousSpinId)
      || (previousSpinId && pendingSpinId !== previousSpinId)) {
      throw new HttpsError('failed-precondition', 'The active winner selection changed. Refresh the page and try again.');
    }
    const confirmed = new Set(confirmedSpins.map((item) => String(item.get('selectedUid'))));
    let skippedUid = '';
    let previousRef: FirebaseFirestore.DocumentReference | null = null;
    if (previousSpinId) {
      previousRef = auditCollection.doc(previousSpinId);
      const previous = await transaction.get(previousRef);
      if (!previous.exists || previous.get('status') !== 'selected') throw new HttpsError('failed-precondition', 'Only an unconfirmed selection can be re-spun.');
      skippedUid = String(previous.get('selectedUid'));
    }
    const candidates = entries.docs
      .filter((entry) => ['entered', 'approved'].includes(String(entry.get('status'))) && !confirmed.has(entry.id) && entry.id !== skippedUid)
      .map((entry) => ({ uid: entry.id, name: validateText(entry.get('discordUsername') || 'Trader', 'Participant name', 100) }))
      .sort((a, b) => a.uid.localeCompare(b.uid));
    if (!candidates.length) throw new HttpsError('failed-precondition', 'There are no eligible participants left to spin.');
    const selectedIndex = randomInt(0, candidates.length);
    const selected = candidates[selectedIndex];
    if (!selected) throw new HttpsError('internal', 'Could not select a winner.');
    const auditRef = auditCollection.doc();
    if (previousRef) transaction.update(previousRef, { status: 'voided', voidedAt: FieldValue.serverTimestamp(), voidedBy: adminUid });
    transaction.set(auditRef, { giveawayId, status: 'selected', selectedUid: selected.uid, selectedName: selected.name, participantOrder: candidates, selectedIndex, winnerNumber: confirmedSpins.length + 1, selectedBy: adminUid, createdAt: FieldValue.serverTimestamp() });
    transaction.update(giveawayRef, { winners: FieldValue.delete(), pendingSpinId: auditRef.id, updatedAt: FieldValue.serverTimestamp() });
    return { spinId: auditRef.id, selectedUid: selected.uid, selectedName: selected.name, participantOrder: candidates, winnerNumber: confirmedSpins.length + 1 };
  });
  return { ok: true, ...result };
});

export const confirmWinner = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const spinId = validateId(data.spinId, 'Spin ID');
  const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
  const spinRef = giveawayRef.collection('spinAudit').doc(spinId);
  let uid = '';
  let title = '';
  let prize = '';
  let username = '';
  const confirmationTime = Timestamp.now();
  await adminDb.runTransaction(async (transaction) => {
    const [giveaway, spin, audit] = await Promise.all([transaction.get(giveawayRef), transaction.get(spinRef), transaction.get(giveawayRef.collection('spinAudit'))]);
    if (!giveaway.exists || !spin.exists || spin.get('status') !== 'selected') throw new HttpsError('failed-precondition', 'This winner selection is no longer pending.');
    const confirmedCount = audit.docs.filter((item) => item.get('status') === 'confirmed').length;
    const pendingSelections = audit.docs.filter((item) => item.get('status') === 'selected');
    if (pendingSelections.length !== 1 || pendingSelections[0]?.id !== spinId
      || (giveaway.get('pendingSpinId') && giveaway.get('pendingSpinId') !== spinId)) {
      throw new HttpsError('failed-precondition', 'This is no longer the active selection. Draw again before confirming.');
    }
    const configuredWinnerCount = Number((giveaway.get('spinWheel') as Record<string, unknown> | undefined)?.winnerCount || 1);
    if (confirmedCount >= configuredWinnerCount || Number(spin.get('winnerNumber')) !== confirmedCount + 1) {
      throw new HttpsError('failed-precondition', 'This winner selection is out of date. Draw again before confirming.');
    }
    uid = String(spin.get('selectedUid'));
    title = validateText(giveaway.get('title'), 'Giveaway title', MAX_TITLE);
    prize = validateText(giveaway.get('prize'), 'Giveaway prize', 240);
    username = validateText(spin.get('selectedName'), 'Winner name', 100);
    const winnerRef = giveawayRef.collection('winners').doc(spinId);
    const winner = await transaction.get(winnerRef);
    if (winner.exists) throw new HttpsError('already-exists', 'This participant is already a confirmed winner.');
    const publicWinner = { spinId, discordUsername: username, winnerNumber: spin.get('winnerNumber'), selectedAt: spin.get('createdAt'), confirmedAt: confirmationTime };
    transaction.set(winnerRef, publicWinner);
    transaction.set(giveawayRef.collection('winnerContacts').doc(spinId), { giveawayId, spinId, winnerNumber: spin.get('winnerNumber'), status: 'not_contacted', updatedAt: confirmationTime });
    transaction.update(giveawayRef, { winners: FieldValue.delete(), pendingSpinId: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
    transaction.update(spinRef, { status: 'confirmed', confirmedAt: FieldValue.serverTimestamp(), confirmedBy: adminUid });
  });
  const dm = await sendDiscordMessage(uid, giveawayId, `Congratulations, ${username}!`, `You won ${prize} in ${title}. Our admins will contact you shortly.`);
  return { ok: true, dm, contactTask: { uid, username, contactStatus: 'not_contacted' } };
});

export const setWinnerContactStatus = onCall(async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const spinId = validateId(data.spinId, 'Spin ID');
  const status = validateText(data.status, 'Contact status', 30);
  if (!['not_contacted', 'contacted', 'prize_delivered'].includes(status)) throw new HttpsError('invalid-argument', 'Contact status is invalid.');
  const giveawayRef = adminDb.collection('giveaways').doc(giveawayId);
  const winnerRef = giveawayRef.collection('winners').doc(spinId);
  const contactRef = giveawayRef.collection('winnerContacts').doc(spinId);
  await adminDb.runTransaction(async (transaction) => {
    const [winner, giveaway, spin, contact] = await Promise.all([
      transaction.get(winnerRef),
      transaction.get(giveawayRef),
      transaction.get(giveawayRef.collection('spinAudit').doc(spinId)),
      transaction.get(contactRef),
    ]);
    if (!winner.exists || !giveaway.exists || !spin.exists || spin.get('status') !== 'confirmed') throw new HttpsError('not-found', 'Winner not found.');
    if (!contact.exists) throw new HttpsError('not-found', 'Winner contact record not found.');
    transaction.update(contactRef, { status, updatedAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

export const sendDiscordDm = onCall({ secrets: [DISCORD_BOT_TOKEN] }, async (request) => {
  requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const logId = validateId(data.logId, 'Message log ID');
  const logRef = adminDb.collection('dmLogs').doc(logId);
  const log = await logRef.get();
  if (!log.exists || log.get('channel') !== 'discord' || log.get('status') !== 'failed') throw new HttpsError('not-found', 'Failed Discord message not found.');
  if (log.get('resendStatus') === 'sent') throw new HttpsError('failed-precondition', 'This message has already been resent.');
  const userId = validateId(log.get('userId'), 'User ID');
  const giveawayId = validateId(log.get('giveawayId'), 'Giveaway ID');
  const title = validateText(log.get('title'), 'Message title', 240);
  const giveaway = await adminDb.collection('giveaways').doc(giveawayId).get();
  const description = validateText(log.get('description') || `Update from EMPIRIAL about ${String(giveaway.get('title') || 'your giveaway')}.`, 'Message details', 4000);
  const messageUrl = typeof log.get('url') === 'string' ? validateText(log.get('url'), 'Message link', 2048, false) : undefined;
  const dm = await sendDiscordMessage(userId, giveawayId, title, description, messageUrl);
  await logRef.update({ resentAt: FieldValue.serverTimestamp(), resentBy: request.auth?.uid || null, resendStatus: dm.success ? 'sent' : 'failed' });
  return { ok: dm.success, dm };
});

export const sendWinnerEmail = onCall({ secrets: [RESEND_API_KEY] }, async (request) => {
  requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const spinId = validateId(data.spinId, 'Spin ID');
  const logId = typeof data.logId === 'string' ? validateId(data.logId, 'Message log ID') : '';
  const giveaway = await adminDb.collection('giveaways').doc(giveawayId).get();
  const spin = await adminDb.collection('giveaways').doc(giveawayId).collection('spinAudit').doc(spinId).get();
  const winner = await adminDb.collection('giveaways').doc(giveawayId).collection('winners').doc(spinId).get();
  if (!giveaway.exists || !winner.exists || !spin.exists || spin.get('status') !== 'confirmed') throw new HttpsError('not-found', 'Winner not found.');
  const uid = validateId(spin.get('selectedUid'), 'Winner user ID');
  const title = validateText(giveaway.get('title'), 'Giveaway title', MAX_TITLE);
  const prize = validateText(giveaway.get('prize'), 'Prize', 240);
  if (logId) {
    const existingLog = await adminDb.collection('dmLogs').doc(logId).get();
    if (!existingLog.exists || existingLog.get('channel') !== 'email' || existingLog.get('status') !== 'failed' || existingLog.get('giveawayId') !== giveawayId || existingLog.get('spinId') !== spinId) {
      throw new HttpsError('not-found', 'Failed winner email not found.');
    }
    if (existingLog.get('resendStatus') === 'sent') throw new HttpsError('failed-precondition', 'This email has already been resent.');
    const email = await sendEmail(uid, giveawayId, `You won ${title}!`, `Congratulations! You won ${prize} in ${title}. Our admins will contact you shortly.`, spinId);
    await existingLog.ref.update({ resentAt: FieldValue.serverTimestamp(), resentBy: request.auth?.uid || null, resendStatus: email.success ? 'sent' : 'failed' });
    return { ok: true, email };
  }
  return { ok: true, email: await sendEmail(uid, giveawayId, `You won ${title}!`, `Congratulations! You won ${prize} in ${title}. Our admins will contact you shortly.`, spinId) };
});

export const adminSetClaim = onCall(async (request) => {
  requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const targetUid = validateId(data.uid, 'Target user ID');
  const enabled = data.enabled !== false;
  if (targetUid === request.auth?.uid && !enabled) throw new HttpsError('failed-precondition', 'You cannot remove your own administrator access.');
  const target = await adminAuth.getUser(targetUid);
  const claims = { ...(target.customClaims || {}) };
  if (enabled) claims.admin = true;
  else delete claims.admin;
  await adminAuth.setCustomUserClaims(targetUid, claims);
  logger.info('Administrator claim updated', { adminUid: request.auth?.uid, targetUid, enabled });
  return { ok: true, enabled };
});

export const listAdminGiveawayLogs = onCall(async (request) => {
  requireAdmin(request);
  const logs = await adminDb.collection('dmLogs').orderBy('createdAt', 'desc').limit(100).get();
  return { items: logs.docs.map((item) => ({
    id: item.id,
    channel: item.get('channel'),
    userId: item.get('userId'),
    giveawayId: item.get('giveawayId'),
    title: item.get('title'),
    status: item.get('status'),
    ...(typeof item.get('error') === 'string' ? { error: String(item.get('error')).slice(0, 500) } : {}),
    ...(typeof item.get('spinId') === 'string' ? { spinId: item.get('spinId') } : {}),
    ...(item.get('resendStatus') === 'sent' || item.get('resendStatus') === 'failed' ? { resendStatus: item.get('resendStatus') } : {}),
    createdAt: item.get('createdAt') instanceof Timestamp ? (item.get('createdAt') as Timestamp).toDate().toISOString() : '',
  })) };
});

export const getWinnerContactStatus = onCall(async (request) => {
  requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const contacts = await adminDb.collection('giveaways').doc(giveawayId).collection('winnerContacts').get();
  return { items: contacts.docs.map((item) => ({
    spinId: item.id,
    status: item.get('status'),
  })) };
});

export const updateGiveawayStatus = onCall(async (request) => {
  requireAdmin(request);
  const data = request.data as Record<string, unknown>;
  const giveawayId = validateId(data.giveawayId, 'Giveaway ID');
  const status = validateText(data.status, 'Status', 16);
  if (status !== 'ended' && status !== 'live' && status !== 'draft') throw new HttpsError('invalid-argument', 'Status is invalid.');
  await adminDb.collection('giveaways').doc(giveawayId).update({ status, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

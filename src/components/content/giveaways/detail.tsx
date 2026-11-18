'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Clock3, ExternalLink, Gamepad2, Gift, Loader2, ShieldCheck, TicketCheck, Trophy, Upload, Users } from 'lucide-react';
import Link from '@/lib/compat/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { beginSocialOAuth, callGiveawayFunction, subscribeGiveaway, subscribeGiveawayWinners, subscribeSocialVerifications, uploadGiveawayProof } from '@/lib/giveaways/firebase';
import type { Giveaway, SocialVerification } from '@/lib/giveaways/types';
import { visibleWinners } from '@/lib/giveaways/presentation';
import { getStoredUser, openAuthModal } from '@/lib/utils/auth-store';

function formatDate(value?: string) {
  if (!value) return 'To be announced';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'To be announced' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function calendarDate(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadCalendarEvent(giveaway: Giveaway) {
  if (!giveaway.spinWheel) return;
  const start = calendarDate(giveaway.spinWheel.spinDateTime);
  const end = calendarDate(new Date(new Date(giveaway.spinWheel.spinDateTime).getTime() + 60 * 60 * 1000).toISOString());
  const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const content = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EMPIRIAL//Giveaway Draw//EN', 'BEGIN:VEVENT',
    `UID:${giveaway.id}@empirial`, `DTSTAMP:${calendarDate(new Date().toISOString())}`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${escapeText(`EMPIRIAL draw: ${giveaway.title}`)}`, `DESCRIPTION:${escapeText(giveaway.prize)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = `empirial-${giveaway.id}-draw.ics`; anchor.click();
  URL.revokeObjectURL(url);
}

export default function GiveawayDetailPage({ giveawayId }: { giveawayId: string }) {
  const [giveaway, setGiveaway] = useState<Giveaway | null>(null);
  const [verifications, setVerifications] = useState<SocialVerification[]>([]);
  const [publicWinnerList, setPublicWinnerList] = useState<NonNullable<Giveaway['winners']>>([]);
  const [user, setUser] = useState(getStoredUser());
  const [socialUsername, setSocialUsername] = useState('');
  const [gameUsername, setGameUsername] = useState('');
  const [gameUid, setGameUid] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [manualFallbackLinks, setManualFallbackLinks] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [entryFallback, setEntryFallback] = useState<{ details?: string; externalLink?: string; spinDateTime?: string; timeZone?: string } | null>(null);

  useEffect(() => {
    let unsubscribeVerification: (() => void) | undefined;
    const unsubscribeGiveaway = subscribeGiveaway(giveawayId, setGiveaway, () => setError('This giveaway could not be loaded.'));
    const syncUser = (event?: Event) => {
      const detail = (event as CustomEvent | undefined)?.detail;
      setUser(detail || getStoredUser());
    };
    window.addEventListener('auth-changed', syncUser);
    if (getStoredUser()) unsubscribeVerification = subscribeSocialVerifications(giveawayId, setVerifications, (reason) => setError(reason.message), getStoredUser()?.uid);
    return () => { window.removeEventListener('auth-changed', syncUser); unsubscribeGiveaway(); unsubscribeVerification?.(); };
  }, [giveawayId, user?.uid]);

  useEffect(() => {
    if (!giveaway) return;
    const publishAt = Math.max(new Date(giveaway.endAt).getTime(), new Date(giveaway.startAt).getTime());
    if (giveaway.status !== 'ended' || !Number.isFinite(publishAt)) {
      setPublicWinnerList([]);
      return;
    }
    const subscribe = () => subscribeGiveawayWinners(giveawayId, setPublicWinnerList, () => setError('Winner details are temporarily unavailable.'));
    const delay = publishAt - Date.now();
    if (delay <= 0) return subscribe();
    const timeout = window.setTimeout(() => { unsubscribe = subscribe(); }, delay);
    let unsubscribe: (() => void) | undefined;
    return () => { window.clearTimeout(timeout); unsubscribe?.(); };
  }, [giveawayId, giveaway?.status, giveaway?.endAt, giveaway?.startAt]);

  useEffect(() => {
    if (!giveaway?.spinWheel?.spinDateTime) return;
    const updateCountdown = () => setSecondsLeft(Math.max(0, Math.floor((new Date(giveaway.spinWheel?.spinDateTime || '').getTime() - Date.now()) / 1000)));
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [giveaway?.spinWheel?.spinDateTime]);

  async function runTask(linkId: string, platform: string, method: string) {
    if (!user) { openAuthModal(); return; }
    setBusy(linkId); setError(''); setMessage('');
    try {
      if (method === 'DISCORD_SERVER') {
        const result = await callGiveawayFunction<{ ok: boolean; status: string }>('verifySocial', { giveawayId, linkId });
        setMessage(result.ok ? 'Discord membership verified.' : 'Discord membership was not found for this server.');
      } else if ((platform === 'YOUTUBE' || platform === 'TWITCH') && method === platform && !manualFallbackLinks.includes(linkId)) {
        const result = await beginSocialOAuth(giveawayId, linkId, platform);
        if (result.authorizationUrl) { window.location.assign(result.authorizationUrl); return; }
        if (result.manualFallback) {
          setManualFallbackLinks((current) => current.includes(linkId) ? current : [...current, linkId]);
          setMessage('Automatic verification is not configured. Upload proof below for manual review.');
          return;
        }
        throw new Error('Automatic verification could not be started.');
      } else {
        if (!proof || !socialUsername.trim()) throw new Error('Enter the account name and choose a proof file first.');
        const proofPath = await uploadGiveawayProof(giveawayId, user.uid, proof, 'social');
        await callGiveawayFunction('verifySocial', { giveawayId, linkId, username: socialUsername, proofPath, ...(manualFallbackLinks.includes(linkId) ? { manualFallback: true } : {}) });
        setMessage('Your proof has been sent for review.');
        setProof(null);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'This task could not be verified.'); }
    finally { setBusy(''); }
  }

  async function enter() {
    if (!user) { openAuthModal(); return; }
    setBusy('entry'); setError(''); setMessage('');
    try {
      const giveawayType = giveaway?.type;
      const data: Record<string, unknown> = { giveawayId };
      if (giveawayType === 'GAMING_TOURNAMENT') {
        if (!gameUsername.trim() || !gameUid.trim() || !proof) throw new Error('Enter your in-game name, game UID and proof file.');
        data.inGameUsername = gameUsername;
        data.gameUid = gameUid;
        data.proofPath = await uploadGiveawayProof(giveawayId, user.uid, proof, 'tournament');
      }
      const result = await callGiveawayFunction<{ status: string; dm?: { success: boolean; error?: string }; fallbackDetails?: { details?: string; externalLink?: string }; spinWheel?: { spinDateTime?: string; timeZone?: string } }>('enterGiveaway', data);
      setEntryFallback(result.fallbackDetails || result.spinWheel || null);
      const confirmation = giveawayType === 'GAMING_TOURNAMENT' ? 'Registration sent. Your tournament proof is pending review.' : 'Your entry has been recorded.';
      const delivery = result.dm?.success ? 'A Discord message was sent.' : `Discord message not delivered: ${result.dm?.error || 'Use the entry details below.'}`;
      setMessage(`${confirmation} ${delivery}`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Your entry could not be submitted.'); }
    finally { setBusy(''); }
  }

  if (!giveaway && !error) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-muted-foreground">Loading giveaway…</div>;
  if (!giveaway) return <div className="mx-auto max-w-5xl px-4 py-16"><p role="alert" className="text-destructive">{error || 'Giveaway not found.'}</p><Button asChild variant="link" className="mt-2 px-0"><Link href="/giveaways"><ArrowLeft className="mr-2 h-4 w-4" />All giveaways</Link></Button></div>;
  const myVerifications = verifications.filter((item) => item.uid === user?.uid);
  const winnersToShow = visibleWinners(giveaway, publicWinnerList, user?.role === 'admin' || user?.role === 'super_admin');
  const requiredTasksVerified = giveaway.socialLinks.every((link) => myVerifications.some((item) => item.socialLinkId === link.id && item.status === 'verified'));
  const isOpen = giveaway.status === 'live' && new Date(giveaway.startAt).getTime() <= Date.now() && new Date(giveaway.endAt).getTime() > Date.now();
  const existingVerification = (id: string) => myVerifications.find((item) => item.socialLinkId === id);

  return <div className="min-h-screen bg-background text-foreground">
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Button asChild variant="link" className="mb-5 h-auto px-0 text-muted-foreground"><Link href="/giveaways"><ArrowLeft className="mr-2 h-4 w-4" />All giveaways</Link></Button>
      {giveaway.bannerUrl ? <div className="mb-7 overflow-hidden rounded-md border border-border"><img src={giveaway.bannerUrl} alt="" className="max-h-96 w-full object-cover" /></div> : null}
      <header className="border-b border-border pb-7">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><Gift className="h-4 w-4" />{giveaway.type === 'SPIN_WHEEL' ? 'Scheduled draw' : giveaway.type === 'GAMING_TOURNAMENT' ? 'Gaming tournament' : 'Third-party giveaway'}<span aria-hidden="true">·</span>{giveaway.status}</div>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{giveaway.title}</h1>
        <p className="mt-3 text-base font-semibold">Prize: {giveaway.prize}</p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"><span className="inline-flex items-center gap-2"><Users className="h-4 w-4" />{giveaway.entriesCount || 0} entries</span><span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4" />Closes {formatDate(giveaway.endAt)}</span></div>
      </header>
      <div className="grid gap-9 py-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="space-y-8">
          <section><h2 className="text-lg font-semibold">About this giveaway</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{giveaway.description}</p></section>
          {giveaway.thirdParty ? <section className="border-t border-border pt-6"><h2 className="text-lg font-semibold">How to claim</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{giveaway.thirdParty.details}</p>{giveaway.thirdParty.codeOrInstructions ? <p className="mt-3 whitespace-pre-wrap text-sm">{giveaway.thirdParty.codeOrInstructions}</p> : null}<Button asChild variant="outline" className="mt-4"><a href={giveaway.thirdParty.externalLink} target="_blank" rel="noreferrer">Open giveaway <ExternalLink className="ml-2 h-4 w-4" /></a></Button></section> : null}
          {giveaway.spinWheel ? <section className="border-t border-border pt-6"><h2 className="inline-flex items-center gap-2 text-lg font-semibold"><Trophy className="h-5 w-5" />Scheduled spin</h2><p className="mt-3 text-sm text-muted-foreground">{formatDate(giveaway.spinWheel.spinDateTime)} · {giveaway.spinWheel.timeZone}</p><p className="mt-1 text-sm text-muted-foreground">{giveaway.spinWheel.winnerCount} winner{giveaway.spinWheel.winnerCount === 1 ? '' : 's'} will be selected.</p>{secondsLeft !== null && secondsLeft > 0 ? <p className="mt-3 font-mono text-sm" aria-live="polite">Starts in {Math.floor(secondsLeft / 86400)}d {Math.floor((secondsLeft % 86400) / 3600)}h {Math.floor((secondsLeft % 3600) / 60)}m {secondsLeft % 60}s</p> : null}<Button variant="outline" className="mt-3" onClick={() => downloadCalendarEvent(giveaway)}>Add to calendar</Button></section> : null}
          {giveaway.tournament ? <section className="border-t border-border pt-6"><h2 className="inline-flex items-center gap-2 text-lg font-semibold"><Gamepad2 className="h-5 w-5" />{giveaway.tournament.gameName}</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{giveaway.tournament.rules}</p>{giveaway.tournament.maxParticipants ? <p className="mt-2 text-xs text-muted-foreground">Maximum participants: {giveaway.tournament.maxParticipants}</p> : null}</section> : null}
          <section className="border-t border-border pt-6"><h2 className="text-lg font-semibold">Entry tasks</h2><div className="mt-4 divide-y divide-border">{giveaway.socialLinks.map((link) => {
            const verification = existingVerification(link.id);
            return <div key={link.id} className="py-4 first:pt-0"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{link.platform.replace('_', ' ')}</p><a className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground underline" href={link.url} target="_blank" rel="noreferrer">Open task <ArrowUpRight className="h-3.5 w-3.5" /></a></div><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{verification?.status === 'verified' ? 'Verified' : verification?.status === 'awaiting_review' ? 'In review' : verification?.status === 'rejected' ? 'Not approved' : verification?.status || 'Not verified'}</span>{verification?.status === 'verified' ? <Check className="h-4 w-4 text-emerald-600" /> : null}<Button size="sm" variant="outline" disabled={Boolean(busy) || verification?.status === 'verified' || verification?.status === 'awaiting_review'} onClick={() => void runTask(link.id, link.platform, link.verificationMethod)}>{busy === link.id ? <Loader2 className="h-4 w-4 animate-spin" /> : link.verificationMethod === 'DISCORD_SERVER' ? 'Verify server' : (link.verificationMethod === 'MANUAL' || manualFallbackLinks.includes(link.id)) ? 'Submit proof' : 'Verify account'}</Button></div></div>
              {link.verificationMethod === 'MANUAL' || manualFallbackLinks.includes(link.id) ? <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr]"> <Input aria-label="Social account name" value={socialUsername} onChange={(event) => setSocialUsername(event.target.value)} placeholder="Social account name" maxLength={100} /><label className="flex h-9 cursor-pointer items-center gap-2 overflow-hidden rounded-md border border-input px-3 text-xs text-muted-foreground"><Upload className="h-4 w-4 shrink-0" /><span className="truncate">{proof?.name || 'Choose a proof file'}</span><input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => setProof(event.target.files?.[0] || null)} /></label></div> : null}
            </div>;
          })}</div></section>
          {winnersToShow.length ? <section className="border-t border-border pt-6"><h2 className="text-lg font-semibold">Confirmed winners</h2><ul className="mt-3 divide-y divide-border">{winnersToShow.map((winner) => <li key={`${winner.winnerNumber}-${winner.discordUsername}`} className="flex justify-between py-3 text-sm"><span>#{winner.winnerNumber} · {winner.discordUsername}</span><span className="text-muted-foreground">{formatDate(winner.selectedAt)}</span></li>)}</ul></section> : null}
        </main>
        <aside className="h-fit border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"><h2 className="font-semibold">Enter this giveaway</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Link Discord and finish each required task before submitting.</p>{giveaway.type === 'GAMING_TOURNAMENT' ? <div className="mt-4 space-y-3"><Input value={gameUsername} onChange={(event) => setGameUsername(event.target.value)} placeholder="In-game name" maxLength={100} /><Input value={gameUid} onChange={(event) => setGameUid(event.target.value)} placeholder="Game UID" maxLength={100} /><label className="flex cursor-pointer items-center gap-2 rounded-md border border-input p-3 text-xs text-muted-foreground"><Upload className="h-4 w-4" />{proof?.name || 'Upload tournament proof'}<input type="file" className="sr-only" accept={giveaway.tournament?.acceptedProofTypes.join(',')} onChange={(event) => setProof(event.target.files?.[0] || null)} /></label></div> : null}<Button className="mt-4 w-full" disabled={!isOpen || Boolean(busy) || (Boolean(user) && !requiredTasksVerified)} onClick={() => void enter()}>{busy === 'entry' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <TicketCheck className="mr-2 h-4 w-4" />}{user ? giveaway.type === 'GAMING_TOURNAMENT' ? 'Register' : 'Enter giveaway' : 'Sign in to enter'}</Button>{!isOpen ? <p className="mt-2 text-xs text-muted-foreground">Entries are not currently open.</p> : user && !requiredTasksVerified ? <p className="mt-2 text-xs text-muted-foreground">Verify every task before entering.</p> : null}<p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Entries are checked against the listed requirements. Do not share your account password or private codes.</p>{message ? <p className="mt-3 text-sm text-emerald-700" role="status">{message}</p> : null}{error ? <p className="mt-3 text-sm text-destructive" role="alert">{error}</p> : null}{entryFallback?.details ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{entryFallback.details}</p> : null}{entryFallback?.externalLink ? <a className="mt-2 inline-flex items-center gap-1 text-sm underline" href={entryFallback.externalLink} target="_blank" rel="noreferrer">Open entry details <ExternalLink className="h-4 w-4" /></a> : null}{entryFallback?.spinDateTime ? <p className="mt-3 text-xs text-muted-foreground">Draw: {formatDate(entryFallback.spinDateTime)} · {entryFallback.timeZone || 'UTC'}</p> : null}
          {giveaway.type === 'THIRD_PARTY' && giveaway.thirdParty?.externalLink ? <Button asChild variant="link" className="mt-3 h-auto px-0"><a href={giveaway.thirdParty.externalLink} target="_blank" rel="noreferrer">Third-party entry page <ExternalLink className="ml-1 h-4 w-4" /></a></Button> : null}
        </aside>
      </div>
    </div>
  </div>;
}
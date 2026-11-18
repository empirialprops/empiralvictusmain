'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, FileCheck2, Loader2, Mail, RotateCcw, Save, ShieldCheck, Shuffle, Upload, UserCheck, X } from 'lucide-react';
import Link from '@/lib/compat/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { callGiveawayFunction, getGiveaway, getGiveawayProofUrl, subscribeGiveawayDeliveryLogs, subscribeGiveawayEntries, subscribeSocialVerifications, subscribeGiveawayWinners, subscribeSpinAudit, uploadGiveawayBanner, uploadGiveawayBannerFile } from '@/lib/giveaways/firebase';
import type { Giveaway, GiveawayDeliveryLog, GiveawayEntry, GiveawayPlatform, GiveawayType, SocialVerification, VerificationMethod } from '@/lib/giveaways/types';
import { SpinWheelOverlay, type SpinWheelSelection } from './spin-wheel';

type TaskDraft = { id: string; platform: GiveawayPlatform; url: string; verificationMethod: VerificationMethod };
const platforms: GiveawayPlatform[] = ['DISCORD', 'YOUTUBE', 'TWITCH', 'TWITTER_X', 'INSTAGRAM', 'TIKTOK', 'OTHER'];

function localInput(date?: string) {
  const parsed = date ? new Date(date) : new Date();
  if (Number.isNaN(parsed.getTime())) return '';
  return new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function AdminGiveawayDetailPage({ giveawayId }: { giveawayId: string }) {
  const [giveaway, setGiveaway] = useState<Giveaway | null>(null);
  const [entries, setEntries] = useState<GiveawayEntry[]>([]);
  const [reviews, setReviews] = useState<SocialVerification[]>([]);
  const [winners, setWinners] = useState<Giveaway['winners']>([]);
  const [spins, setSpins] = useState<Array<Record<string, unknown> & { id: string }>>([]);
  const [deliveryLogs, setDeliveryLogs] = useState<GiveawayDeliveryLog[]>([]);
  const [winnerContacts, setWinnerContacts] = useState<Record<string, 'not_contacted' | 'contacted' | 'prize_delivered'>>({});
  const [activeSpin, setActiveSpin] = useState<SpinWheelSelection | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prize, setPrize] = useState('');
  const [type, setType] = useState<GiveawayType>('THIRD_PARTY');
  const [status, setStatus] = useState<Giveaway['status']>('draft');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [tasks, setTasks] = useState<TaskDraft[]>([{ id: 'task-1', platform: 'DISCORD', url: '', verificationMethod: 'DISCORD_SERVER' }, { id: 'task-2', platform: 'OTHER', url: '', verificationMethod: 'MANUAL' }]);
  const [externalLink, setExternalLink] = useState('https://');
  const [details, setDetails] = useState('');
  const [spinDateTime, setSpinDateTime] = useState('');
  const [timeZone, setTimeZone] = useState('UTC');
  const [winnerCount, setWinnerCount] = useState('1');
  const [gameName, setGameName] = useState('');
  const [tournamentRules, setTournamentRules] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [banner, setBanner] = useState<File | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let stopEntries: (() => void) | undefined;
    let stopReviews: (() => void) | undefined;
    let stopWinners: (() => void) | undefined;
    let stopSpinAudit: (() => void) | undefined;
    let stopDeliveryLogs: (() => void) | undefined;
    if (giveawayId === 'new') {
      const now = new Date();
      const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const blank: Giveaway = { id: 'new', title: '', description: '', prize: '', type: 'THIRD_PARTY', status: 'draft', startAt: now.toISOString(), endAt: end.toISOString(), entriesCount: 0, socialLinks: [] };
      setGiveaway(blank); setStartAt(localInput(blank.startAt)); setEndAt(localInput(blank.endAt));
      return () => { active = false; };
    }
    void getGiveaway(giveawayId).then((item) => {
      if (!active || !item) return;
      setGiveaway(item); setTitle(item.title); setDescription(item.description); setPrize(item.prize); setType(item.type); setStatus(item.status);
      setStartAt(localInput(item.startAt)); setEndAt(localInput(item.endAt));
      setTasks(item.socialLinks.map(({ id, platform, url, verificationMethod }) => ({ id, platform, url, verificationMethod })));
      setExternalLink(item.thirdParty?.externalLink || 'https://'); setDetails(item.thirdParty?.details || item.thirdParty?.codeOrInstructions || '');
      setSpinDateTime(localInput(item.spinWheel?.spinDateTime)); setTimeZone(item.spinWheel?.timeZone || 'UTC'); setWinnerCount(String(item.spinWheel?.winnerCount || 1));
      setGameName(item.tournament?.gameName || ''); setTournamentRules(item.tournament?.rules || ''); setMaxParticipants(item.tournament?.maxParticipants ? String(item.tournament.maxParticipants) : '');
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'The giveaway could not be loaded.'); });
    stopEntries = subscribeGiveawayEntries(giveawayId, setEntries, (reason) => setError(reason.message));
    stopReviews = subscribeSocialVerifications(giveawayId, setReviews, (reason) => setError(reason.message));
    stopWinners = subscribeGiveawayWinners(giveawayId, setWinners, (reason) => setError(reason.message));
    stopSpinAudit = subscribeSpinAudit(giveawayId, setSpins, (reason) => setError(reason.message));
    stopDeliveryLogs = subscribeGiveawayDeliveryLogs(giveawayId, setDeliveryLogs, (reason) => setError(reason.message));
    if (giveawayId !== 'new') {
      const refreshWinnerContacts = () => {
        void callGiveawayFunction<{ items: Array<{ spinId: string; status: 'not_contacted' | 'contacted' | 'prize_delivered' }> }>('getWinnerContactStatus', { giveawayId })
          .then((result) => {
            if (active) setWinnerContacts(Object.fromEntries(result.items.map((item) => [item.spinId, item.status])));
          }).catch(() => undefined);
      };
      refreshWinnerContacts();
      const interval = window.setInterval(() => {
        void getGiveaway(giveawayId).then((item) => {
          if (active && item) setGiveaway(item);
        }).catch(() => undefined);
        refreshWinnerContacts();
      }, 2500);
      return () => { active = false; stopEntries?.(); stopReviews?.(); stopWinners?.(); stopSpinAudit?.(); stopDeliveryLogs?.(); window.clearInterval(interval); };
    }
    return () => { active = false; stopEntries?.(); stopReviews?.(); stopWinners?.(); stopSpinAudit?.(); stopDeliveryLogs?.(); };
  }, [giveawayId]);

  const eligibleCount = useMemo(() => entries.filter((entry) => ['entered', 'approved'].includes(entry.status)).length, [entries]);

  async function save() {
    setBusy('save'); setError(''); setMessage('');
    try {
      let bannerUrl = giveaway?.bannerUrl;
      if (banner) bannerUrl = giveawayId === 'new' ? await uploadGiveawayBannerFile(banner) : await uploadGiveawayBanner(giveawayId, banner);
      const socialLinks = tasks;
      const payload: Record<string, unknown> = { title, description, prize, type, status, startAt: new Date(startAt).toISOString(), endAt: new Date(endAt).toISOString(), socialLinks, ...(bannerUrl ? { bannerUrl } : {}) };
      if (type === 'THIRD_PARTY') payload.thirdParty = { details, externalLink, codeOrInstructions: details };
      if (type === 'SPIN_WHEEL') payload.spinWheel = { spinDateTime: new Date(spinDateTime).toISOString(), timeZone, winnerCount: Number(winnerCount) };
      if (type === 'GAMING_TOURNAMENT') payload.tournament = { gameName, rules: tournamentRules, maxParticipants: maxParticipants ? Number(maxParticipants) : null, acceptedProofTypes: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'] };
      if (giveawayId === 'new') {
        const result = await callGiveawayFunction<{ id: string }>('manageGiveaway', { action: 'create', giveaway: payload });
        window.location.assign(`/admin/giveaways/${result.id}`);
        return;
      }
      await callGiveawayFunction('manageGiveaway', { action: 'update', giveawayId, giveaway: payload });
      setBanner(null); setMessage('Giveaway saved.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The giveaway could not be saved.'); }
    finally { setBusy(''); }
  }

  async function review(kind: 'social' | 'tournament', item: SocialVerification | GiveawayEntry, approved: boolean) {
    setBusy(`${kind}-${item.id}`); setError('');
    try {
      const uid = 'userId' in item ? item.userId : item.uid;
      const result = await callGiveawayFunction<{ ok: boolean }>(kind === 'social' ? 'reviewSocialVerification' : 'reviewTournamentEntry', { giveawayId, ...(kind === 'social' ? { verificationId: item.id } : { uid }), approved, reason: approved ? '' : 'Please review the submitted proof and try again.' });
      if (result.ok) setMessage(approved ? 'Approved.' : 'Marked for resubmission.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Review could not be saved.'); }
    finally { setBusy(''); }
  }

  async function spin(previousSpinId?: string) {
    setBusy('spin'); setError(''); setMessage('');
    try {
      const result = await callGiveawayFunction<SpinWheelSelection>('spinWheel', { giveawayId, ...(previousSpinId ? { previousSpinId } : {}) });
      setActiveSpin(result);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The draw could not be completed.'); }
    finally { setBusy(''); }
  }

  async function confirmWinner(spinId: string) {
    setBusy(`confirm-${spinId}`); setError('');
    try {
      const result = await callGiveawayFunction<{ dm?: { success: boolean; error?: string } }>('confirmWinner', { giveawayId, spinId });
      setMessage(`Winner confirmed. Discord: ${result.dm?.success ? 'sent' : result.dm?.error || 'not sent'}.`);
      setActiveSpin(null);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Winner could not be confirmed.'); }
    finally { setBusy(''); }
  }

  async function updateContact(spinId: string, status: 'not_contacted' | 'contacted' | 'prize_delivered') {
    setBusy(`contact-${spinId}`); setError('');
    try {
      await callGiveawayFunction('setWinnerContactStatus', { giveawayId, spinId, status });
      setWinnerContacts((current) => ({ ...current, [spinId]: status }));
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Contact status could not be updated.'); }
    finally { setBusy(''); }
  }

  async function deleteGiveaway() {
    if (!window.confirm('Delete this giveaway, its uploaded proof files, entries, and draw history? This cannot be undone.')) return;
    setBusy('delete'); setError('');
    try {
      await callGiveawayFunction('manageGiveaway', { action: 'delete', giveawayId });
      window.location.assign('/admin/giveaways');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Giveaway could not be deleted.'); }
    finally { setBusy(''); }
  }

  async function resendWinnerEmail(spinId: string, logId?: string) {
    setBusy(`email-${spinId}`); setError('');
    try {
      const result = await callGiveawayFunction<{ email?: { success: boolean; error?: string } }>('sendWinnerEmail', { giveawayId, spinId, ...(logId ? { logId } : {}) });
      setMessage(result.email?.success ? 'Winner email sent.' : result.email?.error || 'Winner email was not sent.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Winner email could not be sent.'); }
    finally { setBusy(''); }
  }

  async function resendDiscordMessage(logId: string) {
    setBusy(`dm-${logId}`); setError('');
    try {
      const result = await callGiveawayFunction<{ ok: boolean; dm?: { success: boolean; error?: string } }>('sendDiscordDm', { logId });
      setMessage(result.dm?.success ? 'Discord message resent.' : result.dm?.error || 'Discord message could not be resent.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Discord message could not be resent.'); }
    finally { setBusy(''); }
  }

  async function downloadCsv() {
    const header = ['discord_username', 'email', 'status', 'created_at', 'in_game_username', 'game_uid'];
    const escapeCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [header, ...entries.map((entry) => [entry.discordUsername, entry.email, entry.status, entry.createdAt, entry.inGameUsername, entry.gameUid])].map((row) => row.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `giveaway-${giveawayId}-entries.csv`; anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!giveaway) return <div className="py-10 text-sm text-muted-foreground">{error || 'Loading giveaway…'}</div>;
  const pendingReviews = reviews.filter((item) => item.status === 'awaiting_review');
  const pendingTournament = entries.filter((entry) => entry.status === 'pending_review');

  return <div className="space-y-8 pb-12">
    <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between"><div><Button asChild variant="link" className="h-auto px-0 text-muted-foreground"><Link href="/admin/giveaways"><ArrowLeft className="mr-2 h-4 w-4" />All giveaways</Link></Button><h1 className="mt-2 text-2xl font-semibold">{giveawayId === 'new' ? 'Create giveaway' : giveaway.title}</h1><p className="mt-1 text-sm text-muted-foreground">{entries.length} entries · {eligibleCount} draw-eligible participants · {pendingReviews.length + pendingTournament.length} reviews awaiting attention</p></div><div className="flex gap-2">{giveawayId !== 'new' ? <Button variant="outline" onClick={() => void deleteGiveaway()} disabled={Boolean(busy)}>Delete</Button> : null}<Button onClick={() => void save()} disabled={Boolean(busy)}><Save className="mr-2 h-4 w-4" />{busy === 'save' ? giveawayId === 'new' ? 'Creating…' : 'Saving…' : giveawayId === 'new' ? 'Create giveaway' : 'Save changes'}</Button></div></header>
    {error ? <p role="alert" className="border-l-2 border-destructive pl-3 text-sm text-destructive">{error}</p> : null}{message ? <p role="status" className="border-l-2 border-emerald-600 pl-3 text-sm">{message}</p> : null}
    <section className="grid gap-4 border-b border-border pb-8 sm:grid-cols-2"><label className="space-y-1.5 text-xs font-medium">Title<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} /></label><label className="space-y-1.5 text-xs font-medium">Prize<Input value={prize} onChange={(event) => setPrize(event.target.value)} maxLength={240} /></label><label className="space-y-1.5 text-xs font-medium sm:col-span-2">Description<Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={10000} rows={4} /></label><label className="space-y-1.5 text-xs font-medium">Type<Select value={type} onValueChange={(value) => setType(value as GiveawayType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="THIRD_PARTY">Third-party giveaway</SelectItem><SelectItem value="SPIN_WHEEL">Spin the wheel</SelectItem><SelectItem value="GAMING_TOURNAMENT">Gaming tournament</SelectItem></SelectContent></Select></label><label className="space-y-1.5 text-xs font-medium">Status<Select value={status} onValueChange={(value) => setStatus(value as Giveaway['status'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="live">Live</SelectItem><SelectItem value="ended">Ended</SelectItem></SelectContent></Select></label><label className="space-y-1.5 text-xs font-medium">Opens<Input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} /></label><label className="space-y-1.5 text-xs font-medium">Closes<Input type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} /></label><label className="flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-xs text-muted-foreground sm:col-span-2"><Upload className="h-4 w-4" />{banner?.name || (giveaway.bannerUrl ? 'Replace banner' : 'Choose a banner image')}<input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={(event) => setBanner(event.target.files?.[0] || null)} /></label>
      {type === 'THIRD_PARTY' ? <><label className="space-y-1.5 text-xs font-medium">Entry / claim page URL<Input type="url" value={externalLink} onChange={(event) => setExternalLink(event.target.value)} maxLength={2048} /></label><label className="space-y-1.5 text-xs font-medium">Instructions<Textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={10000} rows={3} /></label></> : null}
      {type === 'SPIN_WHEEL' ? <><label className="space-y-1.5 text-xs font-medium">Scheduled spin time<Input type="datetime-local" value={spinDateTime} onChange={(event) => setSpinDateTime(event.target.value)} /></label><label className="space-y-1.5 text-xs font-medium">Time zone<Input value={timeZone} onChange={(event) => setTimeZone(event.target.value)} placeholder="Europe/London" maxLength={100} /></label><label className="space-y-1.5 text-xs font-medium">Number of winners<Input type="number" min="1" max="100" value={winnerCount} onChange={(event) => setWinnerCount(event.target.value)} /></label></> : null}
      {type === 'GAMING_TOURNAMENT' ? <><label className="space-y-1.5 text-xs font-medium">Game<Input value={gameName} onChange={(event) => setGameName(event.target.value)} maxLength={120} /></label><label className="space-y-1.5 text-xs font-medium">Participant limit<Input type="number" min="1" value={maxParticipants} onChange={(event) => setMaxParticipants(event.target.value)} placeholder="No limit" /></label><label className="space-y-1.5 text-xs font-medium sm:col-span-2">Rules<Textarea value={tournamentRules} onChange={(event) => setTournamentRules(event.target.value)} maxLength={10000} rows={3} /></label></> : null}
    </section>

    <section className="space-y-4"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Required social tasks</h2><p className="text-xs text-muted-foreground">Add two to four tasks. Discord membership and supported YouTube / Twitch checks can be automated; remaining tasks use review.</p></div><Button variant="outline" size="sm" onClick={() => setTasks((current) => current.length < 4 ? [...current, { id: `task-${Date.now()}`, platform: 'OTHER', url: '', verificationMethod: 'MANUAL' }] : current)} disabled={tasks.length >= 4}>Add task</Button></div><div className="space-y-3">{tasks.map((task, index) => <div key={task.id} className="grid gap-2 border-b border-border pb-3 sm:grid-cols-[1fr_2fr_1fr_auto]"><Select value={task.platform} onValueChange={(value) => setTasks((current) => current.map((row, i) => i === index ? { ...row, platform: value as GiveawayPlatform, verificationMethod: value === 'DISCORD' ? 'DISCORD_SERVER' : value === 'YOUTUBE' || value === 'TWITCH' ? value : 'MANUAL' } : row))}><SelectTrigger aria-label="Task platform"><SelectValue /></SelectTrigger><SelectContent>{platforms.map((item) => <SelectItem key={item} value={item}>{item.replace('_', ' ')}</SelectItem>)}</SelectContent></Select><Input aria-label="Task link" type="url" value={task.url} onChange={(event) => setTasks((current) => current.map((row, i) => i === index ? { ...row, url: event.target.value } : row))} placeholder="https://" maxLength={2048} /><Select value={task.verificationMethod} onValueChange={(value) => setTasks((current) => current.map((row, i) => i === index ? { ...row, verificationMethod: value as VerificationMethod } : row))}><SelectTrigger aria-label="Verification type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DISCORD_SERVER">Discord server</SelectItem><SelectItem value="YOUTUBE">YouTube</SelectItem><SelectItem value="TWITCH">Twitch</SelectItem><SelectItem value="MANUAL">Proof review</SelectItem></SelectContent></Select><Button variant="ghost" size="icon" aria-label="Remove task" disabled={tasks.length <= 2} onClick={() => setTasks((current) => current.filter((_, i) => i !== index))}><X className="h-4 w-4" /></Button></div>)}</div><Button onClick={() => void save()} disabled={Boolean(busy)}><Save className="mr-2 h-4 w-4" />Save changes</Button></section>

    {pendingReviews.length || pendingTournament.length ? <section className="space-y-4 border-t border-border pt-7"><div><h2 className="text-lg font-semibold">Manual verification queue</h2><p className="text-xs text-muted-foreground">Review uploaded evidence before approving tasks or tournament registrations.</p></div>{pendingReviews.map((item) => <ReviewRow key={item.id} item={item} giveawayId={giveawayId} busy={busy} onReview={(approved) => void review('social', item, approved)} />)}{pendingTournament.map((item) => <ReviewRow key={item.id} item={item} giveawayId={giveawayId} busy={busy} onReview={(approved) => void review('tournament', item, approved)} />)}</section> : null}

    <section className="space-y-3 border-t border-border pt-7">
      <div>
        <h2 className="text-lg font-semibold">Delivery log</h2>
        <p className="text-xs text-muted-foreground">Discord and email results for this giveaway.</p>
      </div>
      {deliveryLogs.length > 0 ? (
        <div className="divide-y divide-border">
          {deliveryLogs.map((log) => (
            <article key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium">{log.channel === 'discord' ? 'Discord' : 'Email'} · {log.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {log.status}{log.resendStatus ? ` · retry ${log.resendStatus}` : ''}{log.error ? ` · ${log.error}` : ''}{log.createdAt ? ` · ${new Date(log.createdAt).toLocaleString()}` : ''}
                </p>
              </div>
              {log.status === 'failed' && log.resendStatus !== 'sent' ? (
                log.channel === 'discord' ? (
                  <Button size="sm" variant="outline" onClick={() => void resendDiscordMessage(log.id)} disabled={Boolean(busy)}>Retry Discord message</Button>
                ) : log.spinId ? (
                  <Button size="sm" variant="outline" onClick={() => void resendWinnerEmail(log.spinId || '', log.id)} disabled={Boolean(busy)}>Retry email</Button>
                ) : null
              ) : null}
            </article>
          ))}
        </div>
      ) : <p className="border-y border-border py-6 text-sm text-muted-foreground">No messages sent yet.</p>}
    </section>

    {type === 'SPIN_WHEEL' ? (
      <section className="space-y-4 border-t border-border pt-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Scheduled draw</h2>
            <p className="text-xs text-muted-foreground">Eligible: {eligibleCount}. Each draw stores a server-generated result and participant order.</p>
          </div>
          <Button onClick={() => void spin()} disabled={Boolean(busy) || giveaway.status !== 'live'}>
            <Shuffle className="mr-2 h-4 w-4" />{busy === 'spin' ? 'Drawing…' : 'Draw next winner'}
          </Button>
        </div>
        {spins.filter((spinRecord) => spinRecord.status === 'selected').map((spinRecord) => (
          <article key={spinRecord.id} className="flex flex-col gap-3 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Winner #{String(spinRecord.winnerNumber)} · {String(spinRecord.selectedName)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Server draw · selection pending confirmation</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setActiveSpin({
                spinId: spinRecord.id,
                winnerNumber: Number(spinRecord.winnerNumber),
                selectedName: String(spinRecord.selectedName),
                selectedIndex: Number(spinRecord.selectedIndex),
                participantOrder: Array.isArray(spinRecord.participantOrder) ? spinRecord.participantOrder as SpinWheelSelection['participantOrder'] : [],
              })}>Open wheel</Button>
              <Button size="sm" variant="outline" onClick={() => void spin(spinRecord.id)} disabled={Boolean(busy)}><RotateCcw className="mr-1 h-4 w-4" />Re-spin</Button>
            </div>
          </article>
        ))}
        {winners?.length ? (
          <ul className="divide-y divide-border border-y border-border">
            {winners.map((winner) => {
              const contactStatus = winnerContacts[winner.spinId || ''] || 'not_contacted';
              return (
                <li key={`${winner.winnerNumber}-${winner.discordUsername}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span>#{winner.winnerNumber} · {winner.discordUsername}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{contactStatus.replace('_', ' ')}</span>
                    <Select value={contactStatus} onValueChange={(value) => {
                      if (value === 'not_contacted' || value === 'contacted' || value === 'prize_delivered') {
                        void updateContact(winner.spinId || '', value);
                      }
                    }}>
                      <SelectTrigger className="w-40" aria-label="Winner contact status"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="not_contacted">Not contacted</SelectItem>
                        <SelectItem value="contacted">Contacted</SelectItem>
                        <SelectItem value="prize_delivered">Prize delivered</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void resendWinnerEmail(winner.spinId || '')} disabled={Boolean(busy)}><Mail className="mr-1 h-4 w-4" />Resend email</Button>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No winners confirmed.</p>}
      </section>
    ) : null}

    <SpinWheelOverlay selection={activeSpin} onClose={() => setActiveSpin(null)} onConfirm={() => void confirmWinner(activeSpin?.spinId || '')} />
    <section className="space-y-3 border-t border-border pt-7"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Entries</h2><p className="text-xs text-muted-foreground">Entrants’ emails are visible only in this administrator view.</p></div><Button size="sm" variant="outline" onClick={() => void downloadCsv()} disabled={entries.length === 0}>Export CSV</Button></div>{entries.length ? <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-xs"><thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 pr-4 font-medium">Discord name</th><th className="py-2 pr-4 font-medium">Email</th><th className="py-2 pr-4 font-medium">Registration</th><th className="py-2 font-medium">Status</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-border"><td className="py-3 pr-4">{entry.discordUsername}{entry.inGameUsername ? <span className="block text-muted-foreground">{entry.inGameUsername} · {entry.gameUid}</span> : null}</td><td className="py-3 pr-4">{entry.email}</td><td className="py-3 pr-4">{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}</td><td className="py-3">{entry.status}</td></tr>)}</tbody></table></div> : <p className="border-y border-border py-6 text-sm text-muted-foreground">No entries yet.</p>}</section>
  </div>;
}

function ReviewRow({ item, giveawayId, busy, onReview }: { item: SocialVerification | GiveawayEntry; giveawayId: string; busy: string; onReview: (approved: boolean) => void }) {
  const [proofUrl, setProofUrl] = useState('');
  const uid = 'uid' in item ? item.uid : item.userId;
  useEffect(() => { if (!item.proofPath) return; void getGiveawayProofUrl(item.proofPath).then(setProofUrl).catch(() => setProofUrl('')); }, [item.proofPath]);
  return <article className="flex flex-col gap-3 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{('username' in item && item.username) || ('inGameUsername' in item && item.inGameUsername) || ('discordUsername' in item && item.discordUsername) || uid}</p><p className="mt-1 text-xs text-muted-foreground">{('platform' in item && item.platform) || 'Tournament registration'} · {item.status}</p>{proofUrl ? <a href={proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs underline"><FileCheck2 className="h-3.5 w-3.5" />Open proof <ExternalLink className="h-3 w-3" /></a> : null}</div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => onReview(true)}><Check className="mr-1 h-3.5 w-3.5" />Approve</Button><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => onReview(false)}><X className="mr-1 h-3.5 w-3.5" />Request resubmission</Button></div></article>;
}

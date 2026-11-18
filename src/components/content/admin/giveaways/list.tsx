'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Gift, Mail, Plus, RefreshCw, Trophy } from 'lucide-react';
import Link from '@/lib/compat/link';
import { Button } from '@/components/ui/button';
import { subscribeAdminGiveaways } from '@/lib/giveaways/firebase';
import type { Giveaway } from '@/lib/giveaways/types';
import type { GiveawayDeliveryLog } from '@/lib/giveaways/types';
import { callGiveawayFunction } from '@/lib/giveaways/firebase';

export default function AdminGiveawayListPage() {
  const [items, setItems] = useState<Giveaway[]>([]);
  const [error, setError] = useState('');
  const [deliveryLogs, setDeliveryLogs] = useState<GiveawayDeliveryLog[]>([]);
  const [busyLog, setBusyLog] = useState('');
  useEffect(() => subscribeAdminGiveaways(setItems, (reason) => setError(reason.message)), []);
  useEffect(() => {
    let active = true;
    const refresh = () => void callGiveawayFunction<{ items: GiveawayDeliveryLog[] }>('listAdminGiveawayLogs')
      .then((result) => { if (active) setDeliveryLogs(result.items || []); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Delivery history could not be loaded.'); });
    refresh();
    const interval = window.setInterval(refresh, 5000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  async function retryDelivery(log: GiveawayDeliveryLog) {
    if (log.channel === 'email' && !log.spinId) return;
    setBusyLog(log.id);
    setError('');
    try {
      if (log.channel === 'discord') {
        await callGiveawayFunction('sendDiscordDm', { logId: log.id });
      } else {
        await callGiveawayFunction('sendWinnerEmail', { giveawayId: log.giveawayId, spinId: log.spinId, logId: log.id });
      }
      const refreshed = await callGiveawayFunction<{ items: GiveawayDeliveryLog[] }>('listAdminGiveawayLogs');
      setDeliveryLogs(refreshed.items || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The message could not be resent.');
    } finally {
      setBusyLog('');
    }
  }

  return <div className="space-y-7 pb-12">
    <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between"><div><div className="flex items-center gap-2 text-sm text-muted-foreground"><Gift className="h-4 w-4" /> COMMUNITY MANAGEMENT</div><h1 className="mt-2 text-2xl font-semibold">Giveaways</h1><p className="mt-1 text-sm text-muted-foreground">Manage community rewards, scheduled draws and tournament entries.</p></div><Button asChild><Link href="/admin/giveaways/new"><Plus className="mr-2 h-4 w-4" />Create giveaway</Link></Button></header>
    {error ? <p role="alert" className="border-l-2 border-destructive pl-3 text-sm text-destructive">{error}</p> : null}
    {items.length === 0 ? <div className="border-y border-border py-14 text-center"><Trophy className="mx-auto h-7 w-7 text-muted-foreground" /><h2 className="mt-3 font-semibold">No giveaways yet</h2><p className="mt-1 text-sm text-muted-foreground">Create a giveaway to begin.</p><Button asChild className="mt-4" variant="outline"><Link href="/admin/giveaways/new"><Plus className="mr-2 h-4 w-4" />Create first giveaway</Link></Button></div> : <div className="divide-y divide-border">{items.map((item) => <article key={item.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{item.title}</h2><span className="rounded-sm border border-border px-2 py-0.5 text-[11px] uppercase text-muted-foreground">{item.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{item.type.replace('_', ' ')} · {item.entriesCount || 0} entries · {item.prize}</p></div><Button asChild variant="outline" size="sm"><Link href={`/admin/giveaways/${item.id}`}>Manage <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button></article>)}</div>}
    <section className="space-y-3 border-t border-border pt-7">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Mail className="h-4 w-4" />Delivery history</h2><p className="text-xs text-muted-foreground">Recent Discord and winner email results across giveaways.</p></div>
      {deliveryLogs.length ? <div className="divide-y divide-border">{deliveryLogs.map((log) => <article key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium">{log.channel === 'discord' ? 'Discord' : 'Email'} · {log.title}</p><p className="mt-1 text-xs text-muted-foreground">{log.status}{log.resendStatus ? ` · retry ${log.resendStatus}` : ''}{log.error ? ` · ${log.error}` : ''}{log.createdAt ? ` · ${new Date(log.createdAt).toLocaleString()}` : ''}</p></div>{log.status === 'failed' && log.resendStatus !== 'sent' && (log.channel === 'discord' || log.spinId) ? <Button size="sm" variant="outline" onClick={() => void retryDelivery(log)} disabled={Boolean(busyLog)}>{busyLog === log.id ? 'Retrying…' : 'Retry delivery'}</Button> : null}</article>)}</div> : <p className="border-y border-border py-6 text-sm text-muted-foreground">No recent messages.</p>}
    </section>
    <div className="flex items-start gap-2 border-t border-border pt-4 text-xs leading-5 text-muted-foreground"><RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" />Live counts and verification updates are refreshed from Firebase.</div>
  </div>;
}
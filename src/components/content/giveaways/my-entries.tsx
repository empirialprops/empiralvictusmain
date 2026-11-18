'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, TicketCheck, Trophy } from 'lucide-react';
import Link from '@/lib/compat/link';
import { Button } from '@/components/ui/button';
import { subscribeMyEntries } from '@/lib/giveaways/firebase';
import type { GiveawayEntry } from '@/lib/giveaways/types';
import { getStoredUser, openAuthModal } from '@/lib/utils/auth-store';

export default function MyGiveawayEntriesPage() {
  const [entries, setEntries] = useState<GiveawayEntry[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const current = getStoredUser();
    setSignedIn(Boolean(current));
    if (!current) return;
    return subscribeMyEntries(current.uid, setEntries, (reason) => setError(reason.message));
  }, []);

  return <div className="min-h-screen bg-background text-foreground">
    <section className="border-b border-border"><div className="mx-auto max-w-5xl px-4 py-10 sm:px-6"><p className="text-sm font-semibold text-muted-foreground">EMPIRIAL COMMUNITY</p><h1 className="mt-2 text-3xl font-bold">My giveaway entries</h1><p className="mt-2 text-sm text-muted-foreground">Your giveaway participation and tournament registration status.</p></div></section>
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {!signedIn ? <div className="border-y border-border py-12 text-center"><p className="text-sm text-muted-foreground">Sign in to view your entries.</p><Button className="mt-4" onClick={openAuthModal}>Sign in</Button></div> : error ? <p role="alert" className="border-y border-border py-10 text-sm text-destructive">{error}</p> : entries.length === 0 ? <div className="border-y border-border py-12 text-center"><TicketCheck className="mx-auto h-7 w-7 text-muted-foreground" /><h2 className="mt-3 font-semibold">No entries yet</h2><p className="mt-1 text-sm text-muted-foreground">Giveaways you enter will appear here.</p><Button asChild variant="link" className="mt-2"><Link href="/giveaways">Browse giveaways <ArrowUpRight className="ml-1 h-4 w-4" /></Link></Button></div> : <div className="divide-y divide-border">{entries.map((entry) => <article key={`${entry.giveawayId}-${entry.id}`} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><Trophy className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" /><div><h2 className="font-semibold">{entry.giveawayTitle || entry.discordUsername}</h2><p className="mt-1 text-xs text-muted-foreground">{entry.prize ? `${entry.prize} · ` : ''}{entry.status.replace('_', ' ')}{entry.inGameUsername ? ` · ${entry.inGameUsername}` : ''}</p><p className="mt-1 text-xs text-muted-foreground">{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}</p>{entry.fallbackDetails ? <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{entry.fallbackDetails}</p> : null}{entry.externalLink ? <a href={entry.externalLink} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs underline">Entry details <ArrowUpRight className="h-3 w-3" /></a> : null}{entry.spinDateTime ? <p className="mt-2 text-xs text-muted-foreground">Draw: {new Date(entry.spinDateTime).toLocaleString()} · {entry.timeZone || 'UTC'}</p> : null}</div></div><Button asChild variant="outline" size="sm"><Link href={`/giveaways/${entry.giveawayId}`}>View giveaway <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button></article>)}</div>}
    </section>
  </div>;
}
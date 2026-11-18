'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, Clock3, Gift, Search, TicketCheck, Trophy, Users } from 'lucide-react';
import Link from '@/lib/compat/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { subscribeGiveawayWinners, subscribeGiveaways } from '@/lib/giveaways/firebase';
import { getStoredUser, openAuthModal } from '@/lib/utils/auth-store';
import type { Giveaway } from '@/lib/giveaways/types';
import { visibleWinners } from '@/lib/giveaways/presentation';

type Filter = 'all' | Giveaway['type'];

function dateText(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date to be announced' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function GiveawayListingPage() {
  const [items, setItems] = useState<Giveaway[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [winnersByGiveaway, setWinnersByGiveaway] = useState<Record<string, NonNullable<Giveaway['winners']>>>({});

  useEffect(() => {
    setSignedIn(Boolean(getStoredUser()));
    const sync = (event?: Event) => setSignedIn(Boolean((event as CustomEvent)?.detail || getStoredUser()));
    window.addEventListener('auth-changed', sync);
    const unsubscribe = subscribeGiveaways(setItems);
    return () => { window.removeEventListener('auth-changed', sync); unsubscribe(); };
  }, []);

  useEffect(() => {
    const timers: number[] = [];
    const unsubscribers: Array<() => void> = [];
    for (const item of items) {
      const publishAt = Math.max(new Date(item.endAt).getTime(), new Date(item.startAt).getTime());
      if (item.status !== 'ended' || !Number.isFinite(publishAt)) continue;
      const startSubscription = () => unsubscribers.push(subscribeGiveawayWinners(item.id, (winners) => {
        setWinnersByGiveaway((current) => ({ ...current, [item.id]: winners }));
      }));
      const delay = publishAt - Date.now();
      if (delay <= 0) startSubscription();
      else timers.push(window.setTimeout(startSubscription, delay));
    }
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [items]);

  const visible = useMemo(() => items.filter((item) => {
    const matchesType = filter === 'all' || item.type === filter;
    return matchesType && `${item.title} ${item.prize} ${item.description}`.toLowerCase().includes(search.trim().toLowerCase());
  }), [items, filter, search]);

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: 'All' }, { id: 'THIRD_PARTY', label: 'Third Party' },
    { id: 'SPIN_WHEEL', label: 'Spin the Wheel' }, { id: 'GAMING_TOURNAMENT', label: 'Tournament' },
  ];
  const ended = visible.filter((item) => item.status === 'ended');
  const current = visible.filter((item) => item.status !== 'ended');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Gift className="h-4 w-4" /> EMPIRIAL COMMUNITY</div>
              <h1 className="text-3xl font-bold tracking-normal sm:text-4xl">Giveaways & tournaments</h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">Discover community rewards, scheduled draws and gaming tournaments.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {signedIn ? <Button asChild variant="outline"><Link href="/giveaways/entries"><TicketCheck className="mr-2 h-4 w-4" />My entries</Link></Button> : <Button variant="outline" onClick={openAuthModal}>Sign in to view entries</Button>}
              <Button asChild><Link href="/events">Events <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter giveaways">
              {filters.map((item) => <Button key={item.id} size="sm" variant={filter === item.id ? 'default' : 'outline'} onClick={() => setFilter(item.id)}>{item.label}</Button>)}
            </div>
            <div className="relative w-full sm:max-w-xs"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search giveaways" aria-label="Search giveaways" /></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {visible.length === 0 ? <div className="border-y border-border py-16 text-center"><Gift className="mx-auto h-8 w-8 text-muted-foreground" /><h2 className="mt-4 text-lg font-semibold">{items.length ? 'No giveaways match this view' : 'New giveaways are on the way'}</h2><p className="mt-2 text-sm text-muted-foreground">{items.length ? 'Try another filter or search term.' : 'Active rewards and tournaments will appear here.'}</p></div> : (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {current.map((item) => <article key={item.id} className="overflow-hidden border-b border-border pb-6">
              {item.bannerUrl ? <Link href={`/giveaways/${item.id}`} className="mb-4 block overflow-hidden rounded-md border border-border bg-muted"><img src={item.bannerUrl} alt="" className="aspect-[16/7] w-full object-cover" loading="lazy" /></Link> : null}
              <div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold uppercase text-muted-foreground">{item.status === 'ended' ? 'Ended' : item.type === 'SPIN_WHEEL' ? 'Scheduled draw' : item.type === 'GAMING_TOURNAMENT' ? 'Tournament' : 'Community reward'}</span><span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" />{item.entriesCount || 0} entries</span></div>
              <h2 className="mt-2 text-xl font-semibold leading-snug"><Link href={`/giveaways/${item.id}`} className="hover:underline">{item.title}</Link></h2>
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description || item.prize}</p>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5" />{item.prize}</span><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{dateText(item.endAt)}</span>{item.spinWheel ? <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{dateText(item.spinWheel.spinDateTime)}</span> : null}</div>
              <Button asChild variant="link" className="mt-3 h-auto px-0"><Link href={`/giveaways/${item.id}`}>Enter <ArrowUpRight className="ml-1 h-4 w-4" /></Link></Button>
            </article>)}
          </div>
        )}
      </section>
      {ended.length > 0 ? <section className="border-t border-border"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"><div className="mb-5"><h2 className="text-xl font-semibold">Ended giveaways</h2><p className="mt-1 text-sm text-muted-foreground">Completed draws and announced winners.</p></div><div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{ended.map((item) => { const winners = visibleWinners(item, winnersByGiveaway[item.id] || [], false); return <article key={item.id} className="border-b border-border pb-5"><p className="text-xs uppercase text-muted-foreground">{item.type.replace('_', ' ')} · {item.entriesCount || 0} entries</p><h3 className="mt-2 text-lg font-semibold"><Link href={`/giveaways/${item.id}`} className="hover:underline">{item.title}</Link></h3><p className="mt-1 text-sm text-muted-foreground">{item.prize}</p>{winners.length ? <ul className="mt-3 space-y-1 text-xs">{winners.map((winner) => <li key={`${winner.winnerNumber}-${winner.discordUsername}`}>Winner #{winner.winnerNumber}: {winner.discordUsername}</li>)}</ul> : <p className="mt-3 text-xs text-muted-foreground">Winners will be announced here.</p>}</article>; })}</div></div></section> : null}
    </div>
  );
}
import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Page = lazy(() => import('@/components/content/giveaways/my-entries'));

export const Route = createFileRoute('/giveaways_/entries')({
  head: () => ({ meta: [
    { title: 'EMPIRIAL — My Giveaway Entries' },
    { name: 'description', content: 'Review your EMPIRIAL giveaway entries and tournament registrations.' },
    { property: 'og:title', content: 'EMPIRIAL — My Giveaway Entries' },
    { property: 'og:description', content: 'Review your EMPIRIAL giveaway entries and tournament registrations.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: () => <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>,
});
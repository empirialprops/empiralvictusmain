import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Page = lazy(() => import('@/components/content/giveaways/listing'));

export const Route = createFileRoute('/giveaways')({
  head: () => ({ meta: [
    { title: 'EMPIRIAL — Giveaways & Tournaments' },
    { name: 'description', content: 'Browse active EMPIRIAL giveaways, community rewards, scheduled draws and gaming tournaments.' },
    { property: 'og:title', content: 'EMPIRIAL — Giveaways & Tournaments' },
    { property: 'og:description', content: 'Browse active EMPIRIAL giveaways, community rewards, scheduled draws and gaming tournaments.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: () => <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>,
});
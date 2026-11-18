import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Page = lazy(() => import('@/components/content/admin/giveaways/list'));

export const Route = createFileRoute('/admin_/giveaways')({
  head: () => ({ meta: [
    { title: 'EMPIRIAL — Admin · Giveaways' },
    { name: 'description', content: 'Create, schedule and manage EMPIRIAL giveaways and gaming tournaments.' },
    { property: 'og:title', content: 'EMPIRIAL — Admin · Giveaways' },
    { property: 'og:description', content: 'Create, schedule and manage EMPIRIAL giveaways and gaming tournaments.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: () => <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>,
});
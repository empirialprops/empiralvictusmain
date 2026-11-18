import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Page = lazy(() => import('@/components/content/giveaways/detail'));

export const Route = createFileRoute('/giveaways_/$id')({
  head: () => ({ meta: [
    { title: 'EMPIRIAL — Giveaway Details' },
    { name: 'description', content: 'View giveaway details, entry requirements, prize information and winners on EMPIRIAL.' },
    { property: 'og:title', content: 'EMPIRIAL — Giveaway Details' },
    { property: 'og:description', content: 'View giveaway details, entry requirements, prize information and winners on EMPIRIAL.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: GiveawayDetailRoute,
});

function GiveawayDetailRoute() {
  const { id } = Route.useParams();
  return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page giveawayId={id} /></Suspense></ClientOnly>;
}
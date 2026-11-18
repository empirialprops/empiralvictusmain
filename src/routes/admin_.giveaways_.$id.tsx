import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Page = lazy(() => import('@/components/content/admin/giveaways/detail'));

export const Route = createFileRoute('/admin_/giveaways_/$id')({
  head: () => ({ meta: [
    { title: 'EMPIRIAL — Admin · Giveaway Management' },
    { name: 'description', content: 'Manage entries, verification reviews, scheduled spins and giveaway winners.' },
    { property: 'og:title', content: 'EMPIRIAL — Admin · Giveaway Management' },
    { property: 'og:description', content: 'Manage entries, verification reviews, scheduled spins and giveaway winners.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: GiveawayAdminDetailRoute,
});

function GiveawayAdminDetailRoute() {
  const { id } = Route.useParams();
  return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page giveawayId={id} /></Suspense></ClientOnly>;
}
import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/events/page'));
export const Route = createFileRoute('/events')({
 head: () => ({meta:[{title:'EMPIRIAL — Events'},{name:'description',content:'Discover trader events, bootcamps, giveaways and community activities.'},{property:'og:title',content:'EMPIRIAL — Events'},{property:'og:description',content:'Discover trader events, bootcamps, giveaways and community activities.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

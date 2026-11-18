import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/firms/page'));
export const Route = createFileRoute('/firms')({
 head: () => ({meta:[{title:'EMPIRIAL — Firms'},{name:'description',content:'Explore prop trading firms by platform, funding model, rules and trader ratings.'},{property:'og:title',content:'EMPIRIAL — Firms'},{property:'og:description',content:'Explore prop trading firms by platform, funding model, rules and trader ratings.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

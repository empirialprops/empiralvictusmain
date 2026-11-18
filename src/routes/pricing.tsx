import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/pricing/page'));
export const Route = createFileRoute('/pricing')({
 head: () => ({meta:[{title:'EMPIRIAL — Pricing'},{name:'description',content:'Review EMPIRIAL plans and pricing options for prop trading research.'},{property:'og:title',content:'EMPIRIAL — Pricing'},{property:'og:description',content:'Review EMPIRIAL plans and pricing options for prop trading research.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

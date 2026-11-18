import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/spreads/page'));
export const Route = createFileRoute('/admin_/spreads')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Spreads'},{name:'description',content:'Manage broker spread data and trading account comparisons.'},{property:'og:title',content:'EMPIRIAL — Admin · Spreads'},{property:'og:description',content:'Manage broker spread data and trading account comparisons.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

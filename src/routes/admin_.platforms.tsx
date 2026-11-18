import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/platforms/page'));
export const Route = createFileRoute('/admin_/platforms')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Platforms'},{name:'description',content:'Manage the trading platforms listed across prop firm profiles.'},{property:'og:title',content:'EMPIRIAL — Admin · Platforms'},{property:'og:description',content:'Manage the trading platforms listed across prop firm profiles.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

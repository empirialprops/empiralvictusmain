import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/market-ticker/page'));
export const Route = createFileRoute('/admin_/market-ticker')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Market Ticker'},{name:'description',content:'Manage market ticker symbols, values and display settings.'},{property:'og:title',content:'EMPIRIAL — Admin · Market Ticker'},{property:'og:description',content:'Manage market ticker symbols, values and display settings.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/deals/page'));
export const Route = createFileRoute('/admin_/deals')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Deals'},{name:'description',content:'Manage verified discount codes and promotional offers for listed prop firms.'},{property:'og:title',content:'EMPIRIAL — Admin · Deals'},{property:'og:description',content:'Manage verified discount codes and promotional offers for listed prop firms.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/awards/page'));
export const Route = createFileRoute('/admin_/awards')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Awards'},{name:'description',content:'Manage awards and recognition presented across the EMPIRIAL prop trading directory.'},{property:'og:title',content:'EMPIRIAL — Admin · Awards'},{property:'og:description',content:'Manage awards and recognition presented across the EMPIRIAL prop trading directory.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

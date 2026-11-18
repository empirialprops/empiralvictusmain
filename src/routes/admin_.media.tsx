import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/media/page'));
export const Route = createFileRoute('/admin_/media')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Media'},{name:'description',content:'Manage media and artwork used in EMPIRIAL content.'},{property:'og:title',content:'EMPIRIAL — Admin · Media'},{property:'og:description',content:'Manage media and artwork used in EMPIRIAL content.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/social/page'));
export const Route = createFileRoute('/admin_/social')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Social'},{name:'description',content:'Manage EMPIRIAL social accounts and community links.'},{property:'og:title',content:'EMPIRIAL — Admin · Social'},{property:'og:description',content:'Manage EMPIRIAL social accounts and community links.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/advertisements/page'));
export const Route = createFileRoute('/admin_/advertisements')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Advertisements'},{name:'description',content:'Manage EMPIRIAL advertising campaigns, placements, offers and promotional settings.'},{property:'og:title',content:'EMPIRIAL — Admin · Advertisements'},{property:'og:description',content:'Manage EMPIRIAL advertising campaigns, placements, offers and promotional settings.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/events/page'));
export const Route = createFileRoute('/admin_/events')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Events'},{name:'description',content:'Manage trader events, bootcamps, giveaways and registrations.'},{property:'og:title',content:'EMPIRIAL — Admin · Events'},{property:'og:description',content:'Manage trader events, bootcamps, giveaways and registrations.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

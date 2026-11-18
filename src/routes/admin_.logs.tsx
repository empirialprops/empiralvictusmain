import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/logs/page'));
export const Route = createFileRoute('/admin_/logs')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Logs'},{name:'description',content:'Review administrative activity records and change history.'},{property:'og:title',content:'EMPIRIAL — Admin · Logs'},{property:'og:description',content:'Review administrative activity records and change history.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

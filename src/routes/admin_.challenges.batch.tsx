import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/challenges/batch/page'));
export const Route = createFileRoute('/admin_/challenges/batch')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Challenges · Batch'},{name:'description',content:'Prepare and manage batches of prop trading challenges in the EMPIRIAL admin portal.'},{property:'og:title',content:'EMPIRIAL — Admin · Challenges · Batch'},{property:'og:description',content:'Prepare and manage batches of prop trading challenges in the EMPIRIAL admin portal.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

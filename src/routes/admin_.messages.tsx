import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/messages/page'));
export const Route = createFileRoute('/admin_/messages')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Messages'},{name:'description',content:'Review trader enquiries and support messages in the EMPIRIAL admin portal.'},{property:'og:title',content:'EMPIRIAL — Admin · Messages'},{property:'og:description',content:'Review trader enquiries and support messages in the EMPIRIAL admin portal.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

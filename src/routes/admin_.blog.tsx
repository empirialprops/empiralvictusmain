import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/blog/page'));
export const Route = createFileRoute('/admin_/blog')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Blog'},{name:'description',content:'Create and manage EMPIRIAL State Hall articles and trading research.'},{property:'og:title',content:'EMPIRIAL — Admin · Blog'},{property:'og:description',content:'Create and manage EMPIRIAL State Hall articles and trading research.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

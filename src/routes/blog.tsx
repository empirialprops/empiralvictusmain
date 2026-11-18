import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/blog/page'));
export const Route = createFileRoute('/blog')({
 head: () => ({meta:[{title:'EMPIRIAL — Blog'},{name:'description',content:'Read EMPIRIAL State Hall articles, trader research and prop trading guides.'},{property:'og:title',content:'EMPIRIAL — Blog'},{property:'og:description',content:'Read EMPIRIAL State Hall articles, trader research and prop trading guides.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

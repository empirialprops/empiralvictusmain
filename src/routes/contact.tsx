import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/contact/page'));
export const Route = createFileRoute('/contact')({
 head: () => ({meta:[{title:'EMPIRIAL — Contact'},{name:'description',content:'Contact EMPIRIAL for support, partnerships and trader enquiries.'},{property:'og:title',content:'EMPIRIAL — Contact'},{property:'og:description',content:'Contact EMPIRIAL for support, partnerships and trader enquiries.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/login/page'));
export const Route = createFileRoute('/admin_/login')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Login'},{name:'description',content:'Sign in to the EMPIRIAL administration portal.'},{property:'og:title',content:'EMPIRIAL — Admin · Login'},{property:'og:description',content:'Sign in to the EMPIRIAL administration portal.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/page'));
export const Route = createFileRoute('/admin')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin'},{name:'description',content:'Review EMPIRIAL administration tools for managing firms, offers, challenges and community content.'},{property:'og:title',content:'EMPIRIAL — Admin'},{property:'og:description',content:'Review EMPIRIAL administration tools for managing firms, offers, challenges and community content.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

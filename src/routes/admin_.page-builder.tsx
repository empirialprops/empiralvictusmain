import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/page-builder/page'));
export const Route = createFileRoute('/admin_/page-builder')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Page Builder'},{name:'description',content:'Manage page sections and homepage content for EMPIRIAL.'},{property:'og:title',content:'EMPIRIAL — Admin · Page Builder'},{property:'og:description',content:'Manage page sections and homepage content for EMPIRIAL.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

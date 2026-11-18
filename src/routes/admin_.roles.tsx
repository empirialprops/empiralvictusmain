import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/roles/page'));
export const Route = createFileRoute('/admin_/roles')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Roles'},{name:'description',content:'Manage staff roles and access levels for the EMPIRIAL administration portal.'},{property:'og:title',content:'EMPIRIAL — Admin · Roles'},{property:'og:description',content:'Manage staff roles and access levels for the EMPIRIAL administration portal.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

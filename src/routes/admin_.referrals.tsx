import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/referrals/page'));
export const Route = createFileRoute('/admin_/referrals')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Referrals'},{name:'description',content:'Review trader referrals, attribution and rewards.'},{property:'og:title',content:'EMPIRIAL — Admin · Referrals'},{property:'og:description',content:'Review trader referrals, attribution and rewards.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

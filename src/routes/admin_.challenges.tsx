import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/admin/challenges/page'));
export const Route = createFileRoute('/admin_/challenges')({
 head: () => ({meta:[{title:'EMPIRIAL — Admin · Challenges'},{name:'description',content:'Manage evaluation challenge listings, rules, prices and firm associations.'},{property:'og:title',content:'EMPIRIAL — Admin · Challenges'},{property:'og:description',content:'Manage evaluation challenge listings, rules, prices and firm associations.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

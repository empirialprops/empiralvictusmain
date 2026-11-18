import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/profile/page'));
export const Route = createFileRoute('/profile')({
 head: () => ({meta:[{title:'EMPIRIAL — Profile'},{name:'description',content:'View your EMPIRIAL trader profile, activity, referrals and rewards.'},{property:'og:title',content:'EMPIRIAL — Profile'},{property:'og:description',content:'View your EMPIRIAL trader profile, activity, referrals and rewards.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

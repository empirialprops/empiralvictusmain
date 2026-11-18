import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/deals/page'));
export const Route = createFileRoute('/deals')({
 head: () => ({meta:[{title:'EMPIRIAL — Deals'},{name:'description',content:'Browse verified prop firm discounts, coupon codes and limited-time offers.'},{property:'og:title',content:'EMPIRIAL — Deals'},{property:'og:description',content:'Browse verified prop firm discounts, coupon codes and limited-time offers.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

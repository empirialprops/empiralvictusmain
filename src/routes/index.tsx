import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/page'));
export const Route = createFileRoute('/')({
 head: () => ({meta:[{title:'EMPIRIAL — Compare Prop Trading Firms'},{name:'description',content:'Compare verified prop trading firms, funding challenges, trader reviews and current discount codes with EMPIRIAL.'},{property:'og:title',content:'EMPIRIAL — Compare Prop Trading Firms'},{property:'og:description',content:'Compare verified prop trading firms, funding challenges, trader reviews and current discount codes with EMPIRIAL.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/privacy-policy/page'));
export const Route = createFileRoute('/privacy-policy')({
 head: () => ({meta:[{title:'EMPIRIAL — Privacy Policy'},{name:'description',content:'Read how EMPIRIAL handles personal information, site data and privacy.'},{property:'og:title',content:'EMPIRIAL — Privacy Policy'},{property:'og:description',content:'Read how EMPIRIAL handles personal information, site data and privacy.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

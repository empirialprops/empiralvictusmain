import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/blog/[slug]/page'));
export const Route = createFileRoute('/blog_/$slug')({
 head: ({params}) => { const subject = Object.values(params).join(' ').replaceAll('-', ' '); const title = `EMPIRIAL — ${subject} Article`; const description = `Read ${subject} trading research and insights from EMPIRIAL State Hall.`; return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}; },
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page {...({params})} /></Suspense></ClientOnly>; }

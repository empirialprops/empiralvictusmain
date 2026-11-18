import { createFileRoute, ClientOnly } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
const Page = lazy(() => import('@/components/content/challenges/page'));
export const Route = createFileRoute('/challenges')({
 head: () => ({meta:[{title:'EMPIRIAL — Challenges'},{name:'description',content:'Compare prop trading evaluation challenges, account sizes, rules and fees.'},{property:'og:title',content:'EMPIRIAL — Challenges'},{property:'og:description',content:'Compare prop trading evaluation challenges, account sizes, rules and fees.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),
 component: ContentPage,
});
function ContentPage() { const params = Route.useParams(); return <ClientOnly fallback={<div className="min-h-screen bg-background" />}><Suspense fallback={<div className="min-h-screen bg-background" />}><Page /></Suspense></ClientOnly>; }

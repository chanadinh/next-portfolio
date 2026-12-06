'use client';
import SiteState from '../components/portfolio/SiteState';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <SiteState code="PAUSE" title="Something went wrong." message="This page couldn’t load. Try again, or go back to the homepage." reset={reset} error={error}  />;
}

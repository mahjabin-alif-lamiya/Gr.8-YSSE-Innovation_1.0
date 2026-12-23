"use client";
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <main className="container"><section className="card"><h1>Something went wrong</h1><button onClick={reset}>Try again</button></section></main>; }

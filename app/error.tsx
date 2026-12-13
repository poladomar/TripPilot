"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="shell page stack">
      <h1>Something went wrong</h1>
      <p>Try loading this page again.</p>
      <div>
        <button className="button primary" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}

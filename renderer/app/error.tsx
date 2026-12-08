'use client';

import Link from 'next/link';
import BrandMark from '../components/BrandMark';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="page">
      <div className="error-page" role="alert">
        <div className="db-loader-badge" aria-hidden>
          <BrandMark size={40} />
        </div>
        <h1>Something went wrong</h1>
        <p>
          {error?.message || 'An unexpected error occurred. Your saved work is safe.'}
        </p>
        <div className="error-page-actions">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/" className="btn">
            Back to Board
          </Link>
        </div>
      </div>
    </div>
  );
}

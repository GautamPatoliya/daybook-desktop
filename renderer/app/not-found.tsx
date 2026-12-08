import Link from 'next/link';
import BrandMark from '../components/BrandMark';

export default function NotFoundPage() {
  return (
    <div className="page">
      <div className="not-found-page">
        <div className="db-loader-badge" aria-hidden>
          <BrandMark size={40} />
        </div>
        <h1>Page not found</h1>
        <p>That address does not exist in Daybook. Check the link, or head back to your board.</p>
        <Link href="/" className="btn btn-primary">
          Back to Board
        </Link>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="eyebrow">404 - NOT FOUND</div>
      <h1>This page is not here.</h1>
      <p>The page may have moved, or the link may be incorrect.</p>
      <Link className="primary-button" to="/">
        Return to workspace
      </Link>
    </div>
  );
}

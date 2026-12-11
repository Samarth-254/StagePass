import { Link } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';

export function NotFoundPage() {
  return (
    <PageContainer className="py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-fuchsia-400">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white">
        Stage not found
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/events"
        className="mt-6 inline-flex items-center rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110"
      >
        Explore events
      </Link>
    </PageContainer>
  );
}

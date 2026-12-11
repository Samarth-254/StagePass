import { Link } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';

export function NotFoundPage() {
  return (
    <PageContainer className="py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-rose-600">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/events"
        className="mt-6 inline-flex items-center rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-rose-500"
      >
        Browse Events
      </Link>
    </PageContainer>
  );
}

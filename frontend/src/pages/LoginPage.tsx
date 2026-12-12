import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { authApi } from '../api/authApi';
import { ApiClientError } from '../api/httpClient';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { isAuthenticated, user, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedFrom = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    const target = user?.role === 'admin' ? '/admin' : requestedFrom || '/events';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as 'email' | 'password';
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    setIsSubmitting(true);
    try {
      const res = await authApi.login(parsed.data);
      login(res.token, res.user);
      showToast(`Welcome back, ${res.user.name}!`, 'success');
      const target = res.user.role === 'admin' ? '/admin' : requestedFrom || '/events';
      navigate(target, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center bg-white px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <p className="text-xs font-bold uppercase tracking-widest text-rose-600">
            Welcome back
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Sign in to StagePass
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Discover concerts, comedy, sports, and theatre across India.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
            />
            <Input
              label="Password"
              type="password"
              showPasswordToggle
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
            />
            <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to StagePass?{' '}
            <Link to="/register" className="font-semibold text-rose-600 hover:text-rose-500">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden flex-col justify-between bg-gradient-to-br from-rose-600 via-rose-500 to-amber-500 p-12 text-white lg:flex">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold backdrop-blur-xs">
          Live Experiences &middot; Instant Confirmation
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="font-display text-4xl font-extrabold leading-tight">
            Your front-row pass to every unforgettable night.
          </h2>
          <p className="text-base text-rose-50">
            Real-time seat availability, transparent pricing in INR, and instant ticket passes you
            can manage anytime.
          </p>
          <div className="grid grid-cols-3 gap-4 border-t border-white/20 pt-6">
            <div>
              <p className="font-display text-2xl font-extrabold">100%</p>
              <p className="text-xs text-rose-100">Verified seats</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold">Instant</p>
              <p className="text-xs text-rose-100">Digital pass</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold">Easy</p>
              <p className="text-xs text-rose-100">1-click cancel</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-rose-100/80">StagePass Ticketing Platform</p>
      </div>
    </div>
  );
}

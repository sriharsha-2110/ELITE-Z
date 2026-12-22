import { AlertCircle, ArrowRight, Lock, ShieldCheck, Smartphone, Laptop } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';

const ERROR_MESSAGES: Record<string, string> = {
  unauthorized_email:
    'This Google account is not authorized to access eliteZ. Please sign in with your configured personal Google account.',
  oauth_denied: 'Google sign-in was cancelled. Please try again to access your files.',
  invalid_state: 'Your sign-in session expired or could not be verified. Please try again.',
  email_unverified: 'Your Google email address must be verified before signing in.',
  not_configured:
    'Server environment variables are not configured yet. Add your Google OAuth credentials and ALLOWED_EMAIL in .env.local or Render Environment settings.',
  missing_token: 'Google did not return a valid access token. Please try signing in again.',
  oauth_failed: 'Unable to complete Google sign-in right now. Please try again.',
};

export function LoginPage() {
  const { isAuthenticated, isConfigured, isLoading } = useAuth();
  const [searchParams] = useSearchParams();

  const errorCode = searchParams.get('error') || '';
  const returnTo = searchParams.get('returnTo') || '/';

  if (!isLoading && isAuthenticated) {
    const safeTarget = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
    return <Navigate to={safeTarget} replace />;
  }

  const errorMessage =
    ERROR_MESSAGES[errorCode] ||
    (!isConfigured ? ERROR_MESSAGES.not_configured : '');

  const signInUrl = `/api/auth/google?returnTo=${encodeURIComponent(
    returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/'
  )}`;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-brand-bg px-4 py-12 text-white">
      {/* Ambient subtle purple glow */}
      <div
        className="pointer-events-none absolute top-1/4 left-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-primary/15 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-10 right-1/4 h-[300px] w-[300px] rounded-full bg-brand-secondary/10 blur-[100px]"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-3xl border border-brand-border bg-brand-surface/95 p-7 sm:p-9 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col items-center text-center">
          <Logo size="xl" showTagline />
          <p className="mt-5 text-sm text-brand-muted leading-relaxed">
            Private personal cloud space to move files seamlessly from WhatsApp on your phone to
            your laptop using Google Drive.
          </p>
        </div>

        {/* Visual transfer flow pill */}
        <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-brand-border bg-black/25 px-4 py-3 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Smartphone className="h-4 w-4 text-brand-primary" />
            WhatsApp
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-brand-primary" />
          <span className="font-bold tracking-tight text-white">
            elite<span className="text-brand-primary">Z</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-brand-primary" />
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Laptop className="h-4 w-4 text-brand-secondary" />
            Laptop
          </span>
        </div>

        {errorMessage && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300 leading-relaxed">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <a
          href={signInUrl}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary px-5 py-3.5 text-sm font-semibold text-white shadow-glow transition-all hover:opacity-95 active:scale-[0.99]"
        >
          <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.37-2.05 3.1v2.57h3.31c1.94-1.78 3.06-4.4 3.06-7.5 0-.72-.06-1.42-.18-2.1z"
              opacity=".9"
            />
            <path
              fill="currentColor"
              d="M12.17 22c2.77 0 5.1-.92 6.8-2.5l-3.31-2.57c-.92.62-2.1.99-3.49.99-2.68 0-4.96-1.81-5.77-4.25H2.98v2.66A10.22 10.22 0 0012.17 22z"
            />
            <path
              fill="currentColor"
              d="M6.4 13.67a6.12 6.12 0 010-3.34V7.67H2.98a10.22 10.22 0 000 8.66l3.42-2.66z"
              opacity=".85"
            />
            <path
              fill="currentColor"
              d="M12.17 6.08c1.51 0 2.86.52 3.93 1.54l2.94-2.94C17.27 2.99 14.94 2 12.17 2A10.22 10.22 0 002.98 7.67l3.42 2.66c.81-2.44 3.09-4.25 5.77-4.25z"
            />
          </svg>
          Continue with Google
        </a>

        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-brand-border pt-5 text-[11px] text-brand-muted">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-brand-primary shrink-0" />
            <span>Single-user allowlist</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Private Drive folder</span>
          </div>
        </div>
      </div>

      <p className="relative mt-6 text-center text-xs text-brand-muted/70">
        Uses minimum Google Drive scope (<code className="text-brand-muted">drive.file</code>) ·
        No tokens stored in localStorage
      </p>
    </div>
  );
}

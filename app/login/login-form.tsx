'use client';

import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  CircleAlert,
} from 'lucide-react';
import { backtestReward } from '@/lib/backtests';
import { createClient } from '@/lib/supabase/client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Mode = 'sign-in' | 'sign-up';

export function LoginForm({
  configured,
  initialError,
  setupPending,
}: {
  configured: boolean;
  initialError?: string;
  setupPending: boolean;
}) {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(initialError ?? '');
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const sending = useRef(false);
  useEffect(() => {
    try {
      document.documentElement.classList.toggle(
        'dark',
        localStorage.getItem('potato-journal-theme') !== 'light',
      );
    } catch {}
  }, []);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured || sending.current) return;
    sending.current = true;
    setLoading(true);
    setMessage('');
    setAwaitingConfirmation(false);

    try {
      const supabase = createClient();
      const result =
        mode === 'sign-in'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: `${window.location.origin}/auth/callback`,
              },
            });

      if (result.error) {
        setMessage(
          result.error.code === 'email_not_confirmed'
            ? 'Confirm your email before signing in.'
            : result.error.status === 429
              ? 'Too many attempts. Wait a moment and try again.'
              : mode === 'sign-in'
                ? 'Unable to sign in. Check your email and password, then try again.'
                : 'Unable to create your journal. Check the details and try again.',
        );
        return;
      }

      if (mode === 'sign-up' && !result.data.session) {
        setAwaitingConfirmation(true);
        setMessage('Check your inbox to confirm your account, then sign in.');
        return;
      }

      window.location.assign('/');
    } catch {
      setMessage('Could not connect. Check your connection and try again.');
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="login-layout min-h-dvh bg-background text-foreground">
      <div className="login-content">
        <section className="login-identity">
          <div className="flex items-center gap-2.5">
            <span className="relative block size-9 shrink-0 overflow-hidden rounded-md">
              <Image
                src="/potatojournal-logo.png"
                alt=""
                fill
                sizes="36px"
                className="object-contain"
                priority
              />
            </span>
            <span className="text-lg font-semibold">Potato Journal</span>
          </div>
          <div className="login-context">
            <div className="market-context inline-flex">
              <span>GBPUSD</span>
              <span>London session</span>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight">
              Trade review and backtesting
            </p>
            <dl className="login-strategies">
              {(['5m', '15m'] as const).map((timeframe) => (
                <div key={timeframe}>
                  <dt>{timeframe} strategy</dt>
                  <dd>
                    <span className="text-profit">
                      +{backtestReward(timeframe)}R
                    </span>
                    <span className="text-muted-foreground"> / </span>
                    <span className="text-destructive">−1R</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section
          className="surface login-panel w-full"
          aria-labelledby="login-heading"
        >
          <div className="mb-6">
            <h1
              id="login-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              {mode === 'sign-in' ? 'Sign in' : 'Create your journal'}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === 'sign-in'
                ? 'Open your GBPUSD journal'
                : 'Create an account to track your GBPUSD trades'}
            </p>
          </div>
          {!configured && (
            <Alert className="mb-4 border-border bg-muted">
              <LockKeyhole className="size-4" />
              <AlertDescription>
                {setupPending
                  ? 'Journal setup is still in progress.'
                  : 'Sign-in is temporarily unavailable.'}
              </AlertDescription>
            </Alert>
          )}

          {message && (
            <Alert
              className="mb-4"
              role={awaitingConfirmation ? 'status' : 'alert'}
              variant={awaitingConfirmation ? 'default' : 'destructive'}
            >
              {awaitingConfirmation ? (
                <Check aria-hidden="true" />
              ) : (
                <CircleAlert aria-hidden="true" />
              )}
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-10 rounded-lg"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={!configured || loading}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {mode === 'sign-up' && (
                  <span className="text-xs text-muted-foreground">
                    Minimum 8 characters
                  </span>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'sign-in' ? 'current-password' : 'new-password'
                  }
                  minLength={mode === 'sign-up' ? 8 : undefined}
                  className="h-10 rounded-lg pr-12"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={!configured || loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              className="h-10 w-full font-medium"
              disabled={!configured || loading}
            >
              {loading
                ? 'Connecting…'
                : mode === 'sign-in'
                  ? 'Sign in'
                  : 'Create account'}
              {!loading && <ArrowRight className="size-4" />}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {mode === 'sign-in'
              ? 'New to Potato Journal?'
              : 'Already trading here?'}{' '}
            <button
              type="button"
              className="font-semibold text-primary hover:underline"
              onClick={() => {
                setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
                setMessage('');
              }}
            >
              {mode === 'sign-in' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </section>
      </div>
    </main>
  );
}

'use client';

import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  BarChart3,
  Check,
  Eye,
  EyeOff,
  Activity,
  LockKeyhole,
  CalendarDays,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  applyWorkspaceTheme,
  resolveWorkspaceTheme,
  workspaceThemeKey,
} from '@/lib/workspace-theme';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Mode = 'sign-in' | 'sign-up' | 'reset-password' | 'update-password';

const formCopy = {
  'sign-in': {
    heading: 'Welcome back',
    description: 'Sign in to review your trades and backtests.',
    submit: 'Sign in',
    pending: 'Signing in…',
  },
  'sign-up': {
    heading: 'Create your journal',
    description: 'Create an account to start tracking your GBPUSD trades.',
    submit: 'Create account',
    pending: 'Creating account…',
  },
  'reset-password': {
    heading: 'Reset your password',
    description:
      'Enter the email you use for Potato Journal. Open the reset link in this same browser.',
    submit: 'Send reset link',
    pending: 'Sending…',
  },
  'update-password': {
    heading: 'Set a new password',
    description: 'Choose a new password for your existing journal account.',
    submit: 'Save new password',
    pending: 'Saving…',
  },
};

export function LoginForm({
  configured,
  initialMode = 'sign-in',
  initialError,
  setupPending = false,
}: {
  configured: boolean;
  initialMode?: Mode;
  initialError?: string;
  setupPending?: boolean;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(initialError ?? '');
  const sending = useRef(false);
  const copy = formCopy[mode];
  const isResetRequest = mode === 'reset-password';
  const isPasswordUpdate = mode === 'update-password';
  useEffect(() => {
    try {
      applyWorkspaceTheme(
        resolveWorkspaceTheme(localStorage.getItem(workspaceThemeKey)),
      );
    } catch {}
  }, []);

  const changeMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setMessage('');
  };

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured || sending.current) return;
    if (isPasswordUpdate && password !== confirmPassword) {
      setMessage('The passwords do not match.');
      return;
    }
    sending.current = true;
    setLoading(true);
    setMessage('');

    try {
      const supabase = createClient();
      if (isResetRequest) {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback`,
          },
        );
        setMessage(
          error?.status === 429
            ? 'Too many requests. Wait a moment before trying again.'
            : error
              ? 'Could not send a reset link. Try again in a few minutes.'
              : 'If an account exists for that email, check your inbox for a reset link.',
        );
        return;
      }

      if (isPasswordUpdate) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setMessage(
            error.code === 'same_password'
              ? 'Choose a password you haven’t used for this account.'
              : error.code === 'weak_password'
                ? 'Choose a stronger password and try again.'
                : 'Could not save your password. Try again or request a new reset link.',
          );
          return;
        }
        window.location.replace('/');
        return;
      }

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
    <main className="app-canvas grid min-h-screen bg-background text-foreground lg:grid-cols-[1.08fr_.92fr]">
      <section className="login-brand relative hidden overflow-hidden border-r border-border p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="relative flex items-center gap-3">
          <span className="relative block size-12 shrink-0 overflow-hidden rounded-2xl shadow-[0_14px_40px_rgba(58,134,255,.3)]">
            <Image
              src="/potatojournal-logo.png"
              alt=""
              fill
              sizes="48px"
              className="object-contain"
              aria-hidden="true"
              priority
            />
          </span>
          <div>
            <p className="font-semibold">Potato Journal</p>
            <p className="text-[10px] uppercase tracking-[.22em] text-muted-foreground">
              GBPUSD trading journal
            </p>
          </div>
        </div>

        <div className="relative max-w-2xl">
          <p className="mb-4 font-mono text-xs tracking-widest text-primary">
            GBPUSD / LONDON SESSION
          </p>
          <p className="max-w-xl text-5xl font-semibold leading-[1.04] tracking-[-.05em] xl:text-6xl">
            Review your trades. Compare your strategies.
          </p>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground">
            Track live execution alongside your 5m and 15m backtests, with
            charts, notes, and calendar views in one workspace.
          </p>
          <div className="mt-10 grid max-w-xl grid-cols-3 gap-3">
            {[
              { Icon: Activity, label: 'Live journal' },
              { Icon: CalendarDays, label: 'Trade calendar' },
              { Icon: BarChart3, label: 'Backtesting' },
            ].map(({ Icon, label }) => (
              <div
                key={label}
                className="rounded-2xl border border-border bg-card/60 p-4 backdrop-blur"
              >
                <Icon className="mb-4 size-5 text-primary" />
                <p className="text-xs font-medium">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-muted-foreground">
          Private journal
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="surface w-full max-w-[460px] p-5 sm:p-8">
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <span className="relative block size-11 shrink-0 overflow-hidden rounded-xl">
              <Image
                src="/potatojournal-logo.png"
                alt=""
                fill
                sizes="44px"
                className="object-contain"
                aria-hidden="true"
                priority
              />
            </span>
            <span className="font-semibold">Potato Journal</span>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-semibold tracking-[-.035em]">
              {copy.heading}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {copy.description}
            </p>
          </div>

          {!configured && (
            <Alert className="mb-5 border-secondary/35 bg-secondary/10">
              <LockKeyhole className="size-4" />
              <AlertDescription>
                {setupPending
                  ? 'Supabase is ready in the codebase and waiting for the project connection.'
                  : 'Authentication is temporarily unavailable while Supabase is connected.'}
              </AlertDescription>
            </Alert>
          )}

          {message && (
            <Alert className="mb-5 border-primary/30 bg-primary/8">
              <Check className="size-4" />
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={submit} className="space-y-5">
            {!isPasswordUpdate && (
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="h-12 rounded-xl bg-card"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={!configured || loading}
                />
              </div>
            )}
            {!isResetRequest && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">
                    {isPasswordUpdate ? 'New password' : 'Password'}
                  </Label>
                  {mode === 'sign-in' ? (
                    <button
                      type="button"
                      onClick={() => changeMode('reset-password')}
                      disabled={loading}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  ) : (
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
                    minLength={mode === 'sign-in' ? undefined : 8}
                    className="h-12 rounded-xl bg-card pr-12"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    disabled={!configured || loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
            {isPasswordUpdate && (
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  className="h-12 rounded-xl bg-card"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            )}
            <Button
              type="submit"
              className="h-12 w-full rounded-xl font-semibold"
              disabled={!configured || loading}
            >
              {loading ? copy.pending : copy.submit}
              {!loading && <ArrowRight className="size-4" />}
            </Button>
          </form>

          {!isPasswordUpdate && (
            <p className="mt-8 text-center text-sm text-muted-foreground">
              {mode === 'sign-in'
                ? 'New to Potato Journal?'
                : mode === 'sign-up'
                  ? 'Already trading here?'
                  : ''}{' '}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                disabled={loading}
                onClick={() =>
                  changeMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
                }
              >
                {mode === 'sign-in' ? 'Create an account' : 'Back to sign in'}
              </button>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

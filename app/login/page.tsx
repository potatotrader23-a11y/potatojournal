import { redirect } from 'next/navigation';
import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; setup?: string; mode?: string }>;
}) {
  const query = await searchParams;
  const configured = hasSupabaseEnvironment();
  const updatingPassword = query.mode === 'update-password';
  const requestingReset = query.mode === 'reset-password' || updatingPassword;

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && !updatingPassword) redirect('/');
    if (user) {
      return <LoginForm configured initialMode="update-password" />;
    }
  }

  return (
    <LoginForm
      configured={configured}
      initialMode={requestingReset ? 'reset-password' : 'sign-in'}
      initialError={
        updatingPassword
          ? 'Your reset session has expired. Request a new link to continue.'
          : query.error
      }
      setupPending={query.setup === '1'}
    />
  );
}

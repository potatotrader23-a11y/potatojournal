import { NextResponse } from 'next/server';
import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');

  if (code && hasSupabaseEnvironment()) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.session) {
      // The installed SDK returns the PKCE flow type with a successful exchange.
      const recovering =
        'redirectType' in data && data.redirectType === 'recovery';
      const destination = recovering ? '/login?mode=update-password' : '/';
      return NextResponse.redirect(new URL(destination, url.origin));
    }
  }

  const login = new URL('/login', url.origin);
  login.searchParams.set(
    'error',
    'This link could not be opened. For a password reset, request a new link and open it in the same browser.',
  );
  return NextResponse.redirect(login);
}

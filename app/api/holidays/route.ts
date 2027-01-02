import { readHolidays, savedHolidays } from '@/lib/session';

/**
 * UK bank holidays from the government's own list, asked for once a day. If
 * that fails, the copy that comes with the app is used. Nothing here is
 * private, so it needs no sign-in.
 */
export async function GET() {
  let holidays = null;
  try {
    const response = await fetch('https://www.gov.uk/bank-holidays.json', {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) holidays = readHolidays(await response.json());
  } catch {
    // The saved copy below is good until the end of 2029.
  }
  return Response.json(
    {
      source: holidays ? 'gov.uk' : 'saved',
      holidays: holidays ?? savedHolidays,
    },
    {
      headers: {
        'Cache-Control': 'private, max-age=' + (holidays ? 21_600 : 300),
      },
    },
  );
}

import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // This pattern has better compatibility with Next.js 15
  matcher: ['/((?!api|_next|_vercel\\..*).*)'],
};

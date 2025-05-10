import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  matcher: [
    // Match all pathnames except for
    // - /api, /_next, /_vercel (system routes)
    // - all files in public directory
    // - routes in (non-translated) directory
    '/((?!api|_next|_vercel|assets|about|blog|favicon|images|svg|terms-of-service|privacy-policy|refund-policy).*)',
  ],
};

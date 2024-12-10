import { locales } from '@web/src/i18n';
import { localePrefix } from '@web/src/utls/navigation';
import createMiddleware from 'next-intl/middleware';

export default createMiddleware({
    locales,
    localePrefix,
    defaultLocale: 'en',
});

export const config = {
    matcher: [
        '/((?!_next)(?=[^.]*$)(?!favicon.ico)(?!favicon.png)(?!sw)(?!en)(?!fr)(?!es)(?!de)(?!ru)(?!pt)(?!ar)(?!sitemap)(?!robot)(?!api)(?!about)(?!blog)(?!login-redirect)(?!reset-password)(?!verify-email)(?!legal)(?!stripe)(?!admin)(?!monitoring).*)',
    ],
};

// eslint-disable-next-line import/no-extraneous-dependencies
import { type AppRouter } from '@api/src/trpc/trpc.router';
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import { getCookie } from 'cookies-next';
import superjson from 'superjson';

export const trpcClient = createTRPCProxyClient<AppRouter>({
  transformer: superjson,
  links: [
    httpBatchLink({
      url: `${process.env.NEXT_PUBLIC_API_URL}/trpc`,
      headers() {
        const bloxswaps = getCookie('bloxswaps');
        if (!bloxswaps) return {};
        const json = JSON.parse(bloxswaps.toString());
        return {
          Authorization: `Bearer ${json?.accessToken ?? ''}`,
        };
      },
    }),
  ],
});

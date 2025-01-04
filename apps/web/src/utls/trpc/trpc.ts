import { AppRouter } from '@repo/trpc/src/server';
import { QueryClient } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import { createTRPCReact, CreateTRPCReact } from '@trpc/react-query';
import { getCookie } from 'cookies-next';

export const trpc: CreateTRPCReact<AppRouter, unknown, null> = createTRPCReact<AppRouter>();

export const queryClient = new QueryClient();

export const trpcClient = trpc.createClient({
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

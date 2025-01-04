'use client';

import { AppRouter } from '@repo/trpc/router';
import { QueryClient } from '@tanstack/react-query';
import { CreateTRPCReact, createTRPCReact, httpBatchLink } from '@trpc/react-query';
import { getCookie } from 'cookies-next';

export const trpc: CreateTRPCReact<AppRouter, unknown, null> = createTRPCReact<AppRouter>();

export const queryClient = new QueryClient();

export const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: `${process.env.NEXT_PUBLIC_API_URL}/trpc`,
      headers() {
        const bloxswaps = getCookie('bloxswaps');

        if (!bloxswaps) {
          return {};
        }

        try {
          const json = JSON.parse(bloxswaps.toString());
          const headers = {
            Authorization: `Bearer ${json?.accessToken ?? ''}`,
          };
          return headers;
        } catch (e) {
          return {};
        }
      },
    }),
  ],
});

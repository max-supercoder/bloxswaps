// eslint-disable-next-line import/no-extraneous-dependencies
import { AppRouter } from '@api/src/trpc/trpc.router';
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import { getCookie } from 'cookies-next';

const trpc = createTRPCProxyClient<AppRouter>({
    links: [
        httpBatchLink({
            url: `${process.env.NEXT_PUBLIC_API_URL}/trpc`,

            headers() {
                const bloxswaps = getCookie('bloxswaps');
                if (bloxswaps) {
                    const json = JSON.parse(bloxswaps?.toString());
                    return {
                        Authorization: `Bearer ${json.accessToken ?? ''}`
                    };
                }
                return {};
            }
        })
    ]
});

export default trpc;

import { AppRouter } from '@api/src/trpc/trpc.router';
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import { cookies } from 'next/headers';

const trpcServer = createTRPCProxyClient<AppRouter>({
    links: [
        httpBatchLink({
            url: `${process.env.NEXT_PUBLIC_API_URL}/trpc`,

            headers() {
                const bloxswaps = cookies().get('bloxswaps');

                if (bloxswaps) {
                    const json = JSON.parse(bloxswaps?.value.toString());
                    return {
                        Authorization: `Bearer ${json.accessToken ?? ''}`
                    };
                }
                return {};
            }
        })
    ]
});

export default trpcServer;

import { AppRouter } from '@api/src/trpc/@generated/server';
import { createTRPCReact } from '@trpc/react-query';

export const trpc = createTRPCReact<AppRouter>();

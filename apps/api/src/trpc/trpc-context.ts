import { JwtService } from '@nestjs/jwt';
import { inferAsyncReturnType } from '@trpc/server';
import * as trpcExpress from '@trpc/server/adapters/express';
import { AppConfig } from '@api/src/app.config';

export async function createTRPCContext({ req, res }: trpcExpress.CreateExpressContextOptions) {
    // Creating context based on the request object
    // Will be available as `ctx` in all resolvers
    const unProtectedRoutes = [
        '/auth/login',
        '/auth/verify-email',
        '/auth/forgot-password',
        '/auth/reset-password',
    ];
    const getUserFromHeader = async () => {
        if (unProtectedRoutes.includes(req.path)) {
            return { authorized: true, message: 'Authorization not required' };
        }
        if (req.headers.authorization) {
            const token = req.headers.authorization.split('Bearer ')[1];
            if (!token) {
                return {
                    authorized: false,
                    message: 'Please provide an access token'
                };
            }
            const jwtService = new JwtService({
                secret: AppConfig.get('JWT_ACCESS_TOKEN_SECRET')
            });
            const isVerified = jwtService.verify(token, {
                secret: AppConfig.get('JWT_ACCESS_TOKEN_SECRET')
            });
            if (!isVerified) {
                return { authorized: false, message: 'Malformed token' };
            }
            const decodedUser: any = jwtService.decode(token);
            return {
                authorized: true,
                message: 'Authorized',
                id: decodedUser.id,
                rank: decodedUser.rank
            };
        }
        return {
            authorized: false,
            message: 'No authentication header found'
        };
    };
    try {
        const response = await getUserFromHeader();
        return {
            authorized: response.authorized,
            user: response.authorized ? { id: response.id, rank: response.rank } : null,
            message: response.message,
            getCookie: (name: string) => (req?.cookies ? req?.cookies[name] : ''),
            setCookie: res.cookie
        };
    } catch (e) {
        return {
            authorized: false,
            user: null,
            message: 'Something went wrong',
            getCookie: (name: string) => (req?.cookies ? req?.cookies[name] : ''),
            setCookie: res.cookie
        };
    }
}
export type Context = inferAsyncReturnType<typeof createTRPCContext>;

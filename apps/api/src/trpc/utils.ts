import { HttpException } from '@nestjs/common';
import { TRPCError } from '@trpc/server';

export const TRPC_ERROR_CODES_BY_KEY = {
    /**
     * Invalid JSON was received by the server.
     * An error occurred on the server while parsing the JSON text.
     */
    PARSE_ERROR: -32700,
    /**
     * The JSON sent is not a valid Request object.
     */
    BAD_REQUEST: -32600, // 400

    // Internal JSON-RPC error
    INTERNAL_SERVER_ERROR: -32603,
    NOT_IMPLEMENTED: -32603,

    // Implementation specific errors
    UNAUTHORIZED: -32001, // 401
    FORBIDDEN: -32003, // 403
    NOT_FOUND: -32004, // 404
    METHOD_NOT_SUPPORTED: -32005, // 405
    TIMEOUT: -32008, // 408
    CONFLICT: -32009, // 409
    PRECONDITION_FAILED: -32012, // 412
    PAYLOAD_TOO_LARGE: -32013, // 413
    UNPROCESSABLE_CONTENT: -32022, // 422
    TOO_MANY_REQUESTS: -32029, // 429
    CLIENT_CLOSED_REQUEST: -32099 // 499
} as const;

type TRPCErrorCodeKey = keyof typeof TRPC_ERROR_CODES_BY_KEY;

const getTrpcErrorFromCode: Map<number, TRPCErrorCodeKey> = new Map([
    [401, 'UNAUTHORIZED'],
    [402, 'BAD_REQUEST'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [408, 'TIMEOUT'],
    [409, 'CONFLICT'],
    [412, 'PRECONDITION_FAILED'],
    [413, 'PAYLOAD_TOO_LARGE'],
    [405, 'METHOD_NOT_SUPPORTED'],
    [422, 'UNPROCESSABLE_CONTENT'],
    [429, 'TOO_MANY_REQUESTS'],
    [499, 'CLIENT_CLOSED_REQUEST'],
    [500, 'INTERNAL_SERVER_ERROR'],
    [501, 'PARSE_ERROR']
]);

const trpcErrorHandler = (e: any) => {
    console.error(`[TRPC Error Handler] [${new Date()}] - ${e}`);
    if (e instanceof HttpException) {
        throw new TRPCError({
            code: getTrpcErrorFromCode.get(e.getStatus()) ?? 'INTERNAL_SERVER_ERROR',
            message: e.message,
            cause: e
        });
    } else {
        throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Something went wrong!',
            cause: e
        });
    }
};

export { trpcErrorHandler };

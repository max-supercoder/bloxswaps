export async function errorChecker(error: any) {
    if ('message' in error) {
        if (error.message === 'jwt malformed') {
            error.message =
                'Invalid invite token! Please contact Support if you believe this is a mistake!';
        } else if (error.message.includes('connect ECONNREFUSED')) {
            error.message =
                'Failed to register your account. Please contact Support to help resolve this issue!';
        } else {
            console.log(error);
        }
    }

    return error;
}

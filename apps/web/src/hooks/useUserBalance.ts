import { apiService } from '@web/src/lib/api';
import { useAuthStore } from '@web/src/stores/auth';
import { useCallback } from 'react';
import { hasAuthCookie } from '../app/actions';

export const useUserBalance = () => {
  const { setUser } = useAuthStore();

  // Function to update user balance - memoized
  const updateUserBalance = useCallback(
    async (returnBalance = false) => {
      try {
        // Parallel fetch
        const hasCookie = await hasAuthCookie();
        const [sessionData, userBalance] = await Promise.all([
          hasCookie ? apiService.auth.getSession() : Promise.resolve(null),
          apiService.user.getBalance(),
        ]);

        if (sessionData?.user && userBalance !== undefined) {
          // Check userBalance existence
          setUser({
            ...sessionData.user, // Spread existing user data
            siteBalance: userBalance, // Update balance
          });
          return returnBalance ? userBalance : undefined;
        } else {
          console.warn('Failed to update balance: Missing session data or user balance.');
          return returnBalance ? null : undefined;
        }
      } catch (error) {
        console.error('Failed to update user balance:', error);
        return returnBalance ? null : undefined;
      }
    },
    [setUser]
  );

  return { updateUserBalance };
};

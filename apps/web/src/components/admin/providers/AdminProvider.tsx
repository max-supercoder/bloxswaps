'use client';

import { createContext, type ReactNode, useContext } from 'react';
import { useAdminApi } from '../hooks/useAdminApi';
import { useAdminState } from '../hooks/useAdminState';
import type { AdminApiService, AdminError, LoadingState, UseAdminStateReturn } from '../types';

interface AdminContextValue extends UseAdminStateReturn {
  // Additional API properties
  api: AdminApiService;
  isLoading: LoadingState;
  error: AdminError | null;
  clearError: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

interface AdminProviderProps {
  children: ReactNode;
}

/**
 * Admin Provider Component
 *
 * Provides admin state, API methods, and operations to child components
 * through React Context. This eliminates prop drilling and centralizes
 * admin-related functionality.
 */
export function AdminProvider({ children }: AdminProviderProps) {
  const adminState = useAdminState();
  const { api, clearError } = useAdminApi({
    setIsLoading: adminState.setIsLoading,
    setError: adminState.setError,
  });

  const contextValue: AdminContextValue = {
    ...adminState,
    api,
    clearError,
  };

  return <AdminContext.Provider value={contextValue}>{children}</AdminContext.Provider>;
}

/**
 * Hook to access admin context
 *
 * @throws Error if used outside of AdminProvider
 */
export function useAdminContext(): AdminContextValue {
  const context = useContext(AdminContext);

  if (!context) {
    throw new Error('useAdminContext must be used within an AdminProvider');
  }

  return context;
}

// Main admin components
export { default as AdminClient } from '@web/src/app/[locale]/(protected)/admin/client';

// Layout components
export {
  AdminAlert,
  AdminBreadcrumb,
  default as AdminHeader,
  AdminPageTitle,
  AdminStatsCard,
} from './layout/AdminHeader';
export {
  AdminCard,
  AdminContentWrapper,
  default as AdminLayout,
  AdminSection,
} from './layout/AdminLayout';

// Content management
export { default as AdminContentRenderer } from './content/AdminContentRenderer';

// Error handling
export {
  AdminErrorBoundary,
  AdminErrorFallback,
  AdminNetworkError,
  AdminNotFoundError,
  withAdminErrorBoundary,
} from './error/AdminErrorBoundary';

// Loading states

// Hooks
export { useAdminApi } from './hooks/useAdminApi';
export { useAdminOperations } from './hooks/useAdminOperations';
export { useAdminState, useLoadingState, useMobileMenu, useSidebar } from './hooks/useAdminState';

// Services
export {
  AdminApiError,
  adminApiService,
  createAdminApiService,
  getErrorCode,
  getErrorMessage,
  isAdminApiError,
} from './services/adminApiService';

// Constants and configuration
export * from './constants';

// Types
export * from './types';

// Existing components (for backward compatibility)
export { default as Sidebar } from './Sidebar';
export { default as BotManagement } from './system/BotManagement';
export { default as TabNavigation } from './TabNavigation';
export { default as RecentTrades } from './trades/RecentTrades';
export { default as UserTrades } from './trades/UserTrades';
export { default as BalanceManagement } from './users/BalanceManagement';

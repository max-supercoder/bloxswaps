"use client";

import { useRouter } from "@web/src/i18n/navigation";
import { useEffect } from "react";

import AdminContent from "@web/src/components/admin/content/AdminContent";
import { AdminErrorBoundary } from "@web/src/components/admin/error/AdminErrorBoundary";
import AdminHeader from "@web/src/components/admin/layout/AdminHeader";
import AdminLayout, {
  AdminContentWrapper,
  AdminSection,
} from "@web/src/components/admin/layout/AdminLayout";
import { AdminProvider, useAdminContext } from "@web/src/components/admin/providers/AdminProvider";

import { DEFAULT_VALUES, MAIN_NAVIGATION_ITEMS } from "@web/src/components/admin/constants";
import { MainTab } from "@web/src/components/admin/types";
import { useAuthStore } from "@web/src/stores/auth";

// Re-export type for backward compatibility
export type { TradeWithItemDetails } from "@web/src/lib/api/admin";

/**
 * Admin Client Component
 *
 * A clean, focused component that handles authentication and provides
 * the admin interface through a provider pattern.
 */
export default function AdminClient() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  // Authentication guard with proper hydration handling
  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkAuth = () => {
      if (!isAuthenticated || !user?.roles?.includes("ADMIN")) {
        router.push("/trade");
      }
    };

    // Small delay to ensure auth state is properly hydrated
    const timer = setTimeout(checkAuth, DEFAULT_VALUES.AUTH_CHECK_DELAY);
    return () => clearTimeout(timer);
  }, [isAuthenticated, user, router]);

  // Don't render admin interface if not authenticated
  if (!isAuthenticated || !user?.roles?.includes("ADMIN")) {
    return null;
  }

  return (
    <AdminErrorBoundary>
      <AdminProvider>
        <AdminInterface />
      </AdminProvider>
    </AdminErrorBoundary>
  );
}

/**
 * Admin Interface Component
 *
 * Separated interface component that uses the admin context.
 * This separation allows for cleaner testing and better separation of concerns.
 */
function AdminInterface() {
  const {
    activeMainTab,
    mobileMenuOpen,
    sidebarCollapsed,
    setActiveMainTab,
    setMobileMenuOpen,
    setSidebarCollapsed,
  } = useAdminContext();

  const handleTabChange = (tab: MainTab) => {
    setActiveMainTab(tab);
  };

  return (
    <AdminLayout
      activeTab={activeMainTab}
      mobileMenuOpen={mobileMenuOpen}
      navigationItems={MAIN_NAVIGATION_ITEMS}
      sidebarCollapsed={sidebarCollapsed}
      onTabChange={handleTabChange}
      onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
      onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
    >
      <AdminContentWrapper>
        <AdminHeader activeTab={activeMainTab} navigationItems={MAIN_NAVIGATION_ITEMS} />
        <AdminSection>
          <AdminContent />
        </AdminSection>
      </AdminContentWrapper>
    </AdminLayout>
  );
}

"use client";

import type { Role } from "@bloxswaps/database";
import { cn } from "@heroui/react";
import { ListIcon, XIcon } from "@phosphor-icons/react";
import { useAdminStore } from "@web/src/stores/admin";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import {
  MAIN_NAVIGATION_ITEMS,
  MOBILE_BUTTON_CONFIG,
  Z_INDEX,
} from "../constants";
import { filterByRoles } from "../permissions";
import { adminRoute } from "../routes";
import Sidebar from "../Sidebar";
import type { MainTab } from "../types";
import AdminHeader from "./AdminHeader";

export default function AdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isInitialized } = useAuthStore();
  const {
    sidebarCollapsed,
    mobileMenuOpen,
    toggleSidebar,
    toggleMobileMenu,
    setMobileMenuOpen,
  } = useAdminStore();
  const router = useRouter();
  const pathname = usePathname();
  const constraintsRef = useRef<HTMLDivElement>(null);
  const userRoles = (user?.roles || []) as Role[];
  const navigationItems = useMemo(
    () => filterByRoles(MAIN_NAVIGATION_ITEMS, userRoles),
    [userRoles],
  );

  // Access follows the navigation config rather than a second hardcoded role list. An EDITOR
  // has no Trades or Users but does own the CMS sections, and the old check locked them out.
  const hasPanelAccess = navigationItems.length > 0;

  // Client-side auth guard. It waits for the store to finish resolving the session rather than
  // guessing at a delay: the store persists to sessionStorage, so a newly opened tab always starts
  // unauthenticated and has to re-fetch /auth/session. A fixed timer raced that fetch and ejected
  // signed-in admins who opened an admin URL in a new tab. The server layout is the real gate.
  useEffect(() => {
    if (!isInitialized) return;
    // Not an admin path, and locale-less like the rest — same reason it needs the cast.
    if (!isAuthenticated || !hasPanelAccess) router.push("/trade-mm2" as Route);
  }, [isInitialized, isAuthenticated, hasPanelAccess, router]);

  // Close mobile menu on resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768 && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  // Active tab is the segment directly after /admin, so nested routes such as
  // /admin/blog/<postId> still resolve to "blog" instead of treating the id as
  // an unknown tab and redirecting away.
  const pathSegments = pathname.split("/").filter(Boolean);
  const adminIndex = pathSegments.indexOf("admin");
  const requestedTab = pathSegments[adminIndex + 1] || "users";
  const activeTab =
    navigationItems.find((item) => item.key === requestedTab)?.key ||
    navigationItems[0]?.key ||
    requestedTab;

  // Redirect to the first allowed section when the requested one isn't permitted. `navigationItems`
  // is memoised on the user's roles, so it is the honest dependency — the previous list named
  // `navigationItems.some` (Array.prototype.some, a constant) and `router.replace`, neither of which
  // changes when the thing this effect reads does.
  useEffect(() => {
    const fallback = navigationItems[0];
    if (!fallback) return;
    if (navigationItems.some((item) => item.key === requestedTab)) return;

    router.replace(adminRoute(`/admin/${fallback.key}`));
  }, [navigationItems, requestedTab, router]);

  if (!isAuthenticated || !hasPanelAccess) {
    return null;
  }

  const handleTabChange = (tab: string) => {
    router.push(adminRoute(`/admin/${tab}`));
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  };

  const buttonStyles = {
    width: MOBILE_BUTTON_CONFIG.SIZE,
    height: MOBILE_BUTTON_CONFIG.SIZE,
    borderRadius: MOBILE_BUTTON_CONFIG.BORDER_RADIUS,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxShadow: MOBILE_BUTTON_CONFIG.SHADOW,
    pointerEvents: "auto" as const,
    position: "absolute" as const,
    top: MOBILE_BUTTON_CONFIG.POSITION.TOP,
    right: MOBILE_BUTTON_CONFIG.POSITION.RIGHT,
  };

  return (
    <div dir="ltr" className="min-h-screen bg-background">
      <div className="flex flex-col md:flex-row min-h-screen bg-background overflow-hidden">
        {/* Floating draggable button for mobile */}
        <motion.div
          ref={constraintsRef}
          className="h-3/4 w-screen fixed mt-16 z-10 md:hidden pointer-events-none"
          style={{ zIndex: Z_INDEX.MOBILE_BUTTON_CONTAINER }}
        >
          <motion.div
            drag
            className="bg-btn-grad border-2 border-accent"
            dragConstraints={constraintsRef}
            dragElastic={0.1}
            style={buttonStyles}
            onClick={toggleMobileMenu}
          >
            {mobileMenuOpen ? (
              <XIcon color="#fff" size={24} />
            ) : (
              <ListIcon color="#fff" size={24} />
            )}
          </motion.div>
        </motion.div>

        {/* Mobile menu overlay */}
        {mobileMenuOpen && (
          <button
            className="md:hidden fixed inset-0 bg-black/50 z-40"
            style={{ zIndex: Z_INDEX.MOBILE_OVERLAY }}
            type="button"
            onClick={toggleMobileMenu}
          />
        )}

        {/* Sidebar */}
        <div
          className={`
            ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}
            md:translate-x-0 fixed z-40 transition-transform duration-300 ease-in-out
            h-screen bg-overlay border-r border-border/30
          `}
          style={{ zIndex: Z_INDEX.SIDEBAR }}
        >
          <Sidebar
            activeTab={activeTab}
            collapsed={sidebarCollapsed}
            items={navigationItems}
            onTabChange={handleTabChange}
            onToggleCollapse={toggleSidebar}
          />
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto h-screen md:h-auto">
          <div
            className={cn(
              "p-3 [scrollbar-gutter:stable] transition-[padding-left] duration-300 ease-out",
              sidebarCollapsed ? "md:pl-24" : "md:pl-64",
            )}
          >
            <AdminHeader
              activeTab={activeTab as MainTab}
              navigationItems={navigationItems}
            />
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { ReactNode, useEffect, useRef } from 'react';
import { MOBILE_BUTTON_CONFIG, Z_INDEX } from '../constants';
import Sidebar from '../Sidebar';
import { AdminLayoutProps } from '../types';

interface AdminLayoutPropsExtended extends AdminLayoutProps {
  navigationItems: Array<{
    key: string;
    label: string;
    icon: ReactNode;
  }>;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

/**
 * Main layout component for the admin panel
 */
export default function AdminLayout({
  children,
  sidebarCollapsed,
  mobileMenuOpen,
  onToggleSidebar,
  onToggleMobileMenu,
  navigationItems,
  activeTab,
  onTabChange,
}: AdminLayoutPropsExtended) {
  const constraintsRef = useRef<HTMLDivElement>(null);

  // Close mobile menu when screen size changes
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768 && mobileMenuOpen) {
        onToggleMobileMenu();
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [mobileMenuOpen, onToggleMobileMenu]);

  // Handle mobile tab change
  const handleMobileTabChange = (tab: string) => {
    onTabChange(tab);
    onToggleMobileMenu();
  };

  // Mobile button styles
  const constraintStyles = {
    position: 'fixed' as const,
    bottom: 0,
    right: 0,
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none' as const,
    zIndex: Z_INDEX.MOBILE_BUTTON,
  };

  const buttonStyles = {
    width: MOBILE_BUTTON_CONFIG.SIZE,
    height: MOBILE_BUTTON_CONFIG.SIZE,
    borderRadius: MOBILE_BUTTON_CONFIG.BORDER_RADIUS,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: MOBILE_BUTTON_CONFIG.SHADOW,
    pointerEvents: 'auto' as const,
    position: 'absolute' as const,
    top: MOBILE_BUTTON_CONFIG.POSITION.TOP,
    right: MOBILE_BUTTON_CONFIG.POSITION.RIGHT,
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#030304] overflow-hidden bg-transparent">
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
          onClick={onToggleMobileMenu}
        >
          {mobileMenuOpen ? <X color="#fff" size={24} /> : <Menu color="#fff" size={24} />}
        </motion.div>
      </motion.div>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          style={{ zIndex: Z_INDEX.MOBILE_OVERLAY }}
          onClick={onToggleMobileMenu}
        />
      )}

      {/* Sidebar - hidden on mobile unless menu is open */}
      <div
        className={`
          ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          md:translate-x-0 fixed md:relative z-40 transition-transform duration-300 ease-in-out
          h-screen bg-[#0A0A0B] border-r border-[#1A1A1D]/30
        `}
        style={{ zIndex: Z_INDEX.SIDEBAR }}
      >
        <Sidebar
          activeTab={activeTab}
          collapsed={sidebarCollapsed}
          items={navigationItems}
          onTabChange={handleMobileTabChange}
          onToggleCollapse={onToggleSidebar}
        />
      </div>

      {/* Main content area */}
      <div className="flex-1 overflow-auto h-screen md:h-auto">{children}</div>
    </div>
  );
}

/**
 * Admin content wrapper component
 */
interface AdminContentWrapperProps {
  children: ReactNode;
  className?: string;
}

export function AdminContentWrapper({ children, className = '' }: AdminContentWrapperProps) {
  return <div className={`p-3 md:p-5 ${className} [scrollbar-gutter:stable]`}>{children}</div>;
}

/**
 * Admin card component for consistent styling
 */
interface AdminCardProps {
  children: ReactNode;
  className?: string;
  padding?: 'sm' | 'md' | 'lg';
}

export function AdminCard({ children, className = '', padding = 'md' }: AdminCardProps) {
  const paddingClasses = {
    sm: 'p-2 md:p-3',
    md: 'p-3 md:p-4',
    lg: 'p-4 md:p-6',
  };

  return (
    <div
      className={`
        bg-[#0A0A0B]
        ${paddingClasses[padding]}
        rounded-lg
        border
        border-[#1A1A1D]/30
        ${className}
      `}
    >
      {children}
    </div>
  );
}

/**
 * Admin section component for organizing content
 */
interface AdminSectionProps {
  children: ReactNode;
  className?: string;
  spacing?: 'sm' | 'md' | 'lg';
}

export function AdminSection({ children, className = '', spacing = 'md' }: AdminSectionProps) {
  const spacingClasses = {
    sm: 'space-y-2',
    md: 'space-y-4',
    lg: 'space-y-6',
  };

  return <div className={`${spacingClasses[spacing]} ${className}`}>{children}</div>;
}

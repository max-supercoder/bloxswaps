"use client";

import type { ReactNode } from "react";
import { TAB_DESCRIPTIONS } from "../constants";
import type { AdminHeaderProps } from "../types";
import { AdminCard } from "./AdminLayout";

/**
 * Admin header component that displays current section information
 */
export default function AdminHeader({
  activeTab,
  navigationItems,
}: AdminHeaderProps) {
  const currentItem = navigationItems.find((item) => item.key === activeTab);
  const description =
    TAB_DESCRIPTIONS[activeTab as keyof typeof TAB_DESCRIPTIONS] || "";

  if (!currentItem) {
    return null;
  }

  return (
    <AdminCard className="mb-4 md:mb-6">
      <div className="flex items-center">
        <div className="bg-accent/20 p-2 md:p-2.5 rounded-md mr-3 text-accent">
          {currentItem.icon}
        </div>
        <div>
          <h1 className="text-lg md:text-xl font-bold text-white">
            {currentItem.label}
          </h1>
          {description && (
            <p className="text-gray-400 text-xs mt-0.5 md:mt-1">
              {description}
            </p>
          )}
        </div>
      </div>
    </AdminCard>
  );
}

/**
 * Admin page title component
 */
interface AdminPageTitleProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

export function AdminPageTitle({
  title,
  subtitle,
  icon,
  actions,
}: AdminPageTitleProps) {
  return (
    <AdminCard className="mb-4 md:mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          {icon && (
            <div className="bg-accent/20 p-2 md:p-2.5 rounded-md mr-3 text-accent">
              {icon}
            </div>
          )}
          <div>
            <h1 className="text-lg md:text-xl font-bold text-white">{title}</h1>
            {subtitle && (
              <p className="text-gray-400 text-xs mt-0.5 md:mt-1">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex items-center space-x-2">{actions}</div>
        )}
      </div>
    </AdminCard>
  );
}

/**
 * Admin breadcrumb component
 */
interface BreadcrumbItem {
  label: string;
  href?: string;
  isActive?: boolean;
}

interface AdminBreadcrumbProps {
  items: BreadcrumbItem[];
  separator?: ReactNode;
}

export function AdminBreadcrumb({
  items,
  separator = "/",
}: AdminBreadcrumbProps) {
  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-400 mb-4">
      {items.map((item, index) => (
        <div
          key={`${item.label}-admin-breadcrumb`}
          className="flex items-center space-x-2"
        >
          {index > 0 && <span className="text-gray-600">{separator}</span>}
          <span
            className={`
              ${item.isActive ? "text-white font-medium" : "text-gray-400 hover:text-gray-300"}
              ${item.href ? "cursor-pointer" : ""}
            `}
          >
            {item.label}
          </span>
        </div>
      ))}
    </nav>
  );
}

/**
 * Admin stats card component
 */
interface AdminStatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

export function AdminStatsCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  className = "",
}: AdminStatsCardProps) {
  return (
    <AdminCard className={`${className}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-gray-400 text-sm font-medium">{title}</p>
          <p className="text-2xl font-bold text-white mt-1">{value}</p>
          {subtitle && <p className="text-gray-500 text-xs mt-1">{subtitle}</p>}
          {trend && (
            <div className="flex items-center mt-2">
              <span
                className={`
                  text-xs font-medium
                  ${trend.isPositive ? "text-green-400" : "text-red-400"}
                `}
              >
                {trend.isPositive ? "+" : ""}
                {trend.value}%
              </span>
              <span className="text-gray-500 text-xs ml-1">vs last period</span>
            </div>
          )}
        </div>
        {icon && (
          <div className="bg-accent/20 p-2 rounded-md text-accent ml-3">
            {icon}
          </div>
        )}
      </div>
    </AdminCard>
  );
}

/**
 * Admin alert component
 */
interface AdminAlertProps {
  type: "info" | "success" | "warning" | "error";
  title?: string;
  message: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  className?: string;
}

export function AdminAlert({
  type,
  title,
  message,
  dismissible = false,
  onDismiss,
  className = "",
}: AdminAlertProps) {
  const typeStyles = {
    info: "bg-blue-500/10 border-blue-500/20 text-blue-400",
    success: "bg-green-500/10 border-green-500/20 text-green-400",
    warning: "bg-yellow-500/10 border-yellow-500/20 text-yellow-400",
    error: "bg-red-500/10 border-red-500/20 text-red-400",
  };

  return (
    <div
      className={`
      border rounded-lg p-4 ${typeStyles[type]} ${className}
    `}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          {title && <h4 className="font-medium mb-1">{title}</h4>}
          <p className="text-sm opacity-90">{message}</p>
        </div>
        {dismissible && onDismiss && (
          <button
            className="ml-3 opacity-70 hover:opacity-100 transition-opacity"
            onClick={onDismiss}
            type="button"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

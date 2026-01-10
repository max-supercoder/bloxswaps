"use client";

import { Button } from "@heroui/react";
import { ArrowsClockwiseIcon, WarningIcon } from "@phosphor-icons/react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { AdminCard } from "../layout/AdminLayout";

interface AdminErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

interface AdminErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  showDetails?: boolean;
}

/**
 * Error boundary component specifically designed for the admin panel
 */
export class AdminErrorBoundary extends Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  constructor(props: AdminErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    });

    // Log error to console in development
    if (process.env.NODE_ENV === "development") {
      console.error("Admin Error Boundary caught an error:", error, errorInfo);
    }

    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default error UI
      return (
        <AdminCard className="text-center py-8">
          <div className="flex flex-col items-center space-y-4">
            <div className="bg-red-500/20 p-3 rounded-full">
              <WarningIcon className="w-8 h-8 text-red-400" />
            </div>

            <div>
              <h2 className="text-xl font-bold text-white mb-2">Something went wrong</h2>
              <p className="text-gray-400 mb-4">
                An error occurred while loading this section of the admin panel.
              </p>
            </div>

            <div className="flex space-x-3">
              <Button
                color="primary"
                startContent={<ArrowsClockwiseIcon size={16} />}
                onPress={this.handleRetry}
              >
                Try Again
              </Button>

              <Button variant="bordered" onPress={() => window.location.reload()}>
                Reload Page
              </Button>
            </div>

            {/* Show error details in development */}
            {this.props.showDetails &&
              process.env.NODE_ENV === "development" &&
              this.state.error && (
                <details className="mt-6 w-full">
                  <summary className="cursor-pointer text-gray-400 hover:text-white">
                    Error Details (Development)
                  </summary>
                  <div className="mt-3 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-left">
                    <h3 className="font-bold text-red-400 mb-2">Error:</h3>
                    <pre className="text-xs text-gray-300 whitespace-pre-wrap mb-4">
                      {this.state.error.toString()}
                    </pre>

                    {this.state.errorInfo && (
                      <>
                        <h3 className="font-bold text-red-400 mb-2">Component Stack:</h3>
                        <pre className="text-xs text-gray-300 whitespace-pre-wrap">
                          {this.state.errorInfo.componentStack}
                        </pre>
                      </>
                    )}
                  </div>
                </details>
              )}
          </div>
        </AdminCard>
      );
    }

    return this.props.children;
  }
}

/**
 * Higher-order component to wrap components with error boundary
 */
export function withAdminErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<AdminErrorBoundaryProps, "children">,
) {
  const WrappedComponent = (props: P) => (
    <AdminErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </AdminErrorBoundary>
  );

  WrappedComponent.displayName = `withAdminErrorBoundary(${
    Component.displayName || Component.name
  })`;

  return WrappedComponent;
}

/**
 * Simple error fallback component
 */
interface AdminErrorFallbackProps {
  error?: Error;
  onRetry?: () => void;
  title?: string;
  message?: string;
}

export function AdminErrorFallback({
  error,
  onRetry,
  title = "Error",
  message = "Something went wrong. Please try again.",
}: AdminErrorFallbackProps) {
  return (
    <AdminCard className="text-center py-6">
      <div className="flex flex-col items-center space-y-3">
        <div className="bg-red-500/20 p-2 rounded-full">
          <WarningIcon className="w-6 h-6 text-red-400" />
        </div>

        <div>
          <h3 className="text-lg font-semibold text-white mb-1">{title}</h3>
          <p className="text-gray-400 text-sm">{message}</p>
        </div>

        {onRetry && (
          <Button
            color="primary"
            size="sm"
            startContent={<ArrowsClockwiseIcon size={14} />}
            onPress={onRetry}
          >
            Try Again
          </Button>
        )}

        {/* Show error message in development */}
        {process.env.NODE_ENV === "development" && error && (
          <details className="mt-4 w-full">
            <summary className="cursor-pointer text-gray-500 hover:text-gray-400 text-xs">
              Error Details
            </summary>
            <pre className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded text-xs text-gray-300 whitespace-pre-wrap text-left">
              {error.toString()}
            </pre>
          </details>
        )}
      </div>
    </AdminCard>
  );
}

/**
 * Network error fallback component
 */
interface AdminNetworkErrorProps {
  onRetry?: () => void;
  message?: string;
}

export function AdminNetworkError({
  onRetry,
  message = "Network error. Please check your connection and try again.",
}: AdminNetworkErrorProps) {
  return <AdminErrorFallback message={message} title="Connection Error" onRetry={onRetry} />;
}

/**
 * Not found error fallback component
 */
interface AdminNotFoundErrorProps {
  resource?: string;
  onGoBack?: () => void;
}

export function AdminNotFoundError({ resource = "resource", onGoBack }: AdminNotFoundErrorProps) {
  return (
    <AdminCard className="text-center py-6">
      <div className="flex flex-col items-center space-y-3">
        <div className="bg-yellow-500/20 p-2 rounded-full">
          <WarningIcon className="w-6 h-6 text-yellow-400" />
        </div>

        <div>
          <h3 className="text-lg font-semibold text-white mb-1">{resource} Not Found</h3>
          <p className="text-gray-400 text-sm">
            The {resource.toLowerCase()} you're looking for doesn't exist or has been removed.
          </p>
        </div>

        {onGoBack && (
          <Button size="sm" variant="bordered" onPress={onGoBack}>
            Go Back
          </Button>
        )}
      </div>
    </AdminCard>
  );
}

'use client';

import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import { useEffect } from 'react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error('Unhandled error:', error);
  }, [error]);

  const handleReset = () => {
    reset();
  };

  return (
    <ErrorDisplay
      error={error}
      message="An unexpected error occurred. Our team has been notified."
      returnLink="#"
      returnText="Try Again"
      showDetails={process.env.NODE_ENV === 'development'}
      title="Something went wrong"
      onClick={handleReset}
    />
  );
}

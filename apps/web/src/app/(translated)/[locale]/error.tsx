'use client';

import { AlertCircle, HomeIcon, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function ErrorPage({
  error,
  reset,
}: {
  error?: Error & { digest?: string };
  reset?: () => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    // Capture the error message if available
    setErrorMessage(error?.message || 'An unexpected error occurred');
    // Log the error to the console in development
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 py-16">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mb-4 relative">
          <div className="absolute -top-20 left-1/2 -translate-x-1/2">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-[#0F121C] border-2 border-[#8B0000] flex items-center justify-center animate-pulse">
                <AlertCircle className="w-14 h-14 text-[#B22222]" />
              </div>
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-[#B71717]/20 via-[#B22222]/30 to-[#B93A3A]/20 blur-md -z-10" />
            </div>
          </div>
        </div>

        <div className="mb-8 mt-14">
          <h1 className="text-6xl font-bold bg-gradient-to-r text-transparent bg-clip-text from-[#B71717] via-[#B22222] to-[#B93A3A]">
            Error
          </h1>
          <div className="h-1 w-20 mx-auto bg-gradient-to-r from-[#8B000080] via-[#B22222] to-[#8B000080] mt-2 rounded-full" />
        </div>

        <p className="text-white/80">{errorMessage}</p>

        {error?.digest && <p className="text-sm text-white/50">Error ID: {error.digest}</p>}

        <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
          {reset && (
            <button
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[#0F121C] border border-[#8B0000] text-white rounded-md hover:bg-[#8B0000]/10 transition-all"
              onClick={reset}
            >
              <RefreshCw size={18} />
              Try Again
            </button>
          )}

          <Link
            className="flex items-center justify-center gap-2 px-6 py-3 bg-[#0F121C] border border-[#8B0000] text-white rounded-md hover:bg-[#8B0000]/10 transition-all"
            href="/"
          >
            <HomeIcon size={18} />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}

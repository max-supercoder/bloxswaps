"use client";

import { Button, Chip, cn } from "@heroui/react";

import Image from "next/image";
import type { PropsWithChildren } from "react";

interface ErrorDisplayProps {
  title?: string;
  message?: string;
  error?: unknown;
  showDetails?: boolean;
  returnLink?: string;
  returnText?: string;
  className?: string;
  onClick?: () => void;
}

export default function ErrorDisplay({
  title,
  message,
  error,
  showDetails = false,
  returnLink = "/",
  returnText,
  className,
  onClick,
  children,
}: PropsWithChildren<ErrorDisplayProps>) {
  // Use either Link or Button depending on whether onClick is provided
  const actionClassName =
    "mt-6 inline-flex items-center justify-center rounded-md bg-btn-grad px-8 py-2 text-lg font-medium text-white transition-opacity hover:opacity-90";
  const ActionButton = onClick ? (
    <Button className={actionClassName} size="lg" onPress={onClick}>
      {returnText}
    </Button>
  ) : (
    <a className={actionClassName} href={returnLink}>
      {returnText}
    </a>
  );

  return (
    <div
      className={cn(
        "w-full h-screen flex flex-col items-center justify-center bg-linear-to-b from-black/90 to-[#0a0b13] px-4 py-8 relative overflow-hidden",
        className,
      )}
    >
      {/* Background elements */}
      <div className="absolute inset-0 w-full h-full">
        <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-linear-to-r from-[#EA384D]/5 via-transparent to-[#EA384D]/5 blur-3xl" />
      </div>

      {/* Content container - flex row on larger screens */}
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center md:items-start justify-between">
        {/* Left side - error content */}
        <div className="md:w-1/2 flex flex-col items-center md:items-start text-center md:text-left md:pr-8 order-2 md:order-1">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-6 md:mb-8">
            {title}
          </h1>

          <div className="mb-4">
            <Chip className="bg-[#EA384D]/15 text-[#EA384D] before:absolute before:inset-0 before:p-px before:rounded-full before:bg-linear-to-b before:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10">
              {/* This should be translated when used in a component with translations */}
              Error Encountered
            </Chip>
          </div>

          <p className="text-gray-400 mb-6">{message}</p>

          {children}

          {showDetails && error instanceof Error && (
            <div className="my-6 w-full">
              <div className="bg-gray-900/50 backdrop-blur-sm p-4 rounded-md overflow-x-auto text-left max-h-40 sm:max-h-60 overflow-y-auto border border-[#EA384D]/10">
                <pre className="text-sm text-gray-400">
                  {JSON.stringify(error, null, 2)}
                </pre>
              </div>
            </div>
          )}

          <div>{ActionButton}</div>
        </div>

        {/* Right side - mascot image */}
        <div className="md:w-1/2 flex justify-center md:justify-end order-1 md:order-2 mb-8 md:mb-0">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 md:w-[400px] md:h-[400px] lg:w-[500px] lg:h-[500px]">
            <div className="absolute -inset-8 rounded-full bg-linear-to-r from-[#EA384D]/20 via-[#EA384D]/10 to-[#EA384D]/20 blur-xl -z-10" />
            <div className="absolute -bottom-2.5 left-1/2 transform -translate-x-1/2 w-[70%] h-5 bg-radial-gradient opacity-20 rounded-full -z-5" />
            <div className="w-full h-full">
              <Image
                fill
                priority
                alt="Error Mascot"
                className="object-contain drop-shadow-[0_0_12px_rgba(234,56,77,0.4)]"
                src="/images/errormascot.png"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

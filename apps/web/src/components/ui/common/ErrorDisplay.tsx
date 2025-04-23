'use client';

import { Button, Chip, cn } from '@heroui/react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { PropsWithChildren } from 'react';

interface ErrorDisplayProps {
  title?: string;
  message?: string;
  error?: any;
  showDetails?: boolean;
  returnLink?: string;
  returnText?: string;
  className?: string;
  onClick?: () => void;
}

export default function ErrorDisplay({
  title = 'Oops! Something went wrong',
  message = 'We encountered an unexpected error while trying to process your request.',
  error,
  showDetails = false,
  returnLink = '/',
  returnText = 'Return to Home',
  className,
  onClick,
  children,
}: PropsWithChildren<ErrorDisplayProps>) {
  // Use either Link or Button depending on whether onClick is provided
  const ActionButton = onClick ? (
    <Button
      className="bg-gradient-to-b from-[#EA384D] to-[#B1232F] text-white font-medium mt-6 hover:opacity-90 transition-opacity px-8 py-2"
      size="lg"
      onPress={onClick}
    >
      {returnText}
    </Button>
  ) : (
    <Button
      as={Link}
      className="bg-gradient-to-b from-[#EA384D] to-[#B1232F] text-white font-medium mt-6 hover:opacity-90 transition-opacity px-8 py-2"
      href={returnLink}
      size="lg"
    >
      {returnText}
    </Button>
  );

  return (
    <div
      className={cn(
        'w-full h-screen flex flex-col items-center justify-center bg-gradient-to-b from-black/90 to-[#0a0b13] px-4 py-8 relative overflow-hidden',
        className
      )}
    >
      {/* Background elements */}
      <div className="absolute inset-0 w-full h-full">
        <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-gradient-to-r from-[#EA384D]/5 via-transparent to-[#EA384D]/5 blur-3xl" />
      </div>

      {/* Content container - flex row on larger screens */}
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center md:items-start justify-between">
        {/* Left side - error content */}
        <div className="md:w-1/2 flex flex-col items-center md:items-start text-center md:text-left md:pr-8 order-2 md:order-1">
          <motion.h1
            animate={{ y: 0, opacity: 1 }}
            className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-6 md:mb-8"
            initial={{ y: -20, opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            {title}
          </motion.h1>

          <motion.div
            animate={{ scale: 1, opacity: 1 }}
            className="mb-4"
            initial={{ scale: 0.8, opacity: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
          >
            <Chip className="bg-[#EA384D]/15 text-[#EA384D] before:absolute before:inset-0 before:p-[1px] before:rounded-full before:bg-gradient-to-b before:from-[#EA384D]/50 before:via-[#EA384D]/25 to-[#EA384D]/15 before:-z-10">
              Error Encountered
            </Chip>
          </motion.div>

          <motion.p
            animate={{ y: 0, opacity: 1 }}
            className="text-gray-400 mb-6"
            initial={{ y: 20, opacity: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            {message}
          </motion.p>

          {children}

          {showDetails && error && (
            <motion.div
              animate={{ opacity: 1 }}
              className="my-6 w-full"
              initial={{ opacity: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
            >
              <div className="bg-gray-900/50 backdrop-blur-sm p-4 rounded-md overflow-x-auto text-left max-h-40 sm:max-h-60 overflow-y-auto border border-[#EA384D]/10">
                <pre className="text-sm text-gray-400">{JSON.stringify(error, null, 2)}</pre>
              </div>
            </motion.div>
          )}

          <motion.div
            animate={{ y: 0, opacity: 1 }}
            initial={{ y: 20, opacity: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {ActionButton}
          </motion.div>
        </div>

        {/* Right side - mascot image */}
        <div className="md:w-1/2 flex justify-center md:justify-end order-1 md:order-2 mb-8 md:mb-0">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 md:w-[400px] md:h-[400px] lg:w-[500px] lg:h-[500px]">
            <div className="absolute -inset-8 rounded-full bg-gradient-to-r from-[#EA384D]/20 via-[#EA384D]/10 to-[#EA384D]/20 blur-xl -z-10" />
            <div className="absolute bottom-[-10px] left-1/2 transform -translate-x-1/2 w-[70%] h-5 bg-radial-gradient opacity-20 rounded-full -z-[5]" />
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

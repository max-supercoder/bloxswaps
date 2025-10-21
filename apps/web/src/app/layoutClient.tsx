'use client';
import dynamic from 'next/dynamic';

const CrispChat = dynamic(() => import('@web/src/components/layout/Crisp'), {
  ssr: false,
});

interface LayoutClientProps {
  children: React.ReactNode;
}

export default function LayoutClient({ children }: LayoutClientProps) {
  return (
    <>
      <CrispChat />
      {children}
    </>
  );
}

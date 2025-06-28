'use client';

import { useRouter } from '@web/src/i18n/navigation';
import { useLocale } from 'next-intl';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';

const ReferPage = () => {
  const { code } = useParams();
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (typeof code === 'string' && code) {
      router.push({
        pathname: '/trade',
        query: { ref: code },
      });
    }
  }, [code, router, locale]);

  return null;
};

export default ReferPage;

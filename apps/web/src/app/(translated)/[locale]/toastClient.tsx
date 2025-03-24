'use client';

import { hydrate } from '@web/src/utils/hydrate';
import { useEffect, type JSX } from 'react';

const ToastClient = (): JSX.Element => {
  useEffect(() => {
    hydrate();
  }, []);

  return <></>;
};

export default ToastClient;

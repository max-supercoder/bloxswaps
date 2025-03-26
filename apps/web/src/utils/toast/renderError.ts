'use client';

import ToastComponent from '@web/src/utils/toast/toastComponent';
import { BloxswapsToastConfig } from '@web/src/utils/toast/toastConfig';
import { toast } from 'react-toastify';

export const renderToast = (
  heading: string,
  description?: string,
  type: 'success' | 'error' | 'warning' | 'info' = 'info'
) => {
  try {
    toast(ToastComponent({ heading, description, type }), {
      ...BloxswapsToastConfig,
      type,
      toastId: `${type}-${Date.now()}`,
    });
  } catch (error) {
    console.error('Error rendering toast:', error);
  }
};

export const renderError = (heading: string, description?: string) =>
  renderToast(heading, description, 'error');

export default renderError;

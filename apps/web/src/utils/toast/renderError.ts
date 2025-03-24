import ToastComponent from '@web/src/utils/toast/toastComponent';
import { BloxswapsToastConfig } from '@web/src/utils/toast/toastConfig';
import { toast } from 'react-toastify';

export const renderToast = (
  heading: string,
  description?: string,
  type: 'success' | 'error' | 'warning' | 'info' = 'info'
) => {
  const toastFn = {
    success: toast.success,
    error: toast.error,
    warning: toast.warning,
    info: toast.info,
  }[type];

  if (!toastFn) return;

  toastFn(ToastComponent({ heading, description, type }), {
    ...BloxswapsToastConfig,
    toastId: `${type}-${Date.now()}`,
    progressClassName: `Toastify__progress-bar--${type}`,
  });
};

export const renderError = (heading: string, description?: string) =>
  renderToast(heading, description, 'error');

export default renderError;

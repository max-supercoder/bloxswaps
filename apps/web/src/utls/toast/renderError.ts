import ToastComponent from '@web/src/utls/toast/toastComponent';
import { BloxswapsToastConfig } from '@web/src/utls/toast/toastConfig';
import { toast } from 'react-toastify';

const renderErrors = (heading: string, description?: string) => {
  toast.error(ToastComponent({ heading, description }),
    BloxswapsToastConfig,
  );
};

export default renderErrors;
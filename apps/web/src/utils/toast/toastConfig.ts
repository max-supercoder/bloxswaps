import { ToastOptions } from 'react-toastify';

import '@web/src/styles/toast.css';
import 'react-toastify/dist/ReactToastify.css';

export const BloxswapsToastConfig: ToastOptions = {
  position:
    typeof window !== 'undefined'
      ? (window as Window).innerWidth < 768
        ? 'top-center'
        : 'bottom-right'
      : 'bottom-right',
  autoClose: 60000,
  theme: 'dark',
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  icon: false,
  closeButton: false,
  className: `
    max-sm:!top-4 
    max-sm:!left-1/2 
    max-sm:!-translate-x-1/2 
    max-sm:!w-[calc(100vw-32px)]
    !duration-[1s]
    !min-h-0
    !p-0
    !my-3
  `,
  bodyStyle: {
    padding: '0px',
    margin: '0px',
    width: '100%',
  },
  style: {
    padding: '0px',
    boxShadow: 'none',
    minHeight: 'auto',
    maxWidth: '420px',
    width: '100%',
    margin: '0px',
  },
};

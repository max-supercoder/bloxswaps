import { Flip, ToastOptions } from 'react-toastify';

export const BloxswapsToastConfig: ToastOptions = {
  position:
    typeof window !== 'undefined'
      ? (window as Window).innerWidth < 768
        ? 'top-center'
        : 'bottom-right'
      : 'bottom-right',
  autoClose: 2000,
  theme: 'colored',
  hideProgressBar: true,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  toastId: 'custom-id',
  icon: false,
  closeButton: false,
  progress: undefined,
  transition: Flip,
  onOpen: () => {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    import('react-toastify/dist/ReactToastify.css');
  },
  className:
    'max-sm:!top-4 max-sm:!left-1/2 max-sm:!-translate-x-1/2 max-sm:!w-[calc(100vw-32px)]',
  bodyStyle: {
    padding: '0px',
  },
  style: {
    padding: '24px',
    borderRadius: '12px',
  },
};

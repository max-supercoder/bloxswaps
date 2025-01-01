import { ToastContainer } from 'react-toastify';

import '@web/src/styles/toast.css';
import 'react-toastify/dist/ReactToastify.css';

export function ToastProvider() {
  return (
    <ToastContainer
      closeOnClick
      hideProgressBar
      pauseOnHover
      autoClose={4000}
      draggable={false}
      position="bottom-right"
    />
  );
}

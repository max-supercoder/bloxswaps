import { ToastContainer } from 'react-toastify';

import '@web/src/styles/toast.css';
import 'react-toastify/dist/ReactToastify.css';

export function ToastProvider() {
  return (
    <ToastContainer
      position="bottom-right"
      autoClose={4000}
      hideProgressBar
      closeOnClick
      pauseOnHover
      draggable={false}
    />
  );
}

'use client';

import links from '@web/src/app/api/errorLinks';
import BaseToast from '@web/src/components/toasts/BaseToast';
import { deleteToast, Toast } from '@web/src/utls/Toast';

interface ToastNotificationProps extends Toast {
    toastIndex: number;
}

export default function ToastNotification({
    id,
    type,
    message,
    name,
    toastIndex,
    duration,
}: ToastNotificationProps) {
    const closeToast = () => {
        deleteToast(id);
    };

    const link = links[name];

    return (
        <BaseToast
            onToastCloseClick={closeToast}
            type={type}
            toastIndex={toastIndex}
            toastId={id}
            duration={duration || 5000}
        >
            <p className='text-left flex-1'>
                {message}{' '}
                {link && (
                    <a
                        className='text-white font-bold'
                        href={link.link}
                        onClick={(e) => e.stopPropagation()}
                        target='_blank'
                        rel='noreferrer'
                    >
                        {link.text}
                    </a>
                )}
            </p>
        </BaseToast>
    );
}

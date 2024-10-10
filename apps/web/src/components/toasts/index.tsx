'use client';

import ToastNotification from '@web/src/components/toasts/ToastNotification';
import { hydrated } from '@web/src/utls/hydrate';
import { Toast } from '@web/src/utls/Toast';
import { CSSProperties as ReactCSSProperties } from 'react';
import useSWR from 'swr';

interface CSSProperties extends ReactCSSProperties {
    zIndex?: number | string;
    opacity?: number | string;
}

export default function ToastWrapper() {
    const { data: toasts } = useSWR<Toast[]>('toasts');

    const outerStyle: CSSProperties = {};

    return (
        <div
            className='fixed min-w-[100vw] mt-auto bottom-16 md:bottom-0 h-full w-full flex flex-col-reverse gap-2 items-center transition-all z-[9999999] py-4 pointer-events-none'
            style={outerStyle}
        >
            {/* Do not display the toasts if the page has not yet hydrated */}
            {hydrated &&
                toasts?.map((toast, index) => (
                    <ToastNotification
                        {...toast}
                        key={toast.id}
                        toastIndex={index}
                    />
                ))}
        </div>
    );
}

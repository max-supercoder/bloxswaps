import { joinClasses } from '@web/src/utls/joinClasses';
import { deleteToast, ToastType } from '@web/src/utls/Toast';
import { AlertTriangleIcon, Check, Info, InfoIcon, X } from 'lucide-react';
import { HTMLAttributes, ReactNode, useEffect, useRef, useState } from 'react';

interface BaseToastProps extends HTMLAttributes<HTMLDivElement> {
    children: ReactNode;
    type: ToastType;
    toastIndex: number;
    duration: number;
    toastId: number;
    onToastCloseClick: () => void;
}

export default function BaseToast({
    children,
    type,
    onToastCloseClick,
    toastIndex,
    toastId,
    duration,
    ...props
}: BaseToastProps) {
    const [isVisible, setIsVisible] = useState(false);
    const timeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
        {}
    ); // Object to hold the timeouts

    const [progressBarStyle, setProgressBarStyle] = useState({});

    useEffect(() => {
        requestAnimationFrame(() => {
            setIsVisible(true);
        });
        const fadeOutTimeout = setTimeout(() => {
            setIsVisible(false);
            // Set up a timeout to call deleteToast after the animation completes
            const deleteTimeout = setTimeout(() => {
                deleteToast(toastId);
            }, 300); // 300ms is the duration of the animation
            // Store the deleteTimeout in the timeoutsRef for cleanup
            timeoutsRef.current[`delete_${toastIndex}`] = deleteTimeout;
        }, duration - 300);

        setProgressBarStyle({
            animationName: 'progressBar',
            animationTimingFunction: 'linear',
            animationDuration: `${duration - 300}ms`,
            animationFillMode: 'forwards', // Keeps the state at the end of the animation
        });

        timeoutsRef.current[toastIndex.toString()] = fadeOutTimeout; // Store the fadeOutTimeout for cleanup

        return () => {
            // Clear the timeouts when the component is unmounted or dependencies change
            clearTimeout(timeoutsRef.current[toastIndex.toString()]);
            // eslint-disable-next-line react-hooks/exhaustive-deps
            clearTimeout(timeoutsRef.current[`delete_${toastIndex}`]);
        };
    }, [duration, toastId, toastIndex]);

    let background = 'bg-[#2196f3]';
    let icon = <Info className='text-[#2196f3]' />;

    switch (type) {
        case ToastType.ERROR:
            background = 'bg-[#ff5252]';
            icon = <AlertTriangleIcon className='text-[#fff]' />;
            break;
        case ToastType.SUCCESS:
            background = 'bg-[#4caf50]';
            icon = <Check className='text-[#fff]' />;
            break;
        case ToastType.INFO:
            background = 'bg-[#2196f3]';
            icon = <InfoIcon className='text-[#fff]' />;
            break;
        default:
            break;
    }

    return (
        <div className='relative transition-all flex items-center justify-center duration-300 min-w-[280px] min-h-[60px]'>
            <div
                className={joinClasses(
                    background,
                    'rounded-lg h-full px-[25px] text-white flex justify-start items-center gap-4 font-semibold w-full min-w-fit max-w-full transition-all duration-300 ease-out relative pointer-events-auto',
                    isVisible
                        ? 'opacity-100 translate-y-0 '
                        : 'opacity-0 translate-y-10 invisible'
                )}
                {...props}
            >
                {icon}
                {children}
                <button
                    className='rounded-full flex justify-center items-center p-1 group hover:bg-white/25 transition-colors'
                    onClick={onToastCloseClick}
                >
                    <X className='ml-auto text-white/25 group-hover:text-white/70 group-hover:rotate-[90deg] transition-all' />
                </button>
            </div>
            <div
                className={joinClasses(
                    'w-full h-1 rounded-b-lg absolute z-10 left-0 bottom-0 transition-all duration-300 ease-out',
                    isVisible
                        ? 'opacity-100 translate-y-0 '
                        : 'opacity-0 translate-y-10 invisible'
                )}
            >
                <div
                    className='h-full bg-white rounded-bl-lg '
                    style={progressBarStyle}
                />
            </div>
        </div>
    );
}

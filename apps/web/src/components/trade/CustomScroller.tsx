import { forwardRef, useEffect, useRef, useState } from 'react';
import { Components } from 'react-virtuoso';

export const CustomScroller: Components['Scroller'] = forwardRef<
    HTMLDivElement,
    React.HTMLProps<HTMLDivElement>
>(({ style, children, ...props }, ref) => {
    const [showTopShadow, setShowTopShadow] = useState(false);
    const [showBottomShadow, setShowBottomShadow] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const handleScroll = () => {
        const element = scrollRef.current;
        if (!element) return;

        const { scrollTop, scrollHeight, clientHeight } = element;
        setShowTopShadow(scrollTop > 10);
        setShowBottomShadow(scrollHeight - scrollTop - clientHeight > 10);
    };

    useEffect(() => {
        const element = scrollRef.current;
        if (element) {
            element.addEventListener('scroll', handleScroll);
            handleScroll();
        }

        return () => {
            element?.removeEventListener('scroll', handleScroll);
        };
    }, []);

    return (
        <div className="relative w-full h-full">
            <div
                {...props}
                ref={(node) => {
                    if (typeof ref === 'function') {
                        ref(node);
                    } else if (ref) {
                        Object.assign(ref, { current: node });
                    }
                    Object.assign(scrollRef, { current: node });
                }}
                style={{
                    ...style,
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#EA384D50 transparent',
                    overflow: 'auto',
                }}
                className="custom-scroller transition-all h-full w-full"
            >
                {children}
            </div>
            <div className="absolute inset-0 pointer-events-none">
                <div 
                    className={`absolute top-0 left-0 right-0 h-16 transition-opacity bg-gradient-to-b from-[#020E15] to-transparent ${showTopShadow ? 'opacity-100' : 'opacity-0'}`}
                />
                <div 
                    className={`absolute bottom-0 left-0 right-0 h-16 transition-opacity bg-gradient-to-t from-[#020E15] to-transparent ${showBottomShadow ? 'opacity-100' : 'opacity-0'}`}
                />
            </div>
        </div>
    );
});

CustomScroller.displayName = 'CustomScroller';
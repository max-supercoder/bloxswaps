import { forwardRef, useEffect, useRef, useState } from 'react';

type ScrollerProps = React.ComponentPropsWithRef<'div'> & {
    isRight?: boolean;
    'data-virtuoso-scroller'?: boolean;
};

const CustomScroller = forwardRef<HTMLDivElement, ScrollerProps>((props, ref) => {
    const [showTopShadow, setShowTopShadow] = useState(false);
    const [showBottomShadow, setShowBottomShadow] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const { isRight = false, ...restProps } = props;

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

    const gradientColor = isRight ? '#020E15' : '#0A0A0A';

    return (
        <div className="relative w-full h-full">
            <div
                {...restProps}
                ref={(node) => {
                    if (typeof ref === 'function') {
                        ref(node);
                    } else if (ref) {
                        Object.assign(ref, { current: node });
                    }
                    Object.assign(scrollRef, { current: node });
                }}
                style={{
                    ...restProps.style,
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#EA384D80 transparent',
                    overflow: 'auto',
                    direction: isRight ? 'ltr' : 'rtl'
                }}
                className="custom-scroller transition-all h-full w-full"
            >
                <div style={{ direction: 'ltr' }}>
                    {restProps.children}
                </div>
            </div>
            <div className="absolute inset-0 pointer-events-none">
                <div 
                    className={`absolute top-0 left-0 right-0 h-16 transition-opacity ${showTopShadow ? 'opacity-100' : 'opacity-0'}`}
                    style={{
                        background: `linear-gradient(to bottom, ${gradientColor}, transparent)`
                    }}
                />
                <div 
                    className={`absolute bottom-0 left-0 right-0 h-16 transition-opacity ${showBottomShadow ? 'opacity-100' : 'opacity-0'}`}
                    style={{
                        background: `linear-gradient(to top, ${gradientColor}, transparent)`
                    }}
                />
            </div>
        </div>
    );
});

CustomScroller.displayName = 'CustomScroller';

export default CustomScroller;
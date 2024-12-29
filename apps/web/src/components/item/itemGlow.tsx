import { memo } from 'react';

interface ItemGlowProps {
    startColor: string;
    midColor: string;
    endColor: string;
    scale?: number;
}

const ItemGlow = memo(function ItemGlow({ startColor, midColor, endColor, scale = 1 }: ItemGlowProps) {
    // Generate IDs once during initial render
    const uniqueId = Math.random().toString(36).substring(2, 11);
    const filterId = `filter-${uniqueId}`;
    const gradientId = `gradient-${uniqueId}`;

    return (
        <svg
            style={{ transform: `scale(${scale})` }}
            width='100%'
            height='100%'
            viewBox='0 0 120 148'
            fill='none'
            xmlns='http://www.w3.org/2000/svg'
            className='absolute inset-0 w-full h-full pointer-events-none z-50'
            preserveAspectRatio='xMidYMid meet'
        >
            <g filter={`url(#${filterId})`} className='glow-path'>
                <path
                    fillRule='evenodd'
                    clipRule='evenodd'
                    d='M129.328 -14.1909H94.5346C100.006 -1.2773 103.031 12.9137 103.031 27.8076C103.031 87.5731 54.3266 136.023 -5.75322 136.023C-6.6805 136.023 -7.60504 136.011 -8.52675 135.988V162.138C-7.60168 162.156 -6.67435 162.165 -5.7448 162.165C68.8538 162.165 129.328 102.008 129.328 27.7992V-14.1909ZM82.6917 27.7054C82.6917 12.5352 78.8276 -1.73715 72.0252 -14.1909H51.6895C60.3661 -2.46003 65.4925 12.0299 65.4925 27.7109C65.4925 66.7995 33.6381 98.487 -5.65604 98.487C-6.61751 98.487 -7.57454 98.468 -8.52675 98.4304V115.54C-7.57175 115.57 -6.61292 115.585 -5.6505 115.585C43.1394 115.585 82.6917 76.2401 82.6917 27.7054Z'
                    fill={`url(#${gradientId})`}
                />
            </g>
            <defs>
                <filter
                    id={filterId}
                    x='-12.5814'
                    y='-18.2455'
                    width='145.964'
                    height='184.466'
                    filterUnits='userSpaceOnUse'
                    colorInterpolationFilters='sRGB'
                >
                    <feFlood floodOpacity='0' result='BackgroundImageFix' />
                    <feBlend
                        mode='normal'
                        in='SourceGraphic'
                        in2='BackgroundImageFix'
                        result='shape'
                    />
                    <feGaussianBlur
                        stdDeviation='3'
                        result='effect1_foregroundBlur_9_1532'
                    />
                </filter>
                <linearGradient
                    id={gradientId}
                    x1='60.4007'
                    y1='-14.1909'
                    x2='60.4007'
                    y2='162.182'
                    gradientUnits='userSpaceOnUse'
                >
                    <stop stopColor={startColor} stopOpacity='0' />
                    <stop offset='0.505' stopColor={midColor} />
                    <stop offset='1' stopColor={endColor} stopOpacity='0' />
                </linearGradient>
            </defs>
        </svg>
    );
});

export default ItemGlow;
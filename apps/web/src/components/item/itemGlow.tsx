import { memo } from 'react';

interface ItemGlowProps {
  colors: string[];
  scale?: number;
}

const ItemGlow = memo(function ItemGlow({ colors, scale = 1 }: ItemGlowProps) {
  // Generate IDs once during initial render
  const uniqueId = Math.random().toString(36).substring(2, 11);
  const filterId = `filter-${uniqueId}`;
  const gradientId = `gradient-${uniqueId}`;

  // Calculate stop positions for each color
  const getGradientStops = () => {
    return colors.map((color, index) => {
      const offset = index / (colors.length - 1);
      // First and last colors should be transparent
      const isEndPoint = index === 0 || index === colors.length - 1;
      return (
        <stop
          key={`${color}-${index}`}
          offset={offset}
          stopColor={color}
          stopOpacity={isEndPoint ? '0' : '1'}
        />
      );
    });
  };

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none z-50"
      fill="none"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      style={{ transform: `scale(${scale})` }}
      viewBox="0 0 120 148"
      width="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g className="glow-path" filter={`url(#${filterId})`}>
        <path
          clipRule="evenodd"
          d="M129.328 -14.1909H94.5346C100.006 -1.2773 103.031 12.9137 103.031 27.8076C103.031 87.5731 54.3266 136.023 -5.75322 136.023C-6.6805 136.023 -7.60504 136.011 -8.52675 135.988V162.138C-7.60168 162.156 -6.67435 162.165 -5.7448 162.165C68.8538 162.165 129.328 102.008 129.328 27.7992V-14.1909ZM82.6917 27.7054C82.6917 12.5352 78.8276 -1.73715 72.0252 -14.1909H51.6895C60.3661 -2.46003 65.4925 12.0299 65.4925 27.7109C65.4925 66.7995 33.6381 98.487 -5.65604 98.487C-6.61751 98.487 -7.57454 98.468 -8.52675 98.4304V115.54C-7.57175 115.57 -6.61292 115.585 -5.6505 115.585C43.1394 115.585 82.6917 76.2401 82.6917 27.7054Z"
          fill={`url(#${gradientId})`}
          fillRule="evenodd"
        />
      </g>
      <defs>
        <filter
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
          height="184.466"
          id={filterId}
          width="145.964"
          x="-12.5814"
          y="-18.2455"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" mode="normal" result="shape" />
          <feGaussianBlur result="effect1_foregroundBlur_9_1532" stdDeviation="3" />
        </filter>
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id={gradientId}
          x1="60.4007"
          x2="60.4007"
          y1="-14.1909"
          y2="162.182"
        >
          {getGradientStops()}
        </linearGradient>
      </defs>
    </svg>
  );
});

export default ItemGlow;

import * as React from "react"
const Pattern = ({ color, className }: { color: string, className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={120} height={148} fill="none" className={className}>
    <g filter={`url(#a${color})`} opacity={0.1}>
      <path
        fill={`url(#b${color})`}
        fillRule="evenodd"
        d="M129.328-14.19H94.535c5.471 12.913 8.496 27.104 8.496 41.998 0 59.765-48.704 108.215-108.784 108.215-.927 0-1.852-.012-2.774-.035v26.149c.925.019 1.853.028 2.782.028 74.599 0 135.073-60.157 135.073-134.366v-41.99ZM82.692 27.704c0-15.17-3.864-29.442-10.667-41.896H51.69c8.677 11.73 13.804 26.22 13.804 41.902 0 39.088-31.855 70.776-71.149 70.776-.961 0-1.919-.019-2.87-.057v17.11c.954.03 1.913.045 2.876.045 48.79 0 88.342-39.345 88.342-87.88Z"
        clipRule="evenodd"
      />
    </g>
    <defs>
      <linearGradient
        id={`b${color}`}
        x1={60.401}
        x2={60.401}
        y1={-14.191}
        y2={162.182}
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#0F121C" stopOpacity={0} />
        <stop offset={0.505} stopColor={color} />
        <stop offset={1} stopColor="#0F121C" stopOpacity={0} />
      </linearGradient>
      <filter
        id={`a${color}`}
        width={145.964}
        height={184.465}
        x={-12.581}
        y={-18.245}
        colorInterpolationFilters="sRGB"
        filterUnits="userSpaceOnUse"
      >
        <feFlood floodOpacity={0} result="BackgroundImageFix" />
        <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur
          result="effect1_foregroundBlur_1_65"
          stdDeviation={2.027}
        />
      </filter>
    </defs>
  </svg>
)
export default Pattern

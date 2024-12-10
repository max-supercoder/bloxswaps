import * as React from "react"
const MultiColorPattern = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={119} height={148} fill="none" className={className}>
    <g filter="url(#a)" opacity={0.1}>
      <path
        fill="url(#b)"
        fillRule="evenodd"
        d="M128.924-14.2H94.13c5.472 12.914 8.496 27.105 8.496 41.999 0 59.765-48.704 108.215-108.784 108.215-.927 0-1.852-.012-2.773-.035v26.15c.925.018 1.852.028 2.782.028 74.598 0 135.073-60.158 135.073-134.367V-14.2ZM82.287 27.697c0-15.17-3.864-29.443-10.666-41.897H51.285c8.677 11.731 13.803 26.221 13.803 41.902 0 39.089-31.854 70.776-71.149 70.776-.961 0-1.918-.019-2.87-.056v17.109c.955.03 1.914.046 2.876.046 48.79 0 88.342-39.346 88.342-87.88Z"
        clipRule="evenodd"
      />
    </g>
    <defs>
      <linearGradient
        id="b"
        x1={51.791}
        x2={51.791}
        y1={147.982}
        y2={-0.009}
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#0F121C" stopOpacity={0} />
        <stop offset={0.201} stopColor="#D90000" />
        <stop offset={0.33} stopColor="#E0DA32" />
        <stop offset={0.435} stopColor="#01D803" />
        <stop offset={0.55} stopColor="#00D0DA" />
        <stop offset={0.695} stopColor="#3E0FD6" />
        <stop offset={0.796} stopColor="#DC06E0" />
        <stop offset={1} stopColor="#0F121C" stopOpacity={0} />
      </linearGradient>
      <filter
        id="a"
        width={145.964}
        height={184.482}
        x={-12.986}
        y={-18.254}
        colorInterpolationFilters="sRGB"
        filterUnits="userSpaceOnUse"
      >
        <feFlood floodOpacity={0} result="BackgroundImageFix" />
        <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feGaussianBlur
          result="effect1_foregroundBlur_136_1643"
          stdDeviation={2.027}
        />
      </filter>
    </defs>
  </svg>
)
export default MultiColorPattern

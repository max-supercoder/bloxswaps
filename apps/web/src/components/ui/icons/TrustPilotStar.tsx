// import { ISVGProps } from '@web/src/utls/types/SVGType';

import { SVGProps } from 'react';

interface TrustPilotStarProps {
  color?: string;
  strokeWidth?: number;
  svgProps?: Omit<SVGProps<SVGSVGElement>, 'ref'>;
}

const TrustPilotStar = ({ svgProps, color }: TrustPilotStarProps) => (
  <svg
    fill="none"
    height={13}
    viewBox="0 0 14 13"
    width={14}
    xmlns="http://www.w3.org/2000/svg"
    {...svgProps}
  >
    <path
      d="m10.953 12.836-3.641-2.61L9.83 9.103zm2.579-8.042L2.518 12.836l1.548-4.857L0 4.794h5.128L6.796 0l1.426 4.794z"
      fill={color || '#EEEFF2'}
    />
  </svg>
);
export default TrustPilotStar;

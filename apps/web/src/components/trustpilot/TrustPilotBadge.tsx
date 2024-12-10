'use client';

import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import React from 'react';

import TrustPilotRenderStars from './TrustPilotRenderStars';

export interface TrustPilotBadgeProps {
    stars: number;
    numberOfReviews: number;
}

const TrustPilotBadge = ({ stars, numberOfReviews }: TrustPilotBadgeProps) => {
    // const t = useTranslations('GENERAL');
    return (
        <Link
            href='https://www.trustpilot.com/review/bloxboom.com'
            target='_blank'
        >
            <div className='flex items-center max-md:mt-6 flex-col gap-2 w-fit'>
                <div className="flex items-center justify-center">
                    <span className='title font-semibold text-left max-md:w-full'>
                        Excellent
                    </span>
                    <div
                        className={clsx(
                            'flex flex-wrap items-center',
                            stars > 0 && 'md:ml-2',
                        )}
                    >
                        <TrustPilotRenderStars number={stars} />
                    </div>
                </div>
                <div className='flex items-center justify-center'>
                    <span className='p max-md:subtitle text-white/50 max-md:ml-1'>
                        {numberOfReviews} reviews on
                    </span>
                    <Image
                        width={18}
                        height={12}
                        src='/images/small-star.png'
                        quality={100}
                        className='shrink-0 ml-1.5 max-md:ml-1'
                        alt='ads'
                    />
                    <span className='p ml-1.5 max-md:ml-1 max-md:subtitle'>
                        TrustPilot
                    </span>
                </div>

            </div>
        </Link>
    );
};

export default TrustPilotBadge;

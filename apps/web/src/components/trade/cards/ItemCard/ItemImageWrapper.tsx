'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

import FallbackImage from '../icons/svgs/fallback.svg';

interface Props {
  itemImage: string;
  width: number;
  height: number;
  alt: string;
}

export default function ItemImageWrapper({ itemImage, width, height, alt }: Props) {
  const [imgSrc, setImgSrc] = useState(itemImage);

  // set image source
  useEffect(() => setImgSrc(itemImage), [itemImage]);

  return (
    <Image
      priority
      unoptimized
      alt={alt}
      className="m-auto z-0 object-cover"
      draggable={false}
      height={height}
      src={imgSrc}
      width={width}
      onError={() => setImgSrc(FallbackImage)}
    />
  );
}

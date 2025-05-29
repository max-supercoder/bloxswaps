'use client';

import NextImage from 'next/image';
import { useEffect, useState } from 'react';

import FallbackImageComponent from '../icons/svgs/fallback.svg';

interface Props {
  itemImage: string;
  width: number;
  height: number;
  alt: string;
}

export default function ItemImageWrapper({ itemImage, width, height, alt }: Props) {
  const [currentSrc, setCurrentSrc] = useState(itemImage);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setCurrentSrc(itemImage);
    setHasError(false);
  }, [itemImage]);

  if (hasError || !currentSrc) {
    return (
      <FallbackImageComponent
        alt={alt}
        className="m-auto z-0 object-cover"
        height={height}
        width={width}
      />
    );
  }

  return (
    <NextImage
      priority
      unoptimized
      alt={alt}
      className="m-auto z-0 object-cover"
      draggable={false}
      height={height}
      src={currentSrc}
      width={width}
      onError={() => {
        setHasError(true);
      }}
    />
  );
}

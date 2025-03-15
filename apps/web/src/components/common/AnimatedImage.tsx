'use client';

import { motion } from 'framer-motion';
import Image, { getImageProps } from 'next/image';
import { memo, useEffect } from 'react';

interface AnimatedImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  className?: string;
  containerClassName?: string;
  animation?: 'fade' | 'scale' | 'slideUp';
  prefetch?: boolean;
  shouldAnimate?: boolean;
  unoptimized?: boolean;
}

const animations = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 0.3 },
  },
  scale: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: 0.3 },
  },
  slideUp: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4 },
  },
};

const AnimatedImage = memo(
  ({
    src,
    alt,
    width = 150,
    height = 150,
    fill = false,
    priority = false,
    quality = 65,
    className = '',
    containerClassName = '',
    animation = 'fade',
    prefetch = false,
    shouldAnimate = false,
    unoptimized = false,
  }: AnimatedImageProps) => {
    // Prefetch high quality version
    useEffect(() => {
      if (!prefetch) return;

      try {
        const prefetchProps = getImageProps({
          width: width * 2,
          height: height * 2,
          quality: 80,
          src,
          alt,
        }).props;

        const img = new (window.Image as { new (): HTMLImageElement })();
        img.fetchPriority = 'low';
        img.decoding = 'async';

        if (prefetchProps.sizes) img.sizes = prefetchProps.sizes;
        if (prefetchProps.srcSet) img.srcset = prefetchProps.srcSet;
        if (prefetchProps.src) img.src = prefetchProps.src;
      } catch (e) {
        console.error('Failed to preload image:', src, e);
      }
    }, [src, width, height, alt, prefetch]);

    return (
      <motion.div
        key={`${src}-${shouldAnimate}`}
        className={`relative ${containerClassName}`}
        {...(shouldAnimate ? animations[animation] : { animate: { opacity: 1 } })}
      >
        <Image
          alt={alt}
          className={className}
          decoding={priority ? 'sync' : 'async'}
          fill={fill}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          priority={priority}
          quality={quality}
          sizes={`(max-width: 768px) ${width}px, ${width * 1.5}px`}
          src={src}
          unoptimized={unoptimized}
          width={width}
        />
      </motion.div>
    );
  }
);

AnimatedImage.displayName = 'AnimatedImage';

export default AnimatedImage;

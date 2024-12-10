'use client';

import { SanityImageSource } from '@sanity/image-url/lib/types/types';
import sanity from '@web/lib/sanity';
import NextImage, { ImageProps } from 'next/image';
import { useNextSanityImage } from 'next-sanity-image';

import styles from '@web/src/styles/components/BlogComponents.module.scss';

type ImageSerializerProps = SanityImageSource & {
    className?: string;
    alt: string;
    margin?: string;
    priority?: boolean;
};

export default function Image(props: ImageSerializerProps) {
    const imageProps = (useNextSanityImage(
        sanity,
        'node' in props ? props.node : props
    ) as unknown) as ImageProps;
    const alt: string =
        'node' in props ? props.node.alt ?? props.alt : props.alt;
    const caption: string = 'node' in props ? props.node.caption : '';
    const link: string = 'node' in props ? props.node.imageLink : '';

    return (
        <a className='h-fit w-fit' href={link}>
            <figure className={styles.imageFigure}>
                {imageProps && imageProps.src ? (
                    <NextImage
                        {...imageProps}
                        loader={undefined}
                        alt={alt}
                        sizes='100vw'
                        priority={props.priority}
                        style={{
                            width: '100%',
                            height: 'auto',
                        }}
                        unoptimized
                    />
                ) : (
                    <p>Image Not Available</p>
                )}
                {caption && (
                    <figcaption className='text-sm text-gray-600 text-center mt-2'>
                        {caption}
                    </figcaption>
                )}
            </figure>
        </a>
    );
}

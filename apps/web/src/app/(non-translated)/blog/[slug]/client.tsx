'use client';

import { Chip } from '@nextui-org/react';
import BlockContent from '@sanity/block-content-to-react';
import sanity from '@web/lib/sanity';
import urlFor from '@web/lib/sanity/image-url';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import serializers from '@web/src/components/blogs/Serializers';
import { BlogInterface } from '@web/src/types/sanity';
import clsx from 'clsx';
import dayjs from 'dayjs';
import Image from 'next/image';

const Client = ({
    blog,
}: {
    blog: BlogInterface;
    similarPosts: BlogInterface[];
}) => {

    return (
        <section className='section-page max-md:py-4 mx-auto flex w-full max-w-[calc(1020px+32px)] flex-col py-6 px-4'>

            <div className='bg-background-foreground max-md:p-4 mt-6 flex flex-col items-center gap-4 rounded-xl p-6'>
                <div className='max-md:grid-cols-1 grid grid-cols-2 items-start gap-4 w-full'>
                    {blog.image ?
                        <div className='relative h-[374px] w-full flex items-center rounded-xl'>
                            <Image
                                src={urlFor(blog.image).url()}
                                width={210}
                                height={210}
                                className='h-[374px] w-full object-cover rounded-xl absolute'
                                quality={100}
                                alt={blog.title}
                            />
                        </div>
                        : (
                            <div className='h-[374px] w-full flex items-center relative justify-center'>
                                <Image
                                    width={100}
                                    height={100}
                                    src='/images/bloxswaps-mascot.png'
                                    alt='bloxswaps-mascot'
                                    className='h-full w-full object-cover absolute rounded-xl'
                                    draggable={false}
                                />
                            </div>
                        )}
                    <div className='flex h-full flex-col'>
                        <h1 className='h0 max-md:h2 gradient-text bg-redG text-ellipsis'>
                            {blog.title}
                        </h1>
                        <p
                            className={clsx(
                                'p text-foreground mt-4',
                                'text-[18px]'
                            )}
                        >
                            {blog.short}
                        </p>
                        <div className='mt-auto flex flex-wrap items-center justify-between gap-2 pt-4'>
                            <div className='flex gap-2'>

                                {blog.tags?.map((tag, key) => (
                                    <Chip
                                        key={key}
                                        classNames={{
                                            base: 'rounded-md px-2 h-8 bg-[#303336]',
                                            content: 'px-0 subtitle',
                                        }}
                                    >
                                        {tag.title}
                                    </Chip>
                                ))}
                            </div>
                            <div className='flex flex-wrap items-center gap-3'>
                                {/* <div className='flex items-center gap-1'>
                                    <PasswordEyeOpenIcon
                                        props={{
                                            className: 'small-icon',
                                        }}
                                    />
                                    <span className='p text-foreground-foreground'>
                                        {views}
                                    </span>
                                </div> */}
                                <div className='flex items-center gap-1'>

                                    <span className='p text-foreground-foreground'>
                                        {dayjs(
                                            new Date(blog._createdAt)
                                        ).format('DD MMM YYYY')}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <article>
                    <BlockContent
                        blocks={blog.body}
                        imageOptions={{ w: 768, fit: 'max' }}
                        serializers={serializers}
                        {...sanity.config()}
                    />
                </article>
            </div>
        </section>
    );
};

export default Client;

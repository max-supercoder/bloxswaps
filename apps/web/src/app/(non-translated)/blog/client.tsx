'use client';

import {
    Button,
    Chip,
    Spinner,
} from '@nextui-org/react';
import urlFor from '@web/lib/sanity/image-url';
import BlogCard from '@web/src/components/blogs/BlogCard';
import { BlogInterface, TopicInterface } from '@web/src/types/sanity';
import dayjs from 'dayjs';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

interface IBlogClient {
    featuredPost: BlogInterface;
    posts: BlogInterface[];
    topic?: string;
    topics: TopicInterface[];
}

const Client = ({ featuredPost, posts, topics, topic }: IBlogClient) => {
    if (!featuredPost) return notFound();

    return (
        <section className='section-page max-md:py-8 mx-auto flex w-full max-w-[calc(1020px+32px)] flex-col items-center py-12 px-4'>
            <div className='fixed h-[100vh] w-full flex justify-center overflow-hidden top-0 left-0 z-0'>
                <div
                    className='flex justify-center min-w-[120dvw] h-[94dvh] rounded-b-[700px] relative'
                    style={{
                        maskImage: 'radial-gradient(closest-side, #1d162c4f, #1d162c75, transparent)',
                        WebkitMaskImage: 'radial-gradient(closest-side, #1d162c4f, #1d162c75, transparent)'
                    }}
                >
                    <Image
                        priority
                        unoptimized
                        alt='bg-hero'
                        height={100}
                        width={100}
                        src='/images/bloxswaps-bg.png'
                        className='object-cover h-[98%] w-[100dvw] z-0'
                    />
                </div>
            </div>
            <div className='relative z-1 w-full'>
                <h1 className='h0 max-md:h2 text-primary text-center mt-6 mb-2'>
                    Blogs
                </h1>
                <HeroBlog blog={featuredPost} />

                {posts.length > 0 ? (
                    <div className='w-full'>
                        <div className='max-md:[grid-template-columns:repeat(auto-fill,minmax(276px,1fr))] mt-4 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(329px,1fr))]'>
                            {posts.map((blog) => (
                                <BlogCard {...blog} key={blog.slug} />
                            ))}
                        </div>
                    </div>
                ) : (
                    <div>
                        <p className='mt-4 text-foreground-foreground'>
                            No other posts found for this game and topic. Please
                            check again later.
                        </p>
                    </div>
                )}
            </div>
        </section>
    );
};

export default Client;


const HeroBlog = ({ blog }: { blog: BlogInterface }) => {

    return (
        <div className='bg-background-foreground w-full max-md:hidden mt-9 flex items-center gap-4 rounded-xl p-4'>
            {blog.image ?
                (<div className='relative h-[374px] w-full flex items-center rounded-xl'>
                    <Image
                        src={urlFor(blog.image).url()}
                        width={210}
                        height={210}
                        className='h-[374px] w-full object-cover absolute rounded-xl'
                        quality={100}
                        alt={blog.title}
                    />
                </div>
                ) : (
                    <div className='h-[374px] w-full flex items-center justify-center'>
                        <Spinner className='w-10 h-10' />
                    </div>
                )}
            <div className='flex flex-col gap-6 w-full'>
                <div className='flex items-center justify-between gap-4'>
                    <div className='flex items-center gap-2'>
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
                    <div className='flex items-center gap-1.5'>
                        {/* <ClockIcon
                            props={{
                                className: 'small-icon',
                            }}
                        /> */}
                        <span className='p text-foreground-foreground'>
                            {dayjs(new Date(blog._createdAt)).format(
                                'DD MMM YYYY'
                            )}
                        </span>
                    </div>
                </div>
                <div>
                    <h2 className='h2 gradient-text bg-redG line-clamp-3 text-ellipsis'>
                        {blog.title}
                    </h2>
                    <p className='subtitle text-foreground-foreground mt-2'>
                        {blog.short}
                    </p>
                </div>
                <Link href={`/blog/${blog.slug}`} passHref>
                    <Button

                    >
                        Read article
                    </Button>
                </Link>
            </div>
        </div>
    );
};

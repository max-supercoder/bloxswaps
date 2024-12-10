import { Card, CardBody, CardHeader, Chip } from '@nextui-org/react';
import urlFor from '@web/lib/sanity/image-url';
import { BlogInterface } from '@web/src/types/sanity';
import dayjs from 'dayjs';
import Image from 'next/image';
import Link from 'next/link';

export const getGameName = (game: string) => {
    switch (game) {
        case 'am':
            return 'Adopt Me';
        case 'mm2':
            return 'Murder Mystery 2';
        case 'bf':
            return 'Blox Fruits';
        case 'ttd':
            return 'Toilet Tower Defense';
        case 'ps99':
            return 'Pet Simulator 99'
    }
}

export const getImageName = (game: string) => {
    switch (game) {
        case 'am':
            return 'am';
        case 'mm2':
            return 'mm2';
        case 'bf':
            return 'bf';
        case 'ttd':
            return 'ttd';
        case 'ps99':
            return 'ps99'
    }
}


const BlogCard = (blog: BlogInterface) => {

    return (
        <Link href={`/blog/${blog.slug}`} className='block'>
            <Card
                disableRipple
                as='div'
                isPressable
                shadow='none'
                classNames={{
                    base: 'p-4 w-full bg-background-foreground gap-3 rounded-xl group h-[100%]',
                    header: 'p-0 rounded-lg relative',
                    body: 'p-0 flex flex-col gap-3',
                    footer: 'p-0',
                }}
            >
                <CardHeader>
                    {blog.image ?
                        (<div className='relative h-[222px] w-full flex items-center rounded-xl'>
                            <Image
                                src={urlFor(blog.image).url()}
                                width={110}
                                height={110}
                                className='max-h-[222px] w-full object-cover rounded-xl absolute'
                                quality={100}
                                alt={blog.title}
                            />
                        </div>) : (
                            <div className='h-[222px] bg-red-800/40 w-full flex items-center justify-center rounded-xl'>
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
                </CardHeader>
                <CardBody>
                    <div className='grid grid-cols-[1fr_85px] gap-2'>
                        <div className='inline-flex [&::-webkit-scrollbar]:h-[2px] w-full overflow-y-hidden items-center gap-1'>


                            {blog.tags?.map((tag, key) => (
                                <Chip
                                    key={key}
                                    classNames={{
                                        base: 'rounded-md px-2 h-[18px] bg-[#303336]',
                                        content: 'px-0 text-xs',
                                    }}
                                >
                                    {tag.title}
                                </Chip>
                            ))}
                        </div>
                        <div className='flex items-center gap-1 mb-0.5'>

                            <span className='text-xs text-foreground-foreground'>
                                {dayjs(new Date(blog._createdAt)).format(
                                    'DD MMM YYYY'
                                )}
                            </span>
                        </div>
                    </div>
                    <div>
                        <p className='p gradient-text bg-redG line-clamp-2 text-ellipsis font-semibold'>
                            {blog.title}
                        </p>
                        <p className='subtitle group-hover:text-foreground  text-foreground-foreground line-clamp-4 mt-2 text-ellipsis transition-colors'>
                            {blog.short}
                        </p>
                    </div>
                </CardBody>
            </Card>
        </Link>
    );
};
export default BlogCard;

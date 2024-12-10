import sanity from '@web/lib/sanity';
import Client from '@web/src/app/(non-translated)/blog/[slug]/client';
import { BlogInterface } from '@web/src/types/sanity';
import generateSEO from '@web/src/utls/seo';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';

async function getBlogPost(slug: string): Promise<BlogInterface | undefined> {
    return sanity.fetch(
        '*[_type == "post" && slug.current == $id] | order(_createdAt desc){_createdAt,"image": image.asset->url,title, "topic": topic->title, "slug": slug.current,body,game,short,conclusions[]->,tags[]->, author->}[0]',
        { id: slug },
        { next: { tags: ['post'] } }
    );
}

export const generateStaticParams = async () => {
    const paths: string[] = await sanity.fetch(
        '*[_type == "post" && defined(slug.current)][].slug.current',
        {},
        { next: { tags: ['post'] } }
    );
    const newPaths = paths.map(post => ({ slug: post }));

    return newPaths;
};

interface BlogPostProps {
    params: { slug: string };
}

export async function generateMetadata({
    params: { slug },
}: BlogPostProps): Promise<Metadata> {
    const post: BlogInterface | undefined = await getBlogPost(slug);
    return generateSEO({
        title: post?.title,
        description: post?.short,
        openGraph: {
            title: post?.title,
            description: post?.short,
            images: `/api/blog/${post?.slug}/og.png?title=${encodeURIComponent(
                post?.title ?? ''
            )}&image=${encodeURIComponent(post?.image ?? '')}&game=${post?.game}&tag=${post?.tags?.[0].title}&topic=${post?.topic}`,
        },
    });
}

async function getSimilarBlogs(
    slug: string,
    game: string
): Promise<BlogInterface[]> {
    return sanity.fetch(
        '*[_type == "post" && slug != null && slug.current != $id && game == $game] | order(_createdAt desc)[0...6]{_createdAt,"image": image.asset->url,title, "topic": topic->title, "slug": slug.current,body,short,game,tags[]->, author->}',
        { id: slug, game: game },
        { next: { tags: ['post'] } }
    );
}

const Index = async ({ params: { slug } }: BlogPostProps) => {
    const blog = await getBlogPost(slug);

    if (!blog) notFound();
    const similarPosts = await getSimilarBlogs(slug, blog.game ?? 'Roblox');

    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: blog.title,
        image: [blog.image],
        datePublished: blog._createdAt,
        dateModified: blog._createdAt,
        author: [
            {
                '@type': 'Person',
                name: blog.author.name,
                url: `https://bloxswaps.vercel.app/user/${blog.author._id}`,
            },
        ],
    };

    return (
        <>
            <script
                type='application/ld+json'
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <Client blog={blog} similarPosts={similarPosts} />
        </>
    );
};

export default Index;

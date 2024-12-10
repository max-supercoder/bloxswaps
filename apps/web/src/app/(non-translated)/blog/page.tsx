import Client from '@web/src/app/(non-translated)/blog/client';
import generateSEO from '@web/src/utls/seo';
import { Metadata } from 'next';
import { unstable_setRequestLocale } from 'next-intl/server';

import getBlogList, { getTopics } from './action';

export async function generateMetadata(): Promise<Metadata> {
    return generateSEO({
        title: 'Murder Mystery 2 Blogs - BloxSwaps',
        description: 'Explore Bloxswaps blogs.',
    });
}

const Index = async ({ searchParams }: { searchParams: { topic: string } }) => {
    unstable_setRequestLocale('en');
    const topics = await getTopics();
    const list = await getBlogList({
        game: '',
        topic: searchParams.topic === 'all' ? '*' : searchParams.topic,
    });
    const [featuredPost, ...initialPosts] = list.items;

    return (
        <Client
            featuredPost={featuredPost}
            posts={initialPosts}
            topics={topics !== undefined ? topics : []}
            topic={searchParams.topic}
        />
    );
};

export default Index;

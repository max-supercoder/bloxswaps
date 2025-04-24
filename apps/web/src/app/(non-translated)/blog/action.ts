'use server';

import { addToast } from '@heroui/react';
import sanity from '@web/lib/sanity';
import { BlogInterface, TopicInterface } from '@web/src/types/sanity';

export default async function getBlogList({ start = 0, limit = 1000, game = '', topic = '*' }) {
  try {
    const query =
      game.length === 0
        ? `{
                        "items": *[_type == "post" && slug != null] | order(_createdAt desc) [${start}...${
                          start + limit
                        }]{_createdAt,"image": image.asset->url,title, "topic": topic->title, "slug": slug.current,game,short,tags[]->, author->},
                        "total": count(*[_type == "post" && slug != null])
                    }`
        : `{
                        "items": *[_type == "post" && slug != null && game == "${game}" && topic->title match "${topic}"] | order(_createdAt desc) [${start}...${
                          start + limit
                        }]{_createdAt,"image": image.asset->url,title,"topic": topic->title, "slug": slug.current, game, short, tags[]->, author->},
                        "total": count(*[_type == "post" && slug != null && game == "${game}"])
                }`;
    const blogs: { items: BlogInterface[]; total: number } = await sanity.fetch(
      query,
      {},
      { next: { tags: ['blog'] } }
    );
    return blogs;
  } catch (e) {
    addToast({
      title: 'Error',
      description: 'Something went wrong while fetching blog posts',
      color: 'danger',
    });
    throw new Error('Something went wrong while fetching blog posts');
  }
}

export async function getTopics() {
  try {
    const query = `
            *[_type == "topic"] | order(_createdAt desc){_createdAt,title, "image": image.asset->url}
        `;
    const topics: TopicInterface[] = await sanity.fetch(query, {}, { next: { tags: ['topics'] } });
    return topics;
  } catch (e) {
    // eslint-disable-next-line no-console
    addToast({
      title: 'Error',
      description: 'Something went wrong while fetching blog posts topics',
      color: 'danger',
    });
  }
}

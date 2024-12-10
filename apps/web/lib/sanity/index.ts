import { createClient } from '@sanity/client';
import { BlogInterface } from '@web/src/types/sanity';

const sanity = createClient({
    projectId: 'sppayy1m',
    dataset: 'production',
    useCdn: true,
    apiVersion: '2022-03-07'
});

export default sanity;


export async function getBlogList() {
    const blogs: { items: BlogInterface[]; total: number } = await sanity.fetch(
        `{
            "items": *[_type == "post" && slug != null] | order(_createdAt desc){_createdAt,"image": image.asset->url,title,"slug": slug.current,short,tags[]->, author->},
            "total": count(*[_type == "post" && slug != null]) 
        }`
    );
    return blogs;
}

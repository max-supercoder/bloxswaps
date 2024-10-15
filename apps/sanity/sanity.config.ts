import { visionTool } from '@sanity/vision';
import { defineConfig } from 'sanity';
import { deskTool } from 'sanity/desk';
import { media } from 'sanity-plugin-media';

import schemaTypes from './schemas';

export default defineConfig({
    name: 'default',
    title: 'Bloxswaps',
    projectId: 'sppayy1m', //todo: create sanity project
    dataset: 'production',
    plugins: [deskTool(), visionTool(), media()],
    document: {
        // prev is the result from previous plugins and thus can be composed
        productionUrl: async (prev, context) => {
            // context includes the client and other details
            const { getClient, dataset, document } = context;
            const client = getClient({ apiVersion: '2023-05-31' });

            if (document._type === 'post') {
                const slug = await client.fetch(
                    `*[_type == 'routeInfo' && post._ref == $postId][0].slug.current`,
                    { postId: document._id }
                );

                const params = new URLSearchParams();
                params.set('preview', 'true');
                params.set('dataset', dataset);

                return `http://localhost:3000/posts/${slug}?${params}`;
            }

            return prev;
        },
    },
    schema: {
        types: schemaTypes,
    },
});

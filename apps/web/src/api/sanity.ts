import { createClient } from '@sanity/client';

export default createClient({
    projectId: '26g8tft3',
    dataset: 'prod',
    useCdn: true,
    apiVersion: '2023-08-23',
});

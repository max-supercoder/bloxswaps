import { env } from '@web/env.mjs';
import { createClient } from 'contentful';

const space = env.CONTENTFUL_SPACE_ID;
const accessToken = env.CONTENTFUL_ACCESS_TOKEN;
const previewAccessToken = env.CONTENTFUL_PREVIEW_ACCESS_TOKEN;
const host = 'cdn.contentful.com';

if (!space || !accessToken) {
  throw new Error(
    'Contentful space ID and access token must be provided in environment variables.'
  );
}

export const contentfulClient = createClient({
  space: space,
  accessToken: accessToken,
  host: host, // Use 'preview.contentful.com' for preview API
});

// Optional: Client for previewing draft content
let contentfulPreviewClient;
if (previewAccessToken) {
  contentfulPreviewClient = createClient({
    space: space,
    accessToken: previewAccessToken,
    host: 'preview.contentful.com',
  });
}

export { contentfulPreviewClient };

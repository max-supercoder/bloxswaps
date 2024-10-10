import { Metadata } from 'next';

const defaultSEO: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_DOMAIN ?? ''),
    title: process.env.NEXT_PUBLIC_SITE_NAME,
    description: process.env.NEXT_PUBLIC_SITE_DESCRIPTION,
    openGraph: {
        type: 'website',
        url: process.env.NEXT_PUBLIC_SITE_DOMAIN,
        title: process.env.NEXT_PUBLIC_SITE_TITLE,
        siteName: process.env.NEXT_PUBLIC_SITE_NAME,
        description: process.env.NEXT_PUBLIC_SITE_DESCRIPTION,
        locale: 'en_IE',
        images: [
            {
                url: '', //todo: add logo
                alt: 'bloxswaps Logo',
            },
        ],
    },
    twitter: {
        creator: process.env.NEXT_PUBLIC_SITE_TWITTER,
        site: process.env.NEXT_PUBLIC_SITE_DOMAIN,
        card: 'summary_large_image',
    },
    // themeColor: '#2e40db'
};

export default function generateSEO(props: Metadata = {}): Metadata {
    // console.log(props);
    // Merge the default and provided so that overwriting any mirrored-from fields propagates
    const seo: Metadata = { ...defaultSEO, ...props };
    // Add to title
    seo.title += ' | bloxswaps';
    // Populate
    seo.openGraph = {
        ...seo.openGraph,
        title: seo.title || undefined,
        description: seo.description || undefined,
    };
    seo.twitter = {
        ...seo.twitter,
        site: seo.openGraph?.url?.toString(),
        title: seo.openGraph.title || undefined,
        images: seo.openGraph.images,
        description: seo.openGraph.description,
    };
    if (process.env.NEXT_PUBLIC_API_HOST?.includes('dev')) {
        seo.robots = {
            index: false,
        };
    }

    // Merge the provided back in (again) so that overwriting any mirrored-to fields is retained
    return { ...seo, ...props };
}

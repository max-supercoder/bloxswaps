import imageUrlBuilder from '@sanity/image-url';
import sanity from '@web/lib/sanity';

const builder = imageUrlBuilder(sanity);

function urlFor(source: string) {
    return builder.image(source);
}

export default urlFor;

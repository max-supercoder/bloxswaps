import { SanityImageObject } from '@sanity/image-url/lib/types/types';

export interface TagInterface {
    _createdAt: string;
    _id: string;
    _rev: string;
    _type: string;
    _updatedAt: string;
    description: string;
    title: string;
    type: string;
}


export interface ConclusionInterface {
    _createdAt: string;
    _id: string;
    _rev: string;
    _type: string;
    _updatedAt: string;
    description: string;
    title: string;
}

export interface AuthorInterface {
    _createdAt: string;
    _id: string;
    _rev: string;
    _type: string;
    _updatedAt: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    image: any;
    name: string;
}

export interface BlogInterface {
    short: string;
    slug: string;
    tags?: TagInterface[];
    topic?: string;
    conclusions?: ConclusionInterface[];
    author: AuthorInterface;
    title: string;
    body: string;
    _createdAt: string;
    image: string | null;
    game?: string;
}

export interface TopicInterface {
    title: string;
    image: string | null;
}

export interface SponsorInterface {
    name: string;
    image: SanityImageObject;
    link: string;
    subscribers: number;
}
// app/api/revalidate/route.ts
import { getContentfulClient } from '@web/src/lib/contentful/contentfulClient';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const secret = request.headers.get('secret');
  if (!secret) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { sys } = body;

  const contentfulClient = await getContentfulClient();
  const entry = await contentfulClient.GetBlogById({
    id: sys.id,
  });

  if (!entry) {
    return NextResponse.json({ message: 'Blog not found' }, { status: 404 });
  }

  try {
    const slug = entry.blogCollection?.items[0]?.slug;
    if (!slug) {
      throw new Error('Slug not found');
    }
    const locale = entry.blogCollection?.items[0]?.locale;

    const path = locale === 'en' ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

    await revalidatePath(path);
    await revalidatePath(`/${locale === 'en' ? '' : `${locale}/`}blog`);
    await revalidatePath('/sitemap.xml');
    return NextResponse.json({ revalidated: true, path });
  } catch (error) {
    return NextResponse.json(
      { message: 'Revalidation error', error: (error as Error).message },
      { status: 500 }
    );
  }
}

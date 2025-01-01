import { isValidSignature, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

const { SANITY_WEBHOOK_SECRET } = process.env;

// eslint-disable-next-line import/prefer-default-export
export async function POST(req: NextRequest): Promise<NextResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body: any = await req?.json();
  const signature = req.headers.get(SIGNATURE_HEADER_NAME);

  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const isValid = await isValidSignature(JSON.stringify(body), signature!, SANITY_WEBHOOK_SECRET!);

  // Validate signature
  if (!isValid) {
    // eslint-disable-next-line no-console
    console.error('Invalid signature');
    return NextResponse.json({ status: 401, revalidated: false, message: 'Invalid signature' });
  }

  try {
    const pathToRevalidate = `/blog/${body?.slug?.current}`;
    // eslint-disable-next-line no-console
    console.log(`Revalidating on demand blog: ${pathToRevalidate}`);
    revalidatePath(pathToRevalidate);
    return NextResponse.json({ status: 200, revalidated: true, now: Date.now() });
  } catch (err) {
    // Could not revalidate. The stale page will continue to be shown until
    // this issue is fixed.
    return NextResponse.json({
      status: 500,
      revalidated: false,
      message: 'Error while revalidating',
    });
  }
}

export const isProd = process.env.NODE_ENV === "production";
export const isLocal = process.env.NODE_ENV === "development";

export const showLogger = isLocal
  ? true
  : // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    (process.env.NEXT_PUBLIC_SHOW_LOGGER === "true" ?? false);

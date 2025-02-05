import { Link } from '@web/src/i18n/routing';
import SerializerProps from '@web/src/types/sanity/Blog';

export default function NextLink(props: SerializerProps) {
  if (!props.mark) return null;
  return <Link href={props.mark.href}>{props.children}</Link>;
}

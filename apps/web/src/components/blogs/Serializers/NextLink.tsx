import { Link } from '@web/src/i18n/navigation';
import SerializerProps from '@web/src/types/sanity/Blog';

export default function NextLink(props: SerializerProps) {
  if (!props.mark) return null;
  return <Link href={{ pathname: props.mark.href as any }}>{props.children}</Link>;
}

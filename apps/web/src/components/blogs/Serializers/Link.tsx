import SerializerProps from '@web/src/types/sanity/Blog';

export default function Link(props: SerializerProps) {
  if (!props.mark) return null;

  return (
    <a
      className="underline text-white"
      href={props.mark.href}
      rel={props.mark.nofollow ? 'nofollow noopener noreferrer' : 'noopener noreferrer'}
      target="_blank"
    >
      {props.children}
    </a>
  );
}

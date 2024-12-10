import SerializerProps from '@web/src/types/sanity/Blog';

export default function Link(props: SerializerProps) {
    if (!props.mark) return null;

    return (
        <a
            href={props.mark.href}
            rel={
                props.mark.nofollow
                    ? 'nofollow noopener noreferrer'
                    : 'noopener noreferrer'
            }
            target='_blank'
            className='underline text-white'
        >
            {props.children}
        </a>
    );
}

import SerializerProps from '@web/src/types/sanity/Blog';
import clsx from 'clsx';

import styles from '@web/src/styles/components/BlogComponents.module.scss';

export default function Block(props: SerializerProps) {
    switch (props.node.style) {
        case 'table':
            return <table>{props.children}</table>;
        case 'h1':
            return (
                <h1
                    className={clsx(
                        styles.headTag,
                        'gradient-text bg-greenG mb-3 !text-transparent'
                    )}
                >
                    {props.children}
                </h1>
            );
        case 'h2':
            return <h2 className={styles.headTag}>{props.children}</h2>;
        case 'h3':
            return <h3 className={styles.headTag}>{props.children}</h3>;
        case 'h4':
            return <h4 className={styles.headTag}>{props.children}</h4>;
        default:
            return <p className={styles.paragraph}>{props.children}</p>;
    }
}

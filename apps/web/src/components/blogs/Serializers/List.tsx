import SerializerProps from '@web/src/types/sanity/Blog';

import styles from '@web/src/styles/components/BlogComponents.module.scss';

export default function List(props: SerializerProps) {
    return <ul className={styles.list}>{props.children}</ul>;
}

import SerializerProps from '@web/src/types/sanity/Blog';

import styles from '@web/src/styles/components/BlogComponents.module.scss';

export default function ListItem(props: SerializerProps) {
    return <li className={styles.listItem}>{props.children}</li>;
}

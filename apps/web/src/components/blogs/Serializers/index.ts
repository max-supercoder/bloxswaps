import Block from './Block';
import Image from './Image';
import Link from './Link';
import List from './List';
import ListItem from './ListItem';
import NextLink from './NextLink';
import { SanityTable, SanityTableRow } from './Table';

const serializers = {
    types: {
        image: Image,
        block: Block,
        table: SanityTable,
        tableRow: SanityTableRow
    },
    marks: {
        link: Link,
        nextlink: NextLink
    },
    list: List,
    listItem: ListItem
};

export default serializers;

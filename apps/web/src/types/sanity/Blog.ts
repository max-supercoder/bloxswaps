export interface MarkDef {
    _key: string;
    _type: string;
    href: string;
    nofollow?: boolean;
}

export interface Child {
    _key: string;
    _type: string;
    marks: string[][];
    text: string;
}

export default interface SerializerProps {
    node: Node;
    serializers: Serializers;
    index: number;
    options: Options;
    mark?: MarkDef;
    children: string[];
}

interface Options {
    projectId: string;
    dataset: string;
    imageOptions: {
        w: number;
        fit: string;
    };
    ignoreUnknownTypes: boolean;
}

interface Serializers {
    types: object;
    marks: object;
    unknownMark: string;
    container: string;
    empty: string;
}

interface Node {
    _key: string;
    _type: string;
    children?: Child[];
    level?: number;
    listItem?: string;
    markDefs?: MarkDef[];
    style?: string;
    code?: string;
    language?: string;
}
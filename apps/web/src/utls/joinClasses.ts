export type ClassName = string | null | undefined | false;

/**
 * Joins class names together, removing nullish values.
 * @param classes The class names to join.
 * @returns The joined class names.
 */
export function joinClasses(...classes: (ClassName | ClassName[])[]) {
    return classes
        .flat(1)
        .filter((c) => c && typeof c === 'string')
        .join(' ');
}

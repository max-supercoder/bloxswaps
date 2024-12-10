import React from 'react';

interface WrappedTranslationProps {
    message: string;
    renderComponent: (messagePart: string) => JSX.Element;
}

export default function WrappedTranslation({
    message,
    renderComponent,
}: WrappedTranslationProps) {
    const [prefix, infix, postfix] = message.split('<>') as string[];

    return (
        <>
            {prefix}
            {renderComponent(infix)}
            {postfix}
        </>
    );
}

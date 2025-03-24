import { cn } from '@web/src/lib/utils';
import Link, { LinkProps } from 'next/link';
import * as React from 'react';

export type UnstyledLinkProps = {
  href: string;
  children: React.ReactNode;
  openNewTab?: boolean;
  className?: string;
  nextLinkProps?: Omit<LinkProps, 'href'>;
} & Omit<React.ComponentPropsWithoutRef<'a'>, 'href' | 'ref'>;

// This is a workaround for React 19's stricter type checking
const UnstyledLink = React.forwardRef<HTMLAnchorElement, UnstyledLinkProps>(
  ({ children, href, openNewTab, className, nextLinkProps, ...rest }, ref) => {
    const isNewTab =
      openNewTab !== undefined
        ? openNewTab
        : href && !href.startsWith('/') && !href.startsWith('#');

    if (!isNewTab) {
      const linkProps = {
        ...nextLinkProps,
        className,
        href,
      };

      // Using the Link component directly with type assertion
      return React.createElement(Link, { ...linkProps, ref } as any, children);
    }

    return (
      <a
        ref={ref}
        href={href}
        rel="noopener noreferrer"
        target="_blank"
        {...rest}
        className={cn('cursor-newtab', className)}
      >
        {children}
      </a>
    );
  }
);

UnstyledLink.displayName = 'UnstyledLink';

export default UnstyledLink;

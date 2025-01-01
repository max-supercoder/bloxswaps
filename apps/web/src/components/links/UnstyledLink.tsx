import { cn } from '@web/src/lib/utils';
import Link, { LinkProps } from 'next/link';
import * as React from 'react';

export type UnstyledLinkProps = {
  href: string;
  children: React.ReactNode;
  openNewTab?: boolean;
  className?: string;
  nextLinkProps?: Omit<LinkProps, 'href'>;
} & React.ComponentPropsWithRef<'a'>;

const UnstyledLink = React.forwardRef<HTMLAnchorElement, UnstyledLinkProps>(
  ({ children, href, openNewTab, className, nextLinkProps, ...rest }, ref) => {
    const isNewTab =
      openNewTab !== undefined
        ? openNewTab
        : href && !href.startsWith('/') && !href.startsWith('#');

    if (!isNewTab) {
      return (
        <Link ref={ref} className={className} href={href} {...rest} {...nextLinkProps}>
          {children}
        </Link>
      );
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

'use client';

import * as React from 'react';
import NextLink, { LinkProps as NextLinkProps } from 'next/link';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const linkVariants = cva(
  'underline-offset-2 hover:underline',
  {
    variants: {
      variant: {
        default: 'text-primary dark:text-[var(--sidebar-primary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface LinkProps extends NextLinkProps, React.HTMLAttributes<HTMLAnchorElement>, VariantProps<typeof linkVariants> {}

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
  ({ className, variant, prefetch, ...props }, ref) => {
    return (
      <NextLink
        className={cn(linkVariants({ variant, className }))}
        prefetch={prefetch}
        ref={ref}
        {...props}
      />
    );
  }
);
Link.displayName = 'Link';

export { Link, linkVariants };
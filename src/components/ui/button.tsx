import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { twMerge } from 'tailwind-merge';
import type { ComponentProps } from 'react';
const variants = cva('inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50', {
  variants: {
    variant: {
      default: 'primary',
      outline: 'outline-btn',
      destructive: 'danger'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
});
export function Button({
  asChild,
  variant,
  className,
  ...props
}: ComponentProps<'button'> & {
  asChild?: boolean;
  variant?: 'outline' | 'default' | 'destructive';
}) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={twMerge(variants({
    variant
  }), className)} {...props} />;
}

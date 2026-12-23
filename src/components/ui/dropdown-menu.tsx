import * as Radix from '@radix-ui/react-dropdown-menu';
import { Ellipsis } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
// shadcn/ui dropdown for the less used actions of a table row.
export function MoreMenu({ label, children }: { label: string; children: ReactNode }) {
  return <Radix.Root modal={false}>
    <Radix.Trigger className="more" aria-label={label}><Ellipsis /></Radix.Trigger>
    <Radix.Portal><Radix.Content className="menu" align="end" sideOffset={6} collisionPadding={10}>{children}</Radix.Content></Radix.Portal>
  </Radix.Root>;
}
export const MenuItem = ({ danger, ...props }: ComponentProps<typeof Radix.Item> & { danger?: boolean }) => <Radix.Item className={'menu-item' + (danger ? ' risky' : '')} {...props} />;

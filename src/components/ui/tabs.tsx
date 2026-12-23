import * as Radix from '@radix-ui/react-tabs';
import type { ComponentProps } from 'react';
// shadcn/ui tabs, coloured by the app's own tokens in style.css.
export const Tabs = (props: ComponentProps<typeof Radix.Root>) => <Radix.Root className="tabs" {...props} />;
export const TabsList = (props: ComponentProps<typeof Radix.List>) => <Radix.List className="tabs-list" {...props} />;
export const TabsTrigger = (props: ComponentProps<typeof Radix.Trigger>) => <Radix.Trigger className="tabs-trigger" {...props} />;
export const TabsContent = (props: ComponentProps<typeof Radix.Content>) => <Radix.Content className="tabs-content" {...props} />;

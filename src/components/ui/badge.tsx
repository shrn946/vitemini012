import type { ReactNode } from 'react';
export function Badge({ tone = '', children }: { tone?: '' | 'good' | 'warn' | 'muted'; children: ReactNode }) {
  return <span className={'badge ' + tone}>{children}</span>;
}

import type { PropsWithChildren } from 'react';
export const ResponsiveContainer = ({
  children
}: PropsWithChildren) => children;
export const Bar = () => null,
  CartesianGrid = Bar,
  Tooltip = Bar,
  XAxis = Bar,
  YAxis = Bar;
export function BarChart({
  data
}: {
  data: {
    name: string;
    value: number;
  }[];
}) {
  const max = Math.max(...data.map(d => d.value), 1);
  return <div className="scroll">{data.map(d => <div className="row" key={d.name}>{d.name}
      <meter value={d.value} max={max} />{d.value}</div>)}</div>;
}

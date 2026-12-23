// @ts-ignore The offline build resolves Recharts to the accessible fallback.
import * as Charts from 'recharts';
export default function Chart({
  data
}: {
  data: {
    name: string;
    value: number;
  }[];
}) {
  const {
    ResponsiveContainer,
    BarChart,
    CartesianGrid,
    Bar,
    XAxis,
    YAxis,
    Tooltip
  } = Charts;
  return <div className="chart"><ResponsiveContainer width="100%" height={260}><BarChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--stroke)" />
        <XAxis dataKey="name" fontSize={11} stroke="var(--muted)" tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis fontSize={11} width={48} stroke="var(--muted)" tickLine={false} axisLine={false} tickFormatter={(n: number) => n.toLocaleString('en', { notation: 'compact' })} />
        <Tooltip cursor={{ fill: 'var(--soft)' }} formatter={(n: any) => [Number(n).toLocaleString('en'), '']} separator="" contentStyle={{ background: 'var(--panel)', border: '1px solid var(--stroke)', borderRadius: 10, color: 'var(--ink)' }} />
        <Bar dataKey="value" fill="#8461ea" radius={[5, 5, 0, 0]} maxBarSize={56} />
      </BarChart></ResponsiveContainer></div>;
}

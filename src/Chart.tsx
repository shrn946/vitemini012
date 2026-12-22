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
    Bar,
    XAxis,
    YAxis,
    Tooltip
  } = Charts;
  return <div className="chart"><ResponsiveContainer width="100%" height={260}><BarChart data={data}>
        <XAxis dataKey="name" fontSize={11} />
        <YAxis fontSize={11} />
        <Tooltip />
        <Bar dataKey="value" fill="#8461ea" radius={[5, 5, 0, 0]} />
      </BarChart></ResponsiveContainer></div>;
}

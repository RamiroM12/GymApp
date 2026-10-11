import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumberAR } from '@/features/socios/utils/formatters';
import type { BucketVentas, ChartColors } from '../types';
import { ChartCard } from './ChartCard';
import { ChartTooltip } from './ChartTooltip';

interface VentasChartProps {
  data: BucketVentas[];
  colors: ChartColors;
}

/**
 * Chart A: cantidad de pagos Completado en el tiempo (`LineChart` monotone).
 * Recibe la serie ya bucketizada por `bucketizar` y los colores resueltos.
 * Incluye `role="img"` + `aria-label` y una tabla `sr-only` como alternativa
 * textual con los valores por bucket.
 */
export function VentasChart({ data, colors }: VentasChartProps) {
  const total = data.reduce((suma, bucket) => suma + bucket.count, 0);
  const maximo = data.reduce((max, bucket) => Math.max(max, bucket.count), 0);
  const desde = data[0]?.label ?? '—';
  const hasta = data[data.length - 1]?.label ?? '—';
  const totalTexto = `${formatNumberAR(total)} ${total === 1 ? 'pago completado' : 'pagos completados'}`;
  const resumen = `Ventas en el tiempo: ${totalTexto} entre ${desde} y ${hasta}. Máximo por período: ${formatNumberAR(maximo)}.`;

  return (
    <ChartCard
      title="Ventas en el tiempo"
      subtitle={`${desde} — ${hasta}`}
      summary={resumen}
    >
      <div
        role="img"
        aria-label={`Ventas en el tiempo — cantidad de pagos completados, del ${desde} al ${hasta}`}
      >
        <ResponsiveContainer width="100%" height={300}>
          <LineChart
            data={data}
            margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
            accessibilityLayer
            desc={resumen}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
            <XAxis dataKey="label" tick={{ fill: colors.textMuted, fontSize: 12 }} tickLine={false} />
            <YAxis
              allowDecimals={false}
              width={36}
              tick={{ fill: colors.textMuted, fontSize: 12 }}
              tickLine={false}
            />
            <Tooltip content={<ChartTooltip format={formatNumberAR} />} cursor={{ fill: colors.grid }} />
            <Line
              type="monotone"
              dataKey="count"
              name="Pagos"
              stroke={colors.series[0]}
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>Pagos completados por período</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            <th scope="col">Pagos completados</th>
          </tr>
        </thead>
        <tbody>
          {data.map((bucket) => (
            <tr key={bucket.key}>
              <th scope="row">{bucket.label}</th>
              <td>{bucket.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  );
}
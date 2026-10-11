import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumberAR } from '@/features/socios/utils/formatters';
import type { BucketTipo, ChartColors } from '../types';
import { ChartCard } from './ChartCard';
import { ChartTooltip } from './ChartTooltip';

interface MembresiasStackedChartProps {
  data: BucketTipo[];
  tipos: string[];
  colors: ChartColors;
}

/**
 * Chart B: cantidad de ventas por tipo de membresía en el tiempo, como
 * BARRAS APILADAS (`stackId="tipos"`, una `<Bar>` por tipo). Comparte los
 * mismos buckets que Chart A, así la suma de segmentos = total del período.
 * Cada tipo toma su color de la paleta de tokens (sin hex hardcodeado).
 */
export function MembresiasStackedChart({ data, tipos, colors }: MembresiasStackedChartProps) {
  const total = data.reduce(
    (suma, bucket) => suma + tipos.reduce((s, tipo) => s + ((bucket[tipo] as number) ?? 0), 0),
    0
  );
  const desde = data[0]?.label ?? '—';
  const hasta = data[data.length - 1]?.label ?? '—';
  const resumen = `Ventas por tipo de membresía: ${formatNumberAR(total)} ${
    total === 1 ? 'venta' : 'ventas'
  } entre ${desde} y ${hasta}. Tipos: ${tipos.length > 0 ? tipos.join(', ') : 'sin datos'}.`;

  return (
    <ChartCard
      title="Ventas por tipo de membresía"
      subtitle={`${desde} — ${hasta}`}
      summary={resumen}
    >
      <div
        role="img"
        aria-label={`Ventas por tipo de membresía — cantidad de pagos completados por tipo, del ${desde} al ${hasta}`}
      >
        <ResponsiveContainer width="100%" height={300}>
          <BarChart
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
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) => (
                <span style={{ color: colors.textMuted, fontSize: 12 }}>{value}</span>
              )}
            />
            {tipos.map((tipo) => (
              <Bar
                key={tipo}
                dataKey={tipo}
                name={tipo}
                stackId="tipos"
                fill={colors.byTipo[tipo] ?? colors.series[0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>Pagos completados por tipo de membresía y período</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            {tipos.map((tipo) => (
              <th key={tipo} scope="col">
                {tipo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((bucket) => (
            <tr key={bucket.key}>
              <th scope="row">{bucket.label}</th>
              {tipos.map((tipo) => (
                <td key={tipo}>{bucket[tipo] as number}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  );
}
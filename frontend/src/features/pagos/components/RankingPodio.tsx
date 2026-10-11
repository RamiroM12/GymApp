import { formatCurrencyAR } from '@/features/socios/utils/formatters';
import type { ChartColors, RankingItem } from '../types';

interface RankingPodioProps {
  /** Primeros puestos del ranking (puede traer menos de 3). */
  top: RankingItem[];
  colors: ChartColors;
}

function colorDe(item: RankingItem, colors: ChartColors): string {
  return colors.byTipo[item.tipo] ?? colors.series[0];
}

/**
 * Podio destacado del top-3 del ranking: cada puesto muestra el color del
 * tipo (token), el revenue primario y la cantidad como texto secundario.
 * No es una lista semántica: la lista completa la provee `RankingMembresias`.
 */
export function RankingPodio({ top, colors }: RankingPodioProps) {
  if (top.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
      {top.map((item, indice) => (
        <div
          key={item.tipo}
          className="flex flex-col items-center text-center gap-1 rounded-lg border px-3 py-4"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-tertiary)' }}
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            {indice + 1}º
          </span>
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: colorDe(item, colors) }}
            aria-hidden="true"
          />
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {item.tipo}
          </span>
          <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {formatCurrencyAR(item.revenue)}
          </span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {item.cantidad} {item.cantidad === 1 ? 'venta' : 'ventas'}
          </span>
        </div>
      ))}
    </div>
  );
}
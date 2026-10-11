import { formatCurrencyAR } from '@/features/socios/utils/formatters';
import type { ChartColors, RankingItem } from '../types';
import { RankingPodio } from './RankingPodio';

interface RankingMembresiasProps {
  /** Ranking completo (no se corta en el podio). */
  items: RankingItem[];
  colors: ChartColors;
}

/**
 * Ranking histórico por revenue: podio top-3 destacado + lista COMPLETA.
 * El revenue es el valor primario (negrita) y la cantidad "N ventas" va como
 * texto secundario pequeño. Cada tipo lleva su color de la paleta de tokens.
 */
export function RankingMembresias({ items, colors }: RankingMembresiasProps) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="ranking-membresias-titulo"
      className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6"
    >
      <h3
        id="ranking-membresias-titulo"
        className="text-base font-semibold mb-1"
        style={{ color: 'var(--text-primary)' }}
      >
        Ranking por revenue
      </h3>
      <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
        Ingresos históricos por tipo de membresía (solo pagos completados).
      </p>

      <RankingPodio top={items.slice(0, 3)} colors={colors} />

      <ol className="flex flex-col divide-y divide-gray-200 dark:divide-gray-700">
        {items.map((item, indice) => (
          <li key={item.tipo} className="flex items-center gap-3 py-3">
            <span
              className="w-6 text-right text-sm tabular-nums"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            >
              {indice + 1}
            </span>
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: colors.byTipo[item.tipo] ?? colors.series[0] }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                {item.tipo}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {item.cantidad} {item.cantidad === 1 ? 'venta' : 'ventas'}
              </p>
            </div>
            <span className="font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {formatCurrencyAR(item.revenue)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
import { useState } from 'react';
import { formatCurrencyAR, formatNumberAR } from '@/features/socios/utils/formatters';
import type { Pago } from '@/types/pago';
import { MembresiasStackedChart } from '../charts/MembresiasStackedChart';
import { VentasChart } from '../charts/VentasChart';
import { useChartColors } from '../hooks/useChartColors';
import { useEstadisticasPagos } from '../hooks/useEstadisticasPagos';
import type { RangoEstadistica } from '../types';
import { RangoSelector } from './RangoSelector';
import { RankingMembresias } from './RankingMembresias';

interface EstadisticasViewProps {
  pagos: Pago[];
  loading: boolean;
  error: string;
  onReload: () => void;
}

/**
 * Container de la vista de Estadísticas. Es el DUEÑO del estado del rango
 * (independiente de los presets de la Lista) y compone el selector, ambos
 * charts y el ranking. Maneja los tres estados: loading, error y vacío.
 */
export function EstadisticasView({ pagos, loading, error, onReload }: EstadisticasViewProps) {
  const [rango, setRango] = useState<RangoEstadistica>('6m');

  // Los hooks corren SIEMPRE (nunca detrás de un early return).
  const { ventas, porTipo, tipos, ranking, totalEnRango, revenueEnRango } = useEstadisticasPagos(
    pagos,
    rango
  );
  const colors = useChartColors(tipos);

  if (error) {
    return (
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-10 text-center">
        <p role="alert" className="mb-4" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
        <button
          type="button"
          onClick={onReload}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          Recargar
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className="flex flex-col gap-6">
        <span className="sr-only">Cargando estadísticas…</span>
        <div className="h-10 w-64 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
          <div className="h-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
        </div>
        <div className="h-64 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <RangoSelector rango={rango} onChange={setRango} />
        {totalEnRango > 0 && (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {formatNumberAR(totalEnRango)}{' '}
            {totalEnRango === 1 ? 'pago completado' : 'pagos completados'} ·{' '}
            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
              {formatCurrencyAR(revenueEnRango)}
            </span>
          </p>
        )}
      </div>

      {totalEnRango === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-10 text-center">
          <p className="font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            Sin pagos completados en el período
          </p>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Probá con otro rango o esperá a que se registren ventas completadas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <VentasChart data={ventas} colors={colors} />
          <MembresiasStackedChart data={porTipo} tipos={tipos} colors={colors} />
        </div>
      )}

      {/* El ranking es HISTÓRICO: se muestra aunque el rango actual esté vacío. */}
      <RankingMembresias items={ranking} colors={colors} />
    </div>
  );
}
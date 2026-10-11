import { useMemo } from 'react';
import type { Pago } from '@/types/pago';
import type { EstadisticasPagos, RangoEstadistica } from '../types';
import {
  agruparPorTipo,
  bucketizar,
  pagosCompletadosEnRango,
  rankingPorRevenue,
} from '../utils/estadisticas';

/**
 * Derivaciones memoizadas de las estadísticas de pagos: serie de ventas,
 * matriz por tipo, ranking histórico y totales del rango.
 *
 * `now` es inyectable para testing. Se fija UNA vez por valor de `now` (o por
 * montaje) para que las derivaciones no recalculen en cada render al construir
 * un `new Date()` nuevo.
 */
export function useEstadisticasPagos(
  pagos: Pago[],
  rango: RangoEstadistica,
  now?: Date
): EstadisticasPagos {
  const ahora = useMemo(() => now ?? new Date(), [now]);

  return useMemo(() => {
    const ventas = bucketizar(pagos, ahora, rango);
    const { buckets: porTipo, tipos } = agruparPorTipo(pagos, ahora, rango);
    const ranking = rankingPorRevenue(pagos);
    const enRango = pagosCompletadosEnRango(pagos, ahora, rango);

    return {
      ventas,
      porTipo,
      tipos,
      ranking,
      totalEnRango: enRango.length,
      revenueEnRango: enRango.reduce((suma, pago) => suma + pago.monto, 0),
    };
  }, [pagos, rango, ahora]);
}
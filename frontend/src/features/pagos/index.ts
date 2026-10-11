/**
 * API pública de la feature de pagos (estadísticas).
 *
 * Se exporta SOLO lo que consumen PagosPage y los tests de la feature.
 * `getMonthKey` NO se re-exporta a propósito: colisiona en nombre con la de
 * `@features/socios/utils/formatters` y crearía ambigüedad para consumidores
 * que importen ambas. Queda local a `utils/estadisticas.ts`.
 */

export type {
  BucketTipo,
  BucketVentas,
  ChartColors,
  EstadisticasPagos,
  PagosView,
  RangoConfig,
  RangoEstadistica,
  RankingItem,
} from './types';

export { RANGOS, formatoLabelBucket } from './utils/rangos';

export {
  SIN_TIPO,
  TIPOS_CONOCIDOS,
  agruparPorTipo,
  bucketizar,
  getDayKey,
  getWeekKey,
  ordenarTipos,
  pagosCompletadosEnRango,
  rankingPorRevenue,
} from './utils/estadisticas';

export { paletaPorTipo } from './utils/colores';

export { useChartColors } from './hooks/useChartColors';
export { useEstadisticasPagos } from './hooks/useEstadisticasPagos';

export { ChartCard, ChartTooltip, MembresiasStackedChart, VentasChart } from './charts';

export {
  EstadisticasView,
  PagosViewSwitcher,
  RangoSelector,
  RankingMembresias,
  RankingPodio,
} from './components';
/**
 * Tipos de la feature de pagos (estadísticas).
 *
 * Todo el contrato de datos vive acá; los utils puros (`utils/`) importan
 * estos tipos y nada más. Los componentes/hooks solo exportan lo que
 * necesitan los charts y el container.
 */

/** Vista activa dentro de la sección Pagos. */
export type PagosView = 'lista' | 'estadisticas';

/** Rango rodante de las estadísticas (desde hoy hacia atrás). */
export type RangoEstadistica = 'mes' | '3m' | '6m' | 'anio';

/** Configuración de un rango: etiqueta, ventana rodante y granularidad. */
export interface RangoConfig {
  /** Etiqueta visible en el selector. */
  label: string;
  /** Cantidad de meses rodantes que cubre el rango. */
  meses: number;
  /** Granularidad de los buckets temporales. */
  granularidad: 'dia' | 'semana' | 'mes';
  /** Formato de etiqueta de cada bucket (`12 oct` para día/semana, `oct 26` para mes). */
  formatoLabel: 'dia' | 'mesAnio';
}

/** Bucket de ventas en el tiempo (Chart A). */
export interface BucketVentas {
  key: string;
  label: string;
  count: number;
}

/**
 * Bucket por tipo de membresía (Chart B).
 * Fila = período; columna = tipo de membresía (cantidad).
 * `key`/`label` identifican el período; el resto de las claves son tipos.
 */
export interface BucketTipo {
  key: string;
  label: string;
  [tipo: string]: string | number;
}

/** Ítem del ranking histórico por revenue. */
export interface RankingItem {
  tipo: string;
  revenue: number;
  cantidad: number;
}

/**
 * Colores de charts resueltos en RUNTIME desde los design tokens CSS
 * (`getComputedStyle(document.documentElement)`), reactivos a dark mode.
 * Nunca hex hardcodeado en los charts.
 */
export interface ChartColors {
  /** Paleta de series (5 tipos conocidos + 'Sin tipo'). */
  series: string[];
  /** tipo → color (vía `paletaPorTipo`). */
  byTipo: Record<string, string>;
  /** Color de ejes/ticks (`--text-secondary`). */
  axis: string;
  /** Color de la grilla (`--border-color`). */
  grid: string;
  /** Color de texto principal (`--text-primary`). */
  text: string;
  /** Color de texto secundario/muted (`--text-muted`). */
  textMuted: string;
  /** Fondo del tooltip (`--bg-secondary`). */
  tooltipBg: string;
  /** Borde del tooltip (`--border-color`). */
  tooltipBorder: string;
}

/** Derivaciones de las estadísticas de pagos (hook `useEstadisticasPagos`). */
export interface EstadisticasPagos {
  /** Serie temporal de Chart A (cantidad de pagos Completado por bucket). */
  ventas: BucketVentas[];
  /** Serie temporal de Chart B (matriz bucket × tipo, cantidades). */
  porTipo: BucketTipo[];
  /** Tipos presentes en el rango, en orden estable (conocidos → otros → 'Sin tipo'). */
  tipos: string[];
  /** Ranking histórico por revenue (todos los Completado, sin límite de rango). */
  ranking: RankingItem[];
  /** Cantidad de pagos Completado dentro del rango (para estados y resúmenes). */
  totalEnRango: number;
  /** Suma de montos de pagos Completado dentro del rango. */
  revenueEnRango: number;
}
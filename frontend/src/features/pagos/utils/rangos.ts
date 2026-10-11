import type { RangoConfig, RangoEstadistica } from '../types';

/**
 * Rangos rodantes de las estadísticas, de menor a mayor ventana.
 *
 * La granularidad de los buckets está acoplada al rango:
 * - `mes`  → ventana de 30 días, buckets DIARIOS
 * - `3m`   → ventana de 13 semanas, buckets SEMANALES (arrancan lunes)
 * - `6m`   → ventana de 6 meses, buckets MENSUALES
 * - `anio` → ventana de 12 meses, buckets MENSUALES
 */
export const RANGOS: Record<RangoEstadistica, RangoConfig> = {
  mes: { label: 'Mes', meses: 1, granularidad: 'dia', formatoLabel: 'dia' },
  '3m': { label: '3 meses', meses: 3, granularidad: 'semana', formatoLabel: 'dia' },
  '6m': { label: '6 meses', meses: 6, granularidad: 'mes', formatoLabel: 'mesAnio' },
  anio: { label: 'Año', meses: 12, granularidad: 'mes', formatoLabel: 'mesAnio' },
};

/**
 * Etiqueta visible de un bucket según el formato del rango.
 *
 * - Día/semana → `12 oct` (día + mes corto).
 * - Mes        → `oct 26` (mes corto + año a 2 dígitos).
 *
 * Siempre en `es-AR` y sobre la fecha LOCAL del bucket.
 */
export function formatoLabelBucket(fecha: Date, config: RangoConfig): string {
  if (config.formatoLabel === 'mesAnio') {
    return new Intl.DateTimeFormat('es-AR', { month: 'short', year: '2-digit' }).format(fecha);
  }
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' }).format(fecha);
}
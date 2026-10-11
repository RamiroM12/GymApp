import { parseFechaLocal } from '@/features/socios/utils/formatters';
import type { Pago } from '@/types/pago';
import type {
  BucketTipo,
  BucketVentas,
  RangoConfig,
  RangoEstadistica,
  RankingItem,
} from '../types';
import { RANGOS, formatoLabelBucket } from './rangos';

/**
 * Funciones PURAS de cálculo de estadísticas (sin React ni DOM).
 *
 * Reglas de oro:
 * - Toda la matemática de calendario es LOCAL (ART, UTC-3). PROHIBIDO
 *   `toISOString` / `new Date(isoString)` para derivar el día: `toISOString`
 *   pasa a UTC y corre la fecha un día.
 * - Los pagos se interpretan con `parseFechaLocal`, la fuente única de verdad.
 * - Solo cuentan los pagos `Completado` (mismo criterio que las stats de PagosPage).
 */

/** Tipos de membresía conocidos: orden estable para paleta, leyenda y ranking. */
export const TIPOS_CONOCIDOS: readonly string[] = [
  'Diario',
  'Semanal',
  'Mensual',
  'Trimestral',
  'Anual',
];

/** Categoría para pagos Completado sin `membresiaTipo` (o vacío). */
export const SIN_TIPO = 'Sin tipo';

/** Único estado que suma a las métricas. */
const ESTADO_COMPLETADO = 'Completado';

const MS_POR_DIA = 86_400_000;

/**
 * Clave de día `YYYY-MM-DD` en hora LOCAL (nunca `toISOString`).
 */
export function getDayKey(d: Date): string {
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Clave de mes `YYYY-MM` en hora LOCAL.
 *
 * OJO (colisión): `@features/socios/utils/formatters` ya exporta un
 * `getMonthKey(date, now?)`. Esta versión es `(d: Date) => string` y queda
 * LOCAL a la feature: NO se re-exporta desde `index.ts` para no crear una
 * ambigüedad de nombres con la de socios.
 */
export function getMonthKey(d: Date): string {
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${anio}-${mes}`;
}

/**
 * Clave ISO de semana `YYYY-Www` en hora LOCAL. La semana arranca LUNES.
 *
 * Se normaliza la fecha al lunes de su semana y se calcula el año ISO según la
 * semana que contiene el jueves (regla ISO 8601).
 */
export function getWeekKey(d: Date): string {
  const lunes = lunesDeLaSemana(d);
  const jueves = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 3);
  const anioISO = jueves.getFullYear();
  const primerLunes = lunesDeLaSemana1(anioISO);
  const semana = Math.floor((lunes.getTime() - primerLunes.getTime()) / (7 * MS_POR_DIA)) + 1;
  return `${anioISO}-W${String(semana).padStart(2, '0')}`;
}

function inicioDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Lunes de la semana de `d` (ISO: la semana arranca lunes). */
function lunesDeLaSemana(d: Date): Date {
  const fecha = inicioDelDia(d);
  const offset = (fecha.getDay() + 6) % 7; // 0 = lunes … 6 = domingo
  fecha.setDate(fecha.getDate() - offset);
  return fecha;
}

/** Lunes de la semana ISO 1 de `anio` (la semana que contiene el 4 de enero). */
function lunesDeLaSemana1(anio: number): Date {
  return lunesDeLaSemana(new Date(anio, 0, 4));
}

function tipoDe(pago: Pago): string {
  const tipo = pago.membresiaTipo?.trim();
  return tipo ? tipo : SIN_TIPO;
}

/** Orden estable: conocidos primero, luego otros alfabético, 'Sin tipo' al final. */
export function ordenarTipos(tipos: string[]): string[] {
  const conocidos = TIPOS_CONOCIDOS.filter((tipo) => tipos.includes(tipo));
  const otros = tipos
    .filter((tipo) => !TIPOS_CONOCIDOS.includes(tipo) && tipo !== SIN_TIPO)
    .sort((a, b) => a.localeCompare(b, 'es'));
  const sinTipo = tipos.includes(SIN_TIPO) ? [SIN_TIPO] : [];
  return [...conocidos, ...otros, ...sinTipo];
}

function claveDe(fecha: Date, granularidad: RangoConfig['granularidad']): string {
  switch (granularidad) {
    case 'dia':
      return getDayKey(fecha);
    case 'semana':
      return getWeekKey(fecha);
    case 'mes':
      return getMonthKey(fecha);
  }
}

/** Fecha del próximo bucket (mismo día/mes siguiente o +7 días). */
function avanza(fecha: Date, granularidad: RangoConfig['granularidad']): Date {
  switch (granularidad) {
    case 'dia':
      return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 1);
    case 'semana':
      return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 7);
    case 'mes':
      return new Date(fecha.getFullYear(), fecha.getMonth() + 1, 1);
  }
}

interface RangoRodante {
  /** Primera fecha del rango (inclusive). */
  inicio: Date;
  /** Límite superior (EXCLUSIVO): medianoche local de mañana. */
  fin: Date;
}

/**
 * Rango rodante `[inicio, fin)` con `fin` EXCLUSIVO (medianoche local de
 * mañana, incluye hoy entero). El `inicio` depende de la granularidad:
 * - dia    → hoy − 29 días (30 buckets)
 * - semana → lunes de hace 12 semanas (13 buckets)
 * - mes    → primer día del mes hace `meses − 1` (6 o 12 buckets)
 */
function calcularRangoRodante(now: Date, config: RangoConfig): RangoRodante {
  const hoy = inicioDelDia(now);
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);

  switch (config.granularidad) {
    case 'dia':
      return { inicio: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 29), fin };
    case 'semana':
      return { inicio: lunesDeLaSemana(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 84)), fin };
    case 'mes':
      return { inicio: new Date(hoy.getFullYear(), hoy.getMonth() - (config.meses - 1), 1), fin };
  }
}

/** Genera los buckets contiguos de `[inicio, fin)` con su etiqueta y límites. */
function generarBuckets(
  inicio: Date,
  fin: Date,
  config: RangoConfig
): { key: string; label: string }[] {
  const buckets: { key: string; label: string }[] = [];
  for (let fecha = inicio; fecha < fin; fecha = avanza(fecha, config.granularidad)) {
    buckets.push({
      key: claveDe(fecha, config.granularidad),
      label: formatoLabelBucket(fecha, config),
    });
  }
  return buckets;
}

/**
 * Chart A: cantidad de pagos `Completado` en el tiempo, con buckets contiguos
 * para el rango rodante. Los buckets sin pagos quedan en `0` (nunca se omiten).
 */
export function bucketizar(pagos: Pago[], now: Date, rango: RangoEstadistica): BucketVentas[] {
  const config = RANGOS[rango];
  const { inicio, fin } = calcularRangoRodante(now, config);

  const base = generarBuckets(inicio, fin, config);
  const conteos = new Map<string, number>(base.map((b) => [b.key, 0]));

  for (const pago of pagos) {
    if (pago.estado !== ESTADO_COMPLETADO) continue;
    const fecha = parseFechaLocal(pago.fechaPago);
    if (fecha === null || fecha < inicio || fecha >= fin) continue;
    const clave = claveDe(fecha, config.granularidad);
    if (conteos.has(clave)) conteos.set(clave, (conteos.get(clave) ?? 0) + 1);
  }

  return base.map((b) => ({ key: b.key, label: b.label, count: conteos.get(b.key) ?? 0 }));
}

/**
 * Chart B: cantidad de ventas por tipo de membresía en el tiempo (matriz
 * bucket × tipo). Comparte EXACTAMENTE los buckets de `bucketizar`, así la suma
 * de segmentos de un bucket es igual al total de esa fecha. Los pagos sin
 * `membresiaTipo` caen en `'Sin tipo'`.
 */
export function agruparPorTipo(
  pagos: Pago[],
  now: Date,
  rango: RangoEstadistica
): { buckets: BucketTipo[]; tipos: string[] } {
  const config = RANGOS[rango];
  const { inicio, fin } = calcularRangoRodante(now, config);

  const presentes = new Set<string>();
  for (const pago of pagos) {
    if (pago.estado !== ESTADO_COMPLETADO) continue;
    const fecha = parseFechaLocal(pago.fechaPago);
    if (fecha !== null && fecha >= inicio && fecha < fin) presentes.add(tipoDe(pago));
  }
  const tipos = ordenarTipos(Array.from(presentes));

  const buckets: BucketTipo[] = [];
  const indicePorClave = new Map<string, number>();
  for (const base of generarBuckets(inicio, fin, config)) {
    const bucket: BucketTipo = { key: base.key, label: base.label };
    for (const tipo of tipos) bucket[tipo] = 0;
    indicePorClave.set(base.key, buckets.length);
    buckets.push(bucket);
  }

  for (const pago of pagos) {
    if (pago.estado !== ESTADO_COMPLETADO) continue;
    const fecha = parseFechaLocal(pago.fechaPago);
    if (fecha === null) continue;
    const indice = indicePorClave.get(claveDe(fecha, config.granularidad));
    if (indice === undefined) continue;
    const tipo = tipoDe(pago);
    buckets[indice][tipo] = (buckets[indice][tipo] as number) + 1;
  }

  return { buckets, tipos };
}

/**
 * Ranking histórico por revenue (`sum(monto)` sobre pagos `Completado`, sin
 * límite de rango). Orden: revenue DESC; desempate estable por nombre
 * (`localeCompare('es')` ASC). Cada ítem incluye la cantidad de ventas.
 */
export function rankingPorRevenue(pagos: Pago[]): RankingItem[] {
  const acumulado = new Map<string, RankingItem>();

  for (const pago of pagos) {
    if (pago.estado !== ESTADO_COMPLETADO) continue;
    const tipo = tipoDe(pago);
    const item = acumulado.get(tipo) ?? { tipo, revenue: 0, cantidad: 0 };
    item.revenue += pago.monto;
    item.cantidad += 1;
    acumulado.set(tipo, item);
  }

  return Array.from(acumulado.values()).sort(
    (a, b) => b.revenue - a.revenue || a.tipo.localeCompare(b.tipo, 'es')
  );
}

/**
 * Pagos `Completado` cuyo `fechaPago` cae dentro del rango rodante `[inicio, fin)`.
 * Reutiliza la misma ventana que `bucketizar`, para que los totales del resumen
 * coincidan con la serie del chart.
 */
export function pagosCompletadosEnRango(
  pagos: Pago[],
  now: Date,
  rango: RangoEstadistica
): Pago[] {
  const config = RANGOS[rango];
  const { inicio, fin } = calcularRangoRodante(now, config);

  return pagos.filter((pago) => {
    if (pago.estado !== ESTADO_COMPLETADO) return false;
    const fecha = parseFechaLocal(pago.fechaPago);
    return fecha !== null && fecha >= inicio && fecha < fin;
  });
}
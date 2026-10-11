/**
 * Formateadores para es-AR (Argentina)
 * Usa Intl API nativa - sin dependencias extra
 */

/**
 * Días de margen para considerar una membresía "por vencer".
 *
 * FUENTE ÚNICA DE VERDAD del umbral. Vive acá (y no en membresiaEstado.ts)
 * porque este es el módulo base: membresiaEstado.ts y estadoUtils.ts lo
 * importan, así que ponerlo más arriba generaría un ciclo de imports.
 *
 * El backend usa el mismo valor en ClienteService.cs — si cambiás uno,
 * cambiá el otro o los contadores de la UI no coinciden con el filtro.
 */
export const DIAS_POR_VENCER = 3;

/**
 * Parsea una fecha de la API a una fecha usable.
 *
 * CRÍTICO: un string ISO date-only ("2026-01-01") se parsea por spec como
 * medianoche **UTC**. Al leerlo luego en hora local (Argentina es UTC-3) cae en
 * el día ANTERIOR: 2026-01-01 se vuelve 2025-12-31. Eso corría las fechas de
 * vencimiento un día y hacía que un plan que vencía hoy figurara como vencido.
 *
 * Los strings date-only se interpretan como fecha LOCAL (medianoche local);
 * el resto se parsea normal.
 *
 * @returns Date válido, o null si no se pudo parsear
 */
export function parseFechaLocal(valor: string | Date): Date | null {
  if (valor instanceof Date) {
    return isNaN(valor.getTime()) ? null : valor;
  }

  if (typeof valor !== 'string') return null;

  // date-only: YYYY-MM-DD
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (match) {
    const [, anio, mes, dia] = match;
    const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));

    // Rechaza fechas imposibles como 2026-02-31 (que JSORMALiza a marzo)
    if (
      fecha.getFullYear() !== Number(anio) ||
      fecha.getMonth() !== Number(mes) - 1 ||
      fecha.getDate() !== Number(dia)
    ) {
      return null;
    }

    return fecha;
  }

  const parsed = new Date(valor);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formatea fecha en formato corto argentino: dd/MM/yyyy
 */
export function formatDateAR(dateString: string | Date): string {
  const date = parseFechaLocal(dateString);

  if (!date) return '—';
  
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Formatea fecha y hora: dd/MM/yyyy HH:mm
 */
export function formatDateTimeAR(dateString: string | Date): string {
  const date = parseFechaLocal(dateString);

  if (!date) return '—';
  
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Formatea moneda en pesos argentinos: $ 1.234,56
 */
export function formatCurrencyAR(amount: number): string {
  if (amount === 0) return '$ 0,00';
  if (!Number.isFinite(amount)) return '—';
  
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formatea número con separador de miles: 1.234
 */
export function formatNumberAR(num: number): string {
  return new Intl.NumberFormat('es-AR').format(num);
}

/**
 * Calcula días restantes hasta una fecha
 * Retorna número positivo para fechas futuras, 0 para hoy, negativo para fechas pasadas
 * Retorna null solo si la fecha es inválida
 * @param fechaFin - Fecha de fin (ISO string o Date)
 * @param now - Fecha actual opcional (para testing con fake timers)
 */
export function getDaysRemaining(fechaFin: string | Date, now: Date = new Date()): number | null {
  const fin = parseFechaLocal(fechaFin);

  if (!fin) return null;
  
  // Normalizar a inicio del día para comparar solo fechas
  const finDay = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate());
  const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  const diffTime = finDay.getTime() - nowDay.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
}

/**
 * Verifica si una fecha vence en los próximos N días
 */
export function venceEnDias(fechaFin: string | Date, dias: number = DIAS_POR_VENCER, now: Date = new Date()): boolean {
  const days = getDaysRemaining(fechaFin, now);
  return days !== null && days >= 0 && days <= dias;
}

/**
 * Obtiene texto descriptivo del tiempo hasta vencimiento
 * @param fechaFin - Fecha de fin
 * @param now - Fecha actual opcional (para testing)
 */
export function getEstadoTiempoTexto(fechaFin: string | Date, now: Date = new Date()): string {
  const dias = getDaysRemaining(fechaFin, now);
  
  if (dias === null) return '';
  if (dias === 0) return 'Vence hoy';
  if (dias > 0) return `${dias} día${dias === 1 ? '' : 's'} restante${dias === 1 ? '' : 's'}`;
  
  // Ya venció
  const diasVencido = Math.abs(dias);
  return `Vencido hace ${diasVencido} día${diasVencido === 1 ? '' : 's'}`;
}

/**
 * Verifica si una membresía está "por vencer" (default: DIAS_POR_VENCER = 3)
 */
export function isVencimientoProximo(fechaFin: string | Date, dias: number = DIAS_POR_VENCER, now: Date = new Date()): boolean {
  const days = getDaysRemaining(fechaFin, now);
  return days !== null && days >= 0 && days <= dias;
}

/**
 * Devuelve la clave de mes en formato YYYY-MM usando la fecha LOCAL.
 *
 * NO usar `new Date(x).toISOString().slice(0, 7)`: eso convierte a UTC y un
 * pago del 30/06 a las 21:00 (UTC-3) pasa a contar como julio.
 *
 * @param date - Fecha de la API
 * @param now - Fecha actual opcional (para testing)
 */
export function getMonthKey(
  date: string | Date,
  now: Date = new Date()
): string {
  const d = parseFechaLocal(date);
  const base = d ?? now;

  const anio = base.getFullYear();
  const mes = String(base.getMonth() + 1).padStart(2, '0');

  return `${anio}-${mes}`;
}

/**
 * Formatea estado de pago para mostrar
 */
export function formatEstadoPago(estado: string): { label: string; variant: 'success' | 'warning' | 'error' | 'default' } {
  switch (estado) {
    case 'Completado':
      return { label: 'Completado', variant: 'success' };
    case 'Pendiente':
      return { label: 'Pendiente', variant: 'warning' };
    case 'Fallido':
      return { label: 'Fallido', variant: 'error' };
    case 'Condonado':
      return { label: 'Condonado', variant: 'default' };
    default:
      return { label: estado, variant: 'default' };
  }
}

/**
 * Trunca texto con elipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 1) + '…';
}
import { getDaysRemaining, DIAS_POR_VENCER } from './formatters';
import type { MembresiaDto } from '@/types/membresia';

// Re-export para que los consumidores tengan la constante junto a la lógica
export { DIAS_POR_VENCER };

/**
 * Estados posibles de una membresía dentro de la página de gestión.
 * "Todas" solo se usa como filtro de pestaña, nunca como estado real.
 */
export type MembresiaEstado = 'Activas' | 'PorVencer' | 'Vencidas';
/**
 * Pestañas de la tabla. "PorVencer" NO es una pestaña: es un subconjunto de
 * "Activas", expuesto con el toggle "Vence en 3 días" (igual que en Clientes).
 */
export type MembresiaEstadoTab = 'Activas' | 'Vencidas' | 'Todas';

/** Columnas por las que se puede ordenar */
export type MembresiaOrdenKey =
  | 'clienteNombre'
  | 'tipoMembresiaNombre'
  | 'fechaInicio'
  | 'fechaFin';

export type MembresiaOrdenDir = 'asc' | 'desc';

/**
 * Días de margen para considerar "por vencer".
 * Definido en formatters.ts (fuente única) y re-exportado acá.
 */

export const MEMBRESIA_ESTADO_LABELS: Record<MembresiaEstado, string> = {
  Activas: 'Activa',
  PorVencer: 'Por vencer',
  Vencidas: 'Vencida',
};

/** Clases Tailwind del badge por estado */
export const MEMBRESIA_ESTADO_CLASSES: Record<MembresiaEstado, string> = {
  Activas: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  PorVencer: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  Vencidas: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

export interface MembresiasContadores {
  /** Total de membresías */
  todas: number;
  /** No vencidas — es el número que muestra la pestaña "Activas" (incluye las por vencer) */
  activas: number;
  /** Subconjunto de `activas`: vence dentro de los próximos DIAS_POR_VENCER días */
  porVencer: number;
  /** Vencidas */
  vencidas: number;
}

/**
 * Deriva el estado de una membresía a partir de `activa` y `fechaFin`.
 *
 * Reglas (espejo de la lógica de negocio del backend):
 * - Vencida:  `activa === false`, o la fecha de fin ya pasó
 * - Por vencer: activa y vence dentro de los próximos DIAS_POR_VENCER días (incluye hoy)
 * - Activa:   activa y vence después de ese margen
 *
 * Si la fecha es inválida se respeta el flag `activa` explícito del backend.
 */
export function calcularEstadoMembresia(
  membresia: Pick<MembresiaDto, 'activa' | 'fechaFin'>,
  now: Date = new Date()
): MembresiaEstado {
  if (!membresia.activa) return 'Vencidas';

  const dias = getDaysRemaining(membresia.fechaFin, now);
  if (dias === null) return 'Activas';

  if (dias < 0) return 'Vencidas';
  if (dias <= DIAS_POR_VENCER) return 'PorVencer';
  return 'Activas';
}

/**
 * Calcula los contadores de todas las pestañas en una sola pasada.
 * @param now - Fecha de referencia (inyectable para tests deterministas)
 */
export function calcularContadores(
  membresias: MembresiaDto[],
  now: Date = new Date()
): MembresiasContadores {
  const contadores: MembresiasContadores = {
    todas: 0,
    activas: 0,
    porVencer: 0,
    vencidas: 0,
  };

  for (const membresia of membresias) {
    contadores.todas += 1;

    const estado = calcularEstadoMembresia(membresia, now);

    if (estado === 'Vencidas') {
      contadores.vencidas += 1;
      continue;
    }

    // Todo lo no vencido cuenta como activo (incluye las que están por vencer)
    contadores.activas += 1;
    if (estado === 'PorVencer') contadores.porVencer += 1;
  }

  return contadores;
}

/**
 * Normaliza un valor de la fila para ordenar.
 *
 * Las fechas llegan como YYYY-MM-DD (DateOnly del backend). Se comparan como
 * texto porque en ese formato el orden lexicográfico coincide con el
 * cronológico; `new Date()` las parsearía como UTC y las correría un día.
 */
function valorOrdenable(membresia: MembresiaDto, columna: MembresiaOrdenKey): number | string {
  if (columna === 'fechaInicio' || columna === 'fechaFin') {
    return membresia[columna] ?? '';
  }

  return (membresia[columna] ?? '').toString().toLowerCase();
}

/**
 * Aplica búsqueda, filtro por estado y ordenamiento sobre la lista de membresías.
 * Función pura: no muta la entrada y siempre devuelve una copia ordenada.
 */
export function aplicarFiltrosMembresias(
  membresias: MembresiaDto[],
  opciones: {
    search: string;
    estado: MembresiaEstadoTab;
    /** Si es true, muestra solo las que vencen dentro de DIAS_POR_VENCER días */
    venceProximo?: boolean;
    ordenPor: MembresiaOrdenKey;
    ordenDir: MembresiaOrdenDir;
    now?: Date;
  }
): MembresiaDto[] {
  const { search, estado, venceProximo = false, ordenPor, ordenDir, now = new Date() } = opciones;
  let resultado = membresias;

  // Búsqueda por cliente, DNI o plan
  const termino = search.trim().toLowerCase();
  if (termino) {
    resultado = resultado.filter((m) =>
      [m.clienteNombre ?? '', m.tipoMembresiaNombre ?? '', m.clienteDni ?? '']
        .filter((campo): campo is string => Boolean(campo))
        .some((campo) => campo.toLowerCase().includes(termino))
    );
  }

  // Filtro por pestaña. "Activas" incluye las que están por vencer: siguen
  // vigentes hasta su fecha de fin, así que no deben desaparecer de la lista.
  if (estado === 'Activas') {
    resultado = resultado.filter((m) => {
      const e = calcularEstadoMembresia(m, now);
      return e === 'Activas' || e === 'PorVencer';
    });
  } else if (estado === 'Vencidas') {
    resultado = resultado.filter((m) => calcularEstadoMembresia(m, now) === 'Vencidas');
  }

  // Toggle "Vence en 3 días": subconjunto de las activas
  if (venceProximo) {
    resultado = resultado.filter((m) => calcularEstadoMembresia(m, now) === 'PorVencer');
  }

  // Ordenamiento controlado desde la página
  const signo = ordenDir === 'asc' ? 1 : -1;

  return [...resultado].sort((a, b) => {
    const va = valorOrdenable(a, ordenPor);
    const vb = valorOrdenable(b, ordenPor);

    if (va < vb) return -1 * signo;
    if (va > vb) return 1 * signo;
    return 0;
  });
}

/**
 * Corta la lista paginada de forma segura (clampa el índice de página).
 */
export function paginarMembresias<T>(
  items: T[],
  pagina: number,
  pageSize: number
): { visibles: T[]; totalPaginas: number; paginaActual: number } {
  const totalPaginas = Math.max(1, Math.ceil(items.length / pageSize));
  const paginaActual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (paginaActual - 1) * pageSize;

  return {
    visibles: items.slice(inicio, inicio + pageSize),
    totalPaginas,
    paginaActual,
  };
}
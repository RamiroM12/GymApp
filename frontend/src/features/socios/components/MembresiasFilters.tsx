import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import type { MembresiaOrdenDir, MembresiaOrdenKey } from '../utils/membresiaEstado';

interface MembresiasFiltersProps {
  /** Filtro: vence dentro de los próximos DIAS_POR_VENCER días */
  venceProximo: boolean;
  /** Callback para toggle vence próximo */
  onToggleVenceProximo: () => void;
  /** Columna de ordenamiento activa */
  ordenPor: MembresiaOrdenKey;
  /** Dirección del ordenamiento */
  ordenDir: MembresiaOrdenDir;
  /** Callback al cambiar la columna de ordenamiento */
  onCambiarOrdenPor: (columna: MembresiaOrdenKey) => void;
  /** Callback para invertir asc/desc */
  onAlternarDireccion: () => void;
  /** Si hay búsqueda o pestaña distinta de "Todas" */
  hayFiltros: boolean;
  /** Callback para limpiar búsqueda y volver a la pestaña por defecto */
  onLimpiarTodo: () => void;
}

const COLUMNAS: { value: MembresiaOrdenKey; label: string }[] = [
  { value: 'fechaFin', label: 'Vencimiento' },
  { value: 'fechaInicio', label: 'Inicio' },
  { value: 'clienteNombre', label: 'Cliente' },
  { value: 'tipoMembresiaNombre', label: 'Plan' },
];

const SELECT_STYLES = cn(
  'appearance-none pl-3 pr-8 py-1.5 text-sm font-medium rounded-lg',
  'bg-white dark:bg-gray-900',
  'border border-gray-200 dark:border-gray-700',
  'text-gray-700 dark:text-gray-300',
  'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
  'transition-colors duration-200',
  'cursor-pointer'
);

/**
 * Controles secundarios de la tabla de membresías:
 * - Toggle "Vence en 3 días" (filtra las activas que están por vencer)
 * - Selector de columna de ordenamiento
 * - Botón para alternar asc/desc
 * - Limpiar todo (solo visible si hay filtros activos)
 */
export function MembresiasFilters({
  venceProximo,
  onToggleVenceProximo,
  ordenPor,
  ordenDir,
  onCambiarOrdenPor,
  onAlternarDireccion,
  hayFiltros,
  onLimpiarTodo,
}: MembresiasFiltersProps) {
  const IconoDireccion = ordenDir === 'asc' ? ArrowUp : ArrowDown;
  const descripcionDireccion =
    ordenDir === 'asc' ? 'ascendente' : 'descendente';
  const columnaLabel =
    COLUMNAS.find((c) => c.value === ordenPor)?.label.toLowerCase() ?? '';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Toggle "Vence en 3 días" (subconjunto de las activas) */}
      <button
        type="button"
        onClick={onToggleVenceProximo}
        className={cn(
          'inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
          'transition-colors duration-200',
          venceProximo
            ? 'bg-accent text-white hover:bg-accent/90'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
        )}
        aria-pressed={venceProximo}
      >
        Vence en 3 días
      </button>

      {/* Columna de ordenamiento */}
      <div className="relative">
        <label htmlFor="membresias-orden" className="sr-only">
          Ordenar membresías por
        </label>
        <select
          id="membresias-orden"
          value={ordenPor}
          onChange={(e) => onCambiarOrdenPor(e.target.value as MembresiaOrdenKey)}
          className={SELECT_STYLES}
        >
          {COLUMNAS.map((columna) => (
            <option key={columna.value} value={columna.value}>
              {columna.label}
            </option>
          ))}
        </select>
        <ArrowUpDown
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400"
        />
      </div>

      {/* Botón asc/desc */}
      <button
        type="button"
        onClick={onAlternarDireccion}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg',
          'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
          'hover:bg-gray-200 dark:hover:bg-gray-700',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
          'transition-colors duration-200'
        )}
        aria-label={`Ordenar por ${columnaLabel} de forma ${descripcionDireccion}. Cambiar a ${
          ordenDir === 'asc' ? 'descendente' : 'ascendente'
        }`}
        aria-pressed={ordenDir === 'desc'}
      >
        <IconoDireccion size={15} aria-hidden="true" />
        {descripcionDireccion === 'ascendente' ? 'Ascendente' : 'Descendente'}
      </button>

      {/* Limpiar filtros */}
      {hayFiltros && (
        <button
          type="button"
          onClick={onLimpiarTodo}
          className={cn(
            'px-3 py-1.5 text-sm font-medium rounded-lg',
            'text-gray-600 dark:text-gray-400',
            'hover:text-gray-900 dark:hover:text-gray-100',
            'hover:bg-gray-100 dark:hover:bg-gray-800',
            'focus:outline-none focus:ring-2 focus:ring-accent',
            'transition-colors duration-200'
          )}
        >
          Limpiar todo
        </button>
      )}
    </div>
  );
}
import { cn } from '@/shared/utils/cn';

interface ClientesFiltersProps {
  /** Filtro: vence en próximos 3 días */
  venceProximo3Dias: boolean;
  /** Callback para toggle vence próximo */
  onToggleVenceProximo: () => void;
  /** Filtro: nuevos del mes */
  nuevosDelMes: boolean;
  /** Callback para toggle nuevos */
  onToggleNuevos: () => void;
  /** Si hay filtros activos (para mostrar botón limpiar) */
  hasActiveFilters: boolean;
  /** Callback para limpiar todos los filtros */
  onClearAll: () => void;
}

/**
 * Filtros rápidos tipo toggle button - combinables
 * - Vence en 3 días
 * - Nuevos del mes
 * - Botón "Limpiar todo" cuando hay al menos un filtro activo
 */
export function ClientesFilters({
  venceProximo3Dias,
  onToggleVenceProximo,
  nuevosDelMes,
  onToggleNuevos,
  hasActiveFilters,
  onClearAll,
}: ClientesFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2" aria-label="Filtros rápidos">
        <button
          type="button"
          onClick={onToggleVenceProximo}
          className={cn(
            'inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
            'transition-colors duration-200',
            venceProximo3Dias
              ? 'bg-accent text-white hover:bg-accent/90'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          )}
          aria-pressed={venceProximo3Dias}
        >
          Vence en 3 días
        </button>
        <button
          type="button"
          onClick={onToggleNuevos}
          className={cn(
            'inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
            'transition-colors duration-200',
            nuevosDelMes
              ? 'bg-accent text-white hover:bg-accent/90'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          )}
          aria-pressed={nuevosDelMes}
        >
          Nuevos del mes
        </button>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onClearAll}
          className="ml-auto px-3 py-1.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
          aria-label="Limpiar todos los filtros"
        >
          Limpiar todo
        </button>
      )}
    </div>
  );
}
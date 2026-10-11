import { Users, Search, FilterX } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface ClientesEmptyStateProps {
  /** Mensaje personalizado */
  message?: string;
  /** Ícono opcional */
  icon?: React.ReactNode;
  /** Si hay búsqueda activa */
  hasSearch?: boolean;
  /** Si hay filtros activos */
  hasFilters?: boolean;
  /** Callback para limpiar filtros */
  onClearFilters?: () => void;
  /** Callback para limpiar búsqueda */
  onClearSearch?: () => void;
}

/**
 * Estado vacío con mensaje contextual
 * - Diferentes mensajes según si hay búsqueda, filtros, o ninguno
 * - Botones para limpiar búsqueda/filtros
 */
export function ClientesEmptyState({
  message,
  icon,
  hasSearch = false,
  hasFilters = false,
  onClearFilters,
  onClearSearch,
}: ClientesEmptyStateProps) {
  const defaultIcon = icon || (
    <Users className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" aria-hidden="true" />
  );

  const getDefaultMessage = () => {
    if (hasSearch && hasFilters) {
      return 'No se encontraron clientes que coincidan con la búsqueda y filtros aplicados';
    }
    if (hasSearch) {
      return `No se encontraron clientes con "${message}"`;
    }
    if (hasFilters) {
      return 'No hay clientes que coincidan con los filtros seleccionados';
    }
    return 'No hay clientes registrados';
  };

  const defaultMessage = message || getDefaultMessage();

  return (
    <div className="py-16 px-4 text-center" role="status" aria-live="polite">
      {defaultIcon}
      <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
        {hasSearch || hasFilters ? 'Sin resultados' : 'No hay clientes'}
      </h3>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
        {defaultMessage}
      </p>
      
      <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
        {(hasSearch || hasFilters) && (
          <button
            onClick={onClearFilters}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium',
              'rounded-lg border border-gray-300 dark:border-gray-600',
              'text-gray-700 dark:text-gray-300',
              'hover:bg-gray-50 dark:hover:bg-gray-800',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
              'transition-colors'
            )}
          >
            <FilterX className="w-4 h-4" aria-hidden="true" />
            Limpiar filtros
          </button>
        )}
        
        {hasSearch && (
          <button
            onClick={onClearSearch}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium',
              'rounded-lg bg-accent text-white',
              'hover:opacity-90',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
              'transition-colors'
            )}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            Limpiar búsqueda
          </button>
        )}
      </div>
    </div>
  );
}
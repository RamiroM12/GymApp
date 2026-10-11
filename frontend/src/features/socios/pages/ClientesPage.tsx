import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { 
  ClientesTabs, 
  ClientesSearch, 
  ClientesFilters, 
  ClientesTable, 
  ClientesPagination 
} from '../components';
import { useClientesList, useKeyboardShortcuts, useDebounce } from '../hooks';
import { ClientesFilters as ClientesFiltersType, DEFAULT_FILTERS, TabFiltro } from '../types/filters';

/**
 * Página principal de Gestión de Clientes
 * - Pestañas: Todos, Activos, Vencidos, Sin membresía (con contadores)
 * - Búsqueda con debounce (Enter NO navega: no hace nada)
 * - Filtros toggle: Vence en 3 días, Nuevos del mes
 * - Tabla densa, ordenable, paginada (server-side)
 * - Keyboard shortcuts: / = focus search, Escape = limpiar
 */
export function ClientesPage() {
  const navigate = useNavigate();
  
  // Estado de filtros local
  const [filters, setFilters] = useState<ClientesFiltersType>(DEFAULT_FILTERS);
  // Texto tal cual lo escribe el usuario: alimenta el input (respuesta inmediata)
  const [searchInput, setSearchInput] = useState('');
  // Valor real que va a la API: recién cambia cuando el usuario deja de tipear
  const debouncedSearch = useDebounce(searchInput, 300);
  
  // (el debounce real ahora vive en useDebounce, arriba)
  
  // Filtros para API (la búsqueda va con el valor debounced)
  const apiFilters = useMemo(() => ({
    ...filters,
    search: debouncedSearch,
  }), [filters, debouncedSearch]);

  // Fetch data
  const { 
    data: response, 
    isLoading, 
    isFetching,
    error,
    refetch 
  } = useClientesList(apiFilters);

  // Keyboard shortcuts
  const { focusSearch: _focusSearch } = useKeyboardShortcuts({
    onFocusSearch: () => document.getElementById('clientes-search')?.focus(),
    onEscape: () => {
      setSearchInput('');
      setFilters(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    },
  });

  // Handlers
  const handleTabChange = useCallback((tab: TabFiltro) => {
    setFilters(prev => ({ ...prev, estado: tab, page: 1 }));
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    // Solo actualizamos el texto del input. La request se dispara recién cuando
    // el valor debounced se estabiliza (useDebounce, 300ms).
    setSearchInput(value);
    // Volvemos a la página 1; devolvemos el mismo objeto si ya estamos en 1
    // para no re-renderizar en cada tecla.
    setFilters(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setFilters(prev => ({ ...prev, page }));
  }, []);

  const handleRowClick = useCallback((cliente: { id: number }) => {
    navigate(`/clientes/${cliente.id}`);
  }, [navigate]);

  const handleToggleVenceProximo = useCallback(() => {
    setFilters(prev => ({ ...prev, venceProximo3Dias: !prev.venceProximo3Dias, page: 1 }));
  }, []);

  const handleToggleNuevos = useCallback(() => {
    setFilters(prev => ({ ...prev, nuevosDelMes: !prev.nuevosDelMes, page: 1 }));
  }, []);

  const handleClearAll = useCallback(() => {
    setSearchInput('');
    setFilters(DEFAULT_FILTERS);
  }, []);

  // Determinar si hay filtros activos (para mostrar botón limpiar)
  const hasActiveFilters = useMemo(() => 
    Boolean(
      searchInput || 
      filters.estado !== 'Activo' || 
      filters.venceProximo3Dias || 
      filters.nuevosDelMes
    ),
  [filters, searchInput]);

  // Skeleton loading state
  if (isLoading) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Clientes</h1>
        </div>
        <ClientesTabs 
          activeTab="Activo" 
          onChange={() => {}} 
          contadores={{ todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 }} 
          loading={true} 
        />
        <ClientesTable 
          clientes={[]} 
          onRowClick={() => {}} 
          loading={true} 
        />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Clientes</h1>
        </div>
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
          <p className="text-red-700 dark:text-red-400">Error al cargar clientes: {(error as Error).message}</p>
          <button 
            onClick={() => refetch()}
            className="mt-2 px-3 py-1.5 text-sm font-medium bg-red-600 text-white rounded hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const clientes = response?.items ?? [];
  const contadores = response?.contadores ?? { todos: 0, activos: 0, vencidos: 0, sinMembresia: 0 };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Clientes</h1>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/clientes/nuevo')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-accent text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Nuevo cliente
          </button>
        </div>
      </div>

      {/* Tabs de estado */}
      <ClientesTabs
        activeTab={filters.estado}
        onChange={handleTabChange}
        contadores={contadores}
        loading={isLoading}
      />

      {/* Búsqueda + Filtros */}
      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="flex-1 min-w-0">
          <ClientesSearch
            value={searchInput}
            onChange={handleSearchChange}
            loading={isFetching}
            testId="clientes-search"
          />
        </div>
        <ClientesFilters
          venceProximo3Dias={filters.venceProximo3Dias}
          onToggleVenceProximo={handleToggleVenceProximo}
          nuevosDelMes={filters.nuevosDelMes}
          onToggleNuevos={handleToggleNuevos}
          hasActiveFilters={hasActiveFilters}
          onClearAll={handleClearAll}
        />
      </div>

      {/* Tabla */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        <ClientesTable
          clientes={clientes}
          onRowClick={handleRowClick}
          loading={isFetching}
          emptyMessage={
            searchInput || hasActiveFilters
              ? 'No se encontraron clientes con los filtros actuales'
              : 'No hay clientes registrados'
          }
        />
        
        {/* Paginación */}
        {response && (
          <ClientesPagination
            response={response}
            currentPage={filters.page}
            onPageChange={handlePageChange}
            loading={isFetching}
          />
        )}
      </div>
    </div>
  );
}
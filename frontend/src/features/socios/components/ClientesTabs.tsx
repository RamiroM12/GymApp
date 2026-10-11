import { TAB_FILTROS, TAB_LABELS, TabFiltro } from '../types/enums';
import { cn } from '@/shared/utils/cn';

interface ClientesTabsProps {
  /** Filtro activo actual */
  activeTab: TabFiltro;
  /** Callback al cambiar tab */
  onChange: (tab: TabFiltro) => void;
  /** Contadores por estado */
  contadores: {
    todos: number;
    activos: number;
    vencidos: number;
    sinMembresia: number;
  };
  /** Si está cargando */
  loading?: boolean;
}

/**
 * Pestañas de filtro por estado con contadores
 * Accesible: role="tablist", aria-selected, keyboard navigation
 */
export function ClientesTabs({ 
  activeTab, 
  onChange, 
  contadores, 
  loading = false 
}: ClientesTabsProps) {
  const getCount = (tab: TabFiltro): number => {
    switch (tab) {
      case 'Todos': return contadores.todos;
      case 'Activo': return contadores.activos;
      case 'Vencido': return contadores.vencidos;
      case 'SinMembresia': return contadores.sinMembresia;
      default: return 0;
    }
  };

  if (loading) {
    return (
      <div className="flex gap-1 overflow-x-auto pb-2" role="tablist" aria-label="Estados de membresía">
        {TAB_FILTROS.map(tab => (
          <button
            key={tab}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse"
            disabled
            aria-selected={tab === activeTab}
            role="tab"
          >
            {TAB_LABELS[tab]} <span className="ml-1">—</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-1 overflow-x-auto pb-2" role="tablist" aria-label="Estados de membresía">
      {TAB_FILTROS.map(tab => {
        const count = getCount(tab);
        const isActive = activeTab === tab;
        
        return (
          <button
            key={tab}
            onClick={() => onChange(tab)}
            className={cn(
              'px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
              'whitespace-nowrap',
              isActive
                ? 'bg-accent text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            )}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.toLowerCase()}`}
            id={`tab-${tab.toLowerCase()}`}
          >
            {TAB_LABELS[tab]}
            <span 
              className={cn(
                'ml-2 px-2 py-0.5 rounded-full text-xs font-semibold',
                isActive 
                  ? 'bg-white/30 text-white' 
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
              )}
              aria-label={`${count} clientes`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
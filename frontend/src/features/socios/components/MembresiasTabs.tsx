import { cn } from '@/shared/utils/cn';
import type { MembresiaEstadoTab } from '../utils/membresiaEstado';

interface MembresiasTabsProps {
  /** Filtro activo actual */
  activeTab: MembresiaEstadoTab;
  /** Callback al cambiar tab */
  onChange: (tab: MembresiaEstadoTab) => void;
  /** Contadores por pestaña. `activas` incluye las que están por vencer. */
  contadores: {
    todas: number;
    activas: number;
    vencidas: number;
  };
  /** Si está cargando */
  loading?: boolean;
}

const TABS = [
  { id: 'Activas', label: 'Activas' },
  { id: 'Vencidas', label: 'Vencidas' },
  { id: 'Todas', label: 'Todas' },
] as const;

export function MembresiasTabs({ 
  activeTab, 
  onChange, 
  contadores, 
  loading = false 
}: MembresiasTabsProps) {
  const getCount = (tab: typeof TABS[number]['id']): number => {
    switch (tab) {
      case 'Todas': return contadores.todas;
      case 'Activas': return contadores.activas;
      case 'Vencidas': return contadores.vencidas;
      default: return 0;
    }
  };

  if (loading) {
    return (
      <div className="flex gap-1 overflow-x-auto pb-2" role="tablist" aria-label="Estados de membresía">
        {TABS.map(tab => (
          <button
            key={tab.id}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse"
            disabled
            aria-selected={tab.id === activeTab}
            role="tab"
          >
            {tab.label} <span className="ml-1">—</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-1 overflow-x-auto pb-2" role="tablist" aria-label="Estados de membresía">
      {TABS.map(tab => {
        const count = getCount(tab.id);
        const isActive = activeTab === tab.id;
        
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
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
            aria-controls={`tabpanel-${tab.id.toLowerCase()}`}
            id={`tab-${tab.id.toLowerCase()}`}
          >
            {tab.label}
            <span 
              className={cn(
                'ml-2 px-2 py-0.5 rounded-full text-xs font-semibold',
                isActive 
                  ? 'bg-white/30 text-white' 
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
              )}
              aria-label={`${count} membresías`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
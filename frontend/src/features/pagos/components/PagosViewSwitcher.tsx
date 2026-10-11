import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/shared/utils/cn';
import type { PagosView } from '../types';

interface PagosViewSwitcherProps {
  view: PagosView;
  onChange: (view: PagosView) => void;
}

const VISTAS: { id: PagosView; label: string }[] = [
  { id: 'lista', label: 'Lista de pagos' },
  { id: 'estadisticas', label: 'Estadísticas' },
];

/**
 * Control segmentado Lista ⇄ Estadísticas (`role="tablist"`), con el mismo look
 * que `MembresiasTabs`. Roving tabindex + navegación con flechas / Home / End.
 */
export function PagosViewSwitcher({ view, onChange }: PagosViewSwitcherProps) {
  const refs = useRef<Partial<Record<PagosView, HTMLButtonElement | null>>>({});

  const seleccionar = (siguiente: PagosView): void => {
    onChange(siguiente);
    refs.current[siguiente]?.focus();
  };

  const onKeyDown = (evento: KeyboardEvent<HTMLButtonElement>, actual: PagosView): void => {
    const indice = VISTAS.findIndex((vista) => vista.id === actual);
    let destino: PagosView | null = null;

    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        destino = VISTAS[(indice + 1) % VISTAS.length].id;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        destino = VISTAS[(indice - 1 + VISTAS.length) % VISTAS.length].id;
        break;
      case 'Home':
        destino = VISTAS[0].id;
        break;
      case 'End':
        destino = VISTAS[VISTAS.length - 1].id;
        break;
      default:
        return;
    }

    if (destino === null) return;
    evento.preventDefault();
    seleccionar(destino);
  };

  return (
    <div role="tablist" aria-label="Vista de pagos" className="flex gap-1 mb-6">
      {VISTAS.map((vista) => {
        const activa = view === vista.id;
        return (
          <button
            key={vista.id}
            ref={(el) => {
              refs.current[vista.id] = el;
            }}
            type="button"
            role="tab"
            id={`pagos-tab-${vista.id}`}
            aria-selected={activa}
            aria-controls="pagos-tabpanel"
            tabIndex={activa ? 0 : -1}
            onClick={() => onChange(vista.id)}
            onKeyDown={(evento) => onKeyDown(evento, vista.id)}
            className={cn(
              'px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 whitespace-nowrap',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
              activa
                ? 'bg-accent text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            )}
          >
            {vista.label}
          </button>
        );
      })}
    </div>
  );
}
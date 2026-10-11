import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/shared/utils/cn';
import type { RangoEstadistica } from '../types';
import { RANGOS } from '../utils/rangos';

interface RangoSelectorProps {
  rango: RangoEstadistica;
  onChange: (rango: RangoEstadistica) => void;
}

const OPCIONES: RangoEstadistica[] = ['mes', '3m', '6m', 'anio'];

/**
 * Selector de rango rodante como `radiogroup` accesible: roving tabindex
 * (solo el activo es tabulable) y navegación con flechas / Home / End.
 */
export function RangoSelector({ rango, onChange }: RangoSelectorProps) {
  const refs = useRef<Partial<Record<RangoEstadistica, HTMLButtonElement | null>>>({});

  const seleccionar = (siguiente: RangoEstadistica): void => {
    onChange(siguiente);
    refs.current[siguiente]?.focus();
  };

  const onKeyDown = (evento: KeyboardEvent<HTMLButtonElement>, actual: RangoEstadistica): void => {
    const indice = OPCIONES.indexOf(actual);
    let destino: RangoEstadistica | null = null;

    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        destino = OPCIONES[(indice + 1) % OPCIONES.length];
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        destino = OPCIONES[(indice - 1 + OPCIONES.length) % OPCIONES.length];
        break;
      case 'Home':
        destino = OPCIONES[0];
        break;
      case 'End':
        destino = OPCIONES[OPCIONES.length - 1];
        break;
      default:
        return;
    }

    if (destino === null) return;
    evento.preventDefault();
    seleccionar(destino);
  };

  return (
    <div
      role="radiogroup"
      aria-label="Rango de tiempo de las estadísticas"
      className="flex flex-wrap gap-1"
    >
      {OPCIONES.map((opcion) => {
        const activo = rango === opcion;
        return (
          <button
            key={opcion}
            ref={(el) => {
              refs.current[opcion] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activo}
            tabIndex={activo ? 0 : -1}
            onClick={() => onChange(opcion)}
            onKeyDown={(evento) => onKeyDown(evento, opcion)}
            className={cn(
              'px-4 py-2 text-sm font-medium rounded-lg transition-colors',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2',
              activo
                ? 'bg-accent text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            )}
          >
            {RANGOS[opcion].label}
          </button>
        );
      })}
    </div>
  );
}
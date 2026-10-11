import { Power } from 'lucide-react';
import { DataTable, createColumn } from './ui/DataTable';
import { cn } from '@/shared/utils/cn';
import {
  formatDateAR,
  getDaysRemaining,
  getEstadoTiempoTexto,
} from '../utils/formatters';
import {
  calcularEstadoMembresia,
  MEMBRESIA_ESTADO_CLASSES,
  MEMBRESIA_ESTADO_LABELS,
} from '../utils/membresiaEstado';
import type { MembresiaDto } from '@/types/membresia';

interface MembresiasTableProps {
  /** Membresías de la página actual, ya ordenadas por la página */
  membresias: MembresiaDto[];
  /** Callback al hacer click en la fila */
  onRowClick: (membresia: MembresiaDto) => void;
  /** Callback para activar/desactivar una membresía */
  onToggleActivo: (membresia: MembresiaDto) => void;
  /** Si está cargando */
  loading?: boolean;
  /** Mensaje cuando no hay resultados */
  mensajeVacio?: string;
  /** Estado actual del toggle de una fila (opcional, para estado busy) */
  pendingId?: number | null;
}

/**
 * Tabla de membresías - densa, orientada a back-office.
 *
 * Columnas: Cliente (nombre + DNI), Plan, Inicio, Vencimiento, Estado, Acción.
 * - El vencimiento muestra los días restantes con color de alerta cuando corresponde
 * - El estado distingue Activa / Por vencer / Vencida (no solo el flag `activa`)
 * - Click en la fila abre el perfil del socio
 *
 * El ordenamiento NO se delega a DataTable: es controlado desde la página para
 * poder imposecer un orden inicial por vencimiento yResetearlo desde los controles.
 */
export function MembresiasTable({
  membresias,
  onRowClick,
  onToggleActivo,
  loading = false,
  mensajeVacio = 'No se encontraron membresías con los filtros actuales',
  pendingId = null,
}: MembresiasTableProps) {
  const columns = [
    createColumn<MembresiaDto>({
      key: 'cliente',
      header: 'Cliente',
      accessor: (m) => m.clienteNombre,
      sortable: false,
      width: '28%',
      render: (m) => (
        <div className="flex flex-col min-w-0">
          <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
            {m.clienteNombre || `Cliente #${m.clienteId}`}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
            DNI: {m.clienteDni || '—'}
          </p>
        </div>
      ),
    }),

    createColumn<MembresiaDto>({
      key: 'plan',
      header: 'Plan',
      accessor: (m) => m.tipoMembresiaNombre,
      sortable: false,
      width: '18%',
      render: (m) => (
        <span className="text-sm text-gray-700 dark:text-gray-300">
          {m.tipoMembresiaNombre || 'Sin plan'}
        </span>
      ),
    }),

    createColumn<MembresiaDto>({
      key: 'inicio',
      header: 'Inicio',
      accessor: (m) => m.fechaInicio,
      sortable: false,
      width: '11%',
      align: 'center',
      render: (m) => (
        <span className="text-sm tabular-nums text-gray-700 dark:text-gray-300">
          {formatDateAR(m.fechaInicio)}
        </span>
      ),
    }),

    createColumn<MembresiaDto>({
      key: 'vencimiento',
      header: 'Vencimiento',
      accessor: (m) => m.fechaFin,
      sortable: false,
      width: '20%',
      render: (m) => {
        const dias = getDaysRemaining(m.fechaFin);
        const estado = calcularEstadoMembresia(m);

        return (
          <div className="flex flex-col items-center leading-tight">
            <span
              className={cn(
                'text-sm font-medium tabular-nums',
                estado === 'Vencidas' && 'text-red-600 dark:text-red-400',
                estado === 'PorVencer' && 'text-amber-600 dark:text-amber-400',
                estado === 'Activas' && 'text-gray-700 dark:text-gray-300'
              )}
            >
              {formatDateAR(m.fechaFin)}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {dias === null ? '—' : getEstadoTiempoTexto(m.fechaFin)}
            </span>
          </div>
        );
      },
    }),

    createColumn<MembresiaDto>({
      key: 'estado',
      header: 'Estado',
      accessor: (m) => calcularEstadoMembresia(m),
      sortable: false,
      width: '13%',
      align: 'center',
      render: (m) => {
        const estado = calcularEstadoMembresia(m);

        return (
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap',
              MEMBRESIA_ESTADO_CLASSES[estado]
            )}
          >
            {MEMBRESIA_ESTADO_LABELS[estado]}
          </span>
        );
      },
    }),

    createColumn<MembresiaDto>({
      key: 'accion',
      header: 'Acción',
      accessor: () => '',
      sortable: false,
      width: '10%',
      align: 'center',
      render: (m) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleActivo(m);
          }}
          disabled={pendingId === m.id}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg',
            'focus:outline-none focus:ring-2 focus:ring-accent',
            'transition-colors duration-200',
            'disabled:opacity-50 disabled:cursor-wait',
            m.activa
              ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              : 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-400 hover:bg-emerald-200 dark:hover:bg-emerald-900/50'
          )}
          aria-label={
            m.activa
              ? `Desactivar la membresía de ${m.clienteNombre}`
              : `Activar la membresía de ${m.clienteNombre}`
          }
        >
          <Power size={14} aria-hidden="true" />
          {m.activa ? 'Desactivar' : 'Activar'}
        </button>
      ),
    }),
  ];

  return (
    <DataTable
      data={membresias}
      columns={columns}
      rowKey={(m) => m.id}
      onRowClick={onRowClick}
      loading={loading}
      emptyMessage={mensajeVacio}
      compact
      striped
      hoverable
      className="datatable-membresias"
    />
  );
}
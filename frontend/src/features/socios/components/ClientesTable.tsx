import { 
  DataTable, 
  createColumn 
} from './ui/DataTable';
import { ClienteListItem } from '../types/socio';
import { EstadosMembresia } from '../types/enums';
import { EstadoBadge } from './ui/Badge';
import { formatDateAR, getDaysRemaining, isVencimientoProximo } from '../utils/formatters';
import { getRowStateClasses } from '../utils/estadoUtils';
import { getInitials, getAvatarStyle } from '../utils/initials';
import { cn } from '@/shared/utils/cn';

interface ClientesTableProps {
  clientes: ClienteListItem[];
  onRowClick: (cliente: ClienteListItem) => void;
  loading?: boolean;
  emptyMessage?: string;
}

/**
 * Tabla de clientes - columna por columna con DataTable genérico
 * Columnas: Cliente (avatar + nombre + DNI), Plan, Vencimiento, Estado
 * - Vencimiento próximo (≤ DIAS_POR_VENCER = 3 días): fecha en ámbar
 * - Por vencer: badge ámbar "Por vencer" (venceProximo3Dias del backend), pero
 *   el cliente sigue contando como Activo
 * - Vencido: color error
 * - Click en fila → perfil
 * - Ordenable por cualquier columna
 */
export function ClientesTable({
  clientes,
  onRowClick,
  loading = false,
  emptyMessage = 'No se encontraron clientes con los filtros actuales',
}: ClientesTableProps) {
  const columns = [
    createColumn<ClienteListItem>({
      key: 'cliente',
      header: 'Cliente',
      accessor: (cliente) => cliente.nombreCompleto,
      sortable: true,
      width: '35%',
      render: (row, _value) => (
        <div className="flex items-center gap-3 min-w-0">
          <div 
            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-white flex-shrink-0"
            style={getAvatarStyle(row.nombreCompleto.split(' ')[0], row.nombreCompleto.split(' ').slice(1).join(' '))}
            aria-hidden="true"
          >
            {getInitials(row.nombreCompleto.split(' ')[0], row.nombreCompleto.split(' ').slice(1).join(' '))}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {row.nombreCompleto}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              DNI: {row.dni || '—'}
            </p>
          </div>
        </div>
      ),
    }),
    createColumn<ClienteListItem>({
      key: 'plan',
      header: 'Plan',
      accessor: (cliente) => cliente.planNombre,
      sortable: true,
      width: '20%',
      render: (row, _value) => (
        <span className="text-sm text-gray-700 dark:text-gray-300">
          {row.planNombre || 'Sin plan'}
        </span>
      ),
    }),
    createColumn<ClienteListItem>({
      key: 'fechaVencimiento',
      header: 'Vencimiento',
      accessor: (cliente) => cliente.fechaVencimiento,
      sortable: true,
      width: '18%',
      align: 'center',
      render: (_row, value) => {
        const fechaStr = value as string;
        const dias = getDaysRemaining(fechaStr);
        const isProximo = isVencimientoProximo(fechaStr);
        const isVencido = dias !== null && dias < 0;

        return (
          <span className={cn(
            'text-sm font-mono',
            isVencido && 'text-estado-vencido font-medium',
            // Por vencer → ÁMBAR (aviso), NUNCA rojo. El rojo está reservado
            // para vencidos: usar la clase de estado acá mezclaba los dos
            // significados y contradecía el doc de este componente.
            isProximo && !isVencido && 'text-amber-600 dark:text-amber-400 font-medium',
            !isProximo && !isVencido && 'text-gray-700 dark:text-gray-300'
          )}>
            {formatDateAR(fechaStr)}
            {dias !== null && (
              <span className={cn(
                'ml-1.5 text-xs',
                isVencido && 'text-estado-vencido',
                isProximo && !isVencido && 'text-amber-600 dark:text-amber-400',
                !isProximo && !isVencido && 'text-gray-500'
              )}>
                {dias >= 0 ? `(${dias}d)` : `(${Math.abs(dias)}d venc)`}
              </span>
            )}
          </span>
        );
      },
    }),
    createColumn<ClienteListItem>({
      key: 'estado',
      header: 'Estado',
      accessor: (cliente) => cliente.estado,
      sortable: true,
      width: '15%',
      align: 'center',
      render: (row, value) => {
        const estado = value as EstadosMembresia;
        // "Por vencer" es un subconjunto VISUAL de Activo: el backend manda el
        // flag `venceProximo3Dias`. El cliente sigue siendo Activo, así que no
        // se mueve de pestaña ni deja de contar como activo.
        return (
          <EstadoBadge
            estado={estado}
            venceProximo={row.venceProximo3Dias}
            size="sm"
          />
        );
      },
    }),
  ];

  return (
    <DataTable
      data={clientes}
      columns={columns}
      rowKey={(cliente) => cliente.id}
      onRowClick={onRowClick}
      loading={loading}
      emptyMessage={emptyMessage}
      compact={true}
      striped={true}
      hoverable={true}
      rowClassName={getRowStateClasses}
      className="datatable-clientes"
    />
  );
}
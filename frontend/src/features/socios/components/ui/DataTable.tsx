import { 
  useMemo, 
  useState, 
  useCallback,
  type ReactNode,
} from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

/**
 * Definición de columna tipada para DataTable
 */
export interface DataTableColumn<T> {
  /** Clave única de la columna */
  key: string;
  /** Header visible */
  header: string;
  /** Accessor function para obtener valor de la fila */
  accessor: (row: T) => ReactNode;
  /** Si la columna es ordenable */
  sortable?: boolean;
  /** Alineación del contenido */
  align?: 'left' | 'center' | 'right';
  /** Ancho fijo (opcional) */
  width?: string;
  /** Clase CSS personalizada para celdas */
  cellClass?: string;
  /** Clase CSS personalizada para header */
  headerClass?: string;
  /** Render personalizado de celda (override accessor) */
  render?: (row: T, value: ReactNode) => ReactNode;
}

/**
 * Props del DataTable
 */
interface DataTableProps<T> {
  /** Datos a mostrar */
  data: T[];
  /** Definición de columnas */
  columns: DataTableColumn<T>[];
  /** Key única para cada fila (requerida) */
  rowKey: (row: T) => string | number;
  /** Callback al hacer click en fila */
  onRowClick?: (row: T) => void;
  /** Si la tabla está cargando */
  loading?: boolean;
  /** Mensaje cuando no hay datos */
  emptyMessage?: string;
  /** Render personalizado para estado vacío */
  emptyRender?: () => ReactNode;
  /** Clase CSS personalizada para la tabla */
  className?: string;
  /** Si mostrar striped rows */
  striped?: boolean;
  /** Si mostrar hover en filas */
  hoverable?: boolean;
  /** Compact mode (densidad alta) */
  compact?: boolean;
  /**
   * Clase CSS extra por fila (ej. resaltar según estado). Se combina con las
   * clases base de la fila.
   */
  rowClassName?: (row: T) => string;
}

/**
 * DataTable genérico, accesible y ordenable
 * - Compound component pattern: columnas declarativas
 * - Server-side sorting ready (via onSort)
 * - Keyboard navigation
 * - Dense mode para back-office
 */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  onRowClick,
  loading = false,
  emptyMessage = 'No hay datos para mostrar',
  emptyRender,
  className,
  striped = true,
  hoverable = true,
  compact = true,
  rowClassName,
}: DataTableProps<T>) {
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const handleSort = useCallback((key: string) => {
    const column = columns.find(c => c.key === key);
    if (!column?.sortable) return;

    setSortConfig(current => {
      if (current?.key === key) {
        return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  }, [columns]);

  const sortedData = useMemo(() => {
    if (!sortConfig) return data;
    
    const column = columns.find(c => c.key === sortConfig.key);
    if (!column) return data;

    return [...data].sort((a, b) => {
      const aVal = column.accessor(a);
      const bVal = column.accessor(b);
      
      // Comparación simple para strings/numbers
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      
      if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig, columns]);

  const densityClass = compact ? 'compact' : '';
  const stripedClass = striped ? 'striped' : '';
  const hoverClass = hoverable ? 'hoverable' : '';

  if (loading) {
    return (
      <div className={cn('datatable', densityClass, className)} role="status" aria-label="Cargando datos">
        <div className="datatable-skeleton">
          {columns.map(() => <div key={Math.random()} className="skeleton-cell" />)}
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className={cn('datatable', densityClass, className)} role="status">
        <div className="datatable-empty">
          {emptyRender ? emptyRender() : (
            <div className="empty-content">
              <p className="text-muted">{emptyMessage}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('datatable', densityClass, stripedClass, hoverClass, className)}>
      <div className="datatable-wrapper" role="region" aria-label="Tabla de datos" tabIndex={0}>
        <table className="datatable-table">
          <thead className="datatable-head">
            <tr>
              {columns.map(column => (
                <th
                  key={column.key}
                  className={cn(
                    'datatable-th',
                    column.align && `text-${column.align}`,
                    column.sortable && 'sortable',
                    column.headerClass
                  )}
                  style={{ width: column.width }}
                  scope="col"
                  onClick={() => column.sortable && handleSort(column.key)}
                  aria-sort={sortConfig?.key === column.key 
                    ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') 
                    : 'none'}
                >
                  <div className="th-content">
                    <span>{column.header}</span>
                    {column.sortable && (
                      <span className="sort-icon" aria-hidden="true">
                        {sortConfig?.key === column.key ? (
                          sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                        ) : (
                          <ChevronsUpDown size={14} className="text-muted" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="datatable-body">
            {sortedData.map((row, rowIndex) => {
              const filaClase = rowClassName?.(row);
              return (
              <tr
                key={rowKey(row)}
                className={cn(
                  'datatable-tr',
                  onRowClick && 'clickable',
                  // Cebra + color de estado CONVIVEN. Antes se omitía `even` en
                  // las filas con color porque `.datatable-tr.even` (2 clases) le
                  // gana a `.table-row-*` (1 clase) y la grisa pisaba el ámbar.
                  // Ahora cada `.table-row-*` define SU propia variante `.even`
                  // (ver index.css), así que la franja alterna sin borrar el
                  // color de estado y el ritmo de cebra no se corta.
                  rowIndex % 2 === 0 && 'even',
                  filaClase
                )}
                onClick={() => onRowClick?.(row)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && onRowClick) {
                    e.preventDefault();
                    onRowClick(row);
                  }
                }}
                tabIndex={onRowClick ? 0 : undefined}
                role={onRowClick ? 'button' : undefined}
                aria-label={onRowClick ? 'Presiona Enter para ver detalles' : undefined}
              >
                {columns.map(column => (
                  <td
                    key={column.key}
                    className={cn(
                      'datatable-td',
                      column.align && `text-${column.align}`,
                      column.cellClass
                    )}
                    style={{ width: column.width }}
                  >
                    {column.render 
                      ? column.render(row, column.accessor(row))
                      : column.accessor(row)
                    }
                  </td>
                ))}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Column helper para crear columnas fácilmente
 */
export function createColumn<T>({
  key,
  header,
  accessor,
  sortable = false,
  align = 'left',
  width,
  cellClass,
  headerClass,
  render,
}: Omit<DataTableColumn<T>, 'key'> & { key: string }): DataTableColumn<T> {
  return { key, header, accessor, sortable, align, width, cellClass, headerClass, render };
}
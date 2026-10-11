import { ClienteListItem } from './socio';
import { TabFiltro } from './enums';

export type { TabFiltro } from './enums';

/**
 * Campos ordenables en la tabla
 */
export type ClientesOrderBy = 'nombre' | 'apellido' | 'dni' | 'fechaVencimiento' | 'estado';

/**
 * Dirección de ordenamiento
 */
export type OrderDir = 'asc' | 'desc';

/**
 * Filtros combinables para la lista de clientes
 */
export interface ClientesFilters {
  // Búsqueda global
  search: string;
  
  // Pestaña de estado (mutuamente excluyente)
  estado: TabFiltro;
  
  // Toggle buttons
  venceProximo3Dias: boolean;
  nuevosDelMes: boolean;
  
  // Ordenamiento
  orderBy: ClientesOrderBy;
  orderDir: OrderDir;
  
  // Paginación
  page: number;
  pageSize: number;
}

/**
 * Filtros sin paginación (para URL sync con nuqs)
 */
export type ClientesFiltersNoPage = Omit<ClientesFilters, 'page' | 'pageSize'>;

/**
 * Valores por defecto
 */
export const DEFAULT_FILTERS: ClientesFilters = {
  search: '',
  estado: 'Activo', // Por defecto abre en Activos
  venceProximo3Dias: false,
  nuevosDelMes: false,
  orderBy: 'nombre',
  orderDir: 'asc',
  page: 1,
  pageSize: 20,
};

/**
 * Respuesta paginada del backend + contadores para tabs
 */
export interface ClientesListResponse {
  items: ClienteListItem[];
  totalRegistros: number;
  page: number;
  pageSize: number;
  contadores: {
    todos: number;
    activos: number;
    vencidos: number;
    sinMembresia: number;
  };
}

/**
 * Total de páginas calculado
 */
export function getTotalPages(response: ClientesListResponse): number {
  return Math.ceil(response.totalRegistros / response.pageSize);
}

/**
 * Texto para el pie de paginación (es-AR)
 */
export function getPaginationText(response: ClientesListResponse): string {
  const inicio = (response.page - 1) * response.pageSize + 1;
  const fin = Math.min(response.page * response.pageSize, response.totalRegistros);
  if (response.totalRegistros === 0) return 'No hay clientes';
  return `Mostrando ${inicio} a ${fin} de ${response.totalRegistros} clientes`;
}
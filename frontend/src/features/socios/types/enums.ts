/**
 * Estados de membresía - Mirror del backend (EstadosMembresia enum)
 * Valores deben coincidir exactamente con el backend C#
 */
export enum EstadosMembresia {
  Activo = 1,
  Vencido = 2,
  SinMembresia = 3,
  Pausado = 4,
}

/**
 * Labels legibles para cada estado (es-AR)
 */
export const ESTADO_LABELS: Record<EstadosMembresia, string> = {
  [EstadosMembresia.Activo]: 'Activo',
  [EstadosMembresia.Vencido]: 'Vencido',
  [EstadosMembresia.SinMembresia]: 'Sin membresía',
  [EstadosMembresia.Pausado]: 'Pausado',
};

/**
 * Clases CSS para badges (usando variables CSS OKLCH definidas en index.css)
 */
export const ESTADO_CLASSES: Record<EstadosMembresia, string> = {
  [EstadosMembresia.Activo]: 'badge-estado-activo',
  [EstadosMembresia.Vencido]: 'badge-estado-vencido',
  [EstadosMembresia.SinMembresia]: 'badge-estado-sin-membresia',
  [EstadosMembresia.Pausado]: 'badge-estado-pausado',
};

/**
 * Iconos Lucide para cada estado
 */
export const ESTADO_ICONS: Record<EstadosMembresia, string> = {
  [EstadosMembresia.Activo]: 'check-circle-2',
  [EstadosMembresia.Vencido]: 'alert-circle',
  [EstadosMembresia.SinMembresia]: 'circle',
  [EstadosMembresia.Pausado]: 'pause-circle',
};

/**
 * Filtros de pestaña disponibles
 */
export type TabFiltro = 'Todos' | 'Activo' | 'Vencido' | 'SinMembresia';

export const TAB_FILTROS: TabFiltro[] = ['Todos', 'Activo', 'Vencido', 'SinMembresia'];

export const TAB_LABELS: Record<TabFiltro, string> = {
  Todos: 'Todos',
  Activo: 'Activos',
  Vencido: 'Vencidos',
  SinMembresia: 'Sin membresía',
};
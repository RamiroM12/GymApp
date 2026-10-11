import { EstadosMembresia, ESTADO_LABELS, ESTADO_CLASSES, ESTADO_ICONS } from '../types/enums';
import { ClienteListItem } from '../types/socio';

/**
 * Obtiene el label legible del estado
 */
export function getEstadoLabel(estado: EstadosMembresia): string {
  return ESTADO_LABELS[estado] ?? 'Desconocido';
}

/**
 * Obtiene la clase CSS para el badge del estado
 */
export function getEstadoClass(estado: EstadosMembresia): string {
  return ESTADO_CLASSES[estado] ?? 'badge-estado-desconocido';
}

/**
 * Obtiene el nombre del icono Lucide para el estado
 */
export function getEstadoIcon(estado: EstadosMembresia): string {
  return ESTADO_ICONS[estado] ?? 'help-circle';
}

/**
 * Verifica si un cliente está en estado "activo" para lógica de negocio
 */
export function isActivo(estado: EstadosMembresia): boolean {
  return estado === EstadosMembresia.Activo;
}

/**
 * Verifica si un cliente está vencido
 */
export function isVencido(estado: EstadosMembresia): boolean {
  return estado === EstadosMembresia.Vencido;
}

/**
 * Verifica si un cliente no tiene membresía
 */
export function isSinMembresia(estado: EstadosMembresia): boolean {
  return estado === EstadosMembresia.SinMembresia;
}

/**
 * Verifica si un cliente está pausado/congelado
 */
export function isPausado(estado: EstadosMembresia): boolean {
  return estado === EstadosMembresia.Pausado;
}

/**
 * Re-export de la lógica de vencimiento desde ./formatters.
 *
 * Antes este archivo definía sus propias copias de `getEstadoTiempoTexto` e
 * `isVencimientoProximo`. Eso duplicaba la regla de negocio en dos lugares y
 * hacía que un cambio de umbral se aplicara a uno solo. Ahora la fuente única
 * es ./formatters y acá solo se re-exporta para no romper imports existentes.
 */
export { getEstadoTiempoTexto, isVencimientoProximo } from './formatters';

/**
 * Obtiene clases combinadas para fila de tabla según estado.
 * Usa el campo `venceProximo3Dias` calculado por el backend.
 *
 * NOTA: acá vivía `deriveEstadoFromSocio`, que recalculaba el estado en el
 * frontend. Se eliminó a propósito.
 *
 * Motivo: el estado tiene UNA sola fuente de verdad, el backend
 * (GymApp/Services/EstadoMembresia.cs). El schema de la API declara `estado`
 * como requerido (`z.nativeEnum(EstadosMembresia)` en api/schemas.ts), así que
 * si el backend no lo mandara el parseo falla y la lista no renderiza: el
 * fallback era inalcanzable. Y encima usaba `planNombre === 'Sin plan'` como
 * señal, que era justamente el campo que venía roto.
 *
 * Si necesitás un estado nuevo, agregalo en el backend. NO lo recalcules acá.
 */
export function getRowStateClasses(cliente: ClienteListItem): string {
  switch (cliente.estado) {
    // Los VENCIDOS a propósito NO llevan fondo rojo: la columna "Estado" ya los
    // distingue con el badge rojo y teñir la fila entera saturaba la lista.
    case EstadosMembresia.Vencido:
      return '';
    case EstadosMembresia.Activo:
      // Usa el campo calculado por el backend
      return cliente.venceProximo3Dias ? 'table-row-vence-pronto' : '';
    case EstadosMembresia.Pausado:
      return 'table-row-pausado';
    default:
      return '';
  }
}
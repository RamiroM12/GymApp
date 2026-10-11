import { EstadosMembresia } from './enums';

/**
 * Item de cliente en la lista (mirror de SocioListDto del backend)
 */
export interface ClienteListItem {
  id: number;
  nombreCompleto: string;
  dni: string;
  planNombre: string;
  fechaVencimiento: string; // ISO string from backend
  estado: EstadosMembresia;
  venceProximo3Dias: boolean;
  esNuevo: boolean;
}

/**
 * Detalle completo del cliente para el perfil
 */
export interface ClienteDetail {
  id: number;
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  email: string;
  fechaRegistro: string;
  activo: boolean;
  membresiaActual?: MembresiaDetail;
  historialMembresias: MembresiaDetail[];
  pagos: PagoDetail[];
}

/**
 * Detalle de membresía
 */
export interface MembresiaDetail {
  id: number;
  tipoMembresiaId: number;
  tipoMembresiaNombre: string;
  fechaInicio: string;
  fechaFin: string;
  activa: boolean;
  duracionDias: number;
  precio: number;
}

/**
 * Detalle de pago
 */
export interface PagoDetail {
  id: number;
  fechaPago: string;
  monto: number;
  metodoPago: string;
  estado: 'Completado' | 'Fallido' | 'Pendiente' | 'Condonado';
  descripcion?: string;
  motivoFallo?: string;
}

/**
 * DTO para crear cliente (formulario de alta)
 */
export interface CreateClienteDto {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  email: string;
}

/**
 * DTO para actualizar cliente
 */
export interface UpdateClienteDto {
  nombre?: string;
  apellido?: string;
  dni?: string;
  telefono?: string;
  email?: string;
}

/**
 * Resultado de importación CSV
 */
export interface ImportResultDto {
  importados: number;
  errores: ImportErrorDto[];
}

export interface ImportErrorDto {
  fila: number;
  campo: string;
  mensaje: string;
  valor: string;
}
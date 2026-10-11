export interface CrearClienteConMembresiaDto {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  email: string;
  tipoMembresiaId: number;
  metodoPagoId: number;
}

export interface ResultadoClienteMembresiaDto {
  clienteId: number;
  clienteNombre: string;
  clienteEmail: string;
  membresiaId: number;
  tipoMembresia: string;
  fechaInicio: string;
  fechaFin: string;
  pagoId: number;
  monto: number;
  metodoPago: string;
  descripcion: string;
}

export interface ComprarMembresiaDto {
  clienteId: number;
  tipoMembresiaId: number;
  metodoPagoId: number;
  /**
   * Clave de idempotencia. El backend la usa para no cobrar dos veces la misma
   * compra cuando el request llega pero la respuesta se pierde y el usuario
   * reintenta. El mismo requestId debe viajar en todos los reintentos de la
   * MISMA compra; una compra nueva necesita una clave nueva.
   */
  requestId?: string;
}

export interface ResultadoCompraMembresiaDto {
  membresiaId: number;
  clienteId: number;
  clienteNombre: string;
  tipoMembresia: string;
  fechaInicio: string;
  fechaFin: string;
  pagoId: number;
  monto: number;
  metodoPago: string;
  descripcion: string;
  /** True si esta compra ya estaba registrada y se devolvió por idempotencia. */
  yaRegistrada?: boolean;
}
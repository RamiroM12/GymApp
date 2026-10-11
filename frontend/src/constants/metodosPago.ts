/**
 * Métodos de pago disponibles.
 *
 * TODO: ideally these should come from a `GET /MetodoPago` endpoint.
 * On the backend there's a `MetodoPago` model but no controller to list them,
 * so these IDs are hardcoded and could drift from the DB seed.
 */
export const METODOS_PAGO: { value: number; label: string }[] = [
  { value: 1, label: 'Efectivo' },
  { value: 2, label: 'Transferencia' },
  { value: 3, label: 'Tarjeta' },
  { value: 4, label: 'MercadoPago' },
];

/** Método de pago por defecto */
export const METODO_PAGO_DEFAULT = 1;